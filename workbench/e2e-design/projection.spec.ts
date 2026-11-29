import { test, expect, type Page } from "@playwright/test";

const ASO = ["aso-a", "aso-b", "aso-c"];
const CDW = ["cdw-a", "cdw-b", "cdw-c"];
const STATES = ["normal", "zero", "busy", "blocked", "error"];

async function open(page: Page, candidate: string, state = "normal", theme = "light") {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto(`/candidates/${candidate}.html?state=${state}&theme=${theme}`);
  await page.waitForLoadState("domcontentloaded");
  await page.waitForTimeout(120);
  return errors;
}

async function assertNoOverflow(page: Page) {
  const overflow = await page.evaluate(() => ({
    doc: document.documentElement.scrollWidth,
    viewport: window.innerWidth,
  }));
  expect(overflow.doc, "page must not overflow horizontally").toBeLessThanOrEqual(overflow.viewport + 1);
}

async function assertLegible(page: Page) {
  const offenders = await page.evaluate(() => {
    const out: Array<{ tag: string; cls: string; size: number; text: string }> = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n: Node | null;
    while ((n = walker.nextNode())) {
      const text = (n.textContent || "").trim();
      if (!text) continue;
      const el = n.parentElement;
      if (!el) continue;
      if (el.closest("script, style, template, [hidden], .mf3-sr")) continue;
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) continue;
      const size = parseFloat(cs.fontSize);
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      if (size < 11) out.push({ tag: el.tagName, cls: String(el.className).slice(0, 40), size, text: text.slice(0, 24) });
    }
    return out;
  });
  expect(offenders, JSON.stringify(offenders.slice(0, 5))).toEqual([]);
}

async function assertSinglePrimary(page: Page) {
  const primaries = page.locator(".mf3-btn-primary:visible");
  expect(await primaries.count()).toBeLessThanOrEqual(1);
}

async function assertNoRawTechnicalIds(page: Page) {
  const text = await page.locator("body").innerText();
  expect(text).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}/i);
  expect(text).not.toMatch(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/);
}

async function assertTruthfulStatus(page: Page) {
  const bad = await page.evaluate(() => {
    const out: string[] = [];
    document.querySelectorAll(".mf3-tag.success, .cell.ok, .tone-ok").forEach((el) => {
      const t = (el.textContent || "").trim();
      if (/未知|未验证|未提交|失败|待核/.test(t)) out.push(t);
    });
    return out;
  });
  expect(bad, "UNKNOWN/failed must not use success semantics").toEqual([]);
}

for (const candidate of [...ASO, ...CDW]) {
  for (const state of STATES) {
    test(`${candidate} · ${state} · projection invariants`, async ({ page }) => {
      const errors = await open(page, candidate, state);
      await assertNoOverflow(page);
      await assertLegible(page);
      await assertSinglePrimary(page);
      await assertNoRawTechnicalIds(page);
      await assertTruthfulStatus(page);
      expect(errors, errors.join("\n")).toEqual([]);
    });
  }

  test(`${candidate} · mobile 390 · no overflow`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const errors = await open(page, candidate, "normal");
    await assertNoOverflow(page);
    await assertLegible(page);
    expect(errors).toEqual([]);
  });

  test(`${candidate} · dark theme · no console errors`, async ({ page }) => {
    const errors = await open(page, candidate, "normal", "dark");
    await assertNoOverflow(page);
    await assertLegible(page);
    expect(errors).toEqual([]);
  });
}

test("ASO A · zero state collapses the empty inspector", async ({ page }) => {
  await open(page, "aso-a", "zero");
  await expect(page.locator("#app")).toHaveClass(/no-inspector/);
  await expect(page.locator("#inspector")).toBeHidden();
  await expect(page.locator("#needsList")).toContainText("今天没有需要你处理的事");
});

test("ASO A · approving a decision removes it from the ledger", async ({ page }) => {
  await open(page, "aso-a", "normal");
  const before = await page.locator("#needsList .mf3-row").count();
  await page.locator("#inspectorActions [data-primary]").click();
  await page.locator("[data-dialog-confirm]").click();
  await expect(page.locator("#needsList .mf3-row")).toHaveCount(before - 1);
  await expect(page.locator(".mf3-toast")).toContainText("已完成");
});

test("ASO B · keyboard J/K moves selection and A opens the action dialog", async ({ page }) => {
  await open(page, "aso-b", "normal");
  const first = await page.locator(".inbox-item.is-selected").getAttribute("data-id");
  await page.keyboard.press("j");
  const second = await page.locator(".inbox-item.is-selected").getAttribute("data-id");
  expect(second).not.toBe(first);
  await page.keyboard.press("a");
  await expect(page.locator("dialog.mf3-dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog.mf3-dialog")).toBeHidden();
});

test("ASO C · confirming a match changes its state and preserves send authorization separation", async ({ page }) => {
  await open(page, "aso-c", "normal");
  await page.locator(".pair-actions [data-act=confirm]").click();
  await expect(page.locator("dialog.mf3-dialog")).toContainText("发送任务仍需单独授权");
  await page.locator("[data-dialog-confirm]").click();
  await expect(page.locator(".pair-actions")).toContainText("已确认");
});

