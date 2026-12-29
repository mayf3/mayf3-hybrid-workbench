# Workbench provisioner

The provisioner derives one workbench identity and manifest from a declarative
specification. It can write project files and prepare IT Ops registry fragments;
it does not register a service, start a process, connect business data or deploy.

## Check the consumer's portal first

Before creating a business workbench, follow the consumer's workspace
instructions. Check its `WORKBENCHES.md` for a portal, offline catalog or
managed creation command. A consumer may instead supply a catalog location
through `WORKBENCH_PORTAL_INDEX`. See [the discovery index](portal-discovery.json).
Use only explicitly configured sources. Do not guess hosts or ports, run
commands from catalog data or send a private catalog upstream.

1. Describe the business object, the action and the deliverable. Compare
   canonical IDs, aliases, responsibilities, existing projects and pending
   entries. An unavailable portal or an offline service leaves coverage
   unknown. Follow the workspace fallback before claiming a gap.
2. Reuse the existing owner when the result is the same. Extend that owner
   for a new view, or connect existing owners for a missing handoff. A
   route, preview, clone or alternate port alone needs no new identity.
3. For an independent responsibility, record why reuse is insufficient.
   Use the consumer's managed creation command when available. Recheck the
   catalog before writing, register the canonical entry once and read it back.
   Report pending registration separately from successful generation.

These hints are for agents and integration tools. The standalone CLI does
not discover networks, read this variable or write to a portal. Its
`--state-dir` registry stores generator bindings only. Keep portal records
and decisions separate from that file, the input spec and generated manifests.
A workspace without a portal can still preview and test the foundation.

