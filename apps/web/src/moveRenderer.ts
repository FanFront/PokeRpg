import * as T from "three";
import { vfxSettings as prefs } from "./vfxSettings";
import hdManifest from "../../../docs/move-vfx-hd.json";

export const STRIDE = 16;
export const atlasPath = "/moves.webp";
export function atlasRow(id: number, level: number) {
  return id < 18
    ? id * 4 + (level === 6 ? 3 : level === 5 ? 2 : level >= 3 ? 1 : 0)
    : id + 54;
}

export interface HdBeamSpec {
  col: number;
  rowStart: number;
  variants: number;
  source: string;
  scrollSpeed: number;
  heightRatio: number;
}

export interface HdMoveEntry {
  id: number;
  levels: number[];
  name: string;
  page: "sq128" | "sq256";
  row: number;
  projection:
    | "billboard"
    | "ground_and_burst"
    | "vertical_pillar"
    | "ground_arc"
    | "beam_3part"
    | "polar_ring";
  anchor: number[];
  yOffset: number;
  scale: number;
  spin: number;
  chargeFrames?: number[];
  motionFrames?: number[];
  muzzleFrames?: number[];
  impactFrames?: number[];
  layer: "world" | "ground";
  beam?: HdBeamSpec;
}

const hdLookup = new Map<string, HdMoveEntry>();
for (const entry of hdManifest.entries as HdMoveEntry[]) {
  for (const lv of entry.levels) {
    hdLookup.set(`${entry.id}:${lv}`, entry);
  }
}

export function hdMoveEntry(id: number, level: number): HdMoveEntry | null {
  return hdLookup.get(`${id}:${level}`) ?? null;
}

const TILT_X = -0.28;
const COS_TILT = Math.cos(0.28);
const SIN_TILT = Math.sin(0.28);

function isDebugHitboxes() {
  if (typeof window === "undefined") return false;
  return (
    Boolean((window as { __DEBUG_HITBOXES__?: boolean }).__DEBUG_HITBOXES__) ||
    /(?:^|[?&])debugHitboxes=1(?:&|$)/.test(window.location?.search || "")
  );
}

const vertexShader = `
attribute vec4 aMeta, aSize;
varying vec4 meta, dim;
varying vec2 p;
void main() {
  meta = aMeta;
  dim = aSize;
  p = position.xy * 2.0;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}`;

// Crisp HD-2D pixel sprite shader (NearestFilter, SRGB texture decoded to linear).
// Keeps dark #251e38 silhouettes intact on bright grass while pushing luminous cores >1.0 HDR for Bloom.
const hdArtFragmentShader = `
uniform sampler2D atlas;
uniform vec2 grid;
uniform float glow, previewMode;
varying vec4 meta, dim;
varying vec2 p;
void main() {
  float idx = meta.x;
  vec2 cell = vec2(mod(idx, grid.x), floor(idx / grid.x));
  vec2 local = 0.5 + p * vec2(0.496, -0.496);
  vec2 uv = (cell + local) / grid;
  vec4 c = texture2D(atlas, uv);
  if (c.a < 0.08) discard;
  float lum = dot(c.rgb, vec3(0.299, 0.587, 0.114));
  float coreMask = smoothstep(0.42, 0.90, lum);
  float tierBoost = dim.z;
  if (previewMode > 0.5) {
    // Move guide renders straight to sRGB canvas (no EffectComposer/OutputPass).
    float lift = coreMask * (0.14 + glow * 0.24 + tierBoost * 0.12);
    vec3 col = c.rgb * (1.0 + lift) + vec3(1.0, 0.96, 0.84) * lift * 0.18;
    col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));
    gl_FragColor = vec4(col, c.a * meta.y);
  } else {
    float hdrBoost = coreMask * (0.42 + glow * 1.45 + tierBoost * 0.35);
    vec3 col = c.rgb * (1.0 + hdrBoost) + vec3(1.0, 0.97, 0.86) * hdrBoost * 0.22;
    gl_FragColor = vec4(col, c.a * meta.y);
  }
}`;

// Seamless horizontally scrolling 3-part beam strip shader.
// aMeta = (beamCol, opacity, variantRow, 0)
// aSize = (uRepeat, scrollSpeed, coreBoost, 0)
const hdBeamFragmentShader = `
uniform sampler2D atlas;
uniform vec2 grid;
uniform float clock, glow, previewMode;
varying vec4 meta, dim;
varying vec2 p;
void main() {
  float colIdx = meta.x;
  float rowIdx = meta.z;
  float uLocal = fract((p.x * 0.5 + 0.5) * dim.x - clock * dim.y);
  float vLocal = 0.5 - p.y * 0.492;
  vec2 uv = (vec2(colIdx, rowIdx) + vec2(uLocal, vLocal)) / grid;
  vec4 c = texture2D(atlas, uv);
  if (c.a < 0.08) discard;
  // Soften start/end fade very slightly right at cap joints
  float edgeFade = smoothstep(0.0, 0.03, p.x * 0.5 + 0.5) * smoothstep(1.0, 0.97, p.x * 0.5 + 0.5);
  float lum = dot(c.rgb, vec3(0.299, 0.587, 0.114));
  float coreMask = smoothstep(0.42, 0.92, lum);
  if (previewMode > 0.5) {
    float lift = coreMask * (0.16 + glow * 0.28 + dim.z * 0.14);
    vec3 col = c.rgb * (1.0 + lift) + vec3(1.0, 0.95, 0.84) * lift * 0.2;
    col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));
    gl_FragColor = vec4(col, c.a * meta.y * edgeFade);
  } else {
    float hdrBoost = coreMask * (0.55 + glow * 1.65 + dim.z * 0.35);
    vec3 col = c.rgb * (1.0 + hdrBoost) + vec3(1.0, 0.96, 0.86) * hdrBoost * 0.22;
    gl_FragColor = vec4(col, c.a * meta.y * edgeFade);
  }
}`;

// Legacy fallback shader for un-remastered rows still stored in /moves.webp.
const legacyArtFragmentShader = `
uniform sampler2D atlas;
uniform float glow, previewMode;
varying vec4 meta, dim;
varying vec2 p;
void main() {
  float i = meta.x;
  vec2 cell = vec2(mod(i, 32.0), floor(i / 32.0));
  vec2 uv = (cell + 0.5 + p * vec2(0.492, -0.492)) / vec2(32.0, 38.0);
  vec4 c = texture2D(atlas, uv);
  if (c.a < 0.04) discard;
  float lum = dot(c.rgb, vec3(0.299, 0.587, 0.114));
  if (previewMode > 0.5) {
    float boost = smoothstep(0.32, 0.92, lum) * (glow * 0.26 + dim.z * 0.14);
    vec3 col = min(vec3(1.0), c.rgb * (1.0 + boost) + vec3(1.0, 0.97, 0.88) * boost * 0.22);
    gl_FragColor = vec4(col, c.a * meta.y);
  } else {
    vec3 lin = pow(max(c.rgb, vec3(0.0)), vec3(2.2));
    float boost = smoothstep(0.38, 0.92, lum) * (0.28 + glow * 0.95 + dim.z * 0.28);
    lin = lin * (1.0 + boost) + vec3(1.0, 0.95, 0.82) * boost * 0.16;
    gl_FragColor = vec4(lin, c.a * meta.y);
  }
}`;

