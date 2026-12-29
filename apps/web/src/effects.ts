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
}

interface FlashLight {
  light: T.PointLight;
  life: number;
  maxLife: number;
}

const TAU = Math.PI * 2;
const PARTICLE_CAP = 1600;
const BULLET_CAP = 512;
const HAZARD_CAP = 64;

function colorFor(elem: number) {
  return palette[Math.max(0, Math.min(palette.length - 1, Math.floor(elem)))];
}

/**
 * Real-time HD-2D VFX, projectile, ground telegraph, and particle renderer.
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
  particleMesh.frustumCulled = false;
  particleMesh.renderOrder = 14;
  particleMesh.count = 0;
  scene.add(particleMesh);

  let orbMap: T.CanvasTexture | null = null;
  if (typeof document !== "undefined") {
    const c = document.createElement("canvas");
    c.width = 16;
    c.height = 16;
    const ctx = c.getContext("2d")!;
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
    orbMap = new T.CanvasTexture(c);
    orbMap.colorSpace = T.SRGBColorSpace;
    orbMap.magFilter = orbMap.minFilter = T.NearestFilter;
    orbMap.generateMipmaps = false;
  }

  const bulletMesh = new T.InstancedMesh(
    quadGeo,
    new T.MeshBasicMaterial({
      map: orbMap,
      depthTest: true,
      depthWrite: false,
      transparent: true,
      side: T.DoubleSide,
      toneMapped: false,
    }),
    BULLET_CAP * 2,
  );
  bulletMesh.frustumCulled = false;
  bulletMesh.renderOrder = 11;
  bulletMesh.count = 0;
  scene.add(bulletMesh);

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

  // Reusable flat ground rings/fills and dash lines for hazards & telegraphs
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

  const lights: FlashLight[] = Array.from({ length: 3 }, () => {
    const light = new T.PointLight(0xffffff, 0, 5.5);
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
  const mat4 = new T.Matrix4();
  const quat = new T.Quaternion();
  const euler = new T.Euler();
  const pos = new T.Vector3();
  const scale = new T.Vector3();
  const col = new T.Color();

  function addParticle(p: Particle) {
    if (particles.length >= PARTICLE_CAP) {
      particles.shift();
    }
    particles.push(p);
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
        age: 0,
        life: life * (0.7 + Math.random() * 0.5),
        angle: a,
        spin: (Math.random() - 0.5) * 8,
        gravity: 4.5,
      });
    }
  }

  function ringBurst(x: number, z: number, radius: number, colorHex: string, count = 24) {
    for (let i = 0; i < count; i++) {
      const a = (i * TAU) / count;
      addParticle({
        x: x + Math.cos(a) * radius * 0.25,
        y: 0.35,
        z: z + Math.sin(a) * radius * 0.25,
        vx: Math.cos(a) * radius * 3.4,
        vy: 0.3,
        vz: Math.sin(a) * radius * 3.4,
        size: 0.18,
        color: i % 4 === 0 ? "#fff9d4" : colorHex,
        age: 0,
        life: 0.28,
        angle: a,
        spin: 0,
        gravity: 0,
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
        size: i % 2 === 0 ? 0.22 : 0.16,
        color: i % 3 === 0 ? "#ffffdc" : colorHex,
        age: 0,
        life: 0.18,
        angle: Math.random() * TAU,
        spin: 4,
        gravity: 0,
      });
    }
    burst(x2, z2, colorHex, 8, 3.2, 0.14, 0.22, 1.5);
    flashLight(x2, z2, colorHex, 4.5, 0.18);
  }

  function sync(
    bullets: Float32Array | number[],
    hazards: Float32Array | number[],
    fx: Float32Array | number[],
    dt: number,
    onPopup?: (popup: DamagePopup) => void,
  ) {
    const step = Math.min(Math.max(dt, 0), 0.1);

    // 1. Update bullets + shadows
    let bi = 0;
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
      const by = 0.56 + (style === 2 ? Math.sin(age * 8) * 0.08 : 0);

      // Ground shadow
      mat4.makeRotationX(-Math.PI / 2);
      mat4.scale(scale.set(rad * 1.4, rad * 1.4, 1));
      mat4.setPosition(bx, 0.03, bz);
      bulletShadowMesh.setMatrixAt(si++, mat4);

      if (owner > 0.5) {
        // Hostile danmaku: vivid crimson-magenta rounded orb + bright cream core
        euler.set(-0.28, 0, age * 4);
        quat.setFromEuler(euler);
        mat4.compose(
          pos.set(bx, by, bz),
          quat,
          scale.set(rad * 1.95, rad * 1.95, 1),
        );
        bulletMesh.setMatrixAt(bi, mat4);
        bulletMesh.setColorAt(bi, col.set("#ff2e63").multiplyScalar(1.45));
        bi++;

        euler.set(-0.28, 0, age * 6);
        quat.setFromEuler(euler);
        mat4.compose(
          pos.set(bx, by + 0.02, bz + 0.03),
          quat,
          scale.set(rad * 1.05, rad * 1.05, 1),
        );
        bulletMesh.setMatrixAt(bi, mat4);
        bulletMesh.setColorAt(bi, col.set("#fff9e0").multiplyScalar(1.75));
        bi++;
      } else {
        // Player projectile / orbital
        const tint = colorFor(elem);
        const dirAngle = Math.atan2(-vz, vx);
        const sx =
          style === 5 ? rad * 2.4 : style === 4 ? rad * 2.2 : rad * 1.75;
        const sy =
          style === 5 ? rad * 1.0 : style === 4 ? rad * 1.15 : rad * 1.75;
        const rotZ =
          style === 2 || style === 3 || style === 4 ? age * 9 : dirAngle;
        euler.set(-0.28, 0, rotZ);
        quat.setFromEuler(euler);
        mat4.compose(pos.set(bx, by, bz), quat, scale.set(sx, sy, 1));
        bulletMesh.setMatrixAt(bi, mat4);
        bulletMesh.setColorAt(bi, col.set(tint).multiplyScalar(1.4));
        bi++;

        euler.set(-0.28, 0, rotZ);
        quat.setFromEuler(euler);
        mat4.compose(
          pos.set(bx, by + 0.015, bz + 0.02),
          quat,
          scale.set(rad * 0.9, rad * 0.9, 1),
        );
        bulletMesh.setMatrixAt(bi, mat4);
        bulletMesh.setColorAt(bi, col.set("#fffce0").multiplyScalar(1.75));
        bi++;
      }
    }
    bulletMesh.count = bi;
    bulletMesh.visible = bi > 0;
    bulletMesh.instanceMatrix.needsUpdate = true;
    if (bulletMesh.instanceColor) bulletMesh.instanceColor.needsUpdate = true;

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

      if (kind === 3) {
        // Enemy melee dash corridor line
        const dx = x2 - hx;
        const dz = y2 - hz;
        const len = Math.max(0.5, Math.hypot(dx, dz));
        const ang = Math.atan2(dz, dx);
        slot.line.visible = true;
        slot.line.position.set(hx + dx * 0.5, 0.045, hz + dz * 0.5);
        slot.line.rotation.set(-Math.PI / 2, 0, -ang);
        slot.line.scale.set(len, 0.65, 1);
        slot.innerMat.color.set("#ff425a").multiplyScalar(1.3);
        slot.innerMat.opacity = 0.25 + 0.45 * val;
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
        slot.outerMat.color.set("#ffdf73").multiplyScalar(1.4);
        slot.outerMat.opacity = 0.85;
        slot.inner.position.set(hx, 0.04, hz);
        slot.inner.scale.setScalar(radius * progress);
        slot.innerMat.color.set("#ffcf55");
        slot.innerMat.opacity = 0.26;
        slot.beam.position.set(hx, 1.9, hz);
        slot.beam.scale.set(0.6 + progress * 0.9, 1, 1);
      } else {
        // Tide Nova expanding ring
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
        burst(x, z, tint, 6, 3.0, 0.12, 0.22, 1.6);
      } else if (kind === 1) {
        lightning(x, z, x2, z2, tint);
      } else if (kind === 2) {
        ringBurst(x, z, radius, "#ff5c47", 20);
        burst(x, z, "#ff8745", 10, 3.5, 0.16, 0.28, 2.0);
        flashLight(x, z, "#ff683b", 4.5, 0.2);
      } else if (kind === 3) {
        ringBurst(x, z, radius, tint, 18);
        burst(x, z, tint, 14, 4.0, 0.18, 0.34, 2.4);
        flashLight(x, z, tint, 5.5, 0.24);
      } else if (kind === 4) {
        ringBurst(x, z, radius, tint, 24);
      } else if (kind === 5) {
        ringBurst(x, z, 1.8, "#ffdf6b", 28);
        burst(x, z, tint, 24, 4.6, 0.2, 0.55, 4.2);
        flashLight(x, z, "#ffe587", 6.0, 0.35);
      } else if (kind === 6) {
        ringBurst(x, z, radius, tint, 28);
        burst(x, z, tint, 12, 3.8, 0.17, 0.32, 2.4);
      } else if (kind === 7) {
        ringBurst(x, z, 2.6, "#ffea78", 32);
        burst(x, z, "#fff1a1", 20, 4.2, 0.2, 0.5, 4.0);
        flashLight(x, z, "#ffe985", 6.5, 0.4);
      } else if (kind === 8) {
        burst(x, z, tint, 5, 1.8, 0.11, 0.25, 2.2);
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
          burst(x, z, tint, 12, 3.8, 0.16, 0.34, 2.8);
          flashLight(x, z, tint, 4.5, 0.2);
        } else if (rId === 7 || rId === 8) {
          ringBurst(x, z, rId === 8 ? 3.2 : 1.5, tint, rId === 8 ? 32 : 16);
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
      }
    }

    // 4. Advance and render particles
    let write = 0;
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.age += step;
      if (p.age >= p.life) continue;
      p.vy -= p.gravity * step;
      p.x += p.vx * step;
      p.y = Math.max(0.08, p.y + p.vy * step);
      p.z += p.vz * step;
      p.angle += p.spin * step;
      const t = 1 - p.age / p.life;
      const s = p.size * (0.35 + 0.65 * t);
      euler.set(-0.28, 0, p.angle);
      quat.setFromEuler(euler);
      mat4.compose(pos.set(p.x, p.y, p.z), quat, scale.set(s, s, 1));
      particleMesh.setMatrixAt(write, mat4);
      particleMesh.setColorAt(write, col.set(p.color).multiplyScalar(1.35 * t + 0.35));
      particles[write++] = p;
    }
    particles.length = write;
    particleMesh.count = write;
    particleMesh.visible = write > 0;
    particleMesh.instanceMatrix.needsUpdate = true;
    if (particleMesh.instanceColor) particleMesh.instanceColor.needsUpdate = true;

    // 5. Decay pooled lights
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

  return { sync };
}
