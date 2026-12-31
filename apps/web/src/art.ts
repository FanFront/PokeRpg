import { buddySprites, spriteForm } from "./buddyArt";
import db from "../../../content/data/vale.json";
export function paint(w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  function rect(c: string, x: number, y: number, a = 1, b = 1) {
    ctx.fillStyle = c;
    ctx.fillRect(Math.floor(x), Math.floor(y), a, b);
  }
  function oval(c: string, x: number, y: number, a: number, b: number) {
    for (let i = -b; i <= b; i++) {
      let r = Math.round(a * Math.sqrt(1 - (i * i) / (b * b)));
      rect(c, x - r, y + i, 2 * r + 1);
    }
  }
  return { canvas, rect, oval };
}
export function actor(id: string, face = 0, walk = 0) {
  const { canvas, rect: r, oval: o } = paint(24, 28);
  const dark = "#29223b",
    hair = id == "P" ? "#d1dad7" : id == "M" ? "#bc5539" : "#543239",
    skin = "#ffc38a",
    coat =
      (
        { P: "#fff5d9", M: "#f39064", N: "#83bc55", R: "#783b92" } as Record<
          string,
          string
        >
      )[id] || "#268a94";
  const side = face == 1 || face == 2,
    back = face == 3;
  for (let i = 0; i < 2; i++) {
    const x = 6 + i * 7,
      y = 22 - (walk == i + 1 ? 2 : 0);
    r(dark, x, y, 5, 6);
    r("#995038", x + 1, y + 3, 3, 2);
  }
  r(dark, 4, 15, 16, 9);
  r(coat, 5, 16, 14, 6);
  r(dark, 7, 18, 10, 5);
  r(coat, 8, 18, 8, 3);
  r("#e7a045", 11, 19, 2, 3);
  for (let i of [5, 17]) r(skin, i, 21, 2, 2);
  if (id == "@") {
    r("#b83333", 5, 15, 14, 3);
    r("#ff6d36", 7, 16, 10, 1);
    if (back || side) {
      r(dark, side ? 4 : 7, 17, 10, 7);
      r("#bd6a34", side ? 5 : 8, 18, 8, 5);
      r("#ffcf63", side ? 8 : 11, 20, 2, 2);
    }
  }
  o(dark, 12, 10, 9, 6);
  o(hair, 12, 10, 8, 5);
  if (!back) {
    const x = side ? 10 : 6;
    r(skin, x, 9, 11, 5);
    r(skin, x + 2, 14, 8, 1);
    r("#eb845e", x, 12, 2);
    for (let k of side ? [17] : [8, 15]) {
      r(dark, k, 10, 2, 3);
      r("#fff", k, 10);
    }
    r(hair, x, 9, 3, 2);
    r(hair, x + 5, 9, 2, 1);
    if (id == "P") r("#fff", 7, 13, 10, 2);
  }
  o(dark, 11, 5, 8, 5);
  o(hair, 11, 5, 7, 4);
  if (id == "@") {
    o("#ed5437", 11, 5, 7, 4);
    r("#ff9152", 7, 2, 7);
    r("#ac3232", 4, 6, 15, 2);
    r(dark, 3, 7, side ? 21 : 18, 2);
    r("#ffbd50", 4, 7, side ? 19 : 16);
    r("#fff6bc", side ? 16 : 10, 3, 3, 3);
  }
  if (face == 1) {
    const a = paint(24, 28);
    let c = a.canvas.getContext("2d")!;
    c.translate(24, 0);
    c.scale(-1, 1);
    c.drawImage(canvas, 0, 0);
    return a.canvas;
  }
  return canvas;
}
const spriteCache = new Map<string, HTMLImageElement>();
const tileCache = new Map<string, HTMLImageElement>();
const SHINY_HUE_SHIFT = [195, 145, -85, 240, 160, -115, 85, 155];

const TILE_KEYS = [
  "grass",
  "road",
  "floor",
  "brick",
  "wall",
  "roof",
  "blue",
  "tree",
  "gold",
  "bush",
  "flowers",
  "pine",
  "boulder",
  "pillar",
  "ruin_floor",
  "stump",
  "reeds",
  "lilypad",
  "fern",
  "flower_patch",
  "grass_tuft",
  "lamp",
  "shrine",
  "bridge_rail",
] as const;

