import { readFileSync } from "node:fs";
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
  const { vfxSettings } = await vite.ssrLoadModule("/apps/web/src/vfxSettings.ts");
  const { t } = await vite.ssrLoadModule("/apps/web/src/i18n.ts");

  // 100% Simplified Chinese localization coverage across all new & existing content
  for (const text of [
    ...db.types,
    ...db.quests,
    ...db.foes.flatMap((f) => [f.name, f.note]),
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
    ...db.relics.filter((r) => r.curse).map((r) => r.curse),
    ...db.relic_sets.flatMap((s) => [s.name, s.bonus2, s.bonus4]),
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
    "common",
    "rare",
    "legendary",
    "cursed",
    "Current Build",
    "Pause",
    "Skip",
    "Set Bonus",
    "Curse",
    "Skip (+15% HP · +10 Shards)",
    "Skipped Relic · +15% HP · +10 Shards",
    "Victory",
    "Endless",
    "Unlocked Threat Tier",
    "Twilight Rift cleared!",
    "Starfall Abyss cleared!",
    "On",
    "AutoCast",
    "Auto Burst & Assist",
    "Auto Burst & Assist ON",
    "Auto Burst & Assist OFF",
  ]) {
    assert.notEqual(t(text), text, `Missing Chinese translation for: ${text}`);
  }
  assert.equal(db.species.length, 20);
  assert.equal(db.foes.length, 6);
  const sprites = new Set();
  const { buddySprites, spriteForm } = await vite.ssrLoadModule("/apps/web/src/buddyArt.ts");
  for (let id = 0; id < db.species.length + db.foes.length; id++) {
    const forms = id >= 20 ? [0] : id >= 18 ? [0,1,2,3,4,5,6,7,8] : [0,1,2];
    if (id === 18 || id === 19) {
      assert.deepEqual(buddySprites[id], forms);
      for (const form of forms) assert.equal(spriteForm(id, form), form);
    }
    for (const stage of forms) {
      const png = readFileSync(`apps/web/public/sprites/s${id}_e${stage}.png`);
      assert.equal(png.readUInt32BE(16), 48);
      assert.equal(png.readUInt32BE(20), 48);
      assert.equal(png[25], 6, "Expected an RGBA sprite");
      sprites.add(png.toString("base64"));
    }
  }
  assert.equal(sprites.size, 78);
  assert.equal(db.active_skills.length, 18);
  assert.equal(db.passive_skills.length, 12);
  assert.equal(db.meta_upgrades.length, 10);
  assert.equal(db.relics.length, 34);
  assert.equal(db.relic_sets.length, 6);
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
    0, 9, 4, 5, 6, 0, 0, 0.32, 0.2, // Crystal Aegis orbiting shield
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
    10, 2, 3, 5, 5.5, 0.5, 5.5, // Mushroom familiar
    11, 6, 7, 4, 1.2, 0.1, 1.2, // Ice wall
    12, 1, 5, 7, 1.8, 0.75, 1.8, // Tidal Geyser
    13, 2, 8, 5, 1.2, 0.4, 1.2,  // Bramble Bloom
    14, 6, 4, 8, 1.5, 0.5, 1.5,  // Glacial Prism
    15, 0, 9, 8, 1.6, 0.6, 1.6,  // Magma Mine
    16, 7, 6, 6, 2.5, 0.5, 2.5,  // Astral Ward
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
  // Render independently of popup callbacks and keep hostile projectiles above sparks.
  const defaults = { ...vfxSettings };
  try {
    vfxSettings.particles = 1;
    vfxSettings.adaptive = false;
    const arena = new T.Scene();
    const vfx = effects(arena);
    vfx.setQuality(0);
    const sparks = arena.getObjectByName("combat-particles");
    const topSparks = arena.getObjectByName("combat-particles-top");
    assert(sparks && sparks.material.depthTest === true && sparks.renderOrder < 9, "combat-particles must use depthTest and sit below entities");
    assert(topSparks && topSparks.material.depthTest === false && topSparks.renderOrder > 11, "combat-particles-top must sit cleanly above entities");
    const normal = [0, 0, 1, 1, 1, 0, 0.45, 0];
    const crit = [...normal.slice(0, 7), 1];
    const breakFx = [10, 7, 1, 1, 0, 0, 0, 9];
    const render = (events = [], dt = 1 / 60) => vfx.sync([], [], events, dt);
    const drain = () => {
      for (let i = 0; i < 75; i++) render();
      assert.equal(sparks.count, 0);
      assert.equal(topSparks.count, 0);
    };
    for (let elem = 0; elem < 8; elem++) {
      render([0, elem, ...normal.slice(2)]);
      assert.equal(sparks.count, 6);
      assert.equal(topSparks.count, 0);
      drain();
    }
    render(crit);
    assert(sparks.count > 6);
    assert(topSparks.count > 0, "crit cross must emit into combat-particles-top");
    const initial = sparks.instanceMatrix.array.slice(0, 16);
    vfx.sync(bullets.slice(-9), [], [], 1 / 60);
    assert.deepEqual(sparks.instanceMatrix.array.slice(0, 16), initial);
    assert(
      arena.children.some(
        (m) => m.isInstancedMesh && m.count === 2 && m.renderOrder > sparks.renderOrder,
      ),
    );
    for (let i = 0; i < 6; i++) render(crit);
    assert.notDeepEqual(sparks.instanceMatrix.array.slice(0, 16), initial);
    drain();
    // A break wins over simultaneous crits, regardless of event order.
    for (const events of [[...crit, ...crit, ...breakFx], [...breakFx, ...crit, ...crit]]) {
      render(events);
      const first = sparks.instanceMatrix.array.slice(0, 16);
      render([], 0.05);
      assert.deepEqual(sparks.instanceMatrix.array.slice(0, 16), first);
      render([], 0.015);
      assert.notDeepEqual(sparks.instanceMatrix.array.slice(0, 16), first);
      drain();
    }
    render(Array(250).fill(normal).flat());
    const busy = sparks.count;
    render(breakFx);
    assert(sparks.count > busy && sparks.count <= 780);
    assert(topSparks.count > 0, "guard break shards and cross must emit into combat-particles-top");
    drain();
    render([10, 1, 1, 1, 0, 0, 0, 8]);
    assert.equal(sparks.count, 28);
    for (let i = 0; i < 15; i++) render();
    assert(sparks.count > 28);
    drain();
    render([14, 5, 1, 1, 0, 0, 2.2, 1]);
    assert(sparks.count > 40);
    drain();

    assert.equal(damagePopups, 1);
    assert.equal(reactionPopups, 10);
    assert(shakeCount >= 3, `Expected shake callbacks from beam/burst/shockwave, got ${shakeCount}`);

    // Verify settings genuinely drive effects.ts behavior.
    // 1. adaptive = false MUST NOT throttle particle budget under slow frames (dt = 0.08).
    vfxSettings.adaptive = false;
    vfxSettings.particles = 1;
    const fixedScene = new T.Scene();
    const fixedVfx = effects(fixedScene);
    fixedVfx.setQuality(0);
    for (let i = 0; i < 40; i++) fixedVfx.sync([], [], [], 0.08);
    fixedVfx.sync([], [], Array(250).fill(normal).flat(), 0.08);
    const fixedSparks = fixedScene.getObjectByName("combat-particles");
    assert.equal(fixedSparks.count, Math.floor(780 * 0.75), "adaptive=false must keep full particle budget");

    // 2. adaptive = true MUST throttle particle budget under slow frames without mutating vfxSettings.
    vfxSettings.adaptive = true;
    const autoScene = new T.Scene();
    const autoVfx = effects(autoScene);
    autoVfx.setQuality(0);
    for (let i = 0; i < 40; i++) autoVfx.sync([], [], [], 0.08);
    autoVfx.sync([], [], Array(250).fill(normal).flat(), 0.08);
    const autoSparks = autoScene.getObjectByName("combat-particles");
    assert(autoSparks.count < fixedSparks.count * 0.65, `adaptive=true should throttle budget (${autoSparks.count} vs ${fixedSparks.count})`);
    assert.equal(vfxSettings.particles, 1, "adaptive throttling must never mutate saved preferences");
    assert.equal(vfxSettings.adaptive, true);

    // 3. particles = 0 hides combat-particles, combat-particles-top, and env-residuals.
    vfxSettings.adaptive = false;
    vfxSettings.particles = 0;
    const zeroScene = new T.Scene();
    const zeroVfx = effects(zeroScene);
    zeroVfx.sync([], [], [...crit, ...breakFx, 2, 0, 5, 5, 0, 0, 2, 0, 3, 1, 6, 6, 0, 0, 2, 0], 1 / 60);
    assert.equal(zeroScene.getObjectByName("combat-particles").visible, false);
    assert.equal(zeroScene.getObjectByName("combat-particles-top").visible, false);
    assert.equal(zeroScene.getObjectByName("env-residuals").visible, false);

    // 4. Dynamic beam/slash/bolt renderOrder splits ally (<9) and enemy (===10).
    vfxSettings.particles = 1;
    vfxSettings.ally = 1;
    vfxSettings.enemy = 1;
    const orderScene = new T.Scene();
    const orderVfx = effects(orderScene);
    const visibleShaderOrders = (root) => {
      const orders = [];
      root.traverse((o) => {
        if (o.isMesh && !o.isInstancedMesh && o.visible && o.material?.uniforms?.uColor) orders.push(o.renderOrder);
      });
      return orders;
    };
    orderVfx.sync([], [], [
      11, 7, 1, 1, 5, 1, 0.7, 0, // ally beam
      12, 5, 1, 1, 1, 0, 2.0, 0, // ally slash
      1, 3, 1, 1, 3, 3, 0, 0,    // ally bolt
    ], 1 / 60);
    const allyOrders = visibleShaderOrders(orderScene);
    assert.equal(allyOrders.length, 3);
    assert(allyOrders.every((o) => o < 9), `ally beam/slash/bolt must render below entities, got ${allyOrders}`);

    const enemyOrderScene = new T.Scene();
    const enemyOrderVfx = effects(enemyOrderScene);
    enemyOrderVfx.sync([], [], [
      11, 7, 1, 1, 5, 1, 0.7, 1, // enemy beam
      12, 5, 2, 2, 1, 0, 2.0, 1, // enemy slash
      1, 3, 1, 1, 3, 3, 0, 1,    // enemy bolt
    ], 1 / 60);
    const enemyOrders = visibleShaderOrders(enemyOrderScene);
    assert.equal(enemyOrders.length, 3);
    assert(enemyOrders.every((o) => o === 10), `enemy beam/slash/bolt must render at order 10, got ${enemyOrders}`);

    // 5. ally = 0 hides ally beams, slashes, and lightning bolts while keeping enemy slashes visible.
    vfxSettings.ally = 0;
    vfxSettings.enemy = 1;
    const visScene = new T.Scene();
    const visVfx = effects(visScene);
    visVfx.sync([], [], [
      11, 7, 1, 1, 5, 1, 0.7, 0, // ally beam
      12, 5, 1, 1, 1, 0, 2.0, 0, // ally slash
      1, 3, 1, 1, 3, 3, 0, 0,    // ally bolt
    ], 1 / 60);
    const countVisibleShaders = (root) => visibleShaderOrders(root).length;
    assert.equal(countVisibleShaders(visScene), 0, "ally=0 must hide ally beam, slash, and bolt");
    visVfx.sync([], [], [12, 5, 2, 2, 1, 0, 2.0, 1], 1 / 60); // enemy slash
    assert.equal(countVisibleShaders(visScene), 1, "enemy slash must stay visible when ally=0");

    // 6. ultimate = false suppresses Resonance Burst extra shake, hitstop, and converging streaks.
    vfxSettings.ally = 1;
    vfxSettings.ultimate = false;
    const ultScene = new T.Scene();
    const ultVfx = effects(ultScene);
    let ultShakes = 0;
    ultVfx.sync([], [], [10, 1, 1, 1, 0, 0, 0, 8], 1 / 60, undefined, () => ultShakes++);
    assert.equal(ultShakes, 0, "ultimate=false must skip Resonance Burst shake");
    assert.equal(ultScene.getObjectByName("combat-particles").count, 12);
    // Ensure env-residuals are populated on explosions when particles > 0 and capped at 24.
    for (let k = 0; k < 30; k++) {
      ultVfx.sync([], [], [2, k % 8, k, 5, 0, 0, 1.5, 0], 0.01);
    }
    const resMesh = ultScene.getObjectByName("env-residuals");
    assert.equal(resMesh.visible, true);
    assert(resMesh.count > 0 && resMesh.count <= 24, `residuals count must be capped at 24, got ${resMesh.count}`);
  } finally {
    Object.assign(vfxSettings, defaults);
  }

  console.log("Chinese data coverage (18 skills, 12 passives, 10 meta, 34 relics, 6 relic sets, 6 synergies, 20 spirits, 54 evolution forms + 18 buddy sprites, 6 enemy types, reactions) and effects/settings tests passed");
} finally {
  await vite.close();
}
