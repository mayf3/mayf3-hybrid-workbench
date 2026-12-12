/** Declarative per-domain business workbench provisioner (idempotent, fail-closed).
 *
 * Contracts implemented here:
 * 1. Declarative spec (`workbench.spec.schema.json`) — allowlisted fields only;
 *    reference-only artifact exchange with a control-plane bound capped at
 *    4096 bytes; inline body transport is structurally forbidden.
 * 2. Idempotent per-domain derivation — provisioning the same domainId twice
 *    with the same spec returns the identical workbenchId, an identical
 *    manifest SHA-256 digest and `budgetDelta === 0`. The first provisioning
 *    of a domain costs one budget unit.
 * 3. Immutable safety kernel — single-domain owner binding, cross-zone
 *    read-only reference exchange, fail-closed interception. An existing
 *    domainId cannot be hijacked by a different domainOwnerAgentId.
 *
 * Formal counterpart: the idempotent provisioning, kernel-invariant
 * preservation and thin control-plane slices of mayf3/primitives#38 (merged
 * at e46a165). The reference-only exchange contract these specs bind to is
 * implemented end-to-end by dsh-agent-core#720 (merged at 5d0ef12ed).
 * Names stay plain engineering terms; formal symbol names do not leak here.
 */
import { createHash } from "node:crypto";

export const WORKBENCH_MANIFEST_SCHEMA = "workbench-manifest-v1";
export const WORKBENCH_KERNEL_SCHEMA = "workbench-kernel-v1";
export const WORKBENCH_PROJECT_MANIFEST_SCHEMA = "workbench-project-manifest-v1";
export const CONTROL_PLANE_BYTES_HARD_CAP = 4096;

export const SLOT_TYPES = Object.freeze(["card", "view"]);

/** Ports protected for the four core services; workbench hosting may never
 * bind them (zero rogue processes). */
export const CORE_PORTS = Object.freeze([8788, 8795, 8989, 4001]);

export const HOSTING_MODES = Object.freeze(["embedded-route", "standalone-service"]);
export const PLACEMENT_MODES = Object.freeze(["base-subdir", "external-repo"]);

const SPEC_FIELDS = Object.freeze([
  "domainId",
  "domainOwnerAgentId",
  "businessKey",
  "title",
  "slots",
  "artifactExchange",
  "provenance",
  "hosting",
  "placement",
]);

const DOMAIN_ID_PATTERN = /^(?:[a-z0-9][a-z0-9-]{0,63}|[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/;
const FULL_COMMIT_PATTERN = /^[0-9a-f]{40}$/;

export class WorkbenchProvisionError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "WorkbenchProvisionError";
    this.code = code;
  }
}

function fail(code, message) {
  throw new WorkbenchProvisionError(code, message);
}

function sha256(text) {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

/** Deterministic canonical JSON: recursively sorted object keys. */
export function canonicalJson(value, depth = 0) {
  if (depth > 32) fail("INVALID_SPEC", "spec nesting is too deep");
  if (Array.isArray(value)) return value.map((item) => canonicalJson(item, depth + 1));
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.keys(value).sort().map((key) => [key, canonicalJson(value[key], depth + 1)]),
    );
  }
  return value;
}

function requireNonEmptyString(spec, field) {
  const value = spec[field];
  if (typeof value !== "string" || value.length === 0) {
    fail(field === "domainOwnerAgentId" ? "MISSING_DOMAIN_OWNER" : "INVALID_SPEC", `${field} must be a non-empty string`);
  }
  return value;
}

