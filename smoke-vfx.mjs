// Run against pnpm dev:web (or VFX_URL pointing to the built application).
import { chromium } from "playwright-core";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/google-chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e);
  });
  page.on("console", (m) => {
    if (m.type() === "error") {
      errors.push(m.text());
      console.error(m.text());
    }
  });
  page.setDefaultTimeout(60000);
  // Observe the public browser APIs in this isolated test context only.
  await page.addInitScript(() => {
    const counts = { saves: 0, music: 0, contexts: 0 };
    window.vfxCounts = counts;
    document.addEventListener(
      "click",
      (event) => {
        if (event.target.closest(".move-guide-entry"))
          window.vfxBeforeGuide = { ...counts };
      },
      true,
    );
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      if (String(args[1]).endsWith(".sav")) counts.saves++;
      return put.apply(this, args);
    };
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop) counts.music++;
      return start.apply(this, args);
    };
    const getContext = HTMLCanvasElement.prototype.getContext;
    const observed = new WeakSet();
    HTMLCanvasElement.prototype.getContext = function (...args) {
      const ctx = getContext.apply(this, args);
      if (ctx && args[0] === "webgl2" && !observed.has(ctx)) {
        observed.add(ctx);
        counts.contexts++;
        this.addEventListener("webglcontextlost", () => counts.contexts--, {
          once: true,
        });
      }
      return ctx;
    };
  });
  await page.goto(process.env.VFX_URL || "http://127.0.0.1:3000");
  const button = (name) => page.getByRole("button", { name, exact: true });
  const input = (name) => page.getByLabel(name, { exact: true });
  const saved = () =>
    page.evaluate(() =>
      JSON.parse(localStorage.getItem("vale.combat-effects.v1")),
    );
  await button("设置").tap();
  const controls = page.locator(".vfx-controls");
  assert.equal(await controls.locator("input").count(), 9);
  await button("简洁").tap();
  assert.equal(await input("屏幕震动").inputValue(), "0");
  await button("华丽").dispatchEvent("click");
  await input("泛光强度").press("Home");
  await input("动态性能调节").check();
  assert.equal((await saved()).preset, "Custom");
  console.log("Saving custom preferences");
  await page.reload();
  await button("设置").tap();
  assert.equal(await input("泛光强度").inputValue(), "0");
  assert.equal(await input("动态性能调节").isChecked(), true);
  await button("恢复默认").dispatchEvent("click");
  assert.equal(await input("动态性能调节").isChecked(), false);
  await button("English").dispatchEvent("click");
  await button("Close").dispatchEvent("click");
  await page.locator(".title-cta").dispatchEvent("click");
  await page.locator(".title-screen").waitFor({ state: "detached" });
  console.log("Opening field guide");
  await button("Field guide").tap();
  await button("Move guide").tap();
  const beforeGuide = await page.evaluate(() => window.vfxBeforeGuide);
  const stage = page.locator(".move-stage");
  const category = input("Category");
  const attack = input("Attack");
  await button("★ 6").tap();
  assert.equal(
    await attack.locator("option:checked").textContent(),
    "Solar Corona",
  );
  await button("Enemy").tap();
  await button("Layer move").tap();
  await category.selectOption("Spirits");
  assert.equal(await attack.locator("option").count(), 48);
  await attack.selectOption("65");
  await button("Impact").tap();
  await page.waitForFunction(
    () => document.querySelector(".move-stage input")?.value === "2",
  );
  await button("Replay").tap();
  await button("Loop").tap();
  assert.equal(await button("Loop").getAttribute("aria-pressed"), "false");
  await button("Same-element duel").tap();
  assert.equal(await page.locator(".move-pins .move-ally").count(), 1);
  await button("6 skills + Boss").tap();
  assert.equal(await page.locator(".move-pins .move-ally").count(), 6);
  assert.equal(await attack.inputValue(), "92");
  await button("Impact").tap();
  await page.waitForFunction(
    () => document.querySelector(".move-stage input")?.value === "2",
  );
  console.log("Checking stage layout");
  const checkLayout = async () => {
    const overlaps = await page.evaluate(() => {
      const stage = document
        .querySelector(".move-stage")
        .getBoundingClientRect();
      const options = document
        .querySelector(".move-options")
        .getBoundingClientRect();
      return (
        (stage.right > options.left && stage.bottom > options.top) ||
        stage.bottom > innerHeight ||
        options.bottom > innerHeight
      );
    });
    assert.ok(
      !overlaps,
      "Preview stage and controls must not overlap or overflow",
    );
  };
  await checkLayout();
  await page.screenshot({ path: "/tmp/vfx-guide-mobile.png" });
  const duringGuide = await page.evaluate(() => window.vfxCounts);
  assert.equal(duringGuide.saves, beforeGuide.saves);
  assert.ok(duringGuide.music <= 1);
  assert.equal(duringGuide.contexts, beforeGuide.contexts + 1);
  await page.locator(".move-options summary").tap();
  await input("Particle density").press("Home");
  assert.equal((await saved()).custom.particles, 0);
  await button("Restore defaults").click();
  await page.setViewportSize({ width: 667, height: 375 });
  await checkLayout();
  await page.setViewportSize({ width: 960, height: 540 });
  await checkLayout();
  await page.locator(".move-options").evaluate((el) => (el.scrollTop = 0));
  await page.screenshot({ path: "/tmp/vfx-guide.png" });
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press("Escape");
    await stage.waitFor({ state: "detached" });
    await button("Move guide").dispatchEvent("click");
    await stage.waitFor();
    assert.equal(await page.locator(".move-stage canvas").count(), 1);
  }
  await page.keyboard.press("Escape");
  await page.waitForFunction(
    (n) => window.vfxCounts.contexts === n,
    beforeGuide.contexts,
  );
  assert.ok((await page.evaluate(() => window.vfxCounts.music)) <= 1);
  await page.keyboard.press("Escape");
  await page.locator(".shade").waitFor({ state: "detached" });
  assert.deepEqual(errors, []);
  console.log(
    "Combat effects UI, persistence, move preview controls and mobile layout passed",
  );
} finally {
  await browser.close();
}
