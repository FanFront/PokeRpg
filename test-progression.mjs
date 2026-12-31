// Run after pnpm wasm. A single save carries four expeditions with the same lead.
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import init, { Engine } from "./apps/web/src/pkg/game_wasm.js";
await init({
  module_or_path: readFileSync(
    new URL("./apps/web/src/pkg/game_wasm_bg.wasm", import.meta.url),
  ),
});
const core = new Engine(1);
const hud = () => JSON.parse(core.hud());
core.send({ Choose: 1 });
for (let run = 1; run <= 4; run++) {
  core.send("EnterWild");
  let peak = 0;
  for (let i = 0; i < 10500; i++) {
    const a = i * 0.05;
    const events = core.tick(0.05, Math.cos(a), Math.sin(a), i % 47 === 0);
    if (!events.length && i % 4) continue;
    let h = hud();
    peak = Math.max(peak, h.mob_count);
    if (["LevelUp", "RelicDraft", "AwakenDraft", "KeystoneDraft", "ShrineDraft", "RouteDraft"].includes(h.status))
      core.send({ PickUpgrade: 0 });
    if (h.resonance >= 100) core.send("Ultimate");
    if (["Victory", "Defeat"].includes(h.status)) break;
  }
  let h = hud();
  core.send("ReturnVillage");
  core.send("HatchAllEggs");
  for (let i = 0; i < 5; i++) core.send({ Train: { sp: 1, path: 0 } });
  core.send({ EvolveSpirit: 1 });
  assert(core.load(core.save()));
  let m = hud().meta,
    r = m.roster[1];
  assert(peak <= 144 && peak >= 20);
  assert.equal(r.paths[1] + r.paths[2], 0);
  assert.equal(r.equipped, 0);
  assert(r.practice <= 12 * run);
  if (run === 1) {
    assert(r.paths[0] > 0 && r.paths[0] < 5);
    assert(r.evo < 2 && r.stars < 5);
    assert(m.roster.some((x) => !x.unlocked));
  }
  console.log({
    run,
    status: h.status,
    seconds: Math.round(h.elapsed),
    peak,
    kills: h.kills,
    shards: h.earned_shards,
    eggs: h.collected_eggs_total,
    unlocked: m.roster.filter((x) => x.unlocked).length,
    paths: r.paths,
    practice: r.practice,
    evo: r.evo,
    stars: r.stars,
    balance: m.shards,
  });
}
