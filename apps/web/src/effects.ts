import {vfxSettings as prefs} from "./vfxSettings";
import * as T from "three";
import { palette } from "./i18n";

export interface DamagePopup {
  x: number;
  y: number;
  value: number;
  crit: boolean;
  superEff: boolean;
  playerHit: boolean;
  reaction?: number;
}

export const MAX_TRAUMA = 0.92;
export const BREAK_HITSTOP_S = 0.05;
export const BOSS_KILL_HITSTOP_S = 0.062;
export const HITSTOP_COOLDOWN_S = 0.25;

export interface CameraFeelFrame {
  visualDt: number;
  frozen: boolean;
  ox: number;
  oy: number;
  fovBoost: number;
  trauma: number;
}

/**
 * Pure presentation-layer camera feel controller: tiered trauma shake
 * (light / medium / heavy with capped stacking) and brief hitstop freeze
 * frames strictly for Break and Boss kill moments.
 */
export function createCameraFeel() {
  let trauma = 0;
  let decayRate = 2.8;
  let hitstop = 0;
  let hitstopCd = 0;
  let lastHitstop = 0;

  function addShake(amount: number) {
    if (!Number.isFinite(amount) || amount <= 0) return;
    let cap: number;
    let stackMult: number;
    let tierDecay: number;
    if (amount < 0.36) {
      // Light (normal explosion / crit)
      cap = 0.42;
      stackMult = 0.25;
      tierDecay = 2.8;
    } else if (amount < 0.72) {
      // Medium (ult / break / assist / player hit)
      cap = 0.76;
      stackMult = 0.22;
      tierDecay = 2.1;
    } else {
      // Heavy (boss arrival shockwave / boss kill)
      cap = MAX_TRAUMA;
      stackMult = 0.18;
      tierDecay = 1.55;
    }
    if (trauma < cap) {
      trauma = Math.min(cap, Math.max(trauma, amount) + Math.min(trauma, amount) * stackMult);
    }
    decayRate = Math.min(decayRate, tierDecay);
  }

  function checkHitstop(fx: Float32Array | number[]): number {
    let req = 0;
    for (let i = 0; i + 7 < fx.length; i += 8) {
      const kind = Math.floor(fx[i]);
      const val = fx[i + 7];
      if (kind === 14 && val >= 0.5) {
        req = Math.max(req, BOSS_KILL_HITSTOP_S);
      } else if (kind === 10 && Math.round(val) === 9) {
        req = Math.max(req, BREAK_HITSTOP_S);
      }
    }
    if (req > 0 && (hitstopCd <= 0 || req > lastHitstop)) {
      hitstop = Math.max(hitstop, req);
      lastHitstop = req;
      hitstopCd = HITSTOP_COOLDOWN_S;
      return req;
    }
    return 0;
  }

  function step(dt: number, shakeScale: number, timeMs: number): CameraFeelFrame {
    const clampedDt = Math.min(Math.max(dt, 0), 0.1);
    hitstopCd = Math.max(0, hitstopCd - clampedDt);
    const frozen = hitstop > 0;
    const visualDt = Math.max(0, clampedDt - hitstop);
    hitstop = Math.max(0, hitstop - clampedDt);

    trauma = Math.max(0, trauma - visualDt * decayRate);
    if (trauma < 0.36) decayRate = Math.min(2.8, decayRate + visualDt * 2.0);
    else if (trauma < 0.72) decayRate = Math.min(2.1, decayRate + visualDt * 1.4);

    const scale = Math.max(0, shakeScale);
    const sq = trauma * trauma;
    const mag = sq * 0.44 * scale;
    const ox = (mag * (Math.sin(timeMs * 0.13) * 0.72 + Math.sin(timeMs * 0.29) * 0.28)) || 0;
    const oy = (mag * (Math.cos(timeMs * 0.17) * 0.52 + Math.cos(timeMs * 0.37) * 0.18)) || 0;
    const fovBoost = (sq * 1.9 * scale) || 0;
    return { visualDt, frozen, ox, oy, fovBoost, trauma };
  }

  function reset() {
    trauma = 0;
    decayRate = 2.8;
    hitstop = 0;
    hitstopCd = 0;
    lastHitstop = 0;
  }

  return { addShake, checkHitstop, step, reset };
}

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  color: string;
  age: number;
  life: number;
  angle: number;
  spin: number;
  gravity: number;
  drag: number;
  brightness?: number;
  shape: number; // 0 = square/spark, 1 = streak, 2 = ring-mote, 3 = ray, 4 = leaf
  tile: number;  // 0..15 index in 8x2 HD-2D pixel particle atlas
}

interface ActiveBeam {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  width: number;
  color: string;
  age: number;
  life: number;
  enemy?: boolean;
}

interface ActiveSlash {
  x: number;
  z: number;
  angle: number;
  radius: number;
  color: string;
  age: number;
  life: number;
  dual: boolean;
  enemy?: boolean;
}

interface ActiveBolt {
  pts: Array<[number, number, number]>;
  color: string;
  age: number;
  life: number;
  enemy?: boolean;
}

interface GroundResidual {
  x: number;
  z: number;
  radius: number;
  color: string;
  elem: number;
  age: number;
  life: number;
  angle: number;
}

interface FlashLight {
  light: T.PointLight;
  life: number;
  maxLife: number;
}

const TAU = Math.PI * 2;
const PARTICLE_CAP = 2600;
const TOP_PARTICLE_CAP = 192;
const BULLET_CAP = 512;
const HAZARD_CAP = 72;
const BEAM_CAP = 24;
const SLASH_CAP = 16;
const BOLT_CAP = 24;
const RESIDUAL_CAP = 24;
const BOLT_SEGS = 10;
const INK = "#251e38";

function colorFor(elem: number) {
  return palette[Math.max(0, Math.min(palette.length - 1, Math.floor(elem)))];
}

function elemTile(elem: number): number {
  switch (Math.floor(elem)) {
    case 0: return 1; // flame tongue
    case 1: return 2; // water drop
    case 2: return 3; // leaf petal
    case 3: return 4; // electric spark
    case 4: return 5; // rock shard
    case 5: return 6; // wind crescent
    case 6: return 7; // hex frost crystal
    case 7: return 8; // astral star
    default: return 0;
  }
}

function makeCanvasTexture(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
): T.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;
  draw(ctx);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.magFilter = tex.minFilter = T.NearestFilter;
  tex.generateMipmaps = false;
  return tex;
}

function buildParticleAtlas(): T.CanvasTexture | null {
  return makeCanvasTexture(128, 32, (ctx) => {
    const drawTile = (idx: number, fn: (d: (c: string, x: number, y: number, w?: number, h?: number) => void) => void) => {
      const ox = (idx % 8) * 16;
      const oy = Math.floor(idx / 8) * 16;
      fn((c, x, y, w = 1, h = 1) => {
        ctx.fillStyle = c;
        ctx.fillRect(ox + x, oy + y, w, h);
      });
    };

    // 0: pixel spark diamond (outlined)
    drawTile(0, (d) => {
      d(INK, 7, 1, 2, 14);
      d(INK, 1, 7, 14, 2);
      d(INK, 4, 4, 8, 8);
      d("rgba(255,255,255,0.7)", 7, 2, 2, 12);
      d("rgba(255,255,255,0.7)", 2, 7, 12, 2);
      d("#ffffff", 5, 5, 6, 6);
    });
    // 1: flame tongue
    drawTile(1, (d) => {
      d(INK, 6, 1, 4, 14);
      d(INK, 4, 4, 8, 10);
      d(INK, 3, 7, 10, 6);
      d("rgba(255,255,255,0.72)", 6, 2, 3, 12);
      d("rgba(255,255,255,0.85)", 4, 5, 8, 8);
      d("#ffffff", 6, 7, 4, 5);
    });
    // 2: water splash droplet
    drawTile(2, (d) => {
      d(INK, 7, 1, 2, 14);
      d(INK, 4, 6, 8, 8);
      d(INK, 3, 8, 10, 5);
      d("rgba(255,255,255,0.8)", 6, 3, 4, 10);
      d("rgba(255,255,255,0.92)", 4, 7, 8, 6);
      d("#ffffff", 5, 7, 3, 4);
    });
    // 3: leaf / spore petal
    drawTile(3, (d) => {
      d(INK, 8, 2, 6, 6);
      d(INK, 3, 6, 9, 6);
      d(INK, 2, 9, 5, 5);
      d("rgba(255,255,255,0.82)", 9, 3, 4, 4);
      d("#ffffff", 5, 7, 6, 4);
      d("rgba(255,255,255,0.6)", 3, 10, 3, 3);
    });
    // 4: jagged electric spark
    drawTile(4, (d) => {
      d(INK, 7, 0, 5, 6);
      d(INK, 4, 5, 8, 5);
      d(INK, 5, 9, 5, 7);
      d("rgba(255,255,255,0.9)", 8, 1, 3, 5);
      d("#ffffff", 5, 6, 6, 3);
      d("rgba(255,255,255,0.95)", 6, 9, 3, 6);
    });
    // 5: faceted rock shard
    drawTile(5, (d) => {
      d(INK, 4, 2, 8, 12);
      d(INK, 2, 5, 12, 7);
      d("rgba(255,255,255,0.7)", 4, 3, 8, 10);
      d("rgba(255,255,255,0.95)", 4, 3, 5, 6);
      d("#ffffff", 5, 4, 3, 3);
    });
    // 6: sweeping wind crescent
    drawTile(6, (d) => {
      d(INK, 2, 4, 12, 3);
      d(INK, 5, 3, 9, 5);
      d(INK, 3, 10, 10, 3);
      d("rgba(255,255,255,0.85)", 3, 5, 10, 2);
      d("#ffffff", 6, 4, 7, 3);
      d("rgba(255,255,255,0.7)", 4, 10, 8, 2);
    });
    // 7: hex frost crystal
    drawTile(7, (d) => {
      d(INK, 7, 0, 2, 16);
      d(INK, 0, 7, 16, 2);
      d(INK, 3, 3, 10, 10);
      d("rgba(255,255,255,0.85)", 7, 1, 2, 14);
      d("rgba(255,255,255,0.85)", 1, 7, 14, 2);
      d("#ffffff", 5, 5, 6, 6);
    });
    // 8: 4-point astral star
    drawTile(8, (d) => {
      d(INK, 7, 0, 2, 16);
      d(INK, 0, 7, 16, 2);
      d(INK, 5, 5, 6, 6);
      d("rgba(255,255,255,0.92)", 7, 1, 2, 14);
      d("rgba(255,255,255,0.92)", 1, 7, 14, 2);
      d("#ffffff", 6, 6, 4, 4);
    });
    // 9: golden break shard
    drawTile(9, (d) => {
      d(INK, 6, 1, 4, 14);
      d(INK, 3, 4, 10, 8);
      d("rgba(255,255,255,0.78)", 6, 2, 4, 12);
      d("#ffffff", 4, 5, 7, 5);
    });
    // 10: hollow luminous ring mote
    drawTile(10, (d) => {
      d(INK, 4, 2, 8, 12);
      d(INK, 2, 4, 12, 8);
      d("rgba(255,255,255,0.88)", 4, 3, 8, 2);
      d("rgba(255,255,255,0.88)", 4, 11, 8, 2);
      d("rgba(255,255,255,0.88)", 3, 4, 2, 8);
      d("rgba(255,255,255,0.88)", 11, 4, 2, 8);
      ctx.clearRect(ox(10) + 5, oy(10) + 5, 6, 6);
    });
    // 11: tapered speed streak
    drawTile(11, (d) => {
      d(INK, 0, 6, 16, 4);
      d("rgba(255,255,255,0.45)", 1, 7, 4, 2);
      d("rgba(255,255,255,0.82)", 4, 6, 7, 4);
      d("#ffffff", 8, 6, 7, 4);
    });
    // 12: venom bubble
    drawTile(12, (d) => {
      d(INK, 4, 2, 8, 12);
      d(INK, 2, 4, 12, 8);
      d("rgba(255,255,255,0.45)", 4, 4, 8, 8);
      d("rgba(255,255,255,0.92)", 5, 4, 3, 3);
      d("#ffffff", 5, 5, 2, 1);
    });
    // 13: dithered footstep dust puff
    drawTile(13, (d) => {
      d("rgba(255,255,255,0.45)", 4, 4, 8, 8);
      d("rgba(255,255,255,0.7)", 5, 5, 6, 6);
      d("rgba(255,255,255,0.35)", 2, 7, 3, 4);
      d("rgba(255,255,255,0.35)", 11, 6, 3, 4);
      d("#ffffff", 6, 6, 3, 3);
    });
    // 14: runic glyph spark
    drawTile(14, (d) => {
      d(INK, 3, 3, 10, 10);
      d("rgba(255,255,255,0.9)", 4, 4, 8, 1);
      d("rgba(255,255,255,0.9)", 4, 11, 8, 1);
      d("rgba(255,255,255,0.9)", 4, 4, 1, 8);
      d("rgba(255,255,255,0.9)", 11, 4, 1, 8);
      d("#ffffff", 7, 6, 2, 4);
      d("#ffffff", 6, 7, 4, 2);
    });
    // 15: solid pixel dissolve chunk
    drawTile(15, (d) => {
      d(INK, 1, 1, 14, 14);
      d("rgba(255,255,255,0.88)", 2, 2, 12, 12);
      d("#ffffff", 3, 3, 7, 7);
    });
    function ox(i: number) { return (i % 8) * 16; }
    function oy(i: number) { return Math.floor(i / 8) * 16; }
  });
}