function validateArtifactExchange(exchange) {
  if (!exchange || typeof exchange !== "object" || Array.isArray(exchange)) {
    fail("INVALID_SPEC", "artifactExchange must be an object");
  }
  for (const key of Object.keys(exchange)) {
    if (!["mode", "maxControlPlaneBytes", "inlineBodyAllowed"].includes(key)) {
      fail("UNKNOWN_SPEC_FIELD", `artifactExchange.${key} is not part of the spec allowlist`);
    }
  }
  if (exchange.mode !== "reference-only") {
    fail("EXCHANGE_MODE_NOT_REFERENCE_ONLY", `artifactExchange.mode must be "reference-only", got ${JSON.stringify(exchange.mode)}`);
  }
  if (exchange.inlineBodyAllowed === true) {
    fail("INLINE_BODY_FORBIDDEN", "artifactExchange.inlineBodyAllowed must not be true: inline body transport is forbidden");
  }
  if (exchange.inlineBodyAllowed !== undefined && exchange.inlineBodyAllowed !== false) {
    fail("INVALID_SPEC", "artifactExchange.inlineBodyAllowed must be a boolean false when present");
  }
  const bound = exchange.maxControlPlaneBytes;
  if (typeof bound !== "number" || !Number.isInteger(bound) || bound < 1) {
    fail("INVALID_SPEC", "artifactExchange.maxControlPlaneBytes must be a positive integer");
  }
  if (bound > CONTROL_PLANE_BYTES_HARD_CAP) {
    fail("CONTROL_PLANE_BOUND_EXCEEDS_LIMIT", `maxControlPlaneBytes ${bound} exceeds the ${CONTROL_PLANE_BYTES_HARD_CAP} byte hard cap`);
  }
  return { mode: exchange.mode, maxControlPlaneBytes: bound, inlineBodyAllowed: false };
}

function validateSlots(slots) {
  if (!Array.isArray(slots) || slots.length === 0) {
    fail("INVALID_SPEC", "slots must be a non-empty array");
  }
  const seen = new Set();
  return slots.map((slot, index) => {
    if (!slot || typeof slot !== "object" || Array.isArray(slot)) {
      fail("INVALID_SLOT", `slots[${index}] must be an object`);
    }
    for (const key of Object.keys(slot)) {
      if (!["type", "key", "title", "sourceArtifactId"].includes(key)) {
        fail("UNKNOWN_SLOT_FIELD", `slots[${index}].${key} is not part of the slot allowlist`);
      }
    }
    if (!SLOT_TYPES.includes(slot.type)) {
      fail("UNKNOWN_SLOT_TYPE", `slots[${index}].type ${JSON.stringify(slot.type)} is not an allowlisted slot type`);
    }
    if (typeof slot.key !== "string" || slot.key.length === 0) {
      fail("INVALID_SLOT", `slots[${index}].key must be a non-empty string`);
    }
    if (seen.has(slot.key)) {
      fail("INVALID_SLOT", `duplicate slot key: ${slot.key}`);
    }
    seen.add(slot.key);
    const normalized = { type: slot.type, key: slot.key };
    if (slot.title !== undefined) normalized.title = slot.title;
    if (slot.sourceArtifactId !== undefined) normalized.sourceArtifactId = slot.sourceArtifactId;
    return normalized;
  });
}

function validateProvenance(provenance) {
  if (!provenance || typeof provenance !== "object" || Array.isArray(provenance)) {
    fail("INVALID_PROVENANCE", "provenance must be an object");
  }
  for (const key of Object.keys(provenance)) {
    if (!["sourceRepo", "sourceCommit", "declaredAt"].includes(key)) {
      fail("UNKNOWN_SPEC_FIELD", `provenance.${key} is not part of the spec allowlist`);
    }
  }
  if (typeof provenance.sourceRepo !== "string" || provenance.sourceRepo.length === 0) {
    fail("INVALID_PROVENANCE", "provenance.sourceRepo must be a non-empty string");
  }
  if (typeof provenance.sourceCommit !== "string" || !FULL_COMMIT_PATTERN.test(provenance.sourceCommit)) {
    fail("INVALID_PROVENANCE", "provenance.sourceCommit must be a full 40-hex git commit SHA");
  }
  return { sourceRepo: provenance.sourceRepo, sourceCommit: provenance.sourceCommit, declaredAt: provenance.declaredAt };
}

/** Validate the hosting declaration. Defaults to embedded-route with the
 * canonical /w/<businessKey> route. Fail-closed rules:
 * - embedded-route must not carry any standalone block (zero new processes,
 *   zero new ports — an inline port declaration is a hard reject);
 * - standalone-service requires standalone.port (1..65535) and
 *   standalone.itOpsApprovalId;
 * - routePath, when present, must equal /w/<businessKey>. */
