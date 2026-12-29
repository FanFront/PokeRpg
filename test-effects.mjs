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
  ]) {
    assert.notEqual(t(text), text, `Missing Chinese translation for: ${text}`);
  }

  // Headless Three.js check for bullets, hazards, particles, damage popups, and reaction fx (kind 10)
  const scene = new T.Scene();
  const director = effects(scene);
  const instanced = scene.children.filter((c) => c.isInstancedMesh);
  assert(instanced.length >= 3);

  const bullets = new Float32Array([
    0, 0, 0, 5, 5, 4, 0, 0.28, 0.1,
    0, 2, 7, 7, 5, 0, 4, 0.42, 0.5,
    1, 0, 3, 11, 5, -4, 0, 0.22, 0.3,
  ]);
  const hazards = new Float32Array([
    0, 2, 6, 6, 1.4, 0.4, 1.4,
    1, 7, 8, 6, 1.6, 0.5, 1.6,
    2, 4, 10, 6, 1.75, 0.6, 1.75,
    3, 0, 4, 4, 7, 5, 0.7,
    4, 1, 5, 5, 2.8, 0.35, 2.8,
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
  ]);

  let damagePopups = 0;
  let reactionPopups = 0;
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
  assert.equal(reactionPopups, 8);
  console.log("Chinese data coverage (8 spirits, 24 evos, meta, reactions) and effects test passed");
} finally {
  await vite.close();
}
