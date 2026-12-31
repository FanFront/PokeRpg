import * as T from "three";

export interface MapGridMeta {
  padX: number;
  padZ: number;
  width: number;
  height: number;
  cols: number;
  rows: number;
  mapId: number;
  dataTex: T.DataTexture;
}

/** Deterministic 2D hash in [0, 1). */
export function hash2(x: number, z: number): number {
  const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

/** Smooth 2D value noise in [0, 1]. */
export function valueNoise2(x: number, z: number): number {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const xf = x - xi;
  const zf = z - zi;
  const ux = xf * xf * (3 - 2 * xf);
  const uz = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi);
  const b = hash2(xi + 1, zi);
  const c = hash2(xi, zi + 1);
  const d = hash2(xi + 1, zi + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

/** Coherent 2-octave FBM noise in [0, 1] for organic vegetation & plaza boundaries. */
export function fbm2(x: number, z: number): number {
  return valueNoise2(x, z) * 0.68 + valueNoise2(x * 2.13 + 17.3, z * 2.13 + 9.1) * 0.32;
}

/**
 * Encode padded map grid into a NearestFilter RGBA DataTexture:
 *  R: tile class (0=grass, 64=road, 128=water, 192=wood floor/bridge, 255=ruin courtyard stone)
 *  G: BFS distance from nearest water tile (0 inside water, 1..255 over 6 tiles)
 *  B: BFS distance from nearest land tile (0 on land, 1..255 over 5 tiles)
 *  A: 255 inside valid ground, 0 in empty void
 */
export function buildMapDataTexture(rows: string[], mapId: number): MapGridMeta {
  const padX = 8;
  const padZ = 7;
  const numRows = rows.length;
  const numCols = rows[0].length;
  const W = numCols + padX * 2;
  const H = numRows + padZ * 2;
  const data = new Uint8Array(W * H * 4);
  const isWater = new Uint8Array(W * H);

  // Collect ruin pillars for organic flagstone halo
  const pillars: Array<[number, number]> = [];
  for (let z = 0; z < numRows; z++) {
    const row = rows[z];
    for (let x = 0; x < numCols; x++) {
      if (row[x] === "U") pillars.push([x, z]);
    }
  }

  for (let gz = 0; gz < H; gz++) {
    const z = gz - padZ;
    for (let gx = 0; gx < W; gx++) {
      const x = gx - padX;
      const idx = gz * W + gx;
      const c = rows[z]?.[x] ?? (mapId === 1 ? " " : "T");
      const bridge = mapId === 2 && (x === 17 || x === 18) && c === "=";
      let cls = 0; // grass
      if (c === "~") {
        cls = 128;
        isWater[idx] = 1;
      } else if (mapId === 1 || bridge) {
        cls = 192;
      } else if (c === "=" || c === "s") {
        cls = 64;
      } else if (mapId >= 2) {
        // Organic Central Mossy Ruin Courtyard (Breeze Trail map 2 only) + stone patches beneath U pillars on all wild maps
        const dx = (x - 54) / 11.8;
        const dz = (z - 36) / 9.8;
        const r =
          mapId === 2
            ? Math.hypot(dx, dz) + (fbm2(x * 0.24, z * 0.24) - 0.5) * 0.42
            : 99;
        let nearPillar = false;
        for (const [px, pz] of pillars) {
          if (Math.hypot(x - px, z - pz) <= 1.85 + (hash2(x, z) - 0.5) * 0.6) {
            nearPillar = true;
            break;
          }
        }
        if (r < 0.96 || nearPillar) {
          cls = 255;
        }
      }
      data[idx * 4 + 0] = cls;
      data[idx * 4 + 3] = c === " " ? 0 : 255;
    }
  }

  // BFS distance from water (stored in G: 0 inside water, 255 at >=6 tiles)
  const distFromWater = new Int16Array(W * H).fill(99);
  const qW: number[] = [];
  for (let i = 0; i < W * H; i++) {
    if (isWater[i]) {
      distFromWater[i] = 0;
      qW.push(i);
    }
  }
  let head = 0;
  while (head < qW.length) {
    const cur = qW[head++];
    const d = distFromWater[cur];
    if (d >= 6) continue;
    const cx = cur % W;
    const cz = (cur - cx) / W;
    for (const [ox, oz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const nx = cx + ox;
      const nz = cz + oz;
      if (nx < 0 || nz < 0 || nx >= W || nz >= H) continue;
      const ni = nz * W + nx;
      if (distFromWater[ni] > d + 1) {
        distFromWater[ni] = d + 1;
        qW.push(ni);
      }
    }
  }

  // BFS distance from land (stored in B: 0 on land, 255 at >=5 tiles inside water)
  const distFromLand = new Int16Array(W * H).fill(99);
  const qL: number[] = [];
  for (let i = 0; i < W * H; i++) {
    if (!isWater[i]) {
      distFromLand[i] = 0;
      qL.push(i);
    }
  }
  head = 0;
  while (head < qL.length) {
    const cur = qL[head++];
    const d = distFromLand[cur];
    if (d >= 5) continue;
    const cx = cur % W;
    const cz = (cur - cx) / W;
    for (const [ox, oz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const nx = cx + ox;
      const nz = cz + oz;
      if (nx < 0 || nz < 0 || nx >= W || nz >= H) continue;
      const ni = nz * W + nx;
      if (distFromLand[ni] > d + 1) {
        distFromLand[ni] = d + 1;
        qL.push(ni);
      }
    }
  }

  for (let i = 0; i < W * H; i++) {
    data[i * 4 + 1] = Math.min(255, Math.round((Math.min(6, distFromWater[i]) / 6) * 255));
    data[i * 4 + 2] = Math.min(255, Math.round((Math.min(5, distFromLand[i]) / 5) * 255));
  }

  const dataTex = new T.DataTexture(data, W, H, T.RGBAFormat, T.UnsignedByteType);
  dataTex.magFilter = T.NearestFilter;
  dataTex.minFilter = T.NearestFilter;
  dataTex.wrapS = T.ClampToEdgeWrapping;
  dataTex.wrapT = T.ClampToEdgeWrapping;
  dataTex.flipY = false;
  dataTex.generateMipmaps = false;
  dataTex.needsUpdate = true;

  return { padX, padZ, width: W, height: H, cols: numCols, rows: numRows, mapId, dataTex };
}

function makeTileTexture(source: HTMLImageElement | HTMLCanvasElement): T.Texture {
  const tex = new T.Texture(source);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = T.RepeatWrapping;
  tex.wrapT = T.RepeatWrapping;
  tex.magFilter = T.NearestFilter;
  tex.minFilter = T.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

export interface TerrainUniforms {
  uTime: { value: number };
  uCloudStrength: { value: number };
  uPhenTint: { value: T.Color };
  uGroundTint: { value: T.Color };
}

export function createTerrainMaterial(
  meta: MapGridMeta,
  textures: {
    grass: HTMLImageElement | HTMLCanvasElement;
    road: HTMLImageElement | HTMLCanvasElement;
    ruin: HTMLImageElement | HTMLCanvasElement;
    floor: HTMLImageElement | HTMLCanvasElement;
  },
): { material: T.MeshLambertMaterial; uniforms: TerrainUniforms; dispose: () => void } {
  const uGrass = makeTileTexture(textures.grass);
  const uRoad = makeTileTexture(textures.road);
  const uRuin = makeTileTexture(textures.ruin);
  const uFloor = makeTileTexture(textures.floor);

  const uniforms: TerrainUniforms = {
    uTime: { value: 0 },
    uCloudStrength: { value: 0.16 },
    uPhenTint: { value: new T.Color(1, 1, 1) },
    uGroundTint: { value: new T.Color(0.80, 0.83, 0.78) },
  };

  const material = new T.MeshLambertMaterial({
    color: 0xffffff,
    side: T.FrontSide,
  });
  material.customProgramCacheKey = () => `hd2d_terrain_v2_${meta.mapId}`;

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uMapData = { value: meta.dataTex };
    shader.uniforms.uMapSize = { value: new T.Vector2(meta.width, meta.height) };
    shader.uniforms.uMapPad = { value: new T.Vector2(meta.padX, meta.padZ) };
    shader.uniforms.uMapWorld = { value: new T.Vector2(meta.cols, meta.rows) };
    shader.uniforms.uIsWild = { value: meta.mapId >= 2 ? 1.0 : 0.0 };
    shader.uniforms.uMapId = { value: meta.mapId };
    shader.uniforms.uBiome = { value: meta.mapId >= 3 ? (meta.mapId - 2) : 0.0 };
    shader.uniforms.uGrassTex = { value: uGrass };
    shader.uniforms.uRoadTex = { value: uRoad };
    shader.uniforms.uRuinTex = { value: uRuin };
    shader.uniforms.uFloorTex = { value: uFloor };
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uCloudStrength = uniforms.uCloudStrength;
    shader.uniforms.uPhenTint = uniforms.uPhenTint;
    shader.uniforms.uGroundTint = uniforms.uGroundTint;

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vTerrainWorldPos;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vec4 tWp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          tWp = instanceMatrix * tWp;
        #endif
        tWp = modelMatrix * tWp;
        vTerrainWorldPos = tWp.xyz;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vTerrainWorldPos;
        uniform sampler2D uMapData;
        uniform vec2 uMapSize;
        uniform vec2 uMapPad;
        uniform vec2 uMapWorld;
        uniform float uIsWild;
        uniform float uMapId;
        uniform sampler2D uGrassTex;
        uniform sampler2D uRoadTex;
        uniform sampler2D uRuinTex;
        uniform sampler2D uFloorTex;
        uniform float uTime;
        uniform float uCloudStrength;
        uniform float uBiome;
        uniform vec3 uPhenTint;
        uniform vec3 uGroundTint;

        float tHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float tNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(tHash(i), tHash(i + vec2(1.0, 0.0)), f.x),
            mix(tHash(i + vec2(0.0, 1.0)), tHash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }
        float tFbm(vec2 p) {
          return tNoise(p) * 0.65 + tNoise(p * 2.17 + vec2(11.3, 5.7)) * 0.35;
        }
        vec4 sampleMapCell(vec2 worldXZ) {
          vec2 cell = floor(worldXZ + 0.5) + uMapPad;
          vec2 uv = (cell + 0.5) / uMapSize;
          return texture2D(uMapData, clamp(uv, 0.0, 1.0));
        }`,
      )
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        // Snap world coordinates to crisp 32 px/unit HD-2D texel grid
        vec2 px = floor(vTerrainWorldPos.xz * 32.0 + 0.5) / 32.0;

        // Per-tile randomized flip/mirror for seamless grass with zero obvious grid repetition
        vec2 gTile = floor(px * 0.5);
        vec2 gUv = fract(px * 0.5);
        float gFlip = tHash(gTile);
        if (gFlip > 0.5) gUv.x = 1.0 - gUv.x;
        if (fract(gFlip * 3.7) > 0.5) gUv.y = 1.0 - gUv.y;
        vec3 grassCol = texture2D(uGrassTex, gUv).rgb;

        vec3 roadCol = texture2D(uRoadTex, fract(px * 0.5)).rgb;
        vec3 ruinCol = texture2D(uRuinTex, fract(px * 0.5)).rgb;
        vec3 floorCol = texture2D(uFloorTex, fract(px)).rgb;

        // Organic displaced lookup for smooth pixel-snapped edges
        float edgeN = (tFbm(px * 1.45) - 0.5) * 0.52;
        vec2 warp = vec2(edgeN, (tFbm(px * 1.45 + vec2(21.4, 7.2)) - 0.5) * 0.52);

        vec4 cCenter = sampleMapCell(px);
        vec4 cWarp   = sampleMapCell(px + warp * 0.65);

        float cls = cCenter.r * 255.0;
        float clsW = cWarp.r * 255.0;

        // Soft road weight from cardinal neighbor sampling
        float r0 = (abs(clsW - 64.0) < 16.0) ? 1.0 : 0.0;
        float rN = (abs(sampleMapCell(px + vec2(0.0, -0.34) + warp * 0.35).r * 255.0 - 64.0) < 16.0) ? 1.0 : 0.0;
        float rS = (abs(sampleMapCell(px + vec2(0.0,  0.34) + warp * 0.35).r * 255.0 - 64.0) < 16.0) ? 1.0 : 0.0;
        float rE = (abs(sampleMapCell(px + vec2( 0.34, 0.0) + warp * 0.35).r * 255.0 - 64.0) < 16.0) ? 1.0 : 0.0;
        float rW = (abs(sampleMapCell(px + vec2(-0.34, 0.0) + warp * 0.35).r * 255.0 - 64.0) < 16.0) ? 1.0 : 0.0;
        float roadMask = clamp(r0 * 0.52 + (rN + rS + rE + rW) * 0.16, 0.0, 1.0);

        // Soft ruin flagstone weight
        float u0 = (clsW > 220.0) ? 1.0 : 0.0;
        float uN = (sampleMapCell(px + vec2(0.0, -0.45) + warp * 0.45).r * 255.0 > 220.0) ? 1.0 : 0.0;
        float uS = (sampleMapCell(px + vec2(0.0,  0.45) + warp * 0.45).r * 255.0 > 220.0) ? 1.0 : 0.0;
        float uE = (sampleMapCell(px + vec2( 0.45, 0.0) + warp * 0.45).r * 255.0 > 220.0) ? 1.0 : 0.0;
        float uW = (sampleMapCell(px + vec2(-0.45, 0.0) + warp * 0.45).r * 255.0 > 220.0) ? 1.0 : 0.0;
        float ruinRaw = u0 * 0.45 + (uN + uS + uE + uW) * 0.14;
        float ruinNoise = tFbm(px * 0.72 + vec2(3.1, 9.4));
        float ruinMask = smoothstep(0.32, 0.62, ruinRaw * (0.65 + ruinNoise * 0.65));

        // Macro grass hue & value variation (destroys uniform flat sheet look)
        float macroA = tFbm(px * 0.11);
        float macroB = tFbm(px * 0.27 + vec2(43.2, 19.7));
        vec3 grassVar = mix(vec3(0.84, 0.90, 0.80), vec3(1.06, 1.04, 0.88), macroA);
        grassVar *= mix(0.92, 1.06, macroB);
        grassCol *= grassVar;

        // 4-Zone Biome Tinting on Breeze Trail (map 2 only)
        if (uMapId > 1.5 && uMapId < 2.5) {
          float autumnW = smoothstep(54.0, 74.0, px.x) * (1.0 - smoothstep(26.0, 42.0, px.y));
          float southW = smoothstep(38.0, 56.0, px.y);
          float ruinZoneW = (1.0 - smoothstep(9.0, 17.0, length((px - vec2(54.0, 36.0)) * vec2(0.85, 1.05))));
          vec3 autumnTint = vec3(1.10, 0.96, 0.72);
          vec3 southTint = vec3(0.88, 1.02, 0.90);
          vec3 ruinTint = vec3(0.89, 0.92, 0.88);
          grassCol = mix(grassCol, grassCol * autumnTint, autumnW * 0.72);
          grassCol = mix(grassCol, grassCol * southTint, southW * 0.45);
          grassCol = mix(grassCol, grassCol * ruinTint, ruinZoneW * 0.55);
          // Warm fallen leaf specks scattered in NE Autumn Grove
          float leafSp = tHash(floor(px * 8.0));
          if (autumnW > 0.25 && leafSp > 0.965) {
            grassCol = mix(grassCol, vec3(0.76, 0.42, 0.18), autumnW * 0.65);
          }
        }

        // Compose base terrain: grass -> mossy ruin flagstones -> road with soft dirt shoulder
        vec3 col = mix(grassCol, ruinCol * vec3(0.94, 0.94, 0.90), ruinMask * 0.84);

        // Ancient Sun & Compass Star Floor Mosaic in Central Temple Courtyard (map 2 only, centered at 54,36)
        float mosaicGroove = 0.0;
        if (uMapId > 1.5 && uMapId < 2.5) {
          vec2 mp = px - vec2(54.0, 36.0);
          float mr = length(mp);
          float ma = atan(mp.y, mp.x);
          if (mr < 9.5) {
            float wear = tFbm(px * 0.85 + vec2(7.3, 13.1));
            float mossBreak = smoothstep(0.56, 0.82, tFbm(px * 0.55 + vec2(2.1, 18.4)));

            // Concentric carved sandstone & weathered bronze-gold trim rings
            float ringInner = 1.0 - smoothstep(0.08, 0.24, abs(mr - 2.6));
            float ringMid   = 1.0 - smoothstep(0.10, 0.30, abs(mr - 5.4));
            float ringOuter = 1.0 - smoothstep(0.12, 0.34, abs(mr - 8.6));
            float goldLine  = max(
              1.0 - smoothstep(0.04, 0.13, abs(mr - 2.6)),
              max(
                1.0 - smoothstep(0.05, 0.15, abs(mr - 5.4)),
                1.0 - smoothstep(0.06, 0.16, abs(mr - 8.6))
              )
            );
            float notchRing = step(0.35, sin(ma * 24.0)) * (1.0 - smoothstep(0.08, 0.20, abs(mr - 6.0)));

            // 8 radiating tapered solar/compass rays
            float rayPhase = abs(cos(ma * 4.0));
            float rayWidth = mix(0.92, 0.72, clamp(mr / 8.6, 0.0, 1.0));
            float rays = smoothstep(rayWidth - 0.08, rayWidth + 0.04, rayPhase) *
                         smoothstep(1.1, 2.2, mr) * (1.0 - smoothstep(7.8, 8.8, mr));
            // Alternating thin secondary rays
            float secRay = smoothstep(0.96, 0.99, abs(cos(ma * 4.0 + 0.3927))) *
                           smoothstep(2.6, 3.2, mr) * (1.0 - smoothstep(5.0, 5.5, mr));

            // Center medallion stone circle
            float medDisk = 1.0 - smoothstep(2.1, 2.55, mr);
            float medStar = smoothstep(0.70, 0.88, abs(cos(ma * 4.0))) * (1.0 - smoothstep(0.6, 2.2, mr));

            vec3 warmSand = vec3(0.70, 0.65, 0.53);
            vec3 darkSlate = vec3(0.38, 0.40, 0.39);
            vec3 antiqueGold = vec3(0.78, 0.67, 0.43);
            vec3 faintRune = vec3(0.42, 0.74, 0.72);

            float fade = (1.0 - mossBreak * 0.58) * (0.72 + 0.28 * wear);
            float bandMask = clamp(ringInner + ringMid + ringOuter, 0.0, 1.0);
            col = mix(col, darkSlate, bandMask * 0.48 * fade);
            col = mix(col, warmSand, (rays * 0.42 + secRay * 0.30 + medDisk * 0.28) * fade);
            col = mix(col, antiqueGold, clamp(goldLine * 0.68 + notchRing * 0.32 + medStar * 0.48, 0.0, 0.78) * fade);

            // Subtle weathered cyan-gold rune pulse in middle ring (tasteful so VFX stay dominant)
            float runePulse = 0.26 + 0.12 * sin(uTime * 1.4 + ma * 3.0);
            float runeDots = step(0.45, sin(ma * 16.0)) * (1.0 - smoothstep(0.06, 0.18, abs(mr - 5.4)));
            col += faintRune * runeDots * runePulse * (1.0 - mossBreak * 0.8);

            // Carve subtle height grooves for pixel-snapped normal bump
            mosaicGroove = clamp(goldLine * 0.6 + rays * 0.35 + ringMid * 0.3, 0.0, 1.0);
          }
        }

        // Dirt/pebble shoulder right along road transitions
        float shoulder = smoothstep(0.10, 0.46, roadMask) * (1.0 - smoothstep(0.55, 0.82, roadMask));
        vec3 dirtCol = mix(vec3(0.44, 0.33, 0.21), vec3(0.55, 0.42, 0.27), tNoise(px * 4.2));
        col = mix(col, dirtCol, shoulder * 0.74);
        col = mix(col, roadCol * vec3(0.94, 0.90, 0.84), smoothstep(0.42, 0.72, roadMask));

        // Wooden plank bridge overrides road cleanly
        if (abs(cls - 192.0) < 16.0) {
          col = floorCol * vec3(0.95, 0.90, 0.84);
        }

        // Damp mossy embankment right next to water tiles
        float wDist = sampleMapCell(px + warp * 0.3).g;
        if (abs(cls - 192.0) >= 16.0 && abs(cls - 128.0) >= 16.0) {
          float shoreWet = 1.0 - smoothstep(0.08, 0.32, wDist);
          vec3 bankEarth = mix(vec3(0.28, 0.25, 0.18), vec3(0.40, 0.35, 0.25), tNoise(px * 5.1));
          col = mix(col, bankEarth, shoreWet * 0.62);
        }

        // Pixel-snapped micro-normal bump & Golden-Hour beveled stone specular
        float eps = 1.0 / 32.0;
        float hC = dot(col, vec3(0.299, 0.587, 0.114)) + mosaicGroove * 0.28;
        vec3 gX = texture2D(uGrassTex, fract((px + vec2(eps, 0.0)) * 0.5)).rgb;
        vec3 rX = texture2D(uRuinTex, fract((px + vec2(eps, 0.0)) * 0.5)).rgb;
        vec3 rdX = texture2D(uRoadTex, fract((px + vec2(eps, 0.0)) * 0.5)).rgb;
        vec3 gZ = texture2D(uGrassTex, fract((px + vec2(0.0, eps)) * 0.5)).rgb;
        vec3 rZ = texture2D(uRuinTex, fract((px + vec2(0.0, eps)) * 0.5)).rgb;
        vec3 rdZ = texture2D(uRoadTex, fract((px + vec2(0.0, eps)) * 0.5)).rgb;
        float hX = dot(mix(mix(gX, rX, ruinMask), rdX, smoothstep(0.42, 0.72, roadMask)), vec3(0.299, 0.587, 0.114));
        float hZ = dot(mix(mix(gZ, rZ, ruinMask), rdZ, smoothstep(0.42, 0.72, roadMask)), vec3(0.299, 0.587, 0.114));
        float stoneWt = clamp(ruinMask + smoothstep(0.42, 0.72, roadMask) + mosaicGroove, 0.0, 1.0);
        vec3 nrm = normalize(vec3((hC - hX) * (2.6 + stoneWt * 3.8), 1.0, (hC - hZ) * (2.6 + stoneWt * 3.8)));
        vec3 sunDir = normalize(vec3(-0.72, 0.48, 0.50));
        float bumpDiff = clamp(dot(nrm, sunDir) * 0.34 + 0.84, 0.70, 1.18);
        vec3 viewDir = normalize(vec3(0.0, 0.54, 0.84));
        vec3 halfVec = normalize(sunDir + viewDir);
        float microSpec = pow(max(0.0, dot(nrm, halfVec)), 16.0) * stoneWt * 0.24;
        col = col * bumpDiff + vec3(1.0, 0.85, 0.58) * microSpec;

        // Reflective shallow puddles (along courtyard edges, cobble roads & near banks; clear of exact center)
        if (abs(cls - 192.0) >= 16.0 && abs(cls - 128.0) >= 16.0) {
          float centerKeepOut = uIsWild > 0.5 ? smoothstep(2.6, 5.2, length(px - vec2(54.0, 36.0))) : 1.0;
          float puddleBias = clamp(ruinMask * 0.22 + smoothstep(0.4, 0.7, roadMask) * 0.14 + (1.0 - smoothstep(0.15, 0.55, wDist)) * 0.28, 0.0, 0.36);
          float puddleNoise = tFbm(px * 0.28 + vec2(31.7, 12.9));
          float puddleMask = smoothstep(0.73 - puddleBias * 0.45, 0.79 - puddleBias * 0.45, puddleNoise) * centerKeepOut;
          if (puddleMask > 0.01) {
            float rip = sin(uTime * 2.1 + px.x * 8.5 + px.y * 6.8) * 0.5 + 0.5;
            vec3 skyRefl = mix(vec3(0.46, 0.56, 0.74), vec3(1.0, 0.84, 0.58), 0.55 + rip * 0.22);
            col = mix(col, col * 0.68, puddleMask * 0.78);
            col = mix(col, skyRefl * uPhenTint, puddleMask * (0.44 + rip * 0.10));
          }
        }

        // Biome color grading (0=Village/Breeze Trail, 1=Ember Caldera, 2=Frostspire Tundra, 3=Stormvault Ruins)
        float bLum = dot(col, vec3(0.299, 0.587, 0.114));
        if (uBiome > 0.5 && uBiome < 1.5) {
          // Ember Caldera: charred basalt slate + warm ash soil + subtle volcanic hairline cracks
          vec3 ash = mix(vec3(bLum) * vec3(0.46, 0.36, 0.34), col * vec3(0.62, 0.36, 0.28), 0.55);
          float crackNoise = tFbm(px * 0.65 + vec2(9.2, 4.7));
          float hairline = (1.0 - smoothstep(0.015, 0.045, abs(crackNoise - 0.52))) * (ruinMask + smoothstep(0.3, 0.7, roadMask) * 0.5);
          col = mix(ash, vec3(0.86, 0.30, 0.08), clamp(hairline * 0.42, 0.0, 0.42));
        } else if (uBiome >= 1.5 && uBiome < 2.5) {
          // Frostspire Tundra: crisp snowpack & glacial blue-grey stone capped below 0.82 lum
          float drift = tFbm(px * 0.18 + vec2(5.1, 14.3));
          vec3 snow = mix(vec3(0.48, 0.58, 0.72), vec3(0.70, 0.80, 0.90), clamp(bLum * 1.10 + drift * 0.16, 0.0, 1.0));
          float isPath = clamp(smoothstep(0.38, 0.72, roadMask) + ruinMask * 0.85, 0.0, 1.0);
          vec3 frostStone = mix(vec3(0.36, 0.44, 0.58), vec3(0.54, 0.64, 0.76), clamp(bLum * 1.1, 0.0, 1.0));
          col = min(mix(snow, frostStone, isPath * 0.82), vec3(0.78, 0.84, 0.90));
        } else if (uBiome >= 2.5) {
          // Stormvault Ruins: weathered indigo-slate & damp storm-moss
          col = mix(vec3(bLum) * vec3(0.38, 0.40, 0.56), col * vec3(0.48, 0.48, 0.72), 0.55);
        } else {
          // Village / Breeze Trail: desaturate slightly so sprites and enemy projectiles pop cleanly
          col = mix(vec3(bLum), col, 0.80);
        }

        // Ground readability calibration + phenomenon harmony
        col *= uGroundTint * uPhenTint;

        // Soft drifting cloud shadows (0 on Low quality)
        if (uCloudStrength > 0.001) {
          vec2 cloudUv = px * 0.055 + vec2(uTime * 0.018, uTime * 0.007);
          float cl = smoothstep(0.42, 0.78, tFbm(cloudUv));
          col *= mix(1.0, 1.0 - uCloudStrength, cl);
        }

        // Clip water cutout slightly below ground plane so water shader shows cleanly
        if (abs(cls - 128.0) < 16.0) {
          discard;
        }

        diffuseColor.rgb *= col;`,
      );
  };

  return {
    material,
    uniforms,
    dispose: () => {
      uGrass.dispose();
      uRoad.dispose();
      uRuin.dispose();
      uFloor.dispose();
      material.dispose();
    },
  };
}

export interface WaterUniforms {
  uTime: { value: number };
  uLight: { value: number };
  uPhenTint: { value: T.Color };
  uFogColor: { value: T.Color };
  uFogDensity: { value: number };
}

export function createWaterMaterial(meta: MapGridMeta): {
  material: T.ShaderMaterial;
  uniforms: WaterUniforms;
  dispose: () => void;
} {
  const uniforms: WaterUniforms = {
    uTime: { value: 0 },
    uLight: { value: 1 },
    uPhenTint: { value: new T.Color(1, 1, 1) },
    uFogColor: { value: new T.Color(0xffefc6) },
    uFogDensity: { value: 0.014 },
  };

  const material = new T.ShaderMaterial({
    uniforms: {
      uMapData: { value: meta.dataTex },
      uMapSize: { value: new T.Vector2(meta.width, meta.height) },
      uMapPad: { value: new T.Vector2(meta.padX, meta.padZ) },
      uBiome: { value: meta.mapId >= 3 ? meta.mapId - 2 : 0.0 },
      uTime: uniforms.uTime,
      uLight: uniforms.uLight,
      uPhenTint: uniforms.uPhenTint,
      uFogColor: uniforms.uFogColor,
      uFogDensity: uniforms.uFogDensity,
    },
    vertexShader: `
      varying vec3 vWorldPos;
      varying float vFogDepth;
      void main() {
        vec4 wp = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
        #endif
        wp = modelMatrix * wp;
        vWorldPos = wp.xyz;
        vec4 mvPos = viewMatrix * wp;
        vFogDepth = -mvPos.z;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying vec3 vWorldPos;
      varying float vFogDepth;
      uniform sampler2D uMapData;
      uniform vec2 uMapSize;
      uniform vec2 uMapPad;
      uniform float uBiome;
      uniform float uTime;
      uniform float uLight;
      uniform vec3 uPhenTint;
      uniform vec3 uFogColor;
      uniform float uFogDensity;

      float wHash(vec2 p) {
        return fract(sin(dot(floor(p), vec2(41.1, 73.2))) * 4387.5);
      }

      void main() {
        vec2 px = floor(vWorldPos.xz * 28.0 + 0.5) / 28.0;
        vec2 cell = floor(px + 0.5) + uMapPad;
        vec2 mapUv = clamp((cell + 0.5) / uMapSize, 0.0, 1.0);
        float landDist = texture2D(uMapData, mapUv).b;

        // Smooth local shoreline distance using adjacent water samples
        float ldN = texture2D(uMapData, clamp((floor(px + vec2(0.0, -0.45) + 0.5) + uMapPad + 0.5) / uMapSize, 0.0, 1.0)).b;
        float ldS = texture2D(uMapData, clamp((floor(px + vec2(0.0,  0.45) + 0.5) + uMapPad + 0.5) / uMapSize, 0.0, 1.0)).b;
        float ldE = texture2D(uMapData, clamp((floor(px + vec2( 0.45, 0.0) + 0.5) + uMapPad + 0.5) / uMapSize, 0.0, 1.0)).b;
        float ldW = texture2D(uMapData, clamp((floor(px + vec2(-0.45, 0.0) + 0.5) + uMapPad + 0.5) / uMapSize, 0.0, 1.0)).b;
        float depth = clamp((landDist * 0.48 + (ldN + ldS + ldE + ldW) * 0.13) * 1.45, 0.0, 1.0);

        float r1 = wHash(px * vec2(3.6, 12.0) + vec2(uTime * 0.72, sin(px.x * 1.4 + uTime * 0.4)));
        float r2 = wHash(px * vec2(2.8, 7.5) - vec2(uTime * 0.55, 0.0));
        float wave = (r1 + 0.65 * r2) * 0.62;

        vec3 shallow = vec3(0.14, 0.50, 0.52);
        vec3 deep    = vec3(0.04, 0.22, 0.34);
        vec3 foamCol = vec3(0.80, 0.92, 0.92);
        vec3 sheen   = vec3(0.06, 0.14, 0.12);
        vec3 glint   = vec3(0.45, 0.58, 0.56);
        if (uBiome > 0.5 && uBiome < 1.5) {
          // Ember Caldera: smoldering dark magma pools
          shallow = vec3(0.68, 0.22, 0.05);
          deep    = vec3(0.14, 0.04, 0.03);
          foamCol = vec3(0.98, 0.64, 0.22);
          sheen   = vec3(0.20, 0.06, 0.02);
          glint   = vec3(0.65, 0.36, 0.12);
        } else if (uBiome >= 1.5 && uBiome < 2.5) {
          // Frostspire Tundra: translucent frozen glacial ice
          shallow = vec3(0.48, 0.72, 0.86);
          deep    = vec3(0.16, 0.32, 0.48);
          foamCol = vec3(0.88, 0.95, 1.0);
          sheen   = vec3(0.10, 0.18, 0.24);
          glint   = vec3(0.55, 0.72, 0.85);
        } else if (uBiome >= 2.5) {
          // Stormvault Ruins: deep midnight-violet storm water
          shallow = vec3(0.20, 0.34, 0.58);
          deep    = vec3(0.06, 0.09, 0.22);
          foamCol = vec3(0.66, 0.74, 0.92);
          sheen   = vec3(0.08, 0.10, 0.20);
          glint   = vec3(0.42, 0.48, 0.74);
        }

        vec3 col = mix(shallow, deep, smoothstep(0.12, 0.85, depth));
        col = mix(col, col + sheen, wave * 0.52);

        // Animated pixel-snapped shoreline foam rim
        float foamEdge = smoothstep(0.26, 0.06, depth + sin(uTime * 2.2 + px.x * 3.1 + px.y * 2.7) * 0.055);
        if (foamEdge > 0.42 && (r1 > 0.28 || foamEdge > 0.72)) {
          col = mix(col, foamCol, 0.78);
        }

        // Crisp sun/moon sparkle glints
        if (wave > 0.90) {
          col += glint;
        }

        col *= uLight * uPhenTint;

        // Match scene FogExp2
        float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  return {
    material,
    uniforms,
    dispose: () => material.dispose(),
  };
}

export interface FoliageSharedUniforms {
  uTime: { value: number };
  uWindStrength: { value: number };
  uPlayerPos: { value: T.Vector3 };
}

export function createFoliageMaterial(
  baseMat: T.MeshLambertMaterial,
  shared: FoliageSharedUniforms,
  opts: { swayAmp?: number; swayFreq?: number; occlude?: boolean; occludeWidth?: number; tint?: number },
): T.MeshLambertMaterial {
  const swayAmp = opts.swayAmp ?? 0.06;
  const swayFreq = opts.swayFreq ?? 1.85;
  const occlude = opts.occlude ? 1.0 : 0.0;
  const occludeWidth = opts.occludeWidth ?? 2.3;

  const mat = baseMat.clone();
  if (opts.tint !== undefined) mat.color.setHex(opts.tint);
  mat.customProgramCacheKey = () => `hd2d_foliage_${occlude}_${swayAmp}_${occludeWidth}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = shared.uTime;
    shader.uniforms.uWindStrength = shared.uWindStrength;
    shader.uniforms.uPlayerPos = shared.uPlayerPos;
    shader.uniforms.uSwayAmp = { value: swayAmp };
    shader.uniforms.uSwayFreq = { value: swayFreq };
    shader.uniforms.uOcclude = { value: occlude };
    shader.uniforms.uOccludeWidth = { value: occludeWidth };

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uTime;
        uniform float uWindStrength;
        uniform float uSwayAmp;
        uniform float uSwayFreq;
        varying vec3 vFolInstPos;
        varying vec2 vFolUv;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vFolUv = uv;
        vec4 fOrigin = vec4(0.0, 0.0, 0.0, 1.0);
        #ifdef USE_INSTANCING
          fOrigin = instanceMatrix * fOrigin;
        #endif
        fOrigin = modelMatrix * fOrigin;
        vFolInstPos = fOrigin.xyz;
        float swayH = max(0.0, uv.y - 0.10);
        float wave = sin(uTime * uSwayFreq + fOrigin.x * 0.72 + fOrigin.z * 0.54);
        transformed.x += wave * swayH * swayH * uSwayAmp * uWindStrength;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform vec3 uPlayerPos;
        uniform float uOcclude;
        uniform float uOccludeWidth;
        varying vec3 vFolInstPos;
        varying vec2 vFolUv;

        float bayer4(vec2 p) {
          vec2 m = mod(floor(p), 4.0);
          float x = m.x;
          float y = m.y;
          float idx = 0.0;
          if (y < 0.5) {
            idx = (x < 0.5) ? 0.0 : (x < 1.5) ? 8.0 : (x < 2.5) ? 2.0 : 10.0;
          } else if (y < 1.5) {
            idx = (x < 0.5) ? 12.0 : (x < 1.5) ? 4.0 : (x < 2.5) ? 14.0 : 6.0;
          } else if (y < 2.5) {
            idx = (x < 0.5) ? 3.0 : (x < 1.5) ? 11.0 : (x < 2.5) ? 1.0 : 9.0;
          } else {
            idx = (x < 0.5) ? 15.0 : (x < 1.5) ? 7.0 : (x < 2.5) ? 13.0 : 5.0;
          }
          return (idx + 0.5) / 16.0;
        }`,
      )
      .replace(
        "#include <alphatest_fragment>",
        `#include <alphatest_fragment>
        if (uOcclude > 0.5) {
          float dz = vFolInstPos.z - uPlayerPos.z;
          float dx = abs(vFolInstPos.x - uPlayerPos.x);
          if (dz > -0.35 && dz < 5.2 && dx < uOccludeWidth && vFolUv.y > 0.16) {
            float fx = 1.0 - smoothstep(uOccludeWidth * 0.35, uOccludeWidth, dx);
            float fz = smoothstep(-0.35, 0.55, dz) * (1.0 - smoothstep(3.6, 5.2, dz));
            float fy = smoothstep(0.16, 0.42, vFolUv.y);
            float occ = fx * fz * fy * 0.72;
            if (bayer4(gl_FragCoord.xy) < occ) discard;
          }
        }`,
      );
  };
  return mat;
}

/** Soft radial oval contact shadow decal texture for all quality tiers (including Low). */
export function createContactShadowTexture(): T.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d")!;
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 31);
  grad.addColorStop(0.0, "rgba(22, 30, 26, 0.52)");
  grad.addColorStop(0.55, "rgba(22, 30, 26, 0.28)");
  grad.addColorStop(1.0, "rgba(22, 30, 26, 0.0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Warm soft radial glow halo texture for streetlamps, braziers & elemental shrines. */
export function createGlowTexture(): T.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d")!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
  grad.addColorStop(0.0, "rgba(255, 250, 220, 0.95)");
  grad.addColorStop(0.32, "rgba(255, 200, 110, 0.45)");
  grad.addColorStop(1.0, "rgba(255, 160, 60, 0.0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 3D architecture material for stone walls, stepped plinths, arch lintels & rock cliffs.
 * Adds bottom ground-contact ambient occlusion, mossy top-face tinting & warm bevel contrast
 * while computing world position explicitly (safe with shadows disabled on Low quality).
 */
export function createStone3DMaterial(
  source: HTMLImageElement | HTMLCanvasElement,
  opts: { mossTopColor?: number; aoHeight?: number; repeat?: number; tint?: number } = {},
): T.MeshLambertMaterial {
  const tex = new T.Texture(source);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = T.RepeatWrapping;
  tex.wrapT = T.RepeatWrapping;
  tex.magFilter = T.NearestFilter;
  tex.minFilter = T.NearestFilter;
  tex.generateMipmaps = false;
  if (opts.repeat && opts.repeat !== 1) tex.repeat.set(opts.repeat, opts.repeat);
  tex.needsUpdate = true;

  const mossColor = new T.Color(opts.mossTopColor ?? 0x6f8d48);
  const aoHeight = opts.aoHeight ?? 0.42;

  const mat = new T.MeshLambertMaterial({
    map: tex,
    color: opts.tint ?? 0xffffff,
    side: T.FrontSide,
  });
  mat.customProgramCacheKey = () => `hd2d_stone3d_${aoHeight}_${mossColor.getHex()}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uMossTop = { value: mossColor };
    shader.uniforms.uAoHeight = { value: aoHeight };

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vStoneWorldPos;
        varying vec3 vStoneWorldNormal;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vec4 sWp = vec4(transformed, 1.0);
        vec3 sWn = objectNormal;
        #ifdef USE_INSTANCING
          sWp = instanceMatrix * sWp;
          sWn = mat3(instanceMatrix) * sWn;
        #endif
        sWp = modelMatrix * sWp;
        vStoneWorldPos = sWp.xyz;
        vStoneWorldNormal = normalize(mat3(modelMatrix) * sWn);`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform vec3 uMossTop;
        uniform float uAoHeight;
        varying vec3 vStoneWorldPos;
        varying vec3 vStoneWorldNormal;`,
      )
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        // World-space top face mossy turf blend so cliffs & broken walls sit warmly in sunlight
        float topMask = smoothstep(0.55, 0.85, vStoneWorldNormal.y);
        float mNoise = fract(sin(dot(floor(vStoneWorldPos.xz * 12.0), vec2(127.1, 311.7))) * 43758.5453);
        diffuseColor.rgb = mix(diffuseColor.rgb, uMossTop * (0.88 + mNoise * 0.22), topMask * 0.52);

        // Ground-contact vertical ambient occlusion darkening bottom ~0.4u softly
        float contactAo = mix(0.56, 1.0, smoothstep(0.0, uAoHeight, max(0.0, vStoneWorldPos.y)));
        diffuseColor.rgb *= contactAo;`,
      );
  };
  return mat;
}

export interface GodRayUniforms {
  uTime: { value: number };
  uColor: { value: T.Color };
  uOpacity: { value: number };
}

/** Volumetric diagonal God-Ray shader active on all quality tiers (including Low). */
export function createGodRayMaterial(): {
  material: T.ShaderMaterial;
  uniforms: GodRayUniforms;
  dispose: () => void;
} {
  const uniforms: GodRayUniforms = {
    uTime: { value: 0 },
    uColor: { value: new T.Color(0xffd98a) },
    uOpacity: { value: 0.13 },
  };

  const material = new T.ShaderMaterial({
    uniforms: {
      uTime: uniforms.uTime,
      uColor: uniforms.uColor,
      uOpacity: uniforms.uOpacity,
    },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      void main() {
        // Soft horizontal beam envelope + smooth vertical shaft fade
        float across = sin(vUv.x * 3.14159265);
        across = across * across;
        float along = smoothstep(0.0, 0.28, vUv.y) * smoothstep(1.0, 0.16, vUv.y);
        float streaks = 0.72 + 0.28 * sin(vUv.x * 16.0 + uTime * 0.42 + vUv.y * 2.5);
        float breath = 0.85 + 0.15 * sin(uTime * 0.65);
        float alpha = across * along * streaks * breath * uOpacity;
        gl_FragColor = vec4(uColor * alpha, alpha);
      }
    `,
  });

  return {
    material,
    uniforms,
    dispose: () => material.dispose(),
  };
}

export interface CombatSpriteUniforms {
  uOutlineColor: { value: T.Color };
  uOutlineAlpha: { value: number };
  uLift: { value: number };
  uFlashAmount: { value: number };
  uFlashColor: { value: T.Color };
  uRimColor: { value: T.Color };
  uRimStrength: { value: number };
  uTexSize: { value: number };
}

/**
 * HD-2D combat sprite material for wild battles (player active spirit & enemy pool).
 * - Keeps alphaTest for silhouette shadow casting and depthTest:true / depthWrite:false so
 *   opaque 3D terrain/walls/trees still occlude sprites while enemies never drown the player.
 * - Samples with 1-texel padding so sprites touching canvas borders keep a crisp 1px outer outline.
 * - Adds directional warm/cool rim lighting and a night-safe ambient floor while preserving dark pixel ink.
 */
export function createCombatSpriteMaterial(
  opts: { alphaTest?: number; texSize?: number } = {},
): { material: T.MeshLambertMaterial; uniforms: CombatSpriteUniforms } {
  const uniforms: CombatSpriteUniforms = {
    uOutlineColor: { value: new T.Color(0xfff3cc) },
    uOutlineAlpha: { value: 0 },
    uLift: { value: 0 },
    uFlashAmount: { value: 0 },
    uFlashColor: { value: new T.Color(0xfff2dc) },
    uRimColor: { value: new T.Color(0xffe8a3) },
    uRimStrength: { value: 0 },
    uTexSize: { value: opts.texSize ?? 48 },
  };

  const material = new T.MeshLambertMaterial({
    color: 0xffffff,
    side: T.FrontSide,
    transparent: true,
    alphaTest: opts.alphaTest ?? 0.45,
    depthTest: true,
    depthWrite: false,
  });

  material.customProgramCacheKey = () => "hd2d_combat_sprite_v2";
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uOutlineColor = uniforms.uOutlineColor;
    shader.uniforms.uOutlineAlpha = uniforms.uOutlineAlpha;
    shader.uniforms.uLift = uniforms.uLift;
    shader.uniforms.uFlashAmount = uniforms.uFlashAmount;
    shader.uniforms.uFlashColor = uniforms.uFlashColor;
    shader.uniforms.uRimColor = uniforms.uRimColor;
    shader.uniforms.uRimStrength = uniforms.uRimStrength;
    shader.uniforms.uTexSize = uniforms.uTexSize;

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec2 vCombatUv;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vCombatUv = uv;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <map_pars_fragment>",
        `#include <map_pars_fragment>
        uniform vec3 uOutlineColor;
        uniform float uOutlineAlpha;
        uniform float uLift;
        uniform float uFlashAmount;
        uniform vec3 uFlashColor;
        uniform vec3 uRimColor;
        uniform float uRimStrength;
        uniform float uTexSize;
        varying vec2 vCombatUv;

        vec4 sampleCombatSprite(vec2 u) {
          #ifdef USE_MAP
            if (u.x < 0.0 || u.x > 1.0 || u.y < 0.0 || u.y > 1.0) return vec4(0.0);
            return texture2D(map, u);
          #else
            return vec4(0.0);
          #endif
        }`,
      )
      .replace(
        "#include <map_fragment>",
        `float cIsOutline = 0.0;
        float cIsInk = 0.0;
        float cRimMask = 0.0;
        #ifdef USE_MAP
          float cPad = (uTexSize + 2.0) / uTexSize;
          float cOff = 1.0 / uTexSize;
          vec2 cUv = vCombatUv * cPad - vec2(cOff);
          vec4 cTex = sampleCombatSprite(cUv);
          if (cTex.a >= 0.45) {
            diffuseColor *= cTex;
            float cLum = dot(cTex.rgb, vec3(0.299, 0.587, 0.114));
            cIsInk = 1.0 - smoothstep(0.03, 0.085, cLum);
            if (uRimStrength > 0.01) {
              float topOpen = sampleCombatSprite(cUv + vec2(0.0, cOff)).a < 0.45 ? 1.0 : 0.0;
              float leftOpen = sampleCombatSprite(cUv - vec2(cOff, 0.0)).a < 0.45 ? 0.72 : 0.0;
              float top2 = sampleCombatSprite(cUv + vec2(0.0, cOff * 2.0)).a < 0.45 ? 0.42 : 0.0;
              cRimMask = max(topOpen, max(leftOpen, top2));
            }
          } else if (uOutlineAlpha > 0.01) {
            float nMax = max(
              max(sampleCombatSprite(cUv + vec2(cOff, 0.0)).a, sampleCombatSprite(cUv - vec2(cOff, 0.0)).a),
              max(sampleCombatSprite(cUv + vec2(0.0, cOff)).a, sampleCombatSprite(cUv - vec2(0.0, cOff)).a)
            );
            if (nMax >= 0.45) {
              cIsOutline = 1.0;
              diffuseColor = vec4(1.0);
            } else {
              diffuseColor.a = 0.0;
            }
          } else {
            diffuseColor.a = 0.0;
          }
        #endif`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        totalEmissiveRadiance *= (1.0 - cIsInk);`,
      )
      .replace(
        "#include <opaque_fragment>",
        `if (cIsOutline > 0.5) {
          outgoingLight = uOutlineColor * 0.88;
          diffuseColor.a = uOutlineAlpha * opacity;
        } else {
          float bodyMask = 1.0 - cIsInk;
          outgoingLight = max(outgoingLight, diffuseColor.rgb * (0.28 + uLift) * bodyMask);
          outgoingLight += diffuseColor.rgb * uLift * bodyMask;
          if (cRimMask > 0.01) {
            outgoingLight = min(outgoingLight + uRimColor * uRimStrength * cRimMask * (0.45 + 0.55 * bodyMask), vec3(0.96));
          }
          if (uFlashAmount > 0.001) {
            outgoingLight = mix(
              outgoingLight,
              uFlashColor * 0.90,
              clamp(uFlashAmount * 0.56 * bodyMask, 0.0, 0.62)
            );
          }
        }
        #include <opaque_fragment>`,
      );
  };

  return { material, uniforms };
}