function validateHosting(hosting, businessKey) {
  if (hosting === undefined) {
    return { mode: "embedded-route", routePath: `/w/${businessKey}`, standalone: undefined };
  }
  if (!hosting || typeof hosting !== "object" || Array.isArray(hosting)) {
    fail("INVALID_SPEC", "hosting must be an object");
  }
  for (const key of Object.keys(hosting)) {
    if (!["mode", "routePath", "standalone"].includes(key)) {
      fail("UNKNOWN_SPEC_FIELD", `hosting.${key} is not part of the spec allowlist`);
    }
  }
  const mode = hosting.mode === undefined ? "embedded-route" : hosting.mode;
  if (!HOSTING_MODES.includes(mode)) {
    fail("INVALID_HOSTING_MODE", `hosting.mode ${JSON.stringify(mode)} is not an allowlisted hosting mode`);
  }
  if (mode === "embedded-route" && hosting.standalone !== undefined) {
    if (hosting.standalone && hosting.standalone.port !== undefined) {
      fail("EMBEDDED_PORT_FORBIDDEN", "embedded-route hosting opens zero new ports; standalone.port is forbidden");
    }
    fail("STANDALONE_NOT_ALLOWED_EMBEDDED", "hosting.standalone is only legal under standalone-service mode");
  }
  let standalone;
  if (hosting.standalone !== undefined) {
    const st = hosting.standalone;
    if (!st || typeof st !== "object" || Array.isArray(st)) {
      fail("INVALID_SPEC", "hosting.standalone must be an object");
    }
    for (const key of Object.keys(st)) {
      if (!["port", "itOpsApprovalId"].includes(key)) {
        fail("UNKNOWN_SPEC_FIELD", `hosting.standalone.${key} is not part of the spec allowlist`);
      }
    }
    if (typeof st.port !== "number" || !Number.isInteger(st.port) || st.port < 1 || st.port > 65535) {
      fail("MISSING_STANDALONE_PORT", "hosting.standalone.port must be an integer in 1..65535");
    }
    if (typeof st.itOpsApprovalId !== "string" || st.itOpsApprovalId.length === 0) {
      fail("MISSING_IT_OPS_APPROVAL", "standalone-service hosting requires a non-empty hosting.standalone.itOpsApprovalId");
    }
    standalone = { port: st.port, itOpsApprovalId: st.itOpsApprovalId };
  }
  const routePath = hosting.routePath === undefined ? `/w/${businessKey}` : hosting.routePath;
  if (typeof routePath !== "string" || !/^\/w\/[a-z0-9][a-z0-9-]{0,63}$/.test(routePath)) {
    fail("ROUTE_PATH_INVALID", 'hosting.routePath must match /w/<businessKey>');
  }
  if (routePath !== `/w/${businessKey}`) {
    fail("ROUTE_PATH_MISMATCH", `hosting.routePath must equal /w/${businessKey}`);
  }
  return { mode, routePath, standalone };
}

/** Validate the repository placement. Defaults to base-subdir at
 * projects/<businessKey>; external-repo requires the external repository
 * address and its pinned 40-hex commit. */