// Unified world-space pixel-grid polar shader for large radial VFX (water ripples, shockwaves, magic circles).
// Samples tiny seamless 256x64 strips in polar coordinates AFTER quantizing to the global axis-aligned world pixel grid,
// guaranteeing 100% uniform square pixels (zero mixels, zero rotation aliasing) at any radius!
// aMeta = (styleTier 0..3, opacity, progress 0..1, stage 0..2)
// aSize = (halfW, halfH, trueHitboxRadius, ageSec)
const hdPolarFragmentShader = `
uniform sampler2D polarAtlas;
uniform float clock, glow, previewMode;
varying vec4 meta, dim;
varying vec2 p;

float bayer4(vec2 c) {
  vec2 m = mod(floor(c), 4.0);
  int x = int(m.x);
  int y = int(m.y);
  int idx = y * 4 + x;
  if (idx == 0) return 0.0 / 16.0;
  if (idx == 1) return 8.0 / 16.0;
  if (idx == 2) return 2.0 / 16.0;
  if (idx == 3) return 10.0 / 16.0;
  if (idx == 4) return 12.0 / 16.0;
  if (idx == 5) return 4.0 / 16.0;
  if (idx == 6) return 14.0 / 16.0;
  if (idx == 7) return 6.0 / 16.0;
  if (idx == 8) return 3.0 / 16.0;
  if (idx == 9) return 11.0 / 16.0;
  if (idx == 10) return 1.0 / 16.0;
  if (idx == 11) return 9.0 / 16.0;
  if (idx == 12) return 15.0 / 16.0;
  if (idx == 13) return 7.0 / 16.0;
  if (idx == 14) return 13.0 / 16.0;
  return 5.0 / 16.0;
}

void main() {
  const float PPU = 32.0; // Unified world-space pixel grid (matches terrain 24px/u & 48px sprites)
  vec2 rawPos = p * dim.xy;
  vec2 gridCell = floor(rawPos * PPU);
  vec2 q = (gridCell + 0.5) / PPU;

  float dist = length(q);
  float R = max(0.35, dim.z);
  float rn = dist / R; // 1.0 == exact collision hitbox boundary
  if (rn > 1.18) discard;

  float ang = atan(q.y, q.x);
  float uAng = fract(ang / 6.28318530718);
  // Integer wrap count keeps arc-length pixel scale consistent as radius grows from Lv.1 to Lv.6.
  float angTile = max(2.0, floor(R * 1.1 + 0.5));

  float tier = meta.x;      // 0: Lv1-2, 1: Lv3-4, 2: Lv5, 3: Lv6 Abyssal Tide
  float opacity = meta.y;
  float prog = clamp(meta.z, 0.0, 1.0);
  float stage = meta.w;
  float age = dim.w;
  bool abyssal = tier >= 2.5;
  bool highTier = tier >= 1.5;

  float dither = bayer4(gridCell);

  // Sample Row 0: wave crests (R), foam clusters (G), radial streaks (B)
  vec2 waveUv = vec2(fract(uAng * angTile - age * (abyssal ? 0.22 : 0.12)), clamp(rn * 0.45, 0.01, 0.49));
  vec3 waveTex = texture2D(polarAtlas, waveUv).rgb;

  // Sample Row 1: Worley caustics (R), secondary caustics (G), sparkle dots (B)
  vec2 caustUv = vec2(
    fract(uAng * angTile + age * 0.16 + rn * (abyssal ? 0.30 : 0.15)),
    0.51 + fract(rn * 1.45 - age * (abyssal ? 1.35 : 0.85)) * 0.48
  );
  vec3 caustTex = texture2D(polarAtlas, caustUv).rgb;

  // Secondary counter-rotating foam sample for organic splash tips
  vec2 foamUv = vec2(fract(uAng * (angTile + 1.0) + age * 0.20 + 0.37), clamp(0.18 + prog * 0.26, 0.01, 0.49));
  vec3 foamTex = texture2D(polarAtlas, foamUv).rgb;

  // Palette stop: 0=discard, 1=ink outline, 2=deep sapphire, 3=cerulean, 4=icy cyan, 5=foam white
  int stop = 0;
  float pxAlpha = 1.0;

  if (stage < 0.5) {
    // Stage 0: Compact inward-gathering water vortex charge
    float target = mix(0.62, 0.26, prog);
    float dR = abs(rn - target + (waveTex.r - 0.5) * 0.05);
    if (dR < 0.025) stop = 5;
    else if (dR < 0.065) stop = (waveTex.g > 0.45) ? 4 : 3;
    else if (dR < 0.092) stop = 2;
    else if (dR < 0.11) stop = 1;
    else if (rn < target && rn > 0.14 && caustTex.r > 0.56 + dither * 0.22) {
      stop = caustTex.r > 0.78 ? 4 : 3;
      pxAlpha = 0.75;
    }
    if (stop > 0 && prog < 0.35 && dither > prog * 2.8) stop = 0;
  } else if (stage < 1.5) {
    // Stage 1: Active outward surging tidal ring aligned to exact collision boundary R
    float ease = 1.0 - pow(1.0 - prog, 2.3);
    float front = mix(0.24, 0.96, ease);
    float crestNoise = (waveTex.r - 0.5) * 0.10 + (foamTex.r - 0.5) * 0.05;
    float waveW = abyssal ? 0.26 : highTier ? 0.23 : 0.20;
    // u = 0 at leading edge, u = 1 at trailing tail of primary wave wall
    float u = (front + crestNoise - rn) / waveW;

    // 1. Delicate scattered splash droplets ahead of the wave crest (no chunky slab!)
    float ahead = rn - (front + crestNoise);
    if (ahead > 0.015 && ahead < 0.14) {
      float dropChance = foamTex.g * 0.65 + caustTex.b * 0.55 - ahead * 3.8;
      if (dropChance > 0.62) stop = 5;
      else if (dropChance > 0.48) stop = 4;
      else if (dropChance > 0.38 && caustTex.b > 0.45) stop = 1;
    }

    // 2. Primary wave wall with crisp 1px outer ink rim, thin white foam crest, and caustic cerulean body
    if (u >= -0.04 && u <= 1.0) {
      if (u < 0.055) {
        stop = 1; // crisp outer indigo ink silhouette
      } else if (u < 0.20) {
        // Thin blazing white foam crest broken organically by waveTex.g
        stop = (waveTex.g > 0.28 || u < 0.12) ? 5 : 4;
      } else if (u < 0.42) {
        // Bright churning seafoam turquoise band
        stop = (caustTex.r > 0.66) ? 5 : (foamTex.g > 0.32 ? 4 : 3);
      } else if (u < 0.78) {
        // Rich sapphire body laced with crisp Voronoi caustic ridges
        stop = (caustTex.r > 0.72) ? 4 : (waveTex.b > 0.42 ? 3 : 2);
      } else {
        // Trailing frothy edge dissolves cleanly with Bayer 4x4 pixel dither
        float tailFade = (1.0 - u) / 0.22;
        if (tailFade > dither * 0.95) {
          stop = (caustTex.g > 0.68) ? 3 : 2;
        }
      }
    }

    // 3. Secondary concentric inner ripple (keeps center clear & readable around caster sprite)
    if (stop == 0 && rn < front - waveW * 0.95 && rn > 0.18) {
      float r2 = front * (abyssal ? 0.64 : 0.58);
      float d2 = abs(rn - r2 + (caustTex.g - 0.5) * 0.045);
      if (d2 < 0.018) stop = (waveTex.g > 0.45) ? 5 : 4;
      else if (d2 < 0.042) stop = 3;
      else if (d2 < 0.056 && tier >= 0.5) stop = 2;
      else if (caustTex.r > 0.68 + dither * 0.24) {
        // Crisp bright interior caustic web (NO dark ink fill!)
        stop = caustTex.r > 0.86 ? 4 : 3;
        pxAlpha = 0.72;
      }
    }

    // 4. Lv.5 outer crisp spray ring
    if (stop == 0 && highTier && !abyssal) {
      float dCrown = abs(rn - (front + 0.095));
      if (dCrown < 0.022 && waveTex.b > 0.58) stop = 4;
    }

    // 5. Lv.6 Abyssal Tide evolution: crisp 8-point diamond sea-rune ring (bioluminescent aqua + indigo rim)
    if (abyssal) {
      float rEvo = front * 0.64;
      float sectorAng = 6.28318530718 / 8.0;
      float relA = mod(ang - age * 2.4 + sectorAng * 0.5, sectorAng) - sectorAng * 0.5;
      float diamond = abs(rn - rEvo) + abs(relA) * rEvo * 0.72;
      if (diamond < 0.030) stop = 5;
      else if (diamond < 0.055) stop = 4;
      else if (diamond < 0.072) stop = 2;
      else if (diamond < 0.088 && stop == 0) stop = 1;
    }

    // Fade very gently only in final 12% of active surge
    if (prog > 0.88) {
      float endFade = (1.0 - prog) / 0.12;
      if (endFade < dither * 0.85) stop = 0;
    }
  } else {
    // Stage 2: Impact break & crisp Bayer-dithered foam/droplet dissipation
    float breakR = mix(0.95, 1.12, prog);
    float crestNoise = (waveTex.r - 0.5) * 0.12;
    float dBreak = abs(rn - (breakR + crestNoise));
    float arcMask = waveTex.g * 0.6 + foamTex.g * 0.5;
    float fade = 1.0 - prog;

    if (dBreak < 0.085 * (0.5 + fade * 0.5) && arcMask > prog * 0.75 + dither * 0.22) {
      if (dBreak < 0.026) stop = 5;
      else if (dBreak < 0.052) stop = 4;
      else if (dBreak < 0.072) stop = 3;
      else stop = 1;
    } else if (rn > breakR - 0.24 && rn < breakR + 0.12 && caustTex.b > 0.60 + prog * 0.28) {
      stop = caustTex.b > 0.80 ? 5 : 4;
    } else {
      float trailR = mix(0.70, 0.50, prog);
      float dTrail = abs(rn - trailR);
      if (dTrail < 0.024 && waveTex.r > 0.36 + prog * 0.45 && dither < fade * 1.1) {
        stop = dTrail < 0.012 ? 4 : 3;
      }
    }
  }

  if (stop == 0) discard;

  // HD-2D crisp indexed pixel palette (Day & Night dual readability!)
  vec3 col;
  if (stop == 1) {
    col = abyssal ? vec3(0.08, 0.06, 0.22) : vec3(0.11, 0.15, 0.30);
  } else if (stop == 2) {
    col = abyssal ? vec3(0.14, 0.20, 0.66) : vec3(0.09, 0.36, 0.78);
  } else if (stop == 3) {
    col = abyssal ? vec3(0.12, 0.66, 0.88) : vec3(0.16, 0.70, 0.93);
  } else if (stop == 4) {
    col = abyssal ? vec3(0.42, 0.98, 0.94) : vec3(0.54, 0.93, 1.0);
  } else {
    col = vec3(0.98, 1.0, 1.0);
  }

  float coreMask = (stop == 5) ? 1.0 : (stop == 4 ? 0.45 : 0.0);
  if (previewMode > 0.5) {
    // Boost white foam slightly so 80% ally opacity still reads crisp & luminous over dark navy
    float finalAlpha = (stop == 5) ? min(1.0, opacity * 1.2) : opacity * pxAlpha;
    gl_FragColor = vec4(col, finalAlpha);
  } else {
    // Linear HDR for main scene + UnrealBloomPass: dark outline stays sharp, white foam shimmers!
    vec3 lin = pow(max(col, vec3(0.0)), vec3(2.2));
    float hdrBoost = coreMask * (0.45 + glow * 1.15);
    lin = lin * (1.0 + hdrBoost);
    gl_FragColor = vec4(lin, opacity * pxAlpha);
  }
}`;

