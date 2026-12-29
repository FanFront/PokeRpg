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

  // 100% Simplified Chinese localization coverage for all new and existing game content
  for (const text of [
    ...db.types,
    ...db.quests,
    ...db.species.flatMap((s) => [s.name, s.note, s.home]),
    ...db.active_skills.flatMap((s) => [s.name, s.desc]),
    ...db.passive_skills.flatMap((s) => [s.name, s.desc]),
    ...db.maps.map((m) => m.name),
    ...Object.values(db.dialogue),
  ]) {
    assert.notEqual(t(text), text, `Missing Chinese translation for: ${text}`);
  }

  // Headless Three.js verification of real-time bullets, hazards, and FX events
  const scene = new T.Scene();
  const director = effects(scene);
  const instanced = scene.children.filter((c) => c.isInstancedMesh);
  assert(instanced.length >= 3, "Expected particle, bullet, and shadow instanced meshes");

  const bullets = new Float32Array([
    // Player bullets: styles 0..5
    0, 0, 0, 5, 5, 4, 0, 0.28, 0.1,
    0, 1, 1, 6, 5, 4, 1, 0.24, 0.2,
    0, 2, 0, 7, 5, 0, 4, 0.34, 0.5,
    0, 3, 4, 8, 5, -3, 2, 0.4, 0.3,
    0, 4, 5, 9, 5, 5, -2, 0.36, 0.4,
    0, 5, 6, 10, 5, 2, 3, 0.25, 0.1,
    // Enemy danmaku bullets
    1, 0, 3, 11, 5, -4, 0, 0.22, 0.3,
    1, 0, 1, 12, 6, 0, -4, 0.24, 0.4,
  ]);

  const hazards = new Float32Array([
    0, 2, 6, 6, 1.4, 0.4, 1.4, // Spore pool
    1, 7, 8, 6, 1.6, 0.5, 1.6, // Starfall warning
    2, 4, 10, 6, 1.75, 0.6, 1.75, // Enemy melee slam warning
    3, 0, 4, 4, 7, 5, 0.7, // Enemy melee dash line
    4, 1, 5, 5, 2.8, 0.35, 2.8, // Tide Nova ring
  ]);

  const fx = new Float32Array([
    0, 0, 5, 5, 0, 0, 0.4, 0,
    1, 3, 5, 5, 9, 6, 0.15, 0,
    2, 4, 7, 5, 0, 0, 1.6, 0,
    3, 7, 8, 5, 0, 0, 1.8, 0,
    4, 1, 5, 5, 0, 0, 2.4, 0,
    5, 2, 6, 6, 0, 0, 1.5, 0,
    6, 5, 6, 6, 0, 0, 2.5, 0,
    7, 7, 6, 6, 0, 0, 2.2, 0,
    8, 1, 6, 6, 0, 0, 0.5, 0,
    9, 0, 7, 6, 0, 0, 3, 42,
  ]);

  let popupCount = 0;
  for (let frame = 0; frame < 120; frame++) {
    director.sync(
      bullets,
      hazards,
      frame === 0 ? fx : new Float32Array(0),
      1 / 60,
      () => popupCount++,
    );
    for (const mesh of instanced) {
      assert(mesh.count <= mesh.instanceMatrix.count);
      if (mesh.count > 0) {
        assert(
          mesh.instanceMatrix.array
            .subarray(0, mesh.count * 16)
            .every(Number.isFinite),
          "Non-finite instance matrix detected",
        );
      }
    }
  }
  assert.equal(popupCount, 1);
  console.log("Chinese data coverage and real-time effects test passed");
} finally {
  await vite.close();
}