function validatePlacement(placement, businessKey) {
  if (placement === undefined) {
    return { mode: "base-subdir", subdir: `projects/${businessKey}`, externalRepo: undefined };
  }
  if (!placement || typeof placement !== "object" || Array.isArray(placement)) {
    fail("INVALID_SPEC", "placement must be an object");
  }
  for (const key of Object.keys(placement)) {
    if (!["mode", "subdir", "externalRepo"].includes(key)) {
      fail("UNKNOWN_SPEC_FIELD", `placement.${key} is not part of the spec allowlist`);
    }
  }
  const mode = placement.mode === undefined ? "base-subdir" : placement.mode;
  if (!PLACEMENT_MODES.includes(mode)) {
    fail("INVALID_PLACEMENT_MODE", `placement.mode ${JSON.stringify(mode)} is not an allowlisted placement mode`);
  }
  const subdir = placement.subdir === undefined ? `projects/${businessKey}` : placement.subdir;
  if (subdir !== `projects/${businessKey}`) {
    fail("SUBDIR_MISMATCH", `placement.subdir is fixed to projects/${businessKey}`);
  }
  let externalRepo;
  if (mode === "base-subdir" && placement.externalRepo !== undefined) {
    fail("EXTERNAL_REPO_NOT_ALLOWED", "placement.externalRepo is only legal under external-repo mode");
  }
  if (placement.externalRepo !== undefined) {
    const er = placement.externalRepo;
    if (!er || typeof er !== "object" || Array.isArray(er)) {
      fail("INVALID_SPEC", "placement.externalRepo must be an object");
    }
    for (const key of Object.keys(er)) {
      if (!["repoUrl", "commitSha"].includes(key)) {
        fail("UNKNOWN_SPEC_FIELD", `placement.externalRepo.${key} is not part of the spec allowlist`);
      }
    }
    if (typeof er.repoUrl !== "string" || er.repoUrl.length === 0) {
      fail("MISSING_EXTERNAL_REPO", "external-repo placement requires a non-empty placement.externalRepo.repoUrl");
    }
    if (typeof er.commitSha !== "string" || !FULL_COMMIT_PATTERN.test(er.commitSha)) {
      fail("MISSING_EXTERNAL_REPO", "placement.externalRepo.commitSha must be a full 40-hex git commit SHA");
    }
    externalRepo = { repoUrl: er.repoUrl, commitSha: er.commitSha };
  }
  if (mode === "external-repo" && externalRepo === undefined) {
    fail("MISSING_EXTERNAL_REPO", "external-repo placement requires placement.externalRepo");
  }
  return { mode, subdir, externalRepo };
}

/**
 * Validate a declarative workbench spec. Fail-closed: unknown fields, missing
 * owner, non-reference-only exchange, oversized control-plane bounds, unknown
 * slot types and malformed provenance are all hard-rejected.
 * Returns the normalized spec.
 */
export function validateWorkbenchSpec(spec) {
  if (!spec || typeof spec !== "object" || Array.isArray(spec)) {
    fail("INVALID_SPEC", "workbench spec must be a plain object");
  }
  for (const key of Object.keys(spec)) {
    if (!SPEC_FIELDS.includes(key)) {
      fail("UNKNOWN_SPEC_FIELD", `spec field "${key}" is not part of the workbench spec allowlist`);
    }
  }
  for (const field of ["domainId", "domainOwnerAgentId", "businessKey", "title"]) {
    requireNonEmptyString(spec, field);
  }
  if (!DOMAIN_ID_PATTERN.test(spec.domainId)) {
    fail("INVALID_SPEC", "domainId must match ^[a-z0-9][a-z0-9-]{0,63}$");
  }
  return {
    domainId: spec.domainId,
    domainOwnerAgentId: spec.domainOwnerAgentId,
    businessKey: spec.businessKey,
    title: spec.title,
    slots: validateSlots(spec.slots),
    artifactExchange: validateArtifactExchange(spec.artifactExchange),
    provenance: validateProvenance(spec.provenance),
    hosting: validateHosting(spec.hosting, spec.businessKey),
    placement: validatePlacement(spec.placement, spec.businessKey),
  };
}

/** Deterministic manifest digest over the canonical JSON of the full manifest. */
export function manifestSha256(manifest) {
  return sha256(JSON.stringify(canonicalJson(manifest)));
}

/** Deterministic digest of the normalized (validated) spec, used for
 * cross-run idempotence and drift detection. */
export function normalizedSpecDigest(spec) {
  return sha256(JSON.stringify(canonicalJson(validateWorkbenchSpec(spec))));
}

/**
 * Create an in-memory provisioner registry. `provisionWorkbench(spec)` derives
 * (first call) or reuses (repeat call) the domain workbench:
 * - reuse: identical workbenchId, identical manifestSha256, budgetDelta === 0;
 * - same domainId with a different owner: OWNER_HIJACK_FORBIDDEN;
 * - same domainId + owner with a different spec: WORKBENCH_SPEC_MISMATCH.
 */
