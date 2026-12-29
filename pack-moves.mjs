// node pack-moves.mjs <directory of original transparent sheets>
// node pack-moves.mjs --verify
// Uses Python 3 + Pillow (premultiplied RGBa BOX downsampling + VP8X WebP with alpha).
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";

const manifestPath = "docs/move-atlas.json";
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
const outPath = "apps/web/public" + manifest.path;
const args = process.argv.slice(2);

if (args[0] === "--verify") {
  const decodeAlpha = (path) => {
    const errors = [];
    const execOpts = { stdio: ["ignore", "pipe", "pipe"], maxBuffer: 32 * 1024 * 1024 };

    // 1. Python 3 + Pillow
    try {
      const pyDecode = `
import struct, sys
from PIL import Image
im = Image.open(sys.argv[1]).convert("RGBA")
w, h = im.size
sys.stdout.buffer.write(struct.pack("<II", w, h))
sys.stdout.buffer.write(im.getchannel("A").tobytes())
`;
      const buf = execFileSync("python3", ["-c", pyDecode, path], {
        stdio: ["ignore", "pipe", "pipe"],
        maxBuffer: 16 * 1024 * 1024,
      });
      if (buf.length < 8) {
        throw new Error(`Truncated output (${buf.length} bytes)`);
      }
      const width = buf.readUInt32LE(0);
      const height = buf.readUInt32LE(4);
      const alpha = new Uint8Array(buf.buffer, buf.byteOffset + 8, buf.length - 8);
      if (alpha.length !== width * height) {
        throw new Error(`Alpha byte length mismatch: ${alpha.length} != ${width * height}`);
      }
      return { width, height, alpha, decoder: "pillow" };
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
        const expected = width * height * 4;
        if (buf.length !== expected) {
          throw new Error(`RGBA byte length mismatch: ${buf.length} != ${expected}`);
        }
        const alpha = new Uint8Array(width * height);
        for (let i = 0; i < alpha.length; i++) {
          alpha[i] = buf[i * 4 + 3];
        }
        return { width, height, alpha, decoder: c.name };
      } catch (err) {
        errors.push(`${c.name}: ${err.message.trim()}`);
      }
    }

    // 3. dwebp (PAM output)
    try {
      const buf = execFileSync("dwebp", ["-pam", "-o", "-", path], execOpts);
      const marker = Buffer.from("ENDHDR\n", "ascii");
      const endHdr = buf.indexOf(marker);
      if (endHdr === -1) {
        throw new Error("Missing PAM ENDHDR marker");
      }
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
        throw new Error(`Unsupported PAM header: width=${width} height=${height} depth=${depth} maxval=${maxval}`);
      }
      const dataStart = endHdr + marker.length;
      const expected = width * height * 4;
      if (buf.length - dataStart !== expected) {
        throw new Error(`PAM payload length mismatch: ${buf.length - dataStart} != ${expected}`);
      }
      const alpha = new Uint8Array(width * height);
      for (let i = 0; i < alpha.length; i++) {
        alpha[i] = buf[dataStart + i * 4 + 3];
      }
      return { width, height, alpha, decoder: "dwebp" };
    } catch (err) {
      errors.push(`dwebp: ${err.message.trim()}`);
    }

    throw new Error(`No WebP decoder available for --verify (tried pillow, magick, convert, dwebp):\n${errors.join("\n")}`);
  };

  const { width: w, height: h, alpha: ab, decoder } = decodeAlpha(outPath);
  const tile = manifest.cell;
  const cols = manifest.columns;
  const expectedRows = manifest.sheets.length * 8;
  const expectedW = cols * tile;
  const expectedH = Math.trunc((expectedRows * 8) / cols) * tile;
  if (w !== expectedW) {
    throw new Error(`width mismatch: ${w} != ${expectedW}`);
  }
  if (h !== expectedH) {
    throw new Error(`height mismatch: ${h} != ${expectedH}`);
  }

  const emptyTiles = [];
  const borderLeaks = [];
  for (let row = 0; row < expectedRows; row++) {
    for (let col = 0; col < 8; col++) {
      const idx = row * 8 + col;
      const tx = (idx % cols) * tile;
      const ty = Math.trunc(idx / cols) * tile;
      let maxA = 0;
      let edgeA = 0;
      for (let y = 0; y < tile; y++) {
        const off = (ty + y) * w + tx;
        const isYEdge = y === 0 || y === tile - 1;
        for (let x = 0; x < tile; x++) {
          const v = ab[off + x];
          if (v > maxA) maxA = v;
          if ((isYEdge || x === 0 || x === tile - 1) && v > edgeA) edgeA = v;
        }
      }
      if (maxA < 100) emptyTiles.push([row, col, maxA]);
      if (edgeA > 0) borderLeaks.push([row, col, edgeA]);
    }
  }

  // Check solid core smoothness on sample motion frames
  const sampleTiles = [2, 3, 4, 10, 26, 50, 100, 500];
  const oscStats = [];
  for (const tileIdx of sampleTiles) {
    const tx = (tileIdx % cols) * tile;
    const ty = Math.trunc(tileIdx / cols) * tile;
    const colMeans = [];
    const rowMeans = [];
    for (let x = 20; x < 44; x++) {
      let sum = 0;
      for (let y = 20; y < 44; y++) sum += ab[(ty + y) * w + tx + x];
      colMeans.push(sum / 24.0);
    }
    for (let y = 20; y < 44; y++) {
      let sum = 0;
      for (let x = 20; x < 44; x++) sum += ab[(ty + y) * w + tx + x];
      rowMeans.push(sum / 24.0);
    }
    let coSum = 0;
    let roSum = 0;
    for (let i = 0; i < 23; i++) {
      coSum += Math.abs(colMeans[i + 1] - colMeans[i]);
      roSum += Math.abs(rowMeans[i + 1] - rowMeans[i]);
    }
    oscStats.push([tileIdx, Math.round((coSum / 23.0) * 100) / 100, Math.round((roSum / 23.0) * 100) / 100]);
  }

  process.stdout.write(
    JSON.stringify({
      size: [w, h],
      rows: expectedRows,
      tiles: expectedRows * 8,
      emptyTiles: emptyTiles.length,
      borderLeaks: borderLeaks.length,
      oscStats,
      decoder,
    }) + "\n",
  );
  if (emptyTiles.length > 0) {
    process.stderr.write(`Empty tiles found: ${JSON.stringify(emptyTiles.slice(0, 10))}\n`);
    process.exit(1);
  }
  if (borderLeaks.length > 0) {
    process.stderr.write(`Border leaks found: ${JSON.stringify(borderLeaks.slice(0, 10))}\n`);
    process.exit(1);
  }
  process.exit(0);
}

