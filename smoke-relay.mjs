import { chromium } from "playwright-core";
import { readFileSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";
import init, { Engine } from "./apps/web/src/pkg/game_wasm.js";
await init({
  module_or_path: readFileSync("./apps/web/src/pkg/game_wasm_bg.wasm"),
});
const url = process.env.VALE_URL || "http://127.0.0.1:3000/";
const dir = process.env.SHOTS || "../relay-shots";
mkdirSync(dir, { recursive: true });
const b = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--enable-unsafe-swiftshader"],
});
const errors = [];
try {
  for (const [width, height, en] of [
    [1366, 768, false],
    [844, 390, true],
  ]) {
    const p = await b.newPage({ viewport: { width, height }, hasTouch: en });
    p.setDefaultTimeout(180000);
    // Advance the real application one frame at a time so transient toasts
    // can be captured even when a software WebGL frame takes several seconds.
    await p.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
    await p.clock.pauseAt(new Date("2026-01-01T00:00:01Z"));
    p.on("pageerror", (err) => {
      console.log(err.message);
      errors.push(err.message);
    });
    const core = new Engine(7);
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
    core.send({ Choose: 1 });
    edit((g) => (g.meta.eggs[3] = 1));
    core.send("HatchAllEggs");
    core.send("EnterWild");
    edit((g) => {
      const r = g.run;
      r.assist_charge[1] = 100;
      r.spawn_cd = 60;
      r.basic_cd = 60;
      r.active_skills[0].cd = 60;
      r.bullets = [0, 1, 2, 3].map((i) => ({
        uid: 200 + i,
        enemy: true,
        style: 0,
        element: 0,
        x: g.x + 3 * Math.cos(i * 1.57),
        y: g.y + 3 * Math.sin(i * 1.57),
        vx: 0,
        vy: 0,
        radius: 0.18,
        damage: 3,
        pierce: 0,
        age: 0,
        max_age: 60,
        boomerang: false,
        hit_uids: [],
        chill: false,
        burn: false,
        poison: false,
        knockback: 0,
        splash: 0,
        grazed: false,
      }));
    });
    const l = (s) => p.locator(s);
    const tap = (el) => el.evaluate((node) => node.click());
    async function open() {
      await p.goto(url + "crest.svg");
      await p.evaluate(
        async ([save, en]) => {
          localStorage.setItem("vale.locale", en ? "en" : "zh-CN");
          localStorage.setItem(
            "vale.tutorial.v1",
            JSON.stringify([
              "started",
              "move",
              "switch",
              "lab",
              "burst",
              "depart",
            ]),
          );
          await new Promise((res, rej) => {
            const req = indexedDB.open("keyval-store", 1);
            req.onupgradeneeded = () => req.result.createObjectStore("keyval");
            req.onsuccess = () => {
              let tx = req.result.transaction("keyval", "readwrite");
              tx.objectStore("keyval").put(save, "vale0.sav");
              tx.oncomplete = res;
              tx.onerror = rej;
            };
          });
        },
        [core.save(), en],
      );
      await p.goto(url, { waitUntil: "domcontentloaded" });
      console.log("loaded");
      await tap(l(".title-cta"));
      console.log("entered");
      await p.clock.fastForward(300);
      await p.clock.fastForward(500);
      await l(".title-screen").waitFor({ state: "detached" });
    }
    async function shot(name) {
      await p.clock.fastForward(160);
      await p.waitForTimeout(600);
      console.log(width, name);
      await p.screenshot({
        path: dir + "/" + width + "-" + name + ".png",
        timeout: 180000,
      });
      if (name === "feedback" || name === "ready") {
        const chip = await l(name === "ready" ? ".journey-hint" : ".assist-notice").boundingBox();
        const strip = await l(".build-strip").boundingBox();
        assert(chip && (!strip || chip.y >= strip.y + strip.height));
      }
      const overflow = await p.evaluate(() =>
        [
          ...document.querySelectorAll(
            ".tactic-info,.tactic-result,.tactic-status,.journey-hint,.inspector-panel",
          ),
        ]
          .filter(
            (e) =>
              e.scrollWidth > e.clientWidth + 2 ||
              e.getBoundingClientRect().right > innerWidth + 2 ||
              e.getBoundingClientRect().left < 0,
          )
          .map((e) => e.className),
      );
      assert.deepEqual(overflow, []);
    }
    try {
      await open();
      await l(".tactic-status[data-ready=true]").waitFor();
      assert.match(await l(".tactic-status").innerText(), /\+8/);
      await shot("ready");
      await tap(l(".journey-hint button").last());
      const ally = l(".spirit-slot").nth(1);
      const box = await ally.boundingBox();
      assert(box);
      const x = box.x + box.width / 2, y = box.y + box.height / 2;
      if (en) await p.touchscreen.tap(x, y);
      else await p.mouse.click(x, y);
      await l(".toast")
        .filter({ hasText: en ? "Escort" : "护送" })
        .waitFor();
      await shot("feedback");
      core.send({ Switch: 1 });
      edit((g) => {
        g.run.status = "Defeat";
        g.team.forEach((m) => (m.hp = 0));
        g.run.elapsed = 88;
        g.run.wave = 3;
        g.run.kills = 121;
        g.run.earned_shards = 32;
      });
      await p.keyboard.press("Escape");
      await tap(l(".menu-actions .grid button").nth(4));
      await l('input[type="file"]').setInputFiles({
        name: "report.sav",
        mimeType: "application/octet-stream",
        buffer: Buffer.from(core.save()),
      });
      await l(".expedition").waitFor();
      await p.clock.fastForward(3100);
      await tap(l(".expedition summary"));
      await l(".tactic-result").evaluate((el) =>
        el.scrollIntoView({ block: "nearest" }),
      );
      assert.match(await l(".tactic-result").innerText(), /\+8/);
      await shot("report");
      await tap(l(".run-spirit").first());
      await l(".tactic-info").waitFor();
      await p.clock.fastForward(3200);
      await l(".insp-head").evaluate((el) => el.scrollIntoView({block:"center"}));
      await shot("squad");
    } catch (e) {
      console.log((await l("body").innerText()).slice(0, 800));
      await p.screenshot({ path: dir + "/error.png" });
      throw e;
    }
    await p.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