export function createWorkbenchProvisioner({ occupiedPorts = [] } = {}) {
  const domains = new Map();

  function allocatedStandalonePorts(exceptDomainId) {
    const ports = new Set(occupiedPorts);
    for (const [domainId, entry] of domains) {
      if (entry.hosting?.mode === "standalone-service" && domainId !== exceptDomainId) {
        ports.add(entry.hosting.standalone.port);
      }
    }
    return ports;
  }

  function assertPortFree(port, exceptDomainId) {
    if (CORE_PORTS.includes(port)) {
      fail("CORE_PORT_CONFLICT", `port ${port} is a protected core port (${CORE_PORTS.join(", ")})`);
    }
    if (allocatedStandalonePorts(exceptDomainId).has(port)) {
      fail("PORT_ALREADY_ALLOCATED", `port ${port} is already allocated to another service or workbench`);
    }
  }

  function provisionWorkbench(spec) {
    const normalized = validateWorkbenchSpec(spec);
    const domainId = normalized.domainId;
    // Cross-domain injectivity: a business key (and therefore its derived
    // projects/<businessKey> directory and /w/<businessKey> route) belongs to
    // at most one domain.
    for (const [takenDomainId, entry] of domains) {
      if (entry.businessKey === normalized.businessKey && takenDomainId !== domainId) {
        fail(
          "BUSINESS_KEY_TAKEN",
          `businessKey "${normalized.businessKey}" is already bound to domain ${takenDomainId}; projects/${normalized.businessKey} and /w/${normalized.businessKey} would collide`,
        );
      }
    }
    if (normalized.hosting.mode === "standalone-service") {
      assertPortFree(normalized.hosting.standalone.port, domainId);
    }
    const existing = domains.get(domainId);
    if (existing) {
      if (existing.domainOwnerAgentId !== normalized.domainOwnerAgentId) {
        fail(
          "OWNER_HIJACK_FORBIDDEN",
          `domain ${domainId} is already bound to owner ${existing.domainOwnerAgentId}; provisioning with ${normalized.domainOwnerAgentId} is an owner hijack`,
        );
      }
      if (existing.specSha256 !== sha256(JSON.stringify(canonicalJson(normalized)))) {
        fail("WORKBENCH_SPEC_MISMATCH", `domain ${domainId} is already provisioned with a different spec; a spec revision requires an explicit domain re-provision decision`);
      }
      return {
        workbenchId: existing.workbenchId,
        domainId,
        budgetDelta: 0,
        reused: true,
        manifest: existing.manifest,
        manifestSha256: existing.manifestSha256,
      };
    }
    const workbenchId = `wb-${domainId}`;
    const manifest = {
      schemaVersion: WORKBENCH_MANIFEST_SCHEMA,
      workbenchId,
      domainId,
      businessKey: normalized.businessKey,
      title: normalized.title,
      ownerBinding: {
        domainId,
        domainOwnerAgentId: normalized.domainOwnerAgentId,
      },
      slots: normalized.slots,
      artifactExchange: normalized.artifactExchange,
      hosting: {
        mode: normalized.hosting.mode,
        routePath: normalized.hosting.routePath,
        port: normalized.hosting.standalone?.port,
      },
      placement: {
        mode: normalized.placement.mode,
        directory: `projects/${normalized.businessKey}`,
        externalRepo: normalized.placement.externalRepo,
      },
      kernel: {
        schemaVersion: WORKBENCH_KERNEL_SCHEMA,
        singleDomainOwnerBinding: true,
        crossZoneArtifactExchange: "read-only-reference",
        failClosed: true,
        maxControlPlaneBytes: normalized.artifactExchange.maxControlPlaneBytes,
        inlineBodyAllowed: false,
      },
      provenance: normalized.provenance,
    };
    const digest = manifestSha256(manifest);
    domains.set(domainId, {
      workbenchId,
      domainOwnerAgentId: normalized.domainOwnerAgentId,
      businessKey: normalized.businessKey,
      hosting: normalized.hosting,
      placement: normalized.placement,
      specSha256: sha256(JSON.stringify(canonicalJson(normalized))),
      manifest,
      manifestSha256: digest,
    });
    return {
      workbenchId,
      domainId,
      budgetDelta: 1,
      reused: false,
      manifest,
      manifestSha256: digest,
    };
  }

  /** Explicit hosting upgrade: (embedded-route, base-subdir) ->
   * (standalone-service, external-repo). Identity and the safety kernel are
   * immutable; the upgrade requires an IT operations approval id, a port
   * disjoint from CorePorts and occupied ports, and the external repository
   * pin. Any attempt to relax the kernel (inline body transport) or to hijack
   * the owner is a hard reject. */
  function promoteWorkbenchHosting({ domainId, port, itOpsApprovalId, externalRepo, expectedDomainOwnerAgentId, inlineBodyAllowed } = {}) {
    if (inlineBodyAllowed === true) {
      fail("INLINE_BODY_FORBIDDEN", "promotion cannot relax the control-plane policy: inline body transport stays forbidden");
    }
    const existing = domains.get(domainId);
    if (!existing) {
      fail("WORKBENCH_NOT_FOUND", `domain ${domainId} has no provisioned workbench`);
    }
    if (expectedDomainOwnerAgentId !== undefined && expectedDomainOwnerAgentId !== existing.domainOwnerAgentId) {
      fail(
        "OWNER_HIJACK_FORBIDDEN",
        `domain ${domainId} is bound to owner ${existing.domainOwnerAgentId}; promotion as ${expectedDomainOwnerAgentId} is an owner hijack`,
      );
    }
    if (existing.hosting.mode === "standalone-service") {
      fail("ALREADY_STANDALONE", `domain ${domainId} is already hosted as standalone-service`);
    }
    if (typeof port !== "number" || !Number.isInteger(port) || port < 1 || port > 65535) {
      fail("MISSING_STANDALONE_PORT", "promotion requires an integer port in 1..65535");
    }
    assertPortFree(port, domainId);
    if (typeof itOpsApprovalId !== "string" || itOpsApprovalId.length === 0) {
      fail("MISSING_IT_OPS_APPROVAL", "promotion requires a non-empty itOpsApprovalId");
    }
    if (!externalRepo || typeof externalRepo !== "object"
        || typeof externalRepo.repoUrl !== "string" || externalRepo.repoUrl.length === 0
        || typeof externalRepo.commitSha !== "string" || !FULL_COMMIT_PATTERN.test(externalRepo.commitSha)) {
      fail("MISSING_EXTERNAL_REPO", "promotion requires externalRepo { repoUrl, commitSha (40-hex) }");
    }
    const promotedManifest = {
      ...existing.manifest,
      hosting: {
        mode: "standalone-service",
        routePath: existing.hosting.routePath,
        port,
      },
      placement: {
        mode: "external-repo",
        directory: `projects/${existing.businessKey}`,
        externalRepo: { repoUrl: externalRepo.repoUrl, commitSha: externalRepo.commitSha },
      },
    };
    const digest = manifestSha256(promotedManifest);
    existing.hosting = { mode: "standalone-service", routePath: existing.hosting.routePath, standalone: { port, itOpsApprovalId } };
    existing.placement = { mode: "external-repo", subdir: `projects/${existing.businessKey}`, externalRepo };
    existing.manifest = promotedManifest;
    existing.manifestSha256 = digest;
    return {
      workbenchId: existing.workbenchId,
      domainId,
      budgetDelta: 0,
      reused: true,
      promoted: true,
      manifest: promotedManifest,
      manifestSha256: digest,
    };
  }

  function getWorkbench(domainId) {
    const existing = domains.get(domainId);
    if (!existing) return null;
    return {
      workbenchId: existing.workbenchId,
      domainId,
      domainOwnerAgentId: existing.domainOwnerAgentId,
      manifest: existing.manifest,
      manifestSha256: existing.manifestSha256,
    };
  }

  return { provisionWorkbench, promoteWorkbenchHosting, getWorkbench, domains };
}