/** Preload HD-2D scene tile PNGs from /tiles/{key}.png. */
export async function preloadTiles(): Promise<void> {
  if (typeof Image === "undefined") return;
  const tasks: Promise<void>[] = [];
  for (const key of TILE_KEYS) {
    if (tileCache.has(key)) continue;
    tasks.push(
      new Promise<void>((resolve) => {
        const img = new Image();
        img.decoding = "sync";
        img.onload = () => {
          tileCache.set(key, img);
          resolve();
        };
        img.onerror = () => resolve();
        img.src = `/tiles/${key}.png`;
      }),
    );
  }
  await Promise.all(tasks);
}

/** Return a preloaded tile HTMLImageElement if available. */
export function tileImage(key: string): HTMLImageElement | undefined {
  return tileCache.get(key);
}

/** Preload all HD-2D 48×48 spirit PNGs from /sprites/s{sp}_e{evo}.png. */
export async function preloadSprites(): Promise<void> {
  if (typeof Image === "undefined") return;
  const tasks: Promise<void>[] = [];
  for (let sp = 0; sp < db.species.length + db.foes.length; sp++) {
    for (const evo of buddySprites[sp] ?? (sp < db.species.length ? [0, 1, 2] : [0])) {
      const key = `${sp}_${evo}`;
      if (spriteCache.has(key)) continue;
      tasks.push(
        new Promise<void>((resolve) => {
          const img = new Image();
          img.decoding = "sync";
          img.onload = () => {
            spriteCache.set(key, img);
            resolve();
          };
          img.onerror = () => resolve();
          img.src = `/sprites/s${sp}_e${evo}.png`;
        }),
      );
    }
  }
  await Promise.all(tasks);
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  h = ((h % 360) + 360) % 360;
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0,
    g = 0,
    b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [
    Math.round((r + m) * 255),
    Math.round((g + m) * 255),
    Math.round((b + m) * 255),
  ];
}

