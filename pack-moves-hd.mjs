// node pack-moves-hd.mjs <sources-dir>
// node pack-moves-hd.mjs --verify
// Packs dedicated per-move HD-2D pixel VFX sheets into lossless WebP atlases
// with chroma-key removal, spill cleanup, crisp alpha snapping, palette tightening,
// and seamless horizontal wrap for beam strips.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";

const manifestPath = "docs/move-vfx-hd.json";
const outRoot = "apps/web/public";
const args = process.argv.slice(2);

function decodeRgba(path) {
  const errors = [];
  const execOpts = { stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 * 1024 * 1024 };

  // 1. Python 3 + Pillow
  try {
    const pyDecode = `
import struct, sys
from PIL import Image
im = Image.open(sys.argv[1]).convert("RGBA")
w, h = im.size
sys.stdout.buffer.write(struct.pack("<II", w, h))
sys.stdout.buffer.write(im.tobytes())
`;
    const buf = execFileSync("python3", ["-c", pyDecode, path], execOpts);
    if (buf.length < 8) throw new Error(`Truncated output (${buf.length} bytes)`);
    const width = buf.readUInt32LE(0);
    const height = buf.readUInt32LE(4);
    const rgba = new Uint8Array(buf.buffer, buf.byteOffset + 8, buf.length - 8);
    if (rgba.length !== width * height * 4) {
      throw new Error(`RGBA byte length mismatch: ${rgba.length} != ${width * height * 4}`);
    }
    return { width, height, rgba, decoder: "pillow" };
  } catch (err) {
    errors.push(`pillow: ${err.message.trim()}`);
  }

  // 2. ImageMagick (magick, then convert)
  const magickCandidates = [
    { name: "magick", idCmd: "magick", idArgs: ["identify", "-format", "%w %h", path], decCmd: "magick", decArgs: [path, "-alpha", "on", "-depth", "8", "rgba:-"] },
    { name: "convert", idCmd: "identify", idArgs: ["-format", "%w %h", path], decCmd: "convert", decArgs: [path, "-alpha", "on", "-depth", "8", "rgba:-"] },
  ];
  for (const c of magickCandidates) {
    try {
      const dims = execFileSync(c.idCmd, c.idArgs, { stdio: ["ignore", "pipe", "pipe"], encoding: "utf8" }).trim().split(/\s+/).map(Number);
      const [width, height] = dims;
      if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) {
        throw new Error(`Invalid dimensions: ${dims.join(" ")}`);
      }
      const buf = execFileSync(c.decCmd, c.decArgs, execOpts);
      if (buf.length !== width * height * 4) {
        throw new Error(`RGBA byte length mismatch: ${buf.length} != ${width * height * 4}`);
      }
      return { width, height, rgba: new Uint8Array(buf.buffer, buf.byteOffset, buf.length), decoder: c.name };
    } catch (err) {
      errors.push(`${c.name}: ${err.message.trim()}`);
    }
  }

  // 3. dwebp (PAM output)
  try {
    const buf = execFileSync("dwebp", ["-pam", "-o", "-", path], execOpts);
    const marker = Buffer.from("ENDHDR\n", "ascii");
    const endHdr = buf.indexOf(marker);
    if (endHdr === -1) throw new Error("Missing PAM ENDHDR marker");
    const header = buf.subarray(0, endHdr).toString("ascii");
    const getField = (name) => {
      const m = header.match(new RegExp(`^${name}\\s+(\\d+)\\s*$`, "m"));
      return m ? Number(m[1]) : NaN;
    };
    const width = getField("WIDTH");
    const height = getField("HEIGHT");
    const depth = getField("DEPTH");
    const maxval = getField("MAXVAL");
    if (!Number.isInteger(width) || !Number.isInteger(height) || depth !== 4 || maxval !== 255) {
      throw new Error(`Unsupported PAM header: ${width}x${height} d=${depth} m=${maxval}`);
    }
    const dataStart = endHdr + marker.length;
    if (buf.length - dataStart !== width * height * 4) {
      throw new Error(`PAM payload length mismatch: ${buf.length - dataStart} != ${width * height * 4}`);
    }
    return {
      width,
      height,
      rgba: new Uint8Array(buf.buffer, buf.byteOffset + dataStart, width * height * 4),
      decoder: "dwebp",
    };
  } catch (err) {
    errors.push(`dwebp: ${err.message.trim()}`);
  }

  throw new Error(`No WebP decoder available for --verify:\n${errors.join("\n")}`);
}

