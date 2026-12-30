import {moveRenderer} from "./moveRenderer";
import {vfxSettings as prefs} from "./vfxSettings";
import * as T from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { effects, type DamagePopup } from "./effects";
import { actor, texture, spirit, egg, pickup, noise } from "./art";
import db from "../../../content/data/vale.json";

export interface FrameBuffers {
  player: Float32Array;
  enemies: Float32Array;
  bullets: Float32Array;
  drops: Float32Array;
  hazards: Float32Array;
  moves:Float32Array;
  paused?:boolean;
  fx: Float32Array;
}

const water = new T.ShaderMaterial({
  uniforms: { time: { value: 0 }, light: { value: 1 } },
  vertexShader: `varying vec2 p;void main(){vec4 v=modelMatrix*instanceMatrix*vec4(position,1.);p=v.xz;gl_Position=projectionMatrix*viewMatrix*v;}`,
  fragmentShader: `varying vec2 p;uniform float time,light;
 float wave(vec2 a){return fract(sin(dot(floor(a),vec2(41.1,73.2)))*4387.);}
 void main(){vec2 q=floor(p*24.)/24.;float f=wave(q*vec2(4.,16.)+vec2(time*.8,0.))+.65*wave(q*vec2(3.,8.)-vec2(time*.6,0.));
 vec3 c=mix(vec3(.018,.26,.36),vec3(.08,.64,.64),f*.55);
 if(f>1.44)c+=vec3(.65,.75,.66);gl_FragColor=vec4(c*light,1.);}`,
});

