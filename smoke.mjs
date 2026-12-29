import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({ viewport: { width: 700, height: 460 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("http://127.0.0.1:3000");
  p.setDefaultTimeout(90000);
  await p.locator("h1").waitFor();
  const walk = async (keys) =>
    p.evaluate((keys) => {
      for (const key of keys) {
        for (const type of ["keydown", "keyup"])
          window.dispatchEvent(new KeyboardEvent(type, { key }));
      }
    }, keys);
  await walk("wwwwwwwe");
  await p
    .getByText("Kindlet")
    .first()
    .evaluate((el) => el.click());
  await walk("sssssssddddddddddddwwwwwdd");
  console.log(await p.locator("body").innerText());
  await p.locator(".battle").waitFor();
  await p.waitForTimeout(3200);
  await p.screenshot({ path: "/tmp/duel.png" });
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.context().setOffline(true);
  await p.reload();
  console.log(await p.locator("body").innerText());
  await p.locator(".battle").waitFor();
  await p.setViewportSize({ width: 390, height: 760 });
  await p.screenshot({ path: "/tmp/phone.png" });
  await p.getByText("Run", { exact: true }).click();
  await p.getByText("Breeze Trail", { exact: true }).waitFor();
  assert.deepEqual(errors, []);
  console.log("Starter, wild battle, offline restore and escape passed");
} finally {
  await b.close();
}
