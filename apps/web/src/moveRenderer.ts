import * as T from "three";
import { vfxSettings as prefs } from "./vfxSettings";

export const STRIDE = 16;
export const atlasPath = "/moves.webp";
export function atlasRow(id: number, level: number) {
  return id < 18
    ? id * 4 + (level === 6 ? 3 : level === 5 ? 2 : level >= 3 ? 1 : 0)
    : id + 54;
}

function isDebugHitboxes() {
  if (typeof window === "undefined") return false;
  return (
    Boolean((window as { __DEBUG_HITBOXES__?: boolean }).__DEBUG_HITBOXES__) ||
    /(?:^|[?&])debugHitboxes=1(?:&|$)/.test(window.location?.search || "")
  );
}

// Pixel units for strokes come from derivatives of the ground-plane distance,
// scaled by device pixel ratio so outlines stay crisp on Retina mobile displays.
// Draw after tone mapping, in display space. Outlines never pass through bloom.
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

const artFragmentShader = `
uniform sampler2D atlas;
uniform float glow;
varying vec4 meta, dim;
varying vec2 p;
void main() {
  float i = meta.x;
  vec2 cell = vec2(mod(i, 32.0), floor(i / 32.0));
  vec2 uv = (cell + 0.5 + p * vec2(0.492, -0.492)) / vec2(32.0, 38.0);
  vec4 c = texture2D(atlas, uv);
  if (c.a < 0.02) discard;
  float lum = dot(c.rgb, vec3(0.299, 0.587, 0.114));
  // Preserve dark pixel-art ink outlines; brighten luminous cores with bloom & tier highlight.
  float boost = smoothstep(0.32, 0.92, lum) * (glow * 0.34 + dim.z * 0.16);
  c.rgb = min(vec3(1.0), c.rgb * (1.0 + boost) + vec3(1.0, 0.97, 0.88) * boost * 0.28);
  c.a *= meta.y;
  gl_FragColor = c;
}`;

const outlineFragmentShader = `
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
  float width = enemy ? 1.45 * s : 0.85 * s;
  float edge = abs(d) / aa;
  float line = 1.0 - smoothstep(max(0.1, width - 0.5 * s), width + 0.5 * s, edge);
  float dark = enemy ? (1.0 - smoothstep(width + 0.35 * s, width + 1.45 * s, edge)) : 0.0;
  float mask = 1.0;
  if (meta.z >= 0.0) {
    float dash = dim.w > 0.0 ? q.x * 1.8 : angle * 3.1831;
    mask = step(0.32, fract(dash));
    float timer = abs(d + r * meta.z) / aa;
    line = max(line * mask, 1.0 - smoothstep(0.45 * s, 1.35 * s, timer));
    dark *= mask;
  }
  if (boss) {
    // Clamp inner pulse inset so small Boss projectiles never invert or collapse.
    float insetWorld = min(4.2 * s * aa, r * 0.45);
    float innerRing = 1.0 - smoothstep(0.45 * s, 1.45 * s, abs(d + insetWorld) / aa);
    line = max(line, (0.72 + 0.28 * sin(clock * 9.0)) * innerRing);
  }
  float fill = d < 0.0 ? (meta.z >= 0.0 ? 0.13 : 0.05) : 0.0;
  vec3 tint = enemy ? vec3(1.0, 0.14, 0.24) : vec3(0.22, 0.86, 0.98);
  vec3 under = vec3(0.09, 0.01, 0.05);
  vec3 col = mix(under, tint, max(line, 1.0 - dark));
  float alpha = max(fill, max(line, dark)) * (enemy ? 1.0 : 0.58) * (-meta.x);
  if (debugHitboxes > 0.5) {
    float dbg = 1.0 - smoothstep(0.25 * s, 1.0 * s, edge);
    col = mix(col, enemy ? vec3(1.0, 0.95, 0.1) : vec3(0.15, 1.0, 0.35), dbg);
    alpha = max(alpha, dbg);
  }
  if (alpha < 0.005) discard;
  gl_FragColor = vec4(col, alpha);
}`;

