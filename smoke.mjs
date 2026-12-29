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

  // 1. Hub village renders in Simplified Chinese
  await p.getByText("初光村").waitFor();
  console.log("Village loaded");
  await p.waitForTimeout(400);
  await shot("village");

  // 2. Walk north into Ember Lab and pick starter
  await p.keyboard.down("w");
  await p.locator("h1", { hasText: "余烬研究所" }).waitFor();
  await p.locator(".talk").waitFor();
  await p.keyboard.up("w");
  await p.keyboard.press("e");
  await p.getByText("炭绒狐").waitFor();
  await shot("starter");
  await tap("炭绒狐");

  // 3. Enter wild survivor arena (Breeze Trail) via CTA button
  await p.getByText("进入野外战斗").waitFor();
  await tap("进入野外战斗");
  await p.locator(".survivor-top").waitFor();
  await p.locator(".spirit-dock .spirit-slot").first().waitFor();
  await p.locator(".skill-dock .skill-slot.active-skill").first().waitFor();
  console.log("Wild survivor HUD loaded");

  // 4. Kite smoothly with continuous movement + dash while auto-attack runs
  await p.keyboard.down("d");
  await p.waitForTimeout(1200);
  await p.keyboard.press(" ");
  await p.waitForTimeout(700);
  await p.keyboard.up("d");
  await p.keyboard.down("w");
  await p.waitForTimeout(900);
  await p.keyboard.up("w");
  await p.keyboard.down("a");
  await p.waitForTimeout(900);
  await p.keyboard.up("a");
  await shot("wild");
  console.log("Run HUD:", await p.locator(".survivor-top").innerText());

  // 5. Verify offline PWA reload restores cleanly
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.context().setOffline(true);
  await p.reload();
  await p.locator(".survivor-top, h1").first().waitFor();
  assert.equal(await p.locator(".survivor-top").count(), 1);
  console.log("Offline reload restored survivor run");

  // 6. Verify mobile viewport renders cleanly without crash
  await p.setViewportSize({ width: 390, height: 760 });
  await p.waitForTimeout(450);
  await shot("phone");
  await p.setViewportSize({ width: 960, height: 540 });

  // 7. Pause -> Settings -> Switch to English -> Reload -> Confirm English
  await p.keyboard.press("Escape");
  await tap("设置");
  await tap("English");
  await p.getByText("Fullscreen").waitFor();
  await p.reload();
  await p.locator(".survivor-top").waitFor();
  await p.getByText(/Wave/).waitFor();

  assert.deepEqual(errors, []);
  console.log("Real-time survivor smoke test passed with 0 errors");
} finally {
  await b.close();
}