function makePixelTexture(draw: (ctx: CanvasRenderingContext2D) => void): T.CanvasTexture | null {
  return makeCanvasTexture(16, 16, draw);
}

/**
 * Real-time HD-2D VFX, projectile, ground rune/telegraph shader, crescent slash,
 * jagged lightning strip, scrolling laser beam, and pixel-atlas particle renderer.
 */
export function effects(scene: T.Scene) {
  const quadGeo = new T.PlaneGeometry(1, 1);
  const atlasTex = buildParticleAtlas();

  // Instanced per-particle attributes for atlas tile, RGB glow tint, and alpha
  const tileArr = new Float32Array(PARTICLE_CAP);
  const tintArr = new Float32Array(PARTICLE_CAP * 3);
  const alphaArr = new Float32Array(PARTICLE_CAP);
  quadGeo.setAttribute("aTile", new T.InstancedBufferAttribute(tileArr, 1));
  quadGeo.setAttribute("aTint", new T.InstancedBufferAttribute(tintArr, 3));
  quadGeo.setAttribute("aAlpha", new T.InstancedBufferAttribute(alphaArr, 1));

  const particleMat = new T.ShaderMaterial({
    uniforms: {
      uAtlas: { value: atlasTex },
      uHasAtlas: { value: atlasTex ? 1.0 : 0.0 },
    },
    vertexShader: `
      attribute float aTile;
      attribute vec3 aTint;
      attribute float aAlpha;
      varying vec2 vUv;
      varying vec3 vTint;
      varying float vAlpha;
      void main() {
        float idx = floor(aTile + 0.01);
        float col = mod(idx, 8.0);
        float row = floor(idx / 8.0);
        vUv = vec2((col + uv.x) / 8.0, (1.0 - row + uv.y) / 2.0);
        vTint = aTint;
        vAlpha = aAlpha;
        vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform sampler2D uAtlas;
      uniform float uHasAtlas;
      varying vec2 vUv;
      varying vec3 vTint;
      varying float vAlpha;
      void main() {
        vec4 tex = uHasAtlas > 0.5 ? texture2D(uAtlas, vUv) : vec4(1.0);
        if (tex.a < 0.08) discard;
        float lum = dot(tex.rgb, vec3(0.299, 0.587, 0.114));
        // Dark plum outline pixels stay crisp instead of washing out under bloom
        vec3 col = lum < 0.25 ? tex.rgb * 0.65 : mix(vTint, vec3(1.0, 0.99, 0.9), smoothstep(0.86, 1.0, lum) * 0.35);
        gl_FragColor = vec4(col, tex.a * vAlpha);
      }
    `,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    side: T.DoubleSide,
    toneMapped: false,
  });

  const particleMesh = new T.InstancedMesh(quadGeo, particleMat, PARTICLE_CAP);
  particleMesh.name = "combat-particles";
  particleMesh.frustumCulled = false;
  particleMesh.renderOrder = 7;
  particleMesh.count = 0;
  scene.add(particleMesh);

  // Lightweight top-layer pool strictly for crit crosshairs and guard-break crystal shards.
  const topQuadGeo = new T.PlaneGeometry(1, 1);
  const topTileArr = new Float32Array(TOP_PARTICLE_CAP);
  const topTintArr = new Float32Array(TOP_PARTICLE_CAP * 3);
  const topAlphaArr = new Float32Array(TOP_PARTICLE_CAP);
  topQuadGeo.setAttribute("aTile", new T.InstancedBufferAttribute(topTileArr, 1));
  topQuadGeo.setAttribute("aTint", new T.InstancedBufferAttribute(topTintArr, 3));
  topQuadGeo.setAttribute("aAlpha", new T.InstancedBufferAttribute(topAlphaArr, 1));
  const topParticleMat = particleMat.clone();
  topParticleMat.depthTest = false;
  topParticleMat.depthWrite = false;
  topParticleMat.uniforms = {
    uAtlas: { value: atlasTex },
    uHasAtlas: { value: atlasTex ? 1.0 : 0.0 },
  };
  const topParticleMesh = new T.InstancedMesh(topQuadGeo, topParticleMat, TOP_PARTICLE_CAP);
  topParticleMesh.name = "combat-particles-top";
  topParticleMesh.frustumCulled = false;
  topParticleMesh.renderOrder = 13;
  topParticleMesh.count = 0;
  scene.add(topParticleMesh);

  // Dark-outlined HD-2D pixel projectile sprites
  const orbMap = makePixelTexture((ctx) => {
    const d = (c: string, x: number, y: number, w = 1, h = 1) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
    d(INK, 4, 1, 8, 14);
    d(INK, 1, 4, 14, 8);
    d(INK, 2, 2, 12, 12);
    d("rgba(255,255,255,0.6)", 4, 2, 8, 12);
    d("rgba(255,255,255,0.6)", 2, 4, 12, 8);
    d("rgba(255,255,255,0.92)", 5, 3, 6, 10);
    d("rgba(255,255,255,0.92)", 3, 5, 10, 6);
    d("#ffffff", 5, 5, 6, 6);
  });

  const enemyOrbMap = makePixelTexture((ctx) => {
    const d = (c: string, x: number, y: number, w = 1, h = 1) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
    // Crisp high-contrast crimson-outline danmaku ring + cream core
    d("#1a0918", 3, 1, 10, 14);
    d("#1a0918", 1, 3, 14, 10);
    d("rgba(255,255,255,0.95)", 4, 2, 8, 12);
    d("rgba(255,255,255,0.95)", 2, 4, 12, 8);
    d("#ffffff", 5, 5, 6, 6);
  });

  const bladeMap = makePixelTexture((ctx) => {
    const d = (c: string, x: number, y: number, w = 1, h = 1) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
    d(INK, 2, 1, 8, 3);
    d(INK, 5, 2, 8, 4);
    d(INK, 7, 4, 7, 8);
    d(INK, 5, 10, 8, 4);
    d(INK, 2, 12, 8, 3);
    d("rgba(255,255,255,0.6)", 3, 2, 6, 2);
    d("rgba(255,255,255,0.9)", 6, 3, 5, 3);
    d("#ffffff", 8, 4, 4, 8);
    d("rgba(255,255,255,0.92)", 9, 5, 3, 6);
    d("rgba(255,255,255,0.9)", 6, 10, 5, 3);
    d("rgba(255,255,255,0.6)", 3, 12, 6, 2);
  });

  const lanceMap = makePixelTexture((ctx) => {
    const d = (c: string, x: number, y: number, w = 1, h = 1) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
    d(INK, 0, 6, 16, 4);
    d(INK, 3, 4, 9, 8);
    d("rgba(255,255,255,0.68)", 1, 7, 14, 2);
    d("rgba(255,255,255,0.88)", 3, 6, 10, 4);
    d("rgba(255,255,255,0.96)", 5, 5, 6, 6);
    d("#ffffff", 6, 6, 7, 4);
  });

  const starMap = makePixelTexture((ctx) => {
    const d = (c: string, x: number, y: number, w = 1, h = 1) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
    d(INK, 6, 0, 4, 16);
    d(INK, 0, 6, 16, 4);
    d(INK, 4, 4, 8, 8);
    d("rgba(255,255,255,0.85)", 7, 1, 2, 14);
    d("rgba(255,255,255,0.85)", 1, 7, 14, 2);
    d("#ffffff", 5, 5, 6, 6);
  });

  const shieldMap = makePixelTexture((ctx) => {
    const d = (c: string, x: number, y: number, w = 1, h = 1) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
    // Faceted stone/crystal prism shield orb (Crystal Aegis style 9)
    d(INK, 4, 1, 8, 14);
    d(INK, 2, 3, 12, 9);
    d("rgba(255,255,255,0.7)", 4, 2, 8, 11);
    d("rgba(255,255,255,0.95)", 3, 4, 5, 7);
    d("#ffffff", 5, 4, 4, 4);
    d("rgba(255,255,255,0.5)", 8, 6, 4, 6);
  });

  const bulletQuadGeo = new T.PlaneGeometry(1, 1);
  const makeBulletLayer = (map: T.CanvasTexture | null, renderOrder: number, depthTest = true) => {
    const mesh = new T.InstancedMesh(
      bulletQuadGeo,
      new T.MeshBasicMaterial({
        map,
        depthTest,
        depthWrite: false,
        transparent: true,
        side: T.DoubleSide,
        toneMapped: false,
      }),
      BULLET_CAP * 2,
    );
    mesh.frustumCulled = false;
    mesh.renderOrder = renderOrder;
    mesh.count = 0;
    scene.add(mesh);
    return mesh;
  };

  const bulletOrbMesh = makeBulletLayer(orbMap, 11);
  const bulletBladeMesh = makeBulletLayer(bladeMap, 12);
  const bulletLanceMesh = makeBulletLayer(lanceMap, 11);
  const bulletStarMesh = makeBulletLayer(starMap, 12);
  const bulletShieldMesh = makeBulletLayer(shieldMap, 12);
  // Enemy danmaku sits strictly above player spirit, particles, and top crit/break layer for readability
  const bulletEnemyMesh = makeBulletLayer(enemyOrbMap, 15, false);

  const bulletShadowMesh = new T.InstancedMesh(
    new T.CircleGeometry(0.18, 10),
    new T.MeshBasicMaterial({
      color: 0x202539,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    }),
    BULLET_CAP,
  );
  bulletShadowMesh.frustumCulled = false;
  bulletShadowMesh.renderOrder = 2;
  bulletShadowMesh.count = 0;
  scene.add(bulletShadowMesh);

  // === Custom Shader Ground Hazard & Telegraph Pool (Kinds 0..16) ===
  const hazardGroup = new T.Group();
  scene.add(hazardGroup);
  const discGeo = new T.PlaneGeometry(2, 2);
  const lineGeo = new T.PlaneGeometry(1.0, 1.0);
  const pillarGeo = new T.PlaneGeometry(0.6, 3.6);

  const hazardSlots = Array.from({ length: HAZARD_CAP }, () => {
    const discMat = new T.ShaderMaterial({
      uniforms: {
        uColor: { value: new T.Color("#ff3b6b") },
        uColor2: { value: new T.Color("#fff3a8") },
        uTime: { value: 0 },
        uProgress: { value: 0 },
        uMode: { value: 0 },
        uOpacity: { value: 0.85 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform vec3 uColor2;
        uniform float uTime;
        uniform float uProgress;
        uniform float uMode;
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          // Pixelate UV to match HD-2D voxel aesthetic
          vec2 q = (floor(vUv * 40.0) + 0.5) / 40.0 - 0.5;
          float r = length(q) * 2.0;
          if (r > 1.02) discard;
          float a = atan(q.y, q.x);
          float alpha = 0.0;
          vec3 col = uColor;

          if (uMode < 0.5) {
            // Toxic spore pool / venom vortex (0, 5)
            float swirl = sin(a * 4.0 + r * 9.0 - uTime * 4.5);
            float bubble = smoothstep(0.55, 0.85, sin(q.x * 26.0 + uTime * 2.0) * cos(q.y * 26.0 - uTime * 2.4));
            float rim = smoothstep(0.76, 0.9, r) * (1.0 - smoothstep(0.95, 1.01, r));
            alpha = rim * 0.82 + (1.0 - smoothstep(0.0, 0.94, r)) * (0.20 + 0.14 * swirl + 0.18 * bubble);
            col = mix(uColor, uColor2, bubble * 0.5 + rim * 0.35);
          } else if (uMode < 1.5) {
            // Arcane rune ring / Starfall / Shrine / Astral Ward (1, 9, 16)
            float outer = smoothstep(0.84, 0.91, r) * (1.0 - smoothstep(0.96, 1.01, r));
            float ticks = step(0.15, sin(a * 12.0 + uTime * 1.4));
            float rune = smoothstep(0.62, 0.68, r) * (1.0 - smoothstep(0.72, 0.77, r)) * ticks;
            float inner = smoothstep(uProgress - 0.05, uProgress, r) * 0.0 + (1.0 - step(max(0.08, uProgress), r)) * 0.24;
            float star = smoothstep(0.16, 0.02, abs(abs(q.x) + abs(q.y) - 0.28)) * 0.35;
            alpha = max(max(outer * 0.92, rune * 0.75), max(inner, star));
            col = mix(uColor, uColor2, rune * 0.45 + outer * 0.25 + star * 0.6);
          } else if (uMode < 2.5) {
            // Enemy slam / mortar danger lock (2, 8)
            float outer = smoothstep(0.82, 0.90, r) * (1.0 - smoothstep(0.97, 1.01, r));
            float fill = (1.0 - step(max(0.08, uProgress), r)) * (0.28 + 0.25 * uProgress);
            float stripes = step(0.5, fract((q.x + q.y) * 7.0 - uTime * 1.8)) * 0.14 * (1.0 - step(0.9, r));
            float pulse = 0.8 + 0.2 * sin(uTime * 22.0);
            alpha = max(outer * 0.98 * pulse, fill + stripes);
            col = mix(uColor, uColor2, outer * 0.35 + fill * 0.4);
          } else if (uMode < 3.5) {
            // Rippling expanding water wave / geyser (4, 12)
            float wave = smoothstep(0.70, 0.84, r) * (1.0 - smoothstep(0.94, 1.01, r));
            float foam = step(0.25, sin(a * 10.0 + uTime * 6.0)) * wave * 0.55;
            float inner = (1.0 - smoothstep(0.0, 0.78, r)) * 0.22 * (1.0 - uProgress * 0.6);
            alpha = max(wave * 0.92 + foam * 0.25, inner);
            col = mix(uColor, uColor2, foam + wave * 0.25);
          } else if (uMode < 4.5) {
            // Refracting frost crystal / electric totem aura (7, 11, 14)
            float hex = max(abs(q.x), abs(q.x) * 0.5 + abs(q.y) * 0.866) * 2.0;
            float ring = smoothstep(0.74, 0.84, hex) * (1.0 - smoothstep(0.90, 0.98, hex));
            float core = smoothstep(0.45, 0.0, r) * (0.35 + 0.18 * sin(uTime * 10.0));
            alpha = max(ring * 0.88, core);
            col = mix(uColor, uColor2, core * 0.7 + ring * 0.3);
          } else {
            // Magma mine / living vine ring (10, 13, 15)
            float ring = smoothstep(0.78, 0.88, r) * (1.0 - smoothstep(0.95, 1.01, r));
            float crack = step(0.65, sin(a * 6.0 + uTime * 3.0)) * smoothstep(0.2, 0.7, r) * 0.45;
            float core = smoothstep(0.32, 0.05, r) * (0.5 + 0.35 * sin(uTime * 14.0));
            alpha = max(ring * 0.86, max(crack * 0.55, core));
            col = mix(uColor, uColor2, core * 0.65 + crack * 0.4);
          }
          if (alpha < 0.03) discard;
          gl_FragColor = vec4(col, alpha * uOpacity);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      toneMapped: false,
    });

    const lineMat = new T.ShaderMaterial({
      uniforms: {
        uColor: { value: new T.Color("#ff425a") },
        uTime: { value: 0 },
        uOpacity: { value: 0.7 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uTime;
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          float edge = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.86, vUv.y);
          float border = (1.0 - smoothstep(0.04, 0.14, vUv.y)) + smoothstep(0.86, 0.96, vUv.y);
          float chev = step(0.45, fract(vUv.x * 8.0 - uTime * 3.2)) * 0.45;
          float a = clamp(border * 0.95 + (edge * (0.28 + chev)), 0.0, 1.0);
          gl_FragColor = vec4(mix(uColor, vec3(1.0, 0.95, 0.8), border * 0.45), a * uOpacity);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      toneMapped: false,
    });

    const beamMat = new T.MeshBasicMaterial({
      color: 0xffea94,
      transparent: true,
      opacity: 0.42,
      side: T.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });

    const disc = new T.Mesh(discGeo, discMat);
    const line = new T.Mesh(lineGeo, lineMat);
    const beam = new T.Mesh(pillarGeo, beamMat);
    disc.rotation.x = -Math.PI / 2;
    line.rotation.x = -Math.PI / 2;
    disc.renderOrder = 3;
    line.renderOrder = 4;
    beam.renderOrder = 5;
    disc.visible = line.visible = beam.visible = false;
    hazardGroup.add(disc, line, beam);
    return { disc, line, beam, discMat, lineMat, beamMat };
  });

  // === Scrolling Pixel-Dash Energy Laser Beam Pool (kind 11) ===
  const beamGroup = new T.Group();
  scene.add(beamGroup);
  const beamRibbonGeo = new T.PlaneGeometry(1.0, 1.0);
  const beamSlots = Array.from({ length: BEAM_CAP }, () => {
    const mat = new T.ShaderMaterial({
      uniforms: {
        uColor: { value: new T.Color("#ffe26b") },
        uTime: { value: 0 },
        uFade: { value: 1 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uTime;
        uniform float uFade;
        varying vec2 vUv;
        void main() {
          float qx = floor(vUv.x * 32.0) / 32.0;
          float d = abs(vUv.y - 0.5) * 2.0;
          float flow = 0.72 + 0.28 * sin(qx * 28.0 - uTime * 36.0);
          float core = 1.0 - smoothstep(0.18, 0.42, d);
          float halo = (1.0 - smoothstep(0.4, 1.0, d)) * flow;
          float endCap = smoothstep(0.0, 0.05, vUv.x) * smoothstep(1.0, 0.94, vUv.x);
          float a = clamp((core * 1.15 + halo * 0.85) * endCap * uFade, 0.0, 1.0);
          vec3 col = mix(uColor * 1.18, vec3(1.0, 0.99, 0.9), core);
          gl_FragColor = vec4(col, a);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      toneMapped: false,
    });
    const mesh = new T.Mesh(beamRibbonGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.renderOrder = 12;
    mesh.visible = false;
    beamGroup.add(mesh);
    return { mesh, mat };
  });

  // === Pixelated Sweeping Crescent Slash Arc Pool (kind 12) ===
  const slashGroup = new T.Group();
  scene.add(slashGroup);
  const slashGeo = new T.RingGeometry(0.42, 1.0, 24, 1, -1.3, 2.6);
  const slashSlots = Array.from({ length: SLASH_CAP }, () => {
    const mat = new T.ShaderMaterial({
      uniforms: {
        uColor: { value: new T.Color("#88ffe8") },
        uProgress: { value: 0 },
        uOpacity: { value: 1 },
      },
      vertexShader: `
        varying vec2 vPos;
        void main() {
          vPos = position.xy;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uProgress;
        uniform float uOpacity;
        varying vec2 vPos;
        void main() {
          vec2 q = floor(vPos * 14.0) / 14.0;
          float r = length(q);
          float ang = atan(q.y, q.x); // -1.3 .. 1.3
          float nAng = (ang + 1.3) / 2.6;
          float sweep = smoothstep(uProgress - 0.55, uProgress, nAng) * (1.0 - step(uProgress + 0.14, nAng));
          float edge = smoothstep(0.46, 0.72, r) * (1.0 - smoothstep(0.92, 1.01, r));
          float lead = smoothstep(uProgress - 0.08, uProgress + 0.04, nAng) * edge;
          float fade = 1.0 - uProgress * 0.85;
          float a = clamp(sweep * edge * 1.15 * fade * uOpacity, 0.0, 1.0);
          if (a < 0.05) discard;
          gl_FragColor = vec4(mix(uColor * 1.15, vec3(1.0, 0.99, 0.92), clamp(lead * 1.3, 0.0, 1.0)), a);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      toneMapped: false,
    });
    const mesh = new T.Mesh(slashGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.renderOrder = 12;
    mesh.visible = false;
    slashGroup.add(mesh);
    return { mesh, mat };
  });

  // === Connected Jagged Lightning Ribbon Strip Pool (kind 1) ===
  const boltGroup = new T.Group();
  scene.add(boltGroup);
  const boltSlots = Array.from({ length: BOLT_CAP }, () => {
    const verts = new Float32Array((BOLT_SEGS + 1) * 2 * 3);
    const uvs = new Float32Array((BOLT_SEGS + 1) * 2 * 2);
    const indices: number[] = [];
    for (let i = 0; i < BOLT_SEGS; i++) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    for (let i = 0; i <= BOLT_SEGS; i++) {
      uvs[i * 4] = i / BOLT_SEGS;
      uvs[i * 4 + 1] = 0;
      uvs[i * 4 + 2] = i / BOLT_SEGS;
      uvs[i * 4 + 3] = 1;
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(verts, 3));
    geo.setAttribute("uv", new T.BufferAttribute(uvs, 2));
    geo.setIndex(indices);

    const mat = new T.ShaderMaterial({
      uniforms: {
        uColor: { value: new T.Color("#ffe859") },
        uFade: { value: 1 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uFade;
        varying vec2 vUv;
        void main() {
          float d = abs(vUv.y - 0.5) * 2.0;
          float core = 1.0 - smoothstep(0.15, 0.42, d);
          float halo = 1.0 - smoothstep(0.35, 1.0, d);
          float a = clamp((core + halo * 0.72) * uFade, 0.0, 1.0);
          gl_FragColor = vec4(mix(uColor * 1.22, vec3(1.0, 1.0, 0.94), core), a);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      toneMapped: false,
    });
    const mesh = new T.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 13;
    mesh.visible = false;
    boltGroup.add(mesh);
    return { mesh, geo, verts, mat };
  });

  // === Lightweight Non-Outlined Environmental Ground Residuals (max 24, <0.55s) ===
  const resGeo = new T.PlaneGeometry(2, 2);
  const resModeArr = new Float32Array(RESIDUAL_CAP);
  const resProgArr = new Float32Array(RESIDUAL_CAP);
  const resColorArr = new Float32Array(RESIDUAL_CAP * 3);
  resGeo.setAttribute("aResMode", new T.InstancedBufferAttribute(resModeArr, 1));
  resGeo.setAttribute("aResProg", new T.InstancedBufferAttribute(resProgArr, 1));
  resGeo.setAttribute("aResColor", new T.InstancedBufferAttribute(resColorArr, 3));
  const resMat = new T.ShaderMaterial({
    vertexShader: `
      attribute float aResMode;
      attribute float aResProg;
      attribute vec3 aResColor;
      varying vec2 vUv;
      varying float vMode;
      varying float vProg;
      varying vec3 vColor;
      void main() {
        vUv = uv;
        vMode = aResMode;
        vProg = aResProg;
        vColor = aResColor;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying float vMode;
      varying float vProg;
      varying vec3 vColor;
      void main() {
        vec2 q = vUv * 2.0 - 1.0;
        float r = length(q);
        if (r > 1.0) discard;
        float a = atan(q.y, q.x);
        float fade = (1.0 - vProg) * (1.0 - vProg);
        float mask = 0.0;
        vec3 col = vColor;
        if (vMode < 0.5) {
          // Scorch ember mark (soft fading center)
          mask = (1.0 - smoothstep(0.0, 0.9, r)) * 0.34;
          col = mix(vec3(0.08, 0.04, 0.03), vColor, (1.0 - vProg) * 0.55 * (1.0 - smoothstep(0.0, 0.55, r)));
        } else if (vMode < 1.5) {
          // Soft water ripple
          float ring = 0.25 + vProg * 0.65;
          mask = exp(-pow((r - ring) * 6.5, 2.0)) * 0.3;
        } else if (vMode < 3.5 && vMode > 2.5) {
          // Brief electric illumination glow
          mask = (1.0 - smoothstep(0.0, 0.85, r)) * 0.28;
        } else if (vMode > 3.5 && vMode < 4.5) {
          // Subtle rock scuff / crack dust
          float spoke = smoothstep(0.35, 0.95, abs(sin(a * 3.0))) * (1.0 - smoothstep(0.15, 0.88, r));
          mask = spoke * 0.28;
          col = mix(vec3(0.22, 0.18, 0.16), vColor, 0.35);
        } else if (vMode > 4.5 && vMode < 5.5) {
          // Wind dust swirl
          float swirl = smoothstep(0.2, 0.9, sin(a * 2.0 + r * 5.0 - vProg * 8.0)) * (1.0 - smoothstep(0.25, 0.95, r));
          mask = swirl * 0.22;
        } else if (vMode > 5.5 && vMode < 6.5) {
          // Frost rime shimmer
          float hex = max(abs(q.x), abs(q.x) * 0.5 + abs(q.y) * 0.866);
          mask = (1.0 - smoothstep(0.15, 0.85, hex)) * 0.3;
        } else {
          // Leaf/astral soft blush
          mask = (1.0 - smoothstep(0.0, 0.85, r)) * 0.24;
        }
        float alpha = mask * fade;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const residualMesh = new T.InstancedMesh(resGeo, resMat, RESIDUAL_CAP);
  residualMesh.name = "env-residuals";
  residualMesh.frustumCulled = false;
  residualMesh.renderOrder = 2;
  residualMesh.count = 0;
  scene.add(residualMesh);

  const lights: FlashLight[] = Array.from({ length: 4 }, () => {
    const light = new T.PointLight(0xffffff, 0, 6.5);
    light.position.set(0, -100, 0);
    scene.add(light);
    return { light, life: 0, maxLife: 0.2 };
  });
  let lightCursor = 0;

  function flashLight(x: number, z: number, colorHex: string, intensity = 5.0, life = 0.22) {
    const slot = lights[lightCursor++ % lights.length];
    slot.light.color.set(colorHex);
    slot.light.position.set(x, 1.3, z + 0.3);
    slot.light.intensity = intensity;
    slot.life = life;
    slot.maxLife = life;
  }

  const particles: Particle[] = [];
  const topParticles: Particle[] = [];
  const activeBeams: ActiveBeam[] = [];
  const activeSlashes: ActiveSlash[] = [];
  const activeBolts: ActiveBolt[] = [];
  const residuals: GroundResidual[] = [];
  let residualCursor = 0;

  function addResidual(x: number, z: number, radius: number, elem: number, life = 0.45) {
    if (prefs.particles <= 0) return;
    const item: GroundResidual = {
      x,
      z,
      radius: Math.min(2.6, Math.max(0.45, radius)),
      color: colorFor(elem),
      elem: Math.floor(elem),
      age: 0,
      life,
      angle: Math.random() * TAU,
    };
    if (residuals.length < RESIDUAL_CAP) residuals.push(item);
    else residuals[residualCursor++ % RESIDUAL_CAP] = item;
  }
  const mat4 = new T.Matrix4();
  const quat = new T.Quaternion();
  const euler = new T.Euler();
  const pos = new T.Vector3();
  const scale = new T.Vector3();
  const col = new T.Color();
  const col2 = new T.Color();
  let animClock = 0;
  let trailFrame = 0;

  // Reserve the last quarter of the pool for crits, breaks and finishers.
  let qualityCap = PARTICLE_CAP;
  let budget = PARTICLE_CAP;
  let frameTime = 1 / 60;
  let priority = false;
  let hold = 0;
  let cooldown = 0;
  let lastHold = 0;

  function setQuality(q: number) {
    qualityCap = q <= 0 ? 780 : q === 1 ? 1700 : PARTICLE_CAP;
    budget = qualityCap;
  }

  function addParticle(p: Particle) {
    if (particles.length >= (priority ? budget : budget * 0.75)) return;
    if(prefs.particles < 1 && Math.random()>=prefs.particles)return;
    particles.push(p);
  }

  function addTopParticle(p: Particle) {
    if (topParticles.length >= TOP_PARTICLE_CAP || prefs.particles <= 0) return;
    if (prefs.particles < 1 && Math.random() >= prefs.particles) return;
    topParticles.push(p);
  }

  function cross(x: number, z: number, tint: string, size: number, delay = 0, top = false) {
    const emit = top ? addTopParticle : addParticle;
    for (let i = 0; i < 4; i++) {
      emit({
        x,
        y: 0.76,
        z,
        vx: 0,
        vy: 0,
        vz: 0,
        drag: 0,
        gravity: 0,
        angle: ((i % 2) * Math.PI) / 2 + 0.18,
        spin: 0,
        color: i < 2 ? tint : "#fffdea",
        size: size * (i < 2 ? 1 : 0.7),
        age: -delay,
        life: i < 2 ? 0.14 : 0.105,
        shape: 3,
        tile: 8,
      });
    }
  }

  function impact(x: number, z: number, dx: number, dz: number, elem: number, flags: number) {
    if (particles.length >= budget * (priority ? 1 : 0.75)) return;
    const tint = colorFor(elem);
    const crit = (flags & 1) !== 0;
    const heading = Math.atan2(dz, dx);
    if (crit) {
      cross(x, z, "#ffab38", 0.34, 0, true);
      burst(x, z, "#ffda69", 10, 6.8, 0.18, 0.2, 2, 1, 0, 8);
    }
    if (flags & 2) ringBurst(x, z, 0.92, tint, 12);
    // Element IDs follow vale.json. Keep silhouettes distinct even in monochrome.
    const count = crit ? 9 : 6;
    const eTile = elemTile(elem);
    for (let i = 0; i < count; i++) {
      const a = heading + (Math.random() - 0.5) * 1.9;
      const speed = 2 + Math.random() * 3;
      const p: Particle = {
        x,
        y: 0.56,
        z,
        vx: Math.cos(a) * speed,
        vz: Math.sin(a) * speed,
        vy: Math.random() * 2,
        size: 0.12 + Math.random() * 0.075,
        color: i % 3 ? tint : "#fffad9",
        angle: -a,
        spin: 0,
        gravity: 5,
        drag: 3,
        age: 0,
        life: 0.19 + Math.random() * 0.12,
        shape: 1,
        tile: eTile,
      };
      switch (elem) {
        case 0: // embers accelerate upwards
          p.gravity = -9;
          p.drag = 6;
          p.shape = i % 2;
          break;
        case 1: // droplets
          p.vy += 1.6;
          p.gravity = 25;
          p.life = 0.34;
          p.shape = 0;
          break;
        case 2: // tumbling leaves
          p.spin = i % 2 ? 10 : -10;
          p.life = 0.39;
          p.shape = 4;
          break;
        case 3: // forked electric strokes
          p.angle += i % 2 ? 0.85 : -0.85;
          p.life = 0.15;
          p.size *= 1.4;
          break;
        case 4: // heavy chips
          p.gravity = 22;
          p.spin = 5;
          p.size *= 1.35;
          p.shape = 0;
          break;
        case 5: // sweeping wind
          p.vx *= 1.6;
          p.vz *= 1.6;
          p.spin = 3;
          p.shape = 3;
          break;
        case 6: // upright slivers
          p.angle = Math.PI / 2 + (Math.random() - 0.5);
          p.vy += 2;
          p.gravity = 17;
          break;
        case 7:
          p.vy += 1;
          p.angle = Math.PI / 4;
          p.shape = 0;
          break;
      }
      addParticle(p);
    }
  }

  function dissolve(x: number, z: number, tint: string, boss: boolean, delay: number) {
    if (!boss && particles.length >= budget * 0.75) return;
    const n = boss ? 9 : 5;
    const pitch = boss ? 0.21 : 0.17;
    for (let row = 0; row < n; row++) {
      for (let colIdx = 0; colIdx < n; colIdx++) {
        const dx = colIdx - (n - 1) / 2;
        if (Math.hypot(dx, row - (n - 1) / 2) > n / 2) continue;
        addParticle({
          x: x + dx * pitch,
          y: 0.18 + row * pitch,
          z,
          vx: dx * (0.6 + Math.random()),
          vy: 1 + 3 * Math.random(),
          vz: Math.random() - 0.5,
          color: (row + colIdx) % 4 ? tint : "#fff8da",
          size: pitch * 0.92,
          shape: 0,
          tile: 15,
          brightness: 0.72,
          angle: 0,
          spin: dx,
          drag: 2,
          gravity: 6,
          age: -delay - row * 0.012,
          life: 0.24 + Math.random() * 0.18,
        });
      }
    }
    if (boss) {
      ringBurst(x, z, 3.4, "#ffdc72", 42);
      cross(x, z, tint, 0.56, 0.12, true);
      burst(x, z, "#ffdd89", 30, 7, 0.22, 0.45, 4, 1, 0.13, 9);
    }
  }

  function burst(
    x: number,
    z: number,
    colorHex: string,
    count: number,
    speed: number,
    size: number,
    life: number,
    up = 2.0,
    shape = 0,
    delay = 0,
    tile?: number,
  ) {
    const resolvedTile = tile ?? (shape === 2 ? 10 : shape === 1 ? 11 : shape === 4 ? 3 : 0);
    for (let i = 0; i < count; i++) {
      const a = (i * TAU) / count + Math.random() * 0.4;
      const spd = speed * (0.45 + Math.random() * 0.75);
      addParticle({
        x,
        y: 0.55 + Math.random() * 0.25,
        z,
        vx: Math.cos(a) * spd,
        vy: up * (0.4 + Math.random() * 0.8),
        vz: Math.sin(a) * spd,
        size: size * (0.7 + Math.random() * 0.6),
        color: i % 4 === 0 ? "#fff8d2" : colorHex,
        age: -delay,
        life: life * (0.7 + Math.random() * 0.5),
        angle: shape === 1 ? -a : a,
        spin: shape === 1 ? 0 : (Math.random() - 0.5) * 8,
        gravity: shape === 1 ? 2.2 : 4.5,
        drag: shape === 1 ? 2.6 : 1.0,
        shape,
        tile: resolvedTile,
      });
    }
  }

  function ringBurst(x: number, z: number, radius: number, colorHex: string, count = 24, shape = 2, tile = 10) {
    for (let i = 0; i < count; i++) {
      const a = (i * TAU) / count;
      addParticle({
        x: x + Math.cos(a) * radius * 0.22,
        y: 0.35,
        z: z + Math.sin(a) * radius * 0.22,
        vx: Math.cos(a) * radius * 3.6,
        vy: 0.35,
        vz: Math.sin(a) * radius * 3.6,
        size: 0.24,
        color: i % 4 === 0 ? "#fff9d4" : colorHex,
        age: 0,
        life: 0.3,
        angle: -a,
        spin: 0,
        gravity: 0,
        drag: 1.6,
        shape,
        tile,
      });
    }
  }

  function lightning(x1: number, z1: number, x2: number, z2: number, colorHex: string, elem = 3, enemy = false) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const sky = Math.abs(dz) > 2.0 && Math.abs(dx) < 0.25;
    const pts: Array<[number, number, number]> = [];
    for (let i = 0; i <= BOLT_SEGS; i++) {
      const f = i / BOLT_SEGS;
      const jitter = i === 0 || i === BOLT_SEGS ? 0 : (Math.random() - 0.5) * 0.58;
      const px = sky ? x2 + jitter : x1 + dx * f + jitter * 0.7;
      const py = sky ? (1 - f) * 3.6 + 0.35 : 0.65 + Math.sin(f * Math.PI) * 0.35;
      const pz = sky ? z2 + jitter * 0.2 : z1 + dz * f + jitter * 0.5;
      pts.push([px, py, pz]);
    }
    if (activeBolts.length >= BOLT_CAP) activeBolts.shift();
    activeBolts.push({ pts, color: colorHex, age: 0, life: 0.2, enemy });
    burst(x2, z2, colorHex, 9, 3.4, 0.16, 0.22, 1.5, 1, 0, elem === 6 ? 7 : 4);
    addResidual(x2, z2, 0.9, elem, 0.36);
    flashLight(x2, z2, colorHex, 4.8, 0.18);
  }

  function crescentSlash(
    x: number,
    z: number,
    dx: number,
    dz: number,
    radius: number,
    colorHex: string,
    elem: number,
    enemy = false,
  ) {
    const angle = Math.atan2(dz, dx);
    if (activeSlashes.length >= SLASH_CAP) activeSlashes.shift();
    activeSlashes.push({
      x,
      z,
      angle,
      radius,
      color: colorHex,
      age: 0,
      life: 0.28,
      dual: elem === 7, // Gold/Light evolved slash renders twin opposing arcs
      enemy,
    });
    burst(x + dx * radius * 0.5, z + dz * radius * 0.5, colorHex, 8, 3.6, 0.18, 0.22, 0.8, 1, 0, elemTile(elem));
    flashLight(x + dx * radius * 0.45, z + dz * radius * 0.45, colorHex, 4.4, 0.2);
  }

  function emitAmbient(x: number, z: number, kind: number, tint = "#fff8d2") {
    // 0: dust, 1: dash streak, 2: burn ember, 3: poison bubble, 4: shock arc, 5: wet drop, 6: frost crystal, 7: astral sparkle
    if (kind === 0) {
      addParticle({
        x: x + (Math.random() - 0.5) * 0.28, y: 0.12, z: z + (Math.random() - 0.5) * 0.18,
        vx: (Math.random() - 0.5) * 0.55, vy: 0.45 + Math.random() * 0.4, vz: (Math.random() - 0.5) * 0.4,
        size: 0.2 + Math.random() * 0.08, color: "#efe5c6", age: 0, life: 0.32,
        angle: Math.random() * TAU, spin: 2, gravity: 0.4, drag: 1.8, shape: 2, tile: 13,
      });
    } else if (kind === 1) {
      addParticle({
        x: x + (Math.random() - 0.5) * 0.35, y: 0.35 + Math.random() * 0.35, z: z + (Math.random() - 0.5) * 0.25,
        vx: (Math.random() - 0.5) * 1.4, vy: 0.5, vz: (Math.random() - 0.5) * 1.4,
        size: 0.26, color: tint, age: 0, life: 0.24,
        angle: Math.random() * TAU, spin: 0, gravity: 0, drag: 3.0, shape: 1, tile: 6,
      });
    } else if (kind === 2) {
      addParticle({
        x: x + (Math.random() - 0.5) * 0.42, y: 0.42 + Math.random() * 0.3, z: z + (Math.random() - 0.5) * 0.22,
        vx: (Math.random() - 0.5) * 0.5, vy: 1.6 + Math.random() * 0.9, vz: (Math.random() - 0.5) * 0.3,
        size: 0.19, color: Math.random() < 0.4 ? "#ffe47a" : "#ff6b3d", age: 0, life: 0.34,
        angle: Math.random() * TAU, spin: 4, gravity: -0.5, drag: 0.8, shape: 0, tile: 1,
      });
    } else if (kind === 3) {
      addParticle({
        x: x + (Math.random() - 0.5) * 0.42, y: 0.28 + Math.random() * 0.28, z: z + (Math.random() - 0.5) * 0.22,
        vx: (Math.random() - 0.5) * 0.4, vy: 0.95 + Math.random() * 0.5, vz: (Math.random() - 0.5) * 0.2,
        size: 0.2, color: Math.random() < 0.45 ? "#b9ff63" : "#7e57ff", age: 0, life: 0.4,
        angle: 0, spin: 2, gravity: -0.2, drag: 1.2, shape: 2, tile: 12,
      });
    } else if (kind === 4) {
      addParticle({
        x: x + (Math.random() - 0.5) * 0.5, y: 0.5 + Math.random() * 0.4, z: z + (Math.random() - 0.5) * 0.22,
        vx: (Math.random() - 0.5) * 1.9, vy: (Math.random() - 0.5) * 1.6, vz: (Math.random() - 0.5) * 0.6,
        size: 0.22, color: Math.random() < 0.5 ? "#fff799" : "#ffe047", age: 0, life: 0.16,
        angle: Math.random() * TAU, spin: 0, gravity: 0, drag: 1.5, shape: 1, tile: 4,
      });
    } else if (kind === 5) {
      addParticle({
        x: x + (Math.random() - 0.5) * 0.4, y: 0.42 + Math.random() * 0.26, z: z + (Math.random() - 0.5) * 0.2,
        vx: (Math.random() - 0.5) * 0.8, vy: 0.8 + Math.random() * 0.5, vz: (Math.random() - 0.5) * 0.4,
        size: 0.18, color: "#69cfff", age: 0, life: 0.3,
        angle: 0, spin: 0, gravity: 3.5, drag: 0.5, shape: 0, tile: 2,
      });
    } else if (kind === 6) {
      addParticle({
        x: x + (Math.random() - 0.5) * 0.48, y: 0.38 + Math.random() * 0.45, z: z + (Math.random() - 0.5) * 0.25,
        vx: (Math.random() - 0.5) * 0.25, vy: 0.45 + Math.random() * 0.35, vz: (Math.random() - 0.5) * 0.2,
        size: 0.19, color: "#bdf6ff", age: 0, life: 0.38,
        angle: Math.random() * TAU, spin: 3, gravity: 0, drag: 1.0, shape: 0, tile: 7,
      });
    } else {
      addParticle({
        x: x + (Math.random() - 0.5) * 0.5, y: 0.45 + Math.random() * 0.45, z: z + (Math.random() - 0.5) * 0.25,
        vx: (Math.random() - 0.5) * 0.3, vy: 0.7 + Math.random() * 0.4, vz: (Math.random() - 0.5) * 0.2,
        size: 0.18, color: "#fff1a1", age: 0, life: 0.36,
        angle: 0, spin: 2, gravity: 0, drag: 1.0, shape: 0, tile: 8,
      });
    }
  }

  function sync(
    bullets: Float32Array | number[],
    hazards: Float32Array | number[],
    fx: Float32Array | number[],
    dt: number,
    onPopup?: (popup: DamagePopup) => void,
    onShake?: (amount: number) => void,
    atlasActive = false,
    externalHitstop = false,
  ) {
    const step = Math.min(Math.max(dt, 0), 0.1);
    animClock += step;
    trailFrame++;
    frameTime += (step - frameTime) * 0.06;
    budget = Math.round(qualityCap * (prefs.adaptive ? Math.min(1, 0.024 / Math.max(0.016, frameTime)):1));
    const emitTrail = prefs.trails>0 && hold <= 0 && trailFrame % (prefs.adaptive && frameTime > 0.028 ? 4 : 2) === 0 && particles.length < budget * 0.5;
    cooldown = Math.max(0, cooldown - step);
    let requestedHold = 0;
    let kills = 0;

    // 1. Update bullets + shadows split into orb / blade / lance / star / shield / enemy layers
    let obi = 0, bbi = 0, lbi = 0, stbi = 0, shbi = 0, ebi = 0, si = 0;
    for (let i = 0; i + 8 < bullets.length && si < BULLET_CAP; i += 9) {
      const owner = bullets[i];
      const style = Math.floor(bullets[i + 1]);
      const elem = bullets[i + 2];
      const bx = bullets[i + 3];
      const bz = bullets[i + 4];
      const vx = bullets[i + 5];
      const vz = bullets[i + 6];
      const rad = Math.max(0.14, bullets[i + 7]);
      const age = bullets[i + 8];
      const by = 0.56 + (style === 2 || style === 6 || style === 9 ? Math.sin(age * 9) * 0.09 : 0);

      // Ground shadow
      mat4.makeRotationX(-Math.PI / 2);
      mat4.scale(scale.set(rad * 1.4, rad * 1.4, 1));
      mat4.setPosition(bx, 0.03, bz);
      bulletShadowMesh.setMatrixAt(si++, mat4);

      if (owner > 0.5) {
        // Hostile danmaku: high-contrast outlined crimson orb + bright pulsing cream core
        const pulse = 0.94 + 0.14 * Math.sin(animClock * 16 + age * 8);
        euler.set(-0.28, 0, age * 4);
        quat.setFromEuler(euler);
        mat4.compose(pos.set(bx, by, bz), quat, scale.set(rad * 2.15 * pulse, rad * 2.15 * pulse, 1));
        bulletEnemyMesh.setMatrixAt(ebi, mat4);
        bulletEnemyMesh.setColorAt(ebi, col.set("#ff2e63").multiplyScalar(1.55));
        ebi++;

        euler.set(-0.28, 0, age * 6);
        quat.setFromEuler(euler);
        mat4.compose(pos.set(bx, by + 0.025, bz + 0.03), quat, scale.set(rad * 1.05, rad * 1.05, 1));
        bulletEnemyMesh.setMatrixAt(ebi, mat4);
        bulletEnemyMesh.setColorAt(ebi, col.set("#fffbe8").multiplyScalar(1.8));
        ebi++;

        if (emitTrail && particles.length < PARTICLE_CAP - 120 && Math.random() < 0.2 * prefs.trails) {
          addParticle({
            x: bx, y: by - 0.04, z: bz, vx: -vx * 0.08, vy: 0.12, vz: -vz * 0.08,
            size: rad * 0.72, color: "#ff5c8a", age: 0, life: 0.15,
            angle: 0, spin: 0, gravity: 0, drag: 2.0, shape: 0, tile: 0,
          });
        }
      } else {
        const tint = colorFor(elem);
        const dirAngle = Math.atan2(-vz, vx);
        const isShield = style === 9;
        const isStar = style === 6 || style === 8;
        const isBlade = style === 4 || style === 7;
        const isLance = style === 1 || style === 3 || style === 5;
        const target = isShield
          ? bulletShieldMesh
          : isStar
            ? bulletStarMesh
            : isBlade
              ? bulletBladeMesh
              : isLance
                ? bulletLanceMesh
                : bulletOrbMesh;
        const idx = isShield ? shbi : isStar ? stbi : isBlade ? bbi : isLance ? lbi : obi;

        const sx = style === 5 ? rad * 2.6 : isShield ? rad * 2.4 : style === 4 ? rad * 2.35 : isStar ? rad * 2.15 : rad * 1.9;
        const sy = style === 5 ? rad * 1.3 : isShield ? rad * 2.4 : style === 4 ? rad * 2.25 : isStar ? rad * 2.15 : rad * 1.9;
        const rotZ = style === 2 || isBlade || isShield ? age * (isShield ? 4 : 11) : isStar ? age * 6 : dirAngle;
        euler.set(-0.28, 0, rotZ);
        quat.setFromEuler(euler);
        mat4.compose(pos.set(bx, by, bz), quat, scale.set(sx, sy, 1));
        target.setMatrixAt(idx, mat4);
        target.setColorAt(idx, col.set(tint).multiplyScalar(1.45));

        euler.set(-0.28, 0, rotZ);
        quat.setFromEuler(euler);
        mat4.compose(pos.set(bx, by + 0.015, bz + 0.02), quat, scale.set(sx * 0.54, sy * 0.54, 1));
        target.setMatrixAt(idx + 1, mat4);
        target.setColorAt(idx + 1, col.set("#fffce0").multiplyScalar(1.8));

        if (isShield) shbi += 2;
        else if (isStar) stbi += 2;
        else if (isBlade) bbi += 2;
        else if (isLance) lbi += 2;
        else obi += 2;

        if (emitTrail && age > 0 && particles.length < budget * 0.5 && Math.random() < prefs.trails) {
          addParticle({
            x: bx - vx * 0.018, y: by - 0.02, z: bz - vz * 0.018,
            vx: -vx * 0.12, vy: 0.18 + Math.random() * 0.25, vz: -vz * 0.12,
            size: style === 6 ? 0.19 : 0.15, color: style === 6 ? "#ffdf78" : tint,
            age: 0, life: style === 6 ? 0.22 : 0.15, angle: dirAngle, spin: 0,
            gravity: 0, drag: 2.2, shape: style === 4 ? 4 : 1, tile: elemTile(elem), brightness: 0.8,
          });
        }
      }
    }
    for (const [mesh, count] of [
      [bulletOrbMesh, obi],
      [bulletBladeMesh, bbi],
      [bulletLanceMesh, lbi],
      [bulletStarMesh, stbi],
      [bulletShieldMesh, shbi],
      [bulletEnemyMesh, ebi],
    ] as const) {
      mesh.count = count;
      mesh.visible = !atlasActive && count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }

    bulletShadowMesh.count = si;
    bulletShadowMesh.visible = si > 0;
    bulletShadowMesh.instanceMatrix.needsUpdate = true;

    // 2. Update shader ground hazards & telegraphs (kinds 0..16)
    let hi = 0;
    for (let i = 0; i + 6 < hazards.length && hi < HAZARD_CAP; i += 7) {
      const kind = Math.floor(hazards[i]);
      if (atlasActive && kind !== 9 && kind !== 17 && kind !== 18 && kind !== 19 && kind !== 20) continue;
      const elem = hazards[i + 1];
      const hx = hazards[i + 2];
      const hz = hazards[i + 3];
      const x2 = hazards[i + 4];
      const y2 = hazards[i + 5];
      const val = hazards[i + 6];
      const slot = hazardSlots[hi++];
      slot.disc.visible = slot.line.visible = slot.beam.visible = false;
      slot.discMat.uniforms.uTime.value = animClock;
      slot.lineMat.uniforms.uTime.value = animClock;

      if (kind === 3 || kind === 6) {
        // Enemy dash corridor (3) or Laser sight line (6)
        const dx = x2 - hx;
        const dz = y2 - hz;
        const len = Math.max(0.5, Math.hypot(dx, dz));
        const ang = Math.atan2(dz, dx);
        const isLaser = kind === 6;
        const width = isLaser ? 0.36 + 0.24 * (1 - val) : 0.68;
        slot.line.visible = true;
        slot.line.position.set(hx + dx * 0.5, 0.052, hz + dz * 0.5);
        slot.line.rotation.set(-Math.PI / 2, 0, -ang);
        slot.line.scale.set(len, width, 1);
        slot.lineMat.uniforms.uColor.value.set(isLaser ? colorFor(elem) : "#ff425a").multiplyScalar(1.4);
        slot.lineMat.uniforms.uOpacity.value = 0.55 + 0.4 * val;
      } else if (kind === 2 || kind === 8) {
        // Enemy melee slam (2) or Mortar/Frost-Mine lock ring (8) — always high contrast!
        const radius = Math.max(0.2, x2);
        const progress = Math.min(1, Math.max(0, y2));
        const warnColor = kind === 8 && elem === 6 ? "#64e8ff" : "#ff425a";
        slot.disc.visible = true;
        slot.disc.renderOrder = 4;
        slot.disc.position.set(hx, 0.052, hz);
        slot.disc.scale.setScalar(radius);
        slot.discMat.uniforms.uMode.value = 2;
        slot.discMat.uniforms.uProgress.value = progress;
        slot.discMat.uniforms.uColor.value.set(warnColor).multiplyScalar(1.45);
        slot.discMat.uniforms.uColor2.value.set("#fff0a8");
        slot.discMat.uniforms.uOpacity.value = 0.92;
      } else if (kind === 0 || kind === 5) {
        // Spore toxic pool (0) / Venom Vortex (5)
        const radius = Math.max(0.2, x2);
        slot.disc.visible = true;
        slot.disc.renderOrder = 2;
        slot.disc.position.set(hx, 0.04, hz);
        slot.disc.scale.setScalar(radius);
        slot.discMat.uniforms.uMode.value = 0;
        slot.discMat.uniforms.uProgress.value = y2;
        slot.discMat.uniforms.uColor.value.set(kind === 5 ? "#b9ff54" : "#67b849");
        slot.discMat.uniforms.uColor2.value.set(kind === 5 ? "#e6ff99" : "#9eff6b");
        slot.discMat.uniforms.uOpacity.value = 0.58;
        if (kind === 5 && emitTrail && particles.length < PARTICLE_CAP - 100 && Math.random() < 0.35) {
          const a = animClock * 4.5 + Math.random() * TAU;
          addParticle({
            x: hx + Math.cos(a) * radius, y: 0.25, z: hz + Math.sin(a) * radius,
            vx: -Math.cos(a) * radius * 1.4, vy: 0.55, vz: -Math.sin(a) * radius * 1.4,
            size: 0.18, color: "#b9ff63", age: 0, life: 0.36, angle: a, spin: 3, gravity: 0, drag: 0.5, shape: 2, tile: 12,
          });
        }
      } else if (kind === 1 || kind === 9 || kind === 16) {
        // Starfall warning (1), Elemental Shrine (9), Astral Ward rune circle (16)
        const radius = Math.max(0.2, x2);
        const progress = Math.min(1, Math.max(0, y2));
        const sc = colorFor(elem);
        slot.disc.visible = true;
        slot.disc.renderOrder = kind === 16 ? 2 : 3;
        slot.disc.position.set(hx, 0.048, hz);
        slot.disc.scale.setScalar(radius);
        slot.discMat.uniforms.uMode.value = 1;
        slot.discMat.uniforms.uProgress.value = kind === 16 ? 0.5 + 0.5 * Math.sin(animClock * 4) : progress;
        slot.discMat.uniforms.uColor.value.set(sc).multiplyScalar(1.3);
        slot.discMat.uniforms.uColor2.value.set("#fff4b5");
        slot.discMat.uniforms.uOpacity.value = kind === 16 ? 0.56 : 0.85;
        if (kind === 1 || kind === 9) {
          slot.beam.visible = true;
          slot.beam.position.set(hx, 1.8, hz);
          slot.beam.scale.set(0.4 + progress * 0.65, 1.0, 1);
          slot.beamMat.color.set(sc).lerp(col2.set("#fff6c4"), 0.45);
          slot.beamMat.opacity = kind === 9 ? 0.34 : 0.25 + 0.35 * progress;
        }
        if (kind === 9 && emitTrail && Math.random() < 0.3) {
          emitAmbient(hx + (Math.random() - 0.5) * radius * 0.8, hz + (Math.random() - 0.5) * radius * 0.8, 7);
        }
      } else if (kind === 4 || kind === 12) {
        // Tide Nova expanding ring (4) / Tidal Geyser delayed erupting column (12)
        const radius = Math.max(0.2, kind === 4 ? val : x2);
        const progress = Math.min(1, Math.max(0, y2));
        const curR = kind === 4 ? 0.4 + (radius - 0.4) * progress : radius;
        slot.disc.visible = true;
        slot.disc.renderOrder = 3;
        slot.disc.position.set(hx, 0.05, hz);
        slot.disc.scale.setScalar(curR);
        slot.discMat.uniforms.uMode.value = 3;
        slot.discMat.uniforms.uProgress.value = progress;
        slot.discMat.uniforms.uColor.value.set(colorFor(elem)).multiplyScalar(1.35);
        slot.discMat.uniforms.uColor2.value.set("#e6fdff");
        slot.discMat.uniforms.uOpacity.value = kind === 4 ? Math.max(0, 1 - progress * 0.82) : 0.78;
        if (kind === 12 && progress > 0.65) {
          slot.beam.visible = true;
          slot.beam.position.set(hx, 1.5 * progress, hz);
          slot.beam.scale.set(0.85, 0.9, 1);
          slot.beamMat.color.set("#7eeeff");
          slot.beamMat.opacity = 0.48;
        }
      } else if (kind === 7 || kind === 11 || kind === 14) {
        // Volt Turret (7), Ice Wall (11), Glacial Prism (14)
        const radius = kind === 7 ? 0.9 : Math.max(0.4, kind === 14 ? 1.15 : x2);
        slot.disc.visible = true;
        slot.disc.renderOrder = 3;
        slot.disc.position.set(hx, 0.052, hz);
        slot.disc.scale.setScalar(radius);
        slot.discMat.uniforms.uMode.value = 4;
        slot.discMat.uniforms.uProgress.value = y2;
        slot.discMat.uniforms.uColor.value.set(kind === 7 ? "#ffe44d" : "#7ceeff").multiplyScalar(1.35);
        slot.discMat.uniforms.uColor2.value.set("#ffffff");
        slot.discMat.uniforms.uOpacity.value = kind === 11 ? 0.75 : 0.68;
        slot.beam.visible = kind !== 11;
        if (slot.beam.visible) {
          slot.beam.position.set(hx, 0.72, hz);
          slot.beam.scale.set(0.55, 0.36, 1);
          slot.beamMat.color.set(kind === 7 ? "#ffe44d" : "#99f4ff");
          slot.beamMat.opacity = 0.58;
        }
        if (emitTrail && Math.random() < 0.25) emitAmbient(hx, hz, kind === 7 ? 4 : 6);
      } else if (kind === 17 || kind === 18) {
        // Biome Hazard telegraph: 17=Lava Vent, 18=Storm Strike (affects both player & enemies)
        const radius = Math.max(0.6, x2);
        const isLava = kind === 17;
        slot.disc.visible = true;
        slot.disc.renderOrder = 3;
        slot.disc.position.set(hx, 0.055, hz);
        slot.disc.scale.setScalar(radius);
        slot.discMat.uniforms.uMode.value = 1;
        slot.discMat.uniforms.uProgress.value = y2;
        slot.discMat.uniforms.uColor.value.set(isLava ? "#ff5722" : "#b388ff").multiplyScalar(1.3);
        slot.discMat.uniforms.uColor2.value.set(isLava ? "#ffd54f" : "#e1f5fe");
        slot.discMat.uniforms.uOpacity.value = 0.45 + 0.45 * y2;
        if (emitTrail && Math.random() < 0.25) emitAmbient(hx, hz, isLava ? 2 : 4);
      } else if (kind === 19) {
        // Biome Contraption: 0=WindChime, 1=EmberCluster, 2=ResonantIcicle, 3=StormPylon
        const ready = y2 >= 0.999;
        const cCol = elem === 1 ? "#ff7a33" : elem === 2 ? "#6eeeff" : elem === 3 ? "#b388ff" : "#78f0a4";
        slot.disc.visible = true;
        slot.disc.renderOrder = 3;
        slot.disc.position.set(hx, 0.06, hz);
        slot.disc.scale.setScalar(ready ? 1.55 + Math.sin(animClock * 4.5) * 0.14 : 1.05);
        slot.discMat.uniforms.uMode.value = 5;
        slot.discMat.uniforms.uProgress.value = y2;
        slot.discMat.uniforms.uColor.value.set(cCol).multiplyScalar(ready ? 1.65 : 0.65);
        slot.discMat.uniforms.uColor2.value.set("#ffffff");
        slot.discMat.uniforms.uOpacity.value = ready ? 0.85 : 0.34;
        if (ready) {
          slot.beam.visible = true;
          slot.beam.position.set(hx, 1.3, hz);
          slot.beam.scale.set(0.28, 2.6, 0.28);
          slot.beamMat.color.set(cCol);
          slot.beamMat.opacity = 0.28 + 0.14 * Math.sin(animClock * 5.0);
        }
      } else if (kind === 20) {
        // Bond Companion Echo
        slot.disc.visible = true;
        slot.disc.renderOrder = 4;
        slot.disc.position.set(hx, 0.18, hz);
        slot.disc.scale.setScalar(0.55);
        slot.discMat.uniforms.uMode.value = 5;
        slot.discMat.uniforms.uProgress.value = 1;
        slot.discMat.uniforms.uColor.value.set(y2 > 0.5 ? "#ffe566" : "#80e8ff").multiplyScalar(1.4);
        slot.discMat.uniforms.uColor2.value.set("#ffffff");
        slot.discMat.uniforms.uOpacity.value = 0.72;
      } else {
        // Familiar (10), Bramble Bloom (13), Magma Mine (15)
        const isMine = kind === 15;
        const radius = isMine ? Math.max(0.5, x2 * 0.58) : kind === 13 ? 1.05 : 0.55;
        slot.disc.visible = true;
        slot.disc.renderOrder = 3;
        slot.disc.position.set(hx, 0.052, hz);
        slot.disc.scale.setScalar(radius);
        slot.discMat.uniforms.uMode.value = 5;
        slot.discMat.uniforms.uProgress.value = y2;
        slot.discMat.uniforms.uColor.value.set(isMine ? "#ff6830" : "#8be65c").multiplyScalar(1.3);
        slot.discMat.uniforms.uColor2.value.set(isMine ? "#ffe985" : "#d8ffb8");
        slot.discMat.uniforms.uOpacity.value = isMine ? 0.78 : 0.62;
        if (isMine && emitTrail && Math.random() < 0.2) emitAmbient(hx, hz, 2);
      }
    }
    for (; hi < HAZARD_CAP; hi++) {
      const s = hazardSlots[hi];
      s.disc.visible = s.line.visible = s.beam.visible = false;
    }

    // 3. Consume transient FX events
    for (let i = 0; i + 7 < fx.length; i += 8) {
      const kind = Math.floor(fx[i]);
      const elem = fx[i + 1];
      const x = fx[i + 2];
      const z = fx[i + 3];
      const x2 = fx[i + 4];
      const z2 = fx[i + 5];
      const radius = fx[i + 6];
      const value = fx[i + 7];
      const tint = colorFor(elem);
      if (kind === 15) {
        // Lumen Orb Capture burst
        const col = value > 0.5 ? "#ffe566" : "#7cf7ff";
        ringBurst(x, z, Math.max(1.8, radius), col, value > 0.5 ? 28 : 20, 2, 10);
        burst(x, z, col, value > 0.5 ? 24 : 16, 5.2, 0.28, 0.65, 1.2, 2, 0, elemTile(elem));
        flashLight(x, z, col, 6.0, 0.35);
      } else if (kind === 16) {
        // Biome Contraption detonation
        ringBurst(x, z, Math.max(2.6, radius), tint, 28, 2, 10);
        burst(x, z, tint, 26, 6.8, 0.3, 0.55, 1.1, 1, 0, elemTile(elem));
        flashLight(x, z, tint, 7.2, 0.4);
        onShake?.(0.35);
      } else if (kind === 17 || kind === 18) {
        // 17=Bench Flash Assist, 18=Solo Lumen Pulse
        ringBurst(x, z, Math.max(2.2, radius), tint, kind === 17 ? 20 : 16, 2, 10);
        burst(x, z, tint, kind === 17 ? 18 : 14, 5.6, 0.24, 0.42, 0.9, 1, 0, elemTile(elem));
        flashLight(x, z, tint, 5.2, 0.25);
        onShake?.(kind === 17 ? 0.22 : 0.14);
      } else if (kind === 0) {
        priority = (value & 1) !== 0;
        if (priority) {
          requestedHold = Math.max(requestedHold, 0.03);
          onShake?.(0.24);
        }
        impact(x, z, x2, z2, elem, value);
        priority = false;
      } else if (kind === 14) {
        priority = value === 1;
        if (priority) {
          if (!externalHitstop) requestedHold = 0.062;
          onShake?.(0.88);
        }
        dissolve(x, z, tint, priority, priority ? 0 : (kills++ % 5) * 0.018);
        priority = false;
      } else if (kind === 1) {
        lightning(x, z, x2, z2, tint, elem, value > 0.5);
      } else if (kind === 2) {
        ringBurst(x, z, radius, "#ff5c47", 22, 2);
        burst(x, z, "#ff8745", 12, 3.8, 0.2, 0.3, 2.2, 1);
        addResidual(x, z, Math.max(0.8, radius * 0.72), 0, 0.52);
        flashLight(x, z, "#ff683b", 4.8, 0.22);
        onShake?.(0.2);
      } else if (kind === 3) {
        ringBurst(x, z, radius, tint, 20, 2);
        burst(x, z, tint, 16, 4.2, 0.22, 0.36, 2.6, 0, 0, elemTile(elem));
        addResidual(x, z, Math.max(0.8, radius * 0.65), elem, 0.48);
        flashLight(x, z, tint, 5.8, 0.26);
        onShake?.(Math.min(0.3, 0.18 + Math.max(0, radius) * 0.03));
      } else if (kind === 4) {
        ringBurst(x, z, radius, tint, 26, 2);
      } else if (kind === 5) {
        ringBurst(x, z, 1.8, "#ffdf6b", 28, 2);
        burst(x, z, tint, 26, 4.8, 0.24, 0.58, 4.4, 1, 0, 8);
        flashLight(x, z, "#ffe587", 6.2, 0.38);
      } else if (kind === 6) {
        ringBurst(x, z, radius, tint, 28, 2);
        burst(x, z, tint, 14, 4.0, 0.22, 0.34, 2.5, 1, 0, 14);
      } else if (kind === 7) {
        ringBurst(x, z, 2.6, "#ffea78", 34, 2);
        burst(x, z, "#fff1a1", 22, 4.4, 0.24, 0.52, 4.2, 1, 0, 8);
        flashLight(x, z, "#ffe985", 6.5, 0.4);
      } else if (kind === 8) {
        burst(x, z, tint, 5, 1.8, 0.14, 0.25, 2.2, 0, 0, elemTile(elem));
      } else if (kind === 9 && onPopup) {
        const flags = Math.floor(radius);
        onPopup({
          x,
          y: z,
          value,
          crit: (flags & 1) !== 0,
          superEff: (flags & 2) !== 0,
          playerHit: (flags & 4) !== 0,
        });
      } else if (kind === 10) {
        const rId = Math.round(value);
        if (rId >= 1 && rId <= 5) {
          burst(x, z, tint, 9, 4.8, 0.2, 0.24, 2, 1, 0, elemTile(elem));
          burst(x, z, colorFor(x2), 12, 3.8, 0.19, 0.32, 3, 0, 0.075, elemTile(x2));
          addResidual(x, z, 1.1, elem, 0.42);
          flashLight(x, z, tint, 4.8, 0.22);
          if (onShake) onShake(0.28);
        } else if (rId === 7 || rId === 8) {
          if (rId === 7) ringBurst(x, z, 1.6, tint, 18);
          else if (prefs.ultimate) {
            priority = true;
            requestedHold = Math.max(requestedHold, 0.07);
            for (let j = 0; j < 28; j++) {
              const angle = (TAU * j) / 28;
              const dx = Math.cos(angle) * 2.6;
              const dz = Math.sin(angle) * 2.6;
              addParticle({
                x: x + dx, y: 0.68, z: z + dz,
                vx: -dx / 0.14, vy: 0, vz: -dz / 0.14,
                age: 0, life: 0.14, angle: -angle, spin: 0,
                gravity: 0, drag: 0, shape: 1, size: 0.22,
                color: j % 2 ? tint : "#fff6d2", tile: 11,
              });
            }
            cross(x, z, tint, 0.75, 0.13);
            burst(x, z, tint, 36, 8, 0.22, 0.42, 3, 1, 0.14, 8);
            burst(x, z, "#fff3b8", 18, 4, 0.15, 0.65, 3, 0, 0.21, 14);
            onShake?.(0.58);
            priority = false;
          } else {
            // Respect Ultimate Cinematics = Off: skip extra hitstop, camera shake & speed lines.
            burst(x, z, tint, 12, 5.2, 0.18, 0.28, 2.2, 1, 0, 8);
          }
        } else if (rId === 9) {
          priority = true;
          if (!externalHitstop) requestedHold = Math.max(requestedHold, 0.055);
          ringBurst(x, z, 2.1, "#fffad2", 25);
          burst(x, z, "#ffb636", 20, 5.5, 0.26, 0.42, 4.5, 0, 0.05, 9);
          ringBurst(x, z, 4.2, "#ffe575", 42, 2);
          burst(x, z, "#fff6c4", 28, 5.2, 0.24, 0.5, 3.4, 1, 0, 9);
          // Lightweight top-layer framing shards + cross so break reads unmistakably over entities.
          cross(x, z, "#ffe26b", 0.42, 0, true);
          for (let j = 0; j < 10; j++) {
            const ang = (TAU * j) / 10 + 0.15;
            const spd = 2.8 + (j % 2) * 1.1;
            addTopParticle({
              x: x + Math.cos(ang) * 0.28,
              y: 0.68,
              z: z + Math.sin(ang) * 0.28,
              vx: Math.cos(ang) * spd,
              vy: 2.2 + (j % 3) * 0.5,
              vz: Math.sin(ang) * spd,
              size: 0.16,
              color: j % 2 === 0 ? "#ffe575" : "#fff9d6",
              age: 0,
              life: 0.28 + (j % 2) * 0.06,
              angle: ang,
              spin: (j % 2 === 0 ? 1 : -1) * 5,
              gravity: 5.5,
              drag: 2.0,
              shape: 0,
              tile: 9,
            });
          }
          flashLight(x, z, "#ffe275", 7.2, 0.4);
          onShake?.(0.62);
          priority = false;
        } else if (rId === 10) {
          ringBurst(x, z, 3.8, tint, 36, 2);
          burst(x, z, tint, 24, 4.8, 0.24, 0.44, 3.1, 1, 0, 14);
          flashLight(x, z, tint, 6.2, 0.34);
          if (onShake) onShake(0.5);
        }
        if (onPopup) {
          onPopup({
            x, y: z, value: 0, crit: false, superEff: false, playerHit: false, reaction: rId,
          });
        }
      } else if (kind === 11) {
        const w = Math.max(0.32, radius);
        if (activeBeams.length >= BEAM_CAP) activeBeams.shift();
        activeBeams.push({ x1: x, z1: z, x2, z2, width: w, color: tint, age: 0, life: 0.3, enemy: value > 0.5 });
        burst(x, z, tint, 6, 2.8, 0.18, 0.2, 1.2, 0, 0, 8);
        burst(x2, z2, tint, 6, 3.2, 0.18, 0.22, 1.4, 1, 0, elemTile(elem));
        flashLight((x + x2) * 0.5, (z + z2) * 0.5, tint, 5.5, 0.24);
        if (onShake) onShake(0.35);
      } else if (kind === 12) {
        crescentSlash(x, z, x2, z2, Math.max(1.2, radius), tint, elem, value > 0.5);
      } else if (kind === 13) {
        const r = Math.max(2.2, radius);
        ringBurst(x, z, r, tint, 36, 2);
        ringBurst(x, z, r * 0.65, "#fff8d2", 24, 1);
        for (let k = 0; k < 14; k++) {
          addParticle({
            x: x + (Math.random() - 0.5) * 0.8, y: 0.25 + Math.random() * 0.6, z: z + (Math.random() - 0.5) * 0.5,
            vx: (Math.random() - 0.5) * 1.1, vy: 4.5 + Math.random() * 2.5, vz: (Math.random() - 0.5) * 0.8,
            size: 0.28, color: k % 2 === 0 ? "#ffffff" : tint, age: 0, life: 0.48,
            angle: 0, spin: 0, gravity: 0, drag: 1.5, shape: 1, tile: 8,
          });
        }
        flashLight(x, z, tint, 8.0, 0.45);
        if (onShake) onShake(value >= 0.5 ? 0.64 : 0.82);
      }
    }

    // 4a. Advance scrolling laser beams
    let bActive = 0;
    let bSlotIdx = 0;
    for (let i = 0; i < activeBeams.length; i++) {
      const bm = activeBeams[i];
      bm.age += step;
      if (bm.age >= bm.life) continue;
      activeBeams[bActive++] = bm;
      const opacity = bm.enemy ? prefs.enemy : prefs.ally;
      if (opacity <= 0.005 || bSlotIdx >= BEAM_CAP) continue;
      const slot = beamSlots[bSlotIdx++];
      const t = 1 - bm.age / bm.life;
      const dx = bm.x2 - bm.x1;
      const dz = bm.z2 - bm.z1;
      const len = Math.max(0.5, Math.hypot(dx, dz));
      const ang = Math.atan2(dz, dx);
      slot.mesh.visible = true;
      slot.mesh.renderOrder = bm.enemy ? 10 : 5;
      slot.mesh.position.set(bm.x1 + dx * 0.5, 0.54, bm.z1 + dz * 0.5);
      slot.mesh.rotation.set(-Math.PI / 2, 0, -ang);
      slot.mesh.scale.set(len, bm.width * (0.7 + 0.55 * t), 1);
      slot.mat.uniforms.uColor.value.set(bm.color);
      slot.mat.uniforms.uTime.value = animClock;
      slot.mat.uniforms.uFade.value = t * opacity;
    }
    activeBeams.length = bActive;
    for (let i = bSlotIdx; i < BEAM_CAP; i++) beamSlots[i].mesh.visible = false;

    // 4b. Advance curved crescent slash arcs
    let sActive = 0;
    let sSlotIdx = 0;
    for (let i = 0; i < activeSlashes.length; i++) {
      const sl = activeSlashes[i];
      sl.age += step;
      if (sl.age >= sl.life) continue;
      activeSlashes[sActive++] = sl;
      const opacity = sl.enemy ? prefs.enemy : prefs.ally;
      if (opacity <= 0.005) continue;
      const p = sl.age / sl.life;
      const passes = sl.dual ? [0, Math.PI] : [0];
      for (const off of passes) {
        if (sSlotIdx >= SLASH_CAP) break;
        const slot = slashSlots[sSlotIdx++];
        slot.mesh.visible = true;
        slot.mesh.renderOrder = sl.enemy ? 10 : 5;
        slot.mesh.position.set(sl.x, 0.62, sl.z);
        slot.mesh.rotation.set(-Math.PI / 2, 0, -(sl.angle + off));
        slot.mesh.scale.setScalar(sl.radius * (0.85 + p * 0.25));
        slot.mat.uniforms.uColor.value.set(sl.color);
        slot.mat.uniforms.uProgress.value = p;
        slot.mat.uniforms.uOpacity.value = opacity;
      }
    }
    activeSlashes.length = sActive;
    for (let i = sSlotIdx; i < SLASH_CAP; i++) slashSlots[i].mesh.visible = false;

    // 4c. Advance connected jagged lightning strips
    let lActive = 0;
    let lSlotIdx = 0;
    for (let i = 0; i < activeBolts.length; i++) {
      const bl = activeBolts[i];
      bl.age += step;
      if (bl.age >= bl.life) continue;
      activeBolts[lActive++] = bl;
      const opacity = bl.enemy ? prefs.enemy : prefs.ally;
      if (opacity <= 0.005 || lSlotIdx >= BOLT_CAP) continue;
      const slot = boltSlots[lSlotIdx++];
      const fade = 1 - bl.age / bl.life;
      const hw = 0.2 * (0.65 + 0.55 * fade);
      for (let k = 0; k <= BOLT_SEGS; k++) {
        const [bx, by, bz] = bl.pts[k];
        const next = bl.pts[Math.min(BOLT_SEGS, k + 1)];
        const prev = bl.pts[Math.max(0, k - 1)];
        const tx = next[0] - prev[0];
        const tz = next[2] - prev[2];
        const tl = Math.max(0.01, Math.hypot(tx, tz));
        const nx = -tz / tl;
        const nz = tx / tl;
        const base = k * 6;
        slot.verts[base] = bx + nx * hw;
        slot.verts[base + 1] = by;
        slot.verts[base + 2] = bz + nz * hw;
        slot.verts[base + 3] = bx - nx * hw;
        slot.verts[base + 4] = by;
        slot.verts[base + 5] = bz - nz * hw;
      }
      (slot.geo.attributes.position as T.BufferAttribute).needsUpdate = true;
      slot.mat.uniforms.uColor.value.set(bl.color);
      slot.mat.uniforms.uFade.value = fade * opacity;
      slot.mesh.renderOrder = bl.enemy ? 10 : 5;
      slot.mesh.visible = true;
    }
    activeBolts.length = lActive;
    for (let i = lSlotIdx; i < BOLT_CAP; i++) boltSlots[i].mesh.visible = false;

    // 4d. Advance capped non-outlined environmental ground residuals
    let rWrite = 0;
    const resModeAttr = resGeo.attributes.aResMode as T.InstancedBufferAttribute;
    const resProgAttr = resGeo.attributes.aResProg as T.InstancedBufferAttribute;
    const resColorAttr = resGeo.attributes.aResColor as T.InstancedBufferAttribute;
    for (let i = 0; i < residuals.length; i++) {
      const res = residuals[i];
      res.age += step;
      if (res.age >= res.life) continue;
      residuals[rWrite] = res;
      const p = res.age / res.life;
      euler.set(-Math.PI / 2, 0, res.angle);
      quat.setFromEuler(euler);
      const sc = res.radius * (res.elem === 1 ? 0.75 + p * 0.55 : 1.0);
      mat4.compose(pos.set(res.x, 0.032, res.z), quat, scale.set(sc, sc, 1));
      residualMesh.setMatrixAt(rWrite, mat4);
      resModeArr[rWrite] = res.elem;
      resProgArr[rWrite] = p;
      col.set(res.color);
      resColorArr[rWrite * 3] = col.r;
      resColorArr[rWrite * 3 + 1] = col.g;
      resColorArr[rWrite * 3 + 2] = col.b;
      rWrite++;
    }
    residuals.length = rWrite;
    residualMesh.count = rWrite;
    residualMesh.visible = rWrite > 0 && prefs.particles > 0;
    if (residualMesh.visible) {
      residualMesh.instanceMatrix.needsUpdate = true;
      resModeAttr.needsUpdate = true;
      resProgAttr.needsUpdate = true;
      resColorAttr.needsUpdate = true;
    }

    // 5. Advance and render pixel-atlas particles
    // Freeze only the visual layer. Input, bullets and telegraphs stay live.
    const motion = Math.max(0, step - hold);
    hold = Math.max(0, hold - step);
    if (requestedHold && (cooldown === 0 || requestedHold > lastHold)) {
      hold = Math.max(hold, requestedHold);
      lastHold = requestedHold;
      cooldown = 0.28;
    }
    const stepParticlePool = (
      list: Particle[],
      mesh: T.InstancedMesh,
      geo: T.PlaneGeometry,
      tileOut: Float32Array,
      tintOut: Float32Array,
      alphaOut: Float32Array,
    ) => {
      let visible = 0;
      let write = 0;
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        p.age += motion;
        if (p.age < 0) {
          list[write++] = p;
          continue;
        }
        const delta = Math.min(motion, p.age);
        if (p.age >= p.life) continue;
        const damp = p.drag > 0 ? Math.exp(-p.drag * delta) : 1;
        p.vx *= damp;
        p.vz *= damp;
        p.vy -= p.gravity * delta;
        p.x += p.vx * delta;
        p.y = Math.max(0.08, p.y + p.vy * delta);
        p.z += p.vz * delta;
        p.angle += p.spin * delta;
        const t = 1 - p.age / p.life;
        const s = p.size * (p.shape === 2 ? 0.65 + (1 - t) * 0.75 : 0.14 + 0.86 * t);
        const sx = p.shape === 3 ? s * 6 : p.shape === 1 ? s * 2.4 : p.shape === 4 ? s * 1.6 : s;
        const sy = p.shape === 3 ? s * 0.34 : p.shape === 1 ? s * 0.62 : s;
        euler.set(-0.28, 0, p.angle);
        quat.setFromEuler(euler);
        mat4.compose(pos.set(p.x, p.y, p.z), quat, scale.set(sx, sy, 1));
        mesh.setMatrixAt(visible, mat4);
        col.set(p.color).multiplyScalar((p.brightness ?? 1) * (1.05 * t + 0.30));
        tintOut[visible * 3] = col.r;
        tintOut[visible * 3 + 1] = col.g;
        tintOut[visible * 3 + 2] = col.b;
        tileOut[visible] = p.tile;
        alphaOut[visible] = Math.min(1, t * 1.45);
        visible++;
        list[write++] = p;
      }
      list.length = write;
      mesh.count = visible;
      mesh.visible = visible > 0 && prefs.particles > 0;
      mesh.instanceMatrix.needsUpdate = true;
      (geo.attributes.aTile as T.InstancedBufferAttribute).needsUpdate = true;
      (geo.attributes.aTint as T.InstancedBufferAttribute).needsUpdate = true;
      (geo.attributes.aAlpha as T.InstancedBufferAttribute).needsUpdate = true;
    };

    stepParticlePool(particles, particleMesh, quadGeo, tileArr, tintArr, alphaArr);
    stepParticlePool(topParticles, topParticleMesh, topQuadGeo, topTileArr, topTintArr, topAlphaArr);

    // 6. Decay pooled lights
    for (const fl of lights) {
      if (fl.life > 0) {
        fl.life = Math.max(0, fl.life - step);
        if (fl.life <= 0) {
          fl.light.intensity = 0;
          fl.light.position.set(0, -100, 0);
        } else {
          fl.light.intensity *= Math.exp(-step * 9);
        }
      }
    }
  }

  return { sync, emitAmbient, setQuality };
}
