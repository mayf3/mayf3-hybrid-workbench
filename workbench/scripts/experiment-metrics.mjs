import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const BASE = process.env.EXPERIMENT_BASE ?? "http://127.0.0.1:18900";
const OUT = process.env.EXPERIMENT_OUT ?? "/Users/yanfenma/ZCodeProject/di-v3/evidence/experiments";
const runs = ["arm-a-run-1", "arm-a-run-2", "arm-b-run-1", "arm-b-run-2", "arm-c-run-1", "arm-c-run-2"];

async function measure(page) {
  return page.evaluate(() => {
    const parse = (c) => {
      const m = c.match(/[\d.]+/g);
      return m ? m.slice(0, 3).map(Number).concat(m[3] ? Number(m[3]) : 1) : [0, 0, 0, 0];
    };
    const isVisible = (el) => {
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return cs.display !== "none" && cs.visibility !== "hidden" && Number(cs.opacity) > 0 && r.width > 0 && r.height > 0;
    };
    const lum = (rgb) => {
      const f = (v) => {
        v /= 255;
        return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]);
    };
    const buttons = [...document.querySelectorAll("button, a[role=button], input[type=button], input[type=submit]")].filter(isVisible);
    const filled = buttons.filter((b) => {
      const [r, g, bl, a] = parse(getComputedStyle(b).backgroundColor);
      return a > 0.4 && lum([r, g, bl]) < 0.5;
    });
    const cards = [...document.querySelectorAll("main *, body > *")].filter((el) => {
      if (!isVisible(el)) return false;
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      const [rr, gg, bb, aa] = parse(cs.backgroundColor);
      const bgFilled = aa > 0.5 && lum([rr, gg, bb]) > 0.6;
      const border = parseFloat(cs.borderTopWidth) + parseFloat(cs.borderLeftWidth) > 0;
      const radius = parseFloat(cs.borderTopLeftRadius) || 0;
      return r.width * r.height > 14000 && radius >= 4 && (bgFilled || border) && (el.textContent || "").trim().length > 0;
    });
    const small = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      const text = (n.textContent || "").trim();
      if (!text) continue;
      const el = n.parentElement;
      if (!el || !isVisible(el)) continue;
      if (el.closest("script,style,template,[hidden],.mf3-sr")) continue;
      const size = parseFloat(getComputedStyle(el).fontSize);
      if (size < 11) small.push({ tag: el.tagName, cls: String(el.className).slice(0, 30), size, text: text.slice(0, 20) });
    }
    const bodyText = document.body.innerText;
    const emptyBlocks = [...document.querySelectorAll("main *, body > *")].filter((el) => {
      if (!isVisible(el)) return false;
      const r = el.getBoundingClientRect();
      const interactive = el.querySelector("button, a, input, select, textarea");
      return r.height > 160 && (el.textContent || "").trim().length < 20 && !interactive;
    }).length;
    const headings = [...document.querySelectorAll("h1,h2,h3")].filter(isVisible).length;
    return {
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
      scrollH: document.documentElement.scrollHeight,
      buttons: buttons.length,
      filledButtons: filled.length,
      cards: cards.length,
      headings,
      smallText: small.length,
      smallSamples: small.slice(0, 5),
      emptyBlocks,
      rawUuid: /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}/i.test(bodyText),
      rawIso: /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(bodyText),
      textLen: bodyText.length
    };
  });
}

const browser = await chromium.launch();
const out = {};
await mkdir(OUT, { recursive: true });
for (const run of runs) {
  out[run] = {};
  for (const state of ["normal", "zero", "blocked"]) {
    for (const [w, h] of [[1440, 900], [390, 844]]) {
      const key = `${state}-${w}`;
      const page = await browser.newPage({ viewport: { width: w, height: h } });
      const errors = [];
      page.on("pageerror", (e) => errors.push(String(e)));
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      let status = 0;
      try {
        const res = await page.goto(`${BASE}/experiments/${run}.html?state=${state}`, { waitUntil: "domcontentloaded" });
        status = res ? res.status() : 0;
        await page.waitForTimeout(250);
        const m = await measure(page);
        out[run][key] = { status, errors, ...m };
      } catch (e) {
        out[run][key] = { status, errors: [String(e)] };
      }
      await page.close();
    }
  }
}
await browser.close();
await writeFile(join(OUT, "metrics.json"), JSON.stringify(out, null, 2));
console.log("wrote", join(OUT, "metrics.json"));
