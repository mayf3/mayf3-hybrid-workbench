#!/usr/bin/env node
/** Provision a declarative business workbench from a workbench.spec.json.
 *
 * Usage:
 *   node tools/workbench-provisioner/cli.mjs <spec.json>                     plan only (in-memory)
 *   node tools/workbench-provisioner/cli.mjs <spec.json> --state-dir <dir>   persistent registry
 *   node tools/workbench-provisioner/cli.mjs <spec.json> --projects-dir <dir>
 *       additionally write projects/<businessKey>/workbench.manifest.json
 *   ... --projects-dir <dir> --deployment-manifest <owner/repo@commit:path>
 *       --artifact-checkout <git-checkout>
 *       also write itops-fragments.json after checking the pinned manifest
 *       bytes in the local Git checkout (no fetch, registration or deployment)
 *
 * With --state-dir the registry is persisted at <dir>/workbench-registry.json;
 * re-running the same spec against the same state dir reuses the workbench:
 * identical workbenchId, identical manifestSha256 and budgetDelta === 0.
 * Cross-run owner-hijack and spec-drift detection replay the persisted
 * domain bindings before provisioning.
 * Exit codes: 0 success, 2 invalid usage, 3 rejected spec (fail-closed).
 */
import { Buffer } from "node:buffer";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import process from "node:process";
import {
  WorkbenchProvisionError,
  buildItOpsRegistryFragments,
  buildProjectManifest,
  canonicalJson,
  createWorkbenchProvisioner,
  normalizedSpecDigest,
  parseDeploymentManifestReference,
} from "./provisioner.mjs";

const REGISTRY_SCHEMA = "workbench-registry-v1";
const OWNER_HIJACK = "OWNER_HIJACK_FORBIDDEN";
const SPEC_MISMATCH = "WORKBENCH_SPEC_MISMATCH";

function loadRegistry(stateDir) {
  const file = path.join(stateDir, "workbench-registry.json");
  if (!existsSync(file)) {
    return { file, schemaVersion: REGISTRY_SCHEMA, workbenches: {} };
  }
  const parsed = JSON.parse(readFileSync(file, "utf8"));
  if (parsed?.schemaVersion !== REGISTRY_SCHEMA || typeof parsed.workbenches !== "object") {
    console.error(`registry at ${file} has an unsupported schema; refusing to touch it`);
    process.exit(3);
  }
  return { file, schemaVersion: REGISTRY_SCHEMA, workbenches: parsed.workbenches };
}

function main(argv) {
  const specPath = argv.find((arg) => !arg.startsWith("--"));
  const stateDirFlag = argv.indexOf("--state-dir");
  const projectsDirFlag = argv.indexOf("--projects-dir");
  const deploymentManifestFlag = argv.indexOf("--deployment-manifest");
  const artifactCheckoutFlag = argv.indexOf("--artifact-checkout");
  if (!specPath || specPath.startsWith("--")
      || (stateDirFlag !== -1 && !argv[stateDirFlag + 1])
      || (projectsDirFlag !== -1 && !argv[projectsDirFlag + 1])
      || (deploymentManifestFlag !== -1 && !argv[deploymentManifestFlag + 1])
      || (artifactCheckoutFlag !== -1 && !argv[artifactCheckoutFlag + 1])
      || ((deploymentManifestFlag !== -1) !== (artifactCheckoutFlag !== -1))
      || (deploymentManifestFlag !== -1 && projectsDirFlag === -1)) {
    console.error("usage: node tools/workbench-provisioner/cli.mjs <spec.json> [--state-dir <dir>] [--projects-dir <dir> [--deployment-manifest <owner/repo@commit:path> --artifact-checkout <git-checkout>]]");
    return 2;
  }
  const artifactOptions = {
    deploymentManifest: deploymentManifestFlag === -1 ? undefined : argv[deploymentManifestFlag + 1],
    artifactCheckout: artifactCheckoutFlag === -1 ? undefined : argv[artifactCheckoutFlag + 1],
  };
  const spec = JSON.parse(readFileSync(specPath, "utf8"));
  const specSha256 = normalizedSpecDigest(spec);
  const provisioner = createWorkbenchProvisioner();

  if (stateDirFlag !== -1) {
    const stateDir = path.resolve(argv[stateDirFlag + 1]);
    const state = loadRegistry(stateDir);
    const domainId = spec.domainId;
    const persisted = state.workbenches[domainId];
    if (persisted) {
      // Cross-run fail-closed checks before any reuse.
      if (persisted.domainOwnerAgentId !== spec.domainOwnerAgentId) {
        console.error(`REJECTED ${OWNER_HIJACK}: domain ${domainId} is already bound to owner ${persisted.domainOwnerAgentId}; provisioning with ${spec.domainOwnerAgentId} is an owner hijack`);
        return 3;
      }
      if (persisted.specSha256 !== specSha256) {
        console.error(`REJECTED ${SPEC_MISMATCH}: domain ${domainId} is already provisioned with a different spec`);
        return 3;
      }
      // Re-derive the same manifest so a plan-only first run, a new output
      // directory or missing local files can be materialized on reuse. Refuse
      // to replace artifacts if this generator no longer matches the record.
      const derived = provisioner.provisionWorkbench(spec);
      if (derived.workbenchId !== persisted.workbenchId || derived.manifestSha256 !== persisted.manifestSha256) {
        console.error(`REJECTED WORKBENCH_MANIFEST_MISMATCH: domain ${domainId} no longer derives the persisted manifest; keep the recorded generator or make an explicit revision`);
        return 3;
      }
      const result = { ...derived, budgetDelta: 0, reused: true };
      let projectDir;
      if (projectsDirFlag !== -1) {
        projectDir = writeProjectArtifacts(argv[projectsDirFlag + 1], result, artifactOptions);
      }
      console.log(JSON.stringify({
        ...result,
        registry: state.file,
        projectDir,
        itOpsFragmentsWritten: Boolean(projectDir && artifactOptions.deploymentManifest),
      }, null, 2));
      return 0;
    }
    const result = provisioner.provisionWorkbench(spec);
    state.workbenches[domainId] = {
      workbenchId: result.workbenchId,
      manifestSha256: result.manifestSha256,
      domainOwnerAgentId: result.manifest.ownerBinding.domainOwnerAgentId,
      specSha256,
    };
    let projectDir;
    if (projectsDirFlag !== -1) {
      projectDir = writeProjectArtifacts(argv[projectsDirFlag + 1], result, artifactOptions);
    }
    mkdirSync(path.dirname(state.file), { recursive: true });
    writeFileSync(state.file, `${JSON.stringify(canonicalJson(state), null, 2)}\n`);
    console.log(JSON.stringify({ ...result, registry: state.file, projectDir, itOpsFragmentsWritten: Boolean(projectDir && artifactOptions.deploymentManifest) }, null, 2));
    return 0;
  }

  const plan = provisioner.provisionWorkbench(spec);
  let planProjectDir;
  if (projectsDirFlag !== -1) {
    planProjectDir = writeProjectArtifacts(argv[projectsDirFlag + 1], plan, artifactOptions);
  }
  console.log(JSON.stringify({ ...plan, projectDir: planProjectDir, itOpsFragmentsWritten: Boolean(planProjectDir && artifactOptions.deploymentManifest) }, null, 2));
  return 0;
}

