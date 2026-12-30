// Isolate device storage and exercise the same eligibility helpers used by React.
import assert from "node:assert/strict";
import { createServer } from "vite";
const vite = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  appType: "custom",
});
try {
  globalThis.matchMedia = () => ({ matches: false });
  globalThis.window = { addEventListener() {} };
  const storage = new Map();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (k) => storage.get(k),
      setItem: (k, v) => storage.set(k, v),
    },
  });
  const load = (key) =>
    vite.ssrLoadModule("/apps/web/src/Journey.tsx?case=" + key);
  const old = await load("old");
  const h = {
    team: [{ hp: 8 }],
    map: 2,
    active: 0,
    meta: { eggs: [0] },
    status: "Fighting",
  };
  old.resumeTips(h);
  assert(!old.showTip("move"));
  old.reviewTips();
  assert(old.showTip("move"));
  old.observe(h, h, true);
  assert(!old.showTip("move"));
  const reload = await load("reload");
  assert(!reload.showTip("move"));
  assert(reload.showTip("level"));
  reload.observe({ ...h, status: "LevelUp" }, h);
  assert(!reload.showTip("level"));
  storage.set("vale.tutorial.v1", '["skip"]');
  const skipped = await load("skip");
  assert(!skipped.showTip("burst"));
  skipped.reviewTips();
  assert(skipped.showTip("burst"));
  delete globalThis.localStorage;
  const session = await load("session");
  session.observe(h, h, true);
  assert(!session.showTip("move"));
  const { growth, readySpirits } = await vite.ssrLoadModule(
    "/apps/web/src/growth.ts",
  );
  const r = { unlocked: true, cores: 3, practice: 1, evo: 0, paths: [0, 0, 0] };
  const m = { shards: 120, roster: [r, { ...r }, { ...r, unlocked: false }] };
  assert.equal(readySpirits(m).length, 2);
  assert(growth(m, 0).evolve && growth(m, 0).train);
  m.shards = 0;
  assert.equal(readySpirits(m).length, 0);
  assert.equal(growth(m, 1).paths[0].shards, 15);
  m.roster[0] = { ...r, evo: 2, paths: [5, 5, 5] };
  m.shards = 500;
  assert(!growth(m, 0).ready);
  assert.equal(growth(m, 0).evolution, null);
  console.log(
    "Tutorial storage, replay, session fallback and growth checks passed",
  );
} finally {
  await vite.close();
}