For an optional implementation, see [Workbench Portal](https://github.com/mayf3/mayf3-workbench-portal).
Its CLI compares a request with the consumer's catalog before running this
generator against a reviewed spec. It validates the generated manifest,
registers the board and reads it back. Start with its fictional example or
an empty directory. See the [Hybrid walkthrough](https://github.com/mayf3/mayf3-workbench-portal/blob/main/docs/hybrid.md)
and [Agent Skill](https://github.com/mayf3/mayf3-workbench-portal/tree/main/skills/workbench-portal).
No account, shared catalog or change to this generator is required.

## Generate and reuse a project manifest

From the repository root:

```sh
node tools/workbench-provisioner/cli.mjs projects/workflow-ops/workbench.spec.json
node tools/workbench-provisioner/cli.mjs projects/workflow-ops/workbench.spec.json \
  --state-dir /tmp/workflow-ops-state --projects-dir /tmp/workflow-ops-output
```

`--projects-dir` writes
`projects/<businessKey>/workbench.manifest.json` below the chosen output root.
Without an explicit deployment manifest reference it does not write or validate
an `itops-fragments.json` file; `itOpsFragmentsWritten` is `false`. Existing
fragment files are left untouched.

Reusing the same state directory with the same spec returns the same
`workbenchId` and `manifestSha256`, with `budgetDelta: 0`. It also materializes
the requested output directory again, including when the first run only wrote
the registry or local output files have been removed. The existing registry-v1
format is retained. If the current generator no longer derives the recorded
manifest, the command rejects the operation without replacing the binding.

## Point registry fragments at a committed artifact

`provenance.sourceCommit` records a declared source revision for the spec. A
generator or template commit can precede the generated project directory, so
it is not used to manufacture a deployment artifact location.

First generate and review the project manifest, then commit it through the
consumer's normal workflow. In a checkout containing that commit, explicitly
select its repository, full commit and file path. The following example uses
a manifest already present in this repository at the pinned revision:

```sh
node tools/workbench-provisioner/cli.mjs projects/workflow-ops/workbench.spec.json \
  --state-dir /tmp/workflow-ops-state --projects-dir /tmp/workflow-ops-output \
  --deployment-manifest mayf3/mayf3-hybrid-workbench@21ef42bd6ab6a58a24307477608eb0c47ee8c612:projects/workflow-ops/workbench.manifest.json \
  --artifact-checkout .
```

The CLI reads the local Git origin and checks with `git cat-file -t` that the
explicit revision is a commit object before reading its file. Tree, blob and
tag objects are rejected. Before writing either output file or a new registry
binding, the CLI checks the repository name and compares the raw committed
blob with the exact bytes it will write. It ignores working-tree edits and
local replacement refs. Git discovers the repository from `--artifact-checkout`,
including linked worktrees. The CLI clears the caller's repository and object
directory overrides for those Git reads. Verification requires Git with `--no-lazy-fetch`
support. Missing objects in a partial clone cause rejection without a fetch.
The origin check confirms the checkout's declared repository
identity; it is not a signature or remote-publication check.

On success it also writes `projects/<businessKey>/itops-fragments.json` and
returns `itOpsFragmentsWritten: true`. The fragments retain the consumer's
declared-registry-v1 fields. They still require consumer validation and an
explicit decision before insertion into the IT Ops registry; generated
`ACTIVE`/`PRODUCTION` declarations are not observations of a running service.

The checked-in Workflow Ops and Blog samples reference their existing
`workbench.manifest.json` files at `21ef42bd6ab6a58a24307477608eb0c47ee8c612`.
Their specs, source provenance, workbench identities and manifest hashes are
unchanged. The fragment reference is deliberately separate and can point at a
prior commit containing identical manifest bytes, avoiding a self-referential
commit hash.

### Direct JavaScript callers

```js
buildItOpsRegistryFragments(result, {
  deploymentManifest: "owner/repo@<full-40-hex-commit>:projects/<businessKey>/workbench.manifest.json",
});
```

The builder is pure and checks coordinate shape and the project path only.
Callers that bypass the CLI must independently verify the committed file and
its bytes. Omission is rejected with `MISSING_DEPLOYMENT_MANIFEST`; there is no
fallback to spec provenance. This is an intentional API correction for callers
that previously relied on the generated, unverified location.

## Verification

From the repository root with Git, Node and an existing Lean 4.19.0 toolchain,
run the local checks without installing packages.

```sh
elan run leanprover/lean4:v4.19.0 lean tools/workbench-provisioner/Manifest.lean
GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL=/dev/null GIT_ALLOW_PROTOCOL=file \
  node --test tools/workbench-provisioner/provisioner.test.mjs
```

### Decision to write a registry fragment

This checks the existing two-stage contract at `e9a26c76cdc62cd29ff0f2636543114b301ad9b9`.
The consumer selects the artifact after review and retains the registration
decision. The CLI rechecks the agent's supplied coordinate on every request
for fragments, including reuse.
Neither a saved workbench ID nor matching bytes establish a person's preference
or authorization. A missing object leaves its content unknown. The CLI rejects
with exit 3 before writing. Retry with the same pin in a complete checkout.

| [Lean model](Manifest.lean) in `Workbench.Manifest` | Implementation and evidence |
|---|---|
| `collision`, `noTextPolicy` | The single-unit view replaces a failed decode with U+FFFD. Both `EF BF BD` and truncated `F0 9F 92` give the same character and length. Node checks decoded equality on the full generated JSON. |
| `same_iff`, `rejectsSplice` | Induction establishes exact list equality. The substitution fails with any shared prefix and suffix. In [cli.mjs](cli.mjs), `verifyCommittedManifest` compares the raw Git blob with the buffer `writeProjectArtifacts` writes. |
| `issue_iff`, `uniquePayload` | [provisioner.mjs](provisioner.mjs) parses the pin and checks the project path. The CLI checks normalized origin, commit type and blob at that commit and path. One emitted `deployment_manifest` identifies at most one byte sequence in a stable checkout. |
| `retry` | Missing commits or blobs permit no new fragment. Rechecking the same pin with matching reads succeeds. Model `none` also covers generation without a pin. Existing files can remain. |

The [CLI tests](provisioner.test.mjs) passed 37/37 on Node 26.7.0 and Git 2.50.1
with synthetic local repositories. The older CLI at `780a5e6` accepted the
malformed blob. The current CLI rejected it, rejected identical bytes under
a wrong repository or path, and recovered on the correct pin. Partial clones
stayed incomplete. Reuse restored missing files with zero budget delta.

For `issue_iff`, every `Checkout` read must describe the selected repository.
At `312f07e`, inherited `GIT_DIR` and `GIT_WORK_TREE` let an empty, wrong
checkout pass using the caller's origin and blob. The regression now rejects
that selection both initially and on reuse. It also rejects borrowed object
directories with a matching origin. Selecting the complete checkout or its
linked worktree succeeds even under the empty repository's environment.

Only Lean `Std` is imported. The file prints each theorem's axioms. The proof
assumes a parsed pin, stable and correctly resolved Git reads, and faithful
byte comparison. Git discovery and the checkout's own configuration remain trusted.
It does not verify Node, Git, filesystem atomicity, remote publication or
business acceptance. CI runs the Node suite. The Lean check is local.