const tilt = new ShaderPass({
  uniforms: { tDiffuse: { value: null } },
  vertexShader: `varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `uniform sampler2D tDiffuse;varying vec2 u;
void main(){float k=smoothstep(.26,.54,abs(u.y-.51));vec4 c=texture2D(tDiffuse,u);
for(int i=0;i<10;i++){float t=float(i)*2.4;c+=texture2D(tDiffuse,u+k*.00055*float(i)*vec2(.6*cos(t),sin(t)));}
gl_FragColor=c/11.*(1.07-.58*dot(u-.5,u-.5));}`,
});

const ENEMY_POOL = 144;
const DROP_POOL = 180;

export interface OverlayEnemy {
  uid: number;
  x: number;
  y: number;
  shield: number;
  weakMask: number;
  broken: boolean;
  boss: boolean;
}

export interface OverlayWaypoint {
  kind: "shrine" | "treasure";
  x: number;
  y: number;
  onScreen: boolean;
  progress: number;
  elem: number;
}

export interface WorldOverlay {
  enemies: OverlayEnemy[];
  waypoints: OverlayWaypoint[];
}

export function world(
  canvas: HTMLCanvasElement,
  step: (dt: number) => FrameBuffers,
  onPopup: (sx: number, sy: number, popup: DamagePopup) => void,
  onOverlay?: (data: WorldOverlay) => void,
  suspended?: () => boolean,
) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: "high-performance",
  });
  renderer.info.autoReset = false;
  const scene = new T.Scene();
  const cam = new T.PerspectiveCamera(32, 1, 0.1, 80);
  const sun = new T.DirectionalLight(0xffe1ad, 2);
  const sky = new T.HemisphereLight(0xfff7ed, 0xd0a2a0, 1.7);
  scene.add(sun, sky, sun.target);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -16,
    right: 16,
    bottom: -16,
    top: 16,
    far: 65,
  });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  const fog = new T.FogExp2(0xffebba, 0.014);
  scene.fog = fog;
  scene.background = fog.color;

  const comp = new EffectComposer(renderer);
  const bloom = new UnrealBloomPass(new T.Vector2(512, 256), 0.32, 0.3, 1);
  comp.addPass(new RenderPass(scene, cam));
  comp.addPass(bloom);
  comp.addPass(tilt);
  comp.addPass(new OutputPass());

  const plane = new T.PlaneGeometry();
  const box = new T.BoxGeometry();
  const mats = new Map<string, T.MeshLambertMaterial>();

  function mat(key: string, source?: () => HTMLCanvasElement, clone = false) {
    if (!clone && mats.has(key)) return mats.get(key)!;
    let map: T.CanvasTexture | null = null;
    if (!key.startsWith("#")) {
      map = new T.CanvasTexture(source ? source() : texture(key));
      map.colorSpace = T.SRGBColorSpace;
      map.magFilter = map.minFilter = T.NearestFilter;
      map.generateMipmaps = false;
    }
    const m = new T.MeshLambertMaterial({
      map,
      color: map ? "white" : key,
      side: T.FrontSide,
      alphaTest: 0.5,
    });
    if (key === "#ffbc53") m.emissive.set(0xff9126).multiplyScalar(3);
    if (!clone) mats.set(key, m);
    return m;
  }

  function spiritMat(species: number, flip: boolean, evo = 0, shiny = false) {
    const k = `mon:${species}:${flip ? 1 : 0}:${evo}:${shiny ? 1 : 0}`;
    return mat(k, () => spirit(species, flip, evo, shiny));
  }

  const fxDirector = effects(scene);
  const moves=moveRenderer(scene);
  moves.prewarm(renderer, cam);

  const shadowGeo = new T.CircleGeometry(0.37, 16);
  const shadowMat = new T.MeshBasicMaterial({
    color: 0x202539,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });

  // Hub hero + companion + Wild active spirit
  const hero = new T.Mesh(
    plane,
    mat("@", () => actor("@")),
  );
  hero.renderOrder = 5;
  hero.castShadow = true;
  hero.rotation.x = -0.28;
  hero.scale.set(1.1, 1.3, 1);
  scene.add(hero);

  const heroShadow = new T.Mesh(shadowGeo, shadowMat);
  heroShadow.rotation.x = -Math.PI / 2;
  scene.add(heroShadow);

  const companion = new T.Mesh(plane, spiritMat(0, false, 0));
  companion.renderOrder = 5;
  companion.castShadow = true;
  companion.rotation.x = -0.28;
  companion.scale.set(0.95, 0.95, 1);
  companion.visible = false;
  scene.add(companion);

  const companionShadow = new T.Mesh(shadowGeo, shadowMat);
  companionShadow.rotation.x = -Math.PI / 2;
  companionShadow.scale.setScalar(0.8);
  companionShadow.visible = false;
  scene.add(companionShadow);

  const activeSprite = new T.Mesh(
    plane,
    new T.MeshLambertMaterial({
      side: T.FrontSide,
      alphaTest: 0.45,
      transparent: true,
    }),
  );
  activeSprite.renderOrder = 6;
  activeSprite.castShadow = true;
  activeSprite.rotation.x = -0.28;
  activeSprite.scale.setScalar(1.3);
  activeSprite.visible = false;
  scene.add(activeSprite);

  const activeRingMat = new T.MeshBasicMaterial({
    color: 0xffda86,
    transparent: true,
    opacity: 0.78,
    side: T.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });
  const activeRing = new T.Mesh(new T.RingGeometry(0.34, 0.44, 24), activeRingMat);
  activeRing.rotation.x = -Math.PI / 2;
  activeRing.renderOrder = 3;
  activeRing.visible = false;
  scene.add(activeRing);

  const afterimages = Array.from({ length: 4 }, () => {
    const m = new T.MeshBasicMaterial({
      color: 0xfff3b0,
      transparent: true,
      opacity: 0,
      side: T.FrontSide,
      depthWrite: false,
      alphaTest: 0.25,
      toneMapped: false,
    });
    const mesh = new T.Mesh(plane, m);
    mesh.renderOrder = 4;
    mesh.rotation.x = -0.28;
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, mat: m, life: 0, maxLife: 0.22 };
  });

  const shieldRing = new T.Mesh(
    new T.RingGeometry(0.56, 0.68, 24),
    new T.MeshBasicMaterial({
      color: 0x6eeeff,
      transparent: true,
      opacity: 0.65,
      side: T.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  shieldRing.rotation.x = -Math.PI / 2;
  shieldRing.renderOrder = 4;
  shieldRing.visible = false;
  scene.add(shieldRing);

  const pickupRing = new T.Mesh(
    new T.RingGeometry(0.94, 1.0, 40),
    new T.MeshBasicMaterial({
      color: 0xffe48f,
      transparent: true,
      opacity: 0.14,
      side: T.DoubleSide,
      depthWrite: false,
    }),
  );
  pickupRing.rotation.x = -Math.PI / 2;
  pickupRing.renderOrder = 1;
  pickupRing.visible = false;
  scene.add(pickupRing);

  // Enemy sprite pool
  const hpBgGeo = new T.PlaneGeometry(0.9, 0.12);
  const hpFillGeo = new T.PlaneGeometry(0.84, 0.08);
  const hpBgMat = new T.MeshBasicMaterial({
    color: 0x16202a,
    transparent: true,
    opacity: 0.85,
    depthTest: false,
  });
  const enemyPool = Array.from({ length: ENEMY_POOL }, () => {
    const spriteMat = new T.MeshLambertMaterial({
      side: T.FrontSide,
      alphaTest: 0.5,
    });
    const sprite = new T.Mesh(plane, spriteMat);
    sprite.renderOrder = 5;
    sprite.castShadow = true;
    sprite.rotation.x = -0.28;
    sprite.visible = false;

    const shadow = new T.Mesh(shadowGeo, shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.visible = false;

    const ringMat = new T.MeshBasicMaterial({
      color: 0xff5a6e,
      transparent: true,
      opacity: 0.5,
      side: T.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
    const ring = new T.Mesh(new T.RingGeometry(0.36, 0.45, 20), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.renderOrder = 2;
    ring.visible = false;

    const hpBg = new T.Mesh(hpBgGeo, hpBgMat);
    hpBg.renderOrder = 13;
    hpBg.visible = false;
    const hpFillMat = new T.MeshBasicMaterial({
      color: 0xff6266,
      depthTest: false,
      toneMapped: false,
    });
    const hpFill = new T.Mesh(hpFillGeo, hpFillMat);
    hpFill.renderOrder = 14;
    hpFill.visible = false;

    scene.add(sprite, shadow, ring, hpBg, hpFill);
    return { sprite, spriteMat, shadow, ring, ringMat, hpBg, hpFill, hpFillMat };
  });

  // Non-interactive silhouettes use a separate pool, without target rings or HP bars.
  const echoes = Array.from({ length: 16 }, () => {
    const mesh = new T.Mesh(plane, new T.MeshBasicMaterial({
      transparent: true, depthWrite: false, opacity: 0.58, color: 0xb98aff,
      map: spiritMat(20, false).map,
    }));
    mesh.rotation.x = -0.28;
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  });
  const familiars = Array.from({ length: 12 }, () => {
    const mesh = new T.Mesh(plane, spiritMat(10, false));
    mesh.rotation.x = -0.28;
    mesh.scale.setScalar(0.76);
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  });

  // Drop sprite pool
  const dropRingGeo = new T.RingGeometry(0.28, 0.37, 16);
  const dropPool = Array.from({ length: DROP_POOL }, () => {
    const sprite = new T.Mesh(plane, mat("#ffffff"));
    sprite.renderOrder = 4;
    sprite.rotation.x = -0.28;
    sprite.visible = false;

    const shadow = new T.Mesh(shadowGeo, shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.scale.setScalar(0.5);
    shadow.visible = false;

    const ringMat = new T.MeshBasicMaterial({
      color: 0xffe478,
      transparent: true,
      opacity: 0.72,
      side: T.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
    const ring = new T.Mesh(dropRingGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.renderOrder = 2;
    ring.visible = false;

    scene.add(sprite, shadow, ring);
    return { sprite, shadow, ring, ringMat };
  });

  const terrain = new T.Group();
  scene.add(terrain);
  const groves: { mesh: T.InstancedMesh; trees: T.Matrix4[] }[] = [];
  let clipped = "";

  function clearSight(x: number, z: number, wild: boolean) {
    const key = `${Math.round(x * 2)}:${Math.round(z * 2)}:${wild ? 1 : 0}`;
    if (key === clipped) return;
    clipped = key;
    for (const { mesh, trees } of groves) {
      trees.forEach((matrix, i) => {
        const tx = matrix.elements[12];
        const tz = matrix.elements[14];
        if (
          tz >= z - 0.3 &&
          tz - z < (wild ? 4.8 : 3.8) &&
          Math.abs(tx - x) < (wild ? 2.6 : 1.6)
        ) {
          const reduced = matrix.clone().scale(new T.Vector3(0.28, 0.28, 0.28));
          reduced.elements[13] -= matrix.elements[0] * 0.32;
          mesh.setMatrixAt(i, reduced);
        } else {
          mesh.setMatrixAt(i, matrix);
        }
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  let current = -1;
  let q = 1;
  let lost = false;
  const lamps = Array.from(
    { length: 6 },
    () => new T.PointLight(0xff9939, 2, 4.5),
  );
  scene.add(...lamps);

  function height(_x: number, _z: number) {
    return 0;
  }

  function build(map: number) {
    current = map;
    groves.length = 0;
    clipped = "";
    for (const m of terrain.children) (m as T.InstancedMesh).dispose();
    terrain.clear();
    lamps.forEach((l) => l.position.set(0, -100, 0));
    const batches = new Map<string, T.Matrix4[]>();
    const rand = noise(map);
    function block(
      key: string,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      a = 0,
    ) {
      const k = (d ? "b" : "p") + key + (map === 2 ? `:${Math.floor(x/20)},${Math.floor(z/20)}` : "");
      if (!batches.has(k)) batches.set(k, []);
      const m = new T.Matrix4().makeRotationX(a);
      m.scale(new T.Vector3(w, h, d || 1));
      m.setPosition(x, y, z);
      batches.get(k)!.push(m);
    }
    const rows = db.maps[map].rows;
    let lamp = 0;
    for (let z = -7; z < rows.length + 7; z++)
      for (let x = -8; x < rows[0].length + 8; x++) {
        const c = rows[z]?.[x] ?? (map === 1 ? " " : "T");
        if (c === " ") continue;
        const y = height(x, z);
        const bridge = map === 2 && (x === 17 || x === 18) && c === "=";
        if (c === "~") {
          block("water", x, -0.12, z, 1, 0.02, 1);
          continue;
        }
        if (
          rows[z - 1]?.[x] === "~" ||
          rows[z + 1]?.[x] === "~" ||
          rows[z]?.[x - 1] === "~" ||
          rows[z]?.[x + 1] === "~"
        ) {
          block("brick", x, y - 0.601, z, 1, 1.2, 1);
        }
        block(
          map === 1 || bridge
            ? "floor"
            : c === "=" || c === "s"
              ? "road" + ((x + z * 3 + 64) % 4)
              : "grass" + ((x * 5 + z + 96) % 4),
          x,
          y,
          z,
          1,
          1,
          0,
          -Math.PI / 2,
        );
        if (bridge) {
          if (rows[z - 1]?.[x] === "~") {
            block("#784633", x, y + 0.24, z - 0.46, 1, 0.07, 0.08);
            block("#593339", x - 0.4, y + 0.15, z - 0.46, 0.1, 0.45, 0.1);
          }
          if (rows[z + 1]?.[x] === "~") {
            block("#784633", x, y + 0.24, z + 0.46, 1, 0.07, 0.08);
            block("#593339", x - 0.4, y + 0.15, z + 0.46, 0.1, 0.45, 0.1);
          }
        }
        if (c === "T") {
          const h = 2.45 + rand() * 1.3;
          block(
            rand() < 0.14 ? "gold" : "tree",
            x + rand() * 0.55 - 0.25,
            y + h * 0.46,
            z,
            h,
            h,
            0,
            -0.26,
          );
        }
        if (c === "." && map !== 1 && rand() < 0.55) {
          block("flowers", x, y + 0.3, z, 0.9, 0.72, 0, -0.28);
        }
        if (c === "g") {
          for (const s of [-0.28, 0.1, 0.35]) {
            block("bush", x, y + 0.42, z + s, 1, 0.95, 0, -0.22);
          }
        }
        if ("PMNRW".includes(c)) {
          mat(c, () => (c === "W" ? spirit(5) : actor(c)));
          block(c, x, y + 0.61, z, 1.08, 1.27, 0, -0.28);
        }
        if (c === "i") {
          block("#563339", x, y + 0.82, z, 0.09, 1.7, 0.09);
          block("#ffbc53", x, y + 1.53, z, 0.27, 0.37, 0.27);
          for (const a of [1.31, 1.75]) {
            block("#423144", x, y + a, z, 0.39, 0.09, 0.39);
          }
          block("#a5653d", x, y + 0.15, z, 0.29, 0.32, 0.29);
          if (lamp < lamps.length) {
            lamps[lamp++].position.set(x, y + 1.52, z + 0.2);
          }
        }
        if (c === "H" || c === "L") {
          const roof = c === "L" ? "roof" : "blue";
          block("wall", x, 1, z - 0.58, 3, 2, 2);
          for (const side of [-1, 1]) {
            block(
              roof,
              x,
              2.44,
              z - 0.58 + side * 0.66,
              3.6,
              0.22,
              1.72,
              side * 0.59,
            );
            block("#653437", x, 1.95, z - 0.58 + side * 1.37, 3.65, 0.17, 0.17);
            block("#724134", x + side * 1.4, 1, z + 0.45, 0.15, 2, 0.14);
            block("#533142", x + side * 0.94, 1, z + 0.46, 0.67, 0.91, 0.12);
            block("#ffbc53", x + side * 0.94, 1, z + 0.54, 0.5, 0.68, 0.06);
            for (const j of [0, 1]) {
              block(
                "#7d4732",
                x + side * 0.94,
                1,
                z + 0.58,
                j ? 0.05 : 0.58,
                j ? 0.8 : 0.06,
                0.05,
              );
            }
            block("floor", x + side * 0.94, 0.51, z + 0.61, 0.8, 0.13, 0.25);
            block("flowers", x + side * 0.94, 0.76, z + 0.7, 0.8, 0.72, 0);
          }
          block("#694139", x + 1, 3.29, z - 0.96, 0.56, 0.12, 0.56);
          block("brick", x + 1, 2.68, z - 0.96, 0.43, 1.23, 0.45);
          block("#482938", x, 0.73, z + 0.47, 1, 1.5, 0.12);
          block("floor", x, 0.68, z + 0.56, 0.76, 1.32, 0.08);
          block("#ffbc53", x + 0.22, 0.75, z + 0.64, 0.1, 0.1, 0.1);
          block("#613541", x, 2.96, z - 0.58, 3.69, 0.16, 0.24);
          if (c === "L") {
            block("#84442c", x, 1.8, z + 0.91, 0.72, 0.66, 0.24);
            block("#ffbc53", x, 1.8, z + 1.05, 0.16, 0.52, 0.08);
            block("#ffbc53", x, 1.8, z + 1.05, 0.52, 0.16, 0.08);
          }
        }
        if (map === 1 && (c === "#" || c === "B")) {
          block("floor", x, 0.75, z, 1, z === 7 ? 0.25 : 1.5, 1);
          if (c === "B") {
            for (let j = 0; j < 9; j++) {
              block(
                ["#4fa293", "#9d3835", "#d3924b"][j % 3],
                x - 0.4 + j * 0.1,
                1.68,
                z,
                0.09,
                0.35,
                0.32,
              );
            }
          }
        }
      }
    for (const [k, list] of batches) {
      const name = k.slice(1).split(":")[0];
      const m = new T.InstancedMesh(
        k[0] === "b" ? box : plane,
        name === "water" ? water : mat(name),
        list.length,
      );
      list.reverse().forEach((v, i) => m.setMatrixAt(i, v));
      m.receiveShadow = true;
      m.castShadow =
        !/^(grass|road)/.test(name) &&
        !["water", "flowers", "brick"].includes(name);
      if (name === "tree" || name === "gold") {
        groves.push({ mesh: m, trees: list });
      }
      m.name = name;
      terrain.add(m);
    }
  }

  const dustGeo = new T.BufferGeometry();
  const rand = noise(4);
  dustGeo.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      Array.from({ length: 1200 }, (_, i) =>
        i % 3 === 1 ? rand() * 4 : rand() * 28 - 14,
      ),
      3,
    ),
  );
  const dust = new T.Points(
    dustGeo,
    new T.PointsMaterial({
      color: 0xffef94,
      size: 0.045,
      transparent: true,
      opacity: 0.83,
    }),
  );
  scene.add(dust);

  function resize() {
    cam.aspect = innerWidth / innerHeight;
    cam.updateProjectionMatrix();
    const scale =
      software && q === 0
        ? Math.min(1, 720 / innerWidth)
        : Math.min(devicePixelRatio, [1, 1.5, 2][q]);
    renderer.setPixelRatio(scale);
    renderer.setSize(innerWidth, innerHeight, false);
    comp.setPixelRatio(scale);
    comp.setSize(innerWidth, innerHeight);
  }

  function quality(n: number) {
    q = n;
    fxDirector.setQuality(n);
    renderer.shadowMap.enabled = n > 0;
    renderer.shadowMap.type = n === 2 ? T.PCFSoftShadowMap : T.PCFShadowMap;
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
    sun.shadow.mapSize.setScalar(n === 2 ? 2048 : 1024);
    dustGeo.setDrawRange(0, [25, 190, 400][n]);
    resize();
  }

  const gl = renderer.getContext();
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const software =
    !!info &&
    /swiftshader|llvmpipe/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
  quality(software ? 0 : 1);

  window.addEventListener("resize", resize);
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    lost = true;
  });
  canvas.addEventListener("webglcontextrestored", () => {
    lost = false;
    current = -1;
    moves.reset();
    quality(q);
  });

  const projVec = new T.Vector3();
  function project(x: number, z: number, y = 1.0): [number, number] {
    projVec.set(x, y, z).project(cam);
    return [
      (projVec.x * 0.5 + 0.5) * innerWidth,
      (-projVec.y * 0.5 + 0.5) * innerHeight,
    ];
  }

  let last = 0;
  let flash = 0;
  let trauma = 0;
  let frames = 0;
  let start = 0;
  let stats = "";
  let camX = 9;
  let camZ = 8;
  let compX = 8.2;
  let compZ = 8.0;
  let lastFlip = false;
  let titleCam = false;
  let afterIdx = 0;
  let afterCd = 0;
  let dustCd = 0;
  let statusCd = 0;

  function addTrauma(amount: number) {
    trauma = Math.max(trauma, Math.min(0.8, amount));
  }

  function tick(t: number) {
    requestAnimationFrame(tick);
    // The guide renders its own scene. Exclude its clock from gameplay and FPS.
    if (suspended?.()) {
      last = 0;
      start = t;
      frames = 0;
      return;
    }
    if (lost || document.hidden || (software && t - last < 55)) return;
    const dt = last ? Math.min(0.05, (t - last) / 1000) : 0.016;
    last = t;

    const bufs = step(dt);
    const p = bufs.player;
    const px = p[0];
    const pz = p[1];
    const face = Math.floor(p[2]);
    const moving = p[3] > 0.5;
    const minutes = p[4];
    const map = Math.floor(p[5]);
    const activeSpecies = Math.floor(p[6]);
    const invuln = p[7];
    const pickupRadius = p[11];
    const hitFlash = p[14];
    const activeEvo = Math.floor(p[16] || 0);
    const resonance = p[17] || 0;
    const shieldHp = p[19] || 0;
    const dashT = p[20] || 0;
    const castPulse = p[21] || 0;
    const dashDx = p[22] || 0;
    const dashDy = p[23] || 0;
    const activeShiny = (p[24] || 0) > 0.5;
    const wild = map === 2;

    if (hitFlash > 0.5) {
      flash = Math.max(flash, hitFlash);
      addTrauma(0.35);
    }

    if (map !== current) {
      moves.reset();
      build(map);
      camX = px;
      camZ = pz;
      compX = px - 0.9;
      compZ = pz;
    }

    clearSight(px, pz, wild);

    if (face === 1) lastFlip = true;
    else if (face === 2) lastFlip = false;

    const walkStep = moving ? (Math.floor(t / 100) % 2) + 1 : 0;
    const bob = moving ? Math.abs(Math.sin(t * 0.013)) * 0.09 : Math.sin(t * 0.004) * 0.03;

    if (wild && activeSpecies >= 0) {
      hero.visible = false;
      companion.visible = false;
      companionShadow.visible = false;
      activeSprite.visible = true;
      activeRing.visible = true;
      pickupRing.visible = true;
      shieldRing.visible = shieldHp > 0.1;
      heroShadow.visible = true;

      const sMat = activeSprite.material as T.MeshLambertMaterial;
      const texMat = spiritMat(activeSpecies, lastFlip, activeEvo, activeShiny);
      if (sMat.map !== texMat.map) {
        sMat.map = texMat.map;
        sMat.needsUpdate = true;
      }
      const blinking = invuln > 0 && Math.floor(t / 75) % 2 === 0;
      const baseSc = 1.38 + activeEvo * 0.14;
      const walkSquash = moving ? Math.sin(t * 0.026) * 0.075 : Math.sin(t * 0.006) * 0.032;
      const dashStretch = dashT > 0.01 ? 0.24 : 0;
      const castPop = castPulse * 0.14;
      const sx = baseSc * (1 + walkSquash + dashStretch + castPop * 0.7);
      const sy = baseSc * (1 - walkSquash - dashStretch * 0.55 + castPop);
      activeSprite.visible = true;
      activeSprite.scale.set(sx, sy, 1);
      activeSprite.rotation.z =
        dashT > 0.01 ? -dashDx * 0.26 : moving ? (lastFlip ? 0.07 : -0.07) * Math.abs(Math.sin(t * 0.013)) : 0;
      sMat.opacity = blinking ? 0.55 : 1.0;
      const shinyGlow = activeShiny ? 0.2 + 0.15 * Math.sin(t * 0.008) : 0;
      sMat.color.set(0xffffff);
      sMat.emissive
        .set(
          hitFlash > 0.1
            ? 0xffffff
            : dashT > 0.01
              ? 0xffe896
              : blinking
                ? 0xffd578
                : activeShiny
                  ? 0xfff3a8
                  : 0x000000,
        )
        .multiplyScalar(
          hitFlash > 0.1 ? hitFlash * 2.5 : dashT > 0.01 ? 0.7 : blinking ? 0.55 : shinyGlow,
        );
      activeSprite.position.set(px, 0.68 + activeEvo * 0.06 + bob + dashT * 0.15, pz);
      heroShadow.position.set(px, 0.03, pz + 0.08);
      heroShadow.scale.setScalar(1.05 + activeEvo * 0.1);

      // Dash afterimages & wind streaks
      afterCd = Math.max(0, afterCd - dt);
      if (dashT > 0.02 && afterCd <= 0) {
        afterCd = 0.04;
        const ghost = afterimages[afterIdx++ % afterimages.length];
        ghost.mat.map = texMat.map;
        ghost.mat.color.set(dashDy < 0 ? 0xaef6ff : 0xfff0a3);
        ghost.mat.opacity = 0.62;
        ghost.mat.needsUpdate = true;
        ghost.mesh.scale.set(sx, sy, 1);
        ghost.mesh.rotation.z = activeSprite.rotation.z;
        ghost.mesh.position.set(px, 0.68 + activeEvo * 0.06 + bob, pz - 0.02);
        ghost.mesh.visible = true;
        ghost.life = ghost.maxLife;
        fxDirector.emitAmbient(px, pz, 1, "#fff6c2");
      }

      // Footstep dust puffs when running
      dustCd = Math.max(0, dustCd - dt);
      if (moving && dashT <= 0.01 && dustCd <= 0) {
        dustCd = 0.17;
        fxDirector.emitAmbient(px, pz + 0.12, 0);
      }

      activeRing.position.set(px, 0.035, pz);
      if (resonance >= 1.0) {
        activeRingMat.color.set(0xfff07a).multiplyScalar(1.4);
        activeRing.scale.setScalar(1.25 + Math.sin(t * 0.012) * 0.16);
      } else {
        activeRingMat.color.set(0xffda86);
        activeRing.scale.setScalar(1.0 + activeEvo * 0.1);
      }
      if (shieldRing.visible) {
        shieldRing.position.set(px, 0.045, pz);
        shieldRing.scale.setScalar(1.05 + Math.sin(t * 0.009) * 0.06);
      }
      pickupRing.position.set(px, 0.025, pz);
      pickupRing.scale.setScalar(Math.max(1.0, pickupRadius));
    } else {
      hero.visible = true;
      activeSprite.visible = false;
      activeSprite.rotation.z = 0;
      activeRing.visible = false;
      pickupRing.visible = false;
      shieldRing.visible = false;
      heroShadow.visible = true;

      hero.position.set(px, 0.64, pz);
      hero.material = mat("@" + face + walkStep, () => actor("@", face, walkStep));
      heroShadow.position.set(px, 0.03, pz + 0.06);
      heroShadow.scale.setScalar(1.0);

      if (activeSpecies >= 0) {
        companion.visible = true;
        companionShadow.visible = true;
        const dx = px - compX;
        const dz = pz - compZ;
        const d = Math.hypot(dx, dz);
        if (d > 0.95) {
          compX += (dx / d) * (d - 0.95) * (1 - Math.exp(-8 * dt));
          compZ += (dz / d) * (d - 0.95) * (1 - Math.exp(-8 * dt));
        }
        companion.material = spiritMat(activeSpecies, dx < -0.05, activeEvo, activeShiny);
        companion.scale.setScalar(1.05 + activeEvo * 0.12);
        companion.position.set(compX, 0.56 + Math.sin(t * 0.005) * 0.04, compZ);
        companionShadow.position.set(compX, 0.03, compZ + 0.08);
      } else {
        companion.visible = false;
        companionShadow.visible = false;
      }
    }

    // Decay dash afterimages
    for (const ghost of afterimages) {
      if (ghost.life > 0) {
        ghost.life = Math.max(0, ghost.life - dt);
        if (ghost.life <= 0) {
          ghost.mesh.visible = false;
        } else {
          ghost.mat.opacity = 0.58 * (ghost.life / ghost.maxLife);
        }
      }
    }

    // Update Enemies pool (stride 15)
    statusCd -= dt;
    const emitStatus = statusCd <= 0;
    if (emitStatus) statusCd = 0.14;

    const projVec = new T.Vector3();
    const overlayEnemies: OverlayEnemy[] = [];
    const overlayWaypoints: OverlayWaypoint[] = [];
    const vw = canvas.clientWidth || window.innerWidth;
    const vh = canvas.clientHeight || window.innerHeight;
    const projectPt = (wx: number, wy: number, wz: number) => {
      projVec.set(wx, wy, wz).project(cam);
      const sx = (projVec.x * 0.5 + 0.5) * vw;
      const sy = (-projVec.y * 0.5 + 0.5) * vh;
      const onScreen = projVec.z <= 1 && sx >= 16 && sx <= vw - 16 && sy >= 16 && sy <= vh - 16;
      return { sx, sy, onScreen };
    };

    let echoCount = 0;
    let familiarCount = 0;
    for (let j = 0; j < bufs.hazards.length && familiarCount < familiars.length; j += 7) {
      if (bufs.hazards[j] !== 10) continue;
      const pet = familiars[familiarCount++];
      pet.position.set(bufs.hazards[j+2], 0.45 + 0.06 * Math.sin(t * 0.009 + j), bufs.hazards[j+3]);
      pet.visible = true;
    }
    for (; familiarCount < familiars.length; familiarCount++) familiars[familiarCount].visible = false;
    const enemies = bufs.enemies;
    let ei = 0;
    for (let i = 0; i + 14 < enemies.length && ei < ENEMY_POOL; i += 15) {
      const uid = Math.floor(enemies[i]);
      const sp = Math.floor(enemies[i + 1]);
      const ex = enemies[i + 2];
      const ez = enemies[i + 3];
      const hpRatio = enemies[i + 4];
      const flags = Math.floor(enemies[i + 5]);
      const state = Math.floor(enemies[i + 6]);
      const eFlash = enemies[i + 8];
      const eFace = enemies[i + 9];
      const shield = Math.floor(enemies[i + 12]);
      const weakMask = Math.floor(enemies[i + 13]);
      const extra = Math.floor(enemies[i + 14]);
      const broken = extra === 1;
      const treasure = extra === 2;
      const elite = (flags & 1) !== 0;
      const boss = (flags & 2) !== 0;
      const frozen = (flags & 4) !== 0;
      const enraged = (flags & 8) !== 0;
      const burned = (flags & 16) !== 0;
      const poisoned = (flags & 32) !== 0;
      const shocked = (flags & 64) !== 0;
      const wet = (flags & 128) !== 0;
      const swarm = (flags & 1024) !== 0;
      const sc = swarm ? 0.92 : (flags & 512) ? 0.68 : boss ? 2.2 : elite ? 1.55 : treasure ? 1.32 : 1.15;

      const slot = enemyPool[ei++];
      slot.sprite.castShadow = !swarm;
      const texMat = spiritMat(sp, eFace < 0, boss ? 2 : elite ? 1 : 0, treasure);
      if (slot.spriteMat.map !== texMat.map) {
        slot.spriteMat.map = texMat.map;
        slot.spriteMat.needsUpdate = true;
      }
      const windup = state === 1 && !frozen && !broken;
      const charging = state === 2 && !frozen && !broken;
      const jitter = windup ? Math.sin(t * 0.06) * 0.08 : broken ? Math.sin(t * 0.03 + i) * 0.05 : 0;
      const hop = frozen || broken ? 0 : Math.abs(Math.sin(t * (treasure ? 0.015 : 0.009) + i));
      const squashX = frozen
        ? 1.0
        : broken
          ? 1.12
          : windup
            ? 1.18
            : charging
              ? 1.24
              : 1 + Math.sin(t * 0.018 + i) * 0.06 + (eFlash > 0.1 ? 0.14 : 0);
      const squashY = frozen
        ? 1.0
        : broken
          ? 0.88
          : windup
            ? 0.84
            : charging
              ? 0.82
              : 1 - Math.sin(t * 0.018 + i) * 0.06 - (eFlash > 0.1 ? 0.12 : 0);

      const buried = sp === 16 && windup;
      if (sp === 20 && windup) {
        for (const side of [-1, 1]) {
          if (echoCount >= echoes.length) break;
          const echo = echoes[echoCount++];
          echo.visible = true;
          echo.position.set(ex + side * 1.25, 0.72, ez + Math.sin(t * 0.01) * 0.5);
          echo.scale.set(side * sc, sc, 1);
        }
      }
      slot.sprite.visible = !buried;
      slot.sprite.scale.set(sc * squashX, sc * squashY, 1);
      slot.sprite.rotation.z = broken
        ? Math.sin(t * 0.02 + i) * 0.14
        : charging
          ? eFace < 0
            ? 0.16
            : -0.16
          : 0;
      slot.sprite.position.set(
        ex + jitter + (eFlash > 0.15 ? -eFace * 0.08 : 0),
        sc * 0.52 * squashY + hop * (treasure ? 0.14 : 0.07),
        ez,
      );
      if (eFlash > 0.05) {
        slot.spriteMat.emissive.set(0xffffff).multiplyScalar(eFlash * 2.2);
      } else if (broken) {
        slot.spriteMat.emissive.set(0xffdf6b).multiplyScalar(0.65 + Math.sin(t * 0.02) * 0.25);
      } else if (treasure) {
        slot.spriteMat.emissive.set(0xffe066).multiplyScalar(0.8 + Math.sin(t * 0.016) * 0.35);
      } else if (frozen) {
        slot.spriteMat.emissive.set(0x52dcff).multiplyScalar(0.95);
      } else if (enraged) {
        slot.spriteMat.emissive.set(0xff2e63).multiplyScalar(0.55 + Math.sin(t * 0.015) * 0.25);
      } else if (windup) {
        slot.spriteMat.emissive.set(0xff6b35).multiplyScalar(0.85);
      } else if (boss) {
        slot.spriteMat.emissive.set(0x7a2b8f).multiplyScalar(0.35);
      } else {
        slot.spriteMat.emissive.set(0x000000);
      }

      if (emitStatus) {
        if (treasure) fxDirector.emitAmbient(ex, ez, 7);
        else if (burned) fxDirector.emitAmbient(ex, ez, 2);
        else if (poisoned) fxDirector.emitAmbient(ex, ez, 3);
        else if (shocked) fxDirector.emitAmbient(ex, ez, 4);
        else if (frozen) fxDirector.emitAmbient(ex, ez, 6);
        else if (wet) fxDirector.emitAmbient(ex, ez, 5);
      }

      slot.spriteMat.color.set(boss || elite || frozen || treasure || broken ? 0xffffff : 0xffe0e8);
      slot.shadow.visible = true;
      slot.shadow.position.set(ex, 0.025, ez + 0.08);
      slot.shadow.scale.setScalar(sc * 0.9);

      slot.ring.visible = !swarm;
      slot.ring.position.set(ex, 0.032, ez);
      slot.ring.scale.setScalar(
        treasure
          ? sc * (1.05 + Math.sin(t * 0.012) * 0.14)
          : boss || elite || windup || frozen || broken
            ? sc * 0.95
            : sc * 0.72,
      );
      slot.ringMat.opacity = treasure || boss || elite || windup || frozen || broken ? 0.72 : 0.36;
      slot.ringMat.color.set(
        treasure
          ? 0xffe46b
          : broken
            ? 0xffdf59
            : frozen
              ? 0x70efff
              : enraged
                ? 0xff295d
                : boss
                  ? 0xff4ad8
                  : windup
                    ? 0xff473b
                    : elite
                      ? 0xffb347
                      : 0xff475e,
      );

      if (buried) slot.ring.visible = slot.shadow.visible = false;
      if ((flags & 256) !== 0) {
        slot.ringMat.color.set(0xffd337);
        slot.ringMat.opacity = 1;
        if (emitStatus) fxDirector.emitAmbient(ex, ez, 7);
      }
      if (windup && sp === 17) {
        slot.ringMat.color.set(0x6dffff);
        slot.ring.position.set(ex + enemies[i+10]*0.45, 0.06, ez + enemies[i+11]*0.45);
      }
      if (windup && sp === 18) {
        slot.ringMat.color.set(0x94ff74);
        slot.ring.scale.setScalar(2 + 8 * ((t % 620) / 620));
        slot.ringMat.opacity = 0.25;
      }
      const showHp = !swarm && !buried && (sp === 20 || hpRatio < 0.999 || elite || boss || treasure) && hpRatio > 0;
      slot.hpBg.visible = slot.hpFill.visible = showHp;
      if (showHp) {
        const hy = sc * 1.08 + 0.14;
        slot.hpBg.position.set(ex, hy, ez + 0.05);
        slot.hpBg.scale.set(boss ? 1.8 : elite ? 1.2 : 0.85, 1, 1);
        const w = (boss ? 1.8 : elite ? 1.2 : 0.85) * Math.max(0.03, hpRatio);
        slot.hpFill.scale.set(w / 0.84, 1, 1);
        slot.hpFill.position.set(
          ex - ((boss ? 1.8 : elite ? 1.2 : 0.85) * 0.84 * (1 - hpRatio)) * 0.5,
          hy,
          ez + 0.06,
        );
        slot.hpFillMat.color.set(
          treasure ? 0xffe26a : broken ? 0xffd147 : enraged ? 0xff2e63 : boss ? 0xff52b8 : elite ? 0xffb647 : 0xff5e66,
        );
      }

      if (onOverlay && hpRatio > 0) {
        if ((shield > 0 || broken) && !boss && overlayEnemies.length < 12) {
          const p = projectPt(ex, sc * 1.18 + 0.34, ez);
          if (p.onScreen) {
            overlayEnemies.push({
              uid,
              x: p.sx,
              y: p.sy,
              shield,
              weakMask,
              broken,
              boss,
            });
          }
        }
        if (treasure) {
          const p = projectPt(ex, 0.8, ez);
          overlayWaypoints.push({
            kind: "treasure",
            x: Math.min(vw - 48, Math.max(48, p.sx)),
            y: Math.min(vh - 76, Math.max(66, p.sy)),
            onScreen: p.onScreen,
            progress: 0,
            elem: 7,
          });
        }
      }
    }
    for (; echoCount < echoes.length; echoCount++) echoes[echoCount].visible = false;
    for (; ei < ENEMY_POOL; ei++) {
      const s = enemyPool[ei];
      s.sprite.visible = s.shadow.visible = s.ring.visible = s.hpBg.visible = s.hpFill.visible = false;
    }

    if (onOverlay) {
      const haz = bufs.hazards;
      for (let i = 0; i + 6 < haz.length; i += 7) {
        if (Math.floor(haz[i]) === 9) {
          const p = projectPt(haz[i + 2], 1.2, haz[i + 3]);
          overlayWaypoints.push({
            kind: "shrine",
            x: Math.min(vw - 48, Math.max(48, p.sx)),
            y: Math.min(vh - 76, Math.max(66, p.sy)),
            onScreen: p.onScreen,
            progress: haz[i + 5],
            elem: Math.floor(haz[i + 1]),
          });
        }
      }
      onOverlay({ enemies: overlayEnemies, waypoints: overlayWaypoints });
    }

    // Update Drops pool (stride 6)
    const drops = bufs.drops;
    let di = 0;
    for (let i = 0; i + 5 < drops.length && di < DROP_POOL; i += 6) {
      const kind = Math.floor(drops[i]) as 0 | 1 | 2 | 3 | 4;
      const val = Math.floor(drops[i + 1]);
      const dx = drops[i + 2];
      const dz = drops[i + 3];
      const age = drops[i + 4];
      const tier = Math.floor(drops[i + 5]);

      const slot = dropPool[di++];
      slot.sprite.visible = true;
      slot.shadow.visible = true;
      if (kind === 1) {
        const sp = val % db.species.length;
        slot.sprite.material = mat(`egg:${sp}`, () => egg(sp));
        slot.sprite.scale.setScalar(0.78);
        slot.sprite.rotation.z = Math.sin(age * 6) * 0.16;
        slot.sprite.position.set(dx, 0.42 + Math.abs(Math.sin(age * 4)) * 0.1, dz);
        slot.ring.visible = true;
        slot.ring.position.set(dx, 0.032, dz);
        slot.ring.scale.setScalar(1.15 + Math.sin(age * 5) * 0.15);
        slot.ringMat.color.set(db.species[sp].color);
      } else {
        const sc = kind === 4 ? 0.85 : kind === 0 ? (tier > 0 ? 0.58 : 0.46) : 0.62;
        slot.sprite.material = mat(
          `drop:${kind}:${tier > 0 ? 1 : 0}`,
          () => pickup(kind, tier),
        );
        slot.sprite.scale.setScalar(sc);
        slot.sprite.rotation.z = kind === 4 ? Math.sin(age * 4) * 0.08 : 0;
        slot.sprite.position.set(dx, 0.34 + Math.sin(age * 5 + i) * 0.08, dz);
        slot.ring.visible = kind !== 0 || tier > 0;
        if (slot.ring.visible) {
          slot.ring.position.set(dx, 0.03, dz);
          slot.ring.scale.setScalar(kind === 4 ? 1.2 + Math.sin(age * 6) * 0.16 : 0.85);
          slot.ringMat.color.set(
            kind === 4 ? 0xffe066 : kind === 2 ? 0xff7085 : kind === 3 ? 0xffea75 : 0xc078ff,
          );
        }
      }
      slot.shadow.position.set(dx, 0.02, dz + 0.04);
    }
    for (; di < DROP_POOL; di++) {
      const s = dropPool[di];
      s.sprite.visible = s.shadow.visible = s.ring.visible = false;
    }

    // Update bullets, hazards, particles & emit damage popups
    const power = moves.update(bufs.moves, bufs.paused ? 0 : dt);
    bloom.enabled = prefs.bloom > 0.005;
    bloom.strength = prefs.bloom * 0.46;
    fxDirector.sync(
      bufs.bullets,
      bufs.hazards,
      bufs.fx,
      dt,
      (popup) => {
        if(!prefs.numbers && !popup.reaction)return;
        const [sx, sy] = project(popup.x, popup.y, popup.playerHit ? 1.35 : 1.15);
        onPopup(sx, sy, popup);
      },
      addTrauma, true,
    );

    // Lighting & atmosphere (preserved Lumen Vale HD-2D palette)
    const day = Math.max(0, Math.sin(((minutes - 360) * Math.PI) / 720));
    sun.position.set(
      px + Math.cos((minutes * Math.PI) / 720) * 11,
      8 + day * 8,
      pz + 6,
    );
    sun.target.position.set(px, 0, pz);
    sky.color.set(0x839cff).lerp(new T.Color(0xfff8e5), day);
    sky.intensity = 0.64 + day * 1.26;
    sun.color.set(0xff8747).lerp(new T.Color(0xffefd2), day);
    sun.intensity = day * 2.1;
    fog.color.set(0x30416e).lerp(new T.Color(0xffefc6), day);
    water.uniforms.time.value = t / 1000;
    water.uniforms.light.value = 0.25 + day * 0.8;
    dust.position.set(px + Math.sin(t * 0.0004), Math.sin(t * 0.001) * 0.24, pz);
    dust.rotation.y = t * 0.00004;

    // Smooth camera tracking + trauma-based squared shake & subtle FOV punch
    flash *= Math.exp(-dt * 8);
    trauma = Math.max(0, trauma - dt * 1.85);
    const shake = trauma * trauma * 0.42*prefs.shake;
    const targetFov = 32 - power*1.2 + trauma * trauma * 1.8*prefs.shake + (dashT > 0.01 ? 0.65 : 0);
    if (Math.abs(cam.fov - targetFov) > 0.02) {
      cam.fov += (targetFov - cam.fov) * (1 - Math.exp(-12 * dt));
      cam.updateProjectionMatrix();
    }
    camX += (px - camX) * (1 - Math.exp(-10 * dt));
    camZ += (pz - camZ) * (1 - Math.exp(-10 * dt));
    const swayX = titleCam ? Math.sin(t * 0.0004) * 1.45 : 0;
    const focus = new T.Vector3(
      camX + swayX,
      titleCam ? 0.8 : 0.55,
      camZ - (map === 1 ? 0 : wild ? 0.5 : 1.0),
    );
    const dist = map === 1 ? 12 : wild ? (cam.aspect < 1 ? 27 : 23.5) : 16.5;
    cam.position
      .copy(focus)
      .add(
        new T.Vector3(
          (flash * Math.sin(t * 0.1) * 0.14*prefs.shake) + shake * Math.sin(t * 0.13),
          dist * (titleCam ? 0.66 : wild ? 0.66 : 0.6) + shake * Math.cos(t * 0.17) * 0.5,
          dist * (wild ? 0.78 : 0.8),
        ),
      );
    cam.lookAt(focus);

    moves.setVisible(wild);
    renderer.info.reset();
    if (q) comp.render();
    else renderer.render(scene, cam);
    if(wild)moves.render(renderer,cam);

    if (++frames && t - start >= 1000) {
      stats =
        Math.round((frames * 1000) / (t - start)) +
        " FPS · " +
        renderer.info.render.calls +
        " draws · " +
        renderer.info.memory.textures +
        " textures";
      frames = 0;
      start = t;
    }
  }

  requestAnimationFrame(tick);
  return {
    initial: q,
    quality,
    hit: () => (flash = 1),
    setTitleCamera: (v: boolean) => {
      titleCam = v;
    },
    stats: () => stats,
  };
}
