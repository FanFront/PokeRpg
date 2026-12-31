import { chromium } from "playwright-core";
import assert from "node:assert/strict";

const b = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/google-chrome",
  args: ["--enable-unsafe-swiftshader"],
});

try {
  const p = await b.newPage({
    viewport: { width: 960, height: 540 },
    deviceScaleFactor: 1,
  });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e);
  });
  p.on("console", (m) => {
    if (m.type() === "error") {
      errors.push(m.text());
      console.error(m.text());
    }
  });
  p.setDefaultTimeout(120000);

  await p.goto("http://127.0.0.1:3000");
  const shot = async (name) => p.screenshot({ path: "/tmp/" + name + ".png" });
  const tap = async (name) =>
    p
      .getByText(name, { exact: true })
      .first()
      .click();

  // 0. Live 3D Title Screen -> Begin Journey
  await p.locator(".title-screen").waitFor();
  await p.waitForTimeout(350);
  await shot("title");
  await tap("开始冒险");
  await p.locator(".title-screen").waitFor({ state: "detached" });

  // 1. Hub village renders in Simplified Chinese
  await p.getByText("初光村").waitFor();

  // 2. Walk north into Ember Lab and pick starter
  await p.keyboard.down("w");
  await p.locator("h1", { hasText: "余烬研究所" }).waitFor();
  await p.locator(".talk").waitFor();
  await p.keyboard.up("w");
  await p.keyboard.press("e");
  await p.getByText("炭绒狐").waitFor();
  await tap("炭绒狐");

  // 3. Open Sanctuary modal and inspect all 3 tabs (compact grid + inspector)
  await p.locator(".sanct-cta").waitFor();
  await p.locator(".sanct-cta").click();
  await p.locator(".sanctuary-modal").waitFor();
  await tap("编队与进化");
  await p.locator(".roster-grid .roster-tile").first().waitFor();
  await p.locator(".inspector-panel .evo-chain").first().waitFor();
  assert.equal(await p.locator(".mastery-btns .m-btn").count(), 3);
  await shot("sanctuary");
  await tap("永久强化");
  await p.locator(".talent-grid .talent-tile").first().waitFor();
  assert.equal(await p.locator(".talent-grid .talent-tile").count(), 10);
  await p.keyboard.press("Escape");

  // 4. Enter wild survivor arena (Breeze Trail)
  await p.getByText("进入野外战斗").waitFor();
  await tap("进入野外战斗");
  await p.locator(".survivor-top").waitFor();
  await p.locator(".active-hud-card").waitFor();
  await p.locator(".ult-btn:not(.context-btn)").waitFor();
  await p.locator(".spirit-dock .spirit-slot").first().waitFor();
  await p.locator(".skill-dock .skill-slot.active-skill").first().waitFor();

  // 5. Kite smoothly with continuous movement + dash
  await p.keyboard.down("d");
  await p.waitForTimeout(1200);
  await p.keyboard.press(" ");
  await p.waitForTimeout(700);
  await p.keyboard.up("d");
  await p.keyboard.down("w");
  await p.waitForTimeout(800);
  await p.keyboard.up("w");
  await p.locator(".wild-radar").waitFor();
  await shot("wild");
  console.log("Run HUD:", await p.locator(".survivor-top").innerText());

  // 5b. Bug #4 regression: real clicks (NO force: true) on combat top-right .wild-nav
  const clickNav = async (label) => {
    const btn = p.locator(`.wild-nav button[aria-label="${label}"]`);
    for (let attempt = 0; attempt < 5; attempt++) {
      if (await p.locator(".draft-modal").isVisible()) {
        await shot("draft");
        await p.locator(".draft-card").first().click();
        await p.waitForTimeout(150);
      }
      try {
        await btn.click({ timeout: 2500 });
        return;
      } catch (err) {
        if (await p.locator(".draft-modal").isVisible()) continue;
        throw err;
      }
    }
    await btn.click();
  };
  await clickNav("自动爆发与连携");
  await p.locator(".wild-nav .auto-btn.on").waitFor();
  await clickNav("自动爆发与连携");
  assert.equal(await p.locator(".wild-nav .auto-btn.on").count(), 0);
  await clickNav("声音");
  await clickNav("声音");
  await clickNav("暂停");
  await p.locator(".menu-modal").waitFor();
  await tap("当前构筑");
  await p.locator(".build-view").waitFor();
  await p.keyboard.press("Escape");
  await p.locator(".menu-modal").waitFor({ state: "detached" });

  // 6. Verify offline PWA reload restores cleanly through Title Screen
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.context().setOffline(true);
  await p.reload();
  await p.locator(".title-cta").waitFor();
  await p.locator(".title-cta").click();
  await p.locator(".survivor-top, h1").first().waitFor();
  assert.equal(await p.locator(".survivor-top").count(), 1);

  // 7. Mobile portrait viewport check + real click on Pause & Current Build
  await p.setViewportSize({ width: 390, height: 760 });
  await p.waitForTimeout(450);
  await shot("phone");
  await clickNav("暂停");
  await p.locator(".menu-modal").waitFor();
  await tap("当前构筑");
  await p.locator(".build-view").waitFor();
  await p.keyboard.press("Escape");
  await p.locator(".menu-modal").waitFor({ state: "detached" });

  // 7b. Mobile landscape viewport check + real click on Pause
  await p.setViewportSize({ width: 760, height: 390 });
  await p.waitForTimeout(350);
  await clickNav("暂停");
  await p.locator(".menu-modal").waitFor();
  await shot("landscape");
  await p.keyboard.press("Escape");
  await p.locator(".menu-modal").waitFor({ state: "detached" });

  await p.setViewportSize({ width: 960, height: 540 });

  // 8. Pause Menu dual-column showcase -> Settings -> Virtual Controls Always On -> English -> Reload
  await p.keyboard.press("Escape");
  await p.locator(".menu-showcase").waitFor();
  await shot("menu");
  await tap("设置");
  await tap("始终开启");
  await p.locator("#root.vpad-on").waitFor();
  await tap("English");
  await p.getByText("Fullscreen").waitFor();
  await p.reload();
  await p.locator(".title-cta").waitFor();
  await p.locator(".title-cta").click();
  await p.locator(".survivor-top").waitFor();
  await p.getByText(/Wave/).waitFor();

  assert.deepEqual(errors, []);
  console.log("HD-2D Gilded UI/UX + Title Screen + Sprites + Nav Click smoke test passed with 0 errors");
} finally {
  await b.close();
}
