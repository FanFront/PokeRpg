import * as T from "three";
import type { Strike } from "./pkg/game_wasm";
import db from "../../../content/data/vale.json";
import { palette } from "./i18n";

type Sprite = T.Mesh<T.PlaneGeometry, T.MeshLambertMaterial>;
type Action = {
  cue: Strike;
  enemy: boolean;
  speed: number;
  impact: () => void;
  end: () => void;
  elapsed: number;
  hit: boolean;
};
const tau = 2 * Math.PI;
const clamp = (n: number) => Math.min(1, Math.max(n, 0));
const wave = (v: number) => Math.sin(Math.PI * clamp(v));

// One reusable draw call for the pixel trails, arcs and impact particles.
export function effects(scene: T.Scene, left: Sprite, right: Sprite) {
  const particles = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      depthTest: false,
      depthWrite: false,
      transparent: true,
      side: T.DoubleSide,
      toneMapped: false,
    }),
    384,
  );
  particles.frustumCulled = false;
  particles.renderOrder = 12;
  particles.visible = false;
  scene.add(particles);
  const light = new T.PointLight(0xffffff, 0, 4);
  scene.add(light);
  const matrix = new T.Matrix4(),
    color = new T.Color(),
    point = new T.Vector3();
  let action: Action | undefined;
  function play(
    cue: Strike,
    enemy: boolean,
    speed: number,
    impact: () => void,
  ) {
    return new Promise<void>((end) => {
      action = { cue, enemy, speed, impact, end, elapsed: 0, hit: false };
    });
  }
  function update(dt: number) {
    if (!action) return;
    const a = action,
      { cue, enemy } = a;
    const source = enemy ? right : left,
      target = enemy ? left : right;
    const move = cue.skill,
      kind = +db.moves[move][1],
      hue = palette[kind];
    const dir = enemy ? -1 : 1,
      unit = source.scale.x / 2;
    const rush = move === 18 || move === 1;
    const duration = rush ? 0.82 : cue.boosted ? 1.44 : 1.12;
    const time = clamp(a.elapsed / duration);
    a.elapsed += Math.min(dt, 0.1) * a.speed;
    const charge = wave(time / 0.27),
      travel = clamp((time - 0.2) / 0.4),
      burst = clamp((time - 0.6) / 0.4);
    const aim = target.position.clone();
    if (cue.missed) aim.y += 1.35 * unit;
    const from = source.position.clone();
    source.position.x +=
      dir *
      unit *
      ((rush ? 1.36 : 0.33) * wave((time - 0.28) / 0.61) - charge * 0.22);
    source.position.y +=
      unit * wave((time - 0.26) / 0.57) * (rush ? 0.39 : 0.12);
    if (time >= 0.6 && !a.hit) {
      a.hit = true;
      a.impact();
    }
    if (cue.damage > 0) {
      target.position.x +=
        dir *
        unit *
        (0.37 * wave(burst * 1.5) +
          0.08 * Math.sin(burst * 35) * (burst > 0 ? 1 - burst : 0));
      target.position.y += unit * 0.22 * wave(burst);
      target.material.emissive.set(hue).multiplyScalar(2.4 * wave(burst * 3));
    }
    particles.visible = true;
    particles.count = 0;
    const size = unit * (cue.boosted ? 1.35 : 1);
    function pixel(
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      tint: string,
      angle = 0,
    ) {
      if (w < 0.004 || h < 0.004 || particles.count >= 384) return;
      matrix
        .makeRotationZ(angle)
        .scale(point.set(w * size, h * size, 1))
        .setPosition(x, y, z);
      const i = particles.count++;
      particles.setMatrixAt(i, matrix);
      particles.setColorAt(
        i,
        color.set(tint).multiplyScalar(tint === hue ? 1.3 : 1.7),
      );
    }
    function ring(p: T.Vector3, r: number, k: number, n = 32, flat = 1) {
      for (let i = 0; i < n; i++) {
        const angle = (i * tau) / n + time * 3;
        pixel(
          p.x + size * r * Math.cos(angle),
          p.y + size * r * Math.sin(angle) * flat,
          p.z,
          k,
          k,
          i % 4 ? hue : "#fff8d0",
        );
      }
    }
    ring(from, 1.03 - 0.7 * charge, charge * 0.083);
    const pos = from.clone().lerp(aim, travel);
    const arc =
      (kind === 4 ? 0.91 : kind === 0 ? 0.44 : 0.14) *
      Math.sin(travel * Math.PI);
    pos.y += size * arc;
    light.color.set(hue);
    light.position.copy(pos);
    light.position.z += 0.75;
    light.intensity = (cue.boosted ? 7 : 4) * wave(time);
    if (time > 0.16 && time < 0.66) {
      const strength = wave((time - 0.16) / 0.5) ** 0.45;
      if (kind === 3) {
        // Forked lightning. Thunder descends from above the target.
        for (let branch = 0; branch < 3; branch++)
          for (let i = 0; i < 52; i++) {
            const f = i / 52;
            if (f > travel * 1.6) continue;
            const kink =
              (Math.sin(Math.floor(f * 9) * 12 + Math.floor(time * 22)) * 0.16 +
                branch * 0.12 * Math.cos(f * 16)) *
              size;
            const v = from.clone().lerp(aim, f);
            if (move === 11) {
              v.x = aim.x + kink;
              v.y = aim.y + (1 - f) * 2.4 * size;
            } else v.y += kink;
            pixel(v.x, v.y, v.z, 0.092, 0.102, branch ? "#ffd331" : "#ffffd1");
          }
      } else if (kind === 2) {
        for (let i = 0; i < 45; i++) {
          const f = (i / 45) * travel,
            v = from.clone().lerp(aim, f),
            theta = f * 9 - time * 14;
          v.y += size * Math.sin(theta) * 0.24;
          pixel(
            v.x,
            v.y,
            v.z,
            0.11,
            0.064,
            i % 2 ? "#489c35" : hue,
            Math.cos(theta),
          );
          if (i % 4 === 0)
            pixel(
              v.x,
              v.y + 0.1 * size,
              v.z,
              0.21,
              0.1,
              move === 7 ? "#dca2ff" : "#c8ff65",
              theta,
            );
        }
      } else if (kind === 5 || kind === 1) {
        const loops = move === 5 || move === 17 ? 6 : 3;
        for (let j = 0; j < loops; j++) {
          const v = from.clone().lerp(aim, clamp(travel - j * 0.053));
          v.y += size * (j - (loops - 1) / 2) * 0.13;
          ring(
            v,
            (0.25 + j * 0.085) * strength,
            0.067,
            32,
            kind === 1 ? 0.65 : 0.31,
          );
        }
      } else if (kind === 7) {
        for (let i = 0; i < 7; i++) {
          const f = clamp(travel - i * 0.045),
            p = from.clone().lerp(aim, f);
          p.y += size * (move === 19 ? (1 - f) * 2 : Math.sin(f * 8) * 0.16);
          const k = strength * (1 - i / 8);
          for (let j = 0; j < 2; j++)
            pixel(
              p.x,
              p.y,
              p.z,
              0.68 * k,
              0.077 * k,
              j ? hue : "#fff9d4",
              time * 4 + j * 1.57,
            );
        }
      } else {
        // Fire streams, tumbling stones and ice shards share a ballistic path.
        for (let i = 0; i < 48; i++) {
          const f = clamp(travel - i * 0.008),
            p = from.clone().lerp(aim, f);
          const scale = 1 - i / 50,
            theta = i * 2.4 + time * 9;
          p.y +=
            size *
            (Math.sin(Math.PI * f) * (kind === 4 ? 0.91 : 0.44) +
              Math.sin(theta) * 0.16);
          p.x += size * Math.cos(theta) * 0.12;
          if (move === 2 || move === 14) {
            p.x = aim.x + size * Math.sin(i) * 0.5;
            p.y = aim.y + size * 2.5 * (1 - f);
          }
          if (move === 13) p.y = aim.y - size * 0.5 + wave(f) * size * 0.24;
          const w = scale * strength;
          pixel(
            p.x,
            p.y,
            p.z,
            w * (kind === 6 ? 0.115 : 0.24),
            w * (kind === 6 ? 0.49 : 0.22),
            i % 4 ? hue : kind === 4 ? "#854735" : "#fff4a8",
            kind === 6 ? -0.7 * dir : theta,
          );
        }
      }
    }
    if (burst > 0 && cue.damage) {
      ring(aim, 0.18 + burst * 1.12, (1 - burst) * 0.094, 44);
      for (let i = 0; i < (cue.critical || cue.boosted ? 64 : 34); i++) {
        const angle = i * 2.4,
          dist = size * (0.12 + Math.sqrt(burst) * (0.6 + (i % 6) * 0.19));
        pixel(
          aim.x + Math.cos(angle) * dist,
          aim.y + Math.sin(angle) * dist - size * burst * burst * 0.43,
          aim.z,
          0.25 * (1 - burst),
          0.067 * (1 - burst),
          i % 3 ? hue : "#ffffde",
          angle,
        );
      }
    }
    particles.instanceMatrix.needsUpdate = true;
    if (particles.instanceColor) particles.instanceColor.needsUpdate = true;
    if (time >= 1) {
      target.material.emissive.set(0);
      light.intensity = 0;
      particles.visible = false;
      action = undefined;
      a.end();
    }
  }
  return { play, update };
}