function batch(
  scene: T.Scene,
  order: number,
  capacity: number,
  uniforms: T.ShaderMaterialParameters["uniforms"],
  fragmentShader: string,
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
    depthTest: false,
    depthWrite: false,
  });
  const mesh = new T.InstancedMesh(geo, mat, capacity);
  mesh.count = 0;
  mesh.renderOrder = order;
  mesh.frustumCulled = false;
  scene.add(mesh);
  const m = new T.Matrix4();
  return {
    add(
      x: number,
      z: number,
      w: number,
      h: number,
      a: number,
      tile: number,
      opacity: number,
      time = 0,
      sector = 0,
      r = 0,
      half = 0,
    ) {
      if (mesh.count >= capacity) return;
      if (tile >= 0 && opacity <= 0.001) return;
      if (tile < 0 && tile > -0.001) return;
      const i = mesh.count++;
      const c = Math.cos(a);
      const s = Math.sin(a);
      m.set(c * w, s * h, 0, x, 0, 0, 1, 0.07, s * w, -c * h, 0, z, 0, 0, 0, 1);
      mesh.setMatrixAt(i, m);
      meta.setXYZW(i, tile, opacity, time, sector);
      size.setXYZW(i, w / 2, h / 2, r, half);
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
      scene.remove(mesh);
    },
  };
}

