import assert from "node:assert/strict";
import { createServer } from "vite";
import * as T from "three";
import db from "./content/data/vale.json" with { type: "json" };

const vite = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  appType: "custom",
});

try {
  const { effects } = await vite.ssrLoadModule("/apps/web/src/effects.ts");
  const { t } = await vite.ssrLoadModule("/apps/web/src/i18n.ts");

  // 100% Simplified Chinese localization coverage across all new & existing content
  for (const text of [
    ...db.types,
    ...db.quests,
    ...db.species.flatMap((s) => [
      s.name,
      s.note,
      s.home,
      s.trait,
      s.trait_desc,
      s.ult_name,
      s.ult_desc,
      ...s.evolutions,
    ]),
    ...db.active_skills.flatMap((s) => [
      s.name,
      s.desc,
      s.evolved_name,
      s.evolved_desc,
    ]),
    ...db.passive_skills.flatMap((s) => [s.name, s.desc]),
    ...db.meta_upgrades.flatMap((u) => [u.name, u.desc]),
    ...db.threat_tiers.flatMap((x) => [x.name, x.desc]),
    ...db.relics.flatMap((r) => [r.name, r.desc]),
    ...db.synergies.flatMap((s) => [s.name, s.req, s.desc]),
    ...db.maps.map((m) => m.name),
    ...Object.values(db.dialogue),
    "Vaporize!",
    "Overload!",
    "Electro-Charge!",
    "Bloom!",
    "Shatter!",
    "Graze!",
    "Perfect Dash!",
    "Burst!",
    "BREAK!",
    "Assist Burst!",
    "Relic Blessing",
    "Elemental Shrine",
    "Treasure Wisp",
    "Starfall Storm",
    "Blood Moon",
    "Tailwind Surge",
    "Synergies",
    "Relics",
    "Shrine",
    "Treasure",
    "Broken!",
    "BROKEN +75% DMG",
    "Assist Ready",
    "MINI-BOSS",
    "Virtual Controls",
    "Auto",
    "Always On",
    "Off",
    "Haste",
    "Tag",
    "✓ Evo Ready",
    "Begin Journey",
    "Continue Journey",
    "Boss Approaching",
    "Burst",
    "Swap",
    "Title Screen",
  ]) {
    assert.notEqual(t(text), text, `Missing Chinese translation for: ${text}`);
  }
  assert.equal(db.active_skills.length, 12);
  assert.equal(db.relics.length, 14);
  assert.equal(db.synergies.length, 6);

  // Headless Three.js check for bullets, hazards, beams, particles, popups, and reaction fx
  const scene = new T.Scene();
  const director = effects(scene);
  const instanced = scene.children.filter((c) => c.isInstancedMesh);
  assert(instanced.length >= 5);

  const bullets = new Float32Array([
    0, 0, 0, 5, 5, 4, 0, 0.28, 0.1,
    0, 2, 7, 7, 5, 0, 4, 0.42, 0.5,
    0, 4, 5, 8, 5, 3, 2, 0.34, 0.2,
    0, 5, 6, 9, 5, 4, -1, 0.3, 0.2,
    0, 6, 0, 6, 7, 2, 3, 0.3, 0.15,
    1, 0, 3, 11, 5, -4, 0, 0.22, 0.3,
  ]);
  const hazards = new Float32Array([
    0, 2, 6, 6, 1.4, 0.4, 1.4,
    1, 7, 8, 6, 1.6, 0.5, 1.6,
    2, 4, 10, 6, 1.75, 0.6, 1.75,
    3, 0, 4, 4, 7, 5, 0.7,
    4, 1, 5, 5, 2.8, 0.35, 2.8,
    5, 2, 9, 7, 2.2, 0.5, 2.2, // Venom Vortex
    6, 3, 3, 3, 10, 4, 0.65,   // Enemy Beam Telegraph
    7, 3, 7, 4, 5.5, 0.4, 5.5, // Player Volt Turret
    8, 6, 6, 9, 1.5, 0.5, 1.5, // Enemy Mortar / Frost-Mine
    9, 7, 5, 8, 2.2, 0.5, 2.2, // Elemental Shrine
  ]);
  const fx = new Float32Array([
    9, 0, 7, 6, 0, 0, 3, 42,
    10, 0, 7, 6, 0, 0, 0, 1, // Vaporize
    10, 3, 7, 6, 0, 0, 0, 2, // Overload
    10, 3, 7, 6, 0, 0, 0, 3, // Electro-Charge
    10, 2, 7, 6, 0, 0, 0, 4, // Bloom
    10, 6, 7, 6, 0, 0, 0, 5, // Shatter
    10, 3, 6, 6, 0, 0, 0, 6, // Graze
    10, 5, 6, 6, 0, 0, 0, 7, // Perfect Dash
    10, 7, 6, 6, 0, 0, 0, 8, // Resonance Burst
    10, 7, 6, 6, 0, 0, 0, 9, // BREAK!
    10, 5, 6, 6, 0, 0, 0, 10, // Assist Burst!
    11, 7, 4, 4, 12, 4, 0.7, 0, // Laser Beam
    12, 5, 5, 5, 1, 0, 3.0, 0,  // Crescent Slash
    13, 7, 8, 8, 0, 0, 4.5, 0,  // Boss Shockwave
  ]);

  let damagePopups = 0;
  let reactionPopups = 0;
  let shakeCount = 0;
  for (let kind = 0; kind <= 6; kind++) {
    director.emitAmbient(5, 5, kind);
  }
  for (let frame = 0; frame < 90; frame++) {
    director.sync(
      bullets,
      hazards,
      frame === 0 ? fx : new Float32Array(0),
      1 / 60,
      (p) => {
        if (p.reaction) reactionPopups++;
        else damagePopups++;
      },
      () => {
        shakeCount++;
      },
    );
    for (const mesh of instanced) {
      assert(mesh.count <= mesh.instanceMatrix.count);
      if (mesh.count > 0) {
        assert(
          mesh.instanceMatrix.array
            .subarray(0, mesh.count * 16)
            .every(Number.isFinite),
        );
      }
    }
  }
  assert.equal(damagePopups, 1);
  assert.equal(reactionPopups, 10);
  assert(shakeCount >= 3, `Expected shake callbacks from beam/burst/shockwave, got ${shakeCount}`);
  console.log("Chinese data coverage (12 skills, 14 relics, 6 synergies, 8 spirits, 24 evos, meta, reactions) and effects test passed");
} finally {
  await vite.close();
}
