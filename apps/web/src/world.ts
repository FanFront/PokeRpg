import {moveRenderer} from "./moveRenderer";
import {vfxSettings as prefs} from "./vfxSettings";
import * as T from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { effects, createCameraFeel, type DamagePopup } from "./effects";
import { actor, texture, tileImage, spirit, egg, pickup, noise } from "./art";
import {
  buildMapDataTexture,
  createCombatSpriteMaterial,
  createContactShadowTexture,
  createFoliageMaterial,
  createGlowTexture,
  createGodRayMaterial,
  createStone3DMaterial,
  createTerrainMaterial,
  createWaterMaterial,
  fbm2,
  type FoliageSharedUniforms,
  type GodRayUniforms,
  type TerrainUniforms,
  type WaterUniforms,
} from "./sceneShaders";
import { palette } from "./i18n";
import db from "../../../content/data/vale.json";

export interface PoiFrame {
  kind: "shrine" | "treasure" | "shard_cluster" | "cursed_obelisk" | "bounty_target" | "pact_shrine";
  x: number;
  y: number;
  progress: number;
  hp: number;
  max_hp: number;
  species: number | null;
  timer: number;
  elem: number;
}

export interface ExtractionFrame {
  x: number;
  y: number;
  timer: number;
  max_timer: number;
  progress: number;
  mult: number;
  bonus_preview: number;
}

export interface FrameBuffers {
  player: Float32Array;
  enemies: Float32Array;
  bullets: Float32Array;
  drops: Float32Array;
  hazards: Float32Array;
  moves:Float32Array;
  paused?:boolean;
  phenomenon?: number;
  phenomenonT?: number;
  poi?: PoiFrame | null;
  extraction?: ExtractionFrame | null;
  fx: Float32Array;
}

