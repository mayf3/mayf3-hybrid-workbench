# Mayf3 Design Review — V3 console

This page is the local acceptance surface for Design Intelligence V3. It renders the real candidate pages in iframes and keeps the original baseline next to them. It is not a product build and does not call any backend.

## Controls

- **产品**: Agent Session Orchestrator / Creator Distribution.
- **版本**: original baseline screenshot + three directions per product.
- **单页**: one candidate at the selected viewport.
- **原版对照**: original screenshot beside the candidate.
- **三方向**: all three candidates in one row (scaled).
- **视口**: 1440 / 1024 / 768 / 390.
- **状态**: normal / zero / busy / blocked / error; passed to the candidate as `?state=`.
- **主题**: light / dark; passed as `?theme=`.
- **原尺寸打开**: opens the candidate alone in a new tab.
- **审批演示** (Creator candidates): opens `?approval=1`, which sets QA to passed and opens the approval dialog with the exact phrase requirement.

## What the right panel contains

- Direction concept, key moves, trade-offs, and best-fit use.
- Automatic checks for the current candidate (rendered pages, console/overflow, small text, contrast, detector).
- Independent blind-review scores and summary.
- Screenshot evidence thumbnails (1440, 390, approval for Creator).
- The recommendation (main / process / incident views).

## Evidence sources

- Live candidates: `/candidates/*.html` (same origin).
- Baseline originals: `/design-review/originals/*.png` from the real running products.
- Checks: `checks.json` generated from the real-browser capture pass.
- Reviews: `reviews.json` from two independent blind reviews (round 1 and round 2).
- Full evidence archive (outside this static folder): `di-v3/evidence/final5|final6/` with states, four viewports, dark, full page, approval demos and `report.json`.

## Run locally

```bash
# from mayf3-hybrid-workbench
pnpm install
pnpm build:workbench
cd workbench/storybook-static && python3 -m http.server 6006 --bind 127.0.0.1
# open http://127.0.0.1:6006/design-review/
```

For the candidate pages alone, serve `workbench/public` on any port and open `/candidates/aso-a.html?state=normal`.

## Limitations

- The candidates are previews: they do not bind real sessions, authorize real sends, or publish to real platforms.
- The original screenshots are 1440/390 viewport captures; they do not include every state.
- Scores are reviewer-specific; they are not a general benchmark.
- Design acceptance and production consumer adoption are still pending.
