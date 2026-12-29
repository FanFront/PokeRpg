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
  for (const text of [
    ...db.types,
    ...db.items.flat(),
    ...db.quests,
    ...db.species.flatMap((s) => [s.name, s.note, s.home]),
    ...db.moves.map((m) => m[0]),
    ...db.maps.map((m) => m.name),
    ...Object.values(db.dialogue),
  ])
    assert.notEqual(t(text), text);
  const scene = new T.Scene(),
    actor = () =>
      new T.Mesh(new T.PlaneGeometry(), new T.MeshLambertMaterial());
  const left = actor(),
    right = actor(),
    director = effects(scene, left, right);
  const pool = scene.children.find((c) => c.isInstancedMesh);
  for (let skill = 0; skill < db.moves.length; skill++)
    for (const enemy of [false, true]) {
      let impacts = 0,
        max = 0,
        done = false;
      const finished = director
        .play(
          { skill, boosted: enemy, critical: enemy, damage: 10 },
          enemy,
          enemy ? 2 : 1,
          () => impacts++,
        )
        .then(() => (done = true));
      for (let frame = 0; frame < 130 && !done; frame++) {
        left.position.set(-1, 1, 0);
        right.position.set(1, 1, 0);
        director.update(1 / 60);
        if (pool.visible) {
          max = Math.max(max, pool.count);
          assert(pool.count <= pool.instanceMatrix.count);
          assert(
            pool.instanceMatrix.array
              .subarray(0, pool.count * 16)
              .every(Number.isFinite),
          );
        }
        await Promise.resolve();
      }
      assert(done && max > 0 && !pool.visible);
      assert.equal(impacts, 1);
      await finished;
    }
  console.log("Chinese data coverage and 40 move animations passed");
} finally {
  await vite.close();
}
