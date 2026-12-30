// Check that the WASM preview, event translation and React report agree.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer } from "vite";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import init, { Engine } from "./apps/web/src/pkg/game_wasm.js";
await init({
  module_or_path: readFileSync("./apps/web/src/pkg/game_wasm_bg.wasm"),
});
const vite = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  appType: "custom",
});
try {
  const { TacticInfo, TacticReport, TacticStatus } = await vite.ssrLoadModule(
    "/apps/web/src/AssistTactics.tsx",
  );
  const { t, setLocale } = await vite.ssrLoadModule("/apps/web/src/i18n.ts");
  const render = (component, props) =>
    renderToStaticMarkup(createElement(component, props));
  const names = [
    "Breakout",
    "Escort",
    "Relief",
    "Breach",
    "Breach",
    "Breakout",
    "Escort",
    "Relief",
  ];
  for (const [kind, name] of names.entries()) {
    setLocale("en");
    assert(render(TacticInfo, { kind, solo: true }).includes(name));
    assert.match(render(TacticInfo, { kind, solo: true }), /Hatch/);
  }
  const core = new Engine(42);
  core.send({ Choose: 0 });
  const edit = (fn) => {
    const env = JSON.parse(core.save()),
      game = JSON.parse(env.payload);
    fn(game);
    env.payload = JSON.stringify(game);
    env.checksum = Buffer.from(env.payload).reduce(
      (x, c) => Math.imul(x ^ c, 16777619) >>> 0,
      2166136261,
    );
    assert(core.load(JSON.stringify(env)));
  };
  edit((g) => (g.meta.eggs[1] = 1));
  core.send("HatchAllEggs");
  core.send("EnterWild");
  edit((g) => {
    g.run.assist_charge[1] = 100;
    g.run.enemies = g.run.enemies.slice(0, 5);
    for (const e of g.run.enemies) {
      e.x = g.x + 1;
      e.y = g.y;
      e.hp = e.max_hp = 1000;
    }
  });
  const start = core.save();
  const hud = () => JSON.parse(core.hud());
  assert.equal(hud().tactic.reason, "ready");
  assert.equal(render(TacticReport, { h: hud() }), "");
  assert.match(render(TacticStatus, { h: hud() }), /5 boosted hits/);
  assert.equal(core.save(), start);
  function run() {
    const [msg] = core.send({ Switch: 1 });
    for (const [language, pattern] of [
      ["en", /Breakout/],
      ["zh-CN", /突围/],
    ]) {
      setLocale(language);
      assert.match(t(msg), pattern);
      assert.match(render(TacticReport, { h: hud() }), pattern);
    }
    assert.deepEqual(hud().tactics.counts, [1, 0, 0, 0]);
    assert.equal(hud().tactics.gains[0], 5);
    core.send({ SetAutoCast: true });
    for (let step = 0; step < 250; step++) {
      core.tick(0.05, 1, 0, step % 60 === 0);
      if (["LevelUp", "RelicDraft"].includes(hud().status))
        core.send({ PickUpgrade: 0 });
    }
    return core.save();
  }
  const end = run();
  assert(core.load(start));
  assert.equal(run(), end);
  console.log(
    "Relay UI, non-mutating preview and deterministic WASM replay passed",
  );
} finally {
  await vite.close();
}
