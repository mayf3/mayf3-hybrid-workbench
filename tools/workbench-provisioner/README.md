# Workbench provisioner

The provisioner derives one workbench identity and manifest from a declarative
specification. It can write project files and prepare IT Ops registry fragments;
it does not register a service, start a process, connect business data or deploy.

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
local replacement refs. Verification requires Git with `--no-lazy-fetch`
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

```sh
node --test tools/workbench-provisioner/provisioner.test.mjs
```

The existing CI entry runs this file. Tests cover first and repeat provisioning,
delayed or repeated materialization, unchanged registry identity, and real
local Git fixtures for matching, missing and differing committed artifacts,
plus rejection of a tree object where a commit is required.
They create temporary repositories only; no network, registration or deployment
is performed.
