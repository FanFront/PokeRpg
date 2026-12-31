// Procedural Web Audio API SFX engine for Lumen Vale HD-2D combat & UI.
// Zero external audio files; strictly guarded against autoplay restrictions
// and high-density horde clipping (per-kind cooldown, voice cap, compressor).

export type UiSfxKind =
  | "click"
  | "card"
  | "relic"
  | "enter"
  | "interact"
  | "back"
  | "toggle";

export type SfxCategory =
  | "hit"
  | "crit"
  | "pickup"
  | "berry"
  | "deflect"
  | "kill"
  | "boss_kill"
  | "lightning"
  | "slash"
  | "explosion"
  | "nova"
  | "dash"
  | "beam"
  | "reaction"
  | "graze"
  | "perfect_dash"
  | "ult"
  | "break"
  | "assist"
  | "shockwave"
  | "egg"
  | "swap"
  | "levelup"
  | "hurt"
  | "extract_open"
  | "extract_charge"
  | "extract_complete"
  | "ui";

export const MAX_CONCURRENT_VOICES = 14;
export const PICKUP_COMBO_WINDOW_MS = 650;
export const PICKUP_COMBO_MAX = 16;

export const SFX_COOLDOWNS_MS: Record<SfxCategory, number> = {
  hit: 50,
  crit: 55,
  pickup: 35,
  berry: 80,
  deflect: 55,
  kill: 55,
  boss_kill: 250,
  lightning: 65,
  slash: 65,
  explosion: 80,
  nova: 75,
  dash: 90,
  beam: 85,
  reaction: 65,
  graze: 55,
  perfect_dash: 110,
  ult: 220,
  break: 140,
  assist: 140,
  shockwave: 160,
  egg: 90,
  swap: 110,
  levelup: 180,
  hurt: 120,
  extract_open: 400,
  extract_charge: 240,
  extract_complete: 500,
  ui: 35,
};

// Ascending major pentatonic intervals starting at C5 (523.25 Hz).
const PENTATONIC_STEPS = [
  0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31, 33, 36, 38,
] as const;

export function pickupFrequencyForCombo(combo: number): number {
  const idx = Math.max(0, Math.min(PICKUP_COMBO_MAX, Math.floor(combo)));
  const hz = 523.25 * Math.pow(2, PENTATONIC_STEPS[idx] / 12);
  return Math.min(2399, Math.max(260, hz));
}

export interface ElementTone {
  rootHz: number;
  brightHz: number;
  filterHz: number;
  wave: OscillatorType;
}

// Element IDs match content/data/vale.json:
// 0=Flame, 1=Tide, 2=Leaf, 3=Volt, 4=Stone, 5=Wind, 6=Frost, 7=Light
export const ELEMENT_TONE: readonly ElementTone[] = [
  { rootHz: 293.66, brightHz: 587.33, filterHz: 2200, wave: "sawtooth" }, // Flame
  { rootHz: 349.23, brightHz: 698.46, filterHz: 1800, wave: "sine" },     // Tide
  { rootHz: 392.00, brightHz: 783.99, filterHz: 2000, wave: "triangle" }, // Leaf
  { rootHz: 440.00, brightHz: 1320.0, filterHz: 4200, wave: "square" },   // Volt
  { rootHz: 196.00, brightHz: 392.00, filterHz: 950, wave: "triangle" },  // Stone
  { rootHz: 523.25, brightHz: 1046.5, filterHz: 3000, wave: "sine" },     // Wind
  { rootHz: 659.25, brightHz: 1975.5, filterHz: 5200, wave: "triangle" }, // Frost
  { rootHz: 587.33, brightHz: 1760.0, filterHz: 4600, wave: "sine" },     // Light
];

function toneFor(elem: number): ElementTone {
  const idx = Math.max(0, Math.min(ELEMENT_TONE.length - 1, Math.floor(elem) || 0));
  return ELEMENT_TONE[idx];
}

function safeFreq(hz: number): number {
  if (!Number.isFinite(hz)) return 440;
  return Math.max(20, Math.min(20000, hz));
}

function safeGain(v: number): number {
  if (!Number.isFinite(v)) return 0.0001;
  return Math.max(0.0001, Math.min(2.0, v));
}

function setParam(param: AudioParam | undefined, v: number, t: number) {
  if (!param) return;
  try {
    if (typeof param.setValueAtTime === "function") param.setValueAtTime(v, t);
    else param.value = v;
  } catch {}
}

function expRamp(param: AudioParam | undefined, v: number, t: number) {
  if (!param) return;
  try {
    if (typeof param.exponentialRampToValueAtTime === "function") {
      param.exponentialRampToValueAtTime(Math.max(0.0001, v), t);
    } else {
      param.value = v;
    }
  } catch {}
}

