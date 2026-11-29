# V3.1 final closure — mayf3-hybrid-workbench

Status: Draft PR #3 remains OPEN. No merge/deploy; production preview services unchanged.

## Scope

- Six candidates remain: ASO A main, ASO B/C retained as association-triage / pairing modes; CDW A main, CDW B/C retained as pipeline / gate-queue modes.
- Review console and Storybook story remain available for side-by-side acceptance.
- V3.1 candidate polish: zero-state primary, mobile duplicate-primary removal, CDW 768 document scroll pattern is represented by consumer fix and candidate checks.

## Verification

- `pnpm verify`: build, exports, tokens, typecheck, lint and 43/43 unit tests pass.
- `pnpm test:browser`: 107/107 pass.
- `npx playwright test -c workbench/playwright.design.config.ts`: 60/60 pass.
- Final candidate matrix: 84/84 screenshots; 0 console errors, 0 horizontal overflow, 0 text <11px, 0 views with visible primary count != 1.
- Consumer matrix on real API copies: 28/28 screenshots with the same zero metrics.

## Direction decision

ASO A and CDW A stay main directions. B/C remain specialized modes and are not promoted. The V3.1 experiment is preserved unchanged: A 42.4 > B(V3.1) 40.6 > C(old) 37.4; Gate D PARTIAL.

## Not done / owner decisions

- No hosted CI workflow exists; local scripts are the reproducible CI substitute.
- Real iOS Safari/safe-area still requires a device or installed simulator runtime.
- No new experiment round was run; any future round must be recorded separately.
