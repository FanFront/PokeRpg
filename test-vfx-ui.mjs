import assert from "node:assert/strict";
import { createServer } from "vite";
import db from "./content/data/vale.json" with { type: "json" };

const vite = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  appType: "custom",
});
try {
  let raw = "{invalid";
  const key = "vale.combat-effects.v1";
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem(k) {
        return k === key ? raw : null;
      },
      setItem(k, v) {
        assert.equal(k, key);
        raw = v;
      },
    },
  });
  let n = 0;
  const reload = () =>
    vite.ssrLoadModule("/apps/web/src/vfxSettings.ts?case=" + ++n);
  const { currentPreset, vfxSettings, changeEffects } = await reload();
  assert.equal(currentPreset(), "Balanced");
  const defaults = {
    ally: 0.65,
    enemy: 1,
    particles: 0.75,
    bloom: 0.5,
    trails: 0.75,
    shake: 0.5,
    ultimate: true,
    numbers: true,
    adaptive: false,
  };
  assert.deepEqual(vfxSettings, defaults);
  changeEffects("Simple");
  assert.equal(vfxSettings.ultimate, false);
  const edited = {
    ally: 0,
    enemy: 0,
    particles: 0,
    bloom: 0,
    trails: 0,
    shake: 0,
    ultimate: false,
    numbers: false,
    adaptive: true,
  };
  changeEffects(edited);
  assert.equal(currentPreset(), "Custom");
  assert.deepEqual((await reload()).vfxSettings, edited);
  changeEffects("Vivid");
  assert.equal(vfxSettings.ally, 1);
  assert.equal(vfxSettings.particles, 1);
  assert.equal(vfxSettings.bloom, 1);
  assert.equal(vfxSettings.trails, 1);
  changeEffects("Custom");
  assert.deepEqual(vfxSettings, edited);
  changeEffects("Balanced", true);
  changeEffects("Custom");
  assert.deepEqual(vfxSettings, defaults);
  raw = JSON.stringify({
    preset: "Custom",
    custom: { ally: -2, enemy: 1.5, trails: "0", adaptive: "true", foo: 1 },
  });
  assert.deepEqual((await reload()).vfxSettings, { ...defaults, ally: 0 });
  raw = JSON.stringify({ preset: "__proto__" });
  assert.deepEqual((await reload()).vfxSettings, defaults);
  delete globalThis.localStorage;
  assert.equal(changeEffects("Simple"), false);
  assert.equal(vfxSettings.shake, 0);

  const { moveName, movesFor, categories, crossfire, stressTest } =
    await vite.ssrLoadModule("/apps/web/src/moveCatalog.ts");
  const { setLocale, t } = await vite.ssrLoadModule("/apps/web/src/i18n.ts");
  const moves = categories.flatMap(movesFor);
  const all = new Set(moves.map((m) => m.id));
  assert.deepEqual(
    [...all].sort((a, b) => a - b),
    Array.from({ length: 109 }, (_, i) => i),
  );
  assert.equal(movesFor("Spirits").length, 60);
  assert.ok(movesFor("MINI-BOSS").some((m) => m.id === 87 && m.flags === 5));
  assert.equal(crossfire[0].id, crossfire[1].id);
  assert.notEqual(crossfire[0].enemy, crossfire[1].enemy);
  assert.equal(stressTest.filter((m) => m.level === 6).length, 6);
  assert.ok(stressTest.at(-1).flags & 2);
  setLocale("en");
  const names = moves.map(moveName);
  for (const m of movesFor("Active skills")) {
    for (let level = 1; level <= 6; level++) {
      assert.equal(
        moveName({ ...m, level }),
        db.active_skills[m.id][level === 6 ? "evolved_name" : "name"],
      );
    }
  }
  setLocale("zh-CN");
  for (const name of categories) assert.notEqual(t(name), name);
  moves.forEach((m, i) => {
    assert.ok(names[i] && moveName(m));
    assert.notEqual(moveName(m), names[i]);
  });
  const { atlasRow, hdMoveEntry } = await vite.ssrLoadModule("/apps/web/src/moveRenderer.ts");
  for (let id = 0; id <= 96; id++) {
    if (id < 18) {
      assert.equal(atlasRow(id, 1), id * 4);
      assert.equal(atlasRow(id, 2), id * 4);
      assert.equal(atlasRow(id, 3), id * 4 + 1);
      assert.equal(atlasRow(id, 4), id * 4 + 1);
      assert.equal(atlasRow(id, 5), id * 4 + 2);
      assert.equal(atlasRow(id, 6), id * 4 + 3);
    } else {
      const expected = id + 54;
      assert.ok(expected >= 72 && expected <= 150);
      assert.equal(atlasRow(id, 1), expected);
      assert.equal(atlasRow(id, 3), expected);
    }
  }
  for (let id = 0; id <= 108; id++) {
    const maxLv = id < 18 ? 6 : id >= 103 ? 9 : id < 66 || id >= 97 ? 3 : 1;
    for (let lv = 1; lv <= maxLv; lv++) {
      assert.ok(hdMoveEntry(id, lv), `missing HD VFX entry for id=${id} lv=${lv}`);
    }
  }
  assert.equal(hdMoveEntry(0, 1)?.shot?.page, "sq128");
  assert.equal(hdMoveEntry(0, 1)?.shot?.row, 0);
  assert.equal(hdMoveEntry(0, 3)?.shot?.page, "sq128");
  assert.equal(hdMoveEntry(0, 3)?.shot?.row, 1);
  assert.equal(hdMoveEntry(0, 6)?.shot?.page, "sq256");
  assert.equal(hdMoveEntry(0, 6)?.shot?.row, 0);
  assert.equal(hdMoveEntry(1, 1)?.polar?.style, "water_ripple");
  assert.equal(hdMoveEntry(1, 6)?.polar?.style, "water_ripple");
  assert.equal(hdMoveEntry(3, 1)?.primary?.projection, "vertical_pillar");
  assert.equal(hdMoveEntry(3, 1)?.polar?.style, "electric_field");
  assert.equal(hdMoveEntry(4, 1)?.shot?.page, "sq128");
  assert.equal(hdMoveEntry(4, 1)?.shot?.row, 2);
  assert.equal(hdMoveEntry(4, 6)?.shot?.page, "sq256");
  assert.equal(hdMoveEntry(4, 6)?.shot?.row, 1);
  assert.equal(hdMoveEntry(5, 1)?.shot?.page, "sq128");
  assert.equal(hdMoveEntry(5, 6)?.shot?.page, "sq256");
  assert.equal(hdMoveEntry(6, 1)?.shot?.page, "sq128");
  assert.equal(hdMoveEntry(6, 6)?.shot?.page, "sq256");
  assert.equal(hdMoveEntry(7, 1)?.primary?.projection, "falling_meteor");
  assert.equal(hdMoveEntry(8, 1)?.beam?.palette, 0);
  assert.equal(hdMoveEntry(8, 6)?.beam?.palette, 1);
  assert.equal(hdMoveEntry(9, 1)?.arc?.page, "sq256");
  assert.equal(hdMoveEntry(9, 6)?.arc?.page, "sq256b");
  assert.equal(hdMoveEntry(10, 1)?.shot?.page, "sq128");
  assert.equal(hdMoveEntry(10, 6)?.shot?.page, "sq256b");
  assert.equal(hdMoveEntry(11, 1)?.polar?.style, "electric_field");
  assert.equal(hdMoveEntry(11, 1)?.beam?.palette, 3);
  assert.equal(hdMoveEntry(12, 1)?.primary?.projection, "vertical_pillar");
  assert.equal(hdMoveEntry(14, 1)?.shot?.spin, -1);
  assert.equal(hdMoveEntry(14, 6)?.shot?.page, "sq256b");
  assert.equal(hdMoveEntry(15, 1)?.polar?.style, "frost_domain");
  assert.equal(hdMoveEntry(15, 1)?.beam?.palette, 4);
  assert.equal(hdMoveEntry(17, 1)?.polar?.style, "astral_ward");
  assert.equal(hdMoveEntry(51, 1)?.arc?.page, "sq256b");
  assert.equal(hdMoveEntry(88, 1)?.shot?.page, "sq256b");
  assert.equal(hdMoveEntry(92, 1)?.beam?.palette, 0);
  assert.equal(hdMoveEntry(92, 1)?.beam?.capRow, 5);
  assert.equal(hdMoveEntry(95, 1)?.polar?.style, "prismatic_reaction");
  assert.equal(hdMoveEntry(96, 1)?.polar?.style, "prismatic_reaction");
  console.log("Combat effects preferences, atlasRow/hdMoveEntry 100% v4 mapping and bilingual move catalog passed");
} finally {
  await vite.close();
}
