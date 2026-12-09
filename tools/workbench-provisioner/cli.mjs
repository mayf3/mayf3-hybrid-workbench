#!/usr/bin/env node
/** Provision a declarative business workbench from a workbench.spec.json.
 *
 * Usage:
 *   node tools/workbench-provisioner/cli.mjs <spec.json>                     plan only (in-memory)
 *   node tools/workbench-provisioner/cli.mjs <spec.json> --state-dir <dir>   persistent registry
 *
 * With --state-dir the registry is persisted at <dir>/workbench-registry.json;
 * re-running the same spec against the same state dir reuses the workbench:
 * identical workbenchId, identical manifestSha256 and budgetDelta === 0.
 * Cross-run owner-hijack and spec-drift detection replay the persisted
 * domain bindings before provisioning.
 * Exit codes: 0 success, 2 invalid usage, 3 rejected spec (fail-closed).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import {
  WorkbenchProvisionError,
  canonicalJson,
  createWorkbenchProvisioner,
  normalizedSpecDigest,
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
  if (!specPath || specPath.startsWith("--") || (stateDirFlag !== -1 && !argv[stateDirFlag + 1])) {
    console.error("usage: node tools/workbench-provisioner/cli.mjs <spec.json> [--state-dir <dir>]");
    return 2;
  }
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
      console.log(JSON.stringify({
        workbenchId: persisted.workbenchId,
        domainId,
        budgetDelta: 0,
        reused: true,
        manifestSha256: persisted.manifestSha256,
        registry: state.file,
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
    mkdirSync(path.dirname(state.file), { recursive: true });
    writeFileSync(state.file, `${JSON.stringify(canonicalJson(state), null, 2)}\n`);
    console.log(JSON.stringify({ ...result, registry: state.file }, null, 2));
    return 0;
  }

  console.log(JSON.stringify(provisioner.provisionWorkbench(spec), null, 2));
  return 0;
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
