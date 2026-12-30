// Measured against public/vale.mp3. See docs/music.md for the source and method.
export const loopEnd = 31.95;
export const loopStart = loopEnd - 64 / 3;
const volume = 0.32;
const url = "/vale.mp3";

export function position(elapsed: number) {
  return elapsed < loopEnd
    ? elapsed
    : loopStart + ((elapsed - loopEnd) % (loopEnd - loopStart));
}

// Blend only the tail into the *preceding* samples of the entry. The first
// pass through the intro and the distance between downbeats stay unchanged.
export function prepareLoop(buffer: AudioBuffer) {
  const end = Math.round(loopEnd * buffer.sampleRate);
  const start = Math.round(loopStart * buffer.sampleRate);
  const n = Math.round(0.07 * buffer.sampleRate);
  if (buffer.length < end) throw new Error("Truncated vale.mp3");
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < n; i++) {
      const t = (1 - Math.cos((Math.PI * i) / (n - 1))) / 2;
      const j = end - n + i;
      data[j] += (data[start - n + i] - data[j]) * t;
    }
  }
  return buffer;
}

async function load(ctx: AudioContext) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`vale.mp3: HTTP ${response.status}`);
  return prepareLoop(await ctx.decodeAudioData(await response.arrayBuffer()));
}

export type MusicIntensity = "village" | "wild" | "surge" | "boss" | "paused";

export interface MusicIntensityProfile {
  gainMult: number;
  lowpassHz: number;
  highShelfDb: number;
  pulseDepth: number;
  timeConstant: number;
}

export const MUSIC_INTENSITY_PROFILES: Record<
  MusicIntensity,
  MusicIntensityProfile
> = {
  village: {
    gainMult: 1.0,
    lowpassHz: 14000,
    highShelfDb: 0,
    pulseDepth: 0,
    timeConstant: 0.25,
  },
  wild: {
    gainMult: 1.02,
    lowpassHz: 16000,
    highShelfDb: 0.8,
    pulseDepth: 0,
    timeConstant: 0.2,
  },
  surge: {
    gainMult: 1.12,
    lowpassHz: 19500,
    highShelfDb: 2.8,
    pulseDepth: 0.03,
    timeConstant: 0.18,
  },
  boss: {
    gainMult: 1.18,
    lowpassHz: 20000,
    highShelfDb: 4.0,
    pulseDepth: 0.045,
    timeConstant: 0.16,
  },
  paused: {
    gainMult: 0.48,
    lowpassHz: 950,
    highShelfDb: -4.0,
    pulseDepth: 0,
    timeConstant: 0.12,
  },
};

export interface MusicContextState {
  map: number;
  status: string;
  elapsed: number;
  phenomenon: number;
  phenomenonT: number;
  hasBoss: boolean;
  paused: boolean;
  onTitle: boolean;
  hasPanel: boolean;
}

export function resolveMusicIntensity(s: MusicContextState): MusicIntensity {
  if (s.hasPanel) return "paused";
  if (s.onTitle) return "village";
  if (s.map === 2) {
    if (s.paused || s.status !== "Fighting") return "paused";
    if (s.hasBoss) return "boss";
    if (s.elapsed % 40 >= 30 || (s.phenomenon === 2 && s.phenomenonT > 0)) {
      return "surge";
    }
    return "wild";
  }
  return "village";
}

export interface MusicController {
  (on: boolean): void;
  setIntensity: (mode: MusicIntensity) => void;
  getIntensity: () => MusicIntensity;
}

let activeController: MusicController | undefined;

export function setMusicIntensity(mode: MusicIntensity) {
  activeController?.setIntensity(mode);
}

function smoothParam(
  param: AudioParam | undefined,
  target: number,
  now: number,
  tc: number,
  immediate = false,
) {
  if (!param) return;
  try {
    if (!immediate && typeof param.setTargetAtTime === "function") {
      param.setTargetAtTime(target, now, tc);
    } else {
      param.value = target;
    }
  } catch {}
}

// MediaElement seeking is less precise but keeps the intro out of later
// passes on devices that can't decode an entire track into Web Audio.
function mediaPlayer() {
  const media = new Audio(url);
  media.volume = volume;
  let enabled = false;
  let intensity: MusicIntensity = "village";
  const applyVolume = () => {
    const profile = MUSIC_INTENSITY_PROFILES[intensity];
    media.volume = Math.max(0, Math.min(1, volume * profile.gainMult));
  };
  const wrap = () => {
    if (media.currentTime >= loopEnd || media.ended)
      media.currentTime = position(Math.max(loopEnd, media.currentTime));
  };
  function update(on: boolean) {
    enabled = on;
    if (!on) return media.pause();
    if (!media.paused && !media.ended) return;
    if (media.error) media.load();
    applyVolume();
    wrap();
    media.play().catch((error) => {
      if (enabled) console.warn("Music playback failed", error);
    });
  }
  media.ontimeupdate = wrap;
  media.onended = () => update(enabled);
  return Object.assign(update, {
    setIntensity(mode: MusicIntensity) {
      intensity = mode;
      applyVolume();
    },
  });
}

