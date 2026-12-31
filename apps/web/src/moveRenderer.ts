import * as T from "three";
import { vfxSettings as prefs } from "./vfxSettings";
import hdManifest from "../../../docs/move-vfx-hd.json";

export const STRIDE = 16;
export const atlasPath = "/moves.webp";
// Reuse the matching stone and tide projectile sheets for both rendering paths.
function artId(id: number) {
  if (id >= 97 && id <= 99) return 54 + id - 97;
  if (id >= 100 && id <= 102) return 45 + id - 100;
  if (id >= 103 && id <= 105) return 27 + id - 103;
  if (id >= 106 && id <= 108) return 39 + id - 106;
  return id;
}

export function atlasRow(id: number, level: number) {
  return id < 18
    ? id * 4 + (level === 6 ? 3 : level === 5 ? 2 : level >= 3 ? 1 : 0)
    : artId(id) + 54;
}

export interface HdShotSpec {
  page: "sq128" | "sq256" | "sq256b";
  row: number;
  yOffset: number;
  scale: number;
  spin: number;
  chargeFrames?: number[];
  motionFrames?: number[];
  impactFrames?: number[];
}

export interface HdPrimarySpec extends HdShotSpec {
  projection: "billboard" | "vertical_pillar" | "falling_meteor";
}

export interface HdPolarSpec {
  style:
    | "water_ripple"
    | "spore_pool"
    | "seismic_quake"
    | "frost_domain"
    | "electric_field"
    | "astral_ward"
    | "fire_nova"
    | "wind_cyclone"
    | "prismatic_reaction"
    | "boss_hazard";
  yOffset: number;
  radiusScale: number;
}

export interface HdBeamSpec {
  col: number;
  rowStart: number;
  variants: number;
  scrollSpeed: number;
  heightRatio: number;
  palette: number; // 0=native, 1=hyper_prism, 2=water, 3=lightning, 4=frost, 5=astral, 6=charge_rush
  capPage: "sq128" | "sq256" | "sq256b";
  capRow: number;
  chargeFrames: number[];
  muzzleFrames: number[];
  impactFrames: number[];
}

export interface HdMoveEntry {
  id: number;
  levels: number[];
  name: string;
  primary?: HdPrimarySpec;
  shot?: HdShotSpec;
  polar?: HdPolarSpec;
  beam?: HdBeamSpec;
  arc?: HdShotSpec;
}

const POLAR_STYLE_ID: Record<HdPolarSpec["style"], number> = {
  water_ripple: 0,
  spore_pool: 1,
  seismic_quake: 2,
  frost_domain: 3,
  electric_field: 4,
  astral_ward: 5,
  fire_nova: 6,
  wind_cyclone: 7,
  prismatic_reaction: 8,
  boss_hazard: 9,
};

const hdLookup = new Map<string, HdMoveEntry>();
for (const entry of hdManifest.entries as HdMoveEntry[]) {
  for (const lv of entry.levels) {
    hdLookup.set(`${entry.id}:${lv}`, entry);
  }
}

