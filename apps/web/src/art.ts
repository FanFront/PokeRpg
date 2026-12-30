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

/** Preload all HD-2D 48×48 spirit PNGs from /sprites/s{sp}_e{evo}.png. */
export async function preloadSprites(): Promise<void> {
  if (typeof Image === "undefined") return;
  const tasks: Promise<void>[] = [];
  for (let sp = 0; sp < db.species.length + db.foes.length; sp++) {
    for (let evo = 0; evo < (sp < db.species.length ? 3 : 1); evo++) {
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
  const stage = sp >= db.species.length ? 0 : Math.min(2, Math.max(0, evo));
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
  const tree = id === "tree" || id === "gold",
    roof = id === "roof" || id === "blue";
  const w = tree ? 80 : roof ? 96 : 48,
    h = tree ? 80 : 48;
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
