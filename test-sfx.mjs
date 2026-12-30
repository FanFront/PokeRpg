import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { setImmediate } from "node:timers/promises";
import ts from "typescript";
import { createServer } from "vite";

function transpileDataUrl(path) {
  const js = ts.transpile(readFileSync(path, "utf8"), {
    target: ts.ScriptTarget.ESNext,
    module: ts.ModuleKind.ESNext,
  });
  return "data:text/javascript;base64," + Buffer.from(js).toString("base64");
}

function makeParam(initial = 0) {
  const history = [];
  return {
    value: initial,
    history,
    setValueAtTime(v, t) {
      this.value = v;
      history.push(["set", v, t]);
    },
    linearRampToValueAtTime(v, t) {
      this.value = v;
      history.push(["lin", v, t]);
    },
    exponentialRampToValueAtTime(v, t) {
      this.value = v;
      history.push(["exp", v, t]);
    },
    setTargetAtTime(v, t, tc) {
      this.value = v;
      history.push(["target", v, t, tc]);
    },
  };
}

const origAudioContext = globalThis.AudioContext;
const origWebkitAudioContext = globalThis.webkitAudioContext;
const origAudio = globalThis.Audio;
const origFetch = globalThis.fetch;

try {
  const sfxMod = await import(transpileDataUrl("apps/web/src/sfx.ts"));
  const musicMod = await import(transpileDataUrl("apps/web/src/music.ts"));

  const {
    createSfx,
    MAX_CONCURRENT_VOICES,
    PICKUP_COMBO_WINDOW_MS,
    pickupFrequencyForCombo,
  } = sfxMod;
  const {
    createMusic,
    resolveMusicIntensity,
    setMusicIntensity,
    MUSIC_INTENSITY_PROFILES,
  } = musicMod;

  // 1. Missing AudioContext / throwing constructor must never throw
  delete globalThis.AudioContext;
  delete globalThis.webkitAudioContext;
  const headless = createSfx();
  headless.unlock();
  assert.equal(headless.playUi("click"), false);
  assert.equal(headless.processFx([0, 0, 0, 0, 1, 0, 0.45, 0]), 0);
  assert.equal(headless.getState().unlocked, false);

  globalThis.AudioContext = class {
    constructor() {
      throw new Error("AudioContext blocked");
    }
  };
  const blocked = createSfx();
  blocked.unlock();
  assert.equal(blocked.playUi("card"), false);
  assert.equal(blocked.getState().unlocked, false);

  // Build rich mock AudioContext tracking voices, nodes, compressor, filters, LFO
  let contexts = 0;
  let audioTime = 0;
  let nowMs = 1000;
  let lastCtx = null;
  let failDecode = false;
  let lastFallback = null;
  const oscStarts = [];

  class MockAudioContext {
    constructor() {
      contexts++;
      lastCtx = this;
      this.state = "suspended";
      this.sampleRate = 48000;
      this.destination = { kind: "dest" };
      this.gains = [];
      this.filters = [];
      this.compressors = [];
      this.oscillators = [];
      this.suspends = 0;
      this.resumes = 0;
    }
    get currentTime() {
      return audioTime;
    }
    createGain() {
      const g = { gain: makeParam(1), connected: [], connect(n) { this.connected.push(n); }, disconnect() {} };
      this.gains.push(g);
      return g;
    }
    createBiquadFilter() {
      const f = {
        type: "lowpass",
        frequency: makeParam(1000),
        Q: makeParam(1),
        gain: makeParam(0),
        connected: [],
        connect(n) { this.connected.push(n); },
        disconnect() {},
      };
      this.filters.push(f);
      return f;
    }
    createDynamicsCompressor() {
      const c = {
        threshold: makeParam(-24),
        knee: makeParam(30),
        ratio: makeParam(12),
        attack: makeParam(0.003),
        release: makeParam(0.25),
        connected: [],
        connect(n) { this.connected.push(n); },
        disconnect() {},
      };
      this.compressors.push(c);
      return c;
    }
    createBuffer(channels, length, sampleRate) {
      return {
        numberOfChannels: channels,
        length,
        sampleRate,
        getChannelData: () => new Float32Array(length),
      };
    }
    createBufferSource() {
      return {
        buffer: null,
        loop: false,
        loopStart: 0,
        loopEnd: 0,
        connect() {},
        start() {},
        stop() {},
        disconnect() {},
      };
    }
    createOscillator() {
      const osc = {
        type: "sine",
        frequency: makeParam(440),
        connected: [],
        connect(n) { this.connected.push(n); },
        start(t) { oscStarts.push([this.type, this.frequency.value, t]); },
        stop() {},
        disconnect() {},
      };
      this.oscillators.push(osc);
      return osc;
    }
    async decodeAudioData() {
      if (failDecode) throw new Error("decode failed");
      return this.createBuffer(2, 32000, 1000);
    }
    async resume() {
      this.resumes++;
      this.state = "running";
    }
    async suspend() {
      this.suspends++;
      this.state = "suspended";
    }
    async close() {}
  }

  globalThis.AudioContext = MockAudioContext;
  globalThis.Audio = class {
    constructor() {
      lastFallback = this;
    }
    volume = 1;
    currentTime = 0;
    paused = true;
    async play() { this.paused = false; }
    pause() { this.paused = true; }
  };
  globalThis.fetch = async () => new Response(new Uint8Array(16));

  // 2. Autoplay guard & lifecycle
  const engine = createSfx({ now: () => nowMs });
  assert.equal(contexts, 0, "AudioContext must not be created before unlock()");
  assert.equal(engine.processFx([0, 0, 0, 0, 1, 0, 0.45, 0]), 0);
  assert.equal(contexts, 0);

  engine.unlock();
  await setImmediate();
  assert.equal(contexts, 1);
  assert.equal(engine.getState().unlocked, true);
  assert.equal(engine.getState().hasCompressor, true);
  assert.equal(lastCtx.compressors.length, 1);
  const sfxCtx = lastCtx;

  // Mute / unmute / background suspend
  engine.setEnabled(false);
  assert.equal(sfxCtx.gains[1].gain.value, 0, "master gain must mute");
  assert.equal(engine.playUi("click"), false);
  engine.setEnabled(true);
  await setImmediate();
  assert.ok(sfxCtx.gains[1].gain.value > 0, "master gain must restore");

  engine.setSuspended(true);
  assert.equal(engine.playUi("click"), false);
  engine.setSuspended(false);
  await setImmediate();

  // 3. All FX kinds 0..14, all 8 elements 0..7, all UI kinds
  const advance = (ms) => {
    nowMs += ms;
    audioTime += ms / 1000;
  };
  for (const kind of ["click", "card", "relic", "enter", "interact", "back", "toggle"]) {
    advance(120);
    assert.equal(engine.playUi(kind), true, `UI SFX ${kind} should play`);
  }
  // Extraction SFX: open, charge (rising pitch), complete, cooldown throttle & mute/suspend guard
  advance(600);
  assert.equal(engine.playExtraction("open"), true, "extraction open should play");
  assert.equal(engine.playExtraction("open"), false, "extraction open should respect cooldown");
  advance(500);
  assert.equal(engine.playExtraction("charge", 0.25), true, "extraction charge 25% should play");
  assert.equal(engine.playExtraction("charge", 0.5), false, "extraction charge should respect cooldown");
  advance(300);
  assert.equal(engine.playExtraction("charge", 0.85), true, "extraction charge 85% should play");
  advance(600);
  assert.equal(engine.playExtraction("complete"), true, "extraction complete should play");
  engine.setEnabled(false);
  advance(600);
  assert.equal(engine.playExtraction("complete"), false, "muted extraction SFX must not play");
  engine.setEnabled(true);
  engine.setSuspended(true);
  advance(600);
  assert.equal(engine.playExtraction("open"), false, "suspended extraction SFX must not play");
  engine.setSuspended(false);
  await setImmediate();
  for (let elem = 0; elem < 8; elem++) {
    advance(300);
    assert.equal(engine.processFx([0, elem, 0, 0, 1, 0, 0.45, 0]), 1, `Hit elem ${elem}`);
    advance(300);
    assert.equal(engine.processFx([1, elem, 0, 0, 2, 2, 0.4, 0]), 1, `Lightning elem ${elem}`);
    advance(300);
    assert.equal(engine.processFx([3, elem, 0, 0, 0, 0, 2.0, 0]), 1, `Explosion elem ${elem}`);
  }
  // Normal hit + crit in the SAME frame must both trigger independently
  advance(300);
  assert.equal(
    engine.processFx([
      0, 0, 0, 0, 1, 0, 0.45, 0,
      0, 3, 1, 1, 1, 0, 0.45, 1,
    ]),
    2,
    "Crit must not be blocked by normal hit",
  );
  // Enemy DamageNumber must NOT trigger; playerHit DamageNumber MUST trigger
  advance(300);
  assert.equal(engine.processFx([9, 0, 0, 0, 0, 0, 0, 42]), 0);
  assert.equal(engine.processFx([9, 0, 0, 0, 0, 0, 4, 15]), 1);

  // Remaining kinds: 2, 4 (dash & nova), 5, 6, 7, 8 (deflect, berry, pickup), 10 (1..10), 11, 12, 13, 14
  const singleChecks = [
    ["SlashArc", [2, 0, 0, 0, 0, 0, 1.5, 0]],
    ["Dash", [4, 5, 0, 0, 0, 0, 0.9, 0]],
    ["Nova", [4, 1, 0, 0, 0, 0, 2.8, 0]],
    ["EggPickup", [5, 2, 0, 0, 0, 0, 1.5, 0]],
    ["SpiritSwap", [6, 4, 0, 0, 0, 0, 2.5, 0]],
    ["LevelUp", [7, 7, 0, 0, 0, 0, 2.2, 0]],
    ["Deflect", [8, 4, 0, 0, 0, 0, 0, 0]],
    ["Berry", [8, 2, 0, 0, 0, 0, 0.9, 0]],
    ["Pickup", [8, 1, 0, 0, 0, 0, 0.4, 0]],
    ["Reaction1", [10, 0, 0, 0, 0, 0, 0, 1]],
    ["Reaction2", [10, 3, 0, 0, 0, 0, 0, 2]],
    ["Reaction3", [10, 3, 0, 0, 0, 0, 0, 3]],
    ["Reaction4", [10, 2, 0, 0, 0, 0, 0, 4]],
    ["Reaction5", [10, 6, 0, 0, 0, 0, 0, 5]],
    ["Graze", [10, 3, 0, 0, 0, 0, 0, 6]],
    ["PerfectDash", [10, 5, 0, 0, 0, 0, 0, 7]],
    ["Ult", [10, 7, 0, 0, 0, 0, 0, 8]],
    ["Break+ShockwaveDedup", [10, 7, 0, 0, 0, 0, 0, 9, 13, 7, 0, 0, 0, 0, 4.5, 1]],
    ["Assist+ShockwaveDedup", [10, 5, 0, 0, 0, 0, 0, 10, 13, 5, 0, 0, 0, 0, 3.0, 1]],
    ["Beam", [11, 7, 0, 0, 5, 5, 0.7, 0]],
    ["CrescentSlash", [12, 5, 0, 0, 1, 0, 2.5, 0]],
    ["SoloShockwave", [13, 0, 0, 0, 0, 0, 4.0, 0]],
    ["NormalKill", [14, 1, 0, 0, 0, 0, 0.75, 0]],
    ["BossKill", [14, 5, 0, 0, 0, 0, 2.2, 1]],
  ];
  for (const [label, buf] of singleChecks) {
    advance(400);
    assert.equal(engine.processFx(buf), 1, `${label} must emit exactly 1 voice`);
  }

  // 4. Pickup combo pitch ramp & reset
  advance(PICKUP_COMBO_WINDOW_MS + 200);
  const freqs = [];
  for (let i = 0; i < 10; i++) {
    advance(50);
    assert.equal(engine.processFx([8, 1, 0, 0, 0, 0, 0.4, 0]), 1);
    freqs.push(engine.getState().lastPickupFreq);
  }
  for (let i = 1; i < freqs.length; i++) {
    assert.ok(freqs[i] > freqs[i - 1], `Combo pitch must ascend: ${freqs[i - 1]} -> ${freqs[i]}`);
  }
  assert.equal(freqs[0], pickupFrequencyForCombo(0));
  advance(700);
  assert.equal(engine.processFx([8, 1, 0, 0, 0, 0, 0.4, 0]), 1);
  assert.equal(engine.getState().pickupCombo, 0, "Combo must reset after 700ms gap");
  assert.equal(engine.getState().lastPickupFreq, pickupFrequencyForCombo(0));

  // 5. Swarm throttling (120 hits + 120 pickups + 120 kills per frame for 30 frames)
  advance(1000);
  const swarm = [];
  for (let i = 0; i < 120; i++) swarm.push(0, i % 8, i, 0, 1, 0, 0.45, 0);
  for (let i = 0; i < 120; i++) swarm.push(8, 1, i, 0, 0, 0, 0.4, 0);
  for (let i = 0; i < 120; i++) swarm.push(14, i % 8, i, 0, 0, 0, 0.75, 0);

  let maxObservedVoices = 0;
  let totalPlayed = 0;
  for (let frame = 0; frame < 30; frame++) {
    advance(16);
    const played = engine.processFx(swarm);
    totalPlayed += played;
    maxObservedVoices = Math.max(maxObservedVoices, engine.getState().activeVoices);
    assert.ok(
      engine.getState().activeVoices <= MAX_CONCURRENT_VOICES,
      `Voice cap exceeded: ${engine.getState().activeVoices}`,
    );
  }
  // 30 * 16ms = 480ms -> with cooldowns 50/35/55ms, total played is sharply bounded (well under 40)
  assert.ok(totalPlayed > 10 && totalPlayed < 45, `Unexpected throttled count: ${totalPlayed}`);
  assert.ok(maxObservedVoices <= MAX_CONCURRENT_VOICES);

  // Voice-cap stress: saturate all 14 slots with priority-0 voices, then fire Break + Boss Kill
  const tight = createSfx({ now: () => nowMs, maxVoices: 4 });
  tight.unlock();
  await setImmediate();
  advance(1000);
  const filled = tight.processFx([
    0, 0, 0, 0, 1, 0, 0.45, 0,
    2, 0, 0, 0, 0, 0, 1.5, 0,
    4, 1, 0, 0, 0, 0, 2.0, 0,
    8, 1, 0, 0, 0, 0, 0.4, 0,
  ]);
  assert.equal(filled, 4);
  assert.equal(tight.getState().activeVoices, 4);
  // Appending Break + Boss Kill at the tail of a huge 120-hit batch must still steal voices & play!
  const crowded = [];
  for (let i = 0; i < 120; i++) crowded.push(0, 0, i, 0, 1, 0, 0.45, 0);
  crowded.push(10, 7, 0, 0, 0, 0, 0, 9); // BREAK!
  crowded.push(14, 5, 0, 0, 0, 0, 2.2, 1); // Boss Kill
  advance(16);
  const stolen = tight.processFx(crowded);
  assert.equal(stolen, 2, "Break and Boss Kill must steal low-priority voices even under saturation");
  assert.ok(tight.getState().activeVoices <= 4);

  // 6. Dynamic BGM intensity resolver, filter modulation, controller forwarding, and fallback volume
  const baseState = {
    map: 2,
    status: "Fighting",
    elapsed: 10,
    phenomenon: 0,
    phenomenonT: 0,
    hasBoss: false,
    paused: false,
    onTitle: false,
    hasPanel: false,
  };
  assert.equal(resolveMusicIntensity({ ...baseState, map: 0 }), "village");
  assert.equal(resolveMusicIntensity({ ...baseState, onTitle: true }), "village");
  assert.equal(resolveMusicIntensity(baseState), "wild");
  assert.equal(resolveMusicIntensity({ ...baseState, elapsed: 35 }), "surge");
  assert.equal(resolveMusicIntensity({ ...baseState, elapsed: 72 }), "surge");
  assert.equal(resolveMusicIntensity({ ...baseState, phenomenon: 2, phenomenonT: 5 }), "surge");
  assert.equal(resolveMusicIntensity({ ...baseState, hasBoss: true }), "boss");
  assert.equal(resolveMusicIntensity({ ...baseState, status: "LevelUp" }), "paused");
  assert.equal(resolveMusicIntensity({ ...baseState, status: "RelicDraft" }), "paused");
  assert.equal(resolveMusicIntensity({ ...baseState, hasPanel: true }), "paused");

  const music = createMusic();
  music(true);
  await setImmediate();
  const mCtx = lastCtx;
  assert.equal(mCtx.gains[0].gain.value, 0.32, "Source output gain must stay 0.32");
  assert.equal(mCtx.filters.length, 2, "Expected lowpass + highshelf filters");
  const [lowpass, highShelf] = mCtx.filters;
  const mixGain = mCtx.gains[1];
  const lfoDepth = mCtx.gains[3];

  setMusicIntensity("paused");
  assert.equal(music.getIntensity(), "paused");
  assert.equal(mixGain.gain.value, MUSIC_INTENSITY_PROFILES.paused.gainMult);
  assert.equal(lowpass.frequency.value, MUSIC_INTENSITY_PROFILES.paused.lowpassHz);
  assert.equal(highShelf.gain.value, MUSIC_INTENSITY_PROFILES.paused.highShelfDb);
  assert.equal(lfoDepth.gain.value, 0);

  music.setIntensity("boss");
  assert.equal(mixGain.gain.value, MUSIC_INTENSITY_PROFILES.boss.gainMult);
  assert.equal(lowpass.frequency.value, MUSIC_INTENSITY_PROFILES.boss.lowpassHz);
  assert.equal(highShelf.gain.value, MUSIC_INTENSITY_PROFILES.boss.highShelfDb);
  assert.equal(lfoDepth.gain.value, MUSIC_INTENSITY_PROFILES.boss.pulseDepth);

  music.setIntensity("surge");
  assert.equal(mixGain.gain.value, MUSIC_INTENSITY_PROFILES.surge.gainMult);
  assert.ok(lfoDepth.gain.value > 0);
  music.setIntensity("wild");
  assert.equal(mixGain.gain.value, MUSIC_INTENSITY_PROFILES.wild.gainMult);
  assert.equal(lfoDepth.gain.value, 0);
  music(false);

  // Fallback <audio> volume scaling
  failDecode = true;
  const warn = console.warn;
  try {
    console.warn = () => {};
    const deg = createMusic();
    deg(true);
    await setImmediate();
    assert.ok(Math.abs(lastFallback.volume - 0.32) < 1e-8);
    deg.setIntensity("paused");
    assert.ok(Math.abs(lastFallback.volume - 0.32 * MUSIC_INTENSITY_PROFILES.paused.gainMult) < 1e-8);
    deg.setIntensity("village");
    assert.ok(Math.abs(lastFallback.volume - 0.32) < 1e-8);
    deg(false);
  } finally {
    console.warn = warn;
  }

  // 7. Camera shake tiers, stacking cap, shakeScale=0, and hitstop timing
  const vite = await createServer({
    configFile: false,
    server: { middlewareMode: true, hmr: false, watch: null },
    appType: "custom",
  });
  try {
    const {
      createCameraFeel,
      MAX_TRAUMA,
      BREAK_HITSTOP_S,
      BOSS_KILL_HITSTOP_S,
    } = await vite.ssrLoadModule("/apps/web/src/effects.ts");

    assert.ok(BREAK_HITSTOP_S >= 0.04 && BREAK_HITSTOP_S <= 0.065);
    assert.ok(BOSS_KILL_HITSTOP_S >= 0.04 && BOSS_KILL_HITSTOP_S <= 0.065);

    const light = createCameraFeel();
    light.addShake(0.2);
    const medium = createCameraFeel();
    medium.addShake(0.58);
    const heavy = createCameraFeel();
    heavy.addShake(0.88);
    const lf = light.step(0, 1, 100);
    const mf = medium.step(0, 1, 100);
    const hf = heavy.step(0, 1, 100);
    assert.ok(lf.trauma < mf.trauma && mf.trauma < hf.trauma);
    assert.ok(lf.fovBoost < mf.fovBoost && mf.fovBoost < hf.fovBoost);

    for (let i = 0; i < 20; i++) heavy.addShake(0.95);
    assert.ok(heavy.step(0, 1, 100).trauma <= MAX_TRAUMA + 1e-9);
    const mutedShake = heavy.step(0, 0, 100);
    assert.equal(mutedShake.ox, 0);
    assert.equal(mutedShake.oy, 0);
    assert.equal(mutedShake.fovBoost, 0);

    const hs = createCameraFeel();
    // Normal hit & explosion produce 0ms hitstop
    assert.equal(hs.checkHitstop([0, 0, 0, 0, 1, 0, 0.45, 0, 3, 0, 0, 0, 0, 0, 2, 0]), 0);
    // Break produces 50ms hitstop and freezes visualDt
    assert.equal(hs.checkHitstop([10, 7, 0, 0, 0, 0, 0, 9]), BREAK_HITSTOP_S);
    const f1 = hs.step(0.016, 1, 16);
    assert.equal(f1.frozen, true);
    assert.equal(f1.visualDt, 0);
    // After 50ms+ passes, visualDt resumes
    const f2 = hs.step(0.05, 1, 66);
    assert.ok(f2.visualDt > 0);
    // Boss kill overrides with 62ms hitstop
    assert.equal(hs.checkHitstop([14, 5, 0, 0, 0, 0, 2.2, 1]), BOSS_KILL_HITSTOP_S);
    const f3 = hs.step(0.02, 1, 86);
    assert.equal(f3.frozen, true);
    assert.equal(f3.visualDt, 0);
  } finally {
    await vite.close();
  }

  console.log("SFX engine, swarm throttling, pickup combo ramp, dynamic BGM mixing and camera feel tests passed");
} finally {
  if (origAudioContext === undefined) delete globalThis.AudioContext;
  else globalThis.AudioContext = origAudioContext;
  if (origWebkitAudioContext === undefined) delete globalThis.webkitAudioContext;
  else globalThis.webkitAudioContext = origWebkitAudioContext;
  if (origAudio === undefined) delete globalThis.Audio;
  else globalThis.Audio = origAudio;
  if (origFetch === undefined) delete globalThis.fetch;
  else globalThis.fetch = origFetch;
}
