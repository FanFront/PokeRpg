import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { setImmediate } from "node:timers/promises";
import ts from "typescript";
import { chromium } from "playwright-core";

const mp3 = readFileSync("apps/web/public/vale.mp3");
assert.equal(
  createHash("sha256").update(mp3).digest("hex"),
  "562ab7579770dffbb874936587856678d172c948578030cfe2fbedfe620ecc42",
  "Re-evaluate the loop points for the new track",
);
const js = ts.transpile(readFileSync("apps/web/src/music.ts", "utf8"), {
  target: ts.ScriptTarget.ESNext,
  module: ts.ModuleKind.ESNext,
});
const moduleUrl =
  "data:text/javascript;base64," + Buffer.from(js).toString("base64");
const { loopStart, loopEnd, position, createMusic } = await import(moduleUrl);
assert.equal(position(0), 0);
assert.equal(position(loopEnd), loopStart);
assert.equal(position(loopStart - 1), loopStart - 1);
assert.ok(
  Math.abs(position(loopEnd + 64 * 100 + 0.1) - loopStart - 0.1) < 1e-8,
);

let contexts = 0,
  reads = 0,
  time = 0,
  active = 0,
  failed = false,
  fallback;
const offsets = [];
globalThis.fetch = async () => {
  reads++;
  return new Response(mp3);
};
globalThis.AudioContext = class {
  constructor() {
    contexts++;
  }
  state = "suspended";
  get currentTime() {
    return time;
  }
  createGain() {
    return { gain: {}, connect() {} };
  }
  async resume() {
    this.state = "running";
  }
  async suspend() {
    this.state = "suspended";
  }
  async close() {}
  async decodeAudioData() {
    if (failed) throw Error("decode failed");
    return {
      length: 32000,
      sampleRate: 1000,
      numberOfChannels: 2,
      getChannelData: () => new Float32Array(32000),
    };
  }
  createBufferSource() {
    return {
      connect(gain) {
        assert.equal(gain.gain.value, 0.32);
      },
      start(t, offset) {
        assert.equal(this.loop, true);
        assert.equal(this.loopStart, loopStart);
        assert.equal(this.loopEnd, loopEnd);
        assert.equal(++active, 1);
        offsets.push(offset);
      },
      stop() {
        assert.equal(--active, 0);
      },
      disconnect() {},
    };
  }
};
globalThis.Audio = class {
  constructor() {
    fallback = this;
  }
  currentTime = 0;
  paused = true;
  async play() {
    this.paused = false;
  }
  pause() {
    this.paused = true;
  }
};
const play = createMusic();
play(false);
assert.equal(contexts, 0);
play(true);
play(true);
play(false);
await setImmediate();
assert.equal(active, 0);
play(true);
play(true);
time += 2.5;
play(false);
time += 120;
play(true);
time += loopEnd - 2.5 + 64 + 1;
play(false);
play(false);
play(true);
assert.equal(contexts, 1);
assert.equal(reads, 1);
assert.equal(offsets.length, 3);
assert.deepEqual(offsets.slice(0, 2), [0, 2.5]);
assert.ok(Math.abs(offsets[2] - loopStart - 1) < 1e-8);
play(false);

failed = true;
const degraded = createMusic();
const warning = console.warn;
const messages = [];
try {
  console.warn = (message, error) => messages.push(error.message);
  degraded(true);
  await setImmediate();
} finally {
  console.warn = warning;
}
assert.deepEqual(messages, ["decode failed"]);
assert.equal(fallback.paused, false);
assert.equal(fallback.volume, 0.32);
fallback.currentTime = loopEnd + 0.02;
fallback.ontimeupdate();
assert.ok(Math.abs(fallback.currentTime - loopStart - 0.02) < 1e-8);
degraded(false);
assert.equal(fallback.paused, true);
console.log("Music transport, decode race, fallback and track identity passed");