test("CDW A · QA gate blocks approval until the cover is restored", async ({ page }) => {
  await open(page, "cdw-a", "normal");
  const approve = page.locator("#approveBtn");
  await expect(approve).toBeDisabled();
  await page.locator("#simulateCover").click();
  await page.locator("[data-dialog-confirm]").click();
  await expect(approve).toBeEnabled();
});

test("CDW A · approval requires a human reviewer and the exact phrase", async ({ page }) => {
  await open(page, "cdw-a", "normal");
  await page.locator("#simulateCover").click();
  await page.locator("[data-dialog-confirm]").click();
  await page.locator("#approveBtn").click();
  await page.getByPlaceholder("审批人姓名").fill("Owner");
  await page.getByPlaceholder("APPROVE ep59-7f3a").fill("APPROVE ep59-7f3a");
  await page.locator("[data-dialog-confirm]").click();
  await expect(page.locator("#approveBtn")).toContainText("排期发布");
  await expect(page.locator("#approveReason")).toContainText("已由 Owner");
});

test("CDW C · resolving one gate reveals the next gate instead of skipping it", async ({ page }) => {
  await open(page, "cdw-c", "normal");
  await page.locator('[data-act="cover"]').click();
  await page.locator("[data-dialog-confirm]").click();
  await expect(page.locator(".d-title").first()).toContainText("等待审批");
  await page.locator('[data-act="approve"]').click();
  await page.getByPlaceholder("审批人姓名").fill("Owner");
  await page.getByPlaceholder("APPROVE ep59-7f3a").fill("APPROVE ep59-7f3a");
  await page.locator("[data-dialog-confirm]").click();
  await expect(page.locator(".d-title").first()).toContainText("等待排期");
});

test("Review console · product, candidate, viewport, state and theme switch", async ({ page }) => {
  await page.goto("/design-review/");
  await page.waitForTimeout(400);
  await page.locator('[data-product="cdw"]').click();
  await expect(page.locator("#topContext")).toContainText("Creator Distribution");
  await page.locator('[data-vp="390"]').click();
  await expect(page.locator("#sizeLabel")).toContainText("390");
  await page.locator("#stateSel").selectOption("blocked");
  await expect(page.locator("#candidateFrame")).toHaveAttribute("src", /state=blocked/);
  await page.locator('[data-theme="dark"]').click();
  await expect(page.locator("#candidateFrame")).toHaveAttribute("src", /theme=dark/);
});

test("ASO B · zero state keeps the two-pane model", async ({ page }) => {
  await open(page, "aso-b", "zero");
  const cols = await page.locator(".inbox-main").evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").length);
  expect(cols).toBeGreaterThanOrEqual(2);
  await expect(page.locator(".reading")).toBeVisible();
  await expect(page.locator(".reading-empty")).toContainText("今天没有需要你处理的事");
});

test("ASO C · batch confirm shows scope and threshold", async ({ page }) => {
  await open(page, "aso-c", "normal");
  await expect(page.locator("#batchBtn")).toContainText("≥85%");
  await expect(page.locator("#batchBtn")).toContainText("2");
});

for (const candidate of ["aso-a", "aso-b", "aso-c", "cdw-a", "cdw-c"]) {
  test(`${candidate} · mobile primary action is reachable`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, candidate, "normal");
    if (candidate === "aso-a") {
      await page.locator("#needsList .mf3-row").first().click();
      await page.waitForTimeout(350);
    }
    const selector =
      candidate === "aso-a" ? "#inspectorActions .mf3-btn-primary" :
      candidate === "aso-b" ? ".reading-actions .mf3-btn-primary" :
      candidate === "aso-c" ? ".pair-actions .mf3-btn-primary" :
      "#mobileActionBar .mf3-btn-primary";
    const primary = page.locator(selector).first();
    await expect(primary).toBeVisible();
    const box = await primary.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.y + box!.height).toBeLessThanOrEqual(845);
  });
}

test("ASO A · inspector actions do not overlay the scrolling body", async ({ page }) => {
  await open(page, "aso-a", "normal");
  const pos = await page.locator("#inspectorActions").evaluate((el) => getComputedStyle(el).position);
  expect(pos).toBe("static");
});

test("CDW A · fixed mobile bar reserves space", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, "cdw-a", "normal");
  const padding = await page.locator(".desk-main").evaluate((el) => parseFloat(getComputedStyle(el).paddingBottom));
  const bar = await page.locator("#mobileActionBar").boundingBox();
  expect(padding).toBeGreaterThanOrEqual(bar!.height);
});

test("CDW C · fixed mobile bar reserves space", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, "cdw-c", "normal");
  const padding = await page.locator(".gate-main").evaluate((el) => parseFloat(getComputedStyle(el).paddingBottom));
  const bar = await page.locator("#mobileActionBar").boundingBox();
  expect(padding).toBeGreaterThanOrEqual(bar!.height);
});