const srcDir = args[0];
if (!srcDir) {
  throw new Error("Usage: node pack-moves.mjs <sheets-dir> | --verify");
}

const sheetPaths = [];
for (const entry of manifest.sheets) {
  const full = join(srcDir, entry.source);
  const digest = createHash("sha256").update(readFileSync(full)).digest("hex");
  if (entry.sha256 && digest !== entry.sha256) {
    throw new Error(`SHA-256 mismatch for ${full}: expected ${entry.sha256}, got ${digest}`);
  }
  entry.sha256 = digest;
  sheetPaths.push(full);
}

const pyPack = `
import json, math, sys
from PIL import Image

sheet_paths = json.loads(sys.argv[1])
out_path = sys.argv[2]
tile = 64
cols = 32
atlas_w = 2048
atlas_h = 2432
margin = 2
inner = tile - margin * 2  # 60px max sprite span inside [2, 62]
alpha_clean_lut = [0 if v <= 4 else v for v in range(256)]
bbox_lut = [0 if v <= 12 else 255 for v in range(256)]
zero_img = Image.new("L", (1, 1), 0)

def cuts(length, costs):
    edges = [0]
    for n in range(1, 8):
        lo = round((n - 0.34) * length / 8)
        hi = int((n + 0.34) * length / 8) + 1
        target = length * n / 8.0
        best = float("inf")
        at = round(target)
        for i in range(lo, hi):
            score = costs[i] + ((i - target) ** 2) * 0.09
            if score < best:
                best = score
                at = i
        edges.append(at)
    edges.append(length)
    return edges

def feather_border(cell_a, top_cut, bot_cut, left_cut, right_cut):
    cw, ch = cell_a.size
    if not (top_cut or bot_cut or left_cut or right_cut):
        return cell_a
    a = cell_a.copy()
    px = a.load()
    if top_cut:
        for x in range(cw):
            px[x, 0] = 0
            if ch > 1:
                px[x, 1] = px[x, 1] // 2
    if bot_cut:
        for x in range(cw):
            px[x, ch - 1] = 0
            if ch > 1:
                px[x, ch - 2] = px[x, ch - 2] // 2
    if left_cut:
        for y in range(ch):
            px[0, y] = 0
            if cw > 1:
                px[1, y] = px[1, y] // 2
    if right_cut:
        for y in range(ch):
            px[cw - 1, y] = 0
            if cw > 1:
                px[cw - 2, y] = px[cw - 2, y] // 2
    return a

atlas = Image.new("RGBA", (atlas_w, atlas_h), (0, 0, 0, 0))
stats = {"sheets": len(sheet_paths), "nudged": 0, "shrunk": 0, "empty": 0}

for sheet_idx, path in enumerate(sheet_paths):
    im = Image.open(path).convert("RGBA")
    w, h = im.size
    r, g, b, a = im.split()
    a = a.point(alpha_clean_lut)
    # Zero RGB where alpha is 0 so hidden fringe pixels never bleed
    im_clean = Image.merge("RGBA", (r, g, b, a))

    # Row alpha sum via C-accelerated BOX resize
    row_means = list(a.resize((1, h), Image.Resampling.BOX).getdata())
    row_costs = [m * w / 255.0 for m in row_means]
    ys = cuts(h, row_costs)

    row_base_scale = inner / max(w / 8.0, h / 8.0)

    for j in range(8):
        top, bot = ys[j], ys[j + 1]
        ch = bot - top
        band_a = a.crop((0, top, w, bot))
        col_means = list(band_a.resize((w, 1), Image.Resampling.BOX).getdata())
        col_costs = [m * ch / 255.0 * 5.0 for m in col_means]
        xs = cuts(w, col_costs)

        for i in range(8):
            left, right = xs[i], xs[i + 1]
            cw = right - left
            cell = im_clean.crop((left, top, right, bot))
            cr, cg, cb, ca = cell.split()
            ca = feather_border(ca, j > 0, j < 7, i > 0, i < 7)
            cell = Image.merge("RGBA", (cr, cg, cb, ca))

            bbox = ca.point(bbox_lut).getbbox()
            if bbox is None:
                stats["empty"] += 1
                raise RuntimeError(f"Empty cell at sheet={sheet_idx} row={j} col={i}")

            bw = bbox[2] - bbox[0]
            bh = bbox[3] - bbox[1]
            cell_scale = min(row_base_scale, inner / max(1, bw, bh))
            if cell_scale < row_base_scale - 1e-6:
                stats["shrunk"] += 1

            nw = max(1, round(cw * cell_scale))
            nh = max(1, round(ch * cell_scale))
            sx = nw / cw
            sy = nh / ch

            # Anchor at the cell center so frame motion is never jittered by per-frame centroid shifts.
            # Nudge only the minimum pixels needed to keep the scaled bbox within [margin, tile - margin].
            px_pos = round(tile / 2.0 - (cw / 2.0) * sx)
            py_pos = round(tile / 2.0 - (ch / 2.0) * sy)
            b_left = px_pos + bbox[0] * sx
            b_top = py_pos + bbox[1] * sy
            b_right = px_pos + bbox[2] * sx
            b_bot = py_pos + bbox[3] * sy

            orig_px, orig_py = px_pos, py_pos
            if b_left < margin:
                px_pos += math.ceil(margin - b_left)
            if b_right > tile - margin:
                px_pos -= math.ceil(b_right - (tile - margin))
            if b_top < margin:
                py_pos += math.ceil(margin - b_top)
            if b_bot > tile - margin:
                py_pos -= math.ceil(b_bot - (tile - margin))
            if px_pos != orig_px or py_pos != orig_py:
                stats["nudged"] += 1

            # Downsample in premultiplied RGBa space with exact area-weighted BOX filter
            cell_pm = cell.convert("RGBa").resize((nw, nh), Image.Resampling.BOX)
            cell_out = cell_pm.convert("RGBA")

            tile_img = Image.new("RGBA", (tile, tile), (0, 0, 0, 0))
            # Paste clipped strictly inside [1, tile - 1] so a 1px transparent border is guaranteed
            tile_img.paste(cell_out, (px_pos, py_pos))
            # Guarantee clean 1px transparent border on all 4 edges for zero linear-filter bleed
            ta = tile_img.getchannel("A")
            tpx = ta.load()
            for k in range(tile):
                tpx[k, 0] = 0
                tpx[k, tile - 1] = 0
                tpx[0, k] = 0
                tpx[tile - 1, k] = 0
            tr, tg, tb, _ = tile_img.split()
            ta = ta.point(alpha_clean_lut)
            tile_img = Image.merge("RGBA", (tr, tg, tb, ta))

            idx = sheet_idx * 64 + j * 8 + i
            tx = (idx % cols) * tile
            ty = (idx // cols) * tile
            atlas.paste(tile_img, (tx, ty))

atlas.save(out_path, format="WEBP", quality=90, alpha_quality=95, method=6)
print(json.dumps(stats))
`;

const packStats = execFileSync("python3", ["-c", pyPack, JSON.stringify(sheetPaths), outPath], {
  encoding: "utf8",
});
manifest.resampler = "premultiplied-box";
manifest.margin = 2;
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
process.stdout.write(packStats);