if (process.env.CHROME) {
  const browser = await chromium.launch({ executablePath: process.env.CHROME });
  try {
    const page = await browser.newPage();
    for (const rate of [44100, 48000]) {
      const stats = await page.evaluate(
        async ({ base, moduleUrl, rate }) => {
          const { loopStart, loopEnd, prepareLoop } = await import(moduleUrl);
          const duration = loopEnd - loopStart;
          const ctx = new OfflineAudioContext(
            2,
            Math.ceil((loopEnd + 9 * duration + 0.1) * rate),
            rate,
          );
          const raw = await ctx.decodeAudioData(
            Uint8Array.from(atob(base), (x) => x.charCodeAt(0)).buffer,
          );
          const legacyJump = Math.max(
            ...[0, 1].map((c) =>
              Math.abs(raw.getChannelData(c)[0] - raw.getChannelData(c).at(-1)),
            ),
          );
          const source = ctx.createBufferSource();
          source.buffer = prepareLoop(raw);
          source.loop = true;
          source.loopStart = loopStart;
          source.loopEnd = loopEnd;
          source.connect(ctx.destination);
          source.start();
          const out = await ctx.startRendering();
          let maxJump = 0,
            minRms = Infinity,
            maxError = 0;
          for (let c = 0; c < 2; c++) {
            const a = out.getChannelData(c);
            const b = raw.getChannelData(c);
            for (let i = 0; i < 10; i++) {
              const k = Math.round((loopEnd + i * duration) * rate);
              maxJump = Math.max(maxJump, Math.abs(a[k] - a[k - 1]));
              let power = 0;
              for (let j = -500; j < 500; j++) {
                power += a[k + j] ** 2;
                maxError = Math.max(
                  maxError,
                  Math.abs(a[k + j] - b[Math.round(loopStart * rate) + j]),
                );
              }
              minRms = Math.min(minRms, Math.sqrt(power / 1000));
            }
          }
          return {
            rate,
            decoded: raw.duration,
            legacyJump,
            maxJump,
            minRms,
            maxError,
          };
        },
        { base: mp3.toString("base64"), moduleUrl, rate },
      );
      console.log(stats);
      assert.ok(stats.maxJump < stats.legacyJump);
      assert.ok(stats.minRms > 0.025);
      assert.ok(stats.maxError < 0.02);
    }
    // Exercise the actual platform listeners with browser AudioContext and MP3.
    const { createServer } = await import("vite");
    const vite = await createServer({
      root: "apps/web",
      configFile: false,
      server: { host: "127.0.0.1", port: 0, hmr: false, watch: null },
    });
    try {
      await vite.listen();
      const url = vite.resolvedUrls.local[0];
      await page.route(url, (route) =>
        route.fulfill({
          contentType: "text/html",
          body: "<button>Unlock</button>",
        }),
      );
      await page.goto(url);
      await page.evaluate(async () => {
        window.starts = [];
        window.stops = [];
        const { start, stop } = AudioBufferSourceNode.prototype;
        AudioBufferSourceNode.prototype.start = function (when, offset) {
          starts.push([when, offset]);
          return start.call(this, when, offset);
        };
        AudioBufferSourceNode.prototype.stop = function () {
          stops.push(this.context.currentTime);
          return stop.call(this);
        };
        window.sound = true;
        window.platform = await import("/src/platform.ts");
        platform.lifecycle(
          () => {},
          () => {},
          () => sound,
        );
        window.hide = (hidden) => {
          Object.defineProperty(document, "hidden", {
            value: hidden,
            configurable: true,
          });
          document.dispatchEvent(new Event("visibilitychange"));
        };
        hide(true);
        hide(false);
      });
      assert.equal(await page.evaluate(() => starts.length), 0);
      await page.click("button");
      await page.waitForFunction(() => starts.length === 1);
      await page.keyboard.press("Space");
      await page.waitForTimeout(120);
      await page.evaluate(() => {
        hide(true);
        hide(true);
      });
      await page.waitForTimeout(100);
      const { starts, stops } = await page.evaluate(() => {
        hide(false);
        hide(false);
        platform.play((sound = false));
        hide(true);
        hide(false);
        platform.play((sound = true));
        window.dispatchEvent(new Event("pagehide"));
        window.dispatchEvent(new Event("pageshow"));
        return { starts: window.starts, stops: window.stops };
      });
      assert.equal(starts.length, 4);
      assert.equal(stops.length, 3);
      assert.ok(starts[1][1] > 0);
      for (let i = 0; i < stops.length; i++) {
        assert.ok(
          Math.abs(starts[i][1] + stops[i] - starts[i][0] - starts[i + 1][1]) <
            0.01,
        );
      }
      console.log(
        "Chromium gesture, visibility, mute and page lifecycle passed",
      );
    } finally {
      await vite.close();
    }
  } finally {
    await browser.close();
  }
}

await import("./test-sfx.mjs");