export function moveRenderer() {
  const scene = new T.Scene();
  const atlas = new T.TextureLoader().load(
    atlasPath,
    undefined,
    undefined,
    (e) => console.error("Move atlas", e),
  );
  atlas.flipY = false;
  atlas.generateMipmaps = false;
  atlas.magFilter = atlas.minFilter = T.LinearFilter;
  const artUniforms = {
    atlas: { value: atlas },
    glow: { value: 0 },
  };
  const uniforms = {
    clock: { value: 0 },
    dpr: { value: 1 },
    debugHitboxes: { value: 0 },
  };
  const art = batch(scene, 0, 2048, artUniforms, artFragmentShader);
  const friendly = batch(scene, 1, 1024, uniforms, outlineFragmentShader);
  const danger = batch(scene, 2, 1024, uniforms, outlineFragmentShader);
  const bossDanger = batch(scene, 3, 512, uniforms, outlineFragmentShader);
  const batches = [art, friendly, danger, bossDanger];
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
  scene.add(cinematic);

  function coreBoostFor(id: number, level: number) {
    if (id < 18) {
      if (level >= 6) return 1.0;
      if (level === 5) return 0.75;
      if (level === 4) return 0.45;
      if (level === 3) return 0.2;
      if (level === 2) return 0.25;
      return 0;
    }
    if (id < 66) {
      // Strictly monotonic spirit evolution highlight (Stage 0 -> 1 -> 2).
      return level >= 3 ? 0.7 : level === 2 ? 0.35 : 0;
    }
    return 0;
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
    // Keep enemy danger outlines independent of prefs.enemy so danger stays readable even at 0%.
    const outlineOpacity =
      (enemy ? 1 : prefs.ally) *
      (hit ? Math.max(0.01, 1 - progress * 2) : 1);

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
    const isFullSector = sector && v >= 2.8;
    const spiritScale = isSpirit
      ? level >= 3
        ? 1.12
        : level === 2
          ? 1.06
          : 1.0
      : 1.0;
    const diameter =
      (shot ? 2.75 * r : Math.min(11.5, Math.max(0.85, r * 2.15))) * spiritScale;
    const coreBoost = coreBoostFor(id, level);
    const spin =
      id === 9 && evolved
        ? age * 5.2
        : id === 5 || id === 14 || id === 17
          ? age * (evolved ? 5.6 : 3.0)
          : 0;

    // Anchor beam/dash warning charging art at the emitter (x, z) so it never stretches across the corridor.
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
    const w = lineWarn
      ? chargeSize
      : line
        ? Math.max(0.6, half * 2 + r * 0.8)
        : diameter;
    const h = lineWarn
      ? chargeSize
      : line
        ? Math.max(0.75, 2.8 * r)
        : diameter;

    if (id >= 18 && id < 66 && id % 3 === 2 && prefs.ultimate) {
      focus = Math.max(focus, hit ? 1 - progress : stage === 0 ? progress : 0.35);
    }

    if (artOpacity > 0.001) {
      // Directional trailing afterimage behind active projectiles, smoothly scaled by prefs.trails.
      if (
        shot &&
        stage === 1 &&
        prefs.trails > 0 &&
        (!prefs.adaptive || load < 0.03 || b[i + 15] % 2 === 0)
      ) {
        const d1 = diameter * (level >= 2 ? 0.42 : 0.32);
        art.add(
          x - Math.cos(a) * d1,
          z - Math.sin(a) * d1,
          w * 0.8,
          h * 0.64,
          a,
          tile,
          artOpacity * 0.34 * prefs.trails,
          0,
          0,
          coreBoost * 0.5,
        );
        if (evolved && [4, 5, 6, 10].includes(id)) {
          const d2 = diameter * 0.72;
          art.add(
            x - Math.cos(a) * d2,
            z - Math.sin(a) * d2,
            w * 0.62,
            h * 0.48,
            a,
            sparkTile,
            artOpacity * 0.24 * prefs.trails,
            0,
            0,
            coreBoost,
          );
        }
      }

      // In-tier detail accents kept strictly inside the actual hitbox (no floating mini-clones).
      if (isSkill && !hit && !lineWarn) {
        if (level === 2 && (shot || shape === 1)) {
          const phase = age * 6.5;
          const off = diameter * 0.24;
          art.add(
            sx + Math.cos(phase) * off,
            sz + Math.sin(phase) * off,
            diameter * 0.3,
            diameter * 0.3,
            a + phase,
            sparkTile,
            artOpacity * 0.72,
            0,
            0,
            0.3,
          );
        } else if (level === 4) {
          if (shot || shape === 1) {
            const off = diameter * 0.28;
            for (let k = 0; k < 2; k++) {
              const phase = age * -7.5 + k * Math.PI;
              art.add(
                sx + Math.cos(phase) * off,
                sz + Math.sin(phase) * off,
                diameter * 0.28,
                diameter * 0.28,
                a - phase,
                sparkTile,
                artOpacity * 0.74,
                0,
                0,
                0.5,
              );
            }
          } else {
            // Dual layered sleeve for linear beams and crescent arcs.
            art.add(
              sx,
              sz,
              w * 0.94,
              h * 0.62,
              a + spin,
              baseTile + (2 + ((frame + 1) % 3)),
              artOpacity * 0.48,
              0,
              0,
              0.6,
            );
          }
        } else if (evolved) {
          if (id === 9) {
            // Phantom Tempest: twin opposing 360-degree blade rings centered on caster.
            art.add(
              sx,
              sz,
              w * 0.88,
              h * 0.88,
              a - age * 6.2 + Math.PI,
              tile,
              artOpacity * 0.78,
              0,
              0,
              1.0,
            );
          } else if (id === 8 && line) {
            // Hyper Prism: bright prismatic inner beam sleeve aligned strictly on axis.
            art.add(
              sx,
              sz,
              w * 0.98,
              h * 0.56,
              a,
              baseTile + 4,
              artOpacity * 0.7,
              0,
              0,
              1.0,
            );
          } else if ([0, 1, 2, 14, 15, 17].includes(id)) {
            // Orbiting/ring/aura evolutions: subtle counter-rotating outer crown echo.
            art.add(
              sx,
              sz,
              w * 1.08,
              h * 1.08,
              a - age * 4.5,
              tile,
              artOpacity * 0.34,
              0,
              0,
              0.9,
            );
          }
        }
      }

      // Main animated move frame.
      art.add(sx, sz, w, h, a + spin, tile, artOpacity, 0, 0, coreBoost);

      // Stage 2 spirits gain a crisp inner spark accent on third strike & ultimate.
      if (isSpirit && level >= 3 && id % 3 !== 0 && !hit && !lineWarn) {
        const phase = age * 7.0;
        const off = diameter * 0.24;
        art.add(
          sx + Math.cos(phase) * off,
          sz + Math.sin(phase) * off,
          diameter * 0.32,
          diameter * 0.32,
          phase,
          sparkTile,
          artOpacity * 0.68,
          0,
          0,
          0.7,
        );
      }

      // Optional non-outlined impact scatter fragments driven by prefs.particles.
      if (hit && prefs.particles > 0 && progress > 0.1) {
        const baseCount = evolved ? 6 : level >= 5 ? 5 : 4;
        const count = Math.ceil(
          prefs.particles * baseCount * (prefs.adaptive && load > 0.03 ? 0.5 : 1),
        );
        for (let n = 0; n < count; n++) {
          const theta = n * 2.4 + id;
          const dist = diameter * progress * (evolved ? 0.66 : 0.56);
          const lift = b[i + 3] === 0 ? age * 1.4 : 0;
          art.add(
            sx + Math.cos(theta) * dist,
            sz + Math.sin(theta) * dist - lift,
            diameter * 0.3,
            diameter * 0.3,
            theta + age * 4,
            sparkTile,
            artOpacity * 0.72,
            0,
            0,
            coreBoost * 0.6,
          );
        }
        if (evolved && progress > 0.28) {
          const wave2 = Math.max(1, Math.ceil(prefs.particles * 3));
          for (let n = 0; n < wave2; n++) {
            const theta = n * 2.1 - id * 0.5 + 0.8;
            const dist = diameter * (progress - 0.12) * 0.82;
            art.add(
              sx + Math.cos(theta) * dist,
              sz + Math.sin(theta) * dist,
              diameter * 0.24,
              diameter * 0.24,
              theta - age * 5,
              sparkTile,
              artOpacity * 0.5,
              0,
              0,
              1.0,
            );
          }
        }
      }
    }

    if (hit && progress > 0.35) return;
    const debug = uniforms.debugHitboxes.value > 0.5;
    const effectiveOutline = debug ? Math.max(outlineOpacity, 0.01) : outlineOpacity;
    if (effectiveOutline <= 0.005) return;
    const outline = enemy ? (isBoss ? bossDanger : danger) : friendly;
    const pad = 0.24;
    outline.add(
      cx,
      cz,
      2 * (half + r + pad),
      2 * (r + pad),
      a,
      -effectiveOutline,
      enemy ? (isBoss ? 2 : 1) : -1,
      stage === 0 ? progress : -1,
      sector ? v : 0,
      r,
      half,
    );
  }

  return {
    update(rows: Float32Array, dt: number, preview = false, previewTime = 0) {
      load += (dt - load) * 0.06;
      focus = preview || !prefs.ultimate ? 0 : Math.max(0, focus - dt * 3);
      uniforms.clock.value = preview ? previewTime : uniforms.clock.value + dt;
      artUniforms.glow.value = prefs.bloom;
      uniforms.debugHitboxes.value = isDebugHitboxes() ? 1 : 0;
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
      uniforms.dpr.value = renderer.getPixelRatio();
      uniforms.debugHitboxes.value = isDebugHitboxes() ? 1 : 0;
      const clear = renderer.autoClear;
      renderer.autoClear = false;
      renderer.render(scene, cam);
      renderer.autoClear = clear;
    },
    reset() {
      pool.push(...impacts);
      impacts.length = 0;
      focus = 0;
    },
    dispose() {
      for (const b of batches) b.dispose();
      atlas.dispose();
      cinematic.geometry.dispose();
      (cinematic.material as T.Material).dispose();
    },
  };
}
