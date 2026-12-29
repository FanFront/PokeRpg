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
}

interface FlashLight {
  light: T.PointLight;
  life: number;
  maxLife: number;
}

const TAU = Math.PI * 2;
const PARTICLE_CAP = 2600;
const BULLET_CAP = 512;
const HAZARD_CAP = 64;
const BEAM_CAP = 24;

function colorFor(elem: number) {
  return palette[Math.max(0, Math.min(palette.length - 1, Math.floor(elem)))];
}

function makePixelTexture(draw: (ctx: CanvasRenderingContext2D) => void): T.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext("2d")!;
  draw(ctx);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.magFilter = tex.minFilter = T.NearestFilter;
  tex.generateMipmaps = false;
  return tex;
}

/**
 * Real-time HD-2D VFX, projectile, ground telegraph, laser beam, and particle renderer.
 * Uses instanced pixel quads so it matches Lumen Vale's Bloom & pixel-art style.
 */
export function effects(scene: T.Scene) {
  const quadGeo = new T.PlaneGeometry(1, 1);
  const particleMat = new T.MeshBasicMaterial({
    depthTest: false,
    depthWrite: false,
    transparent: true,
    side: T.DoubleSide,
    toneMapped: false,
  });
  const particleMesh = new T.InstancedMesh(quadGeo, particleMat, PARTICLE_CAP);
  particleMesh.name = "combat-particles";
  particleMesh.frustumCulled = false;
  particleMesh.renderOrder = 9;
  particleMesh.count = 0;
  scene.add(particleMesh);

  const orbMap = makePixelTexture((ctx) => {
    const dot = (color: string, x: number, y: number, w = 1, h = 1) => {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    };
    // Crisp rounded glowing pixel orb with bright center
    dot("rgba(255,255,255,0.45)", 4, 1, 8, 14);
    dot("rgba(255,255,255,0.45)", 1, 4, 14, 8);
    dot("rgba(255,255,255,0.9)", 5, 2, 6, 12);
    dot("rgba(255,255,255,0.9)", 2, 5, 12, 6);
    dot("#ffffff", 4, 4, 8, 8);
  });

  const bladeMap = makePixelTexture((ctx) => {
    const dot = (color: string, x: number, y: number, w = 1, h = 1) => {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    };
    // Curved glowing pixel crescent blade
    dot("rgba(255,255,255,0.5)", 3, 2, 6, 2);
    dot("rgba(255,255,255,0.85)", 6, 3, 5, 3);
    dot("#ffffff", 8, 4, 4, 8);
    dot("rgba(255,255,255,0.9)", 9, 5, 4, 6);
    dot("rgba(255,255,255,0.85)", 6, 10, 5, 3);
    dot("rgba(255,255,255,0.5)", 3, 12, 6, 2);
    dot("rgba(255,255,255,0.35)", 1, 13, 3, 1);
    dot("rgba(255,255,255,0.35)", 1, 2, 3, 1);
  });

  const lanceMap = makePixelTexture((ctx) => {
    const dot = (color: string, x: number, y: number, w = 1, h = 1) => {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    };
    // Sharp diamond / lance shard pointing right
    dot("rgba(255,255,255,0.55)", 1, 7, 14, 2);
    dot("rgba(255,255,255,0.8)", 3, 6, 10, 4);
    dot("rgba(255,255,255,0.92)", 5, 5, 6, 6);
    dot("#ffffff", 6, 6, 7, 4);
    dot("rgba(255,255,255,0.65)", 4, 4, 3, 8);
  });

  const makeBulletLayer = (map: T.CanvasTexture | null, renderOrder: number) => {
    const mesh = new T.InstancedMesh(
      quadGeo,
      new T.MeshBasicMaterial({
        map,
        depthTest: true,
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

  // Reusable flat ground rings/fills, dash lines, and turret glow totems for hazards & telegraphs
  const hazardGroup = new T.Group();
  scene.add(hazardGroup);
  const ringGeo = new T.RingGeometry(0.84, 1.0, 28);
  const fillGeo = new T.CircleGeometry(1.0, 28);
  const lineGeo = new T.PlaneGeometry(1.0, 1.0);
  const beamGeo = new T.PlaneGeometry(0.28, 3.8);

  const hazardSlots = Array.from({ length: HAZARD_CAP }, () => {
    const outerMat = new T.MeshBasicMaterial({
      color: 0xff3b6b,
      transparent: true,
      opacity: 0.85,
      side: T.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
    const innerMat = new T.MeshBasicMaterial({
      color: 0xff3b6b,
      transparent: true,
      opacity: 0.25,
      side: T.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
    const outer = new T.Mesh(ringGeo, outerMat);
    const inner = new T.Mesh(fillGeo, innerMat);
    const line = new T.Mesh(lineGeo, innerMat);
    const beam = new T.Mesh(beamGeo, outerMat);
    outer.rotation.x = -Math.PI / 2;
    inner.rotation.x = -Math.PI / 2;
    line.rotation.x = -Math.PI / 2;
    outer.renderOrder = 3;
    inner.renderOrder = 2;
    line.renderOrder = 3;
    beam.renderOrder = 10;
    outer.visible = inner.visible = line.visible = beam.visible = false;
    hazardGroup.add(outer, inner, line, beam);
    return { outer, inner, line, beam, outerMat, innerMat };
  });

  // Pooled laser beam ribbons (outer tinted glow + inner white core)
  const beamGroup = new T.Group();
  scene.add(beamGroup);
  const beamRibbonGeo = new T.PlaneGeometry(1.0, 1.0);
  const beamSlots = Array.from({ length: BEAM_CAP }, () => {
    const outerMat = new T.MeshBasicMaterial({
      color: 0xffe26b,
      transparent: true,
      opacity: 0.9,
      side: T.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
    const coreMat = new T.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.98,
      side: T.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
    const outer = new T.Mesh(beamRibbonGeo, outerMat);
    const core = new T.Mesh(beamRibbonGeo, coreMat);
    outer.rotation.x = -Math.PI / 2;
    core.rotation.x = -Math.PI / 2;
    outer.renderOrder = 12;
    core.renderOrder = 13;
    outer.visible = core.visible = false;
    beamGroup.add(outer, core);
    return { outer, core, outerMat, coreMat };
  });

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
  const activeBeams: ActiveBeam[] = [];
  const mat4 = new T.Matrix4();
  const quat = new T.Quaternion();
  const euler = new T.Euler();
  const pos = new T.Vector3();
  const scale = new T.Vector3();
  const col = new T.Color();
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
    particles.push(p);
  }

  function cross(x: number, z: number, tint: string, size: number, delay = 0) {
    for (let i = 0; i < 4; i++) {
      addParticle({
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
      });
    }
  }

  function impact(x: number, z: number, dx: number, dz: number, elem: number, flags: number) {
    if (particles.length >= budget * (priority ? 1 : 0.75)) return;
    const tint = colorFor(elem);
    const crit = (flags & 1) !== 0;
    const heading = Math.atan2(dz, dx);
    if (crit) {
      cross(x, z, "#ffab38", 0.42);
      burst(x, z, "#ffda69", 10, 6.8, 0.16, 0.2, 2, 1);
    }
    if (flags & 2) ringBurst(x, z, 0.92, tint, 12);
    // Element IDs follow vale.json. Keep silhouettes distinct even in monochrome.
    const count = crit ? 9 : 6;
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
        size: 0.09 + Math.random() * 0.065,
        color: i % 3 ? tint : "#fffad9",
        angle: -a,
        spin: 0,
        gravity: 5,
        drag: 3,
        age: 0,
        life: 0.19 + Math.random() * 0.12,
        shape: 1,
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
      for (let col = 0; col < n; col++) {
        const dx = col - (n - 1) / 2;
        if (Math.hypot(dx, row - (n - 1) / 2) > n / 2) continue;
        addParticle({
          x: x + dx * pitch,
          y: 0.18 + row * pitch,
          z,
          vx: dx * (0.6 + Math.random()),
          vy: 1 + 3 * Math.random(),
          vz: Math.random() - 0.5,
          color: (row + col) % 4 ? tint : "#fff8da",
          size: pitch * 0.86,
          shape: 0,
          brightness: 0.65,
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
      cross(x, z, tint, 0.72, 0.12);
      burst(x, z, "#ffdd89", 30, 7, 0.19, 0.45, 4, 1, 0.13);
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
  ) {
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
      });
    }
  }

  function ringBurst(x: number, z: number, radius: number, colorHex: string, count = 24, shape = 2) {
    for (let i = 0; i < count; i++) {
      const a = (i * TAU) / count;
      addParticle({
        x: x + Math.cos(a) * radius * 0.22,
        y: 0.35,
        z: z + Math.sin(a) * radius * 0.22,
        vx: Math.cos(a) * radius * 3.6,
        vy: 0.35,
        vz: Math.sin(a) * radius * 3.6,
        size: 0.2,
        color: i % 4 === 0 ? "#fff9d4" : colorHex,
        age: 0,
        life: 0.3,
        angle: -a,
        spin: 0,
        gravity: 0,
        drag: 1.6,
        shape,
      });
    }
  }

  function lightning(x1: number, z1: number, x2: number, z2: number, colorHex: string) {
    const segs = 12;
    const dx = x2 - x1;
    const dz = z2 - z1;
    const sky = Math.abs(dz) > 2.0 && Math.abs(dx) < 0.25;
    for (let i = 0; i <= segs; i++) {
      const f = i / segs;
      const jitter = i === 0 || i === segs ? 0 : (Math.random() - 0.5) * 0.45;
      const px = sky ? x2 + jitter : x1 + dx * f + jitter * 0.6;
      const py = sky ? (1 - f) * 3.4 + 0.35 : 0.6 + Math.sin(f * Math.PI) * 0.25;
      const pz = sky ? z2 + jitter * 0.2 : z1 + dz * f + jitter * 0.4;
      addParticle({
        x: px,
        y: py,
        z: pz,
        vx: 0,
        vy: 0.2,
        vz: 0,
        size: i % 2 === 0 ? 0.24 : 0.17,
        color: i % 3 === 0 ? "#ffffdc" : colorHex,
        age: 0,
        life: 0.19,
        angle: Math.random() * TAU,
        spin: 4,
        gravity: 0,
        drag: 0,
        shape: 0,
      });
    }
    burst(x2, z2, colorHex, 9, 3.4, 0.14, 0.22, 1.5, 1);
    flashLight(x2, z2, colorHex, 4.8, 0.18);
  }

  function crescentSlash(
    x: number,
    z: number,
    dx: number,
    dz: number,
    radius: number,
    colorHex: string,
  ) {
    const baseAng = Math.atan2(dz, dx);
    const segs = 18;
    const span = Math.PI * 0.92;
    for (let i = 0; i <= segs; i++) {
      const f = i / segs;
      const a = baseAng - span * 0.5 + span * f;
      const edge = 1 - Math.abs(f - 0.5) * 1.1;
      const r = radius * (0.72 + edge * 0.24);
      addParticle({
        x: x + Math.cos(a) * r,
        y: 0.58,
        z: z + Math.sin(a) * r,
        vx: Math.cos(a) * 2.2,
        vy: 0.25,
        vz: Math.sin(a) * 2.2,
        size: 0.28 + edge * 0.16,
        color: i % 3 === 0 ? "#ffffff" : colorHex,
        age: 0,
        life: 0.22 + edge * 0.08,
        angle: -(a + Math.PI * 0.5),
        spin: 0,
        gravity: 0,
        drag: 2.2,
        shape: 1,
      });
    }
    flashLight(x + dx * radius * 0.45, z + dz * radius * 0.45, colorHex, 4.2, 0.18);
  }

  function emitAmbient(x: number, z: number, kind: number, tint = "#fff8d2") {
    // 0: footstep dust, 1: dash streak, 2: burn ember, 3: poison bubble, 4: shock arc, 5: wet drop, 6: frost crystal
    if (kind === 0) {
      addParticle({
        x: x + (Math.random() - 0.5) * 0.28,
        y: 0.12,
        z: z + (Math.random() - 0.5) * 0.18,
        vx: (Math.random() - 0.5) * 0.55,
        vy: 0.45 + Math.random() * 0.4,
        vz: (Math.random() - 0.5) * 0.4,
        size: 0.16 + Math.random() * 0.08,
        color: "#efe5c6",
        age: 0,
        life: 0.32,
        angle: Math.random() * TAU,
        spin: 2,
        gravity: 0.4,
        drag: 1.8,
        shape: 2,
      });
    } else if (kind === 1) {
      addParticle({
        x: x + (Math.random() - 0.5) * 0.35,
        y: 0.35 + Math.random() * 0.35,
        z: z + (Math.random() - 0.5) * 0.25,
        vx: (Math.random() - 0.5) * 1.4,
        vy: 0.5,
        vz: (Math.random() - 0.5) * 1.4,
        size: 0.22,
        color: tint,
        age: 0,
        life: 0.24,
        angle: Math.random() * TAU,
        spin: 0,
        gravity: 0,
        drag: 3.0,
        shape: 1,
      });
    } else if (kind === 2) {
      addParticle({
        x: x + (Math.random() - 0.5) * 0.42,
        y: 0.42 + Math.random() * 0.3,
        z: z + (Math.random() - 0.5) * 0.22,
        vx: (Math.random() - 0.5) * 0.5,
        vy: 1.6 + Math.random() * 0.9,
        vz: (Math.random() - 0.5) * 0.3,
        size: 0.14,
        color: Math.random() < 0.4 ? "#ffe47a" : "#ff6b3d",
        age: 0,
        life: 0.34,
        angle: Math.random() * TAU,
        spin: 4,
        gravity: -0.5,
        drag: 0.8,
        shape: 0,
      });
    } else if (kind === 3) {
      addParticle({
        x: x + (Math.random() - 0.5) * 0.42,
        y: 0.28 + Math.random() * 0.28,
        z: z + (Math.random() - 0.5) * 0.22,
        vx: (Math.random() - 0.5) * 0.4,
        vy: 0.95 + Math.random() * 0.5,
        vz: (Math.random() - 0.5) * 0.2,
        size: 0.16,
        color: Math.random() < 0.45 ? "#b9ff63" : "#7e57ff",
        age: 0,
        life: 0.4,
        angle: 0,
        spin: 2,
        gravity: -0.2,
        drag: 1.2,
        shape: 2,
      });
    } else if (kind === 4) {
      addParticle({
        x: x + (Math.random() - 0.5) * 0.5,
        y: 0.5 + Math.random() * 0.4,
        z: z + (Math.random() - 0.5) * 0.22,
        vx: (Math.random() - 0.5) * 1.9,
        vy: (Math.random() - 0.5) * 1.6,
        vz: (Math.random() - 0.5) * 0.6,
        size: 0.15,
        color: Math.random() < 0.5 ? "#fff799" : "#ffe047",
        age: 0,
        life: 0.16,
        angle: Math.random() * TAU,
        spin: 0,
        gravity: 0,
        drag: 1.5,
        shape: 1,
      });
    } else if (kind === 5) {
      addParticle({
        x: x + (Math.random() - 0.5) * 0.4,
        y: 0.42 + Math.random() * 0.26,
        z: z + (Math.random() - 0.5) * 0.2,
        vx: (Math.random() - 0.5) * 0.8,
        vy: 0.8 + Math.random() * 0.5,
        vz: (Math.random() - 0.5) * 0.4,
        size: 0.13,
        color: "#69cfff",
        age: 0,
        life: 0.3,
        angle: 0,
        spin: 0,
        gravity: 3.5,
        drag: 0.5,
        shape: 0,
      });
    } else {
      addParticle({
        x: x + (Math.random() - 0.5) * 0.48,
        y: 0.38 + Math.random() * 0.45,
        z: z + (Math.random() - 0.5) * 0.25,
        vx: (Math.random() - 0.5) * 0.25,
        vy: 0.45 + Math.random() * 0.35,
        vz: (Math.random() - 0.5) * 0.2,
        size: 0.14,
        color: "#bdf6ff",
        age: 0,
        life: 0.38,
        angle: Math.random() * TAU,
        spin: 3,
        gravity: 0,
        drag: 1.0,
        shape: 0,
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
  ) {
    const step = Math.min(Math.max(dt, 0), 0.1);
    animClock += step;
    trailFrame++;
    frameTime += (step - frameTime) * 0.06;
    budget = Math.round(qualityCap * Math.min(1, 0.024 / Math.max(0.016, frameTime)));
    const emitTrail = trailFrame % (frameTime > 0.028 ? 4 : 2) === 0 && particles.length < budget * 0.5;
    cooldown = Math.max(0, cooldown - step);
    let requestedHold = 0;
    let kills = 0;

    // 1. Update bullets + shadows split into orb / blade / lance instanced layers
    let obi = 0;
    let bbi = 0;
    let lbi = 0;
    let si = 0;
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
      const by = 0.56 + (style === 2 || style === 6 ? Math.sin(age * 9) * 0.09 : 0);

      // Ground shadow
      mat4.makeRotationX(-Math.PI / 2);
      mat4.scale(scale.set(rad * 1.4, rad * 1.4, 1));
      mat4.setPosition(bx, 0.03, bz);
      bulletShadowMesh.setMatrixAt(si++, mat4);

      if (owner > 0.5) {
        // Hostile danmaku: vivid crimson-magenta rounded orb + bright cream core
        euler.set(-0.28, 0, age * 4);
        quat.setFromEuler(euler);
        mat4.compose(pos.set(bx, by, bz), quat, scale.set(rad * 2.0, rad * 2.0, 1));
        bulletOrbMesh.setMatrixAt(obi, mat4);
        bulletOrbMesh.setColorAt(obi, col.set("#ff2e63").multiplyScalar(1.48));
        obi++;

        euler.set(-0.28, 0, age * 6);
        quat.setFromEuler(euler);
        mat4.compose(pos.set(bx, by + 0.02, bz + 0.03), quat, scale.set(rad * 1.08, rad * 1.08, 1));
        bulletOrbMesh.setMatrixAt(obi, mat4);
        bulletOrbMesh.setColorAt(obi, col.set("#fff9e0").multiplyScalar(1.75));
        obi++;

        if (emitTrail && particles.length < PARTICLE_CAP - 120 && Math.random() < 0.25) {
          addParticle({
            x: bx,
            y: by - 0.04,
            z: bz,
            vx: -vx * 0.08,
            vy: 0.12,
            vz: -vz * 0.08,
            size: rad * 0.65,
            color: "#ff5c8a",
            age: 0,
            life: 0.16,
            angle: 0,
            spin: 0,
            gravity: 0,
            drag: 2.0,
            shape: 0,
          });
        }
      } else {
        // Player projectile / orbital / homing wisp
        const tint = colorFor(elem);
        const dirAngle = Math.atan2(-vz, vx);
        const isBlade = style === 4 || style === 7;
        const isLance = style === 1 || style === 3 || style === 5;
        const target = isBlade ? bulletBladeMesh : isLance ? bulletLanceMesh : bulletOrbMesh;
        const idx = isBlade ? bbi : isLance ? lbi : obi;

        const sx = style === 5 ? rad * 2.6 : style === 4 ? rad * 2.35 : style === 6 ? rad * 2.05 : rad * 1.85;
        const sy = style === 5 ? rad * 1.3 : style === 4 ? rad * 2.25 : style === 6 ? rad * 2.05 : rad * 1.85;
        const rotZ = style === 2 || isBlade ? age * 11 : dirAngle;
        euler.set(-0.28, 0, rotZ);
        quat.setFromEuler(euler);
        mat4.compose(pos.set(bx, by, bz), quat, scale.set(sx, sy, 1));
        target.setMatrixAt(idx, mat4);
        target.setColorAt(idx, col.set(tint).multiplyScalar(1.45));

        euler.set(-0.28, 0, rotZ);
        quat.setFromEuler(euler);
        mat4.compose(pos.set(bx, by + 0.015, bz + 0.02), quat, scale.set(sx * 0.52, sy * 0.52, 1));
        target.setMatrixAt(idx + 1, mat4);
        target.setColorAt(idx + 1, col.set("#fffce0").multiplyScalar(1.8));

        if (isBlade) bbi += 2;
        else if (isLance) lbi += 2;
        else obi += 2;

        // Throttled pixel trails for fireballs, wisps, boomerangs, ice shards
        if (emitTrail && age > 0 && particles.length < budget * 0.5) {
          addParticle({
            x: bx - vx * 0.018,
            y: by - 0.02,
            z: bz - vz * 0.018,
            vx: -vx * 0.12,
            vy: 0.18 + Math.random() * 0.25,
            vz: -vz * 0.12,
            size: style === 6 ? 0.16 : 0.13,
            color: style === 6 ? "#ffdf78" : tint,
            age: 0,
            life: style === 6 ? 0.22 : 0.15,
            angle: dirAngle,
            spin: 0,
            gravity: 0,
            drag: 2.2,
            shape: style === 4 ? 4 : 1,
            brightness: 0.8,
          });
        }
      }
    }
    for (const [mesh, count] of [
      [bulletOrbMesh, obi],
      [bulletBladeMesh, bbi],
      [bulletLanceMesh, lbi],
    ] as const) {
      mesh.count = count;
      mesh.visible = count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }

    bulletShadowMesh.count = si;
    bulletShadowMesh.visible = si > 0;
    bulletShadowMesh.instanceMatrix.needsUpdate = true;

    // 2. Update ground telegraphs & hazards
    let hi = 0;
    for (let i = 0; i + 6 < hazards.length && hi < HAZARD_CAP; i += 7) {
      const kind = Math.floor(hazards[i]);
      const elem = hazards[i + 1];
      const hx = hazards[i + 2];
      const hz = hazards[i + 3];
      const x2 = hazards[i + 4];
      const y2 = hazards[i + 5];
      const val = hazards[i + 6];
      const slot = hazardSlots[hi++];
      slot.outer.visible = slot.inner.visible = slot.line.visible = slot.beam.visible = false;

      if (kind === 3 || kind === 6) {
        // Enemy dash corridor (3) or Enemy laser beam telegraph sight line (6)
        const dx = x2 - hx;
        const dz = y2 - hz;
        const len = Math.max(0.5, Math.hypot(dx, dz));
        const ang = Math.atan2(dz, dx);
        const isLaser = kind === 6;
        const width = isLaser ? 0.34 + 0.22 * (1 - val) : 0.65;
        slot.line.visible = true;
        slot.line.position.set(hx + dx * 0.5, 0.048, hz + dz * 0.5);
        slot.line.rotation.set(-Math.PI / 2, 0, -ang);
        slot.line.scale.set(len, width, 1);
        const pulse = 0.65 + 0.35 * Math.sin(animClock * 24);
        slot.innerMat.color.set(isLaser ? colorFor(elem) : "#ff425a").multiplyScalar(isLaser ? 1.6 : 1.3);
        slot.innerMat.opacity = (isLaser ? 0.38 : 0.25) + 0.45 * val * pulse;
      } else if (kind === 2) {
        // Enemy melee slam warning circle
        const radius = Math.max(0.2, x2);
        const progress = Math.min(1, Math.max(0, y2));
        slot.outer.visible = slot.inner.visible = true;
        slot.outer.position.set(hx, 0.045, hz);
        slot.outer.scale.setScalar(radius);
        slot.outerMat.color.set("#ff3b4f").multiplyScalar(1.3);
        slot.outerMat.opacity = 0.72 + 0.28 * progress;
        slot.inner.position.set(hx, 0.04, hz);
        slot.inner.scale.setScalar(radius * (0.2 + 0.8 * progress));
        slot.innerMat.color.set("#ff6a3d");
        slot.innerMat.opacity = 0.22 + 0.35 * progress;
      } else if (kind === 0) {
        // Spore toxic pool
        const radius = Math.max(0.2, x2);
        slot.outer.visible = slot.inner.visible = true;
        slot.outer.position.set(hx, 0.04, hz);
        slot.outer.scale.setScalar(radius);
        slot.outerMat.color.set("#b9ff63");
        slot.outerMat.opacity = 0.65;
        slot.inner.position.set(hx, 0.035, hz);
        slot.inner.scale.setScalar(radius * 0.92);
        slot.innerMat.color.set("#67b849");
        slot.innerMat.opacity = 0.28;
      } else if (kind === 1) {
        // Starfall warning ring + sky beam
        const radius = Math.max(0.2, x2);
        const progress = Math.min(1, Math.max(0, y2));
        slot.outer.visible = slot.inner.visible = slot.beam.visible = true;
        slot.outer.position.set(hx, 0.05, hz);
        slot.outer.scale.setScalar(radius * (1.2 - 0.35 * progress));
        slot.outerMat.color.set(colorFor(elem)).multiplyScalar(1.4);
        slot.outerMat.opacity = 0.85;
        slot.inner.position.set(hx, 0.04, hz);
        slot.inner.scale.setScalar(radius * progress);
        slot.innerMat.color.set("#ffcf55");
        slot.innerMat.opacity = 0.26;
        slot.beam.position.set(hx, 1.9, hz);
        slot.beam.scale.set(0.6 + progress * 0.9, 1, 1);
      } else if (kind === 5) {
        // Venom Vortex: rotating dual-ring + inward swirling particles
        const radius = Math.max(0.3, x2);
        slot.outer.visible = slot.inner.visible = true;
        slot.outer.position.set(hx, 0.048, hz);
        slot.outer.scale.setScalar(radius * (0.94 + Math.sin(animClock * 9) * 0.06));
        slot.outerMat.color.set("#c7ff54").multiplyScalar(1.25);
        slot.outerMat.opacity = 0.72;
        slot.inner.position.set(hx, 0.04, hz);
        slot.inner.scale.setScalar(radius * 0.65);
        slot.innerMat.color.set("#65c447");
        slot.innerMat.opacity = 0.32;
        if (emitTrail && particles.length < PARTICLE_CAP - 100 && Math.random() < 0.45) {
          const a = animClock * 4.5 + Math.random() * TAU;
          addParticle({
            x: hx + Math.cos(a) * radius,
            y: 0.25,
            z: hz + Math.sin(a) * radius,
            vx: -Math.cos(a) * radius * 1.4,
            vy: 0.55,
            vz: -Math.sin(a) * radius * 1.4,
            size: 0.14,
            color: "#b9ff63",
            age: 0,
            life: 0.36,
            angle: a,
            spin: 3,
            gravity: 0,
            drag: 0.5,
            shape: 2,
          });
        }
      } else if (kind === 10 || kind === 11) {
        const ice = kind === 11;
        const radius = ice ? x2 : 0.52;
        slot.outer.visible = slot.inner.visible = true;
        slot.outer.position.set(hx, 0.06, hz);
        slot.inner.position.set(hx, 0.04, hz);
        slot.outer.scale.setScalar(radius);
        slot.inner.scale.setScalar(radius);
        slot.outerMat.color.set(ice ? "#99edff" : "#b3ff85");
        slot.innerMat.color.copy(slot.outerMat.color);
        slot.outerMat.opacity = 0.86;
        slot.innerMat.opacity = 0.21;
        if (ice && emitTrail) {
          for (let j = 0; j < 8; j++) {
            const angle = j * TAU / 8;
            emitAmbient(hx + Math.cos(angle) * radius, hz + Math.sin(angle) * radius, 6);
          }
        }
      } else if (kind === 7) {
        // Player Volt Turret: glowing electric totem + aura ring
        const pulse = 0.85 + 0.15 * Math.sin(animClock * 12);
        slot.outer.visible = slot.inner.visible = slot.beam.visible = true;
        slot.outer.position.set(hx, 0.055, hz);
        slot.outer.scale.setScalar(0.75 * pulse);
        slot.outerMat.color.set("#ffe44d").multiplyScalar(1.55);
        slot.outerMat.opacity = 0.85;
        slot.inner.position.set(hx, 0.045, hz);
        slot.inner.scale.setScalar(0.45);
        slot.innerMat.color.set("#fff8b0");
        slot.innerMat.opacity = 0.45;
        slot.beam.position.set(hx, 0.65, hz);
        slot.beam.scale.set(0.65 * pulse, 0.34, 1);
        if (emitTrail && Math.random() < 0.3) {
          emitAmbient(hx, hz, 4, "#ffe44d");
        }
      } else if (kind === 8) {
        // Enemy Mortar / Frost-Mine warning lock ring
        const radius = Math.max(0.2, x2);
        const progress = Math.min(1, Math.max(0, y2));
        const warnColor = elem === 6 ? "#64e8ff" : "#ff6b35";
        slot.outer.visible = slot.inner.visible = true;
        slot.outer.position.set(hx, 0.052, hz);
        slot.outer.scale.setScalar(radius * (1.28 - 0.28 * progress));
        slot.outerMat.color.set(warnColor).multiplyScalar(1.45);
        slot.outerMat.opacity = 0.88;
        slot.inner.position.set(hx, 0.042, hz);
        slot.inner.scale.setScalar(radius * progress);
        slot.innerMat.color.set(warnColor);
        slot.innerMat.opacity = 0.2 + 0.34 * progress;
      } else if (kind === 9) {
        // Elemental Shrine: glowing outer ring, charging progress disc, light pillar, rising motes
        const radius = Math.max(0.5, x2);
        const progress = Math.min(1, Math.max(0, y2));
        const sc = colorFor(elem);
        const pulse = 0.96 + Math.sin(animClock * 5) * 0.05;
        slot.outer.visible = slot.inner.visible = slot.beam.visible = true;
        slot.outer.position.set(hx, 0.058, hz);
        slot.outer.scale.setScalar(radius * pulse);
        slot.outerMat.color.set(sc).multiplyScalar(1.45);
        slot.outerMat.opacity = 0.85;
        slot.inner.position.set(hx, 0.046, hz);
        slot.inner.scale.setScalar(Math.max(0.15, radius * progress));
        slot.innerMat.color.set(sc).lerp(new T.Color("#fff3a8"), 0.35);
        slot.innerMat.opacity = 0.22 + 0.4 * progress;
        slot.beam.position.set(hx, 1.8, hz);
        slot.beam.scale.set(0.42 + progress * 0.5, 1.15, 1);
        if (emitTrail && particles.length < PARTICLE_CAP - 80 && Math.random() < 0.35) {
          const a = Math.random() * TAU;
          addParticle({
            x: hx + Math.cos(a) * radius * 0.75,
            y: 0.2,
            z: hz + Math.sin(a) * radius * 0.75,
            vx: 0,
            vy: 1.5 + progress * 1.4,
            vz: 0,
            size: 0.14,
            color: sc,
            age: 0,
            life: 0.55,
            angle: a,
            spin: 2,
            gravity: -0.5,
            drag: 0.5,
            shape: 2,
          });
        }
      } else {
        // Tide Nova expanding ring (kind 4)
        const radius = Math.max(0.2, val);
        const progress = Math.min(1, Math.max(0, y2));
        const curR = 0.4 + (radius - 0.4) * progress;
        slot.outer.visible = true;
        slot.outer.position.set(hx, 0.055, hz);
        slot.outer.scale.setScalar(curR);
        slot.outerMat.color.set(colorFor(elem)).multiplyScalar(1.5);
        slot.outerMat.opacity = Math.max(0, 1 - progress * 0.85);
      }
    }
    for (; hi < HAZARD_CAP; hi++) {
      const s = hazardSlots[hi];
      s.outer.visible = s.inner.visible = s.line.visible = s.beam.visible = false;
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
      if (kind === 0) {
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
          requestedHold = 0.09;
          onShake?.(0.76);
        }
        dissolve(x, z, tint, priority, priority ? 0 : (kills++ % 5) * 0.018);
        priority = false;
      } else if (kind === 1) {
        lightning(x, z, x2, z2, tint);
      } else if (kind === 2) {
        ringBurst(x, z, radius, "#ff5c47", 22, 2);
        burst(x, z, "#ff8745", 12, 3.8, 0.17, 0.3, 2.2, 1);
        flashLight(x, z, "#ff683b", 4.8, 0.22);
      } else if (kind === 3) {
        ringBurst(x, z, radius, tint, 20, 2);
        burst(x, z, tint, 16, 4.2, 0.19, 0.36, 2.6, 0);
        flashLight(x, z, tint, 5.8, 0.26);
      } else if (kind === 4) {
        ringBurst(x, z, radius, tint, 26, 2);
      } else if (kind === 5) {
        ringBurst(x, z, 1.8, "#ffdf6b", 28, 2);
        burst(x, z, tint, 26, 4.8, 0.21, 0.58, 4.4, 1);
        flashLight(x, z, "#ffe587", 6.2, 0.38);
      } else if (kind === 6) {
        ringBurst(x, z, radius, tint, 28, 2);
        burst(x, z, tint, 14, 4.0, 0.18, 0.34, 2.5, 1);
      } else if (kind === 7) {
        ringBurst(x, z, 2.6, "#ffea78", 34, 2);
        burst(x, z, "#fff1a1", 22, 4.4, 0.2, 0.52, 4.2, 1);
        flashLight(x, z, "#ffe985", 6.5, 0.4);
      } else if (kind === 8) {
        burst(x, z, tint, 5, 1.8, 0.11, 0.25, 2.2, 0);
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
          burst(x, z, tint, 9, 4.8, 0.16, 0.24, 2, 1);
          burst(x, z, colorFor(x2), 12, 3.8, 0.15, 0.32, 3, 0, 0.075);
          flashLight(x, z, tint, 4.8, 0.22);
          if (onShake) onShake(0.28);
        } else if (rId === 7 || rId === 8) {
          if (rId === 7) ringBurst(x, z, 1.6, tint, 18);
          else {
            priority = true;
            requestedHold = Math.max(requestedHold, 0.07);
            for (let j = 0; j < 28; j++) {
              const angle = (TAU * j) / 28;
              const dx = Math.cos(angle) * 2.6,
                dz = Math.sin(angle) * 2.6;
              addParticle({
                x: x + dx,
                y: 0.68,
                z: z + dz,
                vx: -dx / 0.14,
                vy: 0,
                vz: -dz / 0.14,
                age: 0,
                life: 0.14,
                angle: -angle,
                spin: 0,
                gravity: 0,
                drag: 0,
                shape: 1,
                size: 0.17,
                color: j % 2 ? tint : "#fff6d2",
              });
            }
            cross(x, z, tint, 0.75, 0.13);
            burst(x, z, tint, 36, 8, 0.19, 0.42, 3, 1, 0.14);
            burst(x, z, "#fff3b8", 18, 4, 0.12, 0.65, 3, 0, 0.21);
            onShake?.(0.58);
            priority = false;
          }
        } else if (rId === 9) {
          priority = true;
          requestedHold = Math.max(requestedHold, 0.055);
          ringBurst(x, z, 2.1, "#fffad2", 25);
          burst(x, z, "#ffb636", 20, 5.5, 0.24, 0.42, 4.5, 0, 0.05);
          ringBurst(x, z, 4.2, "#ffe575", 42, 2);
          burst(x, z, "#fff6c4", 28, 5.2, 0.22, 0.5, 3.4, 1);
          flashLight(x, z, "#ffe275", 7.2, 0.4);
          onShake?.(0.62);
          priority = false;
        } else if (rId === 10) {
          // Assist Burst! bright elemental shockwave
          ringBurst(x, z, 3.8, tint, 36, 2);
          burst(x, z, tint, 24, 4.8, 0.2, 0.44, 3.1, 1);
          flashLight(x, z, tint, 6.2, 0.34);
          if (onShake) onShake(0.5);
        }
        if (onPopup) {
          onPopup({
            x,
            y: z,
            value: 0,
            crit: false,
            superEff: false,
            playerHit: false,
            reaction: rId,
          });
        }
      } else if (kind === 11) {
        // Laser Beam ribbon + core + sparks along line
        const w = Math.max(0.28, radius);
        if (activeBeams.length >= BEAM_CAP) activeBeams.shift();
        activeBeams.push({
          x1: x,
          z1: z,
          x2,
          z2,
          width: w,
          color: tint,
          age: 0,
          life: 0.28,
        });
        const segs = 10;
        for (let s = 0; s <= segs; s++) {
          const f = s / segs;
          burst(x + (x2 - x) * f, z + (z2 - z) * f, tint, 2, 2.4, 0.14, 0.2, 1.4, 1);
        }
        flashLight((x + x2) * 0.5, (z + z2) * 0.5, tint, 5.5, 0.24);
        if (onShake) onShake(0.35);
      } else if (kind === 12) {
        // Sweeping Crescent Slash arc
        crescentSlash(x, z, x2, z2, Math.max(1.2, radius), tint);
      } else if (kind === 13) {
        // Boss Shockwave: double expanding ring + rising pillar + camera shake
        const r = Math.max(2.2, radius);
        ringBurst(x, z, r, tint, 36, 2);
        ringBurst(x, z, r * 0.65, "#fff8d2", 24, 1);
        for (let k = 0; k < 14; k++) {
          addParticle({
            x: x + (Math.random() - 0.5) * 0.8,
            y: 0.25 + Math.random() * 0.6,
            z: z + (Math.random() - 0.5) * 0.5,
            vx: (Math.random() - 0.5) * 1.1,
            vy: 4.5 + Math.random() * 2.5,
            vz: (Math.random() - 0.5) * 0.8,
            size: 0.24,
            color: k % 2 === 0 ? "#ffffff" : tint,
            age: 0,
            life: 0.48,
            angle: 0,
            spin: 0,
            gravity: 0,
            drag: 1.5,
            shape: 1,
          });
        }
        flashLight(x, z, tint, 8.0, 0.45);
        if (onShake) onShake(0.75);
      }
    }

    // 4. Advance and render active laser beams
    let bActive = 0;
    for (let i = 0; i < activeBeams.length; i++) {
      const bm = activeBeams[i];
      bm.age += step;
      if (bm.age >= bm.life) continue;
      activeBeams[bActive++] = bm;
      const slot = beamSlots[Math.min(bActive - 1, BEAM_CAP - 1)];
      const t = 1 - bm.age / bm.life;
      const dx = bm.x2 - bm.x1;
      const dz = bm.z2 - bm.z1;
      const len = Math.max(0.5, Math.hypot(dx, dz));
      const ang = Math.atan2(dz, dx);
      slot.outer.visible = slot.core.visible = true;
      slot.outer.position.set(bm.x1 + dx * 0.5, 0.52, bm.z1 + dz * 0.5);
      slot.outer.rotation.set(-Math.PI / 2, 0, -ang);
      slot.outer.scale.set(len, bm.width * (0.65 + 0.55 * t), 1);
      slot.outerMat.color.set(bm.color).multiplyScalar(1.65);
      slot.outerMat.opacity = t * 0.9;

      slot.core.position.set(bm.x1 + dx * 0.5, 0.56, bm.z1 + dz * 0.5);
      slot.core.rotation.set(-Math.PI / 2, 0, -ang);
      slot.core.scale.set(len, bm.width * 0.36 * t, 1);
      slot.coreMat.opacity = Math.min(1, t * 1.4);
    }
    activeBeams.length = bActive;
    for (let i = bActive; i < BEAM_CAP; i++) {
      beamSlots[i].outer.visible = beamSlots[i].core.visible = false;
    }

    // 5. Advance and render particles
    // Freeze only the visual layer. Input, bullets and telegraphs stay live.
    const motion = Math.max(0, step - hold);
    hold = Math.max(0, hold - step);
    if (requestedHold && (cooldown === 0 || requestedHold > lastHold)) {
      hold = Math.max(hold, requestedHold);
      lastHold = requestedHold;
      cooldown = 0.28;
    }
    let visible = 0;
    let write = 0;
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.age += motion;
      if (p.age < 0) {
        particles[write++] = p;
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
      const s = p.size * (p.shape === 2 ? 0.65 + (1 - t) * 0.75 : 0.12 + 0.88 * t);
      const sx = p.shape === 3 ? s * 6 : p.shape === 1 ? s * 2.4 : p.shape === 4 ? s * 1.6 : s;
      const sy = p.shape === 3 ? s * 0.31 : p.shape === 1 ? s * 0.52 : s;
      euler.set(-0.28, 0, p.angle);
      quat.setFromEuler(euler);
      mat4.compose(pos.set(p.x, p.y, p.z), quat, scale.set(sx, sy, 1));
      particleMesh.setMatrixAt(visible, mat4);
      particleMesh.setColorAt(
        visible,
        col.set(p.color).multiplyScalar((p.brightness ?? 1) * (1.38 * t + 0.32)),
      );
      visible++;
      particles[write++] = p;
    }
    particles.length = write;
    particleMesh.count = visible;
    particleMesh.visible = visible > 0;
    particleMesh.instanceMatrix.needsUpdate = true;
    if (particleMesh.instanceColor) particleMesh.instanceColor.needsUpdate = true;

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
