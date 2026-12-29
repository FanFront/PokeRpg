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
    if (m.type() === "error") console.error(m.text());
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

  // 3. Open Sanctuary modal and inspect all 3 tabs (Incubator / Squad & Evolution / Permanent Upgrades)
  await p.locator(".sanct-cta").waitFor();
  await p.locator(".sanct-cta").click();
  await p.locator(".sanctuary-modal").waitFor();
  await tap("编队与进化");
  await p.locator(".roster-grid .roster-card").first().waitFor();
  await p.locator(".roster-card .evo-chain").first().waitFor();
  await p.locator(".mastery summary").first().click();
  assert.equal(await p.locator(".mastery[open] strong").count(), 3);
  await shot("sanctuary");
  await tap("永久强化");
  await p.locator(".upgrade-list .upgrade-row").first().waitFor();
  await p.keyboard.press("Escape");

  // 4. Enter wild survivor arena (Breeze Trail)
  await p.getByText("进入野外战斗").waitFor();
  await tap("进入野外战斗");
  await p.locator(".survivor-top").waitFor();
  await p.locator(".active-hud-card").waitFor();
  await p.locator(".ult-btn").waitFor();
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

  // 6. Verify offline PWA reload restores cleanly through Title Screen
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.context().setOffline(true);
  await p.reload();
  await p.locator(".title-cta").waitFor();
  await p.locator(".title-cta").click();
  await p.locator(".survivor-top, h1").first().waitFor();
  assert.equal(await p.locator(".survivor-top").count(), 1);

  // 7. Mobile viewport check
  await p.setViewportSize({ width: 390, height: 760 });
  await p.waitForTimeout(450);
  await shot("phone");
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
  console.log("HD-2D Gilded UI/UX + Title Screen + Sprites smoke test passed with 0 errors");
} finally {
  await b.close();
}