// Pixel-stepped ground-plane rune / telegraph shader (lives inside worldScene below sprites).
// Ally projectiles/small orbs skip rings; ally zones draw a delicate arcane halo; enemy/Boss draw crimson-gold runes.
const groundRuneFragmentShader = `
uniform float clock, previewMode;
varying vec4 meta, dim;
varying vec2 p;
void main() {
  vec2 rawQ = p * dim.xy;
  // Crisp fine pixel-grid quantization gives runes authentic HD-2D filigree without chunky blocks.
  vec2 q = floor(rawQ * 24.0 + 0.5) / 24.0;
  float r = dim.z;
  float d = length(vec2(max(abs(q.x) - dim.w, 0.0), q.y)) - r;
  float angle = atan(q.y, q.x);
  if (meta.w > 0.0 && meta.w < 3.05) {
    float a = abs(angle) - meta.w;
    d = max(d, length(q) * sin(clamp(a, -1.57, 1.57)));
  }
  if (d > 0.14) discard;
  bool enemy = meta.y > 0.5;
  bool boss = meta.y > 1.5;
  bool warning = meta.z >= 0.0;
  float opacity = -meta.x;

  if (!enemy) {
    // Ally ground halo: ultra-delicate stepped cyan-mint perimeter strictly beneath feet (no dark filled disc).
    float ring = (1.0 - smoothstep(0.012, 0.045, abs(d))) * step(0.42, fract(angle * 4.46 + clock * 0.35));
    float fill = 0.0;
    float alpha = max(ring * 0.18, fill) * opacity;
    if (alpha < 0.008) discard;
    vec3 col = vec3(0.46, 0.92, 1.0);
    if (previewMode < 0.5) col = pow(col, vec3(2.2));
    gl_FragColor = vec4(col, alpha);
    return;
  }

  // Enemy / Boss pixel-art crimson-gold rune & corridor
  float border = 1.0 - smoothstep(0.01, 0.055, abs(d));
  float outerDark = 1.0 - smoothstep(0.04, 0.095, abs(d + 0.02));
  vec3 crimson = vec3(0.95, 0.16, 0.24);
  vec3 gold = vec3(1.0, 0.78, 0.24);
  vec3 darkBase = vec3(0.14, 0.02, 0.06);

  if (warning) {
    float dashCoord = dim.w > 0.0 ? q.x * 2.2 - clock * 1.4 : angle * 3.82 + clock * 0.6;
    float ticks = step(0.28, fract(dashCoord));
    float sweep = d + r * (1.0 - meta.z);
    float innerWave = (1.0 - smoothstep(0.015, 0.065, abs(sweep))) * (d < 0.02 ? 1.0 : 0.0);
    float crossChev = 0.0;
    if (dim.w > 0.0 && d < -0.04) {
      float chev = fract((q.x + abs(q.y) * 0.75) * 0.85 - clock * 2.2);
      crossChev = step(0.78, chev) * 0.30;
    }
    vec3 col = mix(darkBase, crimson, max(border * ticks, 0.35));
    col = mix(col, gold, max(innerWave, boss ? border * step(0.72, fract(dashCoord * 2.0)) : 0.0));
    col = mix(col, gold * 0.9, crossChev);
    float fill = d < 0.0 ? (boss ? 0.20 : 0.14) : 0.0;
    float alpha = max(max(fill, crossChev), max(outerDark * 0.52, max(border * ticks * 0.92, innerWave * 0.95))) * opacity;
    if (alpha < 0.01) discard;
    if (previewMode < 0.5) col = pow(col, vec3(2.2)) * (1.0 + innerWave * 0.55);
    gl_FragColor = vec4(col, alpha);
  } else {
    float pulse = boss ? (0.72 + 0.28 * sin(clock * 11.0)) : 1.0;
    float fill = d < 0.0 ? 0.07 : 0.0;
    vec3 col = mix(darkBase, mix(crimson, gold, boss ? 0.35 * pulse : 0.1), border);
    float alpha = max(fill, max(outerDark * 0.4, border * 0.65 * pulse)) * opacity;
    if (alpha < 0.01) discard;
    if (previewMode < 0.5) col = pow(col, vec3(2.2));
    gl_FragColor = vec4(col, alpha);
  }
}`;

