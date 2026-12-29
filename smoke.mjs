import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({
    viewport: { width: 800, height: 500 },
    deviceScaleFactor: 0.65,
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
  const walk = async (keys) =>
    p.evaluate((keys) => {
      for (const key of keys)
        for (const type of ["keydown", "keyup"])
          window.dispatchEvent(new KeyboardEvent(type, { key }));
    }, keys);
  const tap = async (name) =>
    p
      .getByText(name, { exact: true })
      .first()
      .evaluate((el) => el.click());
  const shot = async (name) => p.screenshot({ path: "/tmp/" + name + ".png" });
  await p.getByText("初光村").waitFor();
  console.log("Village");
  await shot("village");
  await walk("wwwwwwwe");
  await p.getByText("炭绒狐").waitFor();
  await shot("starter");
  await tap("炭绒狐");
  await walk("sssssssddddddddddddwwwwwdd");
  await p.locator(".battle .move:enabled").first().waitFor();
  console.log("Battle");
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.context().setOffline(true);
  await p.reload();
  await p.locator(".battle, h1").first().waitFor();
  console.log("Restored", await p.locator("body").innerText());
  assert.equal(await p.locator(".battle").count(), 1);
  await p.setViewportSize({ width: 390, height: 760 });
  await shot("phone");
  await p.setViewportSize({ width: 800, height: 500 });
  const health = async () => p.locator(".combat .card").allInnerTexts();
  const before = await health();
  await p
    .locator(".move")
    .first()
    .evaluate((el) => el.click());
  await p.getByText(/使出了/).waitFor();
  console.log("First cast", await p.getByRole("status").innerText());
  await shot("cast");
  await p.locator(".move:enabled").first().waitFor();
  assert.notDeepEqual(await health(), before);
  await tap("逃跑");
  await p.getByText("微风小径", { exact: true }).first().waitFor();
  await walk(["escape"]);
  await tap("设置");
  await tap("English");
  await p.getByText("Fullscreen").waitFor();
  await p.reload();
  await p.getByText("Breeze Trail", { exact: true }).waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Chinese adventure, offline restore, move playback, HP updates and English preference passed",
  );
} finally {
  await b.close();
}
