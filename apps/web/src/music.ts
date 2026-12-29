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

// MediaElement seeking is less precise but keeps the intro out of later
// passes on devices that can't decode an entire track into Web Audio.
function mediaPlayer() {
  const media = new Audio(url);
  media.volume = volume;
  let enabled = false;
  const wrap = () => {
    if (media.currentTime >= loopEnd || media.ended)
      media.currentTime = position(Math.max(loopEnd, media.currentTime));
  };
  function update(on: boolean) {
    enabled = on;
    if (!on) return media.pause();
    if (!media.paused && !media.ended) return;
    if (media.error) media.load();
    wrap();
    media.play().catch((error) => {
      if (enabled) console.warn("Music playback failed", error);
    });
  }
  media.ontimeupdate = wrap;
  media.onended = () => update(enabled);
  return update;
}

export function createMusic() {
  let ctx: AudioContext | undefined;
  let output: GainNode;
  let buffer: AudioBuffer | undefined;
  let source: AudioBufferSourceNode | undefined;
  let offset = 0;
  let started = 0;
  let enabled = false;
  let fallback: ReturnType<typeof mediaPlayer> | undefined;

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
    void ctx?.close().catch(() => {});
    fallback = mediaPlayer();
    fallback(enabled);
  }

  return (on: boolean) => {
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
        output.connect(ctx.destination);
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
  };
}
