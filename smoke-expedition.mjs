import { chromium } from "playwright-core";
import { readFileSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";
import init, { Engine } from "./apps/web/src/pkg/game_wasm.js";
await init({
  module_or_path: readFileSync("./apps/web/src/pkg/game_wasm_bg.wasm"),
});
const b = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--enable-unsafe-swiftshader"],
});
const url = process.env.VALE_URL || "http://127.0.0.1:3000/";
const shots = process.env.SHOTS || "/tmp/vale-expedition/";
mkdirSync(shots, { recursive: true });
const errors = [];
async function run(mode, width, height) {
  console.log(mode);
  const p = await b.newPage({
    viewport: { width, height },
    hasTouch: width < 900,
  });
  p.setDefaultTimeout(95000);
  p.on("pageerror", (e) => {
    console.log(e);
    errors.push(e.message);
  });
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 250));
  });
  const l = (s) => p.locator(s),
    text = (s) => p.getByText(s, { exact: true }).first();
  const tap = (el) => (width < 900 ? el.tap() : el.click());
  const shot = async (name) => {
    await p.waitForTimeout(400);
    await p.screenshot({ path: shots + name + ".png", timeout: 30000 });
    const overflow = await p.evaluate(() =>
      [
        ...document.querySelectorAll(
          "section,footer,.route,.run-actions,.ledger,.inspector-panel,.journey-hint,.timeline,.survivor-top",
        ),
      ]
        .filter(
          (e) =>
            e.scrollWidth > e.clientWidth + 2 ||
            e.getBoundingClientRect().right > innerWidth + 2,
        )
        .map((e) => e.className),
    );
    console.log(name, overflow);
    if (overflow.length)
      errors.push(name + " overflow: " + overflow.join(", "));
  };
  try {
    if (mode !== "fresh") {
      const core = new Engine(7);
      core.send({ Choose: 0 });
      const edit = (f) => {
        const env = JSON.parse(core.save()),
          g = JSON.parse(env.payload);
        f(g);
        env.payload = JSON.stringify(g);
        env.checksum = Buffer.from(env.payload).reduce(
          (x, c) => Math.imul(x ^ c, 16777619) >>> 0,
          2166136261,
        );
        assert(core.load(JSON.stringify(env)));
      };
      edit((g) => {
        g.meta.eggs[2] = 1;
        g.meta.eggs[0] = 2;
      });
      core.send("HatchAllEggs");
      core.send("EnterWild");
      const win = mode.startsWith("win");
      edit((g) => {
        const r = g.run;
        r.elapsed = win ? 479.98 : 89;
        r.wave = win ? 12 : 3;
        r.mini_boss_count = win ? 2 : 0;
        r.kills = win ? 1648 : 187;
        r.earned_shards = win ? 326 : 36;
        g.meta.shards += r.earned_shards;
        r.graze_count = win ? 42 : 7;
        g.meta.eggs[3] = r.collected_eggs[3] = win ? 5 : 1;
        for (const m of g.team)
          g.meta.roster[m.id].practice = r.earned_practice[m.id] = win ? 11 : 2;
        if (!win) {
          r.status = "Defeat";
          g.team.forEach((m) => (m.hp = 0));
        }
      });
      if (win) {
        core.tick(0.05, 0, 0, false);
        edit((g) => (g.run.enemies.find((e) => e.boss).hp = 0));
        core.tick(0.05, 0, 0, false);
      }
      await p.route("**/favicon.ico", (r) => r.fulfill({ status: 204 }));
      await p.goto(url + "crest.svg");
      await p.evaluate(
        async ([sav, en]) => {
          if (en) localStorage.setItem("vale.locale", "en");
          await new Promise((resolve, reject) => {
            let req = indexedDB.open("keyval-store", 1);
            req.onupgradeneeded = () => req.result.createObjectStore("keyval");
            req.onsuccess = () => {
              let tx = req.result.transaction("keyval", "readwrite");
              tx.objectStore("keyval").put(sav, "vale0.sav");
              tx.oncomplete = resolve;
              tx.onerror = reject;
            };
          });
        },
        [core.save(), width === 390],
      );
    }
    await p.goto(url);
    await tap(l(".title-cta"));
    await l(".title-screen").waitFor({ state: "detached" });
    if (mode === "fresh") {
      await shot("village");
      await p.keyboard.down("w");
      await l("h1").filter({ hasText: "余烬研究所" }).waitFor();
      await l(".talk").waitFor({ state: "attached" });
      await p.keyboard.up("w");
      await p.keyboard.press("e");
      await tap(text("炭绒狐"));
      await l(".wild-cta").waitFor();
      await p.waitForTimeout(2600);
      await shot("threat");
      await tap(l(".threat-picker button").nth(1));
      await shot("locked");
      await tap(l(".tier-info button"));
      await tap(l(".wild-cta"));
      await l(".timeline").waitFor();
      await p.waitForTimeout(2600);
      await shot("battle");
      await p.keyboard.down("w");
      await l(".journey-hint").waitFor({ state: "detached" });
      await p.keyboard.up("w");
      await p.keyboard.press("Escape");
      await l(".menu-modal").waitFor();
    } else {
      await l(".expedition").waitFor();
      await shot(mode);
      if (mode === "win") {
        await tap(text("查看工坊"));
        await l(".sanctuary-modal").waitFor();
        await p.keyboard.press("Escape");
        await tap(l(".run-spirit").nth(1));
        await tap(text("取消"));
        await tap(text("继续无尽"));
        await l(".survivor-top").waitFor();
        await l(".timeline").waitFor();
        assert.equal(await l(".timeline span").count(), 0);
        await shot("endless");
      } else if (mode === "win-mobile") {
        await tap(text("回村找博士"));
        await l(".lab-target").waitFor();
        await shot("lab");
      } else {
        await tap(l(".run-spirit").nth(1));
        await l(".mastery-strip").waitFor();
        await p.waitForTimeout(2600);
        await shot("growth-" + width);
        assert.match(
          await l(".inspector-panel .insp-title strong").innerText(),
          /芽团|Briar/,
        );
        await tap(l(".m-btn button").first());
        await l(".m-btn.active").waitFor();
        await shot("trained-" + width);
        await p.keyboard.press("Escape");
        await tap(l(".wild-cta"));
        await l(".survivor-top").waitFor();
        await shot("retry-" + width);
      }
    }
  } catch (e) {
    console.log(
      e.message,
      await p
        .locator("body")
        .innerText()
        .catch(() => ""),
    );
    await shot("error-" + mode);
    errors.push(e.message);
  }
  await p.close();
}
for (let [m, w, h] of [
  ["fresh", 1280, 720],
  ["win", 1280, 720],
  ["defeat", 844, 390],
  ["defeat-en", 390, 844],
  ["win-mobile", 844, 390],
])
  if (!process.argv[2] || process.argv.slice(2).includes(m)) await run(m, w, h);
await b.close();
assert.deepEqual(errors, []);