export function hdMoveEntry(id: number, level: number): HdMoveEntry | null {
  return hdLookup.get(`${artId(id)}:${id >= 103 ? 1 : level}`) ?? null;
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
varying vec3 vWorldPos;
void main() {
  meta = aMeta;
  dim = aSize;
  p = position.xy * 2.0;
  vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

// Crisp HD-2D pixel sprite shader (NearestFilter, SRGB decoded to linear).
// Keeps dark #251e38 silhouettes sharp on daytime grass while pushing luminous cores >1.0 HDR for Bloom.
const hdArtFragmentShader = `
uniform sampler2D atlas;
uniform vec2 grid;
uniform float clock, glow, previewMode, sceneLight;
uniform vec3 playerPos;
uniform float proximityEnabled, useProximity;
varying vec4 meta, dim;
varying vec2 p;
varying vec3 vWorldPos;

vec3 ramp5(float lum, vec3 c0, vec3 c1, vec3 c2, vec3 c3, vec3 c4) {
  if (lum < 0.14) return c0;
  if (lum < 0.38) return c1;
  if (lum < 0.64) return c2;
  if (lum < 0.86) return c3;
  return c4;
}

void main() {
  float idx = meta.x;
  vec2 cell = vec2(mod(idx, grid.x), floor(idx / grid.x));
  vec2 local = 0.5 + p * vec2(0.496, -0.496);
  vec2 uv = (cell + local) / grid;
  vec4 c = texture2D(atlas, uv);
  if (c.a < 0.08) discard;
  vec3 rgb = c.rgb;
  float lum = dot(rgb, vec3(0.299, 0.587, 0.114));
  float pal = meta.w;
  if (pal > 0.5) {
    float pLum = pow(clamp(lum, 0.0, 1.0), 1.0 / 2.2);
    vec3 sRgb = rgb;
    if (pal < 1.5) {
      float h = fract(p.x * 0.6 - clock * 2.2);
      vec3 mid = 0.52 + 0.48 * cos(6.283185 * (h + vec3(0.0, 0.33, 0.67)));
      sRgb = ramp5(pLum, vec3(0.14, 0.08, 0.24), mix(vec3(0.32, 0.16, 0.64), mid * 0.65, 0.5), mid, mix(mid, vec3(1.0), 0.55), vec3(1.0, 0.99, 0.94));
    } else if (pal < 2.5) {
      sRgb = ramp5(pLum, vec3(0.09, 0.13, 0.28), vec3(0.08, 0.34, 0.78), vec3(0.16, 0.70, 0.94), vec3(0.56, 0.94, 1.0), vec3(0.98, 1.0, 1.0));
    } else if (pal < 3.5) {
      sRgb = ramp5(pLum, vec3(0.12, 0.12, 0.28), vec3(0.26, 0.58, 0.92), vec3(0.98, 0.76, 0.18), vec3(1.0, 0.96, 0.58), vec3(1.0, 1.0, 0.98));
    } else if (pal < 4.5) {
      sRgb = ramp5(pLum, vec3(0.10, 0.14, 0.32), vec3(0.18, 0.46, 0.88), vec3(0.42, 0.86, 1.0), vec3(0.78, 0.97, 1.0), vec3(1.0, 1.0, 1.0));
    } else if (pal < 5.5) {
      sRgb = ramp5(pLum, vec3(0.12, 0.08, 0.24), vec3(0.38, 0.18, 0.72), vec3(0.74, 0.36, 0.96), vec3(1.0, 0.84, 0.56), vec3(1.0, 0.99, 0.94));
    } else {
      sRgb = ramp5(pLum, vec3(0.16, 0.04, 0.08), vec3(0.68, 0.08, 0.14), vec3(0.96, 0.28, 0.14), vec3(1.0, 0.76, 0.24), vec3(1.0, 0.96, 0.82));
    }
    rgb = pow(max(sRgb, vec3(0.0)), vec3(2.2));
    lum = dot(rgb, vec3(0.299, 0.587, 0.114));
  }
  float proxAlpha = 1.0;
  float proxHdr = 1.0;
  if (previewMode < 0.5 && proximityEnabled > 0.5 && useProximity > 0.5) {
    float pd = length(vWorldPos.xz - playerPos.xz);
    float pt = smoothstep(0.9, 2.4, pd);
    proxAlpha = mix(0.24, 1.0, pt);
    proxHdr = mix(0.10, 1.0, pt);
  }
  float coreMask = smoothstep(0.42, 0.90, lum);
  float tierBoost = dim.z;
  if (previewMode > 0.5) {
    float lift = coreMask * (0.14 + glow * 0.24 + tierBoost * 0.12);
    vec3 col = rgb * (1.0 + lift) + vec3(1.0, 0.96, 0.84) * lift * 0.18;
    col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));
    gl_FragColor = vec4(col, c.a * meta.y);
  } else {
    float sl = useProximity > 0.5 ? sceneLight : 1.0;
    float hdrBoost = coreMask * (0.24 + glow * 0.82 + tierBoost * 0.22) * proxHdr * sl;
    vec3 col = (rgb * (1.0 + hdrBoost) + vec3(1.0, 0.97, 0.86) * hdrBoost * 0.18) * sl;
    gl_FragColor = vec4(col, c.a * meta.y * proxAlpha);
  }
}`;

// Seamless horizontally scrolling 3-part beam strip shader with 7 HD-2D 5-stop elemental palette remappings.
// aMeta = (beamCol, opacity, variantRow, paletteId 0..6)
// aSize = (uRepeat, scrollSpeed, coreBoost, 0)
const hdBeamFragmentShader = `
uniform sampler2D atlas;
uniform vec2 grid;
uniform float clock, glow, previewMode, sceneLight;
uniform vec3 playerPos;
uniform float proximityEnabled, useProximity;
varying vec4 meta, dim;
varying vec2 p;
varying vec3 vWorldPos;

vec3 ramp5(float lum, vec3 c0, vec3 c1, vec3 c2, vec3 c3, vec3 c4) {
  if (lum < 0.14) return c0;
  if (lum < 0.38) return c1;
  if (lum < 0.64) return c2;
  if (lum < 0.86) return c3;
  return c4;
}

void main() {
  float colIdx = meta.x;
  float rowIdx = meta.z;
  float pal = meta.w;
  float uLocal = fract((p.x * 0.5 + 0.5) * dim.x - clock * dim.y);
  float vLocal = 0.5 - p.y * 0.492;
  vec2 uv = (vec2(colIdx, rowIdx) + vec2(uLocal, vLocal)) / grid;
  vec4 c = texture2D(atlas, uv);
  if (c.a < 0.08) discard;

  float edgeFade = smoothstep(0.0, 0.03, p.x * 0.5 + 0.5) * smoothstep(1.0, 0.97, p.x * 0.5 + 0.5);
  float lum = dot(c.rgb, vec3(0.299, 0.587, 0.114));
  vec3 rgb = c.rgb;

  if (pal > 0.5) {
    // Convert linear texel luminance back to perceptual space for crisp 5-stop band thresholds.
    float pLum = pow(clamp(lum, 0.0, 1.0), 1.0 / 2.2);
    vec3 sRgb = rgb;
    if (pal < 1.5) {
      // 1: Hyper Prism rainbow-gold crystal beam
      float h = fract(p.x * 0.9 - clock * 2.2);
      vec3 mid = 0.52 + 0.48 * cos(6.283185 * (h + vec3(0.0, 0.33, 0.67)));
      sRgb = ramp5(pLum, vec3(0.14, 0.08, 0.24), mix(vec3(0.32, 0.16, 0.64), mid * 0.65, 0.5), mid, mix(mid, vec3(1.0), 0.55), vec3(1.0, 0.99, 0.94));
    } else if (pal < 2.5) {
      // 2: Hydro torrent sapphire-cyan beam
      sRgb = ramp5(pLum, vec3(0.09, 0.13, 0.28), vec3(0.08, 0.34, 0.78), vec3(0.16, 0.70, 0.94), vec3(0.56, 0.94, 1.0), vec3(0.98, 1.0, 1.0));
    } else if (pal < 3.5) {
      // 3: Lightning crackling gold-cyan arc beam
      sRgb = ramp5(pLum, vec3(0.12, 0.12, 0.28), vec3(0.26, 0.58, 0.92), vec3(0.98, 0.76, 0.18), vec3(1.0, 0.96, 0.58), vec3(1.0, 1.0, 0.98));
    } else if (pal < 4.5) {
      // 4: Glacial frost diamond beam
      sRgb = ramp5(pLum, vec3(0.10, 0.14, 0.32), vec3(0.18, 0.46, 0.88), vec3(0.42, 0.86, 1.0), vec3(0.78, 0.97, 1.0), vec3(1.0, 1.0, 1.0));
    } else if (pal < 5.5) {
      // 5: Astral royal-violet & starlight-gold beam
      sRgb = ramp5(pLum, vec3(0.12, 0.08, 0.24), vec3(0.38, 0.18, 0.72), vec3(0.74, 0.36, 0.96), vec3(1.0, 0.84, 0.56), vec3(1.0, 0.99, 0.94));
    } else {
      // 6: Hostile crimson-orange charge dash speedline beam
      sRgb = ramp5(pLum, vec3(0.16, 0.04, 0.08), vec3(0.68, 0.08, 0.14), vec3(0.96, 0.28, 0.14), vec3(1.0, 0.76, 0.24), vec3(1.0, 0.96, 0.82));
    }
    rgb = pow(max(sRgb, vec3(0.0)), vec3(2.2));
    lum = dot(rgb, vec3(0.299, 0.587, 0.114));
  }

  float proxAlpha = 1.0;
  float proxHdr = 1.0;
  if (previewMode < 0.5 && proximityEnabled > 0.5 && useProximity > 0.5) {
    float pd = length(vWorldPos.xz - playerPos.xz);
    float pt = smoothstep(0.9, 2.4, pd);
    proxAlpha = mix(0.24, 1.0, pt);
    proxHdr = mix(0.10, 1.0, pt);
  }
  float coreMask = smoothstep(0.42, 0.92, lum);
  if (previewMode > 0.5) {
    float lift = coreMask * (0.16 + glow * 0.28 + dim.z * 0.14);
    vec3 col = rgb * (1.0 + lift) + vec3(1.0, 0.95, 0.84) * lift * 0.2;
    col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));
    gl_FragColor = vec4(col, c.a * meta.y * edgeFade);
  } else {
    float sl = useProximity > 0.5 ? sceneLight : 1.0;
    float hdrBoost = coreMask * (0.28 + glow * 0.88 + dim.z * 0.22) * proxHdr * sl;
    vec3 col = (rgb * (1.0 + hdrBoost) + vec3(1.0, 0.96, 0.86) * hdrBoost * 0.18) * sl;
    gl_FragColor = vec4(col, c.a * meta.y * edgeFade * proxAlpha);
  }
}`;

// Unified 32 px/u world-space pixel-grid polar shader for ALL large radial VFX across 10 archetypes:
// 0=water_ripple, 1=spore_pool, 2=seismic_quake, 3=frost_domain, 4=electric_field,
// 5=astral_ward, 6=fire_nova, 7=wind_cyclone, 8=prismatic_reaction, 9=boss_hazard
// aMeta = (archId + tier * 16.0, opacity, progress 0..1, stage 0..2)
// aSize = (halfW, halfH, trueHitboxRadius, ageSec)
const hdPolarFragmentShader = `
uniform sampler2D polarAtlas;
uniform float clock, glow, previewMode, sceneLight;
uniform vec3 playerPos;
uniform float proximityEnabled, useProximity;
varying vec4 meta, dim;
varying vec2 p;
varying vec3 vWorldPos;

float bayer2(vec2 a) {
  a = floor(mod(a, 2.0));
  return fract(a.x * 0.5 + a.y * 0.75);
}
float bayer4(vec2 c) {
  return bayer2(c) + bayer2(floor(c * 0.5)) * 0.25;
}

vec3 sRow0(float uAng, float angTile, float rn, float age, bool evo) {
  return texture2D(polarAtlas, vec2(fract(uAng * angTile - age * (evo ? 0.22 : 0.12)), 0.005 + clamp(rn * 0.45, 0.0, 1.0) * 0.24)).rgb;
}
vec3 sRow1(float uAng, float angTile, float rn, float age, bool evo) {
  return texture2D(polarAtlas, vec2(fract(uAng * angTile + age * 0.16 + rn * (evo ? 0.30 : 0.15)), 0.255 + fract(rn * 1.45 - age * (evo ? 1.35 : 0.85)) * 0.24)).rgb;
}
vec3 sRow2(float uAng, float angTile, float rn, float age) {
  return texture2D(polarAtlas, vec2(fract(uAng * angTile + age * 0.10), 0.505 + clamp(rn * 0.88, 0.0, 1.0) * 0.24)).rgb;
}
vec3 sRow3(float uAng, float angTile, float rn, float age) {
  return texture2D(polarAtlas, vec2(fract(uAng * angTile - age * 0.18), 0.755 + clamp(rn * 0.90, 0.0, 1.0) * 0.24)).rgb;
}
vec3 sFoam(float uAng, float angTile, float prog, float age) {
  return texture2D(polarAtlas, vec2(fract(uAng * (angTile + 1.0) + age * 0.20 + 0.37), 0.005 + clamp(0.18 + prog * 0.26, 0.0, 1.0) * 0.24)).rgb;
}

vec3 pickStop(int s, vec3 c1, vec3 c2, vec3 c3, vec3 c4, vec3 c5) {
  if (s == 1) return c1;
  if (s == 2) return c2;
  if (s == 3) return c3;
  if (s == 4) return c4;
  return c5;
}

void main() {
  const float PPU = 32.0; // Unified world-space pixel grid (zero mixels, zero rotation aliasing!)
  vec2 rawPos = p * dim.xy;
  vec2 gridCell = floor(rawPos * PPU);
  vec2 q = (gridCell + 0.5) / PPU;

  float dist = length(q);
  float R = max(0.35, dim.z);
  float rn = dist / R;
  if (rn > 1.18) discard;

  float ang = atan(q.y, q.x);
  float uAng = fract(ang / 6.28318530718);
  float angTile = max(2.0, floor(R * 1.1 + 0.5));

  float arch = mod(meta.x, 16.0);
  float tier = floor(meta.x / 16.0);
  float opacity = meta.y;
  float prog = clamp(meta.z, 0.0, 1.0);
  float stage = meta.w;
  float age = dim.w;
  bool evo = tier >= 2.5;
  bool highTier = tier >= 1.5;
  float dither = bayer4(gridCell);

  // Palette stop: 0=discard, 1=ink outline, 2=deep shadow, 3=vivid midtone, 4=bright highlight, 5=white-hot core
  int stop = 0;
  float pxAlpha = 1.0;

  if (arch < 0.5) {
    // === 0: water_ripple (Tide Nova / Abyssal Tide / Water ults) ===
    vec3 r0 = sRow0(uAng, angTile, rn, age, evo);
    vec3 r1 = sRow1(uAng, angTile, rn, age, evo);
    vec3 foamTex = sFoam(uAng, angTile, prog, age);
    if (stage < 0.5) {
      float target = mix(0.62, 0.26, prog);
      float dR = abs(rn - target + (r0.r - 0.5) * 0.05);
      if (dR < 0.025) stop = 5;
      else if (dR < 0.065) stop = (r0.g > 0.45) ? 4 : 3;
      else if (dR < 0.092) stop = 2;
      else if (dR < 0.11) stop = 1;
      else if (rn < target && rn > 0.14 && r1.r > 0.56 + dither * 0.22) { stop = r1.r > 0.78 ? 4 : 3; pxAlpha = 0.75; }
      if (stop > 0 && prog < 0.35 && dither > prog * 2.8) stop = 0;
    } else if (stage < 1.5) {
      float ease = 1.0 - pow(1.0 - prog, 2.3);
      float front = mix(0.24, 0.96, ease);
      float crestNoise = (r0.r - 0.5) * 0.10 + (foamTex.r - 0.5) * 0.05;
      float waveW = evo ? 0.26 : highTier ? 0.23 : 0.20;
      float u = (front + crestNoise - rn) / waveW;
      float ahead = rn - (front + crestNoise);
      if (ahead > 0.015 && ahead < 0.14) {
        float dropChance = foamTex.g * 0.65 + r1.b * 0.55 - ahead * 3.8;
        if (dropChance > 0.62) stop = 5;
        else if (dropChance > 0.48) stop = 4;
        else if (dropChance > 0.38 && r1.b > 0.45) stop = 1;
      }
      if (u >= -0.04 && u <= 1.0) {
        if (u < 0.055) stop = 1;
        else if (u < 0.20) stop = (r0.g > 0.28 || u < 0.12) ? 5 : 4;
        else if (u < 0.42) stop = (r1.r > 0.66) ? 5 : (foamTex.g > 0.32 ? 4 : 3);
        else if (u < 0.78) stop = (r1.r > 0.72) ? 4 : (r0.b > 0.42 ? 3 : 2);
        else if (((1.0 - u) / 0.22) > dither * 0.95) stop = (r1.g > 0.68) ? 3 : 2;
      }
      if (stop == 0 && rn < front - waveW * 0.95 && rn > 0.18) {
        float r2i = front * (evo ? 0.64 : 0.58);
        float d2 = abs(rn - r2i + (r1.g - 0.5) * 0.045);
        if (d2 < 0.018) stop = (r0.g > 0.45) ? 5 : 4;
        else if (d2 < 0.042) stop = 3;
        else if (d2 < 0.056 && tier >= 0.5) stop = 2;
        else if (r1.r > 0.68 + dither * 0.24) { stop = r1.r > 0.86 ? 4 : 3; pxAlpha = 0.72; }
      }
      if (stop == 0 && highTier && !evo && abs(rn - (front + 0.095)) < 0.022 && r0.b > 0.58) stop = 4;
      if (evo) {
        float rEvo = front * 0.64;
        float sec = 6.28318530718 / 8.0;
        float relA = mod(ang - age * 2.4 + sec * 0.5, sec) - sec * 0.5;
        float diamond = abs(rn - rEvo) + abs(relA) * rEvo * 0.72;
        if (diamond < 0.030) stop = 5;
        else if (diamond < 0.055) stop = 4;
        else if (diamond < 0.072) stop = 2;
        else if (diamond < 0.088 && stop == 0) stop = 1;
      }
      if (prog > 0.88 && (1.0 - prog) / 0.12 < dither * 0.85) stop = 0;
    } else {
      float breakR = mix(0.95, 1.12, prog);
      float dBreak = abs(rn - (breakR + (r0.r - 0.5) * 0.12));
      float fade = 1.0 - prog;
      if (dBreak < 0.085 * (0.5 + fade * 0.5) && (r0.g * 0.6 + foamTex.g * 0.5) > prog * 0.75 + dither * 0.22) {
        stop = dBreak < 0.026 ? 5 : dBreak < 0.052 ? 4 : dBreak < 0.072 ? 3 : 1;
      } else if (rn > breakR - 0.24 && rn < breakR + 0.12 && r1.b > 0.60 + prog * 0.28) {
        stop = r1.b > 0.80 ? 5 : 4;
      } else if (abs(rn - mix(0.70, 0.50, prog)) < 0.024 && r0.r > 0.36 + prog * 0.45 && dither < fade * 1.1) {
        stop = abs(rn - mix(0.70, 0.50, prog)) < 0.012 ? 4 : 3;
      }
    }
  } else if (arch < 1.5) {
    // === 1: spore_pool (Spore Pods / Venom Bloom / Bramble Bloom / Forest Court) ===
    vec3 r0 = sRow0(uAng, angTile, rn, age, evo);
    vec3 r2 = sRow2(uAng, angTile, rn, age);
    float front = stage < 0.5 ? mix(0.55, 0.28, prog) : stage < 1.5 ? mix(0.32, 0.96, min(1.0, prog * 4.5)) : mix(0.96, 1.08, prog);
    float edgeWobble = (r0.r - 0.5) * 0.09 + (r2.b - 0.5) * 0.05;
    float edge = front + edgeWobble;
    float dRim = edge - rn;
    if (dRim >= -0.02 && dRim < 0.045) stop = 1;
    else if (dRim >= 0.045 && dRim < 0.115) stop = (r2.g > 0.52) ? 4 : 3;
    else if (dRim >= 0.115 && rn > 0.12) {
      float bub = r2.g;
      if (bub > 0.72 + 0.08 * sin(age * 5.0 + uAng * 12.0)) stop = 5;
      else if (bub > 0.54) stop = 4;
      else if (r2.b > 0.58 && dither < 0.65) stop = 3;
      else if (dither < 0.42) { stop = 2; pxAlpha = 0.72; }
    }
    if (evo && stage >= 0.5) {
      float petal = 0.86 + 0.06 * cos(ang * 6.0 - age * 1.4);
      float dp = abs(rn - petal);
      if (dp < 0.020) { stop = 4; pxAlpha = 0.62; }
      else if (dp < 0.038 && stop == 0) { stop = 3; pxAlpha = 0.42; }
    }
    if (stage >= 1.5 && dither > (1.0 - prog) * 1.15) stop = 0;
  } else if (arch < 2.5) {
    // === 2: seismic_quake (Quake Slam / Magma Mines / Caldera Core / Mountain Bastion) ===
    vec3 r0 = sRow0(uAng, angTile, rn, age, evo);
    vec3 r2 = sRow2(uAng, angTile, rn, age);
    float front = stage < 0.5 ? mix(0.65, 0.25, prog) : stage < 1.5 ? mix(0.28, 0.96, 1.0 - pow(1.0 - prog, 2.6)) : mix(0.96, 1.10, prog);
    float jag = (r0.r - 0.5) * 0.14;
    float edge = front + jag;
    float dRim = edge - rn;
    if (abs(dRim) < 0.035) stop = 1;
    else if (dRim > 0.035 && dRim < 0.13) stop = (r2.r > 0.45) ? 5 : (r0.g > 0.45 ? 4 : 3);
    else if (rn < edge - 0.10 && rn > 0.08) {
      if (r2.r > 0.70) stop = 5;
      else if (r2.r > 0.48) stop = 4;
      else if (r2.r > 0.30) stop = 3;
      else if (dither < 0.28) { stop = 2; pxAlpha = 0.78; }
    }
    if (evo && rn < 0.42 && stage >= 0.5) {
      float core = abs(rn - 0.32 + (r2.g - 0.5) * 0.05);
      if (core < 0.035) stop = 5;
      else if (core < 0.07) stop = 4;
    }
    if (stage >= 1.5 && dither > (1.0 - prog) * 1.2) stop = 0;
  } else if (arch < 3.5) {
    // === 3: frost_domain (Glacial Prism / Absolute Domain / Frost Novas / Absolute Zero) ===
    vec3 r1 = sRow1(uAng, angTile, rn, age, evo);
    vec3 r3 = sRow3(uAng, angTile, rn, age);
    float rimScale = clamp(2.0 / R, 0.35, 1.0);
    float front = stage < 0.5 ? mix(0.60, 0.25, prog) : stage < 1.5 ? mix(0.26, 0.96, min(1.0, prog * 4.0)) : mix(0.96, 1.08, prog);
    float spokeWave = abs(sin(ang * 3.0 - age * 0.45));
    float hex = 1.0 - 0.10 * spokeWave;
    float edge = front * hex;
    float dRim = edge - rn;
    float armMask = (spokeWave < 0.065 * rimScale && rn > 0.20 && rn < edge - 0.04 * rimScale) ? 1.0 : 0.0;
    if (abs(dRim) < 0.016 * rimScale) stop = 1;
    else if (dRim > 0.016 * rimScale && dRim < 0.046 * rimScale) stop = 5;
    else if (dRim > 0.046 * rimScale && dRim < 0.082 * rimScale) stop = 4;
    else if (dRim > 0.082 * rimScale && dRim < 0.112 * rimScale) { stop = 2; pxAlpha = 0.72; }
    else if (armMask > 0.5) stop = spokeWave < 0.025 * rimScale ? 5 : (spokeWave < 0.048 * rimScale ? 4 : 3);
    else if (rn < edge - 0.10 * rimScale && rn > 0.18) {
      if (r3.g > 0.84) { stop = 4; pxAlpha = 0.48; }
      else if (r3.g > 0.74 && dither < 0.35) { stop = 3; pxAlpha = 0.32; }
      else if (r1.b > 0.90) { stop = 5; pxAlpha = 0.72; }
    }
    if (evo && abs(rn - 0.54 * front) < 0.020 * rimScale) stop = abs(rn - 0.54 * front) < 0.010 * rimScale ? 5 : 4;
    if (stage >= 1.5 && dither > (1.0 - prog) * 1.15) stop = 0;
  } else if (arch < 4.5) {
    // === 4: electric_field (Volt Turret / Tesla Spire / Thunder Prison / Storm Shears) ===
    vec3 r3 = sRow3(uAng, angTile, rn, age);
    float rimScale = clamp(2.0 / R, 0.35, 1.0);
    float front = stage < 0.5 ? mix(0.60, 0.24, prog) : stage < 1.5 ? mix(0.28, 0.96, min(1.0, prog * 4.5)) : mix(0.96, 1.08, prog);
    float zap = (r3.b - 0.5) * 0.048 * rimScale * (0.65 + 0.35 * sin(age * 28.0));
    float dRim = abs(rn - (front + zap));
    if (dRim < 0.016 * rimScale) stop = 5;
    else if (dRim < 0.036 * rimScale) stop = 4;
    else if (dRim < 0.056 * rimScale) stop = 3;
    else if (dRim < 0.072 * rimScale) stop = 1;
    float sec = 6.28318530718 / 6.0;
    float relA = mod(ang - age * 2.2 + sec * 0.5, sec) - sec * 0.5;
    float pylon = abs(rn - front * 0.94) + abs(relA) * front * 0.78;
    if (pylon < 0.032 * rimScale) stop = 5;
    else if (pylon < 0.056 * rimScale) stop = 4;
    else if (pylon < 0.074 * rimScale && stop == 0) stop = 1;
    if (stop == 0 && rn < front - 0.06 * rimScale && rn > front * 0.42 && r3.b > 0.91 && dither < 0.50) {
      stop = r3.b > 0.96 ? 5 : 4;
      pxAlpha = 0.60;
    }
    if (stage >= 1.5 && dither > (1.0 - prog) * 1.1) stop = 0;
  } else if (arch < 5.5) {
    // === 5: astral_ward (Starfall / Astral Ward / Sanctum Nova / Celestial Judgment / Constellation) ===
    vec3 r1 = sRow1(uAng, angTile, rn, age, evo);
    vec3 r3 = sRow3(uAng, angTile, rn, age);
    float front = stage < 0.5 ? mix(0.62, 0.24, prog) : stage < 1.5 ? mix(0.28, 0.96, min(1.0, prog * 3.8)) : mix(0.96, 1.10, prog);
    float dOuter = abs(rn - front);
    float dInner = abs(rn - front * 0.74);
    float starR = front * (0.64 + 0.18 * pow(abs(cos(ang * 4.0 + age * 1.1)), 2.2));
    float dStar = abs(rn - starR);
    if (dOuter < 0.014 || dStar < 0.012) stop = 5;
    else if (dOuter < 0.030 || dStar < 0.026) stop = 4;
    else if (dOuter < 0.044 || dStar < 0.038) stop = 3;
    else if (dOuter < 0.056) stop = 1;
    else if (dInner < 0.058 && r3.r > 0.58) stop = (r3.r > 0.82) ? 5 : 3;
    else if (rn < front * 0.88 && rn > front * 0.28 && r1.b > 0.84) { stop = 4; pxAlpha = 0.80; }
    if (evo && abs(rn - front * 0.44) < 0.022) stop = abs(rn - front * 0.44) < 0.010 ? 5 : 2;
    if (stage >= 1.5 && dither > (1.0 - prog) * 1.15) stop = 0;
  } else if (arch < 6.5) {
    // === 6: fire_nova (Solar Rain / Volcanic Charge / Fire third strikes) — 2 fetches only ===
    vec3 r0 = sRow0(uAng, angTile, rn, age, evo);
    vec3 r1 = sRow1(uAng, angTile, rn, age, evo);
    float front = stage < 0.5 ? mix(0.55, 0.24, prog) : stage < 1.5 ? mix(0.22, 0.96, 1.0 - pow(1.0 - prog, 2.5)) : mix(0.96, 1.12, prog);
    float tongues = (r0.r - 0.5) * 0.14 + (r0.b - 0.5) * 0.08;
    float u = (front + tongues - rn) / (evo ? 0.28 : 0.22);
    if (u >= -0.04 && u <= 1.0) {
      if (u < 0.06) stop = 1;
      else if (u < 0.22) stop = 5;
      else if (u < 0.48) stop = (r0.g > 0.35) ? 4 : 3;
      else if (u < 0.80) stop = (r0.g > 0.55) ? 3 : 2;
      else if (dither < (1.0 - u) / 0.20) stop = 2;
    } else if (rn > front + tongues && rn < front + 0.16 && r1.b > 0.64) {
      stop = 4;
    }
    if (stage >= 1.5 && dither > (1.0 - prog) * 1.2) stop = 0;
  } else if (arch < 7.5) {
    // === 7: wind_cyclone (Tempest Domain / Teal Gust Crosswinds) ===
    vec3 r2 = sRow2(uAng, angTile, rn, age);
    float front = stage < 0.5 ? mix(0.58, 0.25, prog) : stage < 1.5 ? mix(0.24, 0.96, 1.0 - pow(1.0 - prog, 2.2)) : mix(0.96, 1.12, prog);
    float swirl = fract(uAng * 3.0 + rn * 1.3 - age * 1.9);
    float dRim = abs(rn - front);
    if (dRim < 0.028) stop = 5;
    else if (dRim < 0.068 && r2.b > 0.28) stop = 4;
    else if (dRim < 0.095 && r2.b > 0.38) stop = 1;
    else if (rn < front && rn > 0.16 && swirl < 0.26 && r2.b > 0.34) {
      stop = swirl < 0.09 ? 5 : swirl < 0.18 ? 4 : 3;
    }
    if (stage >= 1.5 && dither > (1.0 - prog) * 1.2) stop = 0;
  } else if (arch < 8.5) {
    // === 8: prismatic_reaction (Elemental Reaction & Relic Counter) ===
    vec3 r3 = sRow3(uAng, angTile, rn, age);
    float front = stage < 1.5 ? mix(0.22, 0.96, 1.0 - pow(1.0 - prog, 2.6)) : mix(0.96, 1.14, prog);
    float ray = r3.b;
    float dRim = abs(rn - (front + (ray - 0.5) * 0.08));
    if (dRim < 0.04) stop = 5;
    else if (dRim < 0.095) stop = 4;
    else if (dRim < 0.13) stop = 1;
    else if (rn < front && rn > 0.18 && ray > 0.72) stop = 4;
    if (stage >= 1.5 && dither > (1.0 - prog) * 1.15) stop = 0;
  } else {
    // === 9: boss_hazard (Enemy & Boss crimson-gold mortars / slams / mines) ===
    vec3 r2 = sRow2(uAng, angTile, rn, age);
    vec3 r3 = sRow3(uAng, angTile, rn, age);
    float front = stage < 0.5 ? mix(0.95, 0.22, 1.0 - prog) : stage < 1.5 ? mix(0.30, 0.96, 1.0 - pow(1.0 - prog, 2.8)) : mix(0.96, 1.12, prog);
    float spike = (r3.b - 0.5) * 0.14;
    float dRim = abs(rn - (front + spike));
    if (stage < 0.5) {
      if (abs(rn - 0.96) < 0.036) stop = 3;
      else if (abs(rn - 0.96) < 0.062) stop = 1;
      else if (dRim < 0.032) stop = 5;
      else if (dRim < 0.065) stop = 4;
      else if (rn < 0.92 && r2.r > 0.72 && dither < 0.65) { stop = 2; pxAlpha = 0.75; }
    } else {
      if (dRim < 0.042) stop = 5;
      else if (dRim < 0.105) stop = 4;
      else if (dRim < 0.155) stop = 3;
      else if (dRim < 0.185) stop = 1;
      else if (rn < front - 0.12 && r2.r > 0.55) stop = 4;
      if (stage >= 1.5 && dither > (1.0 - prog) * 1.2) stop = 0;
    }
  }

  if (stop == 0) discard;

  // HD-2D 5-stop indexed pixel palette per archetype (Daylight grass + Night Bloom dual readability)
  vec3 col;
  if (arch < 0.5) {
    col = evo
      ? pickStop(stop, vec3(0.08, 0.06, 0.22), vec3(0.14, 0.20, 0.66), vec3(0.12, 0.66, 0.88), vec3(0.42, 0.98, 0.94), vec3(0.98, 1.0, 1.0))
      : pickStop(stop, vec3(0.11, 0.15, 0.30), vec3(0.09, 0.36, 0.78), vec3(0.16, 0.70, 0.93), vec3(0.54, 0.93, 1.0), vec3(0.98, 1.0, 1.0));
  } else if (arch < 1.5) {
    col = pickStop(stop, vec3(0.09, 0.16, 0.14), vec3(0.11, 0.42, 0.24), vec3(0.24, 0.72, 0.28), vec3(0.68, 0.95, 0.32), vec3(0.96, 1.0, 0.78));
  } else if (arch < 2.5) {
    col = pickStop(stop, vec3(0.16, 0.09, 0.10), vec3(0.38, 0.22, 0.14), vec3(0.84, 0.34, 0.10), vec3(1.0, 0.72, 0.18), vec3(1.0, 0.97, 0.78));
  } else if (arch < 3.5) {
    col = pickStop(stop, vec3(0.10, 0.14, 0.32), vec3(0.18, 0.44, 0.86), vec3(0.38, 0.84, 0.98), vec3(0.76, 0.97, 1.0), vec3(1.0, 1.0, 1.0));
  } else if (arch < 4.5) {
    col = pickStop(stop, vec3(0.12, 0.12, 0.28), vec3(0.22, 0.56, 0.92), vec3(0.98, 0.76, 0.18), vec3(1.0, 0.96, 0.56), vec3(1.0, 1.0, 0.96));
  } else if (arch < 5.5) {
    col = pickStop(stop, vec3(0.14, 0.08, 0.26), vec3(0.36, 0.18, 0.74), vec3(0.72, 0.36, 0.96), vec3(1.0, 0.84, 0.48), vec3(1.0, 0.99, 0.92));
  } else if (arch < 6.5) {
    col = pickStop(stop, vec3(0.20, 0.07, 0.12), vec3(0.76, 0.16, 0.10), vec3(0.98, 0.48, 0.12), vec3(1.0, 0.84, 0.28), vec3(1.0, 0.98, 0.86));
  } else if (arch < 7.5) {
    col = pickStop(stop, vec3(0.08, 0.20, 0.22), vec3(0.12, 0.56, 0.52), vec3(0.28, 0.86, 0.68), vec3(0.74, 0.98, 0.86), vec3(0.98, 1.0, 0.98));
  } else if (arch < 8.5) {
    vec3 prism = 0.54 + 0.46 * cos(6.283185 * (uAng * 2.0 - clock * 1.4 + vec3(0.0, 0.33, 0.67)));
    col = pickStop(stop, vec3(0.14, 0.10, 0.24), prism, prism, mix(prism, vec3(1.0), 0.38), vec3(1.0, 0.98, 0.92));
  } else {
    col = pickStop(stop, vec3(0.14, 0.02, 0.06), vec3(0.56, 0.06, 0.16), vec3(0.96, 0.16, 0.24), vec3(1.0, 0.72, 0.22), vec3(1.0, 0.96, 0.82));
  }

  // Hollow out ally ground domain interiors so terrain, shadows & sprites stay unmistakable
  float hollowAlpha = 1.0;
  if (arch < 8.5 && useProximity > 0.5) {
    float innerFade = smoothstep(0.32, 0.86, rn);
    hollowAlpha = mix(0.18, 1.0, innerFade);
    if (rn < 0.78 && stop == 5) {
      stop = 4;
      hollowAlpha *= 0.65;
    }
    if (rn < 0.76 && (stop == 1 || stop == 2)) {
      hollowAlpha *= 0.45;
    }
  }

  float proxAlpha = 1.0;
  float proxHdr = 1.0;
  if (previewMode < 0.5 && proximityEnabled > 0.5 && useProximity > 0.5) {
    float pd = length(vWorldPos.xz - playerPos.xz);
    float pt = smoothstep(0.9, 2.4, pd);
    proxAlpha = mix(0.24, 1.0, pt);
    proxHdr = mix(0.10, 1.0, pt);
  }
  float coreMask = (stop == 5) ? 1.0 : (stop == 4 ? 0.45 : 0.0);
  if (previewMode > 0.5) {
    float finalAlpha = (stop == 5) ? min(1.0, opacity * 1.2) : opacity * pxAlpha;
    gl_FragColor = vec4(col, finalAlpha * (arch < 8.5 && useProximity > 0.5 ? hollowAlpha : 1.0));
  } else {
    float sl = (arch < 8.5 && useProximity > 0.5) ? sceneLight : 1.0;
    vec3 lin = pow(max(col, vec3(0.0)), vec3(2.2));
    float hdrBoost = (arch < 8.5 && useProximity > 0.5)
      ? coreMask * (0.12 + glow * 0.35) * proxHdr * sl
      : coreMask * (0.32 + glow * 0.85) * proxHdr;
    gl_FragColor = vec4(lin * (1.0 + hdrBoost) * sl, opacity * pxAlpha * proxAlpha * hollowAlpha);
  }
}`;

// Legacy fallback shader ONLY for un-generated custom bitmap sub-shapes still stored in /moves.webp.
const legacyArtFragmentShader = `
uniform sampler2D atlas;
uniform float glow, previewMode, sceneLight;
uniform vec3 playerPos;
uniform float proximityEnabled, useProximity;
varying vec4 meta, dim;
varying vec2 p;
varying vec3 vWorldPos;
void main() {
  float i = meta.x;
  vec2 cell = vec2(mod(i, 32.0), floor(i / 32.0));
  vec2 uv = (cell + 0.5 + p * vec2(0.492, -0.492)) / vec2(32.0, 38.0);
  vec4 c = texture2D(atlas, uv);
  if (c.a < 0.04) discard;
  float proxAlpha = 1.0;
  float proxHdr = 1.0;
  if (previewMode < 0.5 && proximityEnabled > 0.5 && useProximity > 0.5) {
    float pd = length(vWorldPos.xz - playerPos.xz);
    float pt = smoothstep(0.9, 2.4, pd);
    proxAlpha = mix(0.24, 1.0, pt);
    proxHdr = mix(0.10, 1.0, pt);
  }
  float lum = dot(c.rgb, vec3(0.299, 0.587, 0.114));
  if (previewMode > 0.5) {
    float boost = smoothstep(0.32, 0.92, lum) * (glow * 0.26 + dim.z * 0.14);
    vec3 col = min(vec3(1.0), c.rgb * (1.0 + boost) + vec3(1.0, 0.97, 0.88) * boost * 0.22);
    gl_FragColor = vec4(col, c.a * meta.y);
  } else {
    float sl = useProximity > 0.5 ? sceneLight : 1.0;
    vec3 lin = pow(max(c.rgb, vec3(0.0)), vec3(2.2));
    float boost = smoothstep(0.38, 0.92, lum) * (0.20 + glow * 0.65 + dim.z * 0.22) * proxHdr * sl;
    lin = (lin * (1.0 + boost) + vec3(1.0, 0.95, 0.82) * boost * 0.14) * sl;
    gl_FragColor = vec4(lin, c.a * meta.y * proxAlpha);
  }
}`;

// Pixel-stepped ground-plane rune / telegraph shader (lives inside worldScene below sprites).
const groundRuneFragmentShader = `
uniform float clock, previewMode;
varying vec4 meta, dim;
varying vec2 p;
void main() {
  vec2 rawQ = p * dim.xy;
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
    float ring = (1.0 - smoothstep(0.012, 0.045, abs(d))) * step(0.42, fract(angle * 4.46 + clock * 0.35));
    float alpha = ring * 0.18 * opacity;
    if (alpha < 0.008) discard;
    vec3 col = vec3(0.46, 0.92, 1.0);
    if (previewMode < 0.5) col = pow(col, vec3(2.2));
    gl_FragColor = vec4(col, alpha);
    return;
  }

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

  return {
    addGround(
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      a: number,
      m0: number,
      m1: number,
      m2 = 0,
      m3 = 0,
      s0 = w / 2,
      s1 = h / 2,
      s2 = 0,
      s3 = 0,
    ) {
      if (mesh.count >= capacity) return;
      if (m0 >= 0 && m1 <= 0.001) return;
      if (m0 < 0 && m0 > -0.001) return;
      const c = Math.cos(a);
      const s = Math.sin(a);
      m.set(c * w, s * h, 0, x, 0, 0, 1, y, s * w, -c * h, 0, z, 0, 0, 0, 1);
      const i = mesh.count++;
      mesh.setMatrixAt(i, m);
      meta.setXYZW(i, m0, m1, m2, m3);
      size.setXYZW(i, s0, s1, s2, s3);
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
      palette = 0,
    ) {
      if (mesh.count >= capacity || opacity <= 0.001) return;
      euler.set(TILT_X, 0, roll, "XYZ");
      qRot.setFromEuler(euler);
      posVec.set(x, y, z);
      sclVec.set(w, h, 1);
      m.compose(posVec, qRot, sclVec);
      const i = mesh.count++;
      mesh.setMatrixAt(i, m);
      meta.setXYZW(i, tile, opacity, 0, palette);
      size.setXYZW(i, w / 2, h / 2, coreBoost, 0);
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
    getVisible() {
      return mesh.visible;
    },
    setVisible(v: boolean) {
      mesh.visible = v;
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
  const hd256bAtlas = loadPixelTexture(hdManifest.pages.sq256b.path, false);
  const hdBeamAtlas = loadPixelTexture(hdManifest.pages.beams.path, false);
  const hdPolarAtlas = loadPixelTexture(hdManifest.pages.polar.path, false, true);

  const sharedGlow = { value: 0 };
  const sharedPreview = { value: 0 };
  const sharedClock = { value: 0 };
  const sharedDpr = { value: 1 };
  const sharedDebug = { value: 0 };
  const sharedLight = { value: 1 };
  const enemyLight = { value: 1 };
  const sharedPlayerPos = { value: new T.Vector3(0, 0, 0) };
  const sharedProximityEnabled = { value: 0 };
  const allyProximity = { value: 1 };
  const enemyProximity = { value: 0 };

  const hd128Uniforms = {
    atlas: { value: hd128Atlas },
    grid: { value: new T.Vector2(hdManifest.pages.sq128.cols, hdManifest.pages.sq128.rows) },
    clock: sharedClock,
    glow: sharedGlow,
    previewMode: sharedPreview,
    sceneLight: sharedLight,
    playerPos: sharedPlayerPos,
    proximityEnabled: sharedProximityEnabled,
    useProximity: allyProximity,
  };
  const hd256Uniforms = {
    atlas: { value: hd256Atlas },
    grid: { value: new T.Vector2(hdManifest.pages.sq256.cols, hdManifest.pages.sq256.rows) },
    clock: sharedClock,
    glow: sharedGlow,
    previewMode: sharedPreview,
    sceneLight: sharedLight,
    playerPos: sharedPlayerPos,
    proximityEnabled: sharedProximityEnabled,
    useProximity: allyProximity,
  };
  const hd256bUniforms = {
    atlas: { value: hd256bAtlas },
    grid: { value: new T.Vector2(hdManifest.pages.sq256b.cols, hdManifest.pages.sq256b.rows) },
    clock: sharedClock,
    glow: sharedGlow,
    previewMode: sharedPreview,
    sceneLight: sharedLight,
    playerPos: sharedPlayerPos,
    proximityEnabled: sharedProximityEnabled,
    useProximity: allyProximity,
  };
  const hdBeamUniforms = {
    atlas: { value: hdBeamAtlas },
    grid: { value: new T.Vector2(hdManifest.pages.beams.cols, hdManifest.pages.beams.rows) },
    clock: sharedClock,
    glow: sharedGlow,
    previewMode: sharedPreview,
    sceneLight: sharedLight,
    playerPos: sharedPlayerPos,
    proximityEnabled: sharedProximityEnabled,
    useProximity: allyProximity,
  };
  const hdPolarUniforms = {
    polarAtlas: { value: hdPolarAtlas },
    clock: sharedClock,
    glow: sharedGlow,
    previewMode: sharedPreview,
    sceneLight: sharedLight,
    playerPos: sharedPlayerPos,
    proximityEnabled: sharedProximityEnabled,
    useProximity: allyProximity,
  };
  const hdEnemy128Uniforms = { ...hd128Uniforms, sceneLight: enemyLight, useProximity: enemyProximity };
  const hdEnemy256Uniforms = { ...hd256Uniforms, sceneLight: enemyLight, useProximity: enemyProximity };
  const hdEnemy256bUniforms = { ...hd256bUniforms, sceneLight: enemyLight, useProximity: enemyProximity };
  const hdEnemyBeamUniforms = { ...hdBeamUniforms, sceneLight: enemyLight, useProximity: enemyProximity };
  const hdEnemyPolarUniforms = { ...hdPolarUniforms, sceneLight: enemyLight, useProximity: enemyProximity };
  const legacyUniforms = {
    atlas: { value: legacyAtlas },
    glow: sharedGlow,
    previewMode: sharedPreview,
    sceneLight: sharedLight,
    playerPos: sharedPlayerPos,
    proximityEnabled: sharedProximityEnabled,
    useProximity: allyProximity,
  };
  const runeUniforms = { clock: sharedClock, previewMode: sharedPreview };
  const rimUniforms = { clock: sharedClock, dpr: sharedDpr, debugHitboxes: sharedDebug };

  const groundRunes = makeBatch(worldGroup, 2, 1024, runeUniforms, groundRuneFragmentShader, true);
  // Ally VFX batches (below entity foot rings 8, enemy bodies 9, player 11; proximity soft retreat enabled).
  const hdPolar = makeBatch(worldGroup, 3, 384, hdPolarUniforms, hdPolarFragmentShader, true);
  const hdGround256 = makeBatch(worldGroup, 3, 512, hd256Uniforms, hdArtFragmentShader, true);
  const hdGround256b = makeBatch(worldGroup, 3, 512, hd256bUniforms, hdArtFragmentShader, true);
  const legacyArt = makeBatch(worldGroup, 4, 2048, legacyUniforms, legacyArtFragmentShader, true);
  const hdBeams = makeBatch(worldGroup, 5, 256, hdBeamUniforms, hdBeamFragmentShader, true);
  const hd128 = makeBatch(worldGroup, 6, 1024, hd128Uniforms, hdArtFragmentShader, true);
  const hd256 = makeBatch(worldGroup, 6, 1024, hd256Uniforms, hdArtFragmentShader, true);
  const hd256b = makeBatch(worldGroup, 6, 1024, hd256bUniforms, hdArtFragmentShader, true);

  // Enemy VFX batches (zero proximity fade): ground AoEs stay at order 3; projectiles/lasers/arcs sit at order 10
  // strictly above enemy bodies (9) and below the player spirit (11).
  const hdEnemyPolar = makeBatch(worldGroup, 3, 128, hdEnemyPolarUniforms, hdPolarFragmentShader, true);
  const hdEnemyGround256 = makeBatch(worldGroup, 10, 128, hdEnemy256Uniforms, hdArtFragmentShader, true);
  const hdEnemyGround256b = makeBatch(worldGroup, 10, 128, hdEnemy256bUniforms, hdArtFragmentShader, true);
  const hdEnemyBeams = makeBatch(worldGroup, 10, 128, hdEnemyBeamUniforms, hdBeamFragmentShader, true);
  const hdEnemy128 = makeBatch(worldGroup, 10, 512, hdEnemy128Uniforms, hdArtFragmentShader, true);
  const hdEnemy256 = makeBatch(worldGroup, 10, 256, hdEnemy256Uniforms, hdArtFragmentShader, true);
  const hdEnemy256b = makeBatch(worldGroup, 10, 256, hdEnemy256bUniforms, hdArtFragmentShader, true);

  const batchFor = (page: "sq128" | "sq256" | "sq256b", enemy = false) =>
    enemy
      ? page === "sq128"
        ? hdEnemy128
        : page === "sq256b"
          ? hdEnemy256b
          : hdEnemy256
      : page === "sq128"
        ? hd128
        : page === "sq256b"
          ? hd256b
          : hd256;
  const groundBatchFor = (page: "sq128" | "sq256" | "sq256b", enemy = false) =>
    enemy
      ? page === "sq256b"
        ? hdEnemyGround256b
        : hdEnemyGround256
      : page === "sq256b"
        ? hdGround256b
        : hdGround256;
  const polarBatchFor = (enemy = false) => (enemy ? hdEnemyPolar : hdPolar);
  const beamBatchFor = (enemy = false) => (enemy ? hdEnemyBeams : hdBeams);

  const dangerRim = makeBatch(overlayScene, 2, 1024, rimUniforms, priorityRimFragmentShader, false);
  const bossDangerRim = makeBatch(overlayScene, 3, 512, rimUniforms, priorityRimFragmentShader, false);

  const batches = [
    groundRunes,
    hdPolar,
    hdEnemyPolar,
    hdGround256,
    hdGround256b,
    legacyArt,
    hdBeams,
    hd128,
    hd256,
    hd256b,
    hdEnemyGround256,
    hdEnemyGround256b,
    hdEnemyBeams,
    hdEnemy128,
    hdEnemy256,
    hdEnemy256b,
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
      vertexShader: "varying vec2 p; void main(){p=position.xy;gl_Position=vec4(p,0.,1.);}",
      fragmentShader: `varying vec2 p;uniform float power;void main(){
        float ring = smoothstep(0.62, 1.38, length(p));
        gl_FragColor = vec4(vec3(1.0, 0.88, 0.56), power * ring * 0.14);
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
    if (id < 66) return level >= 3 ? 0.7 : level === 2 ? 0.35 : 0;
    return 0;
  }

  function pickFrame(list: number[] | undefined, idx: number, fallback: number) {
    if (!list || list.length === 0) return fallback;
    return list[Math.min(list.length - 1, Math.max(0, idx))];
  }

  function emitPolar(
    pSpec: HdPolarSpec,
    cx: number,
    cz: number,
    r: number,
    level: number,
    stage: number,
    age: number,
    duration: number,
    progress: number,
    artOpacity: number,
    enemy = false,
  ) {
    const outerSpan = Math.max(1.05, r * pSpec.radiusScale * 1.18);
    const tier = level >= 6 ? 3 : level >= 5 ? 2 : level >= 3 ? 1 : 0;
    const archId = POLAR_STYLE_ID[pSpec.style] ?? 0;
    // Persistent ground domains (duration > 1.2s) expand rapidly in 0.3s then hold full radius cleanly.
    const isPersistent = stage === 1 && duration > 1.2;
    const pProg = isPersistent
      ? Math.min(1.0, age / 0.32)
      : duration > 0
        ? progress
        : (age * 1.4) % 1;
    const fadeOut = isPersistent && duration - age < 0.25 ? Math.max(0.05, (duration - age) / 0.25) : 1.0;
    const persistMul = isPersistent && !enemy ? 0.62 : 1.0;
    polarBatchFor(enemy).addGround(
      cx,
      pSpec.yOffset,
      cz,
      outerSpan * 2,
      outerSpan * 2,
      0,
      archId + tier * 16,
      artOpacity * fadeOut * persistMul,
      pProg,
      stage,
      outerSpan,
      outerSpan,
      r * pSpec.radiusScale,
      age,
    );
  }

  function emitShot(
    sSpec: HdShotSpec,
    id: number,
    level: number,
    shot: boolean,
    stage: number,
    x: number,
    z: number,
    r: number,
    a: number,
    age: number,
    duration: number,
    progress: number,
    artOpacity: number,
    coreBoost: number,
    particleBudget: number,
    enemy = false,
  ) {
    const artBatch = batchFor(sSpec.page, enemy);
    const hit = stage === 2;
    const baseTile = sSpec.row * 8;
    const sparkIdx = baseTile + 7;
    const chargeIdx = Math.min(1, Math.floor(progress * 2));
    const motionSeq = sSpec.motionFrames ?? [2, 3, 4, 3];
    const motionIdx = motionSeq[Math.floor(age * 12) % motionSeq.length];
    const impactIdx = pickFrame(
      sSpec.impactFrames,
      Math.floor(progress * (sSpec.impactFrames?.length ?? 3)),
      5 + Math.min(2, Math.floor(progress * 3)),
    );
    const frameIdx = hit
      ? impactIdx
      : stage === 0
        ? pickFrame(sSpec.chargeFrames, chargeIdx, chargeIdx)
        : shot && duration > 0 && age < 0.08
          ? Math.floor(age * 25)
          : motionIdx;
    const tile = baseTile + frameIdx;
    const diameter =
      (shot ? 3.05 * r : Math.min(12.0, Math.max(0.95, r * 2.3))) * sSpec.scale;
    const roll =
      sSpec.spin < 0
        ? 0
        : sSpec.spin > 0
          ? age * sSpec.spin
          : shot && !hit && stage === 1
            ? Math.atan2(-Math.sin(a) * COS_TILT, Math.cos(a))
            : 0;
    const drawY = sSpec.yOffset + (shot && !hit ? Math.sin(age * 8 + id) * 0.03 : 0);

    if (shot && stage === 1 && sSpec.spin === 0 && prefs.trails > 0 && (!prefs.adaptive || load < 0.03)) {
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

    artBatch.addBillboard(x, drawY, z, diameter, diameter, roll, tile, artOpacity, coreBoost);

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

  function emitBeam(
    bSpec: HdBeamSpec,
    line: boolean,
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
    progress: number,
    artOpacity: number,
    coreBoost: number,
    enemy = false,
  ) {
    const capBatch = batchFor(bSpec.capPage, enemy);
    const baseTile = bSpec.capRow * 8;
    const chargeIdx = Math.min(1, Math.floor(progress * 2));
    if (stage === 0) {
      const chargeSize = Math.max(1.2, Math.min(3.4, r * 3.8));
      capBatch.addBillboard(
        x,
        0.46,
        z,
        chargeSize,
        chargeSize,
        age * 2.0,
        baseTile + pickFrame(bSpec.chargeFrames, chargeIdx, 0),
        artOpacity,
        coreBoost + 0.3,
        bSpec.palette,
      );
      return;
    }

    const hit = stage === 2;
    const beamLen = line ? Math.max(0.4, half * 2) : Math.max(1.2, r * 2.0);
    const beamW = Math.max(0.82, r * bSpec.heightRatio);
    const uRepeat = Math.max(0.5, beamLen / (beamW * 3.6));
    const variantRow = bSpec.rowStart + (Math.floor(age * 14) % bSpec.variants);
    const fade = hit ? Math.max(0.05, Math.min(1, (1 - progress) * 2.8)) : 1;
    const widthPulse = hit ? beamW * (0.75 + 0.45 * Math.sin(progress * Math.PI)) : beamW;
    beamBatchFor(enemy).addGround(
      cx,
      0.30,
      cz,
      beamLen,
      widthPulse,
      a,
      bSpec.col,
      artOpacity * fade,
      variantRow,
      bSpec.palette,
      uRepeat,
      bSpec.scrollSpeed,
      coreBoost + 0.35,
      0,
    );

    const mFrame = bSpec.muzzleFrames[Math.floor(age * 14) % bSpec.muzzleFrames.length];
    const mSize = Math.max(1.4, beamW * 1.45);
    const roll = Math.atan2(-Math.sin(a) * COS_TILT, Math.cos(a));
    capBatch.addBillboard(
      x,
      0.46,
      z,
      mSize,
      mSize,
      mFrame === 4 ? age * 3.2 : roll,
      baseTile + mFrame,
      artOpacity * fade,
      coreBoost + 0.45,
      bSpec.palette,
    );

    if (line) {
      const iFrame = pickFrame(
        bSpec.impactFrames,
        Math.floor((hit ? progress : (age * 3.2) % 1) * bSpec.impactFrames.length),
        5,
      );
      const iSize = Math.max(1.6, beamW * 1.75);
      capBatch.addBillboard(
        u,
        0.50,
        v,
        iSize,
        iSize,
        age * 1.5,
        baseTile + iFrame,
        artOpacity * fade,
        coreBoost + 0.5,
        bSpec.palette,
      );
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
    const isSpirit = id >= 18 && id < 66;
    const evolved = id < 18 && level === 6;
    const isFullSector = sector && b[i + 9] >= 2.8;
    const spiritScale = isSpirit ? (level >= 3 ? 1.12 : level === 2 ? 1.06 : 1.0) : 1.0;
    const diameter = (shot ? 2.75 * r : Math.min(11.5, Math.max(0.85, r * 2.15))) * spiritScale;
    const spin = id === 9 && evolved ? age * 5.2 : id === 5 || id === 14 || id === 17 ? age * (evolved ? 5.6 : 3.0) : 0;
    const lineWarn = line && stage === 0;
    const sx = lineWarn ? x : sector && !isFullSector ? x + Math.cos(a) * r * 0.48 : cx;
    const sz = lineWarn ? z : sector && !isFullSector ? z + Math.sin(a) * r * 0.48 : cz;
    const chargeSize = Math.max(1.0, Math.min(3.2, r * 3.4));
    const w = lineWarn ? chargeSize : line ? Math.max(0.6, half * 2 + r * 0.8) : diameter;
    const h = lineWarn ? chargeSize : line ? Math.max(0.75, 2.8 * r) : diameter;
    const yGround = line || sector ? 0.08 : 0.14;

    if (shot && stage === 1 && prefs.trails > 0 && (!prefs.adaptive || load < 0.03 || b[i + 15] % 2 === 0)) {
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
    legacyArt.addGround(sx, yGround, sz, w, h, a + spin, tile, artOpacity, 0, 0, w / 2, h / 2, coreBoost, 0);
    if (hit && prefs.particles > 0 && progress > 0.1) {
      const count = Math.ceil(prefs.particles * (evolved ? 6 : level >= 5 ? 5 : 4) * (prefs.adaptive && load > 0.03 ? 0.5 : 1));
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
    const move = b[i];
    const id = move >= 106 && move <= 108
      ? [18, 45, 48, 27, 54, 57, 36, 39][b[i + 3]] + move - 106
      : artId(move);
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
    const a = sector ? u : line ? Math.atan2(v - z, u - x) : shot ? Math.atan2(v, u) : 0;
    const half = line ? Math.hypot(u - x, v - z) / 2 : 0;
    const cx = line ? (x + u) / 2 : x;
    const cz = line ? (z + v) / 2 : z;
    const isBoss = (flags & 6) !== 0;
    const artOpacity = (enemy ? prefs.enemy : prefs.ally) * (hit ? Math.min(1, (1 - progress) * 3) : 1);
    const outlineOpacity = (enemy ? 1 : prefs.ally) * (hit ? Math.max(0.01, 1 - progress * 2) : 1);
    const coreBoost = coreBoostFor(id, level);
    const particleBudget = prefs.particles * (prefs.adaptive && load > 0.03 ? 0.5 : 1);

    if (id >= 18 && id < 66 && id % 3 === 2 && prefs.ultimate && (stage !== 1 || age < 0.55)) {
      focus = Math.max(focus, hit ? 1 - progress : stage === 0 ? progress * 0.8 : Math.max(0, 1 - age / 0.55) * 0.65);
    }

    const hd = hdMoveEntry(id, level);
    const polarR =
      !enemy && (id === 11 || id === 13 || id === 15)
        ? Math.min(r, 2.35)
        : !enemy && id >= 48 && id <= 50
          ? Math.min(r, 2.6)
          : r;
    let renderedPolar = false;
    let renderedBeam = false;

    if (artOpacity > 0.001) {
      let handled = false;
      if (hd) {
        if (line && hd.beam) {
          emitBeam(hd.beam, line, stage, x, z, u, v, r, a, half, cx, cz, age, progress, artOpacity, coreBoost, enemy);
          renderedBeam = stage !== 0;
          handled = true;
        } else if (sector && hd.arc) {
          const isFullSector = v >= 2.8;
          const sx = !isFullSector ? x + Math.cos(a) * r * 0.42 : cx;
          const sz = !isFullSector ? z + Math.sin(a) * r * 0.42 : cz;
          const arcSize = Math.min(11.0, Math.max(1.4, r * 2.1 * hd.arc.scale));
          const frameList = hit ? (hd.arc.impactFrames ?? [2, 3, 4, 5, 6, 7]) : (hd.arc.motionFrames ?? [2, 3, 4, 3]);
          const fIdx = hit
            ? pickFrame(frameList, Math.floor(progress * frameList.length), 5)
            : frameList[Math.floor(age * 12) % frameList.length];
          const tile = hd.arc.row * 8 + fIdx;
          const arcAngle = a + (hd.arc.spin ? age * hd.arc.spin : 0);
          const gBatch = groundBatchFor(hd.arc.page, enemy);
          if (prefs.trails > 0 && !hit) {
            gBatch.addGround(sx - Math.cos(a) * arcSize * 0.14, hd.arc.yOffset - 0.01, sz - Math.sin(a) * arcSize * 0.14, arcSize * 0.92, arcSize * 0.92, arcAngle, tile, artOpacity * 0.36 * prefs.trails, 0, 0, arcSize / 2, arcSize / 2, coreBoost * 0.5, 0);
          }
          gBatch.addGround(sx, hd.arc.yOffset, sz, arcSize, arcSize, arcAngle, tile, artOpacity, 0, 0, arcSize / 2, arcSize / 2, coreBoost + 0.25, 0);
          handled = true;
        } else if (shot && hd.shot) {
          emitShot(hd.shot, id, level, true, stage, x, z, r, a, age, duration, progress, artOpacity, coreBoost, particleBudget, enemy);
          handled = true;
        } else if (shape === 1) {
          if (hd.primary?.projection === "vertical_pillar") {
            if (hd.polar) {
              emitPolar(hd.polar, cx, cz, polarR, level, stage, age, duration, progress, artOpacity * 0.72, enemy);
            }
            const frameList = hit ? (hd.primary.impactFrames ?? [2, 3, 4, 5, 6, 7]) : (hd.primary.motionFrames ?? [2, 3, 4, 3]);
            const fIdx = stage === 0
              ? Math.min(1, Math.floor(progress * 2))
              : hit
                ? pickFrame(frameList, Math.floor(progress * frameList.length), 5)
                : frameList[Math.floor(age * 12) % frameList.length];
            const pillarH = Math.min(4.6, Math.max(3.2, r * 2.2));
            const pillarW = Math.min(3.2, Math.max(2.1, r * 1.65));
            const artBatch = batchFor(hd.primary.page, enemy);
            artBatch.addBillboard(
              x,
              0.06 + pillarH * 0.46 * COS_TILT,
              z - pillarH * 0.46 * SIN_TILT,
              pillarW,
              pillarH,
              0,
              hd.primary.row * 8 + fIdx,
              enemy ? artOpacity : artOpacity * 0.78,
              coreBoost + 0.35,
            );
            renderedPolar = Boolean(hd.polar);
            handled = true;
          } else if (hd.primary?.projection === "falling_meteor") {
            if (hd.polar) {
              emitPolar(hd.polar, cx, cz, polarR, level, stage, age, duration, progress, artOpacity * 0.85, enemy);
            }
            const artBatch = batchFor(hd.primary.page, enemy);
            const meteorSize = Math.min(5.2, Math.max(2.6, r * 2.4 * hd.primary.scale * 0.78));
            if (stage === 0) {
              const fIdx = pickFrame(hd.primary.chargeFrames, Math.min(1, Math.floor(progress * 2)), 0);
              artBatch.addBillboard(x - 2.2, 3.0, z - 0.7, meteorSize * 0.85, meteorSize * 0.85, 0, hd.primary.row * 8 + fIdx, artOpacity, coreBoost + 0.35);
            } else if (stage === 1) {
              const frames = hd.primary.motionFrames ?? [2, 3, 4, 3];
              const fIdx = frames[Math.floor(age * 12) % frames.length];
              const rem = 1 - progress;
              artBatch.addBillboard(x - 2.4 * rem, 0.45 + 3.2 * rem, z - 0.7 * rem, meteorSize, meteorSize, 0, hd.primary.row * 8 + fIdx, artOpacity, coreBoost + 0.45);
            } else {
              const frames = hd.primary.impactFrames ?? [5, 6, 7];
              const fIdx = pickFrame(frames, Math.floor(progress * frames.length), 5);
              artBatch.addBillboard(x, 0.55, z, meteorSize * 1.15, meteorSize * 1.15, 0, hd.primary.row * 8 + fIdx, artOpacity, coreBoost + 0.55);
            }
            renderedPolar = Boolean(hd.polar);
            handled = true;
          } else if (hd.polar && (r >= 0.95 || !hd.shot)) {
            emitPolar(hd.polar, cx, cz, polarR, level, stage, age, duration, progress, artOpacity, enemy);
            renderedPolar = true;
            handled = true;
          } else if (hd.shot) {
            emitShot(hd.shot, id, level, false, stage, x, z, r, a, age, duration, progress, artOpacity, coreBoost, particleBudget, enemy);
            handled = true;
          }
        }
      }
      if (!handled) {
        drawLegacy(b, i, id, level, shape, stage, x, z, r, a, half, cx, cz, age, progress, artOpacity, coreBoost);
      }
    }

    if (hit && progress > 0.35) return;
    const debug = sharedDebug.value > 0.5;
    const pad = 0.24;
    const spanW = 2 * (half + r + pad);
    const spanH = 2 * (r + pad);
    const rimY = renderedBeam ? 0.30 : 0.07;

    const isAllyOrb = !enemy && id === 0;
    const showRune = enemy || (!shot && !isAllyOrb && !renderedBeam && !renderedPolar);
    if (showRune && outlineOpacity > 0.008) {
      groundRunes.addGround(
        cx,
        renderedBeam ? rimY - 0.01 : 0.055,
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
    setPlayerPos(x: number, z: number, enabled = true) {
      sharedPlayerPos.value.set(x, 0, z);
      sharedProximityEnabled.value = enabled ? 1 : 0;
    },
    setSceneLight(v: number) {
      sharedLight.value = Math.max(0.55, Math.min(1.0, v));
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
    prewarm(renderer: T.WebGLRenderer, cam: T.Camera) {
      const prevWorldVis = worldGroup.visible;
      const prevBatchVis = batches.map((b) => b.getVisible());
      worldGroup.visible = true;
      for (const b of batches) b.setVisible(true);
      renderer.compile(internalWorldScene ?? worldGroup, cam);
      renderer.compile(overlayScene, cam);
      worldGroup.visible = prevWorldVis;
      batches.forEach((b, i) => b.setVisible(prevBatchVis[i]));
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
      hd256bAtlas.dispose();
      hdBeamAtlas.dispose();
      hdPolarAtlas.dispose();
      cinematic.geometry.dispose();
      (cinematic.material as T.Material).dispose();
      worldGroup.parent?.remove(worldGroup);
    },
  };
}