export function spirit(i: number, flip = false, evo = 0, shiny = false) {
  const sp = Math.min(db.species.length + db.foes.length - 1, Math.max(0, i));
  const stage = buddySprites[sp] ? spriteForm(sp, evo) : sp >= db.species.length ? 0 : Math.min(2, Math.max(0, evo));
  const { canvas, rect: r, oval: o } = paint(48, 48);
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;

  const img = spriteCache.get(`${sp}_${stage}`);
  if (img) {
    if (flip) {
      ctx.save();
      ctx.translate(48, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(img, 0, 0, 48, 48);
      ctx.restore();
    } else {
      ctx.drawImage(img, 0, 0, 48, 48);
    }
    if (shiny) {
      const shift = SHINY_HUE_SHIFT[sp] ?? 160;
      const data = ctx.getImageData(0, 0, 48, 48);
      const p = data.data;
      for (let k = 0; k < p.length; k += 4) {
        if (p[k + 3] < 128) continue;
        const rr = p[k],
          gg = p[k + 1],
          bb = p[k + 2];
        const lum = 0.299 * rr + 0.587 * gg + 0.114 * bb;
        // Preserve crisp #251e38 dark plum outlines
        if (lum < 58) continue;
        const [h, s, l] = rgbToHsl(rr, gg, bb);
        const [nr, ng, nb] = hslToRgb(
          h + shift,
          Math.min(1, s * 1.18 + 0.04),
          Math.min(0.95, l * 1.03),
        );
        p[k] = nr;
        p[k + 1] = ng;
        p[k + 2] = nb;
      }
      ctx.putImageData(data, 0, 0);
    }
    return canvas;
  }

  // Fallback silhouette when running before preload / in SSR
  const ink = "#251e38";
  const c = db.species[sp]?.color || "#ff8455";
  o(ink, 24, 28, 12, 12);
  o(c, 24, 28, 10, 10);
  r(ink, 20, 25, 2, 3);
  r(ink, 27, 25, 2, 3);
  return canvas;
}
export function egg(species: number) {
  const { canvas, rect: r, oval: o } = paint(32, 32);
  const ink = "#251e38",
    cream = "#fff1c9",
    shade = "#d9c29c",
    col = db.species[species]?.color || "#ffbc53";
  o(ink, 16, 18, 9, 10);
  o(ink, 16, 12, 7, 7);
  o(shade, 16, 18, 7, 8);
  o(shade, 16, 12, 5, 5);
  o(cream, 15, 17, 6, 7);
  o(cream, 15, 11, 4, 4);
  // Species-colored shell spots & band
  o(col, 12, 16, 2, 2);
  o(col, 20, 14, 2, 2);
  o(col, 17, 21, 3, 2);
  r(col, 11, 10, 4, 2);
  r("#fff", 12, 9, 2, 2);
  r("#fff", 11, 11, 1, 2);
  // Subtle sparkle star
  r("#ffec91", 23, 7, 1, 5);
  r("#ffec91", 21, 9, 5, 1);
  return canvas;
}
export function pickup(kind: 0 | 1 | 2 | 3 | 4, tier = 0) {
  if (kind === 1) return egg(tier % db.species.length);
  const { canvas, rect: r, oval: o } = paint(24, 24);
  const ink = "#251e38";
  if (kind === 0) {
    // XP Gem (cyan-emerald for tier 0, radiant gold-violet for elite/boss)
    const base = tier > 0 ? "#c078ff" : "#4ee2d4";
    const hi = tier > 0 ? "#fff29e" : "#c7fff5";
    const lo = tier > 0 ? "#7a3fb5" : "#228c88";
    o(ink, 12, 12, 6, 8);
    o(lo, 12, 12, 5, 6);
    o(base, 11, 11, 4, 5);
    r(hi, 9, 7, 3, 4);
    r("#fff", 10, 8, 2, 2);
  } else if (kind === 2) {
    // Lumen Berry (healing)
    o(ink, 12, 13, 7, 6);
    o("#b02d48", 12, 13, 5, 5);
    o("#ff5a6e", 11, 12, 4, 4);
    r("#ffd8a8", 9, 9, 2, 2);
    r("#fff", 9, 9, 1, 1);
    r(ink, 11, 5, 3, 3);
    r("#76d44b", 12, 4, 5, 3);
    r("#c8f56a", 13, 4, 3, 1);
  } else if (kind === 4) {
    // Relic Chest (gilded antique gold & emerald)
    r(ink, 4, 7, 16, 13);
    r("#154b38", 5, 8, 14, 11);
    r("#1f6b50", 5, 8, 14, 5);
    // Gold trim & clasp
    r("#c99738", 5, 12, 14, 2);
    r("#e8c36a", 5, 8, 14, 1);
    r("#e8c36a", 5, 18, 14, 1);
    r("#e8c36a", 5, 8, 1, 11);
    r("#e8c36a", 18, 8, 1, 11);
    r(ink, 10, 11, 4, 4);
    r("#ffe47a", 11, 12, 2, 2);
    // Sparkling gem highlights
    r("#fff6c4", 11, 4, 2, 2);
    r("#fff", 7, 9, 2, 1);
    r("#7cf5d0", 16, 5, 1, 1);
  } else {
    // Magnet Star
    o(ink, 12, 12, 8, 3);
    o(ink, 12, 12, 3, 8);
    o(ink, 12, 12, 5, 5);
    r("#43d4ff", 5, 11, 14, 2);
    r("#ffd859", 11, 5, 2, 14);
    o("#fff3a3", 12, 12, 3, 3);
    r("#fff", 11, 10, 2, 2);
  }
  return canvas;
}
export function noise(seed: number) {
  let n = seed + 71;
  return () => {
    n = (Math.imul(1664525, n) + 1013904223) >>> 0;
    return n / 4294967296;
  };
}
export function texture(id: string) {
  const tree = id === "tree" || id === "gold" || id === "pine",
    roof = id === "roof" || id === "blue";
  const tall =
    id === "pillar" ||
    id === "lamp" ||
    id === "shrine" ||
    id === "shard_cluster" ||
    id === "obelisk" ||
    id === "pact_shrine";
  const w = tree || tall ? 80 : roof ? 96 : 48,
    h = tree || tall ? 80 : 48;
  const variantMatch = /^(grass|road)([0-3])$/.exec(id);
  const baseKey = variantMatch ? variantMatch[1] : id;
  const variant = variantMatch ? Number(variantMatch[2]) : 0;
  const tileImg = tileCache.get(baseKey);
  if (tileImg) {
    const tw = tileImg.naturalWidth || w;
    const th = tileImg.naturalHeight || h;
    const { canvas } = paint(tw, th);
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingEnabled = false;
    if (variant === 1) {
      ctx.translate(tw, 0);
      ctx.scale(-1, 1);
    } else if (variant === 2) {
      ctx.translate(tw, th);
      ctx.scale(-1, -1);
    } else if (variant === 3) {
      ctx.translate(0, th);
      ctx.scale(1, -1);
    }
    ctx.drawImage(tileImg, 0, 0, tw, th);
    return canvas;
  }
  const rand = noise(id.charCodeAt(0) + (Number(id.at(-1)) || 0) * 17);
  const { canvas, rect: r, oval: o } = paint(w, h);
  const n = (a: number) => Math.floor(rand() * a);
  if (id === "boulder") {
    o("#251e38", 24, 34, 16, 11);
    o("#687072", 24, 33, 14, 9);
    o("#8a918e", 21, 30, 10, 6);
    o("#6f9347", 20, 27, 8, 3);
    return canvas;
  }
  if (id === "pillar") {
    r("#251e38", 26, 6, 28, 72);
    r("#8e8878", 29, 9, 22, 66);
    r("#b8b19c", 31, 9, 10, 64);
    r("#6f9347", 29, 26, 10, 14);
    r("#6f9347", 38, 46, 12, 12);
    r("#7cefff", 38, 32, 3, 18);
    return canvas;
  }
  if (id === "ruin_floor") {
    r("#767565", 0, 0, w, h);
    for (let y = 0; y < h; y += 16)
      for (let x = 0; x < w; x += 16) {
        r("#9e9985", x + 1, y + 1, 14, 14);
        r("#b3ae99", x + 2, y + 2, 10, 8);
        if ((x + y) % 32 === 0) r("#6d8b46", x + 1, y + 12, 5, 3);
      }
    return canvas;
  }
  if (id === "stump") {
    r("#251e38", 12, 24, 24, 22);
    r("#6e4431", 14, 26, 20, 18);
    o("#d3ad7e", 24, 26, 10, 5);
    r("#c8443a", 12, 34, 6, 4);
    return canvas;
  }
  if (id === "reeds" || id === "grass_tuft" || id === "fern" || id === "flower_patch") {
    for (let j = 0; j < 10; j++) {
      const bx = 10 + n(28);
      const bh = 14 + n(20);
      r("#3c6b3b", bx, 47 - bh, 2, bh);
      r("#7bb24c", bx, 47 - bh, 1, Math.floor(bh * 0.6));
      if (id === "reeds" && j % 3 === 0) r("#5e3622", bx - 1, 47 - bh, 3, 8);
      if (id === "flower_patch" && j % 2 === 0) r(["#ff7e60", "#ffd559", "#fff4d4"][j % 3], bx - 1, 45 - bh, 4, 4);
    }
    return canvas;
  }
  if (id === "lilypad") {
    o("#2c6642", 18, 22, 9, 8);
    o("#469054", 18, 22, 7, 6);
    o("#2c6642", 31, 28, 7, 6);
    o("#469054", 31, 28, 5, 4);
    r("#ffe4dc", 22, 24, 5, 5);
    return canvas;
  }
  if (id === "lamp") {
    r("#251e38", 35, 16, 10, 62);
    r("#434b5c", 37, 18, 6, 56);
    r("#251e38", 30, 8, 20, 18);
    r("#ffbc53", 33, 11, 14, 12);
    r("#fff4bf", 37, 13, 6, 8);
    return canvas;
  }
  if (id === "shrine") {
    r("#251e38", 16, 14, 48, 66);
    r("#928c7b", 20, 18, 40, 58);
    r("#251e38", 30, 26, 20, 34);
    o("#6eeeff", 40, 42, 7, 14);
    o("#e6ffff", 40, 40, 3, 8);
    return canvas;
  }
  if (id === "shard_cluster") {
    // Dark slate crystalline base
    o("#251e38", 40, 68, 30, 10);
    o("#394359", 40, 67, 25, 7);
    // Left aqua spire
    for (let i = 0; i < 38; i++) {
      const hw = Math.max(2, Math.floor((38 - i) * 0.24));
      r("#251e38", 22 - hw - 2, 62 - i, hw * 2 + 4, 2);
      r("#2f9fd6", 22 - hw, 62 - i, hw * 2, 2);
      r("#8ffbff", 22 - Math.floor(hw * 0.5), 62 - i, Math.max(2, hw), 2);
    }
    // Right gold-cyan spire
    for (let i = 0; i < 42; i++) {
      const hw = Math.max(2, Math.floor((42 - i) * 0.22));
      r("#251e38", 57 - hw - 2, 63 - i, hw * 2 + 4, 2);
      r("#3ab7e8", 57 - hw, 63 - i, hw * 2, 2);
      r("#ffe98a", 57 - Math.floor(hw * 0.4), 63 - i, Math.max(2, hw - 1), 2);
    }
    // Center tall prism spire
    for (let i = 0; i < 58; i++) {
      const hw = Math.max(2, Math.floor((58 - i) * 0.26));
      r("#251e38", 40 - hw - 2, 66 - i, hw * 2 + 4, 2);
      r("#3fc4f5", 40 - hw, 66 - i, hw * 2, 2);
      r("#8ffbff", 40 - Math.floor(hw * 0.65), 66 - i, Math.max(2, Math.floor(hw * 1.15)), 2);
      if (i % 9 === 0 && i > 10 && i < 48) {
        r("#fff0a6", 38, 66 - i, 4, 3);
      }
    }
    r("#ffffff", 37, 14, 4, 16);
    return canvas;
  }
  if (id === "obelisk") {
    // Ground altar base
    r("#1c1428", 12, 64, 56, 14);
    r("#3f3154", 16, 66, 48, 10);
    r("#584370", 20, 66, 40, 4);
    // Tapered obsidian monolith
    for (let y = 14; y < 66; y++) {
      const hw = 10 + Math.floor(((y - 14) / 52) * 11);
      r("#1c1428", 40 - hw - 2, y, hw * 2 + 4, 2);
      r("#2e2242", 40 - hw, y, hw * 2, 2);
      r("#493763", 40 - hw + 2, y, Math.max(2, hw - 3), 2);
    }
    // Glowing cap pyramid
    for (let i = 0; i < 12; i++) {
      const hw = i;
      r("#1c1428", 40 - hw - 2, 4 + i, hw * 2 + 4, 2);
      r("#ff3d71", 40 - hw, 4 + i, hw * 2, 2);
      r("#d46bff", 40 - Math.floor(hw * 0.5), 4 + i, Math.max(2, hw), 2);
    }
    // Carved magenta/crimson runes
    r("#d46bff", 36, 22, 8, 4);
    r("#ff3d71", 38, 28, 4, 16);
    r("#d46bff", 33, 34, 14, 4);
    r("#ff3d71", 35, 48, 10, 4);
    r("#ff93b8", 38, 30, 4, 10);
    return canvas;
  }
  if (id === "pact_shrine") {
    // Stepped gilded altar base
    r("#241422", 10, 62, 60, 16);
    r("#4c2a3f", 14, 64, 52, 11);
    r("#d9a441", 18, 63, 44, 4);
    // Twin golden-stone pillars
    r("#241422", 18, 30, 10, 34);
    r("#6b4a5e", 20, 32, 6, 30);
    r("#f2ca68", 18, 28, 10, 4);
    r("#241422", 52, 30, 10, 34);
    r("#6b4a5e", 54, 32, 6, 30);
    r("#f2ca68", 52, 28, 10, 4);
    // Floating crimson-gold pact diamond
    for (let i = 0; i < 14; i++) {
      const hw = i < 7 ? i * 2 + 2 : (13 - i) * 2 + 2;
      r("#241422", 40 - hw - 2, 14 + i * 2, hw * 2 + 4, 2);
      r(i < 7 ? "#ffbe55" : "#e84a76", 40 - hw, 14 + i * 2, hw * 2, 2);
    }
    r("#fff4c4", 36, 22, 8, 10);
    return canvas;
  }
  if (id === "bounty_crest") {
    // Golden-crimson crosshair/crown target badge (48x48)
    o("#251e38", 24, 24, 18, 18);
    o("#ff5845", 24, 24, 15, 15);
    o("#251e38", 24, 24, 10, 10);
    o("#ffe26a", 24, 24, 6, 6);
    // Crosshair notches
    r("#251e38", 21, 2, 6, 11);
    r("#ffe26a", 22, 3, 4, 9);
    r("#251e38", 21, 35, 6, 11);
    r("#ffe26a", 22, 36, 4, 9);
    r("#251e38", 2, 21, 11, 6);
    r("#ffe26a", 3, 22, 9, 4);
    r("#251e38", 35, 21, 11, 6);
    r("#ffe26a", 36, 22, 9, 4);
    // Tiny top crown glint
    r("#fff5be", 18, 7, 12, 3);
    r("#fff5be", 23, 22, 2, 4);
    return canvas;
  }
  if (id === "bridge_rail") {
    r("#251e38", 0, 24, 48, 22);
    r("#7d4f32", 2, 26, 44, 18);
    r("#a46a44", 4, 28, 40, 4);
    return canvas;
  }
  if (id === "ruin_wall") {
    r("#544f46", 0, 0, w, h);
    for (let y = 0; y < h; y += 12)
      for (let x = -((y / 12) % 2) * 12; x < w; x += 24) {
        r("#8a8372", x + 1, y + 1, 22, 10);
        r("#9e9682", x + 1, y + 1, 18, 3);
      }
    return canvas;
  }
  if (id === "cliff") {
    r("#4f4742", 0, 0, w, h);
    for (let x = 0; x < w; x += 12) {
      r("#706458", x + 1, 4, 10, h - 6);
      r("#877868", x + 2, 5, 5, h - 10);
    }
    r("#6b8c42", 0, 0, w, 6);
    return canvas;
  }
  if (id === "brazier") {
    r("#251e38", 14, 24, 20, 22);
    r("#785534", 16, 26, 16, 10);
    o("#ff942a", 24, 18, 8, 9);
    o("#ffe070", 24, 19, 4, 5);
    return canvas;
  }
  if (id === "signpost") {
    r("#251e38", 21, 8, 6, 38);
    r("#7c5032", 22, 9, 4, 36);
    r("#9e6c42", 12, 14, 26, 7);
    r("#9e6c42", 8, 24, 24, 7);
    return canvas;
  }
  if (id === "crates") {
    r("#251e38", 8, 20, 20, 26);
    r("#8a5634", 10, 22, 16, 22);
    r("#251e38", 26, 24, 16, 22);
    r("#9e643b", 28, 26, 12, 18);
    return canvas;
  }
  if (tree) {
    const p =
      id === "tree"
        ? [
            "#173e40",
            "#205343",
            "#2f7046",
            "#488948",
            "#73ac4b",
            "#a2c953",
            "#d7e97b",
          ]
        : [
            "#6b3437",
            "#9b4034",
            "#bb552b",
            "#db732d",
            "#f69d36",
            "#ffbe49",
            "#ffe48a",
          ];
    r("#442b35", 32, 44, 17, 36);
    r("#734432", 34, 51, 11, 29);
    for (let j = 0; j < 16; j++)
      r(j % 2 ? "#995636" : "#542e30", 34 + n(11), 56 + n(20), 1, 6);
    for (let j = 0; j < 6; j++) r("#593739", 31 - j, 74 + j, 20 + j * 2);
    for (const [x, y, a] of [
      [41, 43, 21],
      [19, 39, 17],
      [58, 41, 18],
      [37, 32, 20],
      [16, 27, 13],
      [62, 24, 14],
      [48, 20, 16],
      [27, 18, 15],
      [39, 14, 14],
    ]) {
      o(p[0], x, y, a, a - 3);
      for (let k = 0; k < 100; k++) {
        const u = n(a * 2) - a,
          v = n(a * 2) - a;
        if (u * u + v * v > a * a * 0.8) continue;
        const l = Math.max(
          1,
          Math.min(5, Math.floor(2.4 - (u + 2 * v) / a + n(2))),
        );
        const left = x + u,
          top = y + v;
        o(p[l - 1], left, top, 4, 3);
        r(p[l], left - 3, top - 2, 6, 3);
        r(p[l + 1], left - 2, top - 3, 3);
        r(p[l], left + 2, top + 1, 2, 2);
      }
    }
    return canvas;
  }
  if (id === "bush" || id === "flowers") {
    for (let j = 0; j < 74; j++) {
      const x = n(w),
        y = 47 - n(id === "bush" ? 27 : 13);
      for (let k = 0; k < 9; k++)
        r(k > 4 ? "#346239" : "#84ae3b", x + Math.floor(k * 0.4), y + k, 2, 3);
      r("#cbd956", x, y, 1, 4);
      if (id === "flowers" && j % 6 === 0) {
        const col = ["#ff8765", "#fff6d7", "#ffcd4c"][n(3)];
        o("#34633d", x, y, 4, 3);
        r(col, x - 3, y - 2, 7, 3);
        r(col, x - 1, y - 4, 3, 7);
        r("#ffad38", x - 1, y - 2, 3, 3);
        r("#fff3aa", x - 1, y - 2);
      }
    }
    return canvas;
  }
  if (id.startsWith("grass")) {
    r("#8db94f", 0, 0, w, h);
    for (let j = 0; j < 64; j++) {
      const x = n(w),
        y = n(h);
      r(j % 3 ? "#98c351" : "#85b34d", x, y, 6, 3);
      if (j % 3 === 0) {
        r("#669946", x, y, 3, 1);
        r("#669946", x - 1, y - 2, 1, 2);
        r("#74a546", x + 2, y - 1, 1, 2);
        r("#c3d85d", x, y - 3, 1, 2);
        r("#a9d353", x + 3, y - 2, 1, 2);
      }
    }
    return canvas;
  }
  if (id.startsWith("road")) {
    r("#cda170", 0, 0, w, h);
    for (let y = 0; y < h; y += 12)
      for (let x = -((y / 12) % 2) * 16; x < w; x += 16) {
        const c = ["#deb780", "#e4bf8a", "#e7c38f", "#e3b67d"][n(4)];
        r("#b68a63", x + 1, y + 2, 15, 10);
        r(c, x, y + 2, 15, 8);
        r(c, x + 1, y + 1, 13, 10);
        r("#f6d59a", x + 2, y + 1, 10, 1);
        r("#f9d99c", x + 1, y + 2, 2);
        for (let i = 0; i < 5; i++)
          r(i % 2 ? "#edc891" : "#d8aa76", x + 2 + n(11), y + 2 + n(7), 2);
      }
    return canvas;
  }
  if (roof) {
    const a =
      id === "roof"
        ? ["#632c32", "#93322d", "#b84534", "#d65533", "#eb713a", "#ffad55"]
        : ["#213146", "#2b445e", "#345774", "#40718a", "#5394a3", "#80c1bc"];
    r(a[0], 0, 0, w, h);
    for (let y = 40; y >= 0; y -= 8)
      for (let x = -(y % 16) / 2; x < w; x += 8) {
        const k = 2 + n(2);
        r(a[1], x, y, 7, 8);
        r(a[k], x + 1, y, 5, 7);
        r(a[k + 1], x + 1, y + 1, 2, 5);
        r(a[5], x + 1, y + 5, 2);
        r(a[1], x + 2, y + 7, 4);
      }
    return canvas;
  }
  if (id === "wall") {
    r("#eed39a", 0, 0, w, h);
    for (let j = 0; j < 140; j++)
      r(j % 3 ? "#e8c389" : "#ffe5af", n(w), n(h), 2);
    for (let y of [0, 40]) {
      r("#743e32", 0, y, w, 5);
      r("#a75c37", 0, y + 1, w);
    }
    return canvas;
  }
  const wood = id === "floor";
  r(wood ? "#64372f" : "#593e41", 0, 0, w, h);
  for (let y = 0; y < h; y += 8)
    for (let x = -(y % 16); x < w; x += wood ? 24 : 16) {
      const width = wood ? 23 : 15;
      r(wood ? "#ae6744" : "#966651", x, y, width, 7);
      r(wood ? "#de9a60" : "#be8562", x + 1, y, width - 2);
      for (let k = 0; k < 9; k++)
        r(
          wood ? "#8c4d38" : "#835542",
          x + n(width - 5),
          y + 1 + n(6),
          wood ? 5 : 2,
        );
      if (wood) r("#5a3030", x + 1, y + 3, 2, 2);
    }
  return canvas;
}