function linRamp(param: AudioParam | undefined, v: number, t: number) {
  if (!param) return;
  try {
    if (typeof param.linearRampToValueAtTime === "function") {
      param.linearRampToValueAtTime(v, t);
    } else {
      param.value = v;
    }
  } catch {}
}

type AudioContextCtor = new () => AudioContext;

function getAudioContextCtor(): AudioContextCtor | null {
  const g = globalThis as {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  return g.AudioContext ?? g.webkitAudioContext ?? null;
}

interface VoiceEntry {
  endTime: number;
  priority: 0 | 1 | 2;
  stop: () => void;
}

interface FxCandidate {
  category: SfxCategory;
  priority: 0 | 1 | 2;
  elem: number;
  radius: number;
  value: number;
}

export interface SfxState {
  enabled: boolean;
  unlocked: boolean;
  suspended: boolean;
  activeVoices: number;
  maxVoices: number;
  pickupCombo: number;
  lastPickupFreq: number;
  hasCompressor: boolean;
}

export interface SfxEngine {
  unlock(): void;
  setEnabled(on: boolean): void;
  setSuspended(hidden: boolean): void;
  processFx(fx: Float32Array | number[]): number;
  playUi(kind: UiSfxKind): boolean;
  playExtraction(phase: "open" | "charge" | "complete", progress?: number): boolean;
  getState(): SfxState;
}

const MASTER_GAIN = 0.65;
const MAX_SFX_PER_FRAME = 6;

const ALL_CATEGORIES = Object.keys(SFX_COOLDOWNS_MS) as SfxCategory[];

export function createSfx(options?: {
  now?: () => number;
  maxVoices?: number;
}): SfxEngine {
  const nowFn =
    options?.now ??
    (() => (typeof performance !== "undefined" ? performance.now() : Date.now()));
  const maxVoices = Math.max(1, Math.floor(options?.maxVoices ?? MAX_CONCURRENT_VOICES));

  let enabled = true;
  let interacted = false;
  let suspended = false;
  let ctx: AudioContext | undefined;
  let bus: GainNode | undefined;
  let master: GainNode | undefined;
  let hasCompressor = false;
  let noiseBuffer: AudioBuffer | null = null;
  let failed = false;

  let pickupCombo = 0;
  let lastPickupMs = -Infinity;
  let lastPickupFreq = pickupFrequencyForCombo(0);

  const activeVoices: VoiceEntry[] = [];
  const lastPlayed: Record<SfxCategory, number> = {} as Record<SfxCategory, number>;
  for (const cat of ALL_CATEGORIES) lastPlayed[cat] = -Infinity;

  function ensureContext(): boolean {
    if (failed || !interacted) return false;
    if (ctx) return true;
    const Ctor = getAudioContextCtor();
    if (!Ctor) return false;
    try {
      ctx = new Ctor();
      bus = ctx.createGain();
      bus.gain.value = 1;
      master = ctx.createGain();
      master.gain.value = enabled ? MASTER_GAIN : 0;

      if (typeof ctx.createDynamicsCompressor === "function") {
        const comp = ctx.createDynamicsCompressor();
        if (comp.threshold) comp.threshold.value = -14;
        if (comp.knee) comp.knee.value = 18;
        if (comp.ratio) comp.ratio.value = 10;
        if (comp.attack) comp.attack.value = 0.003;
        if (comp.release) comp.release.value = 0.14;
        bus.connect(comp);
        comp.connect(master);
        hasCompressor = true;
      } else {
        bus.connect(master);
        hasCompressor = false;
      }
      master.connect(ctx.destination);

      if (typeof ctx.createBuffer === "function") {
        const sr = Math.max(8000, Math.floor(ctx.sampleRate || 44100));
        const buf = ctx.createBuffer(1, sr, sr);
        const data = buf.getChannelData(0);
        for (let i = 0; i < data.length; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        noiseBuffer = buf;
      }
      return true;
    } catch {
      failed = true;
      ctx = undefined;
      bus = undefined;
      master = undefined;
      noiseBuffer = null;
      hasCompressor = false;
      return false;
    }
  }

  function pruneVoices() {
    if (!ctx) {
      activeVoices.length = 0;
      return;
    }
    const t = ctx.currentTime;
    let w = 0;
    for (let i = 0; i < activeVoices.length; i++) {
      const v = activeVoices[i];
      if (v.endTime > t) {
        activeVoices[w++] = v;
      }
    }
    activeVoices.length = w;
  }

  function unlock() {
    interacted = true;
    if (!enabled || suspended) return;
    if (!ensureContext() || !ctx) return;
    if (ctx.state !== "running" && typeof ctx.resume === "function") {
      try {
        ctx.resume().catch(() => {});
      } catch {}
    }
  }

  function setEnabled(on: boolean) {
    enabled = on;
    if (!ctx || !master) {
      if (on && interacted && !suspended) unlock();
      return;
    }
    try {
      setParam(master.gain, on ? MASTER_GAIN : 0, ctx.currentTime);
    } catch {}
    if (!on) {
      for (const v of activeVoices.slice()) v.stop();
      activeVoices.length = 0;
      if (typeof ctx.suspend === "function") {
        try {
          ctx.suspend().catch(() => {});
        } catch {}
      }
    } else if (interacted && !suspended) {
      if (ctx.state !== "running" && typeof ctx.resume === "function") {
        try {
          ctx.resume().catch(() => {});
        } catch {}
      }
    }
  }

  function setSuspended(hidden: boolean) {
    suspended = hidden;
    if (!ctx) {
      if (!hidden && enabled && interacted) unlock();
      return;
    }
    if (hidden) {
      if (typeof ctx.suspend === "function") {
        try {
          ctx.suspend().catch(() => {});
        } catch {}
      }
    } else if (enabled && interacted && ctx.state !== "running") {
      if (typeof ctx.resume === "function") {
        try {
          ctx.resume().catch(() => {});
        } catch {}
      }
    }
  }

  interface VoiceHandle {
    ctx: AudioContext;
    bus: GainNode;
    t0: number;
    osc(
      wave: OscillatorType,
      freqStart: number,
      freqEnd: number,
      delay: number,
      dur: number,
      gainPeak: number,
      attack?: number,
    ): void;
    noise(
      filterType: BiquadFilterType,
      freqStart: number,
      freqEnd: number,
      q: number,
      delay: number,
      dur: number,
      gainPeak: number,
      attack?: number,
    ): void;
  }

  function withVoice(
    cat: SfxCategory,
    priority: 0 | 1 | 2,
    durSec: number,
    build: (v: VoiceHandle) => void,
  ): boolean {
    if (!enabled || suspended || !interacted || !ctx || !bus || ctx.state !== "running") {
      return false;
    }
    const nowMs = nowFn();
    if (nowMs - lastPlayed[cat] < SFX_COOLDOWNS_MS[cat]) {
      return false;
    }
    pruneVoices();
    if (activeVoices.length >= maxVoices) {
      if (priority === 0) return false;
      let victimIdx = -1;
      for (let i = 0; i < activeVoices.length; i++) {
        if (activeVoices[i].priority < priority) {
          victimIdx = i;
          break;
        }
      }
      if (victimIdx < 0) return false;
      const victim = activeVoices[victimIdx];
      activeVoices.splice(victimIdx, 1);
      victim.stop();
    }

    lastPlayed[cat] = nowMs;
    const localCtx = ctx;
    const localBus = bus;
    const t0 = localCtx.currentTime;
    const stoppable: Array<{ stop?: (when?: number) => void; disconnect?: () => void }> = [];
    const nodes: AudioNode[] = [];
    let stopped = false;

    const entry: VoiceEntry = {
      endTime: t0 + Math.max(0.02, durSec),
      priority,
      stop: () => {
        if (stopped) return;
        stopped = true;
        for (const s of stoppable) {
          try {
            s.stop?.();
          } catch {}
        }
        for (const n of nodes) {
          try {
            n.disconnect?.();
          } catch {}
        }
        const idx = activeVoices.indexOf(entry);
        if (idx >= 0) activeVoices.splice(idx, 1);
      },
    };
    activeVoices.push(entry);

    const trackSource = (
      src: { stop?: (when?: number) => void; disconnect?: () => void },
    ) => {
      stoppable.push(src);
      nodes.push(src as unknown as AudioNode);
    };

    const handle: VoiceHandle = {
      ctx: localCtx,
      bus: localBus,
      t0,
      osc(wave, freqStart, freqEnd, delay, dur, gainPeak, attack = 0.004) {
        if (typeof localCtx.createOscillator !== "function") return;
        try {
          const osc = localCtx.createOscillator();
          const gain = localCtx.createGain();
          const start = t0 + Math.max(0, delay);
          const length = Math.max(0.015, dur);
          const atk = Math.min(length * 0.4, Math.max(0.002, attack));
          const end = start + length;
          const f0 = safeFreq(freqStart);
          const f1 = safeFreq(freqEnd);
          const pk = safeGain(gainPeak);

          osc.type = wave;
          setParam(osc.frequency, f0, start);
          if (Math.abs(f1 - f0) > 0.5) expRamp(osc.frequency, f1, end);

          setParam(gain.gain, 0.0001, start);
          linRamp(gain.gain, pk, start + atk);
          expRamp(gain.gain, 0.0001, end);

          osc.connect(gain);
          gain.connect(localBus);
          osc.onended = () => {
            try {
              osc.disconnect();
              gain.disconnect();
            } catch {}
          };
          osc.start(start);
          osc.stop(end + 0.01);
          trackSource(osc);
          nodes.push(gain);
        } catch {}
      },
      noise(filterType, freqStart, freqEnd, q, delay, dur, gainPeak, attack = 0.003) {
        if (!noiseBuffer || typeof localCtx.createBufferSource !== "function") return;
        try {
          const src = localCtx.createBufferSource();
          src.buffer = noiseBuffer;
          const gain = localCtx.createGain();
          const start = t0 + Math.max(0, delay);
          const length = Math.max(0.015, dur);
          const atk = Math.min(length * 0.35, Math.max(0.002, attack));
          const end = start + length;
          const pk = safeGain(gainPeak);

          setParam(gain.gain, 0.0001, start);
          linRamp(gain.gain, pk, start + atk);
          expRamp(gain.gain, 0.0001, end);

          let filter: BiquadFilterNode | undefined;
          if (typeof localCtx.createBiquadFilter === "function") {
            filter = localCtx.createBiquadFilter();
            filter.type = filterType;
            if (filter.Q) filter.Q.value = Math.max(0.2, q);
            const f0 = safeFreq(freqStart);
            const f1 = safeFreq(freqEnd);
            setParam(filter.frequency, f0, start);
            if (Math.abs(f1 - f0) > 1) expRamp(filter.frequency, f1, end);
            src.connect(filter);
            filter.connect(gain);
            nodes.push(filter);
          } else {
            src.connect(gain);
          }
          gain.connect(localBus);
          src.onended = () => {
            try {
              src.disconnect();
              filter?.disconnect();
              gain.disconnect();
            } catch {}
          };
          src.start(start);
          src.stop(end + 0.01);
          trackSource(src);
          nodes.push(gain);
        } catch {}
      },
    };

    try {
      build(handle);
    } catch {
      entry.stop();
      return false;
    }
    return true;
  }

  function playCandidate(c: FxCandidate): boolean {
    const tone = toneFor(c.elem);
    const jitter = 0.94 + Math.random() * 0.12;

    switch (c.category) {
      case "hit": {
        const shieldChip = c.radius >= 1.9;
        return withVoice("hit", 0, 0.12, (v) => {
          if (shieldChip) {
            v.osc("triangle", 980 * jitter, 620 * jitter, 0, 0.09, 0.12);
            v.noise("bandpass", 3400, 1800, 3.0, 0, 0.07, 0.09);
          } else {
            v.osc("triangle", (190 + tone.rootHz * 0.25) * jitter, 85, 0, 0.075, 0.13);
            v.noise("bandpass", tone.filterHz * 0.9, 600, 1.8, 0, 0.055, 0.09);
          }
        });
      }
      case "crit": {
        const flags = Math.floor(c.value);
        const isCrit = (flags & 1) !== 0;
        return withVoice("crit", 1, 0.18, (v) => {
          if (isCrit) {
            v.osc("triangle", 320 * jitter, 110, 0, 0.11, 0.16);
            v.osc("sine", tone.brightHz * 1.35 * jitter, tone.brightHz * 2.1, 0.01, 0.13, 0.14);
            v.noise("highpass", 2600, 1400, 1.0, 0, 0.06, 0.1);
          } else {
            // Super-effective accent
            v.osc("triangle", 250 * jitter, 105, 0, 0.09, 0.14);
            v.osc("sine", tone.brightHz * jitter, tone.brightHz * 1.25, 0.008, 0.11, 0.11);
          }
        });
      }
      case "lightning": {
        const isFrost = Math.floor(c.elem) === 6;
        return withVoice("lightning", 1, 0.19, (v) => {
          if (isFrost) {
            v.osc("triangle", 2200 * jitter, 980, 0, 0.1, 0.13);
            v.osc("sine", 3100 * jitter, 1450, 0.02, 0.12, 0.1);
            v.noise("highpass", 4200, 2600, 1.6, 0, 0.09, 0.13);
          } else {
            v.osc("sawtooth", 1400 * jitter, 190, 0, 0.11, 0.11);
            v.noise("highpass", 3600, 1200, 1.2, 0, 0.12, 0.16);
          }
        });
      }
      case "slash": {
        return withVoice("slash", 0, 0.18, (v) => {
          v.noise("bandpass", tone.filterHz * 1.1, 480, 2.2, 0, 0.14, 0.15, 0.012);
          v.osc("triangle", tone.brightHz * 1.1, tone.rootHz * 0.85, 0, 0.1, 0.08);
        });
      }
      case "explosion": {
        const scale = Math.max(0.85, Math.min(1.4, 0.85 + Math.max(0, c.radius) * 0.14));
        return withVoice("explosion", 1, 0.34, (v) => {
          v.osc("sine", 145 / scale, 38, 0, 0.24, 0.26);
          v.noise("lowpass", Math.min(2800, 1400 * scale), 180, 0.9, 0, 0.28, 0.22);
          v.osc(tone.wave, tone.rootHz * 0.75, tone.rootHz * 0.35, 0, 0.16, 0.07);
        });
      }
      case "dash": {
        return withVoice("dash", 1, 0.16, (v) => {
          v.noise("bandpass", 650, 2800, 1.8, 0, 0.13, 0.14, 0.01);
          v.osc("sine", 320, 640, 0, 0.09, 0.06);
        });
      }
      case "nova": {
        return withVoice("nova", 0, 0.24, (v) => {
          v.osc("sine", tone.rootHz * 0.9, tone.brightHz * 0.95, 0, 0.2, 0.12, 0.015);
          v.noise("bandpass", tone.filterHz * 0.65, tone.filterHz * 1.4, 1.5, 0, 0.18, 0.09, 0.015);
        });
      }
      case "beam": {
        return withVoice("beam", 1, 0.28, (v) => {
          v.osc("sawtooth", tone.rootHz * 1.5, tone.brightHz * 1.4, 0, 0.22, 0.09, 0.015);
          v.osc("sine", tone.brightHz, tone.brightHz * 0.75, 0.02, 0.22, 0.1, 0.01);
          v.noise("bandpass", 2200, 4000, 2.4, 0, 0.18, 0.08, 0.012);
        });
      }
      case "pickup": {
        const nowMs = nowFn();
        return withVoice("pickup", 0, 0.14, (v) => {
          if (nowMs - lastPickupMs <= PICKUP_COMBO_WINDOW_MS) {
            pickupCombo = Math.min(PICKUP_COMBO_MAX, pickupCombo + 1);
          } else {
            pickupCombo = 0;
          }
          lastPickupMs = nowMs;
          const hz = pickupFrequencyForCombo(pickupCombo);
          lastPickupFreq = hz;
          v.osc("sine", hz, hz * 1.03, 0, 0.09, 0.14);
          v.osc("triangle", hz * 1.5, hz * 1.5, 0.012, 0.07, 0.06);
        });
      }
      case "berry": {
        return withVoice("berry", 1, 0.24, (v) => {
          v.osc("sine", 587.33, 587.33, 0, 0.11, 0.13);
          v.osc("sine", 880, 880, 0.065, 0.15, 0.14);
        });
      }
      case "deflect": {
        return withVoice("deflect", 0, 0.13, (v) => {
          v.osc("triangle", 1568 * jitter, 2093, 0, 0.09, 0.1);
          v.noise("highpass", 4200, 3200, 1.5, 0, 0.05, 0.07);
        });
      }
      case "egg": {
        return withVoice("egg", 2, 0.42, (v) => {
          const notes = [523.25, 659.25, 783.99, 1046.5];
          notes.forEach((hz, i) => {
            v.osc("triangle", hz, hz, i * 0.055, 0.2, 0.15 - i * 0.01, 0.006);
          });
          v.osc("sine", 1567.98, 1567.98, 0.165, 0.22, 0.09);
        });
      }
      case "swap": {
        return withVoice("swap", 1, 0.24, (v) => {
          v.osc("triangle", tone.rootHz * 1.25, tone.brightHz * 1.0, 0, 0.13, 0.14, 0.006);
          v.osc("sine", tone.brightHz * 1.5, tone.brightHz * 1.5, 0.045, 0.16, 0.1, 0.006);
        });
      }
      case "levelup": {
        return withVoice("levelup", 2, 0.56, (v) => {
          const notes = [523.25, 659.25, 783.99, 1046.5, 1174.66];
          notes.forEach((hz, i) => {
            v.osc("triangle", hz, hz, i * 0.06, 0.28, 0.16, 0.008);
            v.osc("sine", hz * 2, hz * 2, i * 0.06 + 0.01, 0.2, 0.05, 0.008);
          });
        });
      }
      case "hurt": {
        return withVoice("hurt", 1, 0.22, (v) => {
          v.osc("sawtooth", 185, 72, 0, 0.16, 0.16);
          v.noise("lowpass", 900, 220, 1.0, 0, 0.12, 0.14);
        });
      }
      case "reaction": {
        const rId = Math.round(c.value);
        return withVoice("reaction", 1, 0.3, (v) => {
          if (rId === 1) {
            // Vaporize: crisp steam hiss + buoyant pop
            v.noise("bandpass", 3200, 1400, 1.1, 0, 0.22, 0.17, 0.008);
            v.osc("sine", 340, 740, 0, 0.12, 0.14);
          } else if (rId === 2) {
            // Overload: concussive boom + spark crackle
            v.osc("sine", 160, 42, 0, 0.24, 0.24);
            v.noise("lowpass", 2200, 260, 0.9, 0, 0.24, 0.2);
            v.noise("highpass", 3800, 2200, 1.2, 0.02, 0.09, 0.12);
          } else if (rId === 3) {
            // Electro-Charge: dual snapping electric arcs
            v.osc("square", 1180, 280, 0, 0.09, 0.09);
            v.osc("square", 1640, 390, 0.055, 0.1, 0.08);
            v.noise("highpass", 3500, 1800, 1.4, 0, 0.13, 0.13);
          } else if (rId === 4) {
            // Bloom: warm lush harmonic swell
            v.osc("sine", 392, 523.25, 0, 0.2, 0.13, 0.02);
            v.osc("triangle", 587.33, 783.99, 0.03, 0.22, 0.11, 0.02);
            v.noise("bandpass", 1600, 2800, 1.8, 0, 0.14, 0.06, 0.015);
          } else {
            // Shatter: brittle high-frequency ice shatter
            v.noise("highpass", 4600, 2400, 1.6, 0, 0.18, 0.18);
            v.osc("triangle", 2400, 1120, 0, 0.11, 0.13);
            v.osc("sine", 3200, 1750, 0.025, 0.12, 0.11);
          }
        });
      }
      case "graze": {
        return withVoice("graze", 1, 0.14, (v) => {
          v.osc("sine", 920, 1760, 0, 0.09, 0.12);
          v.noise("highpass", 4800, 6200, 1.8, 0, 0.06, 0.07);
        });
      }
      case "perfect_dash": {
        return withVoice("perfect_dash", 2, 0.3, (v) => {
          v.noise("bandpass", 1100, 4200, 2.5, 0, 0.18, 0.13, 0.008);
          v.osc("sine", 783.99, 1567.98, 0, 0.2, 0.15, 0.005);
          v.osc("triangle", 1174.66, 2349.32, 0.03, 0.22, 0.1, 0.005);
        });
      }
      case "ult": {
        return withVoice("ult", 2, 0.62, (v) => {
          v.osc("sine", 110, 38, 0.06, 0.44, 0.28, 0.01);
          v.noise("bandpass", 420, 3200, 1.2, 0, 0.26, 0.15, 0.02);
          v.osc("triangle", tone.rootHz, tone.rootHz * 1.01, 0.05, 0.45, 0.15, 0.02);
          v.osc("sine", tone.rootHz * 1.5, tone.brightHz * 1.5, 0.08, 0.48, 0.14, 0.02);
          v.osc("sine", tone.brightHz * 2, tone.brightHz * 2, 0.12, 0.42, 0.1, 0.02);
        });
      }
      case "break": {
        // Distinct crystalline shield shatter + heavy low-end impact + golden bell
        return withVoice("break", 2, 0.56, (v) => {
          v.osc("sine", 170, 36, 0, 0.38, 0.32, 0.003);
          v.noise("highpass", 3600, 1600, 1.4, 0, 0.26, 0.24, 0.002);
          v.osc("triangle", 2093, 988, 0, 0.14, 0.16);
          v.osc("triangle", 2637, 1318, 0.03, 0.16, 0.14);
          v.osc("sine", 1046.5, 1046.5, 0.04, 0.44, 0.14, 0.006);
          v.osc("sine", 1567.98, 1567.98, 0.06, 0.42, 0.1, 0.006);
        });
      }
      case "assist": {
        return withVoice("assist", 2, 0.4, (v) => {
          v.osc("sine", 150, 48, 0, 0.24, 0.2);
          v.osc("triangle", tone.rootHz * 1.5, tone.brightHz, 0, 0.24, 0.16, 0.008);
          v.osc("sine", tone.brightHz * 1.5, tone.brightHz * 1.5, 0.05, 0.28, 0.13, 0.008);
        });
      }
      case "shockwave": {
        // Boss arrival / shrine completion shockwave
        return withVoice("shockwave", 2, 0.58, (v) => {
          v.osc("sine", 125, 32, 0, 0.46, 0.3, 0.006);
          v.noise("lowpass", 1800, 190, 0.85, 0, 0.42, 0.22, 0.008);
          v.osc("sawtooth", tone.rootHz * 0.5, tone.rootHz * 0.5, 0.03, 0.42, 0.08, 0.025);
          v.osc("triangle", tone.rootHz * 0.75, tone.rootHz * 0.75, 0.05, 0.42, 0.1, 0.02);
        });
      }
      case "kill": {
        return withVoice("kill", 0, 0.14, (v) => {
          v.osc("square", 310 * jitter, 120 * jitter, 0, 0.08, 0.075);
          v.noise("bandpass", 1900, 750, 1.4, 0, 0.08, 0.08);
        });
      }
      case "boss_kill": {
        return withVoice("boss_kill", 2, 0.78, (v) => {
          v.osc("sine", 155, 28, 0, 0.58, 0.34, 0.004);
          v.noise("lowpass", 2800, 150, 0.8, 0, 0.54, 0.24, 0.005);
          v.noise("highpass", 3400, 1400, 1.1, 0.04, 0.22, 0.15);
          const chord = [523.25, 659.25, 783.99, 1046.5];
          chord.forEach((hz, i) => {
            v.osc("triangle", hz, hz, 0.1 + i * 0.05, 0.48, 0.14, 0.01);
          });
        });
      }
      default:
        return false;
    }
  }

  function processFx(fx: Float32Array | number[]): number {
    if (!enabled || suspended || !interacted || !ctx || ctx.state !== "running") {
      return 0;
    }
    if (fx.length < 8) return 0;

    let hasBreak = false;
    let hasAssist = false;
    for (let i = 0; i + 7 < fx.length; i += 8) {
      if (Math.floor(fx[i]) === 10) {
        const rId = Math.round(fx[i + 7]);
        if (rId === 9) hasBreak = true;
        else if (rId === 10) hasAssist = true;
      }
    }

    const candidates = new Map<SfxCategory, FxCandidate>();
    const put = (cand: FxCandidate) => {
      const prev = candidates.get(cand.category);
      if (
        !prev ||
        cand.priority > prev.priority ||
        (cand.priority === prev.priority && cand.radius > prev.radius) ||
        (cand.category === "crit" && (Math.floor(cand.value) & 1) !== 0)
      ) {
        candidates.set(cand.category, cand);
      }
    };

    for (let i = 0; i + 7 < fx.length; i += 8) {
      const kind = Math.floor(fx[i]);
      const elem = fx[i + 1];
      const radius = fx[i + 6];
      const value = fx[i + 7];

      switch (kind) {
        case 0: {
          const flags = Math.floor(value);
          if ((flags & 3) !== 0) {
            put({ category: "crit", priority: 1, elem, radius, value });
          } else {
            put({ category: "hit", priority: 0, elem, radius, value });
          }
          break;
        }
        case 1:
          put({ category: "lightning", priority: 1, elem, radius, value });
          break;
        case 2:
          put({ category: "slash", priority: 0, elem, radius, value });
          break;
        case 3:
          put({ category: "explosion", priority: 1, elem, radius, value });
          break;
        case 4:
          if (Math.floor(elem) === 5 && radius <= 1.2) {
            put({ category: "dash", priority: 1, elem, radius, value });
          } else {
            put({ category: "nova", priority: 0, elem, radius, value });
          }
          break;
        case 5:
          put({ category: "egg", priority: 2, elem, radius, value });
          break;
        case 6:
          put({ category: "swap", priority: 1, elem, radius, value });
          break;
        case 7:
          put({ category: "levelup", priority: 2, elem, radius, value });
          break;
        case 8:
          if (radius <= 0.01) {
            put({ category: "deflect", priority: 0, elem, radius, value });
          } else if (Math.floor(elem) === 2 && radius >= 0.8) {
            put({ category: "berry", priority: 1, elem, radius, value });
          } else {
            put({ category: "pickup", priority: 0, elem, radius, value });
          }
          break;
        case 9:
          if ((Math.floor(radius) & 4) !== 0) {
            put({ category: "hurt", priority: 1, elem, radius, value });
          }
          break;
        case 10: {
          const rId = Math.round(value);
          if (rId >= 1 && rId <= 5) {
            put({ category: "reaction", priority: 1, elem, radius, value: rId });
          } else if (rId === 6) {
            put({ category: "graze", priority: 1, elem, radius, value: rId });
          } else if (rId === 7) {
            put({ category: "perfect_dash", priority: 2, elem, radius, value: rId });
          } else if (rId === 8) {
            put({ category: "ult", priority: 2, elem, radius, value: rId });
          } else if (rId === 9) {
            put({ category: "break", priority: 2, elem, radius, value: rId });
          } else if (rId === 10) {
            put({ category: "assist", priority: 2, elem, radius, value: rId });
          }
          break;
        }
        case 11:
          put({ category: "beam", priority: 1, elem, radius, value });
          break;
        case 12:
          put({ category: "slash", priority: 0, elem, radius, value });
          break;
        case 13:
          if (!hasBreak && !hasAssist) {
            put({ category: "shockwave", priority: 2, elem, radius, value });
          }
          break;
        case 14:
          if (value >= 0.5) {
            put({ category: "boss_kill", priority: 2, elem, radius, value });
          } else {
            put({ category: "kill", priority: 0, elem, radius, value });
          }
          break;
        case 15:
          put({ category: "levelup", priority: 2, elem, radius, value });
          break;
        case 16:
          put({ category: "shockwave", priority: 2, elem, radius, value });
          break;
        case 17:
          put({ category: "assist", priority: 1, elem, radius, value });
          break;
        case 18:
          put({ category: "reaction", priority: 1, elem, radius, value });
          break;
      }
    }

    const sorted = Array.from(candidates.values()).sort(
      (a, b) => b.priority - a.priority,
    );
    let played = 0;
    for (const cand of sorted) {
      if (played >= MAX_SFX_PER_FRAME) break;
      if (playCandidate(cand)) played++;
    }
    return played;
  }

  function playUi(kind: UiSfxKind): boolean {
    switch (kind) {
      case "click":
        return withVoice("ui", 0, 0.08, (v) => {
          v.osc("triangle", 820, 620, 0, 0.05, 0.1, 0.002);
        });
      case "card":
        return withVoice("ui", 1, 0.18, (v) => {
          v.osc("triangle", 587.33, 587.33, 0, 0.09, 0.12, 0.004);
          v.osc("sine", 880, 880, 0.045, 0.11, 0.12, 0.004);
        });
      case "relic":
        return withVoice("ui", 1, 0.25, (v) => {
          v.osc("triangle", 659.25, 659.25, 0, 0.14, 0.12, 0.005);
          v.osc("sine", 987.77, 987.77, 0.04, 0.15, 0.1, 0.005);
          v.osc("sine", 1318.51, 1318.51, 0.08, 0.16, 0.09, 0.005);
        });
      case "enter":
        return withVoice("ui", 1, 0.3, (v) => {
          v.osc("triangle", 392, 440, 0, 0.18, 0.12, 0.015);
          v.osc("sine", 587.33, 783.99, 0.05, 0.22, 0.12, 0.015);
        });
      case "interact":
        return withVoice("ui", 0, 0.13, (v) => {
          v.osc("sine", 660, 660, 0, 0.045, 0.1, 0.003);
          v.osc("sine", 880, 880, 0.045, 0.06, 0.1, 0.003);
        });
      case "back":
        return withVoice("ui", 0, 0.1, (v) => {
          v.osc("triangle", 620, 410, 0, 0.075, 0.09, 0.003);
        });
      case "toggle":
        return withVoice("ui", 0, 0.12, (v) => {
          v.osc("sine", 740, 1046.5, 0, 0.085, 0.1, 0.003);
        });
    }
  }

  function playExtraction(phase: "open" | "charge" | "complete", progress = 0): boolean {
    if (phase === "open") {
      return withVoice("extract_open", 2, 0.56, (v) => {
        // Gold-cyan resonant fifth chime + airy shimmer
        v.osc("triangle", 523.25, 523.25, 0, 0.36, 0.16, 0.01);
        v.osc("sine", 783.99, 783.99, 0.08, 0.4, 0.14, 0.01);
        v.osc("sine", 1567.98, 1567.98, 0.16, 0.34, 0.09, 0.015);
        v.noise("bandpass", 1800, 3600, 2.0, 0, 0.24, 0.06, 0.02);
      });
    }
    if (phase === "charge") {
      const p = Math.max(0, Math.min(1, progress));
      const hz = 360 + p * 520;
      return withVoice("extract_charge", 1, 0.22, (v) => {
        v.osc("sine", hz, hz * 1.12, 0, 0.18, 0.1 + p * 0.05, 0.012);
        v.osc("triangle", hz * 1.5, hz * 1.65, 0.01, 0.14, 0.05, 0.01);
      });
    }
    return withVoice("extract_complete", 2, 0.85, (v) => {
      // Triumphant ascending major 9th + octave chord
      const chord = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98];
      chord.forEach((hz, i) => {
        v.osc("triangle", hz, hz, i * 0.055, 0.56, 0.14 - i * 0.01, 0.01);
        v.osc("sine", hz * 2, hz * 2, i * 0.055 + 0.01, 0.36, 0.04, 0.01);
      });
      v.noise("highpass", 3200, 1800, 1.4, 0.04, 0.26, 0.06, 0.015);
    });
  }

  return {
    unlock,
    setEnabled,
    setSuspended,
    processFx,
    playUi,
    playExtraction,
    getState: () => {
      pruneVoices();
      return {
        enabled,
        unlocked: interacted && !!ctx,
        suspended,
        activeVoices: activeVoices.length,
        maxVoices,
        pickupCombo,
        lastPickupFreq,
        hasCompressor,
      };
    },
  };
}

export const sfx = createSfx();
