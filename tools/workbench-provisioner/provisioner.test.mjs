import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import process from "node:process";
import {
  CONTROL_PLANE_BYTES_HARD_CAP,
  WorkbenchProvisionError,
  createWorkbenchProvisioner,
  manifestSha256,
  normalizedSpecDigest,
  validateWorkbenchSpec,
} from "./provisioner.mjs";

const TOOL_DIR = path.resolve(import.meta.dirname);
const BLOG_SPEC_PATH = path.join(TOOL_DIR, "fixtures", "blog-domain.spec.json");
const blogSpec = JSON.parse(readFileSync(BLOG_SPEC_PATH, "utf8"));

function expectReject(fn, code) {
  assert.throws(fn, (error) => error instanceof WorkbenchProvisionError && error.code === code);
}

function cloneSpec(overrides = {}) {
  // JSON round-trip keeps the spec dependency-free and lint-clean (no
  // structuredClone global under the tools eslint config).
  return JSON.parse(JSON.stringify({ ...blogSpec, ...overrides }));
}

test("schema and blog fixture are present and the fixture validates", () => {
  assert.ok(existsSync(path.join(TOOL_DIR, "workbench.spec.schema.json")), "schema file must exist");
  const normalized = validateWorkbenchSpec(blogSpec);
  assert.equal(normalized.domainId, "f9b5682c");
  assert.equal(normalized.domainOwnerAgentId, "8b44befd");
  assert.equal(normalized.artifactExchange.mode, "reference-only");
  assert.ok(normalized.artifactExchange.maxControlPlaneBytes <= CONTROL_PLANE_BYTES_HARD_CAP);
  assert.equal(normalized.slots.every((slot) => slot.type === "card" || slot.type === "view"), true);
});

test("positive: first provisioning of the blog domain produces a valid manifest with reference-only exchange", () => {
  const provisioner = createWorkbenchProvisioner();
  const result = provisioner.provisionWorkbench(blogSpec);
  assert.equal(result.workbenchId, "wb-f9b5682c");
  assert.equal(result.reused, false);
  assert.equal(result.budgetDelta, 1);
  assert.match(result.manifestSha256, /^[0-9a-f]{64}$/);
  assert.equal(result.manifest.schemaVersion, "workbench-manifest-v1");
  assert.deepEqual(result.manifest.ownerBinding, { domainId: "f9b5682c", domainOwnerAgentId: "8b44befd" });
  assert.equal(result.manifest.kernel.singleDomainOwnerBinding, true);
  assert.equal(result.manifest.kernel.crossZoneArtifactExchange, "read-only-reference");
  assert.equal(result.manifest.kernel.failClosed, true);
  assert.equal(result.manifest.kernel.inlineBodyAllowed, false);
  assert.equal(result.manifest.artifactExchange.mode, "reference-only");
  assert.equal(result.manifest.artifactExchange.inlineBodyAllowed, false);
  assert.equal(manifestSha256(result.manifest), result.manifestSha256);
});

test("idempotence: provisioning the same domainId twice returns identical workbenchId, digest and budgetDelta === 0", () => {
  const provisioner = createWorkbenchProvisioner();
  const first = provisioner.provisionWorkbench(blogSpec);
  const second = provisioner.provisionWorkbench(cloneSpec());
  assert.equal(first.workbenchId, second.workbenchId);
  assert.equal(first.manifestSha256, second.manifestSha256);
  assert.equal(second.budgetDelta, 0);
  assert.equal(second.reused, true);
  // Manifest is structurally identical between runs.
  assert.deepEqual(first.manifest, second.manifest);
});

test("multi-domain isolation: a second domain does not overwrite the first", () => {
  const provisioner = createWorkbenchProvisioner();
  const first = provisioner.provisionWorkbench(blogSpec);
  const podcastSpec = cloneSpec({
    domainId: "podcast-studio-01",
    domainOwnerAgentId: "agent-podcast-owner",
    businessKey: "podcast-studio-workbench",
    title: "播客工作室工作台",
  });
  const second = provisioner.provisionWorkbench(podcastSpec);
  assert.notEqual(first.workbenchId, second.workbenchId);
  assert.equal(second.workbenchId, "wb-podcast-studio-01");
  assert.notEqual(first.manifestSha256, second.manifestSha256);
  // The first domain is unchanged after the second provisioning.
  const firstAfter = provisioner.getWorkbench("f9b5682c");
  assert.equal(firstAfter.manifestSha256, first.manifestSha256);
  assert.equal(firstAfter.workbenchId, "wb-f9b5682c");
  // And the first spec still reuses idempotently.
  const repeat = provisioner.provisionWorkbench(cloneSpec());
  assert.equal(repeat.budgetDelta, 0);
  assert.equal(repeat.manifestSha256, first.manifestSha256);
});

test("negative: missing domainOwnerAgentId is hard rejected", () => {
  const spec = cloneSpec();
  delete spec.domainOwnerAgentId;
  expectReject(() => validateWorkbenchSpec(spec), "MISSING_DOMAIN_OWNER");
  expectReject(() => createWorkbenchProvisioner().provisionWorkbench(spec), "MISSING_DOMAIN_OWNER");
});