const tilt = new ShaderPass({
  uniforms: { tDiffuse: { value: null } },
  vertexShader: `varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `uniform sampler2D tDiffuse;varying vec2 u;
void main(){
  float k = smoothstep(0.24, 0.52, abs(u.y - 0.48));
  vec4 acc = texture2D(tDiffuse, u);
  float rMax = k * 0.0034;
  for (int i = 1; i <= 12; i++) {
    float fi = float(i);
    float rad = sqrt(fi / 12.0) * rMax;
    float ang = fi * 2.39996323;
    acc += texture2D(tDiffuse, u + rad * vec2(0.72 * cos(ang), sin(ang)));
  }
  vec3 col = (acc.rgb / 13.0);
  // Balanced HD-2D cool-shadow / warm-highlight split tone + gentle vignette
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(col * vec3(0.95, 0.97, 1.05), col * vec3(1.04, 1.01, 0.94), smoothstep(0.22, 0.72, lum));
  float vig = 1.03 - 0.28 * dot(u - 0.5, u - 0.5);
  gl_FragColor = vec4(col * vig, 1.0);
}`,
});

const ENEMY_POOL = 144;
const DROP_POOL = 180;
const PADDED_SCALE = 50 / 48;
const WINDUP_COL_A = new T.Color(0xff5226);
const WINDUP_COL_B = new T.Color(0xffb838);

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
  kind: "shrine" | "treasure" | "shard_cluster" | "cursed_obelisk" | "bounty_target" | "pact_shrine" | "extraction";
  x: number;
  y: number;
  onScreen: boolean;
  angle: number;
  progress: number;
  elem: number;
  timer?: number;
  species?: number;
  mult?: number;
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
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  const scene = new T.Scene();
  const cam = new T.PerspectiveCamera(31, 1, 0.1, 90);
  const sun = new T.DirectionalLight(0xffd28a, 2.65);
  const sky = new T.HemisphereLight(0x9ec0f2, 0x4f566e, 0.96);
  scene.add(sun, sky, sun.target);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -22,
    right: 22,
    bottom: -22,
    top: 22,
    far: 75,
  });
  sun.shadow.bias = -0.00045;
  sun.shadow.normalBias = 0.025;
  const fog = new T.FogExp2(0xe8c898, 0.0135);
  scene.fog = fog;
  scene.background = fog.color;

  const comp = new EffectComposer(renderer);
  const bloom = new UnrealBloomPass(new T.Vector2(512, 256), 0.18, 0.20, 1.18);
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

  const contactShadowTex = createContactShadowTexture();
  const shadowGeo = plane;
  const shadowMat = new T.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0.72,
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
  hero.scale.set(1.32, 1.56, 1);
  scene.add(hero);

  const heroShadow = new T.Mesh(shadowGeo, shadowMat);
  heroShadow.rotation.x = -Math.PI / 2;
  heroShadow.renderOrder = 1;
  scene.add(heroShadow);

  const companion = new T.Mesh(plane, spiritMat(0, false, 0));
  companion.renderOrder = 5;
  companion.castShadow = true;
  companion.rotation.x = -0.28;
  companion.scale.set(1.22, 1.22, 1);
  companion.visible = false;
  scene.add(companion);

  const companionShadow = new T.Mesh(shadowGeo, shadowMat);
  companionShadow.rotation.x = -Math.PI / 2;
  companionShadow.scale.set(1.05, 0.65, 1);
  companionShadow.renderOrder = 1;
  companionShadow.visible = false;
  scene.add(companionShadow);

  const activeMatRes = createCombatSpriteMaterial({ alphaTest: 0.45 });
  const activeSprite = new T.Mesh(plane, activeMatRes.material);
  activeSprite.renderOrder = 11;
  activeSprite.castShadow = true;
  activeSprite.rotation.x = -0.28;
  activeSprite.scale.setScalar(1.76);
  activeSprite.visible = false;
  scene.add(activeSprite);

  const activeRingMat = new T.MeshBasicMaterial({
    color: 0xeed088,
    transparent: true,
    opacity: 0.56,
    side: T.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });
  const activeRing = new T.Mesh(new T.RingGeometry(0.42, 0.51, 28), activeRingMat);
  activeRing.rotation.x = -Math.PI / 2;
  activeRing.renderOrder = 8;
  activeRing.visible = false;
  scene.add(activeRing);

  // Slim diegetic HP & Shield bar anchored just below the player's feet in wild combat
  const pHpBg = new T.Mesh(
    new T.PlaneGeometry(1.18, 0.088),
    new T.MeshBasicMaterial({
      color: 0x0e1222,
      transparent: true,
      opacity: 0.78,
      depthTest: false,
    }),
  );
  pHpBg.rotation.x = -0.28;
  pHpBg.renderOrder = 14;
  pHpBg.visible = false;
  const pHpFillMat = new T.MeshBasicMaterial({
    color: 0x7be5ab,
    transparent: true,
    opacity: 0.96,
    depthTest: false,
    toneMapped: false,
  });
  const pHpFill = new T.Mesh(new T.PlaneGeometry(1.10, 0.052), pHpFillMat);
  pHpFill.rotation.x = -0.28;
  pHpFill.renderOrder = 15;
  pHpFill.visible = false;
  const pShieldFillMat = new T.MeshBasicMaterial({
    color: 0x7eeeff,
    transparent: true,
    opacity: 0.92,
    depthTest: false,
    toneMapped: false,
  });
  const pShieldFill = new T.Mesh(new T.PlaneGeometry(1.10, 0.032), pShieldFillMat);
  pShieldFill.rotation.x = -0.28;
  pShieldFill.renderOrder = 16;
  pShieldFill.visible = false;
  scene.add(pHpBg, pHpFill, pShieldFill);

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
    mesh.renderOrder = 10;
    mesh.rotation.x = -0.28;
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, mat: m, life: 0, maxLife: 0.22 };
  });

  const shieldRing = new T.Mesh(
    new T.RingGeometry(0.68, 0.78, 28),
    new T.MeshBasicMaterial({
      color: 0x6eeeff,
      transparent: true,
      opacity: 0.56,
      side: T.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  shieldRing.rotation.x = -Math.PI / 2;
  shieldRing.renderOrder = 8;
  shieldRing.visible = false;
  scene.add(shieldRing);

  const pickupRing = new T.Mesh(
    new T.RingGeometry(0.96, 1.0, 40),
    new T.MeshBasicMaterial({
      color: 0xffe48f,
      transparent: true,
      opacity: 0.10,
      side: T.DoubleSide,
      depthWrite: false,
    }),
  );
  pickupRing.rotation.x = -Math.PI / 2;
  pickupRing.renderOrder = 1;
  pickupRing.visible = false;
  scene.add(pickupRing);

  // Enemy sprite pool (slimmer HP bars)
  const hpBgGeo = new T.PlaneGeometry(0.88, 0.082);
  const hpFillGeo = new T.PlaneGeometry(0.82, 0.050);
  const hpBgMat = new T.MeshBasicMaterial({
    color: 0x101524,
    transparent: true,
    opacity: 0.76,
    depthTest: false,
  });
  const enemyPool = Array.from({ length: ENEMY_POOL }, () => {
    const spriteMatRes = createCombatSpriteMaterial({ alphaTest: 0.45 });
    const spriteMat = spriteMatRes.material;
    const sprite = new T.Mesh(plane, spriteMat);
    sprite.renderOrder = 9;
    sprite.castShadow = true;
    sprite.rotation.x = -0.28;
    sprite.visible = false;

    const shadow = new T.Mesh(shadowGeo, shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.renderOrder = 1;
    shadow.visible = false;

    const ringMat = new T.MeshBasicMaterial({
      color: 0xff5a6e,
      transparent: true,
      opacity: 0.5,
      side: T.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
    const ring = new T.Mesh(new T.RingGeometry(0.40, 0.48, 22), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.renderOrder = 8;
    ring.visible = false;

    const hpBg = new T.Mesh(hpBgGeo, hpBgMat);
    hpBg.renderOrder = 14;
    hpBg.visible = false;
    const hpFillMat = new T.MeshBasicMaterial({
      color: 0xff6266,
      transparent: true,
      opacity: 0.96,
      depthTest: false,
      toneMapped: false,
    });
    const hpFill = new T.Mesh(hpFillGeo, hpFillMat);
    hpFill.renderOrder = 15;
    hpFill.visible = false;

    scene.add(sprite, shadow, ring, hpBg, hpFill);
    return { sprite, spriteMat, uniforms: spriteMatRes.uniforms, shadow, ring, ringMat, hpBg, hpFill, hpFillMat };
  });

  // Non-interactive silhouettes use a separate pool, without target rings or HP bars.
  const echoes = Array.from({ length: 16 }, () => {
    const mesh = new T.Mesh(plane, new T.MeshBasicMaterial({
      transparent: true, depthWrite: false, opacity: 0.58, color: 0xb98aff,
      map: spiritMat(db.species.length + 4, false).map,
    }));
    mesh.renderOrder = 8;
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
    shadow.scale.set(0.58, 0.36, 1);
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

  const contactShadowMat = new T.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
  });
  const glowTex = createGlowTexture();
  const lampGlowSprites: T.Sprite[] = [];

  const foliageShared: FoliageSharedUniforms = {
    uTime: { value: 0 },
    uWindStrength: { value: 1 },
    uPlayerPos: { value: new T.Vector3(0, 0, 0) },
  };
  const foliageMats = new Map<string, T.MeshLambertMaterial>();
  function foliageMat(
    key: string,
    opts: { swayAmp?: number; swayFreq?: number; occlude?: boolean; occludeWidth?: number; tint?: number },
  ) {
    const ck = `${key}:${opts.swayAmp ?? 0.06}:${opts.occlude ? 1 : 0}:${opts.tint ?? 0xffffff}`;
    if (foliageMats.has(ck)) return foliageMats.get(ck)!;
    const m = createFoliageMaterial(mat(key), foliageShared, opts);
    foliageMats.set(ck, m);
    return m;
  }

  // Physical elemental shrine monolith (synced with bufs.hazards kind === 9)
  const shrineGroup = new T.Group();
  const shrineSprite = new T.Mesh(plane, mat("shrine"));
  shrineSprite.scale.set(1.9, 2.25, 1);
  shrineSprite.position.set(0, 1.08, 0);
  shrineSprite.rotation.x = -0.28;
  shrineSprite.castShadow = true;
  shrineSprite.renderOrder = 5;
  const shrineShadow = new T.Mesh(plane, contactShadowMat);
  shrineShadow.rotation.x = -Math.PI / 2;
  shrineShadow.scale.set(2.05, 1.15, 1);
  shrineShadow.position.set(0, 0.025, 0.08);
  shrineShadow.renderOrder = 1;
  const shrineHaloMat = new T.SpriteMaterial({
    map: glowTex,
    color: 0x6eeeff,
    transparent: true,
    opacity: 0.7,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  const shrineHalo = new T.Sprite(shrineHaloMat);
  shrineHalo.position.set(0, 1.28, 0.14);
  shrineHalo.scale.set(2.2, 2.2, 1);
  shrineHalo.renderOrder = 6;
  shrineGroup.add(shrineShadow, shrineSprite, shrineHalo);
  shrineGroup.visible = false;
  scene.add(shrineGroup);

  // Shard Cluster POI (synced with bufs.poi kind === "shard_cluster")
  const shardClusterGroup = new T.Group();
  const shardClusterSprite = new T.Mesh(plane, mat("shard_cluster"));
  shardClusterSprite.scale.set(1.85, 2.05, 1);
  shardClusterSprite.position.set(0, 0.98, 0);
  shardClusterSprite.rotation.x = -0.28;
  shardClusterSprite.castShadow = true;
  shardClusterSprite.renderOrder = 5;
  const shardClusterShadow = new T.Mesh(plane, contactShadowMat);
  shardClusterShadow.rotation.x = -Math.PI / 2;
  shardClusterShadow.scale.set(2.1, 1.2, 1);
  shardClusterShadow.position.set(0, 0.025, 0.08);
  shardClusterShadow.renderOrder = 1;
  const shardClusterHaloMat = new T.SpriteMaterial({
    map: glowTex,
    color: 0x5cf2ff,
    transparent: true,
    opacity: 0.72,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  const shardClusterHalo = new T.Sprite(shardClusterHaloMat);
  shardClusterHalo.position.set(0, 1.15, 0.14);
  shardClusterHalo.scale.set(2.4, 2.4, 1);
  shardClusterHalo.renderOrder = 6;
  const shardClusterRingMat = new T.MeshBasicMaterial({
    color: 0x5cf2ff,
    transparent: true,
    opacity: 0.68,
    side: T.DoubleSide,
    depthWrite: false,
  });
  const shardClusterRing = new T.Mesh(new T.RingGeometry(1.05, 1.32, 32), shardClusterRingMat);
  shardClusterRing.rotation.x = -Math.PI / 2;
  shardClusterRing.position.set(0, 0.04, 0);
  shardClusterRing.renderOrder = 2;
  const shardHpBg = new T.Mesh(
    new T.PlaneGeometry(1.5, 0.16),
    new T.MeshBasicMaterial({ color: 0x101828, transparent: true, opacity: 0.85, depthTest: false }),
  );
  shardHpBg.position.set(0, 2.25, 0.05);
  shardHpBg.renderOrder = 14;
  const shardHpFill = new T.Mesh(
    new T.PlaneGeometry(1.42, 0.1),
    new T.MeshBasicMaterial({
      color: 0x6ef7ff,
      transparent: true,
      opacity: 1,
      depthTest: false,
      depthWrite: false,
    }),
  );
  shardHpFill.position.set(0, 2.25, 0.06);
  shardHpFill.renderOrder = 15;
  shardClusterGroup.add(
    shardClusterShadow,
    shardClusterRing,
    shardClusterSprite,
    shardClusterHalo,
    shardHpBg,
    shardHpFill,
  );
  shardClusterGroup.visible = false;
  scene.add(shardClusterGroup);

  // Cursed Obelisk POI (synced with bufs.poi kind === "cursed_obelisk")
  const obeliskGroup = new T.Group();
  const obeliskSprite = new T.Mesh(plane, mat("obelisk"));
  obeliskSprite.scale.set(1.9, 2.45, 1);
  obeliskSprite.position.set(0, 1.18, 0);
  obeliskSprite.rotation.x = -0.28;
  obeliskSprite.castShadow = true;
  obeliskSprite.renderOrder = 5;
  const obeliskShadow = new T.Mesh(plane, contactShadowMat);
  obeliskShadow.rotation.x = -Math.PI / 2;
  obeliskShadow.scale.set(2.1, 1.18, 1);
  obeliskShadow.position.set(0, 0.025, 0.08);
  obeliskShadow.renderOrder = 1;
  const obeliskHaloMat = new T.SpriteMaterial({
    map: glowTex,
    color: 0xd45cff,
    transparent: true,
    opacity: 0.72,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  const obeliskHalo = new T.Sprite(obeliskHaloMat);
  obeliskHalo.position.set(0, 1.4, 0.14);
  obeliskHalo.scale.set(2.5, 2.5, 1);
  obeliskHalo.renderOrder = 6;
  const obeliskRingMat = new T.MeshBasicMaterial({
    color: 0xe05cff,
    transparent: true,
    opacity: 0.75,
    side: T.DoubleSide,
    depthWrite: false,
  });
  const obeliskRing = new T.Mesh(new T.RingGeometry(2.05, 2.35, 40), obeliskRingMat);
  obeliskRing.rotation.x = -Math.PI / 2;
  obeliskRing.position.set(0, 0.042, 0);
  obeliskRing.renderOrder = 2;
  const obeliskFillMat = new T.MeshBasicMaterial({
    color: 0xff3d71,
    transparent: true,
    opacity: 0.24,
    side: T.DoubleSide,
    depthWrite: false,
  });
  const obeliskFill = new T.Mesh(new T.CircleGeometry(2.05, 40), obeliskFillMat);
  obeliskFill.rotation.x = -Math.PI / 2;
  obeliskFill.position.set(0, 0.036, 0);
  obeliskFill.renderOrder = 2;
  obeliskGroup.add(
    obeliskShadow,
    obeliskFill,
    obeliskRing,
    obeliskSprite,
    obeliskHalo,
  );
  obeliskGroup.visible = false;
  scene.add(obeliskGroup);

  // Pact Shrine POI (synced with bufs.poi kind === "pact_shrine")
  const pactShrineGroup = new T.Group();
  const pactSprite = new T.Mesh(plane, mat("pact_shrine"));
  pactSprite.scale.set(2.0, 2.4, 1);
  pactSprite.position.set(0, 1.18, 0);
  pactSprite.rotation.x = -0.28;
  pactSprite.castShadow = true;
  pactSprite.renderOrder = 5;
  const pactShadow = new T.Mesh(plane, contactShadowMat);
  pactShadow.rotation.x = -Math.PI / 2;
  pactShadow.scale.set(2.2, 1.2, 1);
  pactShadow.position.set(0, 0.025, 0.08);
  pactShadow.renderOrder = 1;
  const pactHaloMat = new T.SpriteMaterial({
    map: glowTex,
    color: 0xffc85a,
    transparent: true,
    opacity: 0.72,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  const pactHalo = new T.Sprite(pactHaloMat);
  pactHalo.position.set(0, 1.45, 0.14);
  pactHalo.scale.set(2.6, 2.6, 1);
  pactHalo.renderOrder = 6;
  const pactRingMat = new T.MeshBasicMaterial({
    color: 0xffbe55,
    transparent: true,
    opacity: 0.8,
    side: T.DoubleSide,
    depthWrite: false,
  });
  const pactRing = new T.Mesh(new T.RingGeometry(2.15, 2.45, 40), pactRingMat);
  pactRing.rotation.x = -Math.PI / 2;
  pactRing.position.set(0, 0.042, 0);
  pactRing.renderOrder = 2;
  const pactFillMat = new T.MeshBasicMaterial({
    color: 0xe84a76,
    transparent: true,
    opacity: 0.25,
    side: T.DoubleSide,
    depthWrite: false,
  });
  const pactFill = new T.Mesh(new T.CircleGeometry(2.15, 40), pactFillMat);
  pactFill.rotation.x = -Math.PI / 2;
  pactFill.position.set(0, 0.036, 0);
  pactFill.renderOrder = 2;
  pactShrineGroup.add(pactShadow, pactFill, pactRing, pactSprite, pactHalo);
  pactShrineGroup.visible = false;
  scene.add(pactShrineGroup);

  // Bounty Target overhead crest + pulsing ring (tracks live enemy flag 2048 at 60fps)
  const bountyMarkerGroup = new T.Group();
  const bountyCrest = new T.Mesh(plane, mat("bounty_crest"));
  bountyCrest.scale.set(0.95, 0.95, 1);
  bountyCrest.position.set(0, 2.65, 0.1);
  bountyCrest.rotation.x = -0.28;
  bountyCrest.renderOrder = 12;
  const bountyRingMat = new T.MeshBasicMaterial({
    color: 0xff6b4a,
    transparent: true,
    opacity: 0.85,
    side: T.DoubleSide,
    depthWrite: false,
  });
  const bountyRing = new T.Mesh(new T.RingGeometry(0.95, 1.28, 32), bountyRingMat);
  bountyRing.rotation.x = -Math.PI / 2;
  bountyRing.position.set(0, 0.058, 0);
  bountyRing.renderOrder = 8;
  bountyMarkerGroup.add(bountyRing, bountyCrest);
  bountyMarkerGroup.visible = false;
  scene.add(bountyMarkerGroup);

  // Endless Extraction Beacon (independent gold-cyan pillar + ground charge ring)
  const extractionGroup = new T.Group();
  const extractShadow = new T.Mesh(plane, contactShadowMat);
  extractShadow.rotation.x = -Math.PI / 2;
  extractShadow.scale.set(3.2, 3.2, 1);
  extractShadow.position.set(0, 0.024, 0);
  extractShadow.renderOrder = 1;
  const extractOuterRingMat = new T.MeshBasicMaterial({
    color: 0x3ae6db,
    transparent: true,
    opacity: 0.82,
    side: T.DoubleSide,
    depthWrite: false,
  });
  const extractOuterRing = new T.Mesh(new T.RingGeometry(2.26, 2.46, 48), extractOuterRingMat);
  extractOuterRing.rotation.x = -Math.PI / 2;
  extractOuterRing.position.set(0, 0.046, 0);
  extractOuterRing.renderOrder = 3;
  const extractInnerRingMat = new T.MeshBasicMaterial({
    color: 0xf5cf62,
    transparent: true,
    opacity: 0.78,
    side: T.DoubleSide,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  const extractInnerRing = new T.Mesh(new T.RingGeometry(1.15, 1.38, 6), extractInnerRingMat);
  extractInnerRing.rotation.x = -Math.PI / 2;
  extractInnerRing.position.set(0, 0.052, 0);
  extractInnerRing.renderOrder = 3;
  const extractFillMat = new T.MeshBasicMaterial({
    color: 0x2fd8cf,
    transparent: true,
    opacity: 0.14,
    side: T.DoubleSide,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  const extractFill = new T.Mesh(new T.CircleGeometry(2.26, 48), extractFillMat);
  extractFill.rotation.x = -Math.PI / 2;
  extractFill.position.set(0, 0.04, 0);
  extractFill.renderOrder = 2;
  const extractPillarOuterMat = new T.MeshBasicMaterial({
    color: 0x22d6cc,
    transparent: true,
    opacity: 0.11,
    side: T.FrontSide,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  const extractPillarOuter = new T.Mesh(
    new T.CylinderGeometry(0.68, 0.96, 11.0, 20, 1, true),
    extractPillarOuterMat,
  );
  extractPillarOuter.position.set(0, 5.5, 0);
  extractPillarOuter.renderOrder = 6;
  const extractPillarCoreMat = new T.MeshBasicMaterial({
    color: 0xf5cf5b,
    transparent: true,
    opacity: 0.18,
    side: T.FrontSide,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  const extractPillarCore = new T.Mesh(
    new T.CylinderGeometry(0.18, 0.3, 11.0, 16, 1, true),
    extractPillarCoreMat,
  );
  extractPillarCore.position.set(0, 5.5, 0);
  extractPillarCore.renderOrder = 7;
  const extractHaloMat = new T.SpriteMaterial({
    map: glowTex,
    color: 0x56e8dc,
    transparent: true,
    opacity: 0.36,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  const extractHalo = new T.Sprite(extractHaloMat);
  extractHalo.position.set(0, 1.35, 0.12);
  extractHalo.scale.set(2.9, 2.9, 1);
  extractHalo.renderOrder = 6;
  extractionGroup.add(
    extractShadow,
    extractFill,
    extractOuterRing,
    extractInnerRing,
    extractPillarOuter,
    extractPillarCore,
    extractHalo,
  );
  extractionGroup.visible = false;
  scene.add(extractionGroup);

  let terrainUniforms: TerrainUniforms | null = null;
  let waterUniforms: WaterUniforms | null = null;
  let activeTerrainCleanup: (() => void) | null = null;

  let current = -1;
  let q = 1;
  let lost = false;
  const lamps = Array.from(
    { length: 14 },
    () => new T.PointLight(0xff9c3e, 2.8, 7.2),
  );
  scene.add(...lamps);

  // Cached 3D architecture materials with vertical ground-contact AO + mossy top tint
  const stoneMats = new Map<string, T.MeshLambertMaterial>();
  function stoneMat(key: "ruin_wall" | "cliff" | "brick", aoHeight = 0.45, mossColor = 0x6f8d48, tint = 0xffffff) {
    const ck = `${key}:${aoHeight}:${mossColor}:${tint}`;
    if (stoneMats.has(ck)) return stoneMats.get(ck)!;
    const src = tileImage(key) || texture(key);
    const m = createStone3DMaterial(src, { aoHeight, mossTopColor: mossColor, tint });
    stoneMats.set(ck, m);
    return m;
  }

  // Volumetric diagonal God-Ray rig (enabled on ALL quality tiers including Low!)
  const godRayRes = createGodRayMaterial();
  const godRayUniforms: GodRayUniforms = godRayRes.uniforms;
  const godRayRig = new T.Group();
  const godRayGeo = new T.PlaneGeometry(1, 1);
  const raySpecs: Array<[number, number, number, number, number, number]> = [
    [-11.5, 5.2, -6.5, 4.6, 17, 0.48],
    [-6.2, 5.6, -3.5, 3.8, 18, 0.50],
    [-1.4, 5.0, -7.8, 5.2, 16, 0.46],
    [3.8, 5.4, -2.5, 4.0, 17, 0.49],
    [8.6, 5.2, -6.0, 4.8, 18, 0.47],
    [-8.5, 5.2, 2.8, 3.6, 15, 0.50],
    [1.6, 5.0, 3.2, 4.2, 15, 0.48],
    [11.2, 5.4, 1.5, 3.8, 16, 0.49],
  ];
  for (const [rx, ry, rz, rw, rh, rotZ] of raySpecs) {
    const ray = new T.Mesh(godRayGeo, godRayRes.material);
    ray.position.set(rx, ry, rz);
    ray.scale.set(rw, rh, 1);
    ray.rotation.set(-0.18, 0.16, rotZ);
    ray.renderOrder = 7;
    godRayRig.add(ray);
  }
  scene.add(godRayRig);

  function height(_x: number, _z: number) {
    return 0;
  }

  function build(map: number) {
    current = map;
    if (activeTerrainCleanup) {
      activeTerrainCleanup();
      activeTerrainCleanup = null;
    }
    terrainUniforms = null;
    waterUniforms = null;
    for (const m of terrain.children) {
      if ((m as T.InstancedMesh).isInstancedMesh) (m as T.InstancedMesh).dispose();
      else if ((m as T.Mesh).geometry) (m as T.Mesh).geometry.dispose();
    }
    terrain.clear();
    for (const sp of lampGlowSprites) scene.remove(sp);
    lampGlowSprites.length = 0;
    lamps.forEach((l) => l.position.set(0, -100, 0));

    const batches = new Map<string, T.Matrix4[]>();
    const contactMatrices: T.Matrix4[] = [];
    const rand = noise(map * 31 + 7);
    const rows = db.maps[map].rows;
    const numRows = rows.length;
    const numCols = rows[0].length;

    function addContact(x: number, z: number, sx: number, sz = sx * 0.56) {
      const m = new T.Matrix4().makeRotationX(-Math.PI / 2);
      m.scale(new T.Vector3(sx, sz, 1));
      m.setPosition(x, 0.02, z + 0.06);
      contactMatrices.push(m);
    }

    // Unified batching (no 24x24 per-prop chunking -> slashes draw calls from ~238 to ~60-90!)
    function block(
      key: string,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      a = 0,
      flipX = false,
      rotZ = 0,
      rotY = 0,
    ) {
      const k = (d ? "b" : "p") + key;
      if (!batches.has(k)) batches.set(k, []);
      const m = new T.Matrix4();
      const euler = new T.Euler(a, rotY, rotZ, "YXZ");
      m.makeRotationFromEuler(euler);
      m.scale(new T.Vector3(flipX ? -w : w, h, d || 1));
      m.setPosition(x, y, z);
      batches.get(k)!.push(m);
    }

    let lamp = 0;
    function addLightGlow(x: number, y: number, z: number, colorHex: number, scale: number, addLight = true) {
      const glow = new T.Sprite(
        new T.SpriteMaterial({
          map: glowTex,
          color: colorHex,
          transparent: true,
          opacity: 0.48,
          blending: T.AdditiveBlending,
          depthWrite: false,
        }),
      );
      glow.position.set(x, y, z + 0.14);
      glow.scale.set(scale, scale, 1);
      glow.renderOrder = 6;
      scene.add(glow);
      lampGlowSprites.push(glow);
      if (addLight && lamp < lamps.length) {
        lamps[lamp++].position.set(x, y, z + 0.25);
      }
    }

    function addBrazier(bx: number, bz: number, addLight = true) {
      // 3D carved stone pedestal beneath ornate bronze fire bowl
      block("ruin_wall", bx, 0.14, bz, 0.68, 0.28, 0.68);
      block("brazier", bx, 0.84, bz, 1.16, 1.32, 0, -0.26);
      addContact(bx, bz, 1.18, 0.66);
      addLightGlow(bx, 1.24, bz, 0xff9a44, 2.35, addLight);
    }

    const useShaderGround = map === 0 || map >= 2;
    const cleanupList: Array<() => void> = [];

    if (useShaderGround) {
      const meta = buildMapDataTexture(rows, map);
      cleanupList.push(() => meta.dataTex.dispose());

      const grassSrc = tileImage("grass") || texture("grass0");
      const roadSrc = tileImage("road") || texture("road0");
      const ruinSrc = tileImage("ruin_floor") || texture("ruin_floor");
      const floorSrc = tileImage("floor") || texture("floor");

      const tRes = createTerrainMaterial(meta, {
        grass: grassSrc,
        road: roadSrc,
        ruin: ruinSrc,
        floor: floorSrc,
      });
      terrainUniforms = tRes.uniforms;
      terrainUniforms.uCloudStrength.value = q === 0 ? 0.0 : 0.18;
      cleanupList.push(tRes.dispose);

      const wRes = createWaterMaterial(meta);
      waterUniforms = wRes.uniforms;
      cleanupList.push(wRes.dispose);

      const groundW = numCols + meta.padX * 2;
      const groundH = numRows + meta.padZ * 2;
      if (map === 2) {
        // Coarse 3x2 ground chunks for clean frustum culling with minimal draw calls
        const stepX = groundW / 3;
        const stepZ = groundH / 2;
        for (let iz = 0; iz < 2; iz++) {
          for (let ix = 0; ix < 3; ix++) {
            const gMesh = new T.Mesh(new T.PlaneGeometry(stepX, stepZ), tRes.material);
            gMesh.rotation.x = -Math.PI / 2;
            gMesh.position.set(
              -meta.padX + ix * stepX + stepX * 0.5 - 0.5,
              0,
              -meta.padZ + iz * stepZ + stepZ * 0.5 - 0.5,
            );
            gMesh.receiveShadow = true;
            gMesh.name = "terrain-chunk";
            terrain.add(gMesh);
          }
        }
      } else {
        const gMesh = new T.Mesh(new T.PlaneGeometry(groundW, groundH), tRes.material);
        gMesh.rotation.x = -Math.PI / 2;
        gMesh.position.set(numCols * 0.5 - 0.5, 0, numRows * 0.5 - 0.5);
        gMesh.receiveShadow = true;
        gMesh.name = "terrain-village";
        terrain.add(gMesh);
      }

      const wMesh = new T.Mesh(new T.PlaneGeometry(groundW, groundH), wRes.material);
      wMesh.rotation.x = -Math.PI / 2;
      wMesh.position.set(numCols * 0.5 - 0.5, -0.09, numRows * 0.5 - 0.5);
      wMesh.name = "water-plane";
      terrain.add(wMesh);

      activeTerrainCleanup = () => cleanupList.forEach((fn) => fn());
    }

    // --- Central Sun Temple Ruins Courtyard (map 2): Blazing Braziers, Arches & Rim Curbs ---
    if (map === 2) {
      // 4 blazing courtyard braziers framing the solar mosaic (immediately visible in Frame 1!)
      addBrazier(47.2, 30.2, true);
      addBrazier(60.8, 30.2, true);
      addBrazier(47.2, 41.8, true);
      addBrazier(60.8, 41.8, true);
      // 4 scenic road & NW bridgehead braziers
      addBrazier(15.2, 6.2, false);
      addBrazier(20.6, 15.8, false);
      addBrazier(39.2, 20.5, false);
      addBrazier(69.5, 20.5, false);

      // 2 dramatic NON-BLOCKING overhead 3D stone ruin archways framing the north courtyard rim
      for (const ax of [48.5, 59.5]) {
        // High overhead weathered stone lintel beam casting long Golden-Hour shadow
        block("ruin_wall", ax, 2.75, 25.0, 4.4, 0.56, 0.72);
        block("ruin_wall", ax - 1.7, 3.12, 25.0, 0.85, 0.24, 0.78);
        block("ruin_wall", ax + 1.5, 3.18, 25.0, 1.15, 0.34, 0.78);
        // Subtle high keystone accent
        block("ruin_wall", ax, 2.48, 25.0, 0.9, 0.22, 0.82);
        // Slim outer framing pillars resting far outside the walkable center
        for (const side of [-1.85, 1.85]) {
          block("ruin_wall", ax + side, 1.32, 25.0, 0.56, 2.64, 0.56);
          block("ruin_wall", ax + side, 0.16, 25.0, 0.92, 0.32, 0.92);
        }
      }

      // Low discontinuous visual-only stone border curbs & mossy rubble around the solar plaza
      for (let i = 0; i < 24; i++) {
        const ang = (i / 24) * Math.PI * 2;
        // Leave generous open N/S/E/W entrances so player & enemies flow freely
        const ca = Math.abs(Math.cos(ang));
        const sa = Math.abs(Math.sin(ang));
        if (ca > 0.90 || sa > 0.90) continue;
        const rx = 54 + Math.cos(ang) * 10.6;
        const rz = 36 + Math.sin(ang) * 9.0;
        if (rand() < 0.72) {
          block("ruin_wall", rx, 0.09, rz, 1.25 + rand() * 0.45, 0.18, 0.42, 0, false, 0, -ang + Math.PI * 0.5);
          if (rand() < 0.45) {
            block("boulder", rx + (rand() - 0.5) * 0.8, 0.18, rz + (rand() - 0.5) * 0.6, 0.46 + rand() * 0.2, 0.42, 0, -0.28, rand() < 0.5);
          }
        }
      }

      // Scenic NE Autumn Lake 3D Wooden Pier (dynamically anchors to lake's southern shore)
      let pierFound = false;
      for (let x = 79; x <= 88 && !pierFound; x++) {
        for (let z = 14; z <= 22 && !pierFound; z++) {
          if (rows[z]?.[x] === "~" && rows[z + 1]?.[x] === ".") {
            for (let k = 0; k < 3; k++) {
              const pz = z - k + 0.5;
              block("floor", x, 0.07, pz, 1.45, 0.14, 1.04);
              // Timber pilings plunging into shallow lake water
              for (const sx of [-0.62, 0.62]) {
                block("#593728", x + sx, -0.14, pz, 0.14, 0.62, 0.14);
              }
            }
            block("crates", x - 0.35, 0.50, z - 1.35, 0.82, 0.76, 0, -0.28, rand() < 0.5);
            block("lamp", x + 0.42, 0.92, z - 1.6, 1.2, 1.65, 0, -0.24);
            addLightGlow(x + 0.42, 1.48, z - 1.6, 0xffbc5a, 1.9, false);
            pierFound = true;
          }
        }
      }
    }

    let signpostsPlaced = 0;
    let cratesPlaced = 0;

    for (let z = -7; z < numRows + 7; z++)
      for (let x = -8; x < numCols + 8; x++) {
        const c = rows[z]?.[x] ?? (map === 1 ? " " : "T");
        if (c === " ") continue;
        const y = height(x, z);
        const bridge = map === 2 && (x === 17 || x === 18) && c === "=";
        const adjWater =
          rows[z - 1]?.[x] === "~" ||
          rows[z + 1]?.[x] === "~" ||
          rows[z]?.[x - 1] === "~" ||
          rows[z]?.[x + 1] === "~";
        const adjLand =
          c === "~" &&
          (rows[z - 1]?.[x] !== "~" ||
            rows[z + 1]?.[x] !== "~" ||
            rows[z]?.[x - 1] !== "~" ||
            rows[z]?.[x + 1] !== "~");

        // Fallback interior wood floor (map 1)
        if (!useShaderGround) {
          block("floor", x, y, z, 1, 1, 0, -Math.PI / 2);
        }

        // 3D Mossy stone retaining wall along water banks & bridge abutments
        if (c !== "~" && adjWater) {
          block(bridge ? "ruin_wall" : "brick", x, y - 0.50, z, 1.03, 1.06, 1.03);
        }

        // Thickened 3D wooden plank bridge with timber beams, stone piers & railings
        if (bridge) {
          block("floor", x, y + 0.08, z, 1.04, 0.18, 1.04);
          if (rows[z - 1]?.[x] === "~") {
            block("bridge_rail", x, y + 0.48, z - 0.46, 1.05, 0.92, 0, -0.14);
            block("ruin_wall", x, -0.22, z - 0.46, 0.42, 0.72, 0.36);
          }
          if (rows[z + 1]?.[x] === "~") {
            block("bridge_rail", x, y + 0.48, z + 0.46, 1.05, 0.92, 0, -0.14);
            block("ruin_wall", x, -0.22, z + 0.46, 0.42, 0.72, 0.36);
          }
        }

        // Floating lily pads near calm water edges (Village & Breeze Trail only)
        if (adjLand && map !== 1 && map < 3 && rand() < 0.28) {
          const lx = x + (rand() - 0.5) * 0.35;
          const lz = z + (rand() - 0.5) * 0.35;
          const ls = 0.65 + rand() * 0.38;
          block("lilypad", lx, -0.055, lz, ls, ls, 0, -Math.PI / 2, rand() < 0.5, rand() * Math.PI * 2);
        }

        // Shoreline cattails/reeds hugging land banks (skip Ember magma pools)
        if (c === "." && adjWater && map !== 1 && map !== 3 && rand() < (map === 4 ? 0.22 : 0.55)) {
          let bx = x;
          let bz = z;
          if (rows[z - 1]?.[x] === "~") bz -= 0.22;
          else if (rows[z + 1]?.[x] === "~") bz += 0.22;
          if (rows[z]?.[x - 1] === "~") bx -= 0.22;
          else if (rows[z]?.[x + 1] === "~") bx += 0.22;
          const rs = 0.82 + rand() * 0.42;
          block("reeds", bx + (rand() - 0.5) * 0.25, y + rs * 0.44, bz + (rand() - 0.5) * 0.18, rs, rs, 0, -0.24, rand() < 0.5);
          addContact(bx, bz, rs * 0.55);
        }

        // Kingdom Road non-blocking micro-vignettes: low fences, stone kerbs, signposts & crates
        if (map === 2 && c === "." && !adjWater && Math.max(Math.abs(x - 54), Math.abs(z - 36)) > 11) {
          const roadN = rows[z - 1]?.[x] === "=";
          const roadS = rows[z + 1]?.[x] === "=";
          const roadW = rows[z]?.[x - 1] === "=";
          const roadE = rows[z]?.[x + 1] === "=";
          const roadAdj = (roadN ? 1 : 0) + (roadS ? 1 : 0) + (roadW ? 1 : 0) + (roadE ? 1 : 0);
          if (roadAdj === 1) {
            const rv = rand();
            if (rv < 0.12 && (roadN || roadS)) {
              // Low rustic wooden roadside fence rail
              const fz = z + (roadN ? -0.34 : 0.34);
              block("bridge_rail", x, 0.28, fz, 0.96, 0.56, 0, -0.14);
            } else if (rv < 0.28) {
              // Low weathered stone road kerb
              const kx = x + (roadW ? -0.34 : roadE ? 0.34 : (rand() - 0.5) * 0.3);
              const kz = z + (roadN ? -0.34 : roadS ? 0.34 : (rand() - 0.5) * 0.3);
              block("ruin_wall", kx, 0.06, kz, roadN || roadS ? 0.62 : 0.24, 0.12, roadN || roadS ? 0.24 : 0.62);
            } else if (signpostsPlaced < 8 && rv < 0.31) {
              signpostsPlaced++;
              block("signpost", x, 0.62, z, 1.0, 1.24, 0, -0.26, rand() < 0.5);
              addContact(x, z, 0.62, 0.34);
            } else if (cratesPlaced < 8 && rv > 0.965) {
              cratesPlaced++;
              block("crates", x, 0.44, z, 0.92, 0.88, 0, -0.26, rand() < 0.5);
              addContact(x, z, 0.95, 0.52);
            }
          }
        }

        // Outer 3D Stepped Rock Cliffs & Elevated Forest Terraces + Biome Trees
        if (c === "T") {
          let ledgeH = 0;
          if (map >= 2) {
            const edgeDist = Math.min(x, z, numCols - 1 - x, numRows - 1 - z);
            if (edgeDist <= -2) {
              ledgeH = 2.2;
              block("cliff", x, ledgeH * 0.5, z, 1.04, ledgeH, 1.04);
            } else if (edgeDist <= 0) {
              ledgeH = 1.1;
              block("cliff", x, ledgeH * 0.5, z, 1.04, ledgeH, 1.04);
            } else if (rand() < 0.12 && rows[z + 1]?.[x] === "T" && rows[z - 1]?.[x] === "T") {
              ledgeH = 0.85;
              block("cliff", x, ledgeH * 0.5, z, 1.02, ledgeH, 1.02);
            }
          }
          const isAutumn = map === 2 && x > 62 && z < 36;
          const rollT = rand();
          let treeKind = "tree";
          if (isAutumn) {
            treeKind = rollT < 0.68 ? "gold" : rollT < 0.85 ? "tree" : "pine";
          } else if (map === 2) {
            treeKind = rollT < 0.62 ? "tree" : rollT < 0.85 ? "pine" : "gold";
          } else if (map === 4) {
            // Frostspire Tundra: snow-frosted evergreens
            treeKind = rollT < 0.82 ? "pine" : "tree";
          } else if (map === 3) {
            // Ember Caldera: scorched sparse pines & charred trunks
            treeKind = rollT < 0.55 ? "pine" : "gold";
          } else if (map === 5) {
            // Stormvault Ruins: twilight pines & weathered oaks
            treeKind = rollT < 0.68 ? "pine" : "tree";
          } else {
            treeKind = rollT < 0.16 ? "gold" : rollT < 0.30 ? "pine" : "tree";
          }
          const h = 2.6 + rand() * 1.25;
          const tx = x + (rand() - 0.5) * 0.48;
          const tz = z + (rand() - 0.5) * 0.28;
          block(treeKind, tx, ledgeH + h * 0.47, tz, h, h, 0, -0.26, rand() < 0.5);
          if (ledgeH < 0.1) addContact(tx, tz, h * 0.64, h * 0.35);
          if (
            map === 2 &&
            ledgeH < 0.1 &&
            rand() < 0.14 &&
            rows[z + 1]?.[x] === "." &&
            Math.max(Math.abs(x - 54), Math.abs(z - 36)) > 10
          ) {
            const stS = 0.66 + rand() * 0.22;
            block("stump", x + (rand() - 0.5) * 0.4, stS * 0.42, z + 0.78, stS, stS, 0, -0.28, rand() < 0.5);
            addContact(x, z + 0.78, stS * 0.88, stS * 0.46);
          }
        }

        // Solid landmark: Mossy granite boulder ('O') + tiny satellite rocks
        if (c === "O") {
          const bs = 1.32 + rand() * 0.30;
          block("boulder", x, y + bs * 0.44, z, bs, bs * 0.96, 0, -0.28, rand() < 0.5);
          block("boulder", x + (rand() < 0.5 ? -0.68 : 0.68), 0.22, z + 0.38, 0.54, 0.50, 0, -0.28, rand() < 0.5);
          addContact(x, z, bs * 1.25, bs * 0.68);
        }

        // Solid landmark: Broken ancient ruin pillar ('U') on 3D stepped stone plinth + broken wing-wall
        if (c === "U") {
          block("ruin_wall", x, 0.14, z, 1.24, 0.28, 1.24);
          block("ruin_wall", x, 0.36, z, 0.94, 0.22, 0.94);
          const ps = 1.95 + rand() * 0.35;
          block("pillar", x, 0.38 + ps * 0.45, z, ps * 0.92, ps, 0, -0.26, rand() < 0.5);
          // Short weathered 3D broken wing-wall stub projecting outward from courtyard center
          const outDir = x < (map === 2 ? 54 : numCols * 0.5) ? -1 : 1;
          block("ruin_wall", x + outDir * 0.82, 0.44, z, 0.92, 0.88, 0.42);
          block("ruin_wall", x + outDir * 0.82, 0.92, z, 0.54, 0.16, 0.46);
          // Non-blocking rubble & creeping ferns around plinth base
          block("ruin_wall", x - outDir * 0.72, 0.10, z + 0.56, 0.34, 0.20, 0.30);
          if (map !== 3 && map !== 4) {
            block("fern", x + outDir * 0.52, 0.38, z + 0.52, 0.85, 0.82, 0, -0.24, rand() < 0.5);
          }
          addContact(x, z, 1.65, 0.92);
        }

        // Organic meadow flora (Village & Breeze Trail lush; other biomes sparse & grounded)
        if (c === "." && map !== 1 && !adjWater) {
          const cluster = fbm2(x * 0.14 + 4.3, z * 0.14 + 9.7);
          const inRuins = map === 2 && Math.hypot((x - 54) / 11, (z - 36) / 9) < 0.92;
          const isSouth = map === 2 && z > 42;
          const isAutumn = map === 2 && x > 62 && z < 36;
          if (map >= 3) {
            if (rand() < (map === 4 ? 0.08 : map === 5 ? 0.11 : 0.05)) {
              const gs = 0.38 + rand() * 0.24;
              block("grass_tuft", x + (rand() - 0.5) * 0.8, y + gs * 0.38, z + (rand() - 0.5) * 0.8, gs, gs, 0, -0.28, rand() < 0.5);
            }
          } else {
            const flowerThresh = inRuins ? 0.72 : isSouth ? 0.50 : 0.58;
            if (cluster > flowerThresh && rand() < 0.48) {
              const count = isSouth ? 2 : 1;
              for (let k = 0; k < count; k++) {
                const fx = x + (rand() - 0.5) * 0.90;
                const fz = z + (rand() - 0.5) * 0.86;
                const fs = 0.52 + rand() * 0.42;
                block("flower_patch", fx, y + fs * 0.42, fz, fs, fs, 0, -0.28, rand() < 0.5);
              }
            } else if (!inRuins && rand() < 0.24) {
              const count = isAutumn && rand() < 0.4 ? 2 : 1;
              for (let k = 0; k < count; k++) {
                const gx = x + (rand() - 0.5) * 0.90;
                const gz = z + (rand() - 0.5) * 0.86;
                const gs = 0.42 + rand() * 0.26;
                block("grass_tuft", gx, y + gs * 0.42, gz, gs, gs, 0, -0.28, rand() < 0.5);
              }
            } else if (inRuins && rand() < 0.08) {
              const gx = x + (rand() - 0.5) * 0.85;
              const gz = z + (rand() - 0.5) * 0.85;
              block("grass_tuft", gx, 0.16, gz, 0.36, 0.34, 0, -0.28, rand() < 0.5);
            }
          }
        }

        // Lush 3-4 sprite organic staggered bush & fern thickets
        if (c === "g") {
          const count = 3 + (rand() < 0.45 ? 1 : 0);
          for (let k = 0; k < count; k++) {
            const bx = x + (rand() - 0.5) * 0.86;
            const bz = z + (rand() - 0.5) * 0.78;
            const bs = 0.78 + rand() * 0.46;
            const kind = rand() < 0.54 ? "bush" : "fern";
            block(kind, bx, y + bs * 0.44, bz, bs, bs, 0, -0.24, rand() < 0.5);
            if (k === 0) addContact(x, z, 1.18, 0.62);
          }
        }

        // NPCs & village actors
        if ("PMNRW".includes(c)) {
          mat(c, () => (c === "W" ? spirit(5) : actor(c)));
          block(c, x, y + 0.61, z, 1.08, 1.27, 0, -0.28);
          addContact(x, z, 0.82, 0.45);
        }

        // Ornate wrought-iron pixel-art lantern post ('i') with warm additive halo
        if (c === "i") {
          block("lamp", x, y + 0.94, z, 1.48, 1.94, 0, -0.24);
          addContact(x, z, 0.86, 0.46);
          addLightGlow(x, y + 1.54, z, 0xffbc5a, 1.85, true);
        }

        // Village houses & Ember Lab
        if (c === "H" || c === "L") {
          const roof = c === "L" ? "roof" : "blue";
          block("wall", x, 1, z - 0.58, 3, 2, 2);
          addContact(x, z - 0.2, 4.1, 2.2);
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

        // Ember Lab interior walls & bookshelves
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

    // Build consolidated instanced prop, foliage & 3D stone masonry batches
    const biomeMoss =
      map === 3 ? 0x4a3532 : map === 4 ? 0xd8e8f8 : map === 5 ? 0x5a648a : 0x6f8d48;
    const biomeStoneTint =
      map === 3 ? 0x8d6e68 : map === 4 ? 0xd4e6f7 : map === 5 ? 0x9aa0c4 : 0xffffff;
    const biomeTreeTint =
      map === 3 ? 0x7c5a56 : map === 4 ? 0xcfe4fa : map === 5 ? 0x8e96c8 : 0xffffff;
    const biomeShrubTint =
      map === 3 ? 0x7a5448 : map === 4 ? 0xc2dcf2 : map === 5 ? 0x828cb8 : 0xffffff;
    for (const [k, list] of batches) {
      const name = k.slice(1);
      let mtrl: T.Material = mat(name);
      if (name === "ruin_wall" || name === "cliff" || name === "brick") {
        mtrl = stoneMat(name, name === "cliff" ? 0.95 : 0.42, biomeMoss, biomeStoneTint);
      } else if (name === "tree" || name === "gold" || name === "pine") {
        mtrl = foliageMat(name, { swayAmp: 0.045, swayFreq: 1.5, occlude: true, occludeWidth: 2.35, tint: biomeTreeTint });
      } else if (name === "pillar") {
        mtrl = foliageMat(name, { swayAmp: 0.0, occlude: true, occludeWidth: 1.35, tint: biomeStoneTint });
      } else if (name === "bush" || name === "fern" || name === "reeds") {
        mtrl = foliageMat(name, { swayAmp: 0.09, swayFreq: 2.35, occlude: false, tint: biomeShrubTint });
      } else if (name === "flower_patch" || name === "grass_tuft") {
        mtrl = foliageMat(name, { swayAmp: 0.11, swayFreq: 2.6, occlude: false, tint: biomeShrubTint });
      }
      const m = new T.InstancedMesh(k[0] === "b" ? box : plane, mtrl, list.length);
      list.reverse().forEach((v, i) => m.setMatrixAt(i, v));
      m.receiveShadow = !["lamp", "brazier", "flower_patch", "grass_tuft"].includes(name);
      m.castShadow = !/^(grass|road|flower_patch|grass_tuft|lilypad|reeds|bridge_rail|crates|signpost)/.test(name);
      m.name = name;
      terrain.add(m);
    }

    // Single InstancedMesh for ALL baked ground contact shadows (crisp grounding in Low q=0 too!)
    if (contactMatrices.length > 0) {
      const sm = new T.InstancedMesh(plane, contactShadowMat, contactMatrices.length);
      contactMatrices.forEach((mtx, i) => sm.setMatrixAt(i, mtx));
      sm.renderOrder = 1;
      sm.name = "contact-shadows";
      terrain.add(sm);
    }
  }

  // Multi-height glowing foreground bokeh motes + midground golden pollen
  const dustGeo = new T.BufferGeometry();
  const rand = noise(4);
  dustGeo.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      Array.from({ length: 1350 }, (_, i) =>
        i % 3 === 1 ? 0.4 + rand() * 5.8 : rand() * 32 - 16,
      ),
      3,
    ),
  );
  const dustMat = new T.PointsMaterial({
    color: 0xffe49e,
    map: glowTex,
    size: 0.14,
    transparent: true,
    opacity: 0.72,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  const dust = new T.Points(dustGeo, dustMat);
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
    if (terrainUniforms) terrainUniforms.uCloudStrength.value = n === 0 ? 0.0 : 0.16;
    dustGeo.setDrawRange(0, [45, 220, 450][n]);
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
  let softFrame = 0;
  let flash = 0;
  const feel = createCameraFeel();
  let visualClock = 0;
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

  function tick(t: number) {
    requestAnimationFrame(tick);
    // The guide renders its own scene. Exclude its clock from gameplay and FPS.
    if (suspended?.()) {
      last = 0;
      start = t;
      frames = 0;
      return;
    }
    if (lost || document.hidden || (software && (softFrame++ % 3 !== 0 || t - last < 55))) return;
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
    const look = Math.floor(p[16] || 0);
    const activeEvo = activeSpecies === 18 || activeSpecies === 19 ? 0 : look;
    const resonance = p[17] || 0;
    const shieldHp = p[19] || 0;
    const dashT = p[20] || 0;
    const castPulse = p[21] || 0;
    const dashDx = p[22] || 0;
    const dashDy = p[23] || 0;
    const activeShiny = (p[24] || 0) > 0.5;
    const wild = map >= 2;

    if (map !== current) {
      moves.reset();
      feel.reset();
      build(map);
      camX = px;
      camZ = pz;
      compX = px - 0.9;
      compZ = pz;
    }

    const feelFrame = feel.step(bufs.paused ? 0 : dt, prefs.shake, t);
    // Keep title/pause scenery animated; freeze only active-combat presentation during hitstop.
    const vdt = bufs.paused ? dt : feelFrame.visualDt;
    visualClock += vdt * 1000;
    const vt = visualClock;

    if (hitFlash > 0.5) {
      flash = Math.max(flash, hitFlash);
      feel.addShake(0.38);
    }

    foliageShared.uPlayerPos.value.set(px, 0, pz);
    moves.setPlayerPos(px, pz, wild && activeSpecies >= 0);

    if (face === 1) lastFlip = true;
    else if (face === 2) lastFlip = false;

    const walkStep = moving ? (Math.floor(vt / 100) % 2) + 1 : 0;
    const bob = moving ? Math.abs(Math.sin(vt * 0.013)) * 0.09 : Math.sin(vt * 0.004) * 0.03;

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
      const texMat = spiritMat(activeSpecies, lastFlip, look, activeShiny);
      if (sMat.map !== texMat.map) {
        sMat.map = texMat.map;
        sMat.needsUpdate = true;
      }
      const blinking = invuln > 0 && Math.floor(vt / 75) % 2 === 0;
      const baseSc = 1.76 + activeEvo * 0.16;
      const walkSquash = moving ? Math.sin(vt * 0.026) * 0.075 : Math.sin(vt * 0.006) * 0.032;
      const dashStretch = dashT > 0.01 ? 0.24 : 0;
      const castPop = castPulse * 0.14;
      const sx = baseSc * (1 + walkSquash + dashStretch + castPop * 0.7);
      const sy = baseSc * (1 - walkSquash - dashStretch * 0.55 + castPop);
      activeSprite.visible = true;
      activeSprite.scale.set(sx * PADDED_SCALE, sy * PADDED_SCALE, 1);
      activeSprite.rotation.z =
        dashT > 0.01 ? -dashDx * 0.26 : moving ? (lastFlip ? 0.07 : -0.07) * Math.abs(Math.sin(vt * 0.013)) : 0;
      sMat.opacity = blinking ? 0.58 : 1.0;
      const shinyGlow = activeShiny ? 0.2 + 0.15 * Math.sin(vt * 0.008) : 0;
      sMat.color.set(0xffffff);
      activeMatRes.uniforms.uLift.value = 0.24;
      activeMatRes.uniforms.uFlashAmount.value = hitFlash > 0.05 ? Math.min(1.0, hitFlash) : 0;
      if (dashT > 0.01) {
        activeMatRes.uniforms.uOutlineColor.value.setHex(0xc4f8ff);
        activeMatRes.uniforms.uOutlineAlpha.value = 0.96;
        activeMatRes.uniforms.uRimColor.value.setHex(0xc4f8ff);
        activeMatRes.uniforms.uRimStrength.value = 0.52;
      } else if (resonance >= 1.0) {
        activeMatRes.uniforms.uOutlineColor.value.setHex(0xfff094);
        activeMatRes.uniforms.uOutlineAlpha.value = 0.92 + 0.08 * Math.sin(vt * 0.012);
        activeMatRes.uniforms.uRimColor.value.setHex(0xffe98f);
        activeMatRes.uniforms.uRimStrength.value = 0.48;
      } else {
        activeMatRes.uniforms.uOutlineColor.value.setHex(0xfff2c2);
        activeMatRes.uniforms.uOutlineAlpha.value = 0.92;
        activeMatRes.uniforms.uRimColor.value.setHex(0xffe8a3);
        activeMatRes.uniforms.uRimStrength.value = 0.42;
      }
      sMat.emissive
        .set(
          dashT > 0.01
            ? 0xffe896
            : blinking
              ? 0xffd578
              : activeShiny
                ? 0xfff3a8
                : 0x000000,
        )
        .multiplyScalar(
          dashT > 0.01 ? 0.35 : blinking ? 0.28 : activeShiny ? shinyGlow : 0,
        );
      activeSprite.position.set(px, baseSc * 0.49 + bob + dashT * 0.15, pz);
      heroShadow.position.set(px, 0.028, pz + 0.08);
      heroShadow.scale.set(1.45 + activeEvo * 0.14, 0.92 + activeEvo * 0.08, 1);

      // Near-player slim diegetic HP & Shield bar anchored below feet
      const hpRatioP = Math.max(0, Math.min(1, p[9] ?? 1));
      const showPlayerBar = !bufs.paused || hpRatioP < 0.999 || shieldHp > 0.5;
      pHpBg.visible = pHpFill.visible = showPlayerBar;
      if (showPlayerBar) {
        const bx = px;
        const by = 0.10;
        const bz = pz + 0.64;
        pHpBg.position.set(bx, by, bz);
        const wFill = Math.max(0.03, hpRatioP);
        pHpFill.scale.set(wFill, 1, 1);
        pHpFill.position.set(bx - 1.10 * (1 - wFill) * 0.5, by + 0.002, bz + 0.01);
        pHpFillMat.color.set(
          hpRatioP < 0.30
            ? (Math.sin(vt * 0.016) > 0 ? 0xff5f66 : 0xff8c82)
            : hpRatioP < 0.55
              ? 0xffc864
              : 0x7be5ab,
        );
        if (shieldHp > 0.5) {
          const sRatio = Math.min(1, shieldHp / 150);
          pShieldFill.visible = true;
          pShieldFill.scale.set(Math.max(0.04, sRatio), 1, 1);
          pShieldFill.position.set(bx - 1.10 * (1 - sRatio) * 0.5, by + 0.052, bz + 0.02);
        } else {
          pShieldFill.visible = false;
        }
      } else {
        pShieldFill.visible = false;
      }

      // Dash afterimages & wind streaks
      afterCd = Math.max(0, afterCd - vdt);
      if (dashT > 0.02 && afterCd <= 0) {
        afterCd = 0.04;
        const ghost = afterimages[afterIdx++ % afterimages.length];
        ghost.mat.map = texMat.map;
        ghost.mat.color.set(dashDy < 0 ? 0xaef6ff : 0xfff0a3);
        ghost.mat.opacity = 0.62;
        ghost.mat.needsUpdate = true;
        ghost.mesh.scale.set(sx, sy, 1);
        ghost.mesh.rotation.z = activeSprite.rotation.z;
        ghost.mesh.position.set(px, baseSc * 0.49 + bob, pz - 0.02);
        ghost.mesh.visible = true;
        ghost.life = ghost.maxLife;
        fxDirector.emitAmbient(px, pz, 1, "#fff6c2");
      }

      // Footstep dust puffs when running
      dustCd = Math.max(0, dustCd - vdt);
      if (moving && dashT <= 0.01 && dustCd <= 0) {
        dustCd = 0.17;
        fxDirector.emitAmbient(px, pz + 0.12, 0);
      }

      activeRing.position.set(px, 0.055, pz);
      if (resonance >= 1.0) {
        activeRingMat.color.set(0xfff07a).multiplyScalar(1.25);
        activeRingMat.opacity = 0.78;
        activeRing.scale.setScalar(1.28 + Math.sin(vt * 0.012) * 0.12);
      } else {
        activeRingMat.color.set(0xeed088);
        activeRingMat.opacity = 0.54;
        activeRing.scale.setScalar(1.06 + activeEvo * 0.1);
      }
      if (shieldRing.visible) {
        shieldRing.position.set(px, 0.062, pz);
        shieldRing.scale.setScalar(1.08 + Math.sin(vt * 0.009) * 0.05);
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
      pHpBg.visible = false;
      pHpFill.visible = false;
      pShieldFill.visible = false;
      heroShadow.visible = true;

      hero.position.set(px, 0.76, pz);
      hero.material = mat("@" + face + walkStep, () => actor("@", face, walkStep));
      heroShadow.position.set(px, 0.028, pz + 0.06);
      heroShadow.scale.set(1.22, 0.78, 1);

      if (activeSpecies >= 0) {
        companion.visible = true;
        companionShadow.visible = true;
        const dx = px - compX;
        const dz = pz - compZ;
        const d = Math.hypot(dx, dz);
        if (d > 1.05) {
          compX += (dx / d) * (d - 1.05) * (1 - Math.exp(-8 * vdt));
          compZ += (dz / d) * (d - 1.05) * (1 - Math.exp(-8 * vdt));
        }
        companion.material = spiritMat(activeSpecies, dx < -0.05, look, activeShiny);
        companion.scale.setScalar(1.22 + activeEvo * 0.14);
        companion.position.set(compX, 0.62 + Math.sin(vt * 0.005) * 0.04, compZ);
        companionShadow.position.set(compX, 0.028, compZ + 0.08);
        companionShadow.scale.set(1.05 + activeEvo * 0.1, 0.65 + activeEvo * 0.06, 1);
      } else {
        companion.visible = false;
        companionShadow.visible = false;
      }
    }

    // Decay dash afterimages
    for (const ghost of afterimages) {
      if (ghost.life > 0) {
        ghost.life = Math.max(0, ghost.life - vdt);
        if (ghost.life <= 0) {
          ghost.mesh.visible = false;
        } else {
          ghost.mat.opacity = 0.58 * (ghost.life / ghost.maxLife);
        }
      }
    }

    // Update Enemies pool (stride 15)
    statusCd -= vdt;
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
    const pxW = bufs.player[0];
    const pzW = bufs.player[1];
    const makeWaypoint = (
      kind: OverlayWaypoint["kind"],
      wx: number,
      wy: number,
      wz: number,
      progress: number,
      elem: number,
      timer?: number,
      species?: number,
      mult?: number,
    ): OverlayWaypoint => {
      const p = projectPt(wx, wy, wz);
      const dx = wx - pxW;
      const dz = wz - pzW;
      const angle = Math.atan2(dz, dx);
      if (p.onScreen) {
        return {
          kind,
          x: Math.min(vw - 48, Math.max(48, p.sx)),
          y: Math.min(vh - 76, Math.max(66, p.sy)),
          onScreen: true,
          angle,
          progress,
          elem,
          timer,
          species,
          mult,
        };
      }
      const cx = vw * 0.5;
      const cy = vh * 0.5 + 4;
      const rx = Math.max(40, cx - 54);
      const ry = Math.max(40, Math.min(cy - 68, vh - 80 - cy));
      const ca = Math.cos(angle);
      const sa = Math.sin(angle);
      const tx = Math.abs(ca) > 1e-4 ? rx / Math.abs(ca) : Infinity;
      const ty = Math.abs(sa) > 1e-4 ? ry / Math.abs(sa) : Infinity;
      const scale = Math.min(tx, ty);
      return {
        kind,
        x: Math.min(vw - 52, Math.max(52, cx + ca * scale)),
        y: Math.min(vh - 76, Math.max(66, cy + sa * scale)),
        onScreen: false,
        angle,
        progress,
        elem,
        timer,
        species,
        mult,
      };
    };

    let echoCount = 0;
    let familiarCount = 0;
    for (let j = 0; j < bufs.hazards.length && familiarCount < familiars.length; j += 7) {
      if (bufs.hazards[j] !== 10) continue;
      const pet = familiars[familiarCount++];
      pet.position.set(bufs.hazards[j+2], 0.45 + 0.06 * Math.sin(vt * 0.009 + j), bufs.hazards[j+3]);
      pet.visible = true;
    }
    for (; familiarCount < familiars.length; familiarCount++) familiars[familiarCount].visible = false;
    const enemies = bufs.enemies;
    let ei = 0;
    let hasBountyEnemy = false;
    let bountyEx = 0;
    let bountyEz = 0;
    let bountySp = 0;
    let bountyHpRatio = 1;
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
      const bounty = (flags & 2048) !== 0;
      const roaming = (flags & 4096) !== 0;
      const shiny = (flags & 8192) !== 0;
      const capturable = (flags & 16384) !== 0;
      const apexLord = (flags & 32768) !== 0;
      const apexP2 = (flags & 65536) !== 0;
      const moltenArmor = (flags & 131072) !== 0;
      const channeling = (flags & 262144) !== 0;
      const vulnerable = (flags & 524288) !== 0;
      const sc = swarm ? 1.15 : (flags & 512) ? 0.88 : apexLord ? 3.25 : boss ? 2.75 : elite ? 1.98 : treasure || roaming ? 1.65 : 1.48;

      const slot = enemyPool[ei++];
      slot.sprite.castShadow = !swarm;
      const texMat = spiritMat(sp, eFace < 0, boss ? 2 : elite ? 1 : 0, treasure || shiny);
      if (slot.spriteMat.map !== texMat.map) {
        slot.spriteMat.map = texMat.map;
        slot.spriteMat.needsUpdate = true;
      }
      const windup = state === 1 && !frozen && !broken;
      const charging = state === 2 && !frozen && !broken;
      const jitter = windup ? Math.sin(vt * 0.06) * 0.08 : broken ? Math.sin(vt * 0.03 + i) * 0.05 : 0;
      const hop = frozen || broken ? 0 : Math.abs(Math.sin(vt * (treasure ? 0.015 : 0.009) + i));
      const squashX = frozen
        ? 1.0
        : broken
          ? 1.12
          : windup
            ? 1.18
            : charging
              ? 1.24
              : 1 + Math.sin(vt * 0.018 + i) * 0.06 + (eFlash > 0.1 ? 0.14 : 0);
      const squashY = frozen
        ? 1.0
        : broken
          ? 0.88
          : windup
            ? 0.84
            : charging
              ? 0.82
              : 1 - Math.sin(vt * 0.018 + i) * 0.06 - (eFlash > 0.1 ? 0.12 : 0);

      const foe = sp - db.species.length;
      const buried = foe === 0 && windup;
      if (foe === 4 && windup) {
        for (const side of [-1, 1]) {
          if (echoCount >= echoes.length) break;
          const echo = echoes[echoCount++];
          echo.visible = true;
          echo.position.set(ex + side * 1.25, 0.72, ez + Math.sin(vt * 0.01) * 0.5);
          echo.scale.set(side * sc, sc, 1);
        }
      }
      slot.sprite.visible = !buried;
      slot.sprite.scale.set(sc * squashX * PADDED_SCALE, sc * squashY * PADDED_SCALE, 1);
      slot.sprite.rotation.z = broken
        ? Math.sin(vt * 0.02 + i) * 0.14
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
      slot.uniforms.uLift.value = boss || elite || treasure ? 0.22 : 0.18;
      slot.uniforms.uFlashAmount.value = eFlash > 0.05 ? Math.min(1.0, eFlash) : 0;
      if (channeling) {
        slot.uniforms.uOutlineColor.value.setHex(Math.sin(vt * 0.04) > 0 ? 0x6ef7ff : 0xff3b5c);
        slot.uniforms.uOutlineAlpha.value = 0.98;
        slot.uniforms.uRimColor.value.setHex(0x88f7ff);
        slot.uniforms.uRimStrength.value = 0.45;
      } else if (moltenArmor) {
        slot.uniforms.uOutlineColor.value.setHex(0xff7a18);
        slot.uniforms.uOutlineAlpha.value = 0.9 + 0.1 * Math.sin(vt * 0.025);
        slot.uniforms.uRimColor.value.setHex(0xffaa44);
        slot.uniforms.uRimStrength.value = 0.40;
      } else if (vulnerable) {
        slot.uniforms.uOutlineColor.value.setHex(0xffe96a);
        slot.uniforms.uOutlineAlpha.value = 0.85 + 0.15 * Math.sin(vt * 0.03);
        slot.uniforms.uRimColor.value.setHex(0xffe988);
        slot.uniforms.uRimStrength.value = 0.36;
      } else if (windup) {
        slot.uniforms.uOutlineColor.value
          .copy(WINDUP_COL_A)
          .lerp(WINDUP_COL_B, 0.5 + 0.5 * Math.sin(vt * 0.028));
        slot.uniforms.uOutlineAlpha.value = 0.95;
        slot.uniforms.uRimColor.value.setHex(0xff9966);
        slot.uniforms.uRimStrength.value = 0.42;
      } else if (apexLord) {
        slot.uniforms.uOutlineColor.value.setHex(apexP2 ? 0xff3b6b : 0xffcf5c);
        slot.uniforms.uOutlineAlpha.value = apexP2 ? 0.92 + 0.08 * Math.sin(vt * 0.024) : 0.95;
        slot.uniforms.uRimColor.value.setHex(apexP2 ? 0xff7090 : 0xffdd88);
        slot.uniforms.uRimStrength.value = 0.42;
      } else if (boss) {
        slot.uniforms.uOutlineColor.value.setHex(enraged ? 0xff3878 : 0xe85cff);
        slot.uniforms.uOutlineAlpha.value = enraged
          ? 0.88 + 0.12 * Math.sin(vt * 0.022)
          : 0.92;
        slot.uniforms.uRimColor.value.setHex(enraged ? 0xff7898 : 0xe69eff);
        slot.uniforms.uRimStrength.value = 0.38;
      } else if (capturable) {
        slot.uniforms.uOutlineColor.value.setHex(shiny ? 0xffe552 : 0x6bf5ff);
        slot.uniforms.uOutlineAlpha.value = 0.72 + 0.28 * Math.sin(vt * 0.032);
        slot.uniforms.uRimColor.value.setHex(shiny ? 0xffe978 : 0x99f8ff);
        slot.uniforms.uRimStrength.value = 0.42;
      } else if (roaming) {
        slot.uniforms.uOutlineColor.value.setHex(shiny ? 0xffe552 : 0xff7af5);
        slot.uniforms.uOutlineAlpha.value = 0.9;
        slot.uniforms.uRimColor.value.setHex(0xffb8f8);
        slot.uniforms.uRimStrength.value = 0.36;
      } else if (bounty) {
        slot.uniforms.uOutlineColor.value.setHex(0xff6b4a);
        slot.uniforms.uOutlineAlpha.value = 0.92;
        slot.uniforms.uRimColor.value.setHex(0xff9e80);
        slot.uniforms.uRimStrength.value = 0.36;
      } else if (elite) {
        slot.uniforms.uOutlineColor.value.setHex(0xffbe4d);
        slot.uniforms.uOutlineAlpha.value = 0.88;
        slot.uniforms.uRimColor.value.setHex(0xffd27a);
        slot.uniforms.uRimStrength.value = 0.36;
      } else if (treasure) {
        slot.uniforms.uOutlineColor.value.setHex(0xffe26a);
        slot.uniforms.uOutlineAlpha.value = 0.88;
        slot.uniforms.uRimColor.value.setHex(0xffee99);
        slot.uniforms.uRimStrength.value = 0.38;
      } else if (broken) {
        slot.uniforms.uOutlineColor.value.setHex(0xffd966);
        slot.uniforms.uOutlineAlpha.value = 0.75;
        slot.uniforms.uRimColor.value.setHex(0xffe699);
        slot.uniforms.uRimStrength.value = 0.32;
      } else {
        // Normal enemies: crisp dark-ink silhouette outline + subtle cool rim light
        slot.uniforms.uOutlineColor.value.setHex(0x161224);
        slot.uniforms.uOutlineAlpha.value = 0.82;
        slot.uniforms.uRimColor.value.setHex(0xb8d4ff);
        slot.uniforms.uRimStrength.value = 0.28;
      }
      if (capturable) {
        slot.spriteMat.emissive.set(shiny ? 0xffe552 : 0x6bf5ff).multiplyScalar(0.35 + Math.sin(vt * 0.032) * 0.2);
      } else if (broken) {
        slot.spriteMat.emissive.set(0xffdf6b).multiplyScalar(0.38 + Math.sin(vt * 0.02) * 0.14);
      } else if (treasure) {
        slot.spriteMat.emissive.set(0xffe066).multiplyScalar(0.42 + Math.sin(vt * 0.016) * 0.16);
      } else if (frozen) {
        slot.spriteMat.emissive.set(0x52dcff).multiplyScalar(0.52);
      } else if (enraged) {
        slot.spriteMat.emissive.set(0xff2e63).multiplyScalar(0.35 + Math.sin(vt * 0.015) * 0.14);
      } else if (windup) {
        slot.spriteMat.emissive.set(0xff6b35).multiplyScalar(0.36);
      } else if (boss) {
        slot.spriteMat.emissive.set(0x7a2b8f).multiplyScalar(0.20);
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

      slot.spriteMat.color.set(0xffffff);
      slot.shadow.visible = true;
      slot.shadow.position.set(ex, 0.025, ez + 0.08);
      slot.shadow.scale.set(sc * 1.12, sc * 0.68, 1);

      const showRing = !swarm && (treasure || boss || apexLord || elite || windup || frozen || broken || bounty || roaming || capturable);
      slot.ring.visible = showRing;
      slot.ring.position.set(ex, 0.05, ez);
      slot.ring.scale.setScalar(
        treasure
          ? sc * (1.05 + Math.sin(vt * 0.012) * 0.14)
          : boss || elite || windup || frozen || broken
            ? sc * 0.92
            : sc * 0.72,
      );
      slot.ringMat.opacity = treasure || boss || elite || windup || frozen || broken ? 0.78 : 0.45;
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
        slot.ring.visible = true;
        slot.ringMat.color.set(0xffd337);
        slot.ringMat.opacity = 1;
        if (emitStatus) fxDirector.emitAmbient(ex, ez, 7);
      }
      if (windup && foe === 1) {
        slot.ring.visible = true;
        slot.ringMat.color.set(0x6dffff);
        slot.ring.position.set(ex + enemies[i+10]*0.45, 0.06, ez + enemies[i+11]*0.45);
      }
      if (windup && foe === 2) {
        slot.ring.visible = true;
        slot.ringMat.color.set(0x94ff74);
        slot.ring.scale.setScalar(2 + 8 * ((vt % 620) / 620));
        slot.ringMat.opacity = 0.25;
      }
      const showHp = !swarm && !buried && (foe === 4 || hpRatio < 0.999 || elite || boss || treasure) && hpRatio > 0;
      slot.hpBg.visible = slot.hpFill.visible = showHp;
      if (showHp) {
        const hy = sc * 0.98 + 0.16;
        slot.hpBg.position.set(ex, hy, ez + 0.05);
        slot.hpBg.scale.set(boss ? 1.8 : elite ? 1.2 : 0.85, 1, 1);
        const w = (boss ? 1.8 : elite ? 1.2 : 0.85) * Math.max(0.03, hpRatio);
        slot.hpFill.scale.set(w / 0.82, 1, 1);
        slot.hpFill.position.set(
          ex - ((boss ? 1.8 : elite ? 1.2 : 0.85) * 0.82 * (1 - hpRatio)) * 0.5,
          hy,
          ez + 0.06,
        );
        slot.hpFillMat.color.set(
          treasure ? 0xffe26a : broken ? 0xffd147 : enraged ? 0xff2e63 : boss ? 0xff52b8 : elite ? 0xffb647 : 0xff5e66,
        );
      }

      if (bounty && hpRatio > 0) {
        hasBountyEnemy = true;
        bountyEx = ex;
        bountyEz = ez;
        bountySp = sp;
        bountyHpRatio = hpRatio;
        slot.ringMat.color.set(0xff6b4a);
        slot.ringMat.opacity = 0.95;
        if (emitStatus) fxDirector.emitAmbient(ex, ez, 0);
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
          overlayWaypoints.push(makeWaypoint("treasure", ex, 0.8, ez, 0, 7));
        }
        if (bounty) {
          overlayWaypoints.push(
            makeWaypoint(
              "bounty_target",
              ex,
              sc * 1.45 + 0.9,
              ez,
              hpRatio,
              0,
              bufs.poi?.kind === "bounty_target" ? bufs.poi.timer : undefined,
              sp,
            ),
          );
        }
      }
    }
    for (; echoCount < echoes.length; echoCount++) echoes[echoCount].visible = false;
    for (; ei < ENEMY_POOL; ei++) {
      const s = enemyPool[ei];
      s.sprite.visible = s.shadow.visible = s.ring.visible = s.hpBg.visible = s.hpFill.visible = false;
    }

    if (onOverlay) {
      const pScreen = projectPt(pxW, 1.0, pzW);
      const avoidPlayer = (wp: OverlayWaypoint): OverlayWaypoint => {
        if (wp.onScreen && Math.hypot(wp.x - pScreen.sx, wp.y - pScreen.sy) < 56) {
          return { ...wp, y: Math.max(68, pScreen.sy - 68) };
        }
        return wp;
      };
      const haz = bufs.hazards;
      for (let i = 0; i + 6 < haz.length; i += 7) {
        if (Math.floor(haz[i]) === 9) {
          overlayWaypoints.push(
            avoidPlayer(makeWaypoint("shrine", haz[i + 2], 2.55, haz[i + 3], haz[i + 5], Math.floor(haz[i + 1]))),
          );
        }
      }
      const poi = bufs.poi;
      if (poi) {
        if (poi.kind === "shard_cluster") {
          overlayWaypoints.push(
            avoidPlayer(makeWaypoint("shard_cluster", poi.x, 2.75, poi.y, poi.progress, poi.elem, poi.timer)),
          );
        } else if (poi.kind === "cursed_obelisk") {
          overlayWaypoints.push(
            avoidPlayer(makeWaypoint("cursed_obelisk", poi.x, 2.7, poi.y, poi.progress, poi.elem, poi.timer)),
          );
        } else if (poi.kind === "pact_shrine") {
          overlayWaypoints.push(
            avoidPlayer(makeWaypoint("pact_shrine", poi.x, 2.7, poi.y, poi.progress, poi.elem, poi.timer)),
          );
        } else if (poi.kind === "bounty_target" && !hasBountyEnemy) {
          overlayWaypoints.push(
            makeWaypoint(
              "bounty_target",
              poi.x,
              2.2,
              poi.y,
              poi.progress,
              poi.elem,
              poi.timer,
              poi.species ?? undefined,
            ),
          );
        }
      }
      const ext = bufs.extraction;
      if (ext) {
        overlayWaypoints.unshift(
          avoidPlayer(
            makeWaypoint(
              "extraction",
              ext.x,
              3.4,
              ext.y,
              ext.progress,
              7,
              ext.timer,
              undefined,
              ext.mult,
            ),
          ),
        );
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
    const power = moves.update(bufs.moves, bufs.paused ? 0 : vdt);
    bloom.enabled = prefs.bloom > 0.005;
    bloom.strength = prefs.bloom * 0.24;
    fxDirector.sync(
      bufs.bullets,
      bufs.hazards,
      bufs.fx,
      vdt,
      (popup) => {
        if(!prefs.numbers && !popup.reaction)return;
        const [sx, sy] = project(popup.x, popup.y, popup.playerHit ? 1.35 : 1.15);
        onPopup(sx, sy, popup);
      },
      (amt) => feel.addShake(amt),
      true,
      true,
    );
    if (!bufs.paused && bufs.fx.length > 0) {
      feel.checkHitstop(bufs.fx);
    }

    // Sync physical elemental shrine monolith with active shrine hazard (kind === 9)
    let hasShrine = false;
    const hazArr = bufs.hazards;
    for (let i = 0; i + 6 < hazArr.length; i += 7) {
      if (Math.floor(hazArr[i]) === 9) {
        hasShrine = true;
        const elemIdx = Math.floor(hazArr[i + 1]);
        const sx = hazArr[i + 2];
        const sz = hazArr[i + 3];
        const prog = Math.min(1, Math.max(0, hazArr[i + 5]));
        shrineGroup.visible = true;
        shrineGroup.position.set(sx, 0, sz);
        shrineHaloMat.color.set(palette[elemIdx] || "#6eeeff");
        shrineHaloMat.opacity = 0.45 + prog * 0.4 + 0.14 * Math.sin(vt * 0.008);
        const hs = 2.0 + prog * 0.9 + Math.sin(vt * 0.006) * 0.18;
        shrineHalo.scale.set(hs, hs, 1);
        break;
      }
    }
    if (!hasShrine) shrineGroup.visible = false;

    // Sync Shard Cluster, Cursed Obelisk & Bounty Target 3D markers
    const activePoi = bufs.poi;
    if (wild && activePoi?.kind === "shard_cluster") {
      const ratio = Math.min(1, Math.max(0.03, activePoi.progress));
      shardClusterGroup.visible = true;
      shardClusterGroup.position.set(activePoi.x, 0, activePoi.y);
      shardClusterHaloMat.opacity = 0.48 + 0.2 * Math.sin(vt * 0.007);
      const pulse = 1 + Math.sin(vt * 0.006) * 0.08;
      shardClusterRing.scale.setScalar(pulse);
      shardClusterRingMat.opacity = 0.52 + 0.22 * Math.sin(vt * 0.008);
      shardHpFill.scale.set(ratio, 1, 1);
      shardHpFill.position.x = -0.71 * (1 - ratio);
    } else {
      shardClusterGroup.visible = false;
    }

    if (wild && activePoi?.kind === "cursed_obelisk") {
      const prog = Math.min(1, Math.max(0, activePoi.progress));
      obeliskGroup.visible = true;
      obeliskGroup.position.set(activePoi.x, 0, activePoi.y);
      obeliskHaloMat.opacity = 0.48 + prog * 0.42 + 0.16 * Math.sin(vt * 0.008);
      const hs = 2.2 + prog * 0.9 + Math.sin(vt * 0.006) * 0.16;
      obeliskHalo.scale.set(hs, hs, 1);
      obeliskRingMat.opacity = 0.62 + 0.28 * Math.sin(vt * 0.009);
      obeliskFill.scale.setScalar(Math.max(0.08, prog));
      obeliskFillMat.opacity = 0.18 + prog * 0.34;
    } else {
      obeliskGroup.visible = false;
    }

    if (wild && activePoi?.kind === "pact_shrine") {
      const prog = Math.min(1, Math.max(0, activePoi.progress));
      pactShrineGroup.visible = true;
      pactShrineGroup.position.set(activePoi.x, 0, activePoi.y);
      pactHaloMat.opacity = 0.5 + prog * 0.42 + 0.16 * Math.sin(vt * 0.008);
      const hs = 2.3 + prog * 0.85 + Math.sin(vt * 0.006) * 0.14;
      pactHalo.scale.set(hs, hs, 1);
      pactRingMat.opacity = 0.65 + 0.25 * Math.sin(vt * 0.009);
      pactFill.scale.setScalar(Math.max(0.08, prog));
      pactFillMat.opacity = 0.2 + prog * 0.35;
    } else {
      pactShrineGroup.visible = false;
    }

    if (wild && hasBountyEnemy) {
      bountyMarkerGroup.visible = true;
      bountyMarkerGroup.position.set(bountyEx, 0, bountyEz);
      bountyCrest.position.y = 2.55 + Math.sin(vt * 0.008) * 0.18;
      const bp = 1 + Math.sin(vt * 0.01) * 0.12;
      bountyRing.scale.setScalar(bp);
      bountyRingMat.opacity = 0.68 + 0.22 * Math.sin(vt * 0.009);
      void bountySp;
      void bountyHpRatio;
    } else {
      bountyMarkerGroup.visible = false;
    }

    const activeExt = bufs.extraction;
    if (wild && activeExt) {
      const prog = Math.min(1, Math.max(0, activeExt.progress));
      extractionGroup.visible = true;
      extractionGroup.position.set(activeExt.x, 0, activeExt.y);
      const pulse = 1 + Math.sin(vt * 0.008) * 0.045;
      extractOuterRing.scale.setScalar(pulse);
      extractOuterRingMat.color.set(0x3ae6db).lerp(new T.Color(0xf5cf62), prog);
      extractOuterRingMat.opacity = 0.72 + 0.16 * Math.sin(vt * 0.01);
      extractInnerRing.rotation.z = vt * 0.0018 * (1 + prog * 2.5);
      extractInnerRing.scale.setScalar(0.85 + prog * 0.45);
      extractInnerRingMat.opacity = 0.55 + prog * 0.25;
      extractFill.scale.setScalar(Math.max(0.08, prog));
      extractFillMat.color.set(0x2fd8cf).lerp(new T.Color(0xf5cf62), prog);
      extractFillMat.opacity = 0.11 + prog * 0.22;
      const pPulse = 0.94 + Math.sin(vt * 0.011) * 0.07 + prog * 0.14;
      extractPillarOuter.scale.set(pPulse, 1, pPulse);
      extractPillarOuterMat.color.set(0x22d6cc).lerp(new T.Color(0xdcb94a), prog * 0.55);
      extractPillarOuterMat.opacity = 0.09 + prog * 0.1 + 0.03 * Math.sin(vt * 0.009);
      extractPillarCore.scale.set(0.9 + prog * 0.35, 1, 0.9 + prog * 0.35);
      extractPillarCoreMat.opacity = 0.14 + prog * 0.16;
      const hs = 2.6 + prog * 0.9 + Math.sin(vt * 0.007) * 0.2;
      extractHalo.scale.set(hs, hs, 1);
      extractHaloMat.color.set(0x56e8dc).lerp(new T.Color(0xf5d46e), prog);
      extractHaloMat.opacity = 0.26 + prog * 0.18;
      if (emitStatus && !bufs.paused) {
        fxDirector.emitAmbient(activeExt.x, activeExt.y, 7);
      }
    } else {
      extractionGroup.visible = false;
    }

    // Lighting & atmosphere (all-weather transparent HD-2D palette + biome & phenomenon sync)
    const day = Math.max(0, Math.sin(((minutes - 360) * Math.PI) / 720));
    const phen = wild && (bufs.phenomenonT ?? 0) > 0 ? (bufs.phenomenon ?? 0) : 0;

    // Night is a clear moonlit indigo-blue (never dark mud)
    let targetSky = new T.Color(0x86a8f0).lerp(new T.Color(0x9ec0f2), day);
    let targetGround = new T.Color(0x465278).lerp(new T.Color(0x4f566e), day);
    let targetSun = new T.Color(0x9ebcff).lerp(new T.Color(0xffd28a), day);
    let targetFog = new T.Color(0x3a4a78).lerp(new T.Color(0xe6d0a8), day);
    let targetPhenTint = new T.Color(1, 1, 1);
    let targetDustCol = new T.Color(0xffe49e);
    let targetRayCol = new T.Color(0xffd98a);
    let targetRayOp = map === 1 ? 0.0 : 0.11;
    let targetSkyInt = 0.85 + day * 0.13;
    let targetSunInt = 1.45 + day * 1.20;
    let targetWind = q === 0 ? 0.38 : 1.0;
    let lampGlowBase = 0.42 + (1 - day) * 0.36;

    // Biome atmospheres (Ember Caldera=3, Frostspire Tundra=4, Stormvault Ruins=5)
    if (map === 3) {
      targetSky = new T.Color(0x98645c).lerp(new T.Color(0xd29c7a), day);
      targetGround = new T.Color(0x462a2a).lerp(new T.Color(0x5a3830), day);
      targetSun = new T.Color(0xff8e5a).lerp(new T.Color(0xffb878), day);
      targetFog = new T.Color(0x422624).lerp(new T.Color(0x6c4238), day);
      targetDustCol = new T.Color(0xff9652);
      targetRayCol = new T.Color(0xffa466);
      targetRayOp = 0.08;
    } else if (map === 4) {
      targetSky = new T.Color(0x7aa4e8).lerp(new T.Color(0xb8d8fa), day);
      targetGround = new T.Color(0x445878).lerp(new T.Color(0x647a96), day);
      targetSun = new T.Color(0xb6d6ff).lerp(new T.Color(0xeef6ff), day);
      targetFog = new T.Color(0x3a527a).lerp(new T.Color(0xb6cfe8), day);
      targetDustCol = new T.Color(0xe8f6ff);
      targetRayCol = new T.Color(0xd8eeff);
      targetRayOp = 0.09;
    } else if (map === 5) {
      targetSky = new T.Color(0x6d74b8).lerp(new T.Color(0x98a4d8), day);
      targetGround = new T.Color(0x3a3e60).lerp(new T.Color(0x4c5278), day);
      targetSun = new T.Color(0xb4c2ff).lerp(new T.Color(0xd8e0ff), day);
      targetFog = new T.Color(0x2d3254).lerp(new T.Color(0x4a5078), day);
      targetDustCol = new T.Color(0xc6b8ff);
      targetRayCol = new T.Color(0xb8c2ff);
      targetRayOp = 0.09;
    }

    if (phen === 1) {
      // Starfall Storm: clear indigo-violet moonlight + cool starlight rays
      targetSky = new T.Color(0x889aff);
      targetGround = new T.Color(0x3c446c);
      targetSun = new T.Color(0xd4e2ff);
      targetFog = new T.Color(0x364272);
      targetPhenTint = new T.Color(0.88, 0.91, 1.06);
      targetDustCol = new T.Color(0xc8e4ff);
      targetRayCol = new T.Color(0xa6c4ff);
      targetRayOp = 0.11;
      targetSkyInt = 0.96;
      targetSunInt = 1.65;
      targetWind = q === 0 ? 0.55 : 1.5;
      lampGlowBase = 0.68;
    } else if (phen === 2) {
      // Blood Moon: readable plum-rose twilight + warm amber braziers
      targetSky = new T.Color(0xa86078);
      targetGround = new T.Color(0x442a3a);
      targetSun = new T.Color(0xff8470);
      targetFog = new T.Color(0x522e40);
      targetPhenTint = new T.Color(1.04, 0.84, 0.86);
      targetDustCol = new T.Color(0xff9a78);
      targetRayCol = new T.Color(0xff8a72);
      targetRayOp = 0.10;
      targetSkyInt = 0.88;
      targetSunInt = 1.70;
      targetWind = q === 0 ? 0.45 : 1.2;
      lampGlowBase = 0.82;
    } else if (phen === 3) {
      // Tailwind Surge: sunlit emerald-gold gale + 2.6x wind sway
      targetSky = new T.Color(0xc4ebd2);
      targetGround = new T.Color(0x44584c);
      targetSun = new T.Color(0xffe99c);
      targetFog = new T.Color(0xc8e6be);
      targetPhenTint = new T.Color(0.98, 1.05, 0.95);
      targetDustCol = new T.Color(0xeaffb0);
      targetRayCol = new T.Color(0xeaffb8);
      targetRayOp = 0.12;
      targetSkyInt = 1.08;
      targetSunInt = 2.45;
      targetWind = q === 0 ? 0.9 : 2.6;
      lampGlowBase = 0.36;
    }

    const lerpK = 1 - Math.exp(-vdt * 1.8);
    // Dramatic diagonal Golden-Hour / Moonlit sun casting sculptural shadows
    sun.position.set(px - 14, 10.5, pz + 7.5);
    sun.target.position.set(px, 0, pz);
    sky.color.lerp(targetSky, lerpK);
    sky.groundColor.lerp(targetGround, lerpK);
    sky.intensity += (targetSkyInt - sky.intensity) * lerpK;
    sun.color.lerp(targetSun, lerpK);
    sun.intensity += (targetSunInt - sun.intensity) * lerpK;
    fog.color.lerp(targetFog, lerpK);
    dustMat.color.lerp(targetDustCol, lerpK);

    // Update terrain, water, foliage & volumetric God-Ray uniforms
    const sec = vt / 1000;
    foliageShared.uTime.value = sec;
    foliageShared.uWindStrength.value += (targetWind - foliageShared.uWindStrength.value) * lerpK;
    godRayUniforms.uTime.value = sec;
    godRayUniforms.uColor.value.lerp(targetRayCol, lerpK);
    godRayUniforms.uOpacity.value += (targetRayOp - godRayUniforms.uOpacity.value) * lerpK;
    godRayRig.visible = map !== 1;
    godRayRig.position.set(
      Math.round(px / 10) * 10,
      0,
      Math.round(pz / 10) * 10,
    );

    if (terrainUniforms) {
      terrainUniforms.uTime.value = sec;
      terrainUniforms.uPhenTint.value.lerp(targetPhenTint, lerpK);
    }
    if (waterUniforms) {
      waterUniforms.uTime.value = sec;
      waterUniforms.uLight.value = 0.58 + day * 0.44;
      waterUniforms.uPhenTint.value.lerp(targetPhenTint, lerpK);
      waterUniforms.uFogColor.value.copy(fog.color);
      waterUniforms.uFogDensity.value = fog.density;
    }
    for (let i = 0; i < lampGlowSprites.length; i++) {
      const sp = lampGlowSprites[i];
      const flick = 0.90 + 0.14 * Math.sin(vt * 0.011 + i * 2.1) + 0.06 * Math.sin(vt * 0.023 + i);
      (sp.material as T.SpriteMaterial).opacity = lampGlowBase * flick;
    }
    for (let i = 0; i < lamps.length; i++) {
      if (lamps[i].position.y > -50) {
        lamps[i].intensity = 2.6 + 0.55 * Math.sin(vt * 0.012 + i * 1.9);
      }
    }

    const windDrift = phen === 3 ? 2.6 : 1.0;
    dust.position.set(
      px + Math.sin(vt * 0.0004 * windDrift) * (phen === 3 ? 2.8 : 1.2),
      map === 4 ? (-(sec * 0.65) % 2.4) + 1.2 : Math.sin(vt * 0.001) * 0.32,
      pz,
    );
    dust.rotation.y = vt * 0.000045 * windDrift;

    // Smooth camera tracking + tiered trauma-based shake & subtle FOV punch
    flash *= Math.exp(-vdt * 8);
    const baseFov = wild ? 30.5 : 31.5;
    const targetFov = baseFov - power * 0.6 + feelFrame.fovBoost + (dashT > 0.01 ? 0.55 : 0);
    if (Math.abs(cam.fov - targetFov) > 0.02) {
      cam.fov += (targetFov - cam.fov) * (1 - Math.exp(-12 * vdt));
      cam.updateProjectionMatrix();
    }
    camX += (px - camX) * (1 - Math.exp(-10 * vdt));
    camZ += (pz - camZ) * (1 - Math.exp(-10 * vdt));
    const swayX = titleCam ? Math.sin(t * 0.0004) * 1.45 : 0;
    const focus = new T.Vector3(
      camX + swayX,
      titleCam ? 0.85 : 0.65,
      camZ - (map === 1 ? 0 : wild ? 0.85 : 1.1),
    );
    // Classic HD-2D ~30° diorama pitch: vertical props, arches & scaled sprites stand tall!
    const dist = map === 1 ? 11.6 : wild ? (cam.aspect < 1 ? 25.5 : 21.8) : 15.4;
    cam.position
      .copy(focus)
      .add(
        new T.Vector3(
          (flash * Math.sin(vt * 0.1) * 0.14 * prefs.shake) + feelFrame.ox,
          dist * (titleCam ? 0.54 : wild ? 0.50 : 0.52) + feelFrame.oy,
          dist * (wild ? 0.865 : 0.855),
        ),
      );
    cam.lookAt(focus);

    moves.setSceneLight(0.76 + day * 0.24);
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

  const villageProps = new T.Group();
  scene.add(villageProps);
  let lastFacKey = "";
  const setVillageFacilities = (levels: number[], activeMap: number) => {
    villageProps.visible = activeMap === 0;
    const key = levels.join(",");
    if (key === lastFacKey) return;
    lastFacKey = key;
    while (villageProps.children.length > 0) {
      const ch = villageProps.children.pop()!;
      villageProps.remove(ch);
    }
    const addBeacon = (x: number, y: number, z: number, color: number, sx: number, sy: number, sz: number) => {
      const m = new T.Mesh(
        new T.BoxGeometry(sx, sy, sz),
        new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.75, roughness: 0.35 }),
      );
      m.position.set(x, y, z);
      villageProps.add(m);
    };
    // 0: Camp Waystation (eastern trail gate lanterns & banner)
    if ((levels[0] ?? 0) >= 1) {
      addBeacon(16.5, 1.35, 7.2, 0xffc663, 0.32, 0.55, 0.32);
      addBeacon(16.5, 1.35, 8.8, 0xffc663, 0.32, 0.55, 0.32);
    }
    if ((levels[0] ?? 0) >= 2) {
      addBeacon(17.5, 1.8, 6.8, 0xffe082, 0.45, 0.9, 0.12);
    }
    // 1: Bounty Tavern (glowing notice board next to Rowan at (7,6))
    if ((levels[1] ?? 0) >= 1) {
      addBeacon(6.1, 1.1, 5.7, 0xff8a5b, 0.85, 0.95, 0.18);
    }
    if ((levels[1] ?? 0) >= 2) {
      addBeacon(6.1, 1.75, 5.7, 0xffd166, 0.28, 0.28, 0.28);
    }
    // 2: Spirit Pasture (crystal totem beside Mira at (12,6))
    if ((levels[2] ?? 0) >= 1) {
      addBeacon(13.2, 0.95, 5.4, 0x7cf7ff, 0.36, 1.2, 0.36);
    }
    if ((levels[2] ?? 0) >= 2) {
      addBeacon(14.0, 0.85, 5.9, 0x95f5b8, 0.28, 0.95, 0.28);
    }
    // 3: Apex Monument (radiant pedestal in central plaza)
    if ((levels[3] ?? 0) >= 1) {
      addBeacon(10.6, 0.65, 8.8, 0xd8b4ff, 0.9, 1.1, 0.9);
      addBeacon(10.6, 1.55, 8.8, 0xffe670, 0.36, 0.46, 0.36);
    }
  };

  requestAnimationFrame(tick);
  return {
    initial: q,
    quality,
    hit: () => (flash = 1),
    setTitleCamera: (v: boolean) => {
      titleCam = v;
    },
    setVillageFacilities,
    stats: () => stats,
  };
}
