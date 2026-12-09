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
export const CONTROL_PLANE_BYTES_HARD_CAP = 4096;

export const SLOT_TYPES = Object.freeze(["card", "view"]);

const SPEC_FIELDS = Object.freeze([
  "domainId",
  "domainOwnerAgentId",
  "businessKey",
  "title",
  "slots",
  "artifactExchange",
  "provenance",
]);

const DOMAIN_ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,63}$/;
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
export function createWorkbenchProvisioner() {
  const domains = new Map();

  function provisionWorkbench(spec) {
    const normalized = validateWorkbenchSpec(spec);
    const domainId = normalized.domainId;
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

  return { provisionWorkbench, getWorkbench, domains };
}