if (args[0] === "--verify") {
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  const pageReports = [];
  let totalEmpty = 0;
  let totalBorder = 0;
  let totalChroma = 0;
  let decoderUsed = "";

  for (const [pageId, page] of Object.entries(manifest.pages)) {
    const filePath = join(outRoot, page.path.replace(/^\//, ""));
    if (!existsSync(filePath)) {
      throw new Error(`Missing HD VFX atlas page: ${filePath}`);
    }
    const { width, height, rgba, decoder } = decodeRgba(filePath);
    decoderUsed = decoder;
    const expectedW = page.cols * page.cellW;
    const expectedH = page.rows * page.cellH;
    if (width !== expectedW || height !== expectedH) {
      throw new Error(`Page ${pageId} dimension mismatch: got ${width}x${height}, expected ${expectedW}x${expectedH}`);
    }

    const isPolar = pageId === "polar";
    const isBeam = pageId === "beams";
    let emptyTiles = 0;
    let borderLeaks = 0;
    let chromaLeaks = 0;

    if (isPolar) {
      let minR = 255, maxR = 0, minG = 255, maxG = 0, minB = 255, maxB = 0;
      let seamDiff = 0;
      for (let y = 0; y < height; y++) {
        const idx0 = (y * width + 0) * 4;
        const idxE = (y * width + (width - 1)) * 4;
        seamDiff +=
          Math.abs(rgba[idx0] - rgba[idxE]) +
          Math.abs(rgba[idx0 + 1] - rgba[idxE + 1]) +
          Math.abs(rgba[idx0 + 2] - rgba[idxE + 2]);
        for (let x = 0; x < width; x++) {
          const idx = (y * width + x) * 4;
          const r = rgba[idx], g = rgba[idx + 1], b = rgba[idx + 2];
          if (r < minR) minR = r; if (r > maxR) maxR = r;
          if (g < minG) minG = g; if (g > maxG) maxG = g;
          if (b < minB) minB = b; if (b > maxB) maxB = b;
        }
      }
      const meanSeam = seamDiff / (height * 3);
      if (maxR - minR <= 120 || maxG - minG <= 120 || maxB - minB <= 120) {
        emptyTiles++;
        process.stderr.write(`Polar tile low variance: R=${maxR - minR} G=${maxG - minG} B=${maxB - minB}\n`);
      }
      if (meanSeam >= 25) {
        borderLeaks++;
        process.stderr.write(`Polar tile seam discontinuity: meanSeam=${meanSeam.toFixed(2)}\n`);
      }
      totalEmpty += emptyTiles;
      totalBorder += borderLeaks;
      pageReports.push({
        page: pageId,
        size: [width, height],
        cells: page.cols * page.rows,
        meanSeam: Number(meanSeam.toFixed(2)),
        emptyTiles,
        borderLeaks,
        chromaLeaks,
        bytes: readFileSync(filePath).length,
      });
      continue;
    }

    // Collect cells actively referenced by manifest entries
    const activeCells = [];
    if (isBeam) {
      for (const entry of manifest.entries) {
        if (entry.beam) {
          for (let r = 0; r < entry.beam.variants; r++) {
            activeCells.push({
              col: entry.beam.col,
              row: entry.beam.rowStart + r,
              key: entry.key,
              label: `${entry.name}:beam${r}`,
            });
          }
        }
      }
    } else {
      for (const entry of manifest.entries) {
        if (entry.page === pageId) {
          for (let f = 0; f < 8; f++) {
            activeCells.push({
              col: f,
              row: entry.row,
              key: entry.key,
              label: `${entry.name}:f${f}`,
            });
          }
        }
      }
    }

    for (const cell of activeCells) {
      const tx = cell.col * page.cellW;
      const ty = cell.row * page.cellH;
      let maxA = 0;
      let edgeA = 0;
      let chroma = 0;
      for (let y = 0; y < page.cellH; y++) {
        const isYEdge = y === 0 || y === page.cellH - 1;
        for (let x = 0; x < page.cellW; x++) {
          const idx = ((ty + y) * width + (tx + x)) * 4;
          const r = rgba[idx];
          const g = rgba[idx + 1];
          const b = rgba[idx + 2];
          const a = rgba[idx + 3];
          if (a > maxA) maxA = a;
          const isEdge = isBeam ? isYEdge : isYEdge || x === 0 || x === page.cellW - 1;
          if (isEdge && a > edgeA) edgeA = a;
          if (a > 128) {
            if (cell.key === "green" && g > Math.max(r, b) + 60 && g > 140) chroma++;
            if (cell.key === "magenta" && Math.min(r, b) > g + 60 && r > 140 && b > 140) chroma++;
          }
        }
      }
      if (maxA < 100) {
        emptyTiles++;
        process.stderr.write(`Empty HD tile: ${cell.label} (maxA=${maxA})\n`);
      }
      if (edgeA > 0) {
        borderLeaks++;
        process.stderr.write(`Border leak in HD tile: ${cell.label} (edgeA=${edgeA})\n`);
      }
      if (chroma > 0) {
        chromaLeaks++;
        process.stderr.write(`Chroma key leak in HD tile: ${cell.label} (count=${chroma})\n`);
      }
    }

    totalEmpty += emptyTiles;
    totalBorder += borderLeaks;
    totalChroma += chromaLeaks;
    pageReports.push({
      page: pageId,
      size: [width, height],
      cells: activeCells.length,
      emptyTiles,
      borderLeaks,
      chromaLeaks,
      bytes: readFileSync(filePath).length,
    });
  }

  process.stdout.write(
    JSON.stringify({
      version: manifest.version,
      entries: manifest.entries.length,
      emptyTiles: totalEmpty,
      borderLeaks: totalBorder,
      chromaLeaks: totalChroma,
      decoder: decoderUsed,
      pages: pageReports,
    }) + "\n",
  );
  if (totalEmpty > 0 || totalBorder > 0 || totalChroma > 0) {
    process.exit(1);
  }
  process.exit(0);
}

const srcDir = args[0];
if (!srcDir) {
  throw new Error("Usage: node pack-moves-hd.mjs <sources-dir> | --verify");
}

// Phase 1 HD-2D prototype manifest specification
const spec = {
  version: 2,
  generator: "image_gen_hd2d_per_move+polar_procedural",
  pages: {
    sq128: { path: "/vfx/vfx-hd-128.webp", cellW: 128, cellH: 128, cols: 8, rows: 1 },
    sq256: { path: "/vfx/vfx-hd-256.webp", cellW: 256, cellH: 256, cols: 8, rows: 5 },
    beams: { path: "/vfx/vfx-hd-beams.webp", cellW: 512, cellH: 128, cols: 2, rows: 3 },
    polar: { path: "/vfx/vfx-hd-polar.webp", cellW: 256, cellH: 64, cols: 1, rows: 2 },
  },
  entries: [
    {
      id: 0,
      levels: [1, 2],
      name: "Flame Orbit",
      page: "sq128",
      row: 0,
      source: "hd_flame_orbit_base.jpg",
      key: "magenta",
      projection: "billboard",
      anchor: [0.5, 0.5],
      yOffset: 0.55,
      scale: 1.08,
      spin: 0,
      motionFrames: [2, 3, 4, 3],
      chargeFrames: [0, 1],
      impactFrames: [5, 6, 7],
      colors: 48,
      pixelMargin: 3,
      layer: "world",
      featherRight: false,
      paletteBias: "warm",
    },
    {
      id: 0,
      levels: [6],
      name: "Solar Corona",
      page: "sq256",
      row: 0,
      source: "hd_flame_orbit_evo.jpg",
      key: "magenta",
      projection: "billboard",
      anchor: [0.5, 0.5],
      yOffset: 0.62,
      scale: 1.24,
      spin: 2.8,
      motionFrames: [2, 3, 4, 3],
      chargeFrames: [0, 1],
      impactFrames: [5, 6, 7],
      colors: 56,
      pixelMargin: 6,
      layer: "world",
      featherRight: false,
      paletteBias: "warm",
    },
    {
      id: 1,
      levels: [1, 2, 3, 4, 5, 6],
      name: "Tide Nova",
      page: "polar",
      row: 0,
      projection: "polar_ring",
      polarStyle: "water_ripple",
      pixelDensity: 32,
      anchor: [0.5, 0.5],
      yOffset: 0.075,
      scale: 1.0,
      spin: 1.4,
      layer: "ground",
    },
    {
      id: 3,
      levels: [1, 2, 3, 4, 5, 6],
      name: "Thunder Call",
      page: "sq256",
      row: 1,
      source: "hd_thunder_call.jpg",
      key: "magenta",
      projection: "vertical_pillar",
      anchor: [0.5, 0.94],
      yOffset: 0.06,
      scale: 1.0,
      spin: 0,
      motionFrames: [2, 3, 4, 3],
      chargeFrames: [0, 1],
      impactFrames: [2, 3, 4, 5, 6, 7],
      colors: 48,
      pixelMargin: 4,
      layer: "world",
      featherRight: false,
      paletteBias: "cool",
    },
    {
      id: 9,
      levels: [1, 2, 3, 4, 5, 6],
      name: "Crescent Cleave",
      page: "sq256",
      row: 2,
      source: "hd_crescent_cleave.jpg",
      key: "magenta",
      projection: "ground_arc",
      anchor: [0.5, 0.5],
      yOffset: 0.34,
      scale: 1.18,
      spin: 0,
      motionFrames: [2, 3, 4, 3],
      chargeFrames: [0, 1],
      impactFrames: [2, 3, 4, 5, 6, 7],
      colors: 48,
      pixelMargin: 6,
      layer: "ground",
      featherRight: false,
      paletteBias: "cool",
    },
    {
      id: 8,
      levels: [1, 2, 3, 4, 5, 6],
      name: "Solar Beam",
      page: "sq256",
      row: 3,
      source: "hd_solar_beam_caps.jpg",
      key: "magenta",
      projection: "beam_3part",
      anchor: [0.5, 0.5],
      yOffset: 0.44,
      scale: 1.0,
      spin: 0,
      chargeFrames: [0, 1],
      muzzleFrames: [2, 4],
      impactFrames: [5, 6, 7],
      colors: 56,
      pixelMargin: 5,
      layer: "world",
      featherRight: true,
      paletteBias: "warm",
      beam: {
        col: 0,
        rowStart: 0,
        variants: 3,
        source: "hd_solar_beam_strip.jpg",
        scrollSpeed: 2.2,
        heightRatio: 2.25,
      },
    },
    {
      id: 92,
      levels: [1],
      name: "Boss III · Cross laser",
      page: "sq256",
      row: 4,
      source: "hd_boss_laser_caps.jpg",
      key: "green",
      projection: "beam_3part",
      anchor: [0.5, 0.5],
      yOffset: 0.48,
      scale: 1.0,
      spin: 0,
      chargeFrames: [0, 1],
      muzzleFrames: [2, 4],
      impactFrames: [5, 6, 7],
      colors: 56,
      pixelMargin: 5,
      layer: "world",
      featherRight: true,
      paletteBias: "warm",
      beam: {
        col: 1,
        rowStart: 0,
        variants: 3,
        source: "hd_boss_laser_strip.jpg",
        scrollSpeed: 3.1,
        heightRatio: 2.45,
      },
    },
  ],
};

mkdirSync(join(outRoot, "vfx"), { recursive: true });

// Record source SHA-256 hashes
for (const entry of spec.entries) {
  if (entry.source) {
    const full = join(srcDir, entry.source);
    entry.sha256 = createHash("sha256").update(readFileSync(full)).digest("hex");
  }
  if (entry.beam) {
    const bFull = join(srcDir, entry.beam.source);
    entry.beam.sha256 = createHash("sha256").update(readFileSync(bFull)).digest("hex");
  }
}

const pyPack = `
import json, math, os, sys
from collections import deque
from PIL import Image

spec = json.loads(sys.argv[1])
src_dir = sys.argv[2]
out_root = sys.argv[3]

def key_image(path, key_kind, palette_bias):
    im = Image.open(path).convert("RGB")
    w, h = im.size
    px = im.load()
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    opx = out.load()

    # Pass 1: Remove pure chroma-key background (handles outer bg + enclosed ring holes)
    for y in range(h):
        for x in range(w):
            r, g, b = px[x, y]
            if key_kind == "magenta":
                excess = min(r, b) - g
                is_core = excess > 72 and r > 115 and b > 115
                is_dark_fringe = excess > 48 and min(r, b) > 95 and g < 85
            else:
                excess = g - max(r, b)
                is_core = excess > 72 and g > 115
                is_dark_fringe = excess > 48 and g > 95 and max(r, b) < 85
            if is_core or is_dark_fringe:
                opx[x, y] = (0, 0, 0, 0)
            else:
                opx[x, y] = (r, g, b, 255)

    # Pass 2: 3-iteration edge de-spill & halo cleanup around transparent neighbors
    for it in range(3):
        to_clear = []
        to_despill = []
        for y in range(h):
            for x in range(w):
                r, g, b, a = opx[x, y]
                if a == 0:
                    continue
                adj_bg = False
                for dy, dx in ((-1,0),(1,0),(0,-1),(0,1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < w and 0 <= ny < h and opx[nx, ny][3] == 0:
                        adj_bg = True
                        break
                if not adj_bg:
                    continue
                if key_kind == "magenta":
                    excess = min(r, b) - g
                    if excess > 32 and (g < 110 or it == 0):
                        # Remove JPEG magenta halo around outlines
                        to_clear.append((x, y))
                    elif excess > 14:
                        cap = g + 12
                        nr = min(r, cap) if palette_bias == "cool" else r
                        nb = min(b, cap)
                        # If warm sprite, pull strong blue-magenta tint down cleanly
                        if palette_bias == "warm" and b > g + 14:
                            nb = min(b, g + 10)
                        if nr < r or nb < b:
                            # Pull towards darker outline tone if near shadow
                            to_despill.append((x, y, nr, g, nb, 255))
                    elif palette_bias == "warm" and b > g + 22 and b > 70 and r > 70:
                        to_despill.append((x, y, r, g, g + 12, 255))
                else:
                    excess = g - max(r, b)
                    if excess > 28 and (max(r, b) < 105 or it == 0):
                        to_clear.append((x, y))
                    elif excess > 8:
                        to_despill.append((x, y, r, min(g, max(r, b)), b, 255))
        for x, y in to_clear:
            opx[x, y] = (0, 0, 0, 0)
        for x, y, r, g, b, a in to_despill:
            opx[x, y] = (r, g, b, a)

    # Pass 3: Remove isolated 1-2px magenta/green JPEG speck islands anywhere inside
    for y in range(h):
        for x in range(w):
            r, g, b, a = opx[x, y]
            if a == 0:
                continue
            if key_kind == "magenta" and b > g + 28 and r > g + 28 and min(r, b) > 100:
                opx[x, y] = (0, 0, 0, 0)
            elif key_kind == "green" and g > max(r, b) + 28 and g > 100:
                opx[x, y] = (0, 0, 0, 0)

    return out

def find_grid_bands(im, expected_count, axis, min_fg=4):
    w, h = im.size
    a = im.getchannel("A")
    if axis == "y":
        means = list(a.resize((1, h), Image.Resampling.BOX).getdata())
        counts = [m * w / 255.0 for m in means]
        length = h
    else:
        means = list(a.resize((w, 1), Image.Resampling.BOX).getdata())
        counts = [m * h / 255.0 for m in means]
        length = w

    edges = [0]
    for k in range(1, expected_count):
        target = length * k / float(expected_count)
        lo = max(1, int(length * (k - 0.25) / expected_count))
        hi = min(length - 1, int(length * (k + 0.25) / expected_count))
        best_i = round(target)
        best_score = float("inf")
        for i in range(lo, hi + 1):
            score = counts[i] * 20.0 + abs(i - target) * 0.08
            if score < best_score:
                best_score = score
                best_i = i
        edges.append(best_i)
    edges.append(length)
    return edges

def find_tight_y_bands(im, expected=3, min_fg=8):
    w, h = im.size
    a = im.getchannel("A")
    means = list(a.resize((1, h), Image.Resampling.BOX).getdata())
    counts = [m * w / 255.0 for m in means]
    bands = []
    in_b = False
    start = 0
    for y, c in enumerate(counts):
        if c >= min_fg and not in_b:
            in_b = True
            start = y
        elif c < min_fg and in_b:
            in_b = False
            if y - start > 24:
                bands.append((start, y - 1))
    if in_b and h - start > 24:
        bands.append((start, h - 1))
    assert len(bands) == expected, f"Expected {expected} beam bands, got {bands}"
    return bands

def snap_and_quantize(tile_img, n_colors, clear_border=True, clear_x=True, preserve_rgb_key=None):
    w, h = tile_img.size
    px = tile_img.load()
    # Hard-snap alpha edges to crisp pixel art (zero muddy fringe)
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a < 96:
                px[x, y] = (0, 0, 0, 0)
            else:
                px[x, y] = (r, g, b, 255)

    # Clear transparent margin guard
    if clear_border:
        for x in range(w):
            px[x, 0] = (0, 0, 0, 0)
            px[x, h - 1] = (0, 0, 0, 0)
            if h > 3:
                px[x, 1] = (0, 0, 0, 0)
                px[x, h - 2] = (0, 0, 0, 0)
    if clear_x:
        for y in range(h):
            px[0, y] = (0, 0, 0, 0)
            px[w - 1, y] = (0, 0, 0, 0)
            if w > 3:
                px[1, y] = (0, 0, 0, 0)
                px[w - 2, y] = (0, 0, 0, 0)

    # Adaptive color quantization ONLY on opaque foreground pixels (zero alpha contamination, no dithering)
    opaque_rgb = []
    coords = []
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 255:
                # Keep pure hot white cores crisp
                if r > 246 and g > 244 and b > 228:
                    continue
                opaque_rgb.append((r, g, b))
                coords.append((x, y))
    if len(opaque_rgb) > n_colors:
        strip = Image.new("RGB", (len(opaque_rgb), 1))
        strip.putdata(opaque_rgb)
        qstrip = strip.quantize(colors=n_colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert("RGB")
        qdata = list(qstrip.getdata())
        for (x, y), (r, g, b) in zip(coords, qdata):
            px[x, y] = (r, g, b, 255)

    # Zero RGB wherever alpha == 0
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0:
                px[x, y] = (0, 0, 0, 0)
    return tile_img

def make_horizontal_seamless(strip_img, overlap=48):
    w, h = strip_img.size
    px = strip_img.load()
    out = strip_img.copy()
    opx = out.load()
    # Cross-fade a half-shifted copy across a seam window centered at x=0/w
    for x in range(w):
        # Distance from nearest edge
        d = min(x, w - 1 - x)
        if d < overlap:
            t = d / float(overlap) # 0 at edge, 1 at interior
            # Smoothstep
            s = t * t * (3.0 - 2.0 * t)
            mx = (x + w // 2) % w
            for y in range(h):
                r1, g1, b1, a1 = px[x, y]
                r2, g2, b2, a2 = px[mx, y]
                # Edge converges cleanly to center-shifted sample
                wa = s * a1 + (1.0 - s) * a2
                if wa < 64:
                    opx[x, y] = (0, 0, 0, 0)
                else:
                    # Premultiplied blend
                    w1 = s * a1
                    w2 = (1.0 - s) * a2
                    denom = max(1.0, w1 + w2)
                    nr = int(round((r1 * w1 + r2 * w2) / denom))
                    ng = int(round((g1 * w1 + g2 * w2) / denom))
                    nb = int(round((b1 * w1 + b2 * w2) / denom))
                    opx[x, y] = (nr, ng, nb, 255)
    return out

def feather_right_edge(cell_img, width_px=22):
    w, h = cell_img.size
    px = cell_img.load()
    for x in range(max(0, w - width_px), w):
        t = (w - 1 - x) / float(width_px)
        # Keep slight taper so clipped right beam exit never reads as a blunt vertical chop
        for y in range(h):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            if t < 0.08:
                px[x, y] = (0, 0, 0, 0)
            elif t < 0.45 and ((x + y) % 2 == 0):
                px[x, y] = (0, 0, 0, 0)
    return cell_img

def generate_polar_atlas(width=256, row_h=64):
    """Generates a compact 256x128 mathematically seamless (periodic) RGBA polar pattern atlas.
    Row 0 (water_wave_strip):
      R = organic multi-octave wave crest heightfield (periodic in x)
      G = crisp foam cluster & spray mask (periodic in x)
      B = radial current streaks (periodic in x)
      A = 255
    Row 1 (water_caustic_strip):
      R = periodic Worley/Voronoi caustic ridge network (periodic in x & y)
      G = offset secondary caustic + swirl ridge layer (periodic in x & y)
      B = crisp droplet/sparkle hash clusters (periodic in x & y)
      A = 255
    """
    import random
    out = Image.new("RGBA", (width, row_h * 2), (0, 0, 0, 255))
    px = out.load()

    def clamp_u8(v):
        return max(0, min(255, int(round(v * 255.0))))

    def hash2(ix, iy, seed):
        n = (ix * 374761393 + iy * 668265263 + seed * 1442695041) & 0xFFFFFFFF
        n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
        return ((n ^ (n >> 16)) & 0xFFFF) / 65535.0

    def periodic_fbm_x(u, v, seed=1):
        val = 0.0
        amp = 0.52
        norm = 0.0
        for freq_x, freq_y in ((4, 2), (8, 3), (16, 5), (32, 8)):
            fx = u * freq_x
            fy = v * freq_y
            ix0 = int(math.floor(fx))
            iy0 = int(math.floor(fy))
            tx = fx - ix0
            ty = fy - iy0
            sx = tx * tx * (3.0 - 2.0 * tx)
            sy = ty * ty * (3.0 - 2.0 * ty)
            ix1 = (ix0 + 1) % freq_x
            ix0 = ix0 % freq_x
            iy1 = (iy0 + 1) % freq_y
            iy0 = iy0 % freq_y
            n00 = hash2(ix0, iy0, seed + freq_x)
            n10 = hash2(ix1, iy0, seed + freq_x)
            n01 = hash2(ix0, iy1, seed + freq_x)
            n11 = hash2(ix1, iy1, seed + freq_x)
            nx0 = n00 + (n10 - n00) * sx
            nx1 = n01 + (n11 - n01) * sx
            val += (nx0 + (nx1 - nx0) * sy) * amp
            norm += amp
            amp *= 0.5
        return val / max(1e-6, norm)

    def worley_periodic(u, v, cells_x, cells_y, seed):
        px_c = u * cells_x
        py_c = v * cells_y
        ix = int(math.floor(px_c))
        iy = int(math.floor(py_c))
        d1 = 9.0
        d2 = 9.0
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                cx = (ix + dx) % cells_x
                cy = (iy + dy) % cells_y
                ox = hash2(cx, cy, seed)
                oy = hash2(cx, cy, seed + 17)
                fx = (ix + dx + ox) - px_c
                fy = (iy + dy + oy) - py_c
                d = math.sqrt(fx * fx + fy * fy)
                if d < d1:
                    d2 = d1
                    d1 = d
                elif d < d2:
                    d2 = d
        # Bright ridge along cell borders (classic water caustics)
        edge = max(0.0, 1.0 - min(1.0, (d2 - d1) * 3.1))
        return edge * edge

    # Row 0: wave crest heightfield (R), crisp foam clusters (G), radial streaks (B)
    for y in range(row_h):
        v = y / float(row_h)
        for x in range(width):
            u = x / float(width)
            ang = u * math.pi * 2.0
            # Multi-harmonic crest profile guarantees silky smooth wrap + jagged pixel ridges
            lobe = (
                0.50
                + 0.22 * math.sin(ang * 5.0 + 0.4)
                + 0.14 * math.sin(ang * 11.0 - 1.1)
                + 0.08 * math.sin(ang * 19.0 + 2.2)
            )
            turb = periodic_fbm_x(u, v, seed=11)
            crest = max(0.0, min(1.0, lobe * 0.62 + turb * 0.48 - 0.05))
            # Crisp foamy froth ridge + droplet spray clusters
            f_noise = periodic_fbm_x(u, v * 1.4, seed=29)
            w_edge = worley_periodic(u, v, 12, 4, seed=43)
            foam = max(0.0, min(1.0, (f_noise - 0.28) * 1.65 + w_edge * 0.45))
            # Radial current streaks (high frequency in angle, stretched across v)
            s_noise = periodic_fbm_x(u, v * 0.35, seed=71)
            streak = max(0.0, min(1.0, (math.sin(ang * 18.0 + s_noise * 5.0) * 0.5 + 0.5) * 0.6 + s_noise * 0.45))
            px[x, y] = (clamp_u8(crest), clamp_u8(foam), clamp_u8(streak), 255)

    # Row 1: periodic Worley caustic web (R), offset secondary caustics (G), crisp sparkle mask (B)
    for y in range(row_h):
        v = y / float(row_h)
        for x in range(width):
            u = x / float(width)
            c1 = worley_periodic(u, v, 10, 4, seed=101)
            c2 = worley_periodic((u + 0.37) % 1.0, (v + 0.29) % 1.0, 14, 5, seed=131)
            sp = periodic_fbm_x(u, v, seed=173)
            # Sharpen sparkling pixel droplets
            dot = hash2(x, y, 211)
            spark = max(0.0, min(1.0, (sp - 0.45) * 2.2 + (0.65 if dot > 0.94 else 0.0)))
            px[x, row_h + y] = (clamp_u8(c1), clamp_u8(c2), clamp_u8(spark), 255)

    return out

# Build atlas canvases
canvases = {}
for pid, pinfo in spec["pages"].items():
    if pid == "polar":
        canvases[pid] = generate_polar_atlas(pinfo["cellW"], pinfo["cellH"])
    else:
        canvases[pid] = Image.new("RGBA", (pinfo["cols"] * pinfo["cellW"], pinfo["rows"] * pinfo["cellH"]), (0, 0, 0, 0))

stats = {"pages": {}, "entries": []}

for entry in spec["entries"]:
    pid = entry["page"]
    if pid == "polar":
        stats["entries"].append({
            "name": entry["name"],
            "page": pid,
            "row": entry["row"],
            "projection": entry["projection"],
            "pixelDensity": entry.get("pixelDensity", 32),
        })
        continue
    pinfo = spec["pages"][pid]
    cell = pinfo["cellW"]
    margin = entry["pixelMargin"]
    inner = cell - margin * 2
    src_path = os.path.join(src_dir, entry["source"])
    keyed = key_image(src_path, entry["key"], entry["paletteBias"])
    ys = find_grid_bands(keyed, 2, "y")

    # Gather raw cells + bounding boxes
    cells = []
    max_span = 1
    for r_i in range(2):
        y0, y1 = ys[r_i], ys[r_i + 1]
        band = keyed.crop((0, y0, keyed.size[0], y1))
        xs = find_grid_bands(band, 4, "x")
        for c_i in range(4):
            x0, x1 = xs[c_i], xs[c_i + 1]
            c_img = band.crop((x0, 0, x1, y1 - y0))
            if entry["featherRight"] and r_i == 0 and c_i == 3:
                c_img = feather_right_edge(c_img, 36)
            bbox = c_img.getchannel("A").getbbox()
            if bbox is None:
                raise RuntimeError(f"Empty frame in {entry['name']} r={r_i} c={c_i}")
            bw = bbox[2] - bbox[0]
            bh = bbox[3] - bbox[1]
            max_span = max(max_span, bw, bh)
            cells.append((c_img, bbox, (x1 - x0, y1 - y0)))

    # Shared scale across all 8 frames preserves true size progression (charge -> peak -> burst)!
    base_scale = inner / float(max_span)
    entry_stats = {"name": entry["name"], "page": pid, "row": entry["row"], "maxSpan": max_span, "frames": []}

    for f_idx, (c_img, bbox, (cw, ch)) in enumerate(cells):
        bw = bbox[2] - bbox[0]
        bh = bbox[3] - bbox[1]
        # Crop to bbox with small symmetric breathing room
        cropped = c_img.crop(bbox)
        nw = max(1, round(bw * base_scale))
        nh = max(1, round(bh * base_scale))
        # Clamp strictly within inner
        if nw > inner or nh > inner:
            s = inner / float(max(nw, nh))
            nw = max(1, round(nw * s))
            nh = max(1, round(nh * s))

        # Downsample in premultiplied RGBa space for clean colors, then crisp-snap alpha & palette
        pm = cropped.convert("RGBa").resize((nw, nh), Image.Resampling.BOX).convert("RGBA")
        tile = Image.new("RGBA", (cell, cell), (0, 0, 0, 0))

        # Anchor placement: vertical_pillar aligns bottom of bolt near bottom margin!
        if entry["projection"] == "vertical_pillar":
            px_pos = (cell - nw) // 2
            py_pos = cell - margin - nh
        else:
            px_pos = (cell - nw) // 2
            py_pos = (cell - nh) // 2
        tile.paste(pm, (px_pos, py_pos))
        tile = snap_and_quantize(tile, entry["colors"], clear_border=True, clear_x=True)

        canvases[pid].paste(tile, (f_idx * cell, entry["row"] * cell))
        entry_stats["frames"].append([nw, nh])

    # Pack beam strips if present
    if "beam" in entry:
        binfo = entry["beam"]
        bp = spec["pages"]["beams"]
        bw_cell, bh_cell = bp["cellW"], bp["cellH"]
        b_src = os.path.join(src_dir, binfo["source"])
        b_keyed = key_image(b_src, entry["key"], entry["paletteBias"])
        bands = find_tight_y_bands(b_keyed, binfo["variants"])
        for v_i, (y0, y1) in enumerate(bands):
            pad_y = 6
            cy0 = max(0, y0 - pad_y)
            cy1 = min(b_keyed.size[1], y1 + pad_y + 1)
            band = b_keyed.crop((0, cy0, b_keyed.size[0], cy1))
            inner_h = bh_cell - 12
            # Resize full width to 512, preserving clean top/bottom transparent border
            pm = band.convert("RGBa").resize((bw_cell, inner_h), Image.Resampling.BOX).convert("RGBA")
            pm = make_horizontal_seamless(pm, overlap=56)
            tile = Image.new("RGBA", (bw_cell, bh_cell), (0, 0, 0, 0))
            tile.paste(pm, (0, 6))
            tile = snap_and_quantize(tile, entry["colors"], clear_border=True, clear_x=False)
            canvases["beams"].paste(tile, (binfo["col"] * bw_cell, (binfo["rowStart"] + v_i) * bh_cell))
        entry_stats["beamBands"] = bands

    stats["entries"].append(entry_stats)

for pid, canvas in canvases.items():
    out_path = os.path.join(out_root, spec["pages"][pid]["path"].lstrip("/"))
    canvas.save(out_path, format="WEBP", lossless=True, quality=100, method=6)
    stats["pages"][pid] = {"size": list(canvas.size), "bytes": os.path.getsize(out_path)}

print(json.dumps(stats, indent=2))
`;

const result = execFileSync("python3", ["-c", pyPack, JSON.stringify(spec), srcDir, outRoot], {
  encoding: "utf8",
  maxBuffer: 16 * 1024 * 1024,
});
writeFileSync(manifestPath, JSON.stringify(spec, null, 2) + "\n");
process.stdout.write(result);