// ---------------------------------------------------------------------------
// Native IT operations registry output (declared-registry-v1).
//
// The fragments below use it-ops-control-plane's declared-registry-v1
// structure. The caller must supply the location of an already committed
// project manifest. Spec provenance describes the generation input; it does
// not establish where the generated artifact exists. Consumer validation and
// registration remain separate from generation.
// ---------------------------------------------------------------------------

/** Build the projects/<businessKey> workbench manifest from a provisioning
 * result. Pure: no filesystem access. */
export function buildProjectManifest(result) {
  const m = result.manifest;
  return {
    schemaVersion: WORKBENCH_PROJECT_MANIFEST_SCHEMA,
    workbenchId: m.workbenchId,
    domainId: m.domainId,
    businessKey: m.businessKey,
    title: m.title,
    ownerBinding: m.ownerBinding,
    directory: m.placement.directory,
    routePath: m.hosting.routePath,
    hosting: { mode: m.hosting.mode, port: m.hosting.port },
    placement: { mode: m.placement.mode, externalRepo: m.placement.externalRepo },
    kernel: m.kernel,
    artifactExchange: m.artifactExchange,
    provenance: m.provenance,
    manifestSha256: result.manifestSha256,
  };
}

/** Parse an explicit GitHub repository/commit/path artifact coordinate.
 * This pure parser checks shape only. The CLI also checks the committed
 * bytes in the supplied artifact checkout before writing registry fragments. */