test("negative: a different owner cannot hijack an existing domainId", () => {
  const provisioner = createWorkbenchProvisioner();
  provisioner.provisionWorkbench(blogSpec);
  expectReject(
    () => provisioner.provisionWorkbench(cloneSpec({ domainOwnerAgentId: "agent-rogue-owner" })),
    "OWNER_HIJACK_FORBIDDEN",
  );
  // The legitimate owner still reuses idempotently after the hijack attempt.
  const repeat = provisioner.provisionWorkbench(cloneSpec());
  assert.equal(repeat.budgetDelta, 0);
  assert.equal(repeat.manifest.ownerBinding.domainOwnerAgentId, "8b44befd");
});

test("negative: inline body transport in the spec is hard rejected", () => {
  expectReject(
    () => validateWorkbenchSpec(cloneSpec({ artifactExchange: { mode: "inline-body", maxControlPlaneBytes: 4096 } })),
    "EXCHANGE_MODE_NOT_REFERENCE_ONLY",
  );
  expectReject(
    () => validateWorkbenchSpec(cloneSpec({ artifactExchange: { mode: "reference-only", maxControlPlaneBytes: 4096, inlineBodyAllowed: true } })),
    "INLINE_BODY_FORBIDDEN",
  );
});

test("negative: control-plane bound above the 4096 hard cap is hard rejected", () => {
  expectReject(
    () => validateWorkbenchSpec(cloneSpec({ artifactExchange: { mode: "reference-only", maxControlPlaneBytes: 8192 } })),
    "CONTROL_PLANE_BOUND_EXCEEDS_LIMIT",
  );
});

test("negative: unknown or illegal slot types are hard rejected", () => {
  const unknownType = cloneSpec();
  unknownType.slots[0].type = "dashboard-wall";
  expectReject(() => validateWorkbenchSpec(unknownType), "UNKNOWN_SLOT_TYPE");
  const missingKey = cloneSpec();
  delete missingKey.slots[1].key;
  expectReject(() => validateWorkbenchSpec(missingKey), "INVALID_SLOT");
  const duplicateKey = cloneSpec();
  duplicateKey.slots[1].key = duplicateKey.slots[0].key;
  expectReject(() => validateWorkbenchSpec(duplicateKey), "INVALID_SLOT");
});

test("negative: unknown spec fields and malformed provenance are hard rejected", () => {
  expectReject(() => validateWorkbenchSpec(cloneSpec({ freeText: "narrative body" })), "UNKNOWN_SPEC_FIELD");
  const badCommit = cloneSpec();
  badCommit.provenance.sourceCommit = "deadbeef";
  expectReject(() => validateWorkbenchSpec(badCommit), "INVALID_PROVENANCE");
});

test("negative: same domainId + owner with a different spec is a hard reject, not a silent update", () => {
  const provisioner = createWorkbenchProvisioner();
  provisioner.provisionWorkbench(blogSpec);
  const drifted = cloneSpec({ title: "博客发布工作台（改版）" });
  expectReject(() => provisioner.provisionWorkbench(drifted), "WORKBENCH_SPEC_MISMATCH");
  assert.notEqual(normalizedSpecDigest(drifted), normalizedSpecDigest(blogSpec));
});

test("cli e2e: two persistent runs on the blog fixture are budget-neutral and identical", () => {
  const cli = path.join(TOOL_DIR, "cli.mjs");
  const stateDir = mkdtempSync(path.join(tmpdir(), "wb-provisioner-"));
  try {
    const first = spawnSync(process.execPath, [cli, BLOG_SPEC_PATH, "--state-dir", stateDir], { encoding: "utf8" });
    assert.equal(first.status, 0, first.stderr);
    const firstOut = JSON.parse(first.stdout);
    assert.equal(firstOut.workbenchId, "wb-f9b5682c");
    assert.equal(firstOut.budgetDelta, 1);
    assert.equal(firstOut.reused, false);

    const second = spawnSync(process.execPath, [cli, BLOG_SPEC_PATH, "--state-dir", stateDir], { encoding: "utf8" });
    assert.equal(second.status, 0, second.stderr);
    const secondOut = JSON.parse(second.stdout);
    assert.equal(secondOut.workbenchId, firstOut.workbenchId);
    assert.equal(secondOut.manifestSha256, firstOut.manifestSha256);
    assert.equal(secondOut.budgetDelta, 0);
    assert.equal(secondOut.reused, true);

    // Cross-run owner hijack is rejected by the persisted registry.
    const hijackSpecPath = path.join(stateDir, "hijack.spec.json");
    const hijackSpec = cloneSpec({ domainOwnerAgentId: "agent-rogue-owner" });
    writeFileSync(hijackSpecPath, JSON.stringify(hijackSpec, null, 2));
    const hijack = spawnSync(process.execPath, [cli, hijackSpecPath, "--state-dir", stateDir], { encoding: "utf8" });
    assert.equal(hijack.status, 3);
    assert.match(hijack.stderr, /OWNER_HIJACK_FORBIDDEN/);

    // Registry file records the domain binding.
    const registry = JSON.parse(readFileSync(path.join(stateDir, "workbench-registry.json"), "utf8"));
    assert.equal(registry.workbenches.f9b5682c.domainOwnerAgentId, "8b44befd");
  } finally {
    rmSync(stateDir, { recursive: true, force: true });
  }
});