export function createMusic(): MusicController {
  let ctx: AudioContext | undefined;
  let output: GainNode;
  let mixGain: GainNode | undefined;
  let lowpass: BiquadFilterNode | undefined;
  let highShelf: BiquadFilterNode | undefined;
  let pulseGain: GainNode | undefined;
  let lfo: OscillatorNode | undefined;
  let lfoDepth: GainNode | undefined;
  let buffer: AudioBuffer | undefined;
  let source: AudioBufferSourceNode | undefined;
  let offset = 0;
  let started = 0;
  let enabled = false;
  let intensity: MusicIntensity = "village";
  let fallback: ReturnType<typeof mediaPlayer> | undefined;

  function applyIntensity(immediate = false) {
    if (fallback) {
      fallback.setIntensity(intensity);
      return;
    }
    if (!ctx) return;
    const profile = MUSIC_INTENSITY_PROFILES[intensity];
    const now = ctx.currentTime;
    smoothParam(mixGain?.gain, profile.gainMult, now, profile.timeConstant, immediate);
    smoothParam(
      lowpass?.frequency,
      profile.lowpassHz,
      now,
      profile.timeConstant,
      immediate,
    );
    smoothParam(
      highShelf?.gain,
      profile.highShelfDb,
      now,
      profile.timeConstant,
      immediate,
    );
    smoothParam(
      lfoDepth?.gain,
      profile.pulseDepth,
      now,
      profile.timeConstant,
      immediate,
    );
  }

  function start() {
    if (!enabled || !ctx || source || !buffer) return;
    source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.loopStart = loopStart;
    source.loopEnd = loopEnd;
    source.connect(output);
    started = ctx.currentTime;
    source.start(started, offset);
  }

  function degrade(error: unknown) {
    console.warn("Using media playback for vale.mp3", error);
    try {
      lfo?.stop();
    } catch {}
    lfo = undefined;
    lfoDepth = undefined;
    pulseGain = undefined;
    lowpass = undefined;
    highShelf = undefined;
    mixGain = undefined;
    void ctx?.close().catch(() => {});
    fallback = mediaPlayer();
    fallback.setIntensity(intensity);
    fallback(enabled);
  }

  function play(on: boolean) {
    const changed = enabled !== on;
    enabled = on;
    if (fallback) return fallback(on);
    if (!on) {
      if (source && ctx) {
        offset = position(offset + (ctx.currentTime - started));
        source.stop();
        source.disconnect();
        source = undefined;
      }
      if (changed)
        ctx
          ?.suspend()
          .catch((error) => console.warn("Music suspend failed", error));
      return;
    }
    if (!ctx) {
      try {
        ctx = new AudioContext();
        output = ctx.createGain();
        output.gain.value = volume;

        const profile = MUSIC_INTENSITY_PROFILES[intensity];
        mixGain = ctx.createGain();
        mixGain.gain.value = profile.gainMult;

        let tail: AudioNode = output;
        if (typeof ctx.createBiquadFilter === "function") {
          lowpass = ctx.createBiquadFilter();
          lowpass.type = "lowpass";
          if (lowpass.Q) lowpass.Q.value = 0.85;
          if (lowpass.frequency) lowpass.frequency.value = profile.lowpassHz;

          highShelf = ctx.createBiquadFilter();
          highShelf.type = "highshelf";
          if (highShelf.frequency) highShelf.frequency.value = 3200;
          if (highShelf.gain) highShelf.gain.value = profile.highShelfDb;

          tail.connect(lowpass);
          lowpass.connect(highShelf);
          tail = highShelf;
        }

        tail.connect(mixGain);
        tail = mixGain;

        if (typeof ctx.createOscillator === "function") {
          pulseGain = ctx.createGain();
          pulseGain.gain.value = 1;
          lfo = ctx.createOscillator();
          lfo.type = "sine";
          if (lfo.frequency) lfo.frequency.value = 1.5;
          lfoDepth = ctx.createGain();
          lfoDepth.gain.value = profile.pulseDepth;
          lfo.connect(lfoDepth);
          lfoDepth.connect(pulseGain.gain);
          tail.connect(pulseGain);
          tail = pulseGain;
          try {
            lfo.start();
          } catch {}
        }

        tail.connect(ctx.destination);
        applyIntensity(true);
        load(ctx)
          .then((decoded) => {
            buffer = decoded;
            start();
          })
          .catch(degrade);
      } catch (error) {
        return degrade(error);
      }
    }
    // Resume in the user gesture, before awaiting the fetch or decode.
    if (changed || ctx.state !== "running")
      ctx.resume().catch((error) => console.warn("Music unlock failed", error));
    start();
  }

  const controller: MusicController = Object.assign(play, {
    setIntensity(mode: MusicIntensity) {
      if (intensity === mode) return;
      intensity = mode;
      applyIntensity(false);
    },
    getIntensity: () => intensity,
  });
  activeController = controller;
  return controller;
}
