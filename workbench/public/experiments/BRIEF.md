# Controlled generation brief — Agent Session Orchestrator first screen

You are designing the first screen of a real local workbench. Produce one runnable HTML page (plus an optional CSS file) at the exact path assigned in your task. Do not modify any other file.

## Product facts

Agent Session Orchestrator is a local, auditable workbench between coding agents and remote AI chats. The first screen must let the owner answer, in a few seconds:

1. What work do I have now?
2. Which items need my decision?
3. Which local sessions need a remote association?
4. What failed, is waiting, or is UNKNOWN?
5. What should I do next?

Existing capabilities that must remain visible or reachable: pending decisions, handoff/inbox items, session association with confidence, failed/unknown recovery, pause scheduling, bridge status, audit.

## Data

Use the shared fixture: `<script src="/v3/aso-fixtures.js"></script>`.
It exposes `window.ASO.scenario(state)` where `state` is one of `normal`, `zero`, `busy`, `blocked`, `error`. Read the state from `new URLSearchParams(location.search).get("state") || "normal"`.
You may use `<script src="/v3/app.js"></script>` for tiny helpers (`esc`, `dialog`, `toast`); the design is yours.

## Required states

- `normal`: 4 decisions, in-progress work, recent completed, a selected detail.
- `zero`: no pending work; collapse it honestly to one line + recent completed; do not keep a giant empty inbox.
- `blocked`: bridge disconnected; show scope and recovery; do not hide existing data; disable actions that depend on the bridge.
- `busy` and `error` should not crash; render something reasonable.

## Interactions (real, local only)

- Clicking a work item selects it and shows its evidence + one primary action.
- The primary action opens a confirmation dialog and, on confirm, resolves the item locally with a toast. No network.
- A visible "preview data" marker.
- Usable at 1440×900 and 390×844.

## Hard constraints

- Chinese UI; realistic Chinese copy; technical IDs only in detail, not in list rows.
- No external network, fonts, images, or libraries. System fonts only.
- Do not read `/worktrees/v3-hybrid/workbench/public/candidates/` or other experiment runs; the point is independent generation.
- Output path must be exactly as assigned. Only `.html` (inline CSS/JS) or one matching `.css` file.
- Timebox: keep it focused; a complete first screen with the three states beats a half-built multi-page app.

## Report back

Files created; how to open; which design rules you followed; what you did not implement.