// Post-process high-priority rim (ONLY enemy/Boss attacks or ?debugHitboxes=1).
// Razor-thin edge prevents lethal hazards from ever disappearing behind Bloom or ultimates.
const priorityRimFragmentShader = `
uniform float clock, dpr, debugHitboxes;
varying vec4 meta, dim;
varying vec2 p;
void main() {
  vec2 q = p * dim.xy;
  float r = dim.z;
  float d = length(vec2(max(abs(q.x) - dim.w, 0.0), q.y)) - r;
  float aa = max(0.0008, fwidth(d));
  float angle = atan(q.y, q.x);
  if (meta.w > 0.0 && meta.w < 3.05) {
    float a = abs(angle) - meta.w;
    d = max(d, length(q) * sin(clamp(a, -1.57, 1.57)));
  }
  bool enemy = meta.y > 0.5;
  bool boss = meta.y > 1.5;
  float s = max(1.0, dpr);
  float edge = abs(d) / aa;
  float alpha = 0.0;
  vec3 col = vec3(1.0, 0.2, 0.28);

  if (enemy) {
    float width = (boss ? 1.25 : 0.9) * s;
    float line = 1.0 - smoothstep(max(0.1, width - 0.42 * s), width + 0.42 * s, edge);
    float dark = 1.0 - smoothstep(width + 0.2 * s, width + 0.95 * s, edge);
    float mask = meta.z >= 0.0 ? step(0.28, fract(dim.w > 0.0 ? q.x * 1.9 : angle * 3.1831)) : 1.0;
    vec3 tint = boss ? mix(vec3(1.0, 0.16, 0.26), vec3(1.0, 0.82, 0.26), 0.35 + 0.35 * sin(clock * 10.0)) : vec3(1.0, 0.18, 0.26);
    if (boss && meta.z >= 0.0) {
      float insetWorld = min(4.2 * s * aa, r * 0.42);
      float innerRing = (1.0 - smoothstep(0.35 * s, 1.15 * s, abs(d + insetWorld) / aa)) * (0.55 + 0.45 * sin(clock * 9.0));
      line = max(line * mask, innerRing);
    } else {
      line *= mask;
    }
    col = mix(vec3(0.09, 0.01, 0.04), tint, line);
    alpha = max(line * (boss ? 0.95 : 0.78), dark * mask * 0.48) * (-meta.x);
  }
  if (debugHitboxes > 0.5) {
    float dbg = 1.0 - smoothstep(0.25 * s, 1.0 * s, edge);
    col = mix(col, enemy ? vec3(1.0, 0.95, 0.1) : vec3(0.15, 1.0, 0.35), dbg);
    alpha = max(alpha, dbg);
  }
  if (alpha < 0.008) discard;
  gl_FragColor = vec4(col, alpha);
}`;

function makeBatch(
  parent: T.Object3D,
  order: number,
  capacity: number,
  uniforms: T.ShaderMaterialParameters["uniforms"],
  fragmentShader: string,
  depthTest: boolean,
) {
  const geo = new T.PlaneGeometry();
  const meta = new T.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
  const size = new T.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
  geo.setAttribute("aMeta", meta);
  geo.setAttribute("aSize", size);
  const mat = new T.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    depthTest,
    depthWrite: false,
    side: T.FrontSide,
  });
  const mesh = new T.InstancedMesh(geo, mat, capacity);
  mesh.count = 0;
  mesh.renderOrder = order;
  mesh.frustumCulled = false;
  parent.add(mesh);

  const m = new T.Matrix4();
  const qRot = new T.Quaternion();
  const euler = new T.Euler(0, 0, 0, "XYZ");
  const posVec = new T.Vector3();
  const sclVec = new T.Vector3();

  function pushMatrix(
    mx: number,
    my: number,
    mz: number,
    mw: number,
    mh: number,
    m0: number,
    m1: number,
    m2: number,
    m3: number,
    s0: number,
    s1: number,
    s2: number,
    s3: number,
  ) {
    if (mesh.count >= capacity) return;
    const i = mesh.count++;
    mesh.setMatrixAt(i, m);
    meta.setXYZW(i, m0, m1, m2, m3);
    size.setXYZW(i, s0, s1, s2, s3);
    void mx;
    void my;
    void mz;
    void mw;
    void mh;
  }

  return {
    addGround(
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      a: number,
      tile: number,
      opacity: number,
      time = 0,
      sector = 0,
      s0 = w / 2,
      s1 = h / 2,
      s2 = 0,
      s3 = 0,
    ) {
      if (mesh.count >= capacity) return;
      if (tile >= 0 && opacity <= 0.001) return;
      if (tile < 0 && tile > -0.001) return;
      const c = Math.cos(a);
      const s = Math.sin(a);
      m.set(c * w, s * h, 0, x, 0, 0, 1, y, s * w, -c * h, 0, z, 0, 0, 0, 1);
      pushMatrix(x, y, z, w, h, tile, opacity, time, sector, s0, s1, s2, s3);
    },
    addBillboard(
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      roll: number,
      tile: number,
      opacity: number,
      coreBoost = 0,
    ) {
      if (mesh.count >= capacity || opacity <= 0.001) return;
      euler.set(TILT_X, 0, roll, "XYZ");
      qRot.setFromEuler(euler);
      posVec.set(x, y, z);
      sclVec.set(w, h, 1);
      m.compose(posVec, qRot, sclVec);
      pushMatrix(x, y, z, w, h, tile, opacity, 0, 0, w / 2, h / 2, coreBoost, 0);
    },
    start() {
      mesh.count = 0;
    },
    end() {
      mesh.visible = mesh.count > 0;
      if (mesh.visible) {
        for (const attr of [mesh.instanceMatrix, meta, size]) {
          attr.clearUpdateRanges();
          attr.addUpdateRange(0, mesh.count * attr.itemSize);
          attr.needsUpdate = true;
        }
      }
    },
    dispose() {
      geo.dispose();
      mat.dispose();
      mesh.dispose();
      parent.remove(mesh);
    },
  };
}

