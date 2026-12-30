// node pack-moves-hd.mjs <sources-dir>
// node pack-moves-hd.mjs --verify
// Packs dedicated per-move HD-2D pixel VFX sheets + 4-row seamless polar utility atlas
// into lossless WebP atlases (every page strictly <= 2048x2048) and writes docs/move-vfx-hd.json (v3).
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
    if (width > 2048 || height > 2048) {
      throw new Error(`Page ${pageId} exceeds 2048x2048 texture cap: ${width}x${height}`);
    }

    const isPolar = pageId === "polar";
    const isBeam = pageId === "beams";
    let emptyTiles = 0;
    let borderLeaks = 0;
    let chromaLeaks = 0;

    if (isPolar) {
      let seamDiff = 0;
      let maxMeanSeam = 0;
      for (let row = 0; row < page.rows; row++) {
        let minR = 255, maxR = 0, minG = 255, maxG = 0, minB = 255, maxB = 0;
        let rowSeam = 0;
        const y0 = row * page.cellH;
        for (let y = y0; y < y0 + page.cellH; y++) {
          const idx0 = (y * width + 0) * 4;
          const idxE = (y * width + (width - 1)) * 4;
          rowSeam +=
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
        const meanSeam = rowSeam / (page.cellH * 3);
        if (meanSeam > maxMeanSeam) maxMeanSeam = meanSeam;
        seamDiff += rowSeam;
        if (maxR - minR <= 100 || maxG - minG <= 100 || maxB - minB <= 100) {
          emptyTiles++;
          process.stderr.write(`Polar row ${row} low variance: R=${maxR - minR} G=${maxG - minG} B=${maxB - minB}\n`);
        }
        if (meanSeam >= 25) {
          borderLeaks++;
          process.stderr.write(`Polar row ${row} seam discontinuity: meanSeam=${meanSeam.toFixed(2)}\n`);
        }
      }
      totalEmpty += emptyTiles;
      totalBorder += borderLeaks;
      pageReports.push({
        page: pageId,
        size: [width, height],
        cells: page.cols * page.rows,
        meanSeam: Number((seamDiff / (height * 3)).toFixed(2)),
        maxRowSeam: Number(maxMeanSeam.toFixed(2)),
        emptyTiles,
        borderLeaks,
        chromaLeaks,
        bytes: readFileSync(filePath).length,
      });
      continue;
    }

    const activeCells = [];
    if (isBeam) {
      for (const bs of manifest.beamSheets) {
        for (let r = 0; r < bs.variants; r++) {
          activeCells.push({ col: bs.col, row: bs.rowStart + r, key: bs.key, label: `${bs.name}:v${r}` });
        }
      }
    } else {
      for (const s of manifest.sheets) {
        if (s.page === pageId) {
          for (let f = 0; f < 8; f++) {
            activeCells.push({ col: f, row: s.row, key: s.key, label: `${s.name}:f${f}` });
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
          const r = rgba[idx], g = rgba[idx + 1], b = rgba[idx + 2], a = rgba[idx + 3];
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
      sheets: manifest.sheets.length,
      beamSheets: manifest.beamSheets.length,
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

// Helper constructors for compact, consistent v4 move entries (100% coverage of IDs 0..96)
const allLv = [1, 2, 3, 4, 5, 6];
const allSp = [1, 2, 3];
const polar = (style, yOffset = 0.075, radiusScale = 1.0) => ({ style, yOffset, radiusScale });
const beamSolar = (palette, scrollSpeed = 2.2, heightRatio = 2.25) => ({
  col: 0,
  rowStart: 0,
  variants: 3,
  scrollSpeed,
  heightRatio,
  palette,
  capPage: "sq256",
  capRow: 4,
  chargeFrames: [0, 1],
  muzzleFrames: [2, 4],
  impactFrames: [5, 6, 7],
});
const beamJagged = (palette, scrollSpeed = 3.2, heightRatio = 2.45, hostile = false) => ({
  col: 1,
  rowStart: 0,
  variants: 3,
  scrollSpeed,
  heightRatio,
  palette,
  capPage: "sq256",
  capRow: hostile ? 5 : 4,
  chargeFrames: [0, 1],
  muzzleFrames: [2, 4],
  impactFrames: [5, 6, 7],
});
const shot128 = (row, yOffset = 0.52, scale = 1.08, spin = 0) => ({
  page: "sq128",
  row,
  yOffset,
  scale,
  spin,
  chargeFrames: [0, 1],
  motionFrames: [2, 3, 4, 3],
  impactFrames: [5, 6, 7],
});
const shot256 = (row, yOffset = 0.6, scale = 1.24, spin = 0) => ({
  page: "sq256",
  row,
  yOffset,
  scale,
  spin,
  chargeFrames: [0, 1],
  motionFrames: [2, 3, 4, 3],
  impactFrames: [5, 6, 7],
});
const shot256b = (row, yOffset = 0.6, scale = 1.24, spin = 0) => ({
  page: "sq256b",
  row,
  yOffset,
  scale,
  spin,
  chargeFrames: [0, 1],
  motionFrames: [2, 3, 4, 3],
  impactFrames: [5, 6, 7],
});
const makeArc = (page, row, yOffset = 0.34, scale = 1.18, spin = 0) => ({
  page,
  row,
  yOffset,
  scale,
  spin,
  chargeFrames: [0, 1],
  motionFrames: [2, 3, 4, 3],
  impactFrames: [2, 3, 4, 5, 6, 7],
});
const makePrimary = (page, row, projection, yOffset = 0.06, scale = 1.0) => ({
  page,
  row,
  projection,
  yOffset,
  scale,
  spin: 0,
  chargeFrames: [0, 1],
  motionFrames: [2, 3, 4, 3],
  impactFrames: [2, 3, 4, 5, 6, 7],
});

// Phase 2B HD-2D manifest specification (version 4)
// 100% coverage of IDs 0..96: 27 square HD sheets + 2 seamless beam strips + 4-row polar atlas
const spec = {
  version: 4,
  generator: "image_gen_hd2d_per_move+polar_procedural_v4",
  pages: {
    sq128: { path: "/vfx/vfx-hd-128.webp", cellW: 128, cellH: 128, cols: 8, rows: 11 },
    sq256: { path: "/vfx/vfx-hd-256.webp", cellW: 256, cellH: 256, cols: 8, rows: 8 },
    sq256b: { path: "/vfx/vfx-hd-256b.webp", cellW: 256, cellH: 256, cols: 8, rows: 8 },
    beams: { path: "/vfx/vfx-hd-beams.webp", cellW: 512, cellH: 128, cols: 2, rows: 3 },
    polar: { path: "/vfx/vfx-hd-polar.webp", cellW: 256, cellH: 64, cols: 1, rows: 4 },
  },
  sheets: [
    // sq128 rows 0..10 (1024x1408)
    { name: "flame_orbit_base", page: "sq128", row: 0, source: "hd_flame_orbit_base.jpg", key: "magenta", colors: 48, pixelMargin: 3, featherRight: false, paletteBias: "warm", bottomAnchor: false },
    { name: "flame_orbit_mid", page: "sq128", row: 1, source: "hd_flame_orbit_mid.jpg", key: "magenta", colors: 48, pixelMargin: 3, featherRight: false, paletteBias: "warm", bottomAnchor: false },
    { name: "quake_boulder", page: "sq128", row: 2, source: "hd_quake_boulder.jpg", key: "magenta", colors: 48, pixelMargin: 3, featherRight: false, paletteBias: "warm", bottomAnchor: false },
    { name: "gale_boomerang", page: "sq128", row: 3, source: "hd_gale_boomerang.png", key: "magenta", colors: 48, pixelMargin: 3, featherRight: false, paletteBias: "cool", bottomAnchor: false },
    { name: "frost_shards", page: "sq128", row: 4, source: "hd_frost_shards.png", key: "magenta", colors: 48, pixelMargin: 3, featherRight: false, paletteBias: "cool", bottomAnchor: false },
    { name: "homing_wisp", page: "sq128", row: 5, source: "hd_homing_wisp.png", key: "magenta", colors: 48, pixelMargin: 3, featherRight: false, paletteBias: "warm", bottomAnchor: false },
    { name: "crystal_aegis", page: "sq128", row: 6, source: "hd_crystal_aegis.png", key: "magenta", colors: 48, pixelMargin: 3, featherRight: false, paletteBias: "warm", bottomAnchor: false },
    { name: "water_bubble_shot", page: "sq128", row: 7, source: "hd_water_bubble_shot.png", key: "magenta", colors: 48, pixelMargin: 3, featherRight: false, paletteBias: "cool", bottomAnchor: false },
    { name: "thorn_leaf_shot", page: "sq128", row: 8, source: "hd_thorn_leaf_shot.png", key: "magenta", colors: 48, pixelMargin: 3, featherRight: false, paletteBias: "cool", bottomAnchor: false },
    { name: "astral_star_shot", page: "sq128", row: 9, source: "hd_astral_star_shot.png", key: "green", colors: 48, pixelMargin: 3, featherRight: false, paletteBias: "warm", bottomAnchor: false },
    { name: "enemy_crimson_orb", page: "sq128", row: 10, source: "hd_enemy_crimson_orb.png", key: "green", colors: 48, pixelMargin: 3, featherRight: false, paletteBias: "warm", bottomAnchor: false },

    // sq256 rows 0..7 (2048x2048)
    { name: "solar_corona", page: "sq256", row: 0, source: "hd_flame_orbit_evo.jpg", key: "magenta", colors: 56, pixelMargin: 6, featherRight: false, paletteBias: "warm", bottomAnchor: false },
    { name: "quake_tectonic", page: "sq256", row: 1, source: "hd_quake_tectonic.jpg", key: "magenta", colors: 56, pixelMargin: 6, featherRight: false, paletteBias: "warm", bottomAnchor: false },
    { name: "thunder_call", page: "sq256", row: 2, source: "hd_thunder_call.jpg", key: "magenta", colors: 48, pixelMargin: 4, featherRight: false, paletteBias: "cool", bottomAnchor: true },
    { name: "crescent_cleave", page: "sq256", row: 3, source: "hd_crescent_cleave.jpg", key: "magenta", colors: 48, pixelMargin: 6, featherRight: false, paletteBias: "cool", bottomAnchor: false },
    { name: "solar_beam_caps", page: "sq256", row: 4, source: "hd_solar_beam_caps.jpg", key: "magenta", colors: 56, pixelMargin: 5, featherRight: true, paletteBias: "warm", bottomAnchor: false },
    { name: "boss_laser_caps", page: "sq256", row: 5, source: "hd_boss_laser_caps.jpg", key: "green", colors: 56, pixelMargin: 5, featherRight: true, paletteBias: "warm", bottomAnchor: false },
    { name: "gale_skyrender", page: "sq256", row: 6, source: "hd_gale_skyrender.png", key: "magenta", colors: 56, pixelMargin: 6, featherRight: false, paletteBias: "cool", bottomAnchor: false },
    { name: "blizzard_nova", page: "sq256", row: 7, source: "hd_blizzard_nova.png", key: "magenta", colors: 56, pixelMargin: 6, featherRight: false, paletteBias: "cool", bottomAnchor: false },

    // sq256b rows 0..7 (2048x2048)
    { name: "starfall_meteor", page: "sq256b", row: 0, source: "hd_starfall_meteor.png", key: "green", colors: 56, pixelMargin: 6, featherRight: false, paletteBias: "warm", bottomAnchor: false },
    { name: "phantom_tempest", page: "sq256b", row: 1, source: "hd_phantom_tempest.png", key: "magenta", colors: 56, pixelMargin: 6, featherRight: false, paletteBias: "cool", bottomAnchor: false },
    { name: "phoenix_swarm", page: "sq256b", row: 2, source: "hd_phoenix_swarm.png", key: "magenta", colors: 56, pixelMargin: 6, featherRight: false, paletteBias: "warm", bottomAnchor: false },
    { name: "bastion_monolith", page: "sq256b", row: 3, source: "hd_bastion_monolith.png", key: "magenta", colors: 56, pixelMargin: 6, featherRight: false, paletteBias: "warm", bottomAnchor: false },
    { name: "tidal_geyser", page: "sq256b", row: 4, source: "hd_tidal_geyser.png", key: "magenta", colors: 56, pixelMargin: 4, featherRight: false, paletteBias: "cool", bottomAnchor: true },
    { name: "flame_claw_arc", page: "sq256b", row: 5, source: "hd_flame_claw_arc.png", key: "green", colors: 56, pixelMargin: 6, featherRight: false, paletteBias: "warm", bottomAnchor: false },
    { name: "electric_slash", page: "sq256b", row: 6, source: "hd_electric_slash.png", key: "magenta", colors: 56, pixelMargin: 6, featherRight: false, paletteBias: "cool", bottomAnchor: false },
    { name: "boss_void_bolt", page: "sq256b", row: 7, source: "hd_boss_void_bolt.png", key: "green", colors: 56, pixelMargin: 6, featherRight: false, paletteBias: "warm", bottomAnchor: false },
  ],
  beamSheets: [
    { name: "solar_beam_strip", col: 0, rowStart: 0, variants: 3, source: "hd_solar_beam_strip.jpg", key: "magenta", colors: 56, paletteBias: "warm" },
    { name: "boss_laser_strip", col: 1, rowStart: 0, variants: 3, source: "hd_boss_laser_strip.jpg", key: "green", colors: 56, paletteBias: "warm" },
  ],
  entries: [
    // === Active Skills (0..17, all 108 level combos) ===
    { id: 0, levels: [1, 2], name: "Flame Orbit", shot: shot128(0, 0.55, 1.08, 0) },
    { id: 0, levels: [3, 4, 5], name: "Flame Orbit Mid", shot: shot128(1, 0.58, 1.18, 0) },
    { id: 0, levels: [6], name: "Solar Corona", shot: shot256(0, 0.62, 1.24, 2.8) },
    { id: 1, levels: allLv, name: "Tide Nova", polar: polar("water_ripple", 0.075) },
    { id: 2, levels: allLv, name: "Spore Pods", polar: polar("spore_pool", 0.075) },
    { id: 3, levels: allLv, name: "Thunder Call", primary: makePrimary("sq256", 2, "vertical_pillar", 0.06, 1.0), polar: polar("electric_field", 0.065) },
    { id: 4, levels: [1, 2, 3, 4, 5], name: "Quake Slam", shot: shot128(2, 0.48, 1.15, 4.5), polar: polar("seismic_quake", 0.075) },
    { id: 4, levels: [6], name: "Tectonic Rupture", shot: shot256(1, 0.56, 1.32, 0), polar: polar("seismic_quake", 0.075) },
    { id: 5, levels: [1, 2, 3, 4, 5], name: "Gale Boomerang", shot: shot128(3, 0.52, 1.15, 8.5) },
    { id: 5, levels: [6], name: "Skyrender Gale", shot: shot256(6, 0.56, 1.28, 9.5) },
    { id: 6, levels: [1, 2, 3, 4, 5], name: "Frost Shards", shot: shot128(4, 0.50, 1.12, 0), polar: polar("frost_domain", 0.075) },
    { id: 6, levels: [6], name: "Blizzard Nova", shot: shot256(7, 0.56, 1.28, 0), polar: polar("frost_domain", 0.075) },
    { id: 7, levels: allLv, name: "Starfall", primary: makePrimary("sq256b", 0, "falling_meteor", 0.45, 1.35), polar: polar("astral_ward", 0.065) },
    { id: 8, levels: [1, 2, 3, 4, 5], name: "Solar Beam", beam: beamSolar(0, 2.2, 2.25) },
    { id: 8, levels: [6], name: "Hyper Prism", beam: beamSolar(1, 2.8, 2.45) },
    { id: 9, levels: [1, 2, 3, 4, 5], name: "Crescent Cleave", arc: makeArc("sq256", 3, 0.34, 1.18, 0) },
    { id: 9, levels: [6], name: "Phantom Tempest", arc: makeArc("sq256b", 1, 0.36, 1.30, 5.2) },
    { id: 10, levels: [1, 2, 3, 4, 5], name: "Homing Wisps", shot: shot128(5, 0.52, 1.10, 0) },
    { id: 10, levels: [6], name: "Phoenix Swarm", shot: shot256b(2, 0.60, 1.32, 0) },
    { id: 11, levels: allLv, name: "Volt Turret", polar: polar("electric_field", 0.075), beam: beamJagged(3, 4.2, 2.6, false) },
    { id: 12, levels: allLv, name: "Tidal Geyser", primary: makePrimary("sq256b", 4, "vertical_pillar", 0.06, 1.0), polar: polar("water_ripple", 0.065) },
    { id: 13, levels: allLv, name: "Bramble Bloom", shot: shot128(8, 0.48, 1.12, 0), polar: polar("spore_pool", 0.075) },
    { id: 14, levels: [1, 2, 3, 4, 5], name: "Crystal Aegis", shot: shot128(6, 0.56, 1.18, -1) },
    { id: 14, levels: [6], name: "Bastion Monolith", shot: shot256b(3, 0.64, 1.34, -1) },
    { id: 15, levels: allLv, name: "Glacial Prism", polar: polar("frost_domain", 0.075), beam: beamSolar(4, 2.6, 2.4) },
    { id: 16, levels: allLv, name: "Magma Mines", polar: polar("seismic_quake", 0.075) },
    { id: 17, levels: allLv, name: "Astral Ward", polar: polar("astral_ward", 0.075) },

    // === Spirits (18..65, all 48 actions) ===
    { id: 18, levels: allSp, name: "Kindlet Basic", shot: shot128(0, 0.5, 1.05, 0) },
    { id: 19, levels: allSp, name: "Kindlet Third Strike", shot: shot128(0, 0.5, 1.15, 0), polar: polar("fire_nova", 0.075) },
    { id: 20, levels: allSp, name: "Kindlet Ult · Solar Rain", shot: shot128(1, 0.56, 1.15, 0), polar: polar("fire_nova", 0.075) },
    { id: 21, levels: allSp, name: "Dewfin Basic", shot: shot128(7, 0.5, 1.05, 0) },
    { id: 22, levels: allSp, name: "Dewfin Third Strike", shot: shot128(7, 0.52, 1.12, 0), beam: beamSolar(2, 2.8, 2.2) },
    { id: 23, levels: allSp, name: "Dewfin Ult · Tsunami Pulse", polar: polar("water_ripple", 0.075) },
    { id: 24, levels: allSp, name: "Briar Basic", shot: shot128(8, 0.48, 1.06, 0) },
    { id: 25, levels: allSp, name: "Briar Third Strike", shot: shot128(8, 0.48, 1.12, 0), arc: makeArc("sq256", 3, 0.34, 1.18, 0) },
    { id: 26, levels: allSp, name: "Briar Ult · Verdant Bloom", polar: polar("spore_pool", 0.075) },
    { id: 27, levels: allSp, name: "Zipkit Basic", beam: beamJagged(3, 4.0, 2.4, false) },
    { id: 28, levels: allSp, name: "Zipkit Third Strike", beam: beamJagged(3, 4.6, 2.6, false) },
    { id: 29, levels: allSp, name: "Zipkit Ult · Thunder Prison", polar: polar("electric_field", 0.075) },
    { id: 30, levels: allSp, name: "Craglet Basic", shot: shot128(2, 0.48, 1.08, 4.2) },
    { id: 31, levels: allSp, name: "Craglet Third Strike", shot: shot128(2, 0.48, 1.18, 4.8), polar: polar("seismic_quake", 0.075) },
    { id: 32, levels: allSp, name: "Craglet Ult · Mountain Bastion", shot: shot256(1, 0.54, 1.25, 0), polar: polar("seismic_quake", 0.075) },
    { id: 33, levels: allSp, name: "Mistral Basic", shot: shot128(3, 0.50, 1.05, 8.0) },
    { id: 34, levels: allSp, name: "Mistral Third Strike", shot: shot128(3, 0.52, 1.16, 9.0), polar: polar("wind_cyclone", 0.075) },
    { id: 35, levels: allSp, name: "Mistral Ult · Tempest Domain", shot: shot256(6, 0.54, 1.22, 9.5), polar: polar("wind_cyclone", 0.075) },
    { id: 36, levels: allSp, name: "Frostel Basic", shot: shot128(4, 0.50, 1.08, 0) },
    { id: 37, levels: allSp, name: "Frostel Third Strike", shot: shot128(4, 0.52, 1.18, 0), polar: polar("frost_domain", 0.075) },
    { id: 38, levels: allSp, name: "Frostel Ult · Absolute Zero", polar: polar("frost_domain", 0.075) },
    { id: 39, levels: allSp, name: "Luminel Basic", shot: shot128(9, 0.52, 1.10, 0) },
    { id: 40, levels: allSp, name: "Luminel Third Strike", shot: shot128(9, 0.54, 1.18, 0), beam: beamSolar(5, 2.5, 2.3) },
    { id: 41, levels: allSp, name: "Luminel Ult · Celestial Judgment", polar: polar("astral_ward", 0.075) },
    { id: 42, levels: allSp, name: "Cindhorn Basic", shot: shot128(0, 0.50, 1.05, 0), polar: polar("fire_nova", 0.075) },
    { id: 43, levels: allSp, name: "Cindhorn Third Strike", shot: shot128(5, 0.52, 1.12, 0), arc: makeArc("sq256b", 5, 0.34, 1.22, 0) },
    { id: 44, levels: allSp, name: "Cindhorn Ult · Volcanic Charge", shot: shot128(1, 0.54, 1.18, 0), polar: polar("fire_nova", 0.075) },
    { id: 45, levels: allSp, name: "Pinclet Basic", shot: shot128(7, 0.50, 1.06, 0), polar: polar("water_ripple", 0.075) },
    { id: 46, levels: allSp, name: "Pinclet Third Strike", shot: shot128(7, 0.52, 1.14, 0), polar: polar("water_ripple", 0.075) },
    { id: 47, levels: allSp, name: "Pinclet Ult · Breaker Wave", shot: shot128(7, 0.54, 1.18, 0), polar: polar("water_ripple", 0.075) },
    { id: 48, levels: allSp, name: "Sporelet Basic", shot: shot128(8, 0.48, 1.06, 0), polar: polar("spore_pool", 0.075) },
    { id: 49, levels: allSp, name: "Sporelet Third Strike", shot: shot128(8, 0.50, 1.14, 0), polar: polar("spore_pool", 0.075) },
    { id: 50, levels: allSp, name: "Sporelet Ult · Forest Court", shot: shot128(8, 0.52, 1.18, 0), polar: polar("spore_pool", 0.075) },
    { id: 51, levels: allSp, name: "Sparkid Basic", arc: makeArc("sq256b", 6, 0.34, 1.16, 0) },
    { id: 52, levels: allSp, name: "Sparkid Third Strike", arc: makeArc("sq256b", 6, 0.34, 1.22, 0), beam: beamJagged(3, 4.4, 2.5, false), polar: polar("electric_field", 0.075) },
    { id: 53, levels: allSp, name: "Sparkid Ult · Storm Shears", arc: makeArc("sq256b", 6, 0.36, 1.26, 0), polar: polar("electric_field", 0.075) },
    { id: 54, levels: allSp, name: "Pebblin Basic", shot: shot128(2, 0.46, 1.0, 4.0) },
    { id: 55, levels: allSp, name: "Pebblin Third Strike", shot: shot128(2, 0.46, 1.12, 4.5) },
    { id: 56, levels: allSp, name: "Pebblin Ult · Amber Citadel", shot: shot256(1, 0.54, 1.24, 0), polar: polar("seismic_quake", 0.075) },
    { id: 57, levels: allSp, name: "Wispelt Basic", shot: shot128(3, 0.50, 1.05, 8.0) },
    { id: 58, levels: allSp, name: "Wispelt Third Strike", shot: shot128(3, 0.52, 1.15, 9.0), polar: polar("wind_cyclone", 0.075) },
    { id: 59, levels: allSp, name: "Wispelt Ult · Teal Gust Crosswinds", shot: shot256(6, 0.54, 1.22, 9.5), polar: polar("wind_cyclone", 0.075) },
    { id: 60, levels: allSp, name: "Floeling Basic", shot: shot128(4, 0.50, 1.05, 0) },
    { id: 61, levels: allSp, name: "Floeling Third Strike", shot: shot128(4, 0.52, 1.16, 0), polar: polar("frost_domain", 0.075) },
    { id: 62, levels: allSp, name: "Floeling Ult · Ice Shelf", polar: polar("frost_domain", 0.075) },
    { id: 63, levels: allSp, name: "Chimlet Basic", shot: shot128(9, 0.50, 1.08, 0), polar: polar("astral_ward", 0.075) },
    { id: 64, levels: allSp, name: "Chimlet Third Strike", shot: shot128(9, 0.52, 1.14, 0), polar: polar("astral_ward", 0.075) },
    { id: 65, levels: allSp, name: "Chimlet Ult · Constellation", polar: polar("astral_ward", 0.075) },

    // === Enemies, Elites, Mini-Boss, Boss & Triggers (66..96) ===
    { id: 66, levels: [1], name: "Contact", shot: shot128(10, 0.50, 1.05, 0), polar: polar("boss_hazard", 0.075) },
    { id: 67, levels: [1], name: "Flame Charge", beam: beamJagged(6, 3.6, 2.3, true), polar: polar("boss_hazard", 0.075) },
    { id: 68, levels: [1], name: "Ember Trail", shot: shot128(10, 0.50, 1.06, 0), polar: polar("boss_hazard", 0.075) },
    { id: 69, levels: [1], name: "Fire Mortar", polar: polar("boss_hazard", 0.075) },
    { id: 70, levels: [1], name: "Tide Ring", shot: shot128(7, 0.50, 1.08, 0), polar: polar("water_ripple", 0.075) },
    { id: 71, levels: [1], name: "Vine Slam", polar: polar("spore_pool", 0.075) },
    { id: 72, levels: [1], name: "Spore Fan", shot: shot128(8, 0.48, 1.08, 0), polar: polar("spore_pool", 0.075) },
    { id: 73, levels: [1], name: "Lightning Laser", beam: beamJagged(3, 4.2, 2.4, true) },
    { id: 74, levels: [1], name: "Lightning Fan", shot: shot128(10, 0.50, 1.06, 0), polar: polar("electric_field", 0.075) },
    { id: 75, levels: [1], name: "Rock Slam", polar: polar("boss_hazard", 0.075) },
    { id: 76, levels: [1], name: "Gale Fan", shot: shot128(3, 0.48, 1.08, 8.0), polar: polar("wind_cyclone", 0.075) },
    { id: 77, levels: [1], name: "Frost Mine", polar: polar("boss_hazard", 0.075) },
    { id: 78, levels: [1], name: "Frost Ring", shot: shot128(4, 0.50, 1.08, 0), polar: polar("frost_domain", 0.075) },
    { id: 79, levels: [1], name: "Star Cross", beam: beamSolar(5, 2.9, 2.35) },
    { id: 80, levels: [1], name: "Starburst", shot: shot128(9, 0.50, 1.08, 0), polar: polar("astral_ward", 0.075) },
    { id: 81, levels: [1], name: "Burrow Slam", polar: polar("boss_hazard", 0.075) },
    { id: 82, levels: [1], name: "Mirror Guard", polar: polar("astral_ward", 0.075) },
    { id: 83, levels: [1], name: "Rally", polar: polar("spore_pool", 0.075) },
    { id: 84, levels: [1], name: "Slime Pounce", polar: polar("water_ripple", 0.075) },
    { id: 85, levels: [1], name: "Bat Dive", beam: beamJagged(6, 3.8, 2.25, true), polar: polar("boss_hazard", 0.075) },
    { id: 86, levels: [1], name: "Laser Grid", beam: beamJagged(3, 4.4, 2.4, true) },
    { id: 87, levels: [1], name: "Mortar Fragments", shot: shot128(10, 0.50, 1.08, 0), polar: polar("boss_hazard", 0.075) },
    { id: 88, levels: [1], name: "Boss IV · Spiral", shot: shot256b(7, 0.54, 1.25, 0), polar: polar("boss_hazard", 0.075) },
    { id: 89, levels: [1], name: "Boss I · Charge", beam: beamJagged(6, 3.8, 2.55, true), polar: polar("boss_hazard", 0.075) },
    { id: 90, levels: [1], name: "Boss I · Charge Volley", shot: shot256b(7, 0.54, 1.22, 0), polar: polar("boss_hazard", 0.075) },
    { id: 91, levels: [1], name: "Boss II · Twin Rings", shot: shot256b(7, 0.54, 1.22, 0), polar: polar("boss_hazard", 0.075) },
    { id: 92, levels: [1], name: "Boss III · Cross laser", beam: beamJagged(0, 3.1, 2.45, true) },
    { id: 93, levels: [1], name: "Boss III · Mortar", polar: polar("boss_hazard", 0.075) },
    { id: 94, levels: [1], name: "Boss III · Shrapnel", shot: shot128(10, 0.50, 1.08, 0), polar: polar("boss_hazard", 0.075) },
    { id: 95, levels: [1], name: "Elemental Reaction", polar: polar("prismatic_reaction", 0.08) },
    { id: 96, levels: [1], name: "Relic Counter", shot: shot128(9, 0.50, 1.15, 0), polar: polar("prismatic_reaction", 0.08) },
  ],
};

mkdirSync(join(outRoot, "vfx"), { recursive: true });

function resolveSource(dir, file) {
  const p1 = join(dir, file);
  if (existsSync(p1)) return p1;
  const p2 = join("generated_images", file);
  if (existsSync(p2)) return p2;
  throw new Error(`Missing HD VFX source file: ${file} (checked ${p1} and ${p2})`);
}

// Record source SHA-256 hashes & resolved source paths
const sourcePaths = {};
for (const s of spec.sheets) {
  const resolved = resolveSource(srcDir, s.source);
  sourcePaths[s.source] = resolved;
  s.sha256 = createHash("sha256").update(readFileSync(resolved)).digest("hex");
}
for (const b of spec.beamSheets) {
  const resolved = resolveSource(srcDir, b.source);
  sourcePaths[b.source] = resolved;
  b.sha256 = createHash("sha256").update(readFileSync(resolved)).digest("hex");
}

const pyPack = `
import json, math, os, sys
from PIL import Image

spec = json.loads(sys.argv[1])
src_dir = sys.argv[2]
out_root = sys.argv[3]
source_paths = json.loads(sys.argv[4])

def key_image(path, key_kind, palette_bias):
    im = Image.open(path).convert("RGB")
    w, h = im.size
    px = im.load()
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    opx = out.load()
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
            opx[x, y] = (0, 0, 0, 0) if (is_core or is_dark_fringe) else (r, g, b, 255)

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
                        to_clear.append((x, y))
                    elif excess > 14:
                        cap = g + 12
                        nr = min(r, cap) if palette_bias == "cool" else r
                        nb = min(b, g + 10) if palette_bias == "warm" else min(b, cap)
                        if nr < r or nb < b:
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

def find_grid_bands(im, expected_count, axis):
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

def snap_and_quantize(tile_img, n_colors, clear_border=True, clear_x=True):
    w, h = tile_img.size
    px = tile_img.load()
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            px[x, y] = (0, 0, 0, 0) if a < 96 else (r, g, b, 255)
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
    opaque_rgb = []
    coords = []
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 255 and not (r > 246 and g > 244 and b > 228):
                opaque_rgb.append((r, g, b))
                coords.append((x, y))
    if len(opaque_rgb) > n_colors:
        strip = Image.new("RGB", (len(opaque_rgb), 1))
        strip.putdata(opaque_rgb)
        qstrip = strip.quantize(colors=n_colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert("RGB")
        for (x, y), (r, g, b) in zip(coords, list(qstrip.getdata())):
            px[x, y] = (r, g, b, 255)
    for y in range(h):
        for x in range(w):
            if px[x, y][3] == 0:
                px[x, y] = (0, 0, 0, 0)
    return tile_img

def make_horizontal_seamless(strip_img, overlap=56):
    w, h = strip_img.size
    px = strip_img.load()
    out = strip_img.copy()
    opx = out.load()
    for x in range(w):
        d = min(x, w - 1 - x)
        if d < overlap:
            t = d / float(overlap)
            s = t * t * (3.0 - 2.0 * t)
            mx = (x + w // 2) % w
            for y in range(h):
                r1, g1, b1, a1 = px[x, y]
                r2, g2, b2, a2 = px[mx, y]
                wa = s * a1 + (1.0 - s) * a2
                if wa < 64:
                    opx[x, y] = (0, 0, 0, 0)
                else:
                    w1 = s * a1
                    w2 = (1.0 - s) * a2
                    denom = max(1.0, w1 + w2)
                    opx[x, y] = (
                        int(round((r1 * w1 + r2 * w2) / denom)),
                        int(round((g1 * w1 + g2 * w2) / denom)),
                        int(round((b1 * w1 + b2 * w2) / denom)),
                        255,
                    )
    return out

def feather_right_edge(cell_img, width_px=36):
    w, h = cell_img.size
    px = cell_img.load()
    for x in range(max(0, w - width_px), w):
        t = (w - 1 - x) / float(width_px)
        for y in range(h):
            if px[x, y][3] == 0:
                continue
            if t < 0.08 or (t < 0.45 and ((x + y) % 2 == 0)):
                px[x, y] = (0, 0, 0, 0)
    return cell_img

def generate_polar_atlas(width=256, row_h=64):
    """Generates a 256x256 4-row mathematically seamless polar utility atlas:
      Row 0 (water):    R=wave crest heightfield, G=foam clusters, B=radial streaks
      Row 1 (caustics): R=Worley caustics, G=offset caustics, B=sparkle droplets
      Row 2 (tectonic): R=inverted Voronoi fissures, G=bubbling spore cells, B=spiral gale ribbons
      Row 3 (arcane):   R=stepped pixel rune glyphs, G=6-fold hex crystal lattice, B=radial rays
    """
    out = Image.new("RGBA", (width, row_h * 4), (0, 0, 0, 255))
    px = out.load()

    def clamp_u8(v):
        return max(0, min(255, int(round(v * 255.0))))

    def hash2(ix, iy, seed):
        n = (ix * 374761393 + iy * 668265263 + seed * 1442695041) & 0xFFFFFFFF
        n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
        return ((n ^ (n >> 16)) & 0xFFFF) / 65535.0

    def periodic_fbm(u, v, seed=1, octaves=((4, 2), (8, 3), (16, 5), (32, 8))):
        val = 0.0
        amp = 0.52
        norm = 0.0
        for freq_x, freq_y in octaves:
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

    def worley_pair(u, v, cells_x, cells_y, seed):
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
                fx = (ix + dx + hash2(cx, cy, seed)) - px_c
                fy = (iy + dy + hash2(cx, cy, seed + 17)) - py_c
                d = math.sqrt(fx * fx + fy * fy)
                if d < d1:
                    d2 = d1
                    d1 = d
                elif d < d2:
                    d2 = d
        return d1, d2

    # Row 0: wave crests (R), crisp foam clusters (G), radial streaks (B)
    for y in range(row_h):
        v = y / float(row_h)
        for x in range(width):
            u = x / float(width)
            ang = u * math.pi * 2.0
            lobe = 0.50 + 0.22 * math.sin(ang * 5.0 + 0.4) + 0.14 * math.sin(ang * 11.0 - 1.1) + 0.08 * math.sin(ang * 19.0 + 2.2)
            crest = max(0.0, min(1.0, lobe * 0.62 + periodic_fbm(u, v, 11) * 0.48 - 0.05))
            d1, d2 = worley_pair(u, v, 12, 4, 43)
            w_edge = max(0.0, 1.0 - min(1.0, (d2 - d1) * 3.1))
            foam = max(0.0, min(1.0, (periodic_fbm(u, v * 1.4, 29) - 0.28) * 1.65 + (w_edge * w_edge) * 0.45))
            s_noise = periodic_fbm(u, v * 0.35, 71)
            streak = max(0.0, min(1.0, (math.sin(ang * 18.0 + s_noise * 5.0) * 0.5 + 0.5) * 0.6 + s_noise * 0.45))
            px[x, y] = (clamp_u8(crest), clamp_u8(foam), clamp_u8(streak), 255)

    # Row 1: Worley caustics (R), offset caustics (G), sparkle dots (B)
    for y in range(row_h):
        v = y / float(row_h)
        for x in range(width):
            u = x / float(width)
            d1, d2 = worley_pair(u, v, 10, 4, 101)
            c1 = max(0.0, 1.0 - min(1.0, (d2 - d1) * 3.1)) ** 2
            d3, d4 = worley_pair((u + 0.37) % 1.0, (v + 0.29) % 1.0, 14, 5, 131)
            c2 = max(0.0, 1.0 - min(1.0, (d4 - d3) * 3.1)) ** 2
            sp = periodic_fbm(u, v, 173)
            dot = hash2(x, y, 211)
            spark = max(0.0, min(1.0, (sp - 0.45) * 2.2 + (0.65 if dot > 0.94 else 0.0)))
            px[x, row_h + y] = (clamp_u8(c1), clamp_u8(c2), clamp_u8(spark), 255)

    # Row 2: Voronoi magma fissures (R), bubbling spore pockets (G), spiral gale ribbons (B)
    for y in range(row_h):
        v = y / float(row_h)
        for x in range(width):
            u = x / float(width)
            d1, d2 = worley_pair(u, v, 8, 3, 251)
            # Razor-sharp glowing fissure cracks
            fissure = max(0.0, 1.0 - min(1.0, (d2 - d1) * 6.5)) ** 2.2
            # Bubbling organic cellular interiors (spore pods / lava blisters)
            b1, _ = worley_pair((u + 0.13) % 1.0, (v + 0.21) % 1.0, 14, 4, 293)
            bubble = max(0.0, 1.0 - min(1.0, b1 * 2.0)) ** 1.4
            # Sweeping diagonal gale / vine ribbons periodic in x
            ang = u * math.pi * 2.0
            fbm = periodic_fbm(u, v, 317)
            ribbon = max(0.0, math.sin(ang * 6.0 + v * 9.0 + fbm * 2.4)) ** 2.0
            gale = max(0.0, min(1.0, ribbon * 0.8 + periodic_fbm(u, v, 331) * 0.35))
            px[x, row_h * 2 + y] = (clamp_u8(fissure), clamp_u8(bubble), clamp_u8(gale), 255)

    # Row 3: stepped pixel arcane rune glyphs (R), hex crystal lattice (G), radial sharp rays (B)
    for y in range(row_h):
        v = y / float(row_h)
        for x in range(width):
            u = x / float(width)
            # 16 periodic stepped pixel glyph cells across x
            gx = x % 16
            cell_id = x // 16
            gy = y % 16
            h_val = hash2(cell_id, y // 16, 401)
            rune = 0.0
            # Crisp symmetric diamond / bar / cross arcane pixel glyph patterns
            if gy in (2, 13) and 2 <= gx <= 13:
                rune = 0.9
            elif gx == 7 or gx == 8:
                if 4 <= gy <= 11 and h_val > 0.3:
                    rune = 1.0
            if abs(gx - 7.5) + abs(gy - 7.5) < 4.8 and abs(gx - 7.5) + abs(gy - 7.5) > 2.6:
                rune = 1.0
            elif (gx in (3, 12) and gy in (5, 6, 9, 10)) and h_val > 0.45:
                rune = 0.85

            # Hex/triangular crystal lattice (periodic in x & y)
            ang = u * math.pi * 2.0
            hx = math.sin(u * math.pi * 12.0 + v * math.pi * 4.0)
            hy = math.sin(u * math.pi * 12.0 - v * math.pi * 4.0)
            hz = math.sin(v * math.pi * 8.0)
            crystal = max(0.0, 1.0 - min(1.0, min(abs(hx), abs(hy), abs(hz)) * 2.8))
            crystal = max(0.0, min(1.0, crystal ** 1.15))

            # Sharp electric / sunburst radial rays (periodic in x, seam-smooth)
            r1 = max(0.0, math.sin(ang * 10.0 + periodic_fbm(u, v, 449) * 2.2)) ** 2.2
            r2 = max(0.0, math.sin(ang * 14.0 - v * 4.0)) ** 2.6
            rays = max(0.0, min(1.0, r1 * 0.72 + r2 * 0.52))

            px[x, row_h * 3 + y] = (clamp_u8(rune), clamp_u8(crystal), clamp_u8(rays), 255)
    return out

canvases = {}
for pid, pinfo in spec["pages"].items():
    if pid == "polar":
        canvases[pid] = generate_polar_atlas(pinfo["cellW"], pinfo["cellH"])
    else:
        canvases[pid] = Image.new("RGBA", (pinfo["cols"] * pinfo["cellW"], pinfo["rows"] * pinfo["cellH"]), (0, 0, 0, 0))

stats = {"pages": {}, "sheets": []}

for s in spec["sheets"]:
    pid = s["page"]
    pinfo = spec["pages"][pid]
    cell = pinfo["cellW"]
    margin = s["pixelMargin"]
    inner = cell - margin * 2
    keyed = key_image(source_paths[s["source"]], s["key"], s["paletteBias"])
    ys = find_grid_bands(keyed, 2, "y")

    cells = []
    max_span = 1
    for r_i in range(2):
        y0, y1 = ys[r_i], ys[r_i + 1]
        band = keyed.crop((0, y0, keyed.size[0], y1))
        xs = find_grid_bands(band, 4, "x")
        for c_i in range(4):
            x0, x1 = xs[c_i], xs[c_i + 1]
            c_img = band.crop((x0, 0, x1, y1 - y0))
            if s["featherRight"] and r_i == 0 and c_i == 3:
                c_img = feather_right_edge(c_img, 36)
            bbox = c_img.getchannel("A").getbbox()
            if bbox is None:
                raise RuntimeError(f"Empty frame in {s['name']} r={r_i} c={c_i}")
            max_span = max(max_span, bbox[2] - bbox[0], bbox[3] - bbox[1])
            cells.append((c_img, bbox))

    base_scale = inner / float(max_span)
    for f_idx, (c_img, bbox) in enumerate(cells):
        cropped = c_img.crop(bbox)
        nw = max(1, min(inner, round((bbox[2] - bbox[0]) * base_scale)))
        nh = max(1, min(inner, round((bbox[3] - bbox[1]) * base_scale)))
        pm = cropped.convert("RGBa").resize((nw, nh), Image.Resampling.BOX).convert("RGBA")
        tile = Image.new("RGBA", (cell, cell), (0, 0, 0, 0))
        px_pos = (cell - nw) // 2
        py_pos = (cell - margin - nh) if s["bottomAnchor"] else ((cell - nh) // 2)
        tile.paste(pm, (px_pos, py_pos))
        tile = snap_and_quantize(tile, s["colors"], clear_border=True, clear_x=True)
        canvases[pid].paste(tile, (f_idx * cell, s["row"] * cell))
    stats["sheets"].append({"name": s["name"], "page": pid, "row": s["row"], "maxSpan": max_span})

bp = spec["pages"]["beams"]
bw_cell, bh_cell = bp["cellW"], bp["cellH"]
for b in spec["beamSheets"]:
    b_keyed = key_image(source_paths[b["source"]], b["key"], b["paletteBias"])
    bands = find_tight_y_bands(b_keyed, b["variants"])
    for v_i, (y0, y1) in enumerate(bands):
        pad_y = 6
        band = b_keyed.crop((0, max(0, y0 - pad_y), b_keyed.size[0], min(b_keyed.size[1], y1 + pad_y + 1)))
        pm = band.convert("RGBa").resize((bw_cell, bh_cell - 12), Image.Resampling.BOX).convert("RGBA")
        pm = make_horizontal_seamless(pm, overlap=56)
        tile = Image.new("RGBA", (bw_cell, bh_cell), (0, 0, 0, 0))
        tile.paste(pm, (0, 6))
        tile = snap_and_quantize(tile, b["colors"], clear_border=True, clear_x=False)
        canvases["beams"].paste(tile, (b["col"] * bw_cell, (b["rowStart"] + v_i) * bh_cell))

for pid, canvas in canvases.items():
    out_path = os.path.join(out_root, spec["pages"][pid]["path"].lstrip("/"))
    canvas.save(out_path, format="WEBP", lossless=True, quality=100, method=6)
    stats["pages"][pid] = {"size": list(canvas.size), "bytes": os.path.getsize(out_path)}

print(json.dumps(stats, indent=2))
`;

const result = execFileSync("python3", ["-c", pyPack, JSON.stringify(spec), srcDir, outRoot, JSON.stringify(sourcePaths)], {
  encoding: "utf8",
  maxBuffer: 16 * 1024 * 1024,
});
writeFileSync(manifestPath, JSON.stringify(spec, null, 2) + "\n");
process.stdout.write(result);