/** Verify an explicit artifact coordinate against a local Git object, not
 * the working tree. This reads local metadata only and does not fetch. */
function verifyCommittedManifest(reference, checkout, expectedBytes) {
  const source = parseDeploymentManifestReference(reference);
  let origin;
  let committedBytes;
  try {
    // -C changes directory but a calling Git hook can still select another
    // repository or object store. Let Git discover the checkout's own .git
    // directory or linked-worktree file for every read.
    const env = { ...process.env };
    for (const key of [
      "GIT_DIR", "GIT_WORK_TREE", "GIT_COMMON_DIR", "GIT_IMPLICIT_WORK_TREE", "GIT_PREFIX",
      "GIT_OBJECT_DIRECTORY", "GIT_ALTERNATE_OBJECT_DIRECTORIES", "GIT_QUARANTINE_PATH",
      "GIT_INDEX_FILE", "GIT_GRAFT_FILE", "GIT_SHALLOW_FILE", "GIT_REPLACE_REF_BASE",
      "GIT_CONFIG", "GIT_CONFIG_PARAMETERS", "GIT_CONFIG_COUNT",
    ]) delete env[key];
    const readGit = (...args) => execFileSync("git", [
      "--no-lazy-fetch", "--no-replace-objects", "-C", checkout, ...args,
    ], { env, stdio: ["ignore", "pipe", "pipe"] });
    origin = readGit("remote", "get-url", "origin").toString("utf8").trim();
    const objectType = readGit("cat-file", "-t", source.commit).toString("utf8").trim();
    if (objectType !== "commit") {
      throw new WorkbenchProvisionError("ARTIFACT_REVISION_NOT_COMMIT", "deployment manifest revision must identify a commit object");
    }
    // UTF-8 decoding can turn distinct byte sequences into the same U+FFFD.
    committedBytes = readGit("cat-file", "blob", `${source.commit}:${source.path}`);
  } catch (error) {
    if (error instanceof WorkbenchProvisionError) throw error;
    throw new WorkbenchProvisionError("ARTIFACT_SOURCE_UNAVAILABLE", "artifact checkout must have an origin and contain the pinned project manifest; no network fetch is performed");
  }
  const repository = origin
    .replace(/^(?:https?:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)/, "")
    .replace(/\.git\/?$/, "")
    .replace(/\/$/, "");
  if (repository !== source.repository) {
    throw new WorkbenchProvisionError("ARTIFACT_REPOSITORY_MISMATCH", "artifact checkout origin does not match the explicit deployment manifest repository");
  }
  if (!committedBytes.equals(expectedBytes)) {
    throw new WorkbenchProvisionError("ARTIFACT_CONTENT_MISMATCH", "the pinned project manifest bytes do not match this generated manifest");
  }
}

/** Write the project manifest. Registry fragments are opt-in and require
 * an existing, matching committed manifest. Returns the written directory. */
function writeProjectArtifacts(rootDir, result, { deploymentManifest, artifactCheckout } = {}) {
  const dir = path.join(path.resolve(rootDir), `projects/${result.manifest.businessKey}`);
  const manifest = buildProjectManifest(result);
  const manifestBytes = Buffer.from(`${JSON.stringify(canonicalJson(manifest), null, 2)}\n`, "utf8");
  let fragments;
  if (deploymentManifest !== undefined) {
    fragments = buildItOpsRegistryFragments(result, { deploymentManifest });
    verifyCommittedManifest(deploymentManifest, artifactCheckout, manifestBytes);
  }
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, "workbench.manifest.json"), manifestBytes);
  if (fragments) {
    writeFileSync(path.join(dir, "itops-fragments.json"), `${JSON.stringify(canonicalJson(fragments), null, 2)}\n`);
  }
  return dir;
}

try {
  process.exit(main(process.argv.slice(2)));
} catch (error) {
  if (error instanceof WorkbenchProvisionError) {
    console.error(`REJECTED ${error.code}: ${error.message}`);
    process.exit(3);
  }
  throw error;
}