function loadPixelTexture(url: string, linear = false, data = false) {
  const tex = new T.TextureLoader().load(url, undefined, undefined, (e) =>
    console.error("VFX atlas load error:", url, e),
  );
  tex.flipY = false;
  tex.generateMipmaps = false;
  tex.magFilter = tex.minFilter = linear ? T.LinearFilter : T.NearestFilter;
  if (data) tex.colorSpace = T.NoColorSpace;
  else if (!linear) tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

export function moveRenderer(worldScene?: T.Scene) {
  const ownsWorldGroup = !worldScene;
  const worldGroup = new T.Group();
  worldGroup.name = "combat-vfx-world";
  const internalWorldScene = ownsWorldGroup ? new T.Scene() : null;
  (worldScene ?? internalWorldScene!).add(worldGroup);

  const overlayScene = new T.Scene();

  const legacyAtlas = loadPixelTexture(atlasPath, true);
  const hd128Atlas = loadPixelTexture(hdManifest.pages.sq128.path, false);
  const hd256Atlas = loadPixelTexture(hdManifest.pages.sq256.path, false);
  const hdBeamAtlas = loadPixelTexture(hdManifest.pages.beams.path, false);
  const hdPolarAtlas = loadPixelTexture(hdManifest.pages.polar.path, false, true);

  const sharedGlow = { value: 0 };
  const sharedPreview = { value: 0 };
  const sharedClock = { value: 0 };
  const sharedDpr = { value: 1 };
  const sharedDebug = { value: 0 };

  const hd128Uniforms = {
    atlas: { value: hd128Atlas },
    grid: {
      value: new T.Vector2(hdManifest.pages.sq128.cols, hdManifest.pages.sq128.rows),
    },
    glow: sharedGlow,
    previewMode: sharedPreview,
  };
  const hd256Uniforms = {
    atlas: { value: hd256Atlas },
    grid: {
      value: new T.Vector2(hdManifest.pages.sq256.cols, hdManifest.pages.sq256.rows),
    },
    glow: sharedGlow,
    previewMode: sharedPreview,
  };
  const hdBeamUniforms = {
    atlas: { value: hdBeamAtlas },
    grid: {
      value: new T.Vector2(hdManifest.pages.beams.cols, hdManifest.pages.beams.rows),
    },
    clock: sharedClock,
    glow: sharedGlow,
    previewMode: sharedPreview,
  };
  const hdPolarUniforms = {
    polarAtlas: { value: hdPolarAtlas },
    clock: sharedClock,
    glow: sharedGlow,
    previewMode: sharedPreview,
  };
  const legacyUniforms = {
    atlas: { value: legacyAtlas },
    glow: sharedGlow,
    previewMode: sharedPreview,
  };
  const runeUniforms = {
    clock: sharedClock,
    previewMode: sharedPreview,
  };
  const rimUniforms = {
    clock: sharedClock,
    dpr: sharedDpr,
    debugHitboxes: sharedDebug,
  };

  // World-space depth-tested batches (participate in Bloom & scene depth sorting).
  const groundRunes = makeBatch(worldGroup, 2, 1024, runeUniforms, groundRuneFragmentShader, true);
  const hdPolar = makeBatch(worldGroup, 3, 256, hdPolarUniforms, hdPolarFragmentShader, true);
  const hdGround256 = makeBatch(worldGroup, 3, 512, hd256Uniforms, hdArtFragmentShader, true);
  const legacyArt = makeBatch(worldGroup, 4, 2048, legacyUniforms, legacyArtFragmentShader, true);
  const hdBeams = makeBatch(worldGroup, 5, 256, hdBeamUniforms, hdBeamFragmentShader, true);
  const hd128 = makeBatch(worldGroup, 6, 1024, hd128Uniforms, hdArtFragmentShader, true);
  const hd256 = makeBatch(worldGroup, 6, 1024, hd256Uniforms, hdArtFragmentShader, true);

  // Post-process high-priority overlay batches (never hidden by Bloom or player ultimates).
  const dangerRim = makeBatch(overlayScene, 2, 1024, rimUniforms, priorityRimFragmentShader, false);
  const bossDangerRim = makeBatch(overlayScene, 3, 512, rimUniforms, priorityRimFragmentShader, false);

  const batches = [
    groundRunes,
    hdPolar,
    hdGround256,
    legacyArt,
    hdBeams,
    hd128,
    hd256,
    dangerRim,
    bossDangerRim,
  ];
  const impacts: Float32Array[] = [];
  const pool: Float32Array[] = [];
  let load = 1 / 60;
  let focus = 0;

  const cinematic = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: { power: { value: 0 } },
      vertexShader:
        "varying vec2 p; void main(){p=position.xy;gl_Position=vec4(p,0.,1.);}",
      fragmentShader: `varying vec2 p;uniform float power;void main(){
        float ring=smoothstep(.18,1.25,length(p));
        float ang=atan(p.y,p.x);
        float ray=pow(max(0.,cos(ang*74.+sin(ang*17.)*5.)),18.);
        gl_FragColor=vec4(mix(vec3(.03,.02,.14),vec3(1.,.9,.65),ray),power*ring*.38);
      }`,
    }),
  );
  cinematic.frustumCulled = false;
  cinematic.renderOrder = -1;
  overlayScene.add(cinematic);

  function coreBoostFor(id: number, level: number) {
    if (id < 18) {
      if (level >= 6) return 1.0;
      if (level === 5) return 0.75;
      if (level === 4) return 0.45;
      if (level === 3) return 0.25;
      if (level === 2) return 0.15;
      return 0;
    }
    if (id < 66) {
      return level >= 3 ? 0.7 : level === 2 ? 0.35 : 0;
    }
    return 0;
  }

  function pickFrame(list: number[] | undefined, idx: number, fallback: number) {
    if (!list || list.length === 0) return fallback;
    return list[Math.min(list.length - 1, Math.max(0, idx))];
  }

  function drawHd(
    entry: HdMoveEntry,
    id: number,
    level: number,
    shape: number,
    stage: number,
    x: number,
    z: number,
    u: number,
    v: number,
    r: number,
    a: number,
    half: number,
    cx: number,
    cz: number,
    age: number,
    duration: number,
    progress: number,
    artOpacity: number,
    coreBoost: number,
    particleBudget: number,
  ) {
    if (entry.projection === "polar_ring") {
      // Axis-aligned quad so the shader's world-space pixel grid stays strictly square (zero mixels/rotation aliasing).
      const outerSpan = Math.max(1.15, r * 1.18);
      const tier = level >= 6 ? 3 : level >= 5 ? 2 : level >= 3 ? 1 : 0;
      const pProg = duration > 0 ? progress : (age * 1.4) % 1;
      hdPolar.addGround(
        cx,
        entry.yOffset,
        cz,
        outerSpan * 2,
        outerSpan * 2,
        0,
        tier,
        artOpacity,
        pProg,
        stage,
        outerSpan,
        outerSpan,
        r,
        age,
      );
      return;
    }

    const artBatch = entry.page === "sq128" ? hd128 : hd256;
    const hit = stage === 2;
    const line = shape === 2;
    const sector = shape === 3;
    const shot = shape === 0;
    const baseTile = entry.row * 8;
    const sparkIdx = baseTile + 7;
    const chargeIdx = Math.min(1, Math.floor(progress * 2));
    const motionSeq = entry.motionFrames ?? [2, 3, 4, 3];
    const motionIdx = motionSeq[Math.floor(age * 12) % motionSeq.length];
    const impactIdx = pickFrame(
      entry.impactFrames,
      Math.floor(progress * (entry.impactFrames?.length ?? 3)),
      5 + Math.min(2, Math.floor(progress * 3)),
    );
    const frameIdx = hit
      ? impactIdx
      : stage === 0
        ? pickFrame(entry.chargeFrames, chargeIdx, chargeIdx)
        : shot && duration > 0 && age < 0.08
          ? Math.floor(age * 25)
          : motionIdx;
    const tile = baseTile + frameIdx;

    const scale = entry.scale;
    const diameter =
      (shot ? 3.05 * r : Math.min(12.0, Math.max(0.95, r * 2.3))) * scale;

    if (entry.projection === "beam_3part" && entry.beam) {
      const bSpec = entry.beam;
      const beamLen = line ? Math.max(0.4, half * 2) : Math.max(1.2, r * 2.0);
      if (stage === 0) {
        // Telegraph charging orb anchored strictly at emitter (x, z).
        const chargeSize = Math.max(1.2, Math.min(3.4, r * 3.8));
        const cFrame = pickFrame(entry.chargeFrames, chargeIdx, 0);
        artBatch.addBillboard(
          x,
          entry.yOffset,
          z,
          chargeSize,
          chargeSize,
          age * 2.0,
          baseTile + cFrame,
          artOpacity,
          coreBoost + 0.3,
        );
        return;
      }

      // Active or impact beam (note Solar Beam emits shape=2, stage=2!).
      const beamW = Math.max(0.85, r * bSpec.heightRatio);
      const uRepeat = Math.max(0.5, beamLen / (beamW * 3.6));
      const variantRow = bSpec.rowStart + (Math.floor(age * 14) % bSpec.variants);
      const fade = hit ? Math.max(0.05, Math.min(1, (1 - progress) * 2.8)) : 1;
      const widthPulse = hit ? beamW * (0.75 + 0.45 * Math.sin(progress * Math.PI)) : beamW;
      hdBeams.addGround(
        cx,
        Math.max(0.18, entry.yOffset * 0.65),
        cz,
        beamLen,
        widthPulse,
        a,
        bSpec.col,
        artOpacity * fade,
        variantRow,
        0,
        uRepeat,
        bSpec.scrollSpeed,
        coreBoost + 0.35,
        0,
      );

      // Muzzle flare at beam origin (uses clean unclipped frames from manifest).
      const mList = entry.muzzleFrames ?? [2, 4];
      const mFrame = mList[Math.floor(age * 14) % mList.length];
      const mSize = Math.max(1.4, beamW * 1.45);
      const roll = Math.atan2(-Math.sin(a) * COS_TILT, Math.cos(a));
      artBatch.addBillboard(
        x,
        entry.yOffset,
        z,
        mSize,
        mSize,
        mFrame === 4 ? age * 3.2 : roll,
        baseTile + mFrame,
        artOpacity * fade,
        coreBoost + 0.45,
      );

      // Impact detonation burst at beam endpoint (u, v).
      if (line) {
        const iFrame = pickFrame(
          entry.impactFrames,
          Math.floor((hit ? progress : (age * 3.2) % 1) * (entry.impactFrames?.length ?? 3)),
          5,
        );
        const iSize = Math.max(1.6, beamW * 1.75);
        artBatch.addBillboard(
          u,
          entry.yOffset + 0.04,
          v,
          iSize,
          iSize,
          age * 1.5,
          baseTile + iFrame,
          artOpacity * fade,
          coreBoost + 0.5,
        );
      }
      return;
    }

    if (entry.projection === "vertical_pillar") {
      // Floor electric sigil sized strictly to collision diameter.
      const groundR = Math.max(0.95, r * 2.15);
      hdGround256.addGround(
        x,
        0.075,
        z,
        groundR,
        groundR,
        age * 1.8,
        baseTile + (hit ? 6 : 0),
        artOpacity * (hit ? Math.max(0.2, 1 - progress * 0.9) : 0.62),
        0,
        0,
        groundR / 2,
        groundR / 2,
        coreBoost + 0.35,
        0,
      );
      // Towering bottom-anchored vertical lightning bolt billboard tilted with sprites.
      const pillarH = Math.min(6.4, Math.max(4.8, r * 3.0));
      const pillarW = Math.min(4.6, Math.max(3.0, r * 2.25));
      artBatch.addBillboard(
        x,
        0.06 + pillarH * 0.46 * COS_TILT,
        z - pillarH * 0.46 * SIN_TILT,
        pillarW,
        pillarH,
        0,
        tile,
        artOpacity,
        coreBoost + 0.45,
      );
      return;
    }

    if (entry.projection === "ground_and_burst") {
      // Strictly top-down overhead swirling water vortex on the ground plane.
      const ringSize = Math.min(12.0, Math.max(1.1, r * 2.25 * scale));
      hdGround256.addGround(
        cx,
        entry.yOffset,
        cz,
        ringSize,
        ringSize,
        a + age * entry.spin,
        tile,
        artOpacity,
        0,
        0,
        ringSize / 2,
        ringSize / 2,
        coreBoost + 0.25,
        0,
      );
      if (hit && progress > 0.08 && progress < 0.85) {
        // Subtle second expanding splash echo ring.
        const echoSize = ringSize * (0.9 + progress * 0.25);
        hdGround256.addGround(
          cx,
          entry.yOffset + 0.015,
          cz,
          echoSize,
          echoSize,
          a - age * 2.1 + 0.7,
          baseTile + 6,
          artOpacity * (1 - progress) * 0.45,
          0,
          0,
          echoSize / 2,
          echoSize / 2,
          coreBoost + 0.3,
          0,
        );
      }
      return;
    }

    if (entry.projection === "ground_arc") {
      // Top-down curved right-facing wind crescent slash arc oriented along sector angle `a`.
      const isFullSector = sector && v >= 2.8;
      const sx = sector && !isFullSector ? x + Math.cos(a) * r * 0.42 : cx;
      const sz = sector && !isFullSector ? z + Math.sin(a) * r * 0.42 : cz;
      const arcSize = Math.min(11.0, Math.max(1.4, r * 2.1 * scale));
      if (prefs.trails > 0 && !hit) {
        hdGround256.addGround(
          sx - Math.cos(a) * arcSize * 0.14,
          entry.yOffset - 0.01,
          sz - Math.sin(a) * arcSize * 0.14,
          arcSize * 0.92,
          arcSize * 0.92,
          a,
          tile,
          artOpacity * 0.36 * prefs.trails,
          0,
          0,
          arcSize / 2,
          arcSize / 2,
          coreBoost * 0.5,
          0,
        );
      }
      hdGround256.addGround(
        sx,
        entry.yOffset,
        sz,
        arcSize,
        arcSize,
        a,
        tile,
        artOpacity,
        0,
        0,
        arcSize / 2,
        arcSize / 2,
        coreBoost + 0.25,
        0,
      );
      return;
    }

    // Default HD billboard (Flame Orbit Lv.1-2, Solar Corona Lv.6, etc.)
    const roll =
      entry.spin > 0
        ? age * entry.spin
        : shot && !hit && stage === 1
          ? Math.atan2(-Math.sin(a) * COS_TILT, Math.cos(a))
          : 0;
    const drawY = entry.yOffset + (shot && !hit ? Math.sin(age * 8 + id) * 0.03 : 0);

    if (
      shot &&
      stage === 1 &&
      entry.spin === 0 &&
      prefs.trails > 0 &&
      (!prefs.adaptive || load < 0.03)
    ) {
      const dist = diameter * 0.38;
      artBatch.addBillboard(
        x - Math.cos(a) * dist,
        drawY,
        z - Math.sin(a) * dist,
        diameter * 0.78,
        diameter * 0.66,
        roll,
        tile,
        artOpacity * 0.34 * prefs.trails,
        coreBoost * 0.4,
      );
    }

    // Subtle in-tier accent on Lv.2 & Lv.4 (never replaces main art).
    if (id < 18 && !hit && (level === 2 || level === 4)) {
      const orbitCount = level === 4 ? 2 : 1;
      for (let k = 0; k < orbitCount; k++) {
        const phase = age * (level === 4 ? -7.2 : 6.2) + k * Math.PI;
        const off = diameter * 0.32;
        artBatch.addBillboard(
          x + Math.cos(phase) * off,
          drawY + Math.sin(phase) * 0.08,
          z + Math.sin(phase) * off * 0.6,
          diameter * 0.34,
          diameter * 0.34,
          phase,
          sparkIdx,
          artOpacity * 0.72,
          coreBoost + 0.35,
        );
      }
    }

    // Main crisp HD-2D sprite frame.
    artBatch.addBillboard(
      x,
      drawY,
      z,
      diameter,
      diameter,
      roll,
      tile,
      artOpacity,
      coreBoost,
    );

    // Impact pixel scatter sparks scaled by prefs.particles.
    if (hit && particleBudget > 0 && progress > 0.12) {
      const count = Math.ceil(particleBudget * (level === 6 ? 5 : 3));
      for (let n = 0; n < count; n++) {
        const theta = n * 2.399 + id;
        const dist = diameter * progress * 0.62;
        artBatch.addBillboard(
          x + Math.cos(theta) * dist,
          drawY + progress * 0.25,
          z + Math.sin(theta) * dist * 0.7,
          diameter * 0.34,
          diameter * 0.34,
          theta + age * 4,
          sparkIdx,
          artOpacity * (1 - progress * 0.7) * 0.85,
          coreBoost * 0.6,
        );
      }
    }
  }

  function drawLegacy(
    b: Float32Array,
    i: number,
    id: number,
    level: number,
    shape: number,
    stage: number,
    x: number,
    z: number,
    r: number,
    a: number,
    half: number,
    cx: number,
    cz: number,
    age: number,
    progress: number,
    artOpacity: number,
    coreBoost: number,
  ) {
    const hit = stage === 2;
    const line = shape === 2;
    const sector = shape === 3;
    const shot = shape === 0;
    const frame = hit
      ? 5 + Math.min(2, Math.floor(progress * 3))
      : stage === 0
        ? Math.min(1, Math.floor(progress * 2))
        : shot && age < 0.08
          ? Math.floor(age * 25)
          : 2 + [0, 1, 2, 1][Math.floor(age * 12) % 4];
    const row = atlasRow(id, level);
    const baseTile = row * 8;
    const tile = baseTile + frame;
    const sparkTile = baseTile + 7;
    const isSkill = id < 18;
    const isSpirit = id >= 18 && id < 66;
    const evolved = isSkill && level === 6;
    const isFullSector = sector && b[i + 9] >= 2.8;
    const spiritScale = isSpirit ? (level >= 3 ? 1.12 : level === 2 ? 1.06 : 1.0) : 1.0;
    const diameter =
      (shot ? 2.75 * r : Math.min(11.5, Math.max(0.85, r * 2.15))) * spiritScale;
    const spin =
      id === 9 && evolved
        ? age * 5.2
        : id === 5 || id === 14 || id === 17
          ? age * (evolved ? 5.6 : 3.0)
          : 0;
    const lineWarn = line && stage === 0;
    const sx = lineWarn
      ? x
      : sector && !isFullSector
        ? x + Math.cos(a) * r * 0.48
        : cx;
    const sz = lineWarn
      ? z
      : sector && !isFullSector
        ? z + Math.sin(a) * r * 0.48
        : cz;
    const chargeSize = Math.max(1.0, Math.min(3.2, r * 3.4));
    const w = lineWarn ? chargeSize : line ? Math.max(0.6, half * 2 + r * 0.8) : diameter;
    const h = lineWarn ? chargeSize : line ? Math.max(0.75, 2.8 * r) : diameter;
    const yGround = line || sector ? 0.08 : 0.14;

    if (
      shot &&
      stage === 1 &&
      prefs.trails > 0 &&
      (!prefs.adaptive || load < 0.03 || b[i + 15] % 2 === 0)
    ) {
      const d1 = diameter * (level >= 2 ? 0.42 : 0.32);
      legacyArt.addGround(
        x - Math.cos(a) * d1,
        yGround - 0.01,
        z - Math.sin(a) * d1,
        w * 0.8,
        h * 0.64,
        a,
        tile,
        artOpacity * 0.34 * prefs.trails,
        0,
        0,
        w / 2,
        h / 2,
        coreBoost * 0.5,
        0,
      );
    }
    legacyArt.addGround(
      sx,
      yGround,
      sz,
      w,
      h,
      a + spin,
      tile,
      artOpacity,
      0,
      0,
      w / 2,
      h / 2,
      coreBoost,
      0,
    );
    if (hit && prefs.particles > 0 && progress > 0.1) {
      const baseCount = evolved ? 6 : level >= 5 ? 5 : 4;
      const count = Math.ceil(
        prefs.particles * baseCount * (prefs.adaptive && load > 0.03 ? 0.5 : 1),
      );
      for (let n = 0; n < count; n++) {
        const theta = n * 2.4 + id;
        const dist = diameter * progress * (evolved ? 0.66 : 0.56);
        legacyArt.addGround(
          sx + Math.cos(theta) * dist,
          yGround + 0.01,
          sz + Math.sin(theta) * dist,
          diameter * 0.3,
          diameter * 0.3,
          theta + age * 4,
          sparkTile,
          artOpacity * 0.72,
          0,
          0,
          diameter * 0.15,
          diameter * 0.15,
          coreBoost * 0.6,
          0,
        );
      }
    }
  }

  function draw(b: Float32Array, i: number) {
    const id = b[i];
    const level = b[i + 1];
    const enemy = b[i + 2] > 0.5;
    const shape = b[i + 4];
    const stage = b[i + 5];
    const x = b[i + 6];
    const z = b[i + 7];
    const u = b[i + 8];
    const v = b[i + 9];
    const r = Math.max(0.025, b[i + 10]);
    const age = b[i + 11];
    const duration = b[i + 12];
    const flags = b[i + 14];
    const hit = stage === 2;
    const line = shape === 2;
    const sector = shape === 3;
    const shot = shape === 0;
    const progress = duration > 0 ? Math.min(1, age / duration) : 0;
    const a = sector
      ? u
      : line
        ? Math.atan2(v - z, u - x)
        : shot
          ? Math.atan2(v, u)
          : 0;
    const half = line ? Math.hypot(u - x, v - z) / 2 : 0;
    const cx = line ? (x + u) / 2 : x;
    const cz = line ? (z + v) / 2 : z;
    const isBoss = (flags & 6) !== 0;
    const artOpacity =
      (enemy ? prefs.enemy : prefs.ally) *
      (hit ? Math.min(1, (1 - progress) * 3) : 1);
    const outlineOpacity =
      (enemy ? 1 : prefs.ally) *
      (hit ? Math.max(0.01, 1 - progress * 2) : 1);
    const coreBoost = coreBoostFor(id, level);
    const particleBudget =
      prefs.particles * (prefs.adaptive && load > 0.03 ? 0.5 : 1);

    if (id >= 18 && id < 66 && id % 3 === 2 && prefs.ultimate) {
      focus = Math.max(focus, hit ? 1 - progress : stage === 0 ? progress : 0.35);
    }

    const hd = hdMoveEntry(id, level);
    if (artOpacity > 0.001) {
      if (hd) {
        drawHd(
          hd,
          id,
          level,
          shape,
          stage,
          x,
          z,
          u,
          v,
          r,
          a,
          half,
          cx,
          cz,
          age,
          duration,
          progress,
          artOpacity,
          coreBoost,
          particleBudget,
        );
      } else {
        drawLegacy(
          b,
          i,
          id,
          level,
          shape,
          stage,
          x,
          z,
          r,
          a,
          half,
          cx,
          cz,
          age,
          progress,
          artOpacity,
          coreBoost,
        );
      }
    }

    if (hit && progress > 0.35) return;
    const debug = sharedDebug.value > 0.5;
    const pad = 0.24;
    const spanW = 2 * (half + r + pad);
    const spanH = 2 * (r + pad);
    const activeBeam = hd?.projection === "beam_3part" && stage !== 0;
    const rimY = activeBeam ? Math.max(0.18, hd.yOffset * 0.65) : 0.07;

    // 1. World-space ground-plane rune/telegraph (skip on ally projectiles, Flame Orbit orbs, active beams, and polar rings whose crest already marks R).
    const isAllyOrb = !enemy && id === 0;
    const isPolarRing = !enemy && hd?.projection === "polar_ring";
    const showRune = enemy || (!shot && !isAllyOrb && !activeBeam && !isPolarRing);
    if (showRune && outlineOpacity > 0.008) {
      groundRunes.addGround(
        cx,
        activeBeam ? rimY - 0.01 : 0.055,
        cz,
        spanW,
        spanH,
        a,
        -outlineOpacity,
        enemy ? (isBoss ? 2 : 1) : -1,
        stage === 0 ? progress : -1,
        sector ? v : 0,
        spanW / 2,
        spanH / 2,
        r,
        half,
      );
    }

    // 2. Post-process high-priority danger rim (enemy/Boss only, or all when ?debugHitboxes=1).
    if (enemy || debug) {
      const effectiveOutline = debug ? Math.max(outlineOpacity, 0.01) : outlineOpacity;
      if (effectiveOutline > 0.008) {
        const rimBatch = enemy && isBoss ? bossDangerRim : dangerRim;
        rimBatch.addGround(
          cx,
          rimY,
          cz,
          spanW,
          spanH,
          a,
          -effectiveOutline,
          enemy ? (isBoss ? 2 : 1) : -1,
          stage === 0 ? progress : -1,
          sector ? v : 0,
          spanW / 2,
          spanH / 2,
          r,
          half,
        );
      }
    }
  }

  return {
    setVisible(v: boolean) {
      worldGroup.visible = v;
    },
    update(rows: Float32Array, dt: number, preview = false, previewTime = 0) {
      load += (dt - load) * 0.06;
      focus = preview || !prefs.ultimate ? 0 : Math.max(0, focus - dt * 3);
      sharedClock.value = preview ? previewTime : sharedClock.value + dt;
      sharedGlow.value = prefs.bloom;
      sharedPreview.value = preview ? 1 : 0;
      sharedDebug.value = isDebugHitboxes() ? 1 : 0;
      for (const b of batches) b.start();
      for (let i = 0; i < rows.length; i += STRIDE) {
        if (rows[i + 5] !== 2 || preview) {
          draw(rows, i);
          continue;
        }
        if (impacts.length >= 384) continue;
        const copy = pool.pop() ?? new Float32Array(STRIDE);
        copy.set(rows.subarray(i, i + STRIDE));
        impacts.push(copy);
      }
      let n = 0;
      for (const row of impacts) {
        draw(row, 0);
        row[11] += dt;
        if (row[11] < row[12]) impacts[n++] = row;
        else pool.push(row);
      }
      impacts.length = n;
      cinematic.visible = focus > 0;
      (cinematic.material as T.ShaderMaterial).uniforms.power.value = focus;
      for (const b of batches) b.end();
      return focus;
    },
    render(renderer: T.WebGLRenderer, cam: T.Camera) {
      sharedDpr.value = renderer.getPixelRatio();
      sharedDebug.value = isDebugHitboxes() ? 1 : 0;
      const clear = renderer.autoClear;
      renderer.autoClear = false;
      if (internalWorldScene && worldGroup.visible) {
        renderer.render(internalWorldScene, cam);
      }
      renderer.render(overlayScene, cam);
      renderer.autoClear = clear;
    },
    reset() {
      pool.push(...impacts);
      impacts.length = 0;
      focus = 0;
    },
    dispose() {
      for (const b of batches) b.dispose();
      legacyAtlas.dispose();
      hd128Atlas.dispose();
      hd256Atlas.dispose();
      hdBeamAtlas.dispose();
      cinematic.geometry.dispose();
      (cinematic.material as T.Material).dispose();
      worldGroup.parent?.remove(worldGroup);
    },
  };
}