export function parseDeploymentManifestReference(reference) {
  if (typeof reference !== "string" || reference.length === 0) {
    fail("MISSING_DEPLOYMENT_MANIFEST", "registry fragments require an explicit committed deployment manifest; spec provenance is not an artifact location");
  }
  const match = /^([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)@([0-9a-f]{40}):(.+)$/.exec(reference);
  if (!match) {
    fail("INVALID_DEPLOYMENT_MANIFEST", "deployment manifest must be owner/repo@<full-40-hex-commit>:<project-manifest-path>");
  }
  return { repository: match[1], commit: match[2], path: match[3] };
}

/** Build the declared-registry-v1 service + route entries for a provisioned
 * workbench. embedded-route workbenches declare zero ports (static-files
 * behind the base reverse proxy); standalone workbenches declare their
 * bound port. deploymentManifest is a separately verified artifact reference,
 * never inferred from the specification's sourceCommit. */
export function buildItOpsRegistryFragments(result, { deploymentManifest } = {}) {
  const m = result.manifest;
  const reference = parseDeploymentManifestReference(deploymentManifest);
  if (reference.path !== `${m.placement.directory}/workbench.manifest.json`) {
    fail("INVALID_DEPLOYMENT_MANIFEST", "deployment manifest must point to this workbench's committed workbench.manifest.json");
  }
  const serviceId = `service:workbench-${m.businessKey}`;
  const standalone = m.hosting.mode === "standalone-service";
  const serviceEntry = {
    resource_id: serviceId,
    name: `${m.businessKey} workbench — ${m.title}`,
    environment: "PRODUCTION",
    owner: m.ownerBinding.domainOwnerAgentId,
    criticality: "P2",
    lifecycle: "ACTIVE",
    must_run_24x7: false,
    deployment_method: standalone ? "unknown" : "static-files",
    ports: standalone ? [String(m.hosting.port)] : [],
    nginx_routes: [m.hosting.routePath],
    datastore_ids: [],
    dependency_service_ids: [],
    secret_reference_ids: [],
    healthcheck: m.hosting.routePath,
    backup_policy: "",
    recovery_runbook: "",
    deployment_manifest: deploymentManifest,
    authoritative_for: [String(m.businessKey)],
  };
  const routeEntry = {
    resource_id: `route:workbench-${m.businessKey}`,
    path: m.hosting.routePath,
    target_service: serviceId,
    target_host: "127.0.0.1",
    target_port: standalone ? m.hosting.port : 80,
    expected_status: 200,
    authentication_required: false,
    public: false,
    lifecycle: "ACTIVE",
  };
  return { serviceEntry, routeEntry };
}
