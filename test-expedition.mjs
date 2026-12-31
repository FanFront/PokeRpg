import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import init, { Engine } from "./apps/web/src/pkg/game_wasm.js";
await init({
  module_or_path: readFileSync("./apps/web/src/pkg/game_wasm_bg.wasm"),
});
const core = new Engine(7);
const hud = () => JSON.parse(core.hud());
function stage(edit) {
  const env = JSON.parse(core.save()),
    game = JSON.parse(env.payload);
  edit(game);
  env.payload = JSON.stringify(game);
  env.checksum = Buffer.from(env.payload).reduce(
    (x, b) => Math.imul(x ^ b, 16777619) >>> 0,
    2166136261,
  );
  assert(core.load(JSON.stringify(env)));
}
core.send({ Choose: 0 });
stage((g) => {
  g.meta.eggs[1] = 1;
  g.meta.shards = 15;
  g.meta.roster[0].practice = 1;
});
core.send({ HatchEgg: 1 });
stage((g) => (g.meta.roster[1].practice = 1));
core.send({ Train: { sp: 1, path: 1 } });
core.send({ Train: { sp: 0, path: 1 } });
assert.equal(hud().meta.shards, 0);
assert.equal(hud().meta.roster[0].practice, 1);
assert.equal(hud().meta.roster[1].paths[1], 1);
stage((g) => (g.meta.roster[1].paths[0] = 5));
core.send({ EquipPath: { sp: 1, path: 0 } });
assert.equal(hud().meta.roster[1].equipped, 0);
assert.equal(hud().meta.shards, 0);
core.send("EnterWild");
stage((g) => {
  g.run.elapsed = 479.98;
  g.run.wave = 12;
  g.run.mini_boss_count = 2;
});
core.tick(0.05, 0, 0, false);
stage((g) => {
  g.run.enemies.find((e) => e.boss).hp = 0;
});
core.tick(0.05, 0, 0, false);
assert.equal(hud().status, "Victory");
const report = hud().report;
assert.equal(report.unlocked, 1);
assert.deepEqual(report.practice.slice(0, 2), [1, 1]);
assert(core.load(core.save()));
assert.deepEqual(hud().report, report);
core.send("ContinueEndless");
core.send("ContinueEndless");
assert.equal(hud().next_target[0], "endless");
stage((g) => {
  g.team.forEach((m, i) => (m.hp = i ? 0 : 1));
  g.run.invuln = 0;
  g.run.shield_hp = 0;
  g.run.revives_left = 0;
});
for (let i = 0; i < 2400 && hud().status !== "Defeat"; i++) {
  if (hud().status !== "Fighting") core.send({ PickUpgrade: 0 });
  else core.tick(0.05, 0, 0, false);
}
assert.equal(hud().status, "Defeat");
assert(core.load(core.save()));
core.send("ContinueEndless");
assert.equal(hud().status, "Defeat");
assert.equal(hud().endless, true);
assert.deepEqual(hud().report.practice, report.practice);
assert.deepEqual(hud().report.cores, report.cores);
core.send("ReturnVillage");
assert.equal(hud().report, null);
assert.equal(hud().quest, 6);
assert(core.load(core.save()));
// Walk from the east gate to the lab and trigger the real interaction.
for (let i = 0; i < 45; i++) core.tick(0.05, -1, 0, false);
for (let i = 0; i < 60 && hud().near_npc !== "P"; i++)
  core.tick(0.05, 0, -1, false);
assert.equal(hud().map, 1);
assert.equal(hud().near_npc, "P");
const balance = hud().meta.shards;
core.send("Talk");
assert.equal(hud().quest, 7);
assert(core.load(core.save()));
core.send("Talk");
assert.equal(hud().meta.shards, balance + 60);
core.send({ SetThreat: 1 });
core.send("EnterWild");
assert.equal(hud().threat_tier, 1);
assert.equal(hud().earned_shards, 0);
assert.equal(hud().endless, false);
assert.deepEqual(hud().next_target, ["mini", 150]);

// Verify Wave 3 Awakening Draft, Wave 6 Keystone decline, Lone Mastery 3-slot trim & v9 round-trip
stage((g) => {
  g.run.elapsed = 79.98;
  g.run.wave = 2;
  g.run.milestone_drafts_mask = 0;
});
core.tick(0.05, 0, 0, false);
assert.equal(hud().status, "AwakenDraft");
core.send({ PickUpgrade: 0 });
assert.equal(hud().awakenings[0], 1);
assert.equal(hud().awaken_tiers[0], 1);
assert.equal((hud().meta.discovered_awakenings & 1) !== 0, true);

stage((g) => {
  g.run.elapsed = 199.98;
  g.run.wave = 5;
});
core.tick(0.05, 0, 0, false);
assert.equal(hud().status, "KeystoneDraft");
const shBefore = hud().meta.shards;
core.send("SkipRelic");
assert.equal(hud().status, "Fighting");
assert.equal(hud().meta.shards, shBefore + 15);
assert.equal(hud().keystone, null);

stage((g) => {
  g.run.status = "KeystoneDraft";
  g.run.keystone_choices = [0, 1, 2];
  g.run.active_skills = [
    { id: 0, level: 2, cd: 0, phase: 0 },
    { id: 1, level: 4, cd: 0, phase: 0 },
    { id: 2, level: 1, cd: 0, phase: 0 },
    { id: 3, level: 3, cd: 0, phase: 0 },
  ];
});
core.send({ PickUpgrade: 0 });
assert.equal(hud().keystone, 0);
assert.equal(hud().active_skills.length, 3);
assert.equal((hud().meta.discovered_keystones & 1) !== 0, true);
assert(core.load(core.save()));
assert.equal(hud().keystone, 0);
assert.equal(hud().awakenings[0], 1);

console.log("WASM expedition, training, awakenings, keystones and lab delivery passed");
