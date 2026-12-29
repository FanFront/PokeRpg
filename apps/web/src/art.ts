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
export function spirit(i: number) {
  const { canvas, rect: r, oval: o } = paint(32, 32);
  const d = "#2a203c",
    c = db.species[i].color,
    b = ["#b83b32", "#3177ba", "#408252", "#dc741f", "#965039", "#7653ba"][i],
    w = "#fff1c4";
  function gem(x: number, y: number, a: number, h: number, color = c) {
    o(d, x, y, a, h);
    o(color, x, y, a - 1, h - 1);
  }
  if (i === 0) {
    gem(25, 20, 5, 7, b);
    gem(27, 14, 3, 6, "#ffd457");
  }
  if (i === 1) {
    gem(26, 22, 4, 5);
    gem(28, 17, 3, 4, w);
    gem(15, 8, 3, 6);
  }
  if (i === 2) {
    gem(12, 8, 5, 6);
    gem(20, 7, 5, 5);
    gem(16, 6, 3, 5, "#ffe974");
  }
  if (i === 5 || i === 1)
    for (const x of [4, 27]) {
      gem(x, 14, 4, 6);
      r(w, x - 1, 12, 3, 2);
    }
  if ([0, 3, 5].includes(i))
    for (const x of [8, 23]) {
      let h = i == 3 ? 8 : 5;
      gem(x, 9, 4, h);
      o(b, x, 10, 2, h - 2);
      if (i == 3) r(d, x - 2, 3, 5, 3);
    }
  gem(15, 23, 9, 7, b);
  o(w, 15, 24, 5, 4);
  for (let x of [9, 21]) gem(x, 28, 4, 2, c);
  gem(15, 16, 11, i == 4 ? 9 : 8);
  if (i == 4) {
    r(d, 5, 9, 21, 9);
    r(c, 6, 10, 19, 9);
    r(b, 9, 8, 6, 4);
    r(w, 11, 8, 4);
  }
  if (i != 4) o(w, 15, 20, 7, 3);
  for (let x of [10, 20]) {
    r(d, x - 1, 14, 3, 5);
    r("#fff", x - 1, 14, 2, 2);
    r("#f17860", x - 2, 19, 3);
  }
  r(d, 14, 19, 3);
  r(d, 15, 20);
  r("#ffffffa0", 11, 10, 5, 2);
  r("#ffffffa0", 9, 11, 2, 2);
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
  const rand = noise(8),
    { canvas, rect: r, oval: o } = paint(32, 32);
  if (id == "tree" || id == "gold") {
    let cols =
      id == "tree"
        ? ["#174745", "#226047", "#397e48", "#65a044", "#a7c951"]
        : ["#733f35", "#b64c2b", "#de7133", "#f6a634", "#ffd566"];
    r("#442638", 12, 16, 8, 16);
    r("#8a4938", 14, 20, 4, 12);
    r("#cf8051", 14, 25, 1, 6);
    for (let [x, y, a] of [
      [15, 17, 10],
      [8, 15, 8],
      [23, 14, 8],
      [13, 10, 9],
      [19, 8, 8],
      [10, 7, 6],
    ]) {
      o(cols[0], x, y, a, a - 1);
      o(cols[1], x, y - 1, a - 1, a - 2);
      for (let n = 0; n < 55; n++) {
        let u = rand() * 2 - 1,
          v = rand() * 2 - 1;
        if (u * u + v * v > 0.82) continue;
        let k = Math.min(
          4,
          Math.max(1, Math.floor(2.6 - u - v * 1.4 + rand())),
        );
        r(cols[k], x + u * a - 1, y + v * a - 2, 3, 2);
        r(cols[k], x + u * a, y + v * a - 3, 2);
      }
    }
    return canvas;
  }
  if (id == "flowers" || id == "bush") {
    for (let i = 0; i < 44; i++) {
      let x = rand() * 31,
        y = 32 - rand() * (id == "bush" ? 19 : 9);
      r("#387437", x, y, 2, 9);
      r("#c3d956", x, y, 1, 5);
      if (i % 4 == 0 && id == "flowers") {
        o(i % 8 ? "#fffce0" : "#ff937a", Math.round(x), Math.round(y), 2, 1);
        r("#ffc434", x, y);
      }
    }
    return canvas;
  }
  const colors: Record<string, string[]> = {
    grass: ["#92bf55", "#aacd61", "#70a548"],
    road: ["#e7bc80", "#f8d598", "#c79363"],
    brick: ["#906048", "#ab7961", "#67453c"],
    roof: ["#bd4432", "#eb7342", "#852b2e"],
    blue: ["#316484", "#58959e", "#263c62"],
    floor: ["#a46544", "#d08c59", "#763f39"],
    wall: ["#ffe3ad", "#f8cc89", "#bf8156"],
  };
  let [base, light, deep] = colors[id];
  r(base, 0, 0, 32, 32);
  if (["grass", "road", "wall"].includes(id)) {
    for (let i = 0; i < 86; i++)
      r(
        rand() < 0.5 ? light : deep,
        rand() * 32,
        rand() * 32,
        rand() < 0.4 ? 2 : 1,
      );
  } else {
    for (let y = 0; y < 32; y += 4)
      for (let x = -(y % 8); x < 32; x += id == "floor" ? 16 : 8) {
        r(deep, x, y, 16, 1);
        r(deep, x, y, 1, 4);
        r(light, x + 1, y + 1, 5, 1);
        r(light, x + rand() * 7, y + 2, 2);
      }
  }
  return canvas;
}
