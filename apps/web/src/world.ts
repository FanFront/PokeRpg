import { effects } from "./effects";
import * as T from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { actor, texture, spirit, noise } from "./art";
import db from "../../../content/data/vale.json";
import type { Game } from "./pkg/game_wasm";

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
export function world(
  canvas: HTMLCanvasElement,
  read: () => Game,
  frame: () => Float32Array,
) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: "high-performance",
  });
  renderer.info.autoReset = false;
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(31, 1, 0.1, 65);
  const sun = new T.DirectionalLight(0xffe1ad, 2),
    sky = new T.HemisphereLight(0xfff7ed, 0xd0a2a0, 1.7);
  scene.add(sun, sky, sun.target);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -14,
    right: 14,
    bottom: -14,
    top: 14,
    far: 60,
  });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  const fog = new T.FogExp2(0xffebba, 0.017);
  scene.fog = fog;
  scene.background = fog.color;
  const comp = new EffectComposer(renderer),
    bloom = new UnrealBloomPass(new T.Vector2(512, 256), 0.32, 0.3, 1);
  comp.addPass(new RenderPass(scene, cam));
  comp.addPass(bloom);
  comp.addPass(tilt);
  comp.addPass(new OutputPass());
  const plane = new T.PlaneGeometry(),
    box = new T.BoxGeometry(),
    mats = new Map<string, T.MeshLambertMaterial>();
  function mat(key: string, source?: () => HTMLCanvasElement) {
    if (!mats.has(key)) {
      let map = null;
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
      if (key == "#ffbc53") m.emissive.set(0xff9126).multiplyScalar(3);
      mats.set(key, m);
    }
    return mats.get(key)!;
  }
  const hero = new T.Mesh(
      plane,
      mat("@", () => actor("@")),
    ),
    left = new T.Mesh(plane, mat("#ffffff")),
    right = left.clone();
  const director = effects(scene, left, right);
  const shadow = new T.Mesh(
    new T.CircleGeometry(0.37, 16),
    new T.MeshBasicMaterial({
      color: 0x202539,
      transparent: true,
      opacity: 0.36,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  for (let m of [hero, left, right]) {
    m.renderOrder = 5;
    m.castShadow = true;
    m.rotation.x = -0.28;
    scene.add(m);
  }
  hero.scale.set(1.1, 1.3, 1);
  const footprints = [shadow.clone(), shadow.clone()];
  scene.add(shadow, ...footprints);
  const terrain = new T.Group();
  scene.add(terrain);
  const groves: { mesh: T.InstancedMesh; trees: T.Matrix4[] }[] = [];
  let clipped = "";
  function clearSight(x: number, z: number, fight: boolean) {
    const key = [x, z, fight].join(":");
    if (key == clipped) return;
    clipped = key;
    for (const mesh of terrain.children) {
      if (["W", "R", "bush"].includes(mesh.name)) mesh.visible = !fight;
    }
    for (const { mesh, trees } of groves) {
      trees.forEach((matrix, i) => {
        const [tx, ty, tz] = matrix.elements.slice(12);
        if (
          tz >= z - 0.3 &&
          tz - z < (fight ? 7 : 3.8) &&
          Math.abs(tx - x) < (fight ? 3.7 : 1.6)
        ) {
          const reduced = matrix.clone().scale(new T.Vector3(0.28, 0.28, 0.28));
          reduced.elements[13] -= matrix.elements[0] * 0.32;
          mesh.setMatrixAt(i, reduced);
        } else mesh.setMatrixAt(i, matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
  let current = -1,
    q = 1,
    lost = false;
  const lamps = Array.from(
    { length: 4 },
    () => new T.PointLight(0xff9939, 2, 4),
  );
  scene.add(...lamps);
  function height(x: number, z: number) {
    return current === 2 && x >= 13 && z <= 8
      ? x === 13
        ? z == 8
          ? 0.15
          : z == 7
            ? 0.35
            : 0.55
        : 0.55
      : 0;
  }
  function build(map: number) {
    current = map;
    groves.length = 0;
    clipped = "";
    for (const m of terrain.children) (m as T.InstancedMesh).dispose();
    terrain.clear();
    lamps.forEach((l) => l.position.set(0, -100, 0));
    const batches = new Map<string, T.Matrix4[]>(),
      rand = noise(map);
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
      const k = (d ? "b" : "p") + key;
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
        let c = rows[z]?.[x] ?? (map == 1 ? " " : "T");
        if (c == " ") continue;
        let y = height(x, z),
          bridge = map == 2 && [9, 10].includes(x) && c == "=";
        if (c == "~") {
          block("water", x, -0.12, z, 1, 0.02, 1);
          continue;
        }
        // Only exposed banks and raised tiles need cliff side geometry.
        if (
          y ||
          rows[z - 1]?.[x] === "~" ||
          rows[z + 1]?.[x] === "~" ||
          rows[z]?.[x - 1] === "~" ||
          rows[z]?.[x + 1] === "~"
        )
          block("brick", x, y - 0.601, z, 1, 1.2, 1);
        block(
          map == 1 || bridge
            ? "floor"
            : c == "=" || c == "s"
              ? "road" + ((x + z * 3 + 32) % 4)
              : "grass" + ((x * 5 + z + 64) % 4),
          x,
          y,
          z,
          1,
          1,
          0,
          -Math.PI / 2,
        );
        if (bridge)
          for (let s of [-1, 1]) {
            block("#784633", x, y + 0.24, z + s * 0.46, 1, 0.07, 0.08);
            block("#593339", x - 0.4, y + 0.15, z + s * 0.46, 0.1, 0.45, 0.1);
          }
        if (c == "T") {
          let h = 2.45 + rand() * 1.3;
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
        if (c == "." && map != 1 && rand() < 0.6)
          block("flowers", x, y + 0.3, z, 0.9, 0.72, 0, -0.28);
        if (c == "g")
          for (let s of [-0.3, 0.06, 0.35])
            block("bush", x, y + 0.42, z + s, 1, 0.95, 0, -0.22);
        if ("PMNRW".includes(c)) {
          mat(c, () => (c == "W" ? spirit(5) : actor(c)));
          block(c, x, y + 0.61, z, 1.08, 1.27, 0, -0.28);
        }
        if (c == "i") {
          block("#563339", x, y + 0.82, z, 0.09, 1.7, 0.09);
          block("#ffbc53", x, y + 1.53, z, 0.27, 0.37, 0.27);
          for (let a of [1.31, 1.75])
            block("#423144", x, y + a, z, 0.39, 0.09, 0.39);
          block("#a5653d", x, y + 0.15, z, 0.29, 0.32, 0.29);
          lamps[lamp++]?.position.set(x, y + 1.52, z + 0.2);
        }
        if (c == "H" || c == "L") {
          const roof = c == "L" ? "roof" : "blue";
          block("wall", x, 1, z - 0.58, 3, 2, 2);
          for (let side of [-1, 1]) {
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
            for (let j of [0, 1])
              block(
                "#7d4732",
                x + side * 0.94,
                1,
                z + 0.58,
                j ? 0.05 : 0.58,
                j ? 0.8 : 0.06,
                0.05,
              );
            block("floor", x + side * 0.94, 0.51, z + 0.61, 0.8, 0.13, 0.25);
            block("flowers", x + side * 0.94, 0.76, z + 0.7, 0.8, 0.72, 0);
          }
          block("#694139", x + 1, 3.29, z - 0.96, 0.56, 0.12, 0.56);
          block("brick", x + 1, 2.68, z - 0.96, 0.43, 1.23, 0.45);
          block("#482938", x, 0.73, z + 0.47, 1, 1.5, 0.12);
          block("floor", x, 0.68, z + 0.56, 0.76, 1.32, 0.08);
          block("#ffbc53", x + 0.22, 0.75, z + 0.64, 0.1, 0.1, 0.1);
          block("#613541", x, 2.96, z - 0.58, 3.69, 0.16, 0.24);
          if (c == "L") {
            block("#84442c", x, 1.8, z + 0.91, 0.72, 0.66, 0.24);
            block("#ffbc53", x, 1.8, z + 1.05, 0.16, 0.52, 0.08);
            block("#ffbc53", x, 1.8, z + 1.05, 0.52, 0.16, 0.08);
          }
        }
        if (map == 1 && (c == "#" || c == "B")) {
          block("floor", x, 0.75, z, 1, z == 7 ? 0.25 : 1.5, 1);
          if (c == "B")
            for (let j = 0; j < 9; j++)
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
    for (let [k, list] of batches) {
      let name = k.slice(1),
        m = new T.InstancedMesh(
          k[0] == "b" ? box : plane,
          name == "water" ? water : mat(name),
          list.length,
        );
      list.reverse().forEach((v, i) => m.setMatrixAt(i, v));
      m.receiveShadow = true;
      m.castShadow =
        !/^(grass|road)/.test(name) &&
        !["water", "flowers", "brick"].includes(name);
      if (name == "tree" || name == "gold")
        groves.push({ mesh: m, trees: list });
      m.name = name;
      terrain.add(m);
    }
  }
  const dustGeo = new T.BufferGeometry(),
    rand = noise(4);
  dustGeo.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      Array.from({ length: 1200 }, (_, i) =>
        i % 3 == 1 ? rand() * 4 : rand() * 24 - 12,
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
    let scale =
      software && q == 0
        ? Math.min(1, 720 / innerWidth)
        : Math.min(devicePixelRatio, [1, 1.5, 2][q]);
    renderer.setPixelRatio(scale);
    renderer.setSize(innerWidth, innerHeight, false);
    comp.setPixelRatio(scale);
    comp.setSize(innerWidth, innerHeight);
  }
  function quality(n: number) {
    q = n;
    renderer.shadowMap.enabled = n > 0;
    renderer.shadowMap.type = n == 2 ? T.PCFSoftShadowMap : T.PCFShadowMap;
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
    sun.shadow.mapSize.setScalar(n == 2 ? 2048 : 1024);
    dustGeo.setDrawRange(0, [25, 190, 400][n]);
    resize();
  }
  const gl = renderer.getContext(),
    info = gl.getExtension("WEBGL_debug_renderer_info");
  const software =
    info &&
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
    quality(q);
  });
  let last = 0,
    zoom = 0,
    flash = 0,
    frames = 0,
    start = 0,
    stats = "";
  function tick(t: number) {
    requestAnimationFrame(tick);
    if (lost || document.hidden || (software && t - last < 180)) return;
    const g = read(),
      dt = Math.min(0.1, (t - last) / 1000);
    last = t;
    const [x, z, face, minutes] = frame(),
      y = height(x, z),
      target = new T.Vector3(x, y + 0.64, z);
    if (g.map != current) {
      build(g.map);
      hero.position.copy(target);
    }
    clearSight(x, z, !!g.foe);
    const moving = hero.position.distanceTo(target) > 0.03;
    hero.position.lerp(target, 1 - Math.exp(-dt * 20));
    const step = moving ? (Math.floor(t / 90) % 2) + 1 : 0;
    hero.material = mat("@" + face + step, () => actor("@", face, step));
    shadow.position.copy(hero.position);
    shadow.position.y -= 0.61;
    const day = Math.max(0, Math.sin(((minutes - 360) * Math.PI) / 720));
    sun.position.set(
      x + Math.cos((minutes * Math.PI) / 720) * 11,
      8 + day * 8,
      z + 6,
    );
    sun.target.position.set(x, 0, z);
    sky.color.set(0x839cff).lerp(new T.Color(0xfff8e5), day);
    sky.intensity = 0.64 + day * 1.26;
    sun.color.set(0xff8747).lerp(new T.Color(0xffefd2), day);
    sun.intensity = day * 2.1;
    fog.color.set(0x30416e).lerp(new T.Color(0xffefc6), day);
    water.uniforms.time.value = t / 1000;
    water.uniforms.light.value = 0.25 + day * 0.8;
    dust.position.set(x + Math.sin(t * 0.0004), Math.sin(t * 0.001) * 0.24, z);
    dust.rotation.y = t * 0.00004;
    zoom += ((g.foe ? 1 : 0) - zoom) * (1 - Math.exp(-6 * dt));
    flash *= Math.exp(-dt * 7);
    left.visible = right.visible = !!g.foe;
    hero.visible = shadow.visible = !g.foe;
    const aspect = Math.min(1, cam.aspect),
      spread = Math.min(1.42, aspect * 1.08);
    if (g.foe) {
      for (const [m, s, mon] of [
        [left, -1, g.team[0]],
        [right, 1, g.foe],
      ] as const) {
        m.material = mat("mon" + s + ":" + mon.id, () => spirit(mon.id));
        m.material.depthTest = false;
        m.scale.setScalar(Math.min(2.1, aspect * 2.04));
        m.position.set(
          x + s * spread,
          y + 0.09 + m.scale.y * 0.52 + Math.sin(t * 0.005 + s) * 0.055,
          z - s * 0.36 * aspect,
        );
      }
    }
    director.update(dt);
    for (const [i, sprite] of [left, right].entries()) {
      const footprint = footprints[i];
      footprint.visible = sprite.visible;
      footprint.scale.set(sprite.scale.x * 0.91, sprite.scale.x * 0.57, 1);
      footprint.position.set(
        sprite.position.x,
        y + 0.035,
        sprite.position.z + 0.16,
      );
    }
    const focus = hero.position.clone();
    focus.z -= g.map == 1 ? 0 : 1.15 * (1 - zoom);
    focus.y += zoom * (0.32 - (1 - aspect) * 0.78);
    const dist = (g.map == 1 ? 12 : 16.5) * (1 - zoom) + zoom * 8.6;
    cam.position
      .copy(focus)
      .add(
        new T.Vector3(
          zoom * 1.1 + flash * Math.sin(t) * 0.15,
          dist * (0.6 - 0.28 * zoom),
          dist * (0.8 + 0.15 * zoom),
        ),
      );
    cam.lookAt(focus);
    renderer.info.reset();
    if (q) comp.render();
    else renderer.render(scene, cam);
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
    play: director.play,
    initial: q,
    quality,
    hit: () => (flash = 1),
    stats: () => stats,
  };
}
