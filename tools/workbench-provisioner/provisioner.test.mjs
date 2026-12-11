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
  buildItOpsRegistryFragments,
  buildProjectManifest,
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

test("positive: UUID domain and owner identifiers are accepted and remain bound", () => {
  const spec = cloneSpec({
    domainId: "cdb96dbf-8560-461a-a769-7afb8e438628",
    domainOwnerAgentId: "dc702687-6515-4a2a-91ae-e572a9bbd766",
  });
  const result = createWorkbenchProvisioner().provisionWorkbench(spec);
  assert.equal(result.workbenchId, "wb-cdb96dbf-8560-461a-a769-7afb8e438628");
  assert.deepEqual(result.manifest.ownerBinding, {
    domainId: "cdb96dbf-8560-461a-a769-7afb8e438628",
    domainOwnerAgentId: "dc702687-6515-4a2a-91ae-e572a9bbd766",
  });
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

// ---------------------------------------------------------------------------
// Hosting modes, placement, IT registry fragments and promotion contracts.
// ---------------------------------------------------------------------------

function hostingSpec() {
  return cloneSpec({
    businessKey: "blog-publishing",
    hosting: { mode: "embedded-route", routePath: "/w/blog-publishing" },
    placement: { mode: "base-subdir", subdir: "projects/blog-publishing" },
  });
}

test("hosting: embedded-route + base-subdir emits a projects manifest with zero new ports and valid IT fragments", () => {
  const provisioner = createWorkbenchProvisioner();
  const result = provisioner.provisionWorkbench(hostingSpec());
  assert.equal(result.workbenchId, "wb-f9b5682c");
  assert.equal(result.manifest.hosting.mode, "embedded-route");
  assert.equal(result.manifest.hosting.port, undefined);
  assert.equal(result.manifest.placement.mode, "base-subdir");
  assert.equal(result.manifest.placement.directory, "projects/blog-publishing");
  const fragments = buildItOpsRegistryFragments(result);
  assert.match(fragments.serviceEntry.resource_id, /^service:/);
  assert.equal(fragments.serviceEntry.ports.length, 0);
  assert.equal(fragments.serviceEntry.environment, "PRODUCTION");
  assert.equal(fragments.serviceEntry.owner, "8b44befd");
  assert.equal(fragments.serviceEntry.deployment_manifest, "mayf3/mayf3-hybrid-workbench@874861c1afd102c9d459ee48b6549661c4abdf98:projects/blog-publishing");
  assert.match(fragments.routeEntry.resource_id, /^route:/);
  assert.equal(fragments.routeEntry.path, "/w/blog-publishing");
  assert.equal(typeof fragments.routeEntry.target_port, "number");
  assert.equal(fragments.routeEntry.target_service, fragments.serviceEntry.resource_id);
  const projectManifest = buildProjectManifest(result);
  assert.equal(projectManifest.directory, "projects/blog-publishing");
  assert.equal(projectManifest.routePath, "/w/blog-publishing");
  // Idempotence on the hosting-shaped spec.
  const repeat = provisioner.provisionWorkbench(hostingSpec());
  assert.equal(repeat.budgetDelta, 0);
  assert.equal(repeat.manifestSha256, result.manifestSha256);
});

test("hosting: standalone-service with IT approval and a free port allocates the port", () => {
  const provisioner = createWorkbenchProvisioner();
  const spec = hostingSpec();
  spec.hosting = { mode: "standalone-service", routePath: "/w/blog-publishing", standalone: { port: 9021, itOpsApprovalId: "ITOPS-APP-001" } };
  const result = provisioner.provisionWorkbench(spec);
  assert.equal(result.manifest.hosting.mode, "standalone-service");
  assert.equal(result.manifest.hosting.port, 9021);
  const fragments = buildItOpsRegistryFragments(result);
  assert.deepEqual(fragments.serviceEntry.ports, ["9021"]);
  assert.equal(fragments.routeEntry.target_port, 9021);
});

test("hosting: embedded-route with an inline port declaration is hard rejected", () => {
  const provisioner = createWorkbenchProvisioner();
  const spec = hostingSpec();
  spec.hosting = { mode: "embedded-route", routePath: "/w/blog-publishing", standalone: { port: 9022, itOpsApprovalId: "ITOPS-APP-002" } };
  expectReject(() => provisioner.provisionWorkbench(spec), "EMBEDDED_PORT_FORBIDDEN");
});

test("hosting: standalone-service without an IT approval id is hard rejected", () => {
  const provisioner = createWorkbenchProvisioner();
  const spec = hostingSpec();
  spec.hosting = { mode: "standalone-service", routePath: "/w/blog-publishing", standalone: { port: 9023 } };
  expectReject(() => provisioner.provisionWorkbench(spec), "MISSING_IT_OPS_APPROVAL");
});

test("hosting: a port inside the protected core set is hard rejected", () => {
  const provisioner = createWorkbenchProvisioner();
  const spec = hostingSpec();
  spec.hosting = { mode: "standalone-service", routePath: "/w/blog-publishing", standalone: { port: 8989, itOpsApprovalId: "ITOPS-APP-003" } };
  expectReject(() => provisioner.provisionWorkbench(spec), "CORE_PORT_CONFLICT");
});

test("hosting: a port already allocated by another workbench is hard rejected", () => {
  const provisioner = createWorkbenchProvisioner();
  const first = hostingSpec();
  first.hosting = { mode: "standalone-service", routePath: "/w/blog-publishing", standalone: { port: 9024, itOpsApprovalId: "ITOPS-APP-004" } };
  provisioner.provisionWorkbench(first);
  const second = hostingSpec();
  second.domainId = "podcast-studio-01";
  second.businessKey = "podcast-publishing";
  second.placement = { mode: "base-subdir", subdir: "projects/podcast-publishing" };
  second.hosting = { mode: "standalone-service", routePath: "/w/podcast-publishing", standalone: { port: 9024, itOpsApprovalId: "ITOPS-APP-005" } };
  expectReject(() => provisioner.provisionWorkbench(second), "PORT_ALREADY_ALLOCATED");
});

test("hosting: a different domain cannot take an existing businessKey (directory and route collision)", () => {
  const provisioner = createWorkbenchProvisioner();
  provisioner.provisionWorkbench(hostingSpec());
  const squatter = hostingSpec();
  squatter.domainId = "news-studio-01";
  squatter.domainOwnerAgentId = "agent-news-owner";
  expectReject(() => provisioner.provisionWorkbench(squatter), "BUSINESS_KEY_TAKEN");
});

test("promotion: embedded to standalone keeps identity and kernel immutable", () => {
  const provisioner = createWorkbenchProvisioner();
  const first = provisioner.provisionWorkbench(hostingSpec());
  const promoted = provisioner.promoteWorkbenchHosting({
    domainId: "f9b5682c",
    port: 9030,
    itOpsApprovalId: "ITOPS-APP-010",
    externalRepo: { repoUrl: "https://github.com/mayf3/blog-workbench", commitSha: "a".repeat(40) },
    expectedDomainOwnerAgentId: "8b44befd",
  });
  assert.equal(promoted.workbenchId, first.workbenchId);
  assert.equal(promoted.manifest.workbenchId, first.workbenchId);
  assert.equal(promoted.manifest.domainId, first.manifest.domainId);
  assert.equal(promoted.manifest.ownerBinding.domainOwnerAgentId, "8b44befd");
  assert.deepEqual(promoted.manifest.kernel, first.manifest.kernel);
  assert.equal(promoted.manifest.hosting.mode, "standalone-service");
  assert.equal(promoted.manifest.hosting.port, 9030);
  assert.equal(promoted.manifest.placement.mode, "external-repo");
  assert.equal(promoted.budgetDelta, 0);
});

test("promotion: owner hijack and inline-body relaxation are hard rejected", () => {
  const provisioner = createWorkbenchProvisioner();
  provisioner.provisionWorkbench(hostingSpec());
  expectReject(
    () => provisioner.promoteWorkbenchHosting({
      domainId: "f9b5682c", port: 9031, itOpsApprovalId: "ITOPS-APP-011",
      externalRepo: { repoUrl: "https://github.com/mayf3/blog-workbench", commitSha: "b".repeat(40) },
      expectedDomainOwnerAgentId: "agent-rogue-owner",
    }),
    "OWNER_HIJACK_FORBIDDEN",
  );
  expectReject(
    () => provisioner.promoteWorkbenchHosting({
      domainId: "f9b5682c", port: 9031, itOpsApprovalId: "ITOPS-APP-011",
      externalRepo: { repoUrl: "https://github.com/mayf3/blog-workbench", commitSha: "b".repeat(40) },
      inlineBodyAllowed: true,
    }),
    "INLINE_BODY_FORBIDDEN",
  );
});

test("promotion: core port, occupied port, missing repo and unknown domain are hard rejected", () => {
  const provisioner = createWorkbenchProvisioner();
  provisioner.provisionWorkbench(hostingSpec());
  const base = { domainId: "f9b5682c", itOpsApprovalId: "ITOPS-APP-012" };
  expectReject(
    () => provisioner.promoteWorkbenchHosting({ ...base, port: 4001, externalRepo: { repoUrl: "https://x", commitSha: "c".repeat(40) } }),
    "CORE_PORT_CONFLICT",
  );
  const other = hostingSpec();
  other.domainId = "podcast-studio-01";
  other.businessKey = "podcast-publishing";
  other.placement = { mode: "base-subdir", subdir: "projects/podcast-publishing" };
  other.hosting = { mode: "standalone-service", routePath: "/w/podcast-publishing", standalone: { port: 9024, itOpsApprovalId: "ITOPS-APP-005" } };
  provisioner.provisionWorkbench(other);
  console.error("DEBUG domains:", JSON.stringify([...provisioner.domains].map(([k, v]) => ({ k, hosting: v.hosting }))));
  expectReject(
    () => provisioner.promoteWorkbenchHosting({ ...base, port: 9024, externalRepo: { repoUrl: "https://x", commitSha: "c".repeat(40) } }),
    "PORT_ALREADY_ALLOCATED",
  );
  expectReject(
    () => provisioner.promoteWorkbenchHosting({ ...base, port: 9032 }),
    "MISSING_EXTERNAL_REPO",
  );
  expectReject(
    () => provisioner.promoteWorkbenchHosting({ ...base, domainId: "ghost-domain-01", port: 9033, externalRepo: { repoUrl: "https://x", commitSha: "d".repeat(40) } }),
    "WORKBENCH_NOT_FOUND",
  );
});

test("hosting: routePath must equal /w/<businessKey>", () => {
  const provisioner = createWorkbenchProvisioner();
  const spec = hostingSpec();
  spec.hosting = { mode: "embedded-route", routePath: "/w/other-key" };
  expectReject(() => provisioner.provisionWorkbench(spec), "ROUTE_PATH_MISMATCH");
});

test("itops fragments: the committed blog-publishing sample satisfies the declared-registry structural contract", () => {
  const fragments = JSON.parse(readFileSync(path.join(TOOL_DIR, "../../projects/blog-publishing/itops-fragments.json"), "utf8"));
  assert.match(fragments.serviceEntry.resource_id, /^service:/);
  assert.match(fragments.routeEntry.resource_id, /^route:/);
  assert.equal(fragments.serviceEntry.ports.length, 0);
  assert.equal(fragments.serviceEntry.must_run_24x7, false);
  assert.equal(fragments.routeEntry.target_service, fragments.serviceEntry.resource_id);
  assert.equal(fragments.serviceEntry.healthcheck, fragments.routeEntry.path);
});
