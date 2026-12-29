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
export function spirit(i: number, flip = false, evo = 0) {
  const { canvas, rect: r, oval: o } = paint(64, 64);
  const ink = "#251e38",
    cream = "#fff1c9",
    c = db.species[i]?.color || "#ff8455";
  const shade = [
    "#bd4037",
    "#2c71ae",
    "#398053",
    "#d07432",
    "#994d43",
    "#6d4bb0",
    "#2b8cc4",
    "#c9922c",
  ][i];
  const light = [
    "#ffbd6b",
    "#a9faff",
    "#d7f87e",
    "#fff597",
    "#ffcc93",
    "#edccff",
    "#d6f9ff",
    "#fff9b8",
  ][i];
  // Integer scanlines keep the diagonals sharp at every camera distance.
  function poly(color: string, ...xy: number[]) {
    for (let y = 0; y < 64; y++) {
      const xs: number[] = [];
      for (let j = 0; j < xy.length; j += 2) {
        const k = (j + 2) % xy.length,
          ay = xy[j + 1],
          by = xy[k + 1];
        if (ay > y != by > y)
          xs.push(Math.round(xy[j] + ((y - ay) * (xy[k] - xy[j])) / (by - ay)));
      }
      xs.sort((a, b) => a - b);
      for (let j = 0; j < xs.length; j += 2)
        r(color, xs[j], y, xs[j + 1] - xs[j] + 1);
    }
  }
  function gem(x: number, y: number, w: number, h: number, base = c) {
    o(ink, x, y, w, h);
    o(shade, x, y, w - 2, h - 2);
    o(base, x - 1, y - 2, w - 3, h - 3);
  }
  function shine(x: number, y: number) {
    r(cream, x - 1, y - 3, 2, 7);
    r("#fff", x - 3, y - 1, 7, 2);
  }
  if (i === 0) {
    poly(
      ink,
      36,
      55,
      44,
      36,
      53,
      30,
      54,
      18,
      62,
      27,
      59,
      28,
      63,
      34,
      60,
      47,
      54,
      53,
    );
    poly(
      shade,
      37,
      53,
      45,
      37,
      54,
      32,
      55,
      22,
      60,
      27,
      56,
      29,
      61,
      35,
      58,
      46,
      53,
      51,
    );
    poly("#ffb935", 43, 49, 48, 38, 56, 32, 55, 27, 60, 35, 56, 44, 51, 48);
    poly(cream, 46, 47, 51, 38, 56, 35, 54, 42);
  }
  if (i === 1) {
    gem(49, 44, 11, 9);
    gem(55, 34, 7, 10);
    gem(56, 48, 7, 6);
    gem(33, 15, 8, 12);
  }
  if (i === 2) {
    for (const x of [17, 42]) {
      gem(x, 16, 12, 10);
      r(light, x - 5, 10, 7, 2);
    }
    gem(30, 11, 8, 10);
    gem(30, 16, 6, 6, "#ffb953");
  }
  if (i === 5 || i === 1) {
    for (const s of [-1, 1])
      for (let j = 0; j < 3; j++) {
        const x = 31 + 22 * s,
          y = 29 + 6 * j;
        gem(x, y, 10 - j, 6, j == 2 ? cream : c);
        r(light, x - 4, y - 3, 8, 2);
      }
  }
  if (i === 3 || i === 0 || i === 5) {
    for (const sign of [-1, 1]) {
      const x = 31 + sign * 13,
        tip = i === 3 ? 1 : i === 0 ? 6 : 10;
      const ear = (col: string, d: number) =>
        poly(
          col,
          x - 9 + d,
          26,
          x + sign * 7 - d,
          tip + 2 * d,
          x + sign * 12 - d * sign,
          tip + 5 + 2 * d,
          x + 10 - d,
          29,
        );
      ear(ink, 0);
      ear(c, 2);
      poly(i == 3 ? ink : shade, x - 5, 23, x + sign * 7, tip + 8, x + 6, 25);
    }
  }
  gem(30, 46, 17, 13);
  o(cream, 30, 48, 10, 8);
  for (let x of [19, 41]) {
    gem(x, 55, 8, 5, i === 5 ? "#efa551" : c);
    r(light, x - 3, 53, 5);
  }
  gem(30, 32, 21, 16);
  if (i === 4) {
    poly(
      ink,
      9,
      39,
      8,
      24,
      15,
      14,
      28,
      14,
      34,
      9,
      46,
      14,
      53,
      22,
      51,
      38,
      43,
      45,
      20,
      45,
    );
    poly(
      shade,
      11,
      37,
      10,
      25,
      16,
      16,
      28,
      16,
      34,
      11,
      45,
      16,
      51,
      23,
      49,
      37,
      42,
      43,
      20,
      43,
    );
    poly(
      c,
      11,
      34,
      11,
      25,
      16,
      17,
      28,
      17,
      34,
      12,
      45,
      17,
      41,
      24,
      49,
      28,
      43,
      39,
      20,
      39,
    );
    poly(light, 13, 24, 17, 17, 28, 17, 24, 22);
    poly(light, 30, 17, 34, 12, 44, 17, 35, 19);
    for (const x of [10, 50]) gem(x, 45, 8, 8);
  } else {
    o(cream, 30, 39, 14, 6);
    for (const s of [-1, 1]) {
      const x = 30 + 15 * s;
      poly(
        cream,
        x - s * 11,
        40,
        x + s * 4,
        33,
        x + s * 2,
        39,
        x + s * 5,
        39,
        x - s * 3,
        43,
      );
    }
  }
  if (i === 0 || i === 3)
    poly(light, 21, 20, 34, 17, 29, 23, 36, 22, 28, 29, 29, 24, 23, 25);
  if (i === 5) shine(30, 23);
  if (i === 2) for (let x of [25, 30, 35]) o(light, x, 23, 2, 2);
  r(light, 18, 22, 5, 2);
  r(cream, 21, 21, 4);
  for (let x of [21, 39]) {
    o(ink, x, 32, 4, 5);
    r(shade, x - 2, 34, 5, 2);
    r(light, x, 35, 2);
    r("#fff", x - 2, 29, 3, 3);
    r("#fff", x + 1, 33);
    r("#fa856d", x + (x < 30 ? -6 : 1), 37, 5, 2);
    if (i === 4) r(ink, x - 4, 27, 8, 2);
  }
  if (i === 5) poly("#e48c49", 26, 36, 34, 36, 30, 41);
  else {
    r(ink, 28, 36, 5, 2);
    r(ink, 30, 38, 1, 2);
    r(ink, 27, 40, 3);
    r(ink, 31, 40, 3);
  }
  if (i === 3) {
    shine(55, 20);
    shine(9, 47);
  }
  if (i === 1)
    for (let x of [7, 53]) {
      o("#a6e3ff", x, 14, 3, 3);
      r("#fff", x - 1, 12, 2);
    }
  if (i === 6) {
    // Frostel: ice crystal ears, frosty whiskers & crown shard
    poly(ink, 24, 18, 30, 3, 36, 18);
    poly("#7de0ff", 26, 17, 30, 6, 34, 17);
    poly("#fff", 28, 15, 30, 8, 31, 15);
    for (const s of [-1, 1]) {
      poly(ink, 30 + s * 14, 24, 30 + s * 25, 11, 30 + s * 22, 28);
      poly("#a8f1ff", 30 + s * 16, 23, 30 + s * 23, 14, 30 + s * 20, 26);
      r("#fff", 30 + s * 19, 36, 5, 1);
      r("#7de0ff", 30 + s * 20, 39, 4, 1);
    }
    shine(10, 18);
    shine(52, 46);
  }
  if (i === 7) {
    // Luminel: radiant feathered wings, golden sun crest & sparkles
    for (const s of [-1, 1]) {
      poly(ink, 30 + s * 16, 35, 30 + s * 30, 20, 30 + s * 29, 38, 30 + s * 18, 45);
      poly("#ffe478", 30 + s * 18, 34, 30 + s * 28, 23, 30 + s * 27, 36, 30 + s * 19, 42);
      poly("#fff9d6", 30 + s * 20, 33, 30 + s * 27, 25, 30 + s * 25, 34);
    }
    poly(ink, 23, 14, 30, 2, 37, 14, 30, 19);
    poly("#ffd84d", 25, 13, 30, 5, 35, 13, 30, 17);
    r("#fff", 29, 8, 2, 6);
    shine(9, 16);
    shine(53, 16);
  }
  // Stage 1 evolution crest & mantle
  if (evo >= 1) {
    for (const s of [-1, 1]) {
      poly(ink, 30 + s * 8, 17, 30 + s * 15, 5, 30 + s * 18, 18);
      poly(light, 30 + s * 10, 16, 30 + s * 14, 8, 30 + s * 16, 17);
    }
    r(ink, 19, 44, 22, 4);
    r(light, 20, 45, 20, 2);
  }
  // Stage 2 ultimate evolution radiant crown, halo & aurora sparkles
  if (evo >= 2) {
    for (let a = 0; a < 12; a++) {
      const ang = (a * Math.PI * 2) / 12;
      const hx = 30 + Math.cos(ang) * 23;
      const hy = 29 + Math.sin(ang) * 22;
      r(a % 2 ? light : "#ffe675", hx - 1, hy - 1, 2, 2);
    }
    poly(ink, 21, 10, 25, 2, 30, 7, 35, 2, 39, 10, 36, 15, 24, 15);
    poly("#ffdf63", 23, 9, 26, 4, 30, 9, 34, 4, 37, 9, 34, 13, 26, 13);
    r("#fff", 29, 6, 2, 4);
    shine(54, 12);
    shine(8, 12);
  }
  if (flip) {
    const a = paint(64, 64);
    const c = a.canvas.getContext("2d")!;
    c.translate(64, 0);
    c.scale(-1, 1);
    c.drawImage(canvas, 0, 0);
    return a.canvas;
  }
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
export function pickup(kind: 0 | 1 | 2 | 3, tier = 0) {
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
