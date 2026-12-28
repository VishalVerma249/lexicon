import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { BiomeId } from './types';
import { PhysicsWorld } from './physics';
import { createNPCVisual, NPCId, NPCVisual } from './npcMesh';
import {
  createPillarStoneTexture,
  createRuneCircleTexture,
  createSmokeTexture,
  createSoftGlowTexture,
  createStoneTileTextures,
  createWoodCrateTexture,
} from './textures';
import {
  createBoilingLavaMaterial,
  createCausticWaterMaterial,
  createClothBannerMaterial,
  createFlameShaderMaterial,
  createFresnelRimMaterial,
  createGodRayMaterial,
  createLeafTranslucencyMaterial,
  createPOMStoneMaterial,
  createSSSCrystalMaterial,
  WaterUniforms,
} from './shaders';

export interface OpenWorldZoneDef {
  id: 'oakhaven' | 'road1' | 'courtyard' | 'bridge1' | 'grove' | 'bridge2' | 'citadel';
  name: string;
  biome: BiomeId;
  centerZ: number;
  radius: number;
  isArena: boolean;
  heatLevel: number;
}

export const WORLD_ZONES: OpenWorldZoneDef[] = [
  { id: 'oakhaven', name: 'Oakhaven Village', biome: 'valdoria', centerZ: 82, radius: 24, isArena: false, heatLevel: 0.0 },
  { id: 'road1', name: "Lantern King's Road", biome: 'valdoria', centerZ: 40, radius: 18, isArena: false, heatLevel: 0.0 },
  { id: 'courtyard', name: 'Valdoria Courtyard', biome: 'valdoria', centerZ: 0, radius: 26, isArena: true, heatLevel: 0.0 },
  { id: 'bridge1', name: 'Mirror River Bridge', biome: 'valdoria', centerZ: -39, radius: 18, isArena: false, heatLevel: 0.0 },
  { id: 'grove', name: 'Whispering Grove', biome: 'grove', centerZ: -78, radius: 24, isArena: true, heatLevel: 0.0 },
  { id: 'bridge2', name: 'Ashen Causeway', biome: 'citadel', centerZ: -117, radius: 18, isArena: false, heatLevel: 0.42 },
  { id: 'citadel', name: 'Ashen Citadel', biome: 'citadel', centerZ: -156, radius: 24, isArena: true, heatLevel: 0.55 },
];

export const ARENA_CENTERS: Record<BiomeId, THREE.Vector3> = {
  valdoria: new THREE.Vector3(0, 0, 0),
  grove: new THREE.Vector3(0, 0, -78),
  citadel: new THREE.Vector3(0, 0, -156),
};

export interface BuiltOpenWorld {
  group: THREE.Group;
  waterUniforms: WaterUniforms;
  reflector: Reflector | null;
  godRayMats: THREE.ShaderMaterial[];
  leafMats: THREE.ShaderMaterial[];
  sssMats: THREE.ShaderMaterial[];
  flickerLights: { light: THREE.PointLight; baseIntensity: number; phase: number; flame?: THREE.Object3D }[];
  runeRings: THREE.Mesh[];
  smokePuffs: { sprite: THREE.Sprite; basePos: THREE.Vector3; speed: number; phase: number; maxH: number }[];
  fogSheets: { mesh: THREE.Mesh; speed: number; baseX: number }[];
  waypointBeacons: Record<'toCourtyard' | 'toGrove' | 'toCitadel', THREE.Group>;
  npcs: { id: string; visual: NPCVisual; pos: THREE.Vector3; accentHex: number }[];
  skyMat: THREE.ShaderMaterial;
  ambientParticles: THREE.Points;
  update: (time: number, dt: number, heroZ?: number) => void;
  addWaterRipple: (worldX: number, worldZ: number, time: number) => void;
  dispose: () => void;
}

export function getZoneAtZ(z: number): OpenWorldZoneDef {
  if (z > 58) return WORLD_ZONES[0];
  if (z > 24) return WORLD_ZONES[1];
  if (z > -24) return WORLD_ZONES[2];
  if (z > -56) return WORLD_ZONES[3];
  if (z > -100) return WORLD_ZONES[4];
  if (z > -134) return WORLD_ZONES[5];
  return WORLD_ZONES[6];
}

// Deterministic pseudo-random helper for balanced artistic placement
function seeded(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

export function buildOpenWorld(
  scene: THREE.Scene,
  physics: PhysicsWorld,
  highQuality: boolean,
  onRegisterShadowMat?: (mat: THREE.Material) => void
): BuiltOpenWorld {
  const group = new THREE.Group();
  const godRayMats: THREE.ShaderMaterial[] = [];
  const leafMats: THREE.ShaderMaterial[] = [];
  const sssMats: THREE.ShaderMaterial[] = [];
  const bannerMats: THREE.ShaderMaterial[] = [];
  const flameMats: THREE.ShaderMaterial[] = [];
  const flickerLights: BuiltOpenWorld['flickerLights'] = [];
  const runeRings: THREE.Mesh[] = [];
  const smokePuffs: BuiltOpenWorld['smokePuffs'] = [];
  const fogSheets: BuiltOpenWorld['fogSheets'] = [];
  const disposables: { dispose: () => void }[] = [];

  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const smokeTex = track(createSmokeTexture());
  const softGlowTex = track(createSoftGlowTexture());

  // ==================== PAINTERLY SKY DOME (Sun Disc, Mie Corona, Stars & fBM Cloud Wisps) ====================
  const skyMat = track(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x18244b) },
        midColor: { value: new THREE.Color(0x5b5280) },
        horizonColor: { value: new THREE.Color(0xf6a468) },
        uTime: { value: 0 },
        uSunDir: { value: new THREE.Vector3(0.32, 0.22, -0.92).normalize() },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldPosition;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPosition = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        uniform float uTime;
        uniform vec3 uSunDir;
        varying vec3 vWorldPosition;

        float hash21(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 34.5);
          return fract(p.x * p.y);
        }

        float noise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
          for (int i = 0; i < 4; i++) {
            v += a * noise2(p);
            p = rot * p * 2.03 + vec2(2.4, 5.1);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vWorldPosition - vec3(0.0, 0.0, -40.0));
          float h = dir.y;
          float t1 = smoothstep(-0.08, 0.24, h);
          float t2 = smoothstep(0.18, 0.82, h);
          vec3 col = mix(horizonColor, midColor, t1);
          col = mix(col, topColor, t2);

          // Soft hazy horizon glow band
          float horizGlow = exp(-pow(max(h + 0.02, 0.0) * 5.2, 2.0)) * smoothstep(-0.18, 0.0, h);
          col += horizonColor * horizGlow * 0.22;

          // Luminous sunset/twilight sun disc + warm Mie corona scattering glow
          vec3 sunD = normalize(uSunDir);
          float sunDot = max(dot(dir, sunD), 0.0);
          float sunDisc = smoothstep(0.9968, 0.9986, sunDot);
          float mieHalo = pow(sunDot, 10.0) * 0.42 + pow(sunDot, 64.0) * 0.68;
          vec3 sunWarm = mix(horizonColor, vec3(1.0, 0.92, 0.72), 0.65);
          col += sunWarm * mieHalo * smoothstep(-0.12, 0.05, h);
          col = mix(col, vec3(1.0, 0.97, 0.88), sunDisc * 0.96);

          // Subtle twinkling procedural starfield in upper sky (fades cleanly near horizon & sun)
          if (h > 0.14) {
            vec2 starUv = dir.xz / max(0.28, h + 0.12) * 34.0;
            vec2 sg = floor(starUv);
            vec2 sf = fract(starUv) - 0.5;
            float rnd = hash21(sg);
            if (rnd > 0.965) {
              vec2 off = vec2(hash21(sg + 1.3), hash21(sg + 7.1)) - 0.5;
              float d = length(sf - off * 0.55);
              float twinkle = 0.58 + 0.42 * sin(uTime * (2.2 + fract(rnd * 19.0) * 3.0) + rnd * 90.0);
              float starMask = smoothstep(0.16, 0.55, h) * (1.0 - smoothstep(0.65, 0.96, sunDot));
              float spark = smoothstep(0.12, 0.015, d) * twinkle * starMask;
              vec3 starTint = mix(vec3(0.82, 0.90, 1.0), vec3(1.0, 0.93, 0.80), fract(rnd * 43.0));
              col += starTint * spark * 0.95;
            }
          }

          // Soft drifting layered fBM cloud wisps painted right into the sky dome
          if (h > 0.01) {
            vec2 cloudUv = dir.xz / max(0.20, h + 0.18);
            vec2 drift1 = vec2(uTime * 0.016, uTime * 0.006);
            vec2 drift2 = vec2(-uTime * 0.011, uTime * 0.008);
            float c1 = fbm(cloudUv * 1.15 + drift1);
            float c2 = fbm(cloudUv * 2.15 + drift2 + vec2(4.2, 2.7));
            float wisp = smoothstep(0.46, 0.78, c1 * 0.72 + c2 * 0.38);
            float cloudBand = smoothstep(0.02, 0.14, h) * smoothstep(0.85, 0.25, h);
            float litSide = smoothstep(0.38, 0.82, c2) * (0.45 + 0.75 * pow(sunDot, 3.0));
            vec3 cloudShadow = mix(midColor * 0.72, topColor * 0.95, 0.45);
            vec3 cloudHighlight = mix(horizonColor * 1.12, vec3(1.0, 0.92, 0.78), 0.52);
            vec3 cloudCol = mix(cloudShadow, cloudHighlight, clamp(litSide, 0.0, 1.0));
            col = mix(col, cloudCol, wisp * cloudBand * 0.52);
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  const sky = new THREE.Mesh(track(new THREE.SphereGeometry(340, 40, 24)), skyMat);
  sky.position.set(0, 0, -40);
  group.add(sky);

  // ==================== PROCEDURAL PBR TEXTURES & MATERIALS ====================
  const texValdoria = createStoneTileTextures('valdoria', 1);
  const texGrove = createStoneTileTextures('grove', 1);
  const texCitadel = createStoneTileTextures('citadel', 1);
  const pValdoria = createPillarStoneTexture('valdoria');
  const pGrove = createPillarStoneTexture('grove');
  const pCitadel = createPillarStoneTexture('citadel');
  const crateTex = createWoodCrateTexture();

  // Warm-contrasted crisp POM stone materials
  const pomValdoria = track(
    createPOMStoneMaterial(texValdoria, new THREE.Vector3(0.48, 0.8, 0.38), 0xffe6ba, 0xc4d8ff, 11.0, 0.048, 0xfbf4e8)
  );
  const pomGrove = track(
    createPOMStoneMaterial(texGrove, new THREE.Vector3(-0.38, 0.82, 0.48), 0xb8f8dc, 0x6ee7d7, 11.0, 0.045, 0xe8f7f0)
  );
  const pomCitadel = track(
    createPOMStoneMaterial(texCitadel, new THREE.Vector3(0.42, 0.72, -0.48), 0xffad82, 0xd8b4fe, 12.0, 0.052, 0xefe3dc)
  );
  const pomBridge1 = track(
    createPOMStoneMaterial(texValdoria, new THREE.Vector3(0.48, 0.8, 0.38), 0xffe6ba, 0xc4d8ff, 6.0, 0.042, 0xfaf0df)
  );
  const pomBridge2 = track(
    createPOMStoneMaterial(texCitadel, new THREE.Vector3(0.42, 0.72, -0.48), 0xffad82, 0xd8b4fe, 6.0, 0.048, 0xece0d8)
  );

  const mkStoneStd = (p: typeof pValdoria, metal = 0.14, tint = 0xffffff) => {
    const m = track(
      new THREE.MeshStandardMaterial({
        map: p.map,
        normalMap: p.normalMap,
        roughnessMap: p.roughnessMap,
        aoMap: p.aoMap,
        aoMapIntensity: 0.62,
        color: tint,
        roughness: 0.76,
        metalness: metal,
      })
    );
    onRegisterShadowMat?.(m);
    return m;
  };
  const stoneV = mkStoneStd(pValdoria, 0.12, 0xf6eedf);
  const stoneG = mkStoneStd(pGrove, 0.16, 0xdeede5);
  const stoneC = mkStoneStd(pCitadel, 0.28, 0xdcd0cc);

  const ironMat = track(new THREE.MeshStandardMaterial({ color: 0x262630, metalness: 0.86, roughness: 0.34 }));
  const brassMat = track(new THREE.MeshStandardMaterial({ color: 0xc99c4a, metalness: 0.84, roughness: 0.28 }));
  const mossyRockMat = track(new THREE.MeshStandardMaterial({ color: 0x455850, roughness: 0.92, metalness: 0.04 }));
  const warmRockMat = track(new THREE.MeshStandardMaterial({ color: 0x5c5358, roughness: 0.9, metalness: 0.05 }));
  const volcanicRockMat = track(new THREE.MeshStandardMaterial({ color: 0x281e22, roughness: 0.88, metalness: 0.16 }));
  onRegisterShadowMat?.(mossyRockMat);
  onRegisterShadowMat?.(warmRockMat);
  onRegisterShadowMat?.(volcanicRockMat);

  const crateMat = track(
    new THREE.MeshStandardMaterial({
      map: crateTex.map,
      normalMap: crateTex.normalMap,
      roughnessMap: crateTex.roughnessMap,
      aoMap: crateTex.aoMap,
      roughness: 0.8,
    })
  );
  onRegisterShadowMat?.(crateMat);

  // Shared reusable geometries for lean draw memory
  const rockGeo = track(new THREE.DodecahedronGeometry(1, 0));
  const flameConeGeo = track(new THREE.ConeGeometry(0.5, 1.45, 9, 1, true));
  const flameCoreGeo = track(new THREE.ConeGeometry(0.28, 0.92, 8, 1, true));
  const lanternChainGeo = track(new THREE.CylinderGeometry(0.032, 0.032, 1.0, 5));
  const lanternCapGeo = track(new THREE.ConeGeometry(0.32, 0.24, 6));
  const lanternGlobeGeo = track(new THREE.OctahedronGeometry(0.22, 1));
  const bannerClothGeo = track(new THREE.PlaneGeometry(1.18, 3.1, 6, 12));
  const bannerPoleGeo = track(new THREE.CylinderGeometry(0.065, 0.085, 6.2, 6));
  const bannerCrossGeo = track(new THREE.CylinderGeometry(0.045, 0.045, 1.55, 6));
  const obeliskGeo = track(new THREE.CylinderGeometry(0.18, 0.48, 2.8, 5));
  const mountainPeakGeo = track(new THREE.ConeGeometry(1, 1, 6));

  // Subtle volumetric smoke spawner on braziers & lava
  const addSmokeStack = (x: number, y: number, z: number, color: number, count = 3, maxH = 6) => {
    for (let i = 0; i < count; i++) {
      const sp = new THREE.Sprite(
        track(
          new THREE.SpriteMaterial({
            map: smokeTex,
            color,
            transparent: true,
            opacity: 0.24,
            depthWrite: false,
          })
        )
      );
      sp.position.set(x, y + (i / count) * maxH, z);
      sp.scale.setScalar(2.1 + seeded(x * 3.1 + z + i * 7.3) * 1.5);
      group.add(sp);
      smokePuffs.push({
        sprite: sp,
        basePos: new THREE.Vector3(x, y, z),
        speed: 0.72 + seeded(i * 11.7 + x) * 0.55,
        phase: seeded(z * 5.3 + i * 3.9) * Math.PI * 2,
        maxH,
      });
    }
  };

  // ==================== REUSABLE ARCHITECTURAL HELPERS ====================

  // Sculpted iron brazier with tripod/pedestal bowl + layered animated flickering flames
  const buildBrazier = (
    x: number,
    y: number,
    z: number,
    accent: number,
    scale = 1.0,
    withLight = false,
    withSmoke = false,
    phase = 0
  ) => {
    const bg = new THREE.Group();
    bg.position.set(x, y, z);
    bg.scale.setScalar(scale);

    const bowl = new THREE.Mesh(track(new THREE.CylinderGeometry(0.86, 0.42, 0.52, 8)), ironMat);
    bowl.position.y = 0.26;
    bowl.castShadow = true;
    bg.add(bowl);

    const rim = new THREE.Mesh(track(new THREE.TorusGeometry(0.86, 0.06, 6, 16)), brassMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.51;
    bg.add(rim);

    // Hot glowing ember bed
    const embers = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.66, 0.52, 0.14, 8)),
      track(new THREE.MeshBasicMaterial({ color: accent }))
    );
    embers.position.y = 0.47;
    bg.add(embers);

    // Layered flickering flame cones (outer shader flame + crisp hot inner core)
    const outerFlameMat = track(createFlameShaderMaterial(0xffe9a8, accent, phase));
    flameMats.push(outerFlameMat);
    const outerFlame = new THREE.Mesh(flameConeGeo, outerFlameMat);
    outerFlame.position.y = 1.15;
    bg.add(outerFlame);

    const innerFlameMat = track(createFlameShaderMaterial(0xffffff, 0xffd27a, phase + 1.9));
    flameMats.push(innerFlameMat);
    const innerFlame = new THREE.Mesh(flameCoreGeo, innerFlameMat);
    innerFlame.position.y = 0.92;
    bg.add(innerFlame);

    group.add(bg);

    if (withLight) {
      const pl = new THREE.PointLight(accent, 18 * scale, 26, 1.4);
      pl.position.set(x, y + 1.95 * scale, z);
      group.add(pl);
      flickerLights.push({ light: pl, baseIntensity: 18 * scale, phase, flame: outerFlame });
    }
    if (withSmoke && highQuality) {
      addSmokeStack(x, y + 2.1 * scale, z, accent === 0xff6b35 ? 0x3b2a2a : 0x7a788a, 2, 5.5);
    }
  };

  // Multi-tiered sculpted fantasy column: stepped octagonal plinth, tapered fluted shaft, gold/rune collar, flared capital & cornice!
  const buildSculptedColumn = (
    x: number,
    z: number,
    height: number,
    radius: number,
    stoneMat: THREE.MeshStandardMaterial,
    accent: number,
    options?: {
      withBrazier?: boolean;
      withLight?: boolean;
      withSmoke?: boolean;
      withRuneBand?: boolean;
      phase?: number;
      baseY?: number;
    }
  ) => {
    const baseY = options?.baseY ?? 0;
    const cg = new THREE.Group();
    cg.position.set(x, baseY, z);

    // 1. Stepped octagonal plinth base
    const p1H = Math.min(0.42, height * 0.14);
    const plinth1 = new THREE.Mesh(track(new THREE.CylinderGeometry(radius * 1.44, radius * 1.54, p1H, 8)), stoneMat);
    plinth1.position.y = p1H * 0.5;
    plinth1.castShadow = true;
    plinth1.receiveShadow = true;
    cg.add(plinth1);

    const p2H = Math.min(0.32, height * 0.11);
    const plinth2 = new THREE.Mesh(track(new THREE.CylinderGeometry(radius * 1.24, radius * 1.36, p2H, 8)), stoneMat);
    plinth2.position.y = p1H + p2H * 0.5;
    plinth2.castShadow = true;
    plinth2.receiveShadow = true;
    cg.add(plinth2);

    // Base torus moulding
    const baseRing = new THREE.Mesh(track(new THREE.TorusGeometry(radius * 1.12, radius * 0.12, 6, 14)), stoneMat);
    baseRing.rotation.x = Math.PI / 2;
    baseRing.position.y = p1H + p2H + radius * 0.08;
    cg.add(baseRing);

    // 2. Tapered fluted shaft (12-gon with vertical subtle flute ribs on taller pillars)
    const capTotalH = Math.min(1.05, height * 0.24);
    const shaftBottom = p1H + p2H;
    const shaftTop = Math.max(shaftBottom + 0.6, height - capTotalH);
    const shaftH = shaftTop - shaftBottom;
    const shaft = new THREE.Mesh(
      track(new THREE.CylinderGeometry(radius * 0.84, radius * 1.02, shaftH, 12)),
      stoneMat
    );
    shaft.position.y = shaftBottom + shaftH * 0.5;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    cg.add(shaft);

    // Subtle vertical flute pilasters on taller hero columns
    if (height > 4.6) {
      const fluteGeo = track(new THREE.BoxGeometry(radius * 0.16, shaftH * 0.94, radius * 0.16));
      for (let f = 0; f < 6; f++) {
        const fa = (f / 6) * Math.PI * 2;
        const rib = new THREE.Mesh(fluteGeo, stoneMat);
        rib.position.set(
          Math.cos(fa) * radius * 0.88,
          shaftBottom + shaftH * 0.5,
          Math.sin(fa) * radius * 0.88
        );
        rib.rotation.y = -fa;
        cg.add(rib);
      }
    }

    // 3. Decorative gold / rune collar band mid-shaft
    if (height > 3.6) {
      const bandY = shaftBottom + shaftH * 0.52;
      const collar = new THREE.Mesh(track(new THREE.CylinderGeometry(radius * 0.97, radius * 0.99, 0.22, 12)), brassMat);
      collar.position.y = bandY;
      cg.add(collar);
      if (options?.withRuneBand !== false) {
        const runeGlow = new THREE.Mesh(
          track(new THREE.TorusGeometry(radius * 0.985, 0.036, 6, 18)),
          track(new THREE.MeshBasicMaterial({ color: accent }))
        );
        runeGlow.rotation.x = Math.PI / 2;
        runeGlow.position.y = bandY;
        cg.add(runeGlow);
      }
    }

    // Necking ring
    const neckRing = new THREE.Mesh(track(new THREE.TorusGeometry(radius * 0.92, radius * 0.1, 6, 14)), brassMat);
    neckRing.rotation.x = Math.PI / 2;
    neckRing.position.y = shaftTop;
    cg.add(neckRing);

    // 4. Flared capital + tiered cornice abacus
    const echinusH = capTotalH * 0.48;
    const echinus = new THREE.Mesh(
      track(new THREE.CylinderGeometry(radius * 1.38, radius * 0.92, echinusH, 10)),
      stoneMat
    );
    echinus.position.y = shaftTop + echinusH * 0.5;
    echinus.castShadow = true;
    cg.add(echinus);

    const abacusH = capTotalH * 0.34;
    const abacus = new THREE.Mesh(
      track(new THREE.BoxGeometry(radius * 2.58, abacusH, radius * 2.58)),
      stoneMat
    );
    abacus.position.y = shaftTop + echinusH + abacusH * 0.5;
    abacus.castShadow = true;
    cg.add(abacus);

    const corniceH = capTotalH * 0.18;
    const cornice = new THREE.Mesh(
      track(new THREE.BoxGeometry(radius * 2.86, corniceH, radius * 2.86)),
      stoneMat
    );
    cornice.position.y = shaftTop + echinusH + abacusH + corniceH * 0.5;
    cornice.castShadow = true;
    cg.add(cornice);

    group.add(cg);

    const topY = baseY + shaftTop + echinusH + abacusH + corniceH;
    if (options?.withBrazier) {
      buildBrazier(x, topY, z, accent, 0.92, !!options.withLight, !!options.withSmoke, options.phase ?? 0);
    }
    return topY;
  };

  // Hanging warm iron lantern on chain
  const buildHangingLantern = (x: number, anchorY: number, z: number, chainLen: number, accent: number, withLight = false, phase = 0) => {
    const chain = new THREE.Mesh(lanternChainGeo, ironMat);
    chain.scale.y = chainLen;
    chain.position.set(x, anchorY - chainLen * 0.5, z);
    group.add(chain);

    const ly = anchorY - chainLen;
    const cap = new THREE.Mesh(lanternCapGeo, ironMat);
    cap.position.set(x, ly - 0.08, z);
    group.add(cap);

    const globeMat = track(
      new THREE.MeshBasicMaterial({
        color: accent,
      })
    );
    const globe = new THREE.Mesh(lanternGlobeGeo, globeMat);
    globe.position.set(x, ly - 0.34, z);
    group.add(globe);

    const bottomRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.24, 0.03, 5, 8)), ironMat);
    bottomRing.rotation.x = Math.PI / 2;
    bottomRing.position.set(x, ly - 0.52, z);
    group.add(bottomRing);

    if (withLight) {
      const pl = new THREE.PointLight(accent, 11, 18, 1.5);
      pl.position.set(x, ly - 0.35, z);
      group.add(pl);
      flickerLights.push({ light: pl, baseIntensity: 11, phase, flame: globe });
    }
  };

  // Tall waving cloth war banner on iron crossbar pole
  const buildWarBanner = (x: number, y: number, z: number, rotY: number, baseHex: number, trimHex: number, phase = 0, scale = 1.0) => {
    const bg = new THREE.Group();
    bg.position.set(x, y, z);
    bg.rotation.y = rotY;
    bg.scale.setScalar(scale);

    const pole = new THREE.Mesh(bannerPoleGeo, ironMat);
    pole.position.set(0, 3.1, 0);
    pole.castShadow = true;
    bg.add(pole);

    const finial = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.18, 0)), brassMat);
    finial.position.set(0, 6.32, 0);
    bg.add(finial);

    const cross = new THREE.Mesh(bannerCrossGeo, brassMat);
    cross.rotation.z = Math.PI / 2;
    cross.position.set(0, 5.55, 0.16);
    bg.add(cross);

    const bMat = track(createClothBannerMaterial(baseHex, trimHex, phase));
    bannerMats.push(bMat);
    const cloth = new THREE.Mesh(bannerClothGeo, bMat);
    cloth.position.set(0, 4.0, 0.18);
    bg.add(cloth);

    group.add(bg);
  };

  // Grounded fallen broken column drums
  const buildFallenColumn = (x: number, z: number, rotY: number, stoneMat: THREE.MeshStandardMaterial) => {
    const fg = new THREE.Group();
    fg.position.set(x, 0, z);
    fg.rotation.y = rotY;

    const drum1 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.58, 0.62, 1.85, 10)), stoneMat);
    drum1.rotation.z = Math.PI * 0.48;
    drum1.position.set(0, 0.42, 0);
    drum1.castShadow = true;
    drum1.receiveShadow = true;
    fg.add(drum1);

    const drum2 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.55, 0.58, 0.95, 10)), stoneMat);
    drum2.rotation.z = Math.PI * 0.5;
    drum2.rotation.y = 0.42;
    drum2.position.set(1.45, 0.36, 0.25);
    drum2.castShadow = true;
    fg.add(drum2);

    const rubble = new THREE.Mesh(rockGeo, stoneMat);
    rubble.scale.set(0.52, 0.28, 0.44);
    rubble.position.set(-0.95, 0.16, 0.35);
    fg.add(rubble);

    group.add(fg);
  };

  // Cluster of glowing rune stones / obelisks
  const buildRuneStoneCluster = (x: number, z: number, rotY: number, baseHex: number, sssHex: number, stoneMat: THREE.MeshStandardMaterial) => {
    const rg = new THREE.Group();
    rg.position.set(x, 0, z);
    rg.rotation.y = rotY;

    const sssMat = track(createSSSCrystalMaterial(baseHex, sssHex));
    sssMats.push(sssMat);

    const main = new THREE.Mesh(obeliskGeo, stoneMat);
    main.position.set(0, 1.2, 0);
    main.rotation.z = 0.08;
    main.castShadow = true;
    rg.add(main);

    // Glowing inlaid rune crystal shard nested inside main obelisk
    const shard = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.28, 0)), sssMat);
    shard.scale.set(0.65, 2.2, 0.42);
    shard.position.set(0.08, 1.55, 0.28);
    rg.add(shard);

    const side1 = new THREE.Mesh(obeliskGeo, sssMat);
    side1.scale.set(0.68, 0.62, 0.68);
    side1.position.set(0.62, 0.72, 0.18);
    side1.rotation.z = -0.26;
    rg.add(side1);

    const side2 = new THREE.Mesh(obeliskGeo, stoneMat);
    side2.scale.set(0.55, 0.48, 0.55);
    side2.position.set(-0.56, 0.56, -0.22);
    side2.rotation.z = 0.28;
    rg.add(side2);

    group.add(rg);
  };

  // Grounded boulder cluster
  const buildBoulderCluster = (x: number, z: number, scale: number, mat: THREE.Material, seed: number) => {
    const bg = new THREE.Group();
    bg.position.set(x, 0, z);
    const n = 2 + Math.floor(seeded(seed) * 2);
    for (let i = 0; i < n; i++) {
      const r = new THREE.Mesh(rockGeo, mat);
      const s = scale * (i === 0 ? 1.0 : 0.48 + seeded(seed + i * 3.7) * 0.34);
      r.scale.set(s * (1.0 + seeded(seed + i) * 0.35), s * (0.55 + seeded(seed + i + 9) * 0.28), s * 0.92);
      r.position.set(
        (i === 0 ? 0 : (seeded(seed + i * 2.1) - 0.5) * scale * 2.1),
        s * 0.26,
        (i === 0 ? 0 : (seeded(seed + i * 4.9) - 0.5) * scale * 1.8)
      );
      r.rotation.set(seeded(seed + i) * 0.4, seeded(seed + i * 5) * Math.PI, seeded(seed + i * 7) * 0.35);
      r.castShadow = true;
      r.receiveShadow = true;
      bg.add(r);
    }
    group.add(bg);
  };

  // Giant bioluminescent forest mushroom cluster (SSS material!)
  const buildMushroomCluster = (x: number, z: number, seed: number, baseHex: number, sssHex: number) => {
    const mg = new THREE.Group();
    mg.position.set(x, 0, z);
    const stalkMat = track(new THREE.MeshStandardMaterial({ color: 0xcbd5c0, roughness: 0.78 }));
    const capMat = track(createSSSCrystalMaterial(baseHex, sssHex));
    sssMats.push(capMat);

    const count = 3;
    for (let i = 0; i < count; i++) {
      const h = (i === 0 ? 2.4 : 1.15 + seeded(seed + i * 4.2) * 0.95);
      const capR = h * 0.54;
      const ox = i === 0 ? 0 : Math.cos(seed + i * 2.3) * 1.1;
      const oz = i === 0 ? 0 : Math.sin(seed + i * 2.3) * 1.0;
      const tilt = (seeded(seed + i * 9.1) - 0.5) * 0.24;

      const one = new THREE.Group();
      one.position.set(ox, 0, oz);
      one.rotation.z = tilt;

      const stalk = new THREE.Mesh(
        track(new THREE.CylinderGeometry(capR * 0.14, capR * 0.24, h, 8)),
        stalkMat
      );
      stalk.position.y = h * 0.5;
      one.add(stalk);

      const cap = new THREE.Mesh(
        track(new THREE.SphereGeometry(capR, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56)),
        capMat
      );
      cap.scale.set(1.12, 0.72, 1.12);
      cap.position.y = h * 0.92;
      one.add(cap);

      mg.add(one);
    }
    group.add(mg);
  };

  // ==================== BUILD ARENA ====================
  const buildArena = (
    centerZ: number,
    radius: number,
    pomMat: THREE.ShaderMaterial,
    stoneMat: THREE.MeshStandardMaterial,
    biome: BiomeId,
    openSouth: boolean,
    openNorth: boolean
  ) => {
    const slab = new THREE.Mesh(track(new THREE.CylinderGeometry(radius + 0.5, radius + 2.6, 2.2, 56)), pomMat);
    slab.position.set(0, -1.1, centerZ);
    slab.receiveShadow = true;
    group.add(slab);

    // Subtle beveled outer stone curb rim
    const curb = new THREE.Mesh(track(new THREE.TorusGeometry(radius + 0.25, 0.28, 6, 64)), stoneMat);
    curb.rotation.x = Math.PI / 2;
    curb.position.set(0, -0.02, centerZ);
    group.add(curb);

    const accent = biome === 'valdoria' ? 0xf5c76b : biome === 'grove' ? 0x4ade80 : 0xff6b35;
    const runeHex = biome === 'valdoria' ? '#f5c76b' : biome === 'grove' ? '#4ef2b8' : '#ff6b35';
    const bColor1 = biome === 'valdoria' ? 0x9b2226 : biome === 'grove' ? 0x0f5132 : 0x6b1414;
    const bColor2 = biome === 'valdoria' ? 0x1e4070 : biome === 'grove' ? 0x115e59 : 0x2b1218;
    const bTrim = biome === 'valdoria' ? 0xf3c86b : biome === 'grove' ? 0x99f6e4 : 0xff8c42;

    // Crisp ornate central dais: concentric thin metallic inlay rings (flush & clean for combat!)
    const daisMetalMat = track(
      new THREE.MeshStandardMaterial({
        color: accent,
        emissive: accent,
        emissiveIntensity: 0.42,
        metalness: 0.85,
        roughness: 0.22,
      })
    );
    const daisRings: [number, number, number][] = [
      [6.85, 7.32, 0.036],
      [6.15, 6.26, 0.032],
      [3.15, 3.26, 0.03],
    ];
    for (const [rIn, rOut, yy] of daisRings) {
      const rMesh = new THREE.Mesh(track(new THREE.RingGeometry(rIn, rOut, 56)), daisMetalMat);
      rMesh.rotation.x = -Math.PI / 2;
      rMesh.position.set(0, yy, centerZ);
      group.add(rMesh);
    }

    // 4 subtle recessed glowing corner rune discs framing the dais cardinal points
    for (let c = 0; c < 4; c++) {
      const ca = (c / 4) * Math.PI * 2 + Math.PI * 0.25;
      const rx = Math.cos(ca) * 7.55;
      const rz = centerZ + Math.sin(ca) * 7.55;
      const pad = new THREE.Mesh(track(new THREE.CylinderGeometry(0.46, 0.56, 0.08, 6)), stoneMat);
      pad.position.set(rx, 0.04, rz);
      group.add(pad);
      const gem = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.24, 0.24, 0.09, 6)),
        track(new THREE.MeshBasicMaterial({ color: accent }))
      );
      gem.position.set(rx, 0.055, rz);
      group.add(gem);
    }

    const runeTex = track(createRuneCircleTexture(runeHex));
    const ring = new THREE.Mesh(
      track(new THREE.PlaneGeometry(13.6, 13.6)),
      track(
        new THREE.MeshBasicMaterial({
          map: runeTex,
          transparent: true,
          opacity: 0.44,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      )
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.045, centerZ);
    group.add(ring);
    runeRings.push(ring);

    // Outer perimeter sculpted columns + curved low stone balustrade (leaving open archway gates!)
    const segs = 12;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const x = Math.cos(a) * radius;
      const z = centerZ + Math.sin(a) * radius;
      const isNorthGate = openNorth && Math.abs(x) < 6.2 && z < centerZ - radius * 0.5;
      const isSouthGate = openSouth && Math.abs(x) < 6.2 && z > centerZ + radius * 0.5;
      if (isNorthGate || isSouthGate) continue;

      const isTall = i % 2 === 0;
      const h = isTall ? 7.6 + (i % 3) * 1.1 : 3.1;
      buildSculptedColumn(x, z, h, isTall ? 0.88 : 0.72, stoneMat, accent, {
        withBrazier: isTall,
        withLight: isTall && i % 4 === 0,
        withSmoke: isTall && i % 4 === 0,
        phase: i * 1.3 + centerZ * 0.07,
      });

      // Connect curved wall segments cleanly unless adjacent to an open archway
      const nextA = ((i + 1) / segs) * Math.PI * 2;
      const nx = Math.cos(nextA) * radius;
      const nz = centerZ + Math.sin(nextA) * radius;
      const nextOpen =
        (openNorth && Math.abs(nx) < 6.2 && nz < centerZ - radius * 0.5) ||
        (openSouth && Math.abs(nx) < 6.2 && nz > centerZ + radius * 0.5);
      if (!nextOpen) {
        const mx = (x + nx) * 0.5;
        const mz = (z + nz) * 0.5;
        const wallLen = Math.hypot(nx - x, nz - z) * 0.94;
        const wallGroup = new THREE.Group();
        wallGroup.position.set(mx, 0, mz);
        wallGroup.lookAt(0, 0, centerZ);

        const wall = new THREE.Mesh(track(new THREE.BoxGeometry(wallLen, 1.48, 1.12)), stoneMat);
        wall.position.y = 0.74;
        wall.castShadow = true;
        wall.receiveShadow = true;
        wallGroup.add(wall);

        const coping = new THREE.Mesh(track(new THREE.BoxGeometry(wallLen + 0.16, 0.24, 1.44)), stoneMat);
        coping.position.y = 1.56;
        coping.castShadow = true;
        wallGroup.add(coping);

        group.add(wallGroup);
      }

      // Grounded outer storytelling props tucked OUTSIDE the combat center (r = radius - 2.3)
      if (!isTall) {
        const midR = radius - 2.35;
        const px = Math.cos(a) * midR;
        const pz = centerZ + Math.sin(a) * midR;
        const seedBase = i * 17.3 + Math.abs(centerZ);
        if (i % 4 === 1) {
          buildFallenColumn(px, pz, a + Math.PI * 0.5, stoneMat);
          buildBoulderCluster(Math.cos(a + 0.18) * (radius - 1.6), centerZ + Math.sin(a + 0.18) * (radius - 1.6), 0.78, biome === 'grove' ? mossyRockMat : biome === 'citadel' ? volcanicRockMat : warmRockMat, seedBase);
        } else {
          if (biome === 'grove') {
            buildMushroomCluster(px, pz, seedBase, 0x059669, i % 3 === 0 ? 0x67e8f9 : 0x86efac);
          } else if (biome === 'citadel') {
            buildRuneStoneCluster(px, pz, a, 0xb91c1c, 0xff9f43, stoneMat);
          } else {
            buildRuneStoneCluster(px, pz, a, 0x3b82f6, 0xfde68a, stoneMat);
          }
          buildBoulderCluster(Math.cos(a - 0.16) * (radius - 1.45), centerZ + Math.sin(a - 0.16) * (radius - 1.45), 0.85, biome === 'grove' ? mossyRockMat : biome === 'citadel' ? volcanicRockMat : warmRockMat, seedBase + 5);
        }
      } else {
        // Waving heraldic cloth banners flanking alternating perimeter columns facing inward!
        const bDist = radius - 2.1;
        const bx = Math.cos(a + 0.12) * bDist;
        const bz = centerZ + Math.sin(a + 0.12) * bDist;
        if (Math.abs(bx) > 6.8 || Math.abs(bz - centerZ) < radius * 0.6) {
          const rotTowardCenter = Math.atan2(-bx, -(bz - centerZ));
          buildWarBanner(bx, 0, bz, rotTowardCenter, i % 4 === 0 ? bColor1 : bColor2, bTrim, i * 1.1 + centerZ * 0.03, 0.96);
        }
      }
    }

    // Extra grounding low braziers framing open arena gateways (kept well outside walkway width!)
    if (openNorth) {
      buildBrazier(-6.2, 0, centerZ - radius + 1.8, accent, 0.95, true, false, centerZ + 1.1);
      buildBrazier(6.2, 0, centerZ - radius + 1.8, accent, 0.95, true, false, centerZ + 2.7);
    }
    if (openSouth) {
      buildBrazier(-6.2, 0, centerZ + radius - 1.8, accent, 0.95, true, false, centerZ + 4.2);
      buildBrazier(6.2, 0, centerZ + radius - 1.8, accent, 0.95, true, false, centerZ + 5.8);
    }

    // Extra bioluminescent mushroom clusters framing Whispering Grove inner rim
    if (biome === 'grove') {
      const mCoords: [number, number][] = [
        [-17.8, centerZ - 4.5],
        [17.5, centerZ - 5.2],
        [-16.8, centerZ + 11.2],
        [17.2, centerZ + 10.6],
        [-11.2, centerZ - 16.5],
        [11.4, centerZ - 16.2],
      ];
      mCoords.forEach(([mx, mz], idx) => {
        buildMushroomCluster(
          mx,
          mz,
          idx * 13.7 + 4.1,
          idx % 2 === 0 ? 0x0d9488 : 0x6d28d9,
          idx % 2 === 0 ? 0x99f6e4 : 0xc4b5fd
        );
      });
    }

    // 4 inner tactical sculpted pillars with EXACT preserved Rapier static colliders!
    const innerPillars: [number, number, number][] = [
      [-12.5, centerZ - 8.5, 6.2],
      [12.5, centerZ - 8.5, 5.5],
      [-13.0, centerZ + 7.5, 5.0],
      [13.0, centerZ + 7.5, 6.8],
    ];
    innerPillars.forEach(([px, pz, h], idx) => {
      const topY = buildSculptedColumn(px, pz, h, 1.02, stoneMat, accent, {
        withBrazier: false,
        withRuneBand: true,
        phase: idx * 2.1,
      });
      physics.addStaticPillar(px, pz, 1.4, h + 0.5);

      if (biome === 'valdoria') {
        const bMat = track(createClothBannerMaterial(idx % 2 === 0 ? bColor1 : bColor2, bTrim, idx * 1.4));
        bannerMats.push(bMat);
        const banner = new THREE.Mesh(track(new THREE.PlaneGeometry(1.12, 2.8, 5, 10)), bMat);
        banner.position.set(px, h - 1.75, pz + (pz > centerZ ? -1.16 : 1.16));
        group.add(banner);
      } else if (biome === 'grove') {
        const sssMat = track(createSSSCrystalMaterial(0x059669, 0x99f6e4));
        sssMats.push(sssMat);
        const cry = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.86, 0)), sssMat);
        cry.scale.set(0.68, 1.75, 0.68);
        cry.position.set(px, topY + 1.05, pz);
        group.add(cry);
      } else {
        const sssMat = track(createSSSCrystalMaterial(0xb91c1c, 0xffa64d));
        sssMats.push(sssMat);
        const core = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.76, 0)), sssMat);
        core.position.set(px, topY + 0.98, pz);
        group.add(core);
      }
    });

    // Destructible wooden crates with Rapier physics (EXACT preserved positions!)
    const crateCoords: [number, number][] = [
      [-8.5, centerZ + 4.5],
      [8.5, centerZ + 4.2],
      [-7.2, centerZ - 6.5],
      [7.8, centerZ - 6.2],
    ];
    for (const [cx, cz] of crateCoords) {
      const m = new THREE.Mesh(track(new THREE.BoxGeometry(1.3, 1.3, 1.3)), crateMat);
      m.castShadow = true;
      m.receiveShadow = true;
      scene.add(m);
      physics.addDestructibleBox(m, cx, 0.72, cz, 0.65, 'crate');
    }

    // Crepuscular volumetric God Ray shafts slanting gracefully through the arena
    const rayMat = track(
      createGodRayMaterial(
        biome === 'valdoria' ? 0xffe4ad : biome === 'grove' ? 0x6ff5d2 : 0xff9466,
        biome === 'citadel' ? 0.095 : 0.13
      )
    );
    godRayMats.push(rayMat);
    for (const rx of [-7.5, 6.8]) {
      const ray = new THREE.Mesh(track(new THREE.ConeGeometry(4.8, 28, 16, 1, true)), rayMat);
      ray.position.set(rx, 11.5, centerZ - 4.5);
      ray.rotation.z = biome === 'grove' ? 0.28 : -0.32;
      group.add(ray);
    }
  };

  // ==================== BUILD ORNATE STONE BRIDGE ====================
  const buildBridgeArchway = (
    archZ: number,
    stoneMat: THREE.MeshStandardMaterial,
    accent: number,
    withLanternLights: boolean
  ) => {
    // Twin sculpted flanking piers positioned clear of walkway (x = +-5.35)
    for (const sx of [-5.35, 5.35]) {
      buildSculptedColumn(sx, archZ, 8.2, 0.96, stoneMat, accent, { withRuneBand: true });
    }

    // True curved stone voussoir arch spanning the bridge!
    const archSteps = 11;
    const archRadius = 5.35;
    const springY = 5.65;
    const voussoirGeo = track(new THREE.BoxGeometry(1.18, 1.42, 1.85));
    for (let i = 0; i < archSteps; i++) {
      const t = i / (archSteps - 1);
      const ang = THREE.MathUtils.lerp(Math.PI * 0.9, Math.PI * 0.1, t);
      const vx = Math.cos(ang) * archRadius;
      const vy = springY + Math.sin(ang) * 3.85;
      const block = new THREE.Mesh(voussoirGeo, stoneMat);
      block.position.set(vx, vy, archZ);
      block.rotation.z = ang - Math.PI * 0.5;
      block.castShadow = true;
      block.receiveShadow = true;
      group.add(block);
    }

    // Ornate carved keystone cap crowning the arch
    const keystone = new THREE.Mesh(track(new THREE.BoxGeometry(1.85, 2.35, 2.4)), stoneMat);
    keystone.position.set(0, springY + 4.12, archZ);
    keystone.castShadow = true;
    group.add(keystone);

    const keyTrim = new THREE.Mesh(track(new THREE.BoxGeometry(1.25, 1.55, 2.52)), brassMat);
    keyTrim.position.set(0, springY + 4.15, archZ);
    group.add(keyTrim);

    // Subtle crest lintel parapet tie-beam
    const crown = new THREE.Mesh(track(new THREE.BoxGeometry(4.2, 0.48, 2.55)), stoneMat);
    crown.position.set(0, springY + 5.2, archZ);
    group.add(crown);

    // Hanging glowing Fresnel rune ring framed cleanly high inside the arch crest
    const glowRune = new THREE.Mesh(
      track(new THREE.TorusGeometry(1.05, 0.12, 8, 28)),
      track(createFresnelRimMaterial(accent, 2.0, 1.2))
    );
    glowRune.position.set(0, springY + 2.15, archZ);
    group.add(glowRune);

    // Hanging warm iron lanterns on chains flanking the inner arch shoulders
    buildHangingLantern(-3.95, springY + 2.15, archZ, 1.25, accent, withLanternLights, archZ * 0.1 + 1);
    buildHangingLantern(3.95, springY + 2.15, archZ, 1.25, accent, withLanternLights, archZ * 0.1 + 2.7);
  };

  const buildBridge = (
    startZ: number,
    endZ: number,
    pomMat: THREE.ShaderMaterial,
    stoneMat: THREE.MeshStandardMaterial,
    accent: number,
    underGlow: boolean
  ) => {
    const len = Math.abs(endZ - startZ);
    const midZ = (startZ + endZ) * 0.5;
    const deck = new THREE.Mesh(track(new THREE.BoxGeometry(10.4, 1.4, len + 2)), pomMat);
    deck.position.set(0, -0.708, midZ);
    deck.receiveShadow = true;
    deck.castShadow = true;
    group.add(deck);

    // Subtle stepped stone approach thresholds at both ends (flush/low beveled so player never snags!)
    for (const tz of [startZ + 0.65, endZ - 0.65]) {
      const thresh = new THREE.Mesh(track(new THREE.BoxGeometry(10.6, 0.12, 1.2)), stoneMat);
      thresh.position.set(0, -0.02, tz);
      thresh.receiveShadow = true;
      group.add(thresh);
      const inlay = new THREE.Mesh(track(new THREE.BoxGeometry(8.8, 0.13, 0.18)), brassMat);
      inlay.position.set(0, -0.015, tz);
      group.add(inlay);
    }

    // Grounded bridge support piers plunging down into Mirror River / Boiling Lava Gorge
    for (const pz of [startZ - 7.5, midZ, endZ + 7.5]) {
      for (const sx of [-4.6, 4.6]) {
        const pier = new THREE.Mesh(track(new THREE.BoxGeometry(2.1, 4.6, 2.8)), stoneMat);
        pier.position.set(sx, -3.1, pz);
        group.add(pier);
      }
      if (underGlow) {
        const uplight = new THREE.PointLight(0xff5a1f, 22, 24, 1.3);
        uplight.position.set(0, -1.2, pz);
        group.add(uplight);
        flickerLights.push({ light: uplight, baseIntensity: 22, phase: pz * 0.25 });
      }
    }

    // Side balustrades with coping stones + tall lantern posts + subtle hanging side lanterns
    for (const sx of [-5.0, 5.0]) {
      const rail = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 1.28, len + 1.5)), stoneMat);
      rail.position.set(sx, 0.64, midZ);
      rail.castShadow = true;
      rail.receiveShadow = true;
      group.add(rail);

      const coping = new THREE.Mesh(track(new THREE.BoxGeometry(1.22, 0.22, len + 1.8)), stoneMat);
      coping.position.set(sx, 1.34, midZ);
      group.add(coping);

      for (let t = 0; t <= 3; t++) {
        const lz = THREE.MathUtils.lerp(startZ, endZ, t / 3);
        const post = new THREE.Mesh(track(new THREE.BoxGeometry(1.12, 3.3, 1.12)), stoneMat);
        post.position.set(sx, 1.65, lz);
        post.castShadow = true;
        group.add(post);

        const cap = new THREE.Mesh(track(new THREE.BoxGeometry(1.38, 0.26, 1.38)), stoneMat);
        cap.position.set(sx, 3.38, lz);
        group.add(cap);

        // Short iron bracket arm curving inward with small glowing lantern
        const arm = new THREE.Mesh(track(new THREE.BoxGeometry(0.65, 0.1, 0.1)), ironMat);
        arm.position.set(sx - Math.sign(sx) * 0.42, 3.12, lz);
        group.add(arm);

        const lantern = new THREE.Mesh(
          lanternGlobeGeo,
          track(new THREE.MeshBasicMaterial({ color: accent }))
        );
        lantern.position.set(sx, 3.82, lz);
        group.add(lantern);
      }
    }

    // Ornate stone entrance archways framing BOTH ends of the bridge!
    buildBridgeArchway(startZ - 1.2, stoneMat, accent, true);
    buildBridgeArchway(endZ + 1.2, stoneMat, accent, false);
  };

  // ==================== BUILD ALL 3 ARENAS & 2 BRIDGES ====================
  // Track animated village/shrine/fountain props
  const orbitingRunes: { mesh: THREE.Object3D; center: THREE.Vector3; radius: number; speed: number; phase: number; baseY: number }[] = [];
  const sparklingDiscs: THREE.Mesh[] = [];
  const bubblingBottles: { mesh: THREE.Object3D; baseY: number; phase: number }[] = [];

  buildArena(0, 26, pomValdoria, stoneV, 'valdoria', true, true);
  buildBridge(-25, -55, pomBridge1, stoneV, 0x6ee7f0, false);
  buildArena(-78, 24, pomGrove, stoneG, 'grove', true, true);
  buildBridge(-101, -133, pomBridge2, stoneC, 0xff8243, true);
  buildArena(-156, 24, pomCitadel, stoneC, 'citadel', true, false);

  // ==================== OAKHAVEN VILLAGE (center 0, 0, +82, radius 24m) ====================
  const oakCenterZ = 82;
  const oakRadius = 24;

  // Warm sunlit mossy meadow apron surrounding Oakhaven Village & Lantern King's Road
  const meadowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x456c3a,
      roughness: 0.96,
      metalness: 0.02,
    })
  );
  onRegisterShadowMat?.(meadowMat);
  const oakMeadow = new THREE.Mesh(track(new THREE.CylinderGeometry(58, 66, 2.2, 48)), meadowMat);
  oakMeadow.position.set(0, -1.24, oakCenterZ);
  oakMeadow.receiveShadow = true;
  group.add(oakMeadow);

  // Soft sloping meadow verge flanking Lantern King's Road
  const roadMeadow = new THREE.Mesh(track(new THREE.BoxGeometry(58, 1.8, 38)), meadowMat);
  roadMeadow.position.set(0, -1.16, 40);
  roadMeadow.receiveShadow = true;
  group.add(roadMeadow);

  // Cobblestone village square slab (top flush at y = 0.0)
  const oakSlab = new THREE.Mesh(track(new THREE.CylinderGeometry(oakRadius + 0.5, oakRadius + 2.4, 2.2, 56)), pomValdoria);
  oakSlab.position.set(0, -1.1, oakCenterZ);
  oakSlab.receiveShadow = true;
  group.add(oakSlab);

  const oakCurb = new THREE.Mesh(track(new THREE.TorusGeometry(oakRadius + 0.25, 0.3, 6, 64)), stoneV);
  oakCurb.rotation.x = Math.PI / 2;
  oakCurb.position.set(0, -0.02, oakCenterZ);
  group.add(oakCurb);

  // Delicate brass compass inlay ring framing Elder Seris's square plaza
  const oakInlayMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe6b95c,
      emissive: 0xd99b2e,
      emissiveIntensity: 0.22,
      metalness: 0.78,
      roughness: 0.28,
    })
  );
  const oakPlazaRing = new THREE.Mesh(track(new THREE.RingGeometry(5.6, 6.02, 48)), oakInlayMat);
  oakPlazaRing.rotation.x = -Math.PI / 2;
  oakPlazaRing.position.set(0, 0.028, oakCenterZ);
  group.add(oakPlazaRing);

  // Shared materials for charming timber-framed Oakhaven cottages & stalls
  const plasterMat = track(new THREE.MeshStandardMaterial({ color: 0xf1e6d2, roughness: 0.88 }));
  const timberMat = track(new THREE.MeshStandardMaterial({ color: 0x4b2e1b, roughness: 0.84 }));
  const terracottaMat = track(new THREE.MeshStandardMaterial({ color: 0xa8452e, roughness: 0.82 }));
  const slateRoofMat = track(new THREE.MeshStandardMaterial({ color: 0x3b4d63, roughness: 0.78, metalness: 0.14 }));
  const warmWinMat = track(new THREE.MeshBasicMaterial({ color: 0xffcf78 }));
  const oakWoodMat = track(new THREE.MeshStandardMaterial({ color: 0x6c4625, roughness: 0.85 }));
  const meadowLeafA = track(createLeafTranslucencyMaterial(0x2d6a38, 0xa3e635));
  const meadowLeafB = track(createLeafTranslucencyMaterial(0x3a7c3a, 0xd9f99d));
  leafMats.push(meadowLeafA, meadowLeafB);
  onRegisterShadowMat?.(plasterMat);
  onRegisterShadowMat?.(timberMat);
  onRegisterShadowMat?.(terracottaMat);
  onRegisterShadowMat?.(slateRoofMat);

  // Low mossy stone village perimeter curb + timber fence posts (leaving North Gate open!)
  const oakSegs = 12;
  for (let i = 0; i < oakSegs; i++) {
    const a = (i / oakSegs) * Math.PI * 2;
    const x = Math.cos(a) * oakRadius;
    const z = oakCenterZ + Math.sin(a) * oakRadius;
    if (Math.abs(x) < 6.5 && z < oakCenterZ - oakRadius * 0.5) continue;

    const nextA = ((i + 1) / oakSegs) * Math.PI * 2;
    const nx = Math.cos(nextA) * oakRadius;
    const nz = oakCenterZ + Math.sin(nextA) * oakRadius;
    if (Math.abs(nx) < 6.5 && nz < oakCenterZ - oakRadius * 0.5) continue;

    const wallGroup = new THREE.Group();
    wallGroup.position.set((x + nx) * 0.5, 0, (z + nz) * 0.5);
    wallGroup.lookAt(0, 0, oakCenterZ);
    const len = Math.hypot(nx - x, nz - z) * 0.94;
    const lowWall = new THREE.Mesh(track(new THREE.BoxGeometry(len, 1.05, 0.9)), stoneV);
    lowWall.position.y = 0.525;
    lowWall.castShadow = true;
    lowWall.receiveShadow = true;
    wallGroup.add(lowWall);
    const coping = new THREE.Mesh(track(new THREE.BoxGeometry(len + 0.14, 0.2, 1.15)), stoneV);
    coping.position.y = 1.12;
    wallGroup.add(coping);
    group.add(wallGroup);

    // Timber fence post with warm small cap lantern at every alternating vertex
    if (i % 2 === 0) {
      const post = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 2.35, 0.42)), timberMat);
      post.position.set(x, 1.17, z);
      post.castShadow = true;
      group.add(post);
      const bulb = new THREE.Mesh(lanternGlobeGeo, track(new THREE.MeshBasicMaterial({ color: 0xffd07a })));
      bulb.scale.setScalar(0.85);
      bulb.position.set(x, 2.52, z);
      group.add(bulb);
    }
  }

  // Sculpted timber-framed fantasy cottage helper (plaster, dark oak beams, pitched roof, glowing lattice windows, chimney smoke!)
  const buildCottage = (
    cx: number,
    cz: number,
    rotY: number,
    w: number,
    h: number,
    d: number,
    useTerracotta: boolean,
    phase: number
  ) => {
    const cg = new THREE.Group();
    cg.position.set(cx, 0, cz);
    cg.rotation.y = rotY;

    // Stone foundation plinth
    const found = new THREE.Mesh(track(new THREE.BoxGeometry(w + 0.35, 0.8, d + 0.35)), stoneV);
    found.position.y = 0.4;
    found.castShadow = true;
    found.receiveShadow = true;
    cg.add(found);

    // Warm cream plaster body
    const walls = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, d)), plasterMat);
    walls.position.y = 0.8 + h * 0.5;
    walls.castShadow = true;
    walls.receiveShadow = true;
    cg.add(walls);

    // Dark oak corner posts & horizontal timber belt beams
    const postGeo = track(new THREE.BoxGeometry(0.32, h + 0.16, 0.32));
    for (const sx of [-w * 0.5, w * 0.5]) {
      for (const sz of [-d * 0.5, d * 0.5]) {
        const post = new THREE.Mesh(postGeo, timberMat);
        post.position.set(sx, 0.8 + h * 0.5, sz);
        cg.add(post);
      }
    }
    const beltBeam = new THREE.Mesh(track(new THREE.BoxGeometry(w + 0.24, 0.24, d + 0.24)), timberMat);
    beltBeam.position.y = 0.8 + h * 0.48;
    cg.add(beltBeam);
    const eaveBeam = new THREE.Mesh(track(new THREE.BoxGeometry(w + 0.28, 0.28, d + 0.28)), timberMat);
    eaveBeam.position.y = 0.8 + h;
    cg.add(eaveBeam);

    // Pitched roof (2 angled slabs + gable triangles)
    const rMat = useTerracotta ? terracottaMat : slateRoofMat;
    const roofH = 2.65;
    const slopeLen = Math.hypot(d * 0.58, roofH);
    const slopeAngle = Math.atan2(roofH, d * 0.58);
    for (const side of [-1, 1]) {
      const plane = new THREE.Mesh(track(new THREE.BoxGeometry(w + 1.1, 0.26, slopeLen + 0.4)), rMat);
      plane.position.set(0, 0.8 + h + roofH * 0.48, side * d * 0.29);
      plane.rotation.x = side * slopeAngle;
      plane.castShadow = true;
      plane.receiveShadow = true;
      cg.add(plane);
    }
    const ridge = new THREE.Mesh(track(new THREE.BoxGeometry(w + 1.25, 0.32, 0.38)), timberMat);
    ridge.position.y = 0.8 + h + roofH - 0.08;
    cg.add(ridge);

    // Plaster gable end caps filling under the pitched roof
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-d * 0.5, 0);
    gableShape.lineTo(d * 0.5, 0);
    gableShape.lineTo(0, roofH);
    gableShape.closePath();
    const gableGeo = track(new THREE.ShapeGeometry(gableShape));
    for (const sx of [-w * 0.5 - 0.01, w * 0.5 + 0.01]) {
      const gMesh = new THREE.Mesh(gableGeo, plasterMat);
      gMesh.position.set(sx, 0.8 + h, 0);
      gMesh.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
      cg.add(gMesh);
    }

    // Arched oak front door + stone doorstep + glowing porch lantern
    const door = new THREE.Mesh(track(new THREE.BoxGeometry(1.32, 2.25, 0.2)), oakWoodMat);
    door.position.set(0, 1.92, d * 0.5 + 0.04);
    cg.add(door);
    const doorFrame = new THREE.Mesh(track(new THREE.BoxGeometry(1.56, 2.48, 0.14)), timberMat);
    doorFrame.position.set(0, 1.96, d * 0.5);
    cg.add(doorFrame);
    const step = new THREE.Mesh(track(new THREE.BoxGeometry(2.1, 0.26, 0.95)), stoneV);
    step.position.set(0, 0.13, d * 0.5 + 0.45);
    cg.add(step);
    const porchBulb = new THREE.Mesh(lanternGlobeGeo, warmWinMat);
    porchBulb.scale.setScalar(0.75);
    porchBulb.position.set(1.05, 2.65, d * 0.5 + 0.38);
    cg.add(porchBulb);

    // Glowing warm amber lattice windows (front & sides)
    const addLatticeWindow = (wx: number, wy: number, wz: number, wyRot: number) => {
      const wg = new THREE.Group();
      wg.position.set(wx, wy, wz);
      wg.rotation.y = wyRot;
      const pane = new THREE.Mesh(track(new THREE.PlaneGeometry(1.08, 1.18)), warmWinMat);
      wg.add(pane);
      const frame = new THREE.Mesh(track(new THREE.BoxGeometry(1.24, 1.34, 0.12)), timberMat);
      frame.position.z = -0.05;
      wg.add(frame);
      const mV = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 1.18, 0.08)), timberMat);
      mV.position.z = 0.02;
      wg.add(mV);
      const mH = new THREE.Mesh(track(new THREE.BoxGeometry(1.08, 0.08, 0.08)), timberMat);
      mH.position.z = 0.02;
      wg.add(mH);
      cg.add(wg);
    };
    addLatticeWindow(-w * 0.29, 2.35, d * 0.5 + 0.05, 0);
    addLatticeWindow(w * 0.29, 2.35, d * 0.5 + 0.05, 0);
    addLatticeWindow(w * 0.5 + 0.05, 2.55, 0, Math.PI / 2);
    addLatticeWindow(-w * 0.5 - 0.05, 2.55, 0, -Math.PI / 2);

    // Stone chimney + rising volumetric smoke plume!
    const chimLocal = new THREE.Vector3(w * 0.28, 0.8 + h + roofH * 0.86, -d * 0.22);
    const chim = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 2.4, 0.95)), stoneV);
    chim.position.copy(chimLocal);
    chim.castShadow = true;
    cg.add(chim);
    const chimCap = new THREE.Mesh(track(new THREE.BoxGeometry(1.2, 0.26, 1.2)), stoneV);
    chimCap.position.set(chimLocal.x, chimLocal.y + 1.28, chimLocal.z);
    cg.add(chimCap);

    // Compute world position for chimney smoke
    const smokeWorld = new THREE.Vector3(chimLocal.x, chimLocal.y + 1.55, chimLocal.z)
      .applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY)
      .add(new THREE.Vector3(cx, 0, cz));
    addSmokeStack(smokeWorld.x, smokeWorld.y, smokeWorld.z, 0xd8d3cc, highQuality ? 3 : 2, 6.5);

    if (phase === 0) {
      const porchLight = new THREE.PointLight(0xffb85e, 14, 18, 1.5);
      porchLight.position.set(smokeWorld.x * 0.85, 3.2, cz);
      group.add(porchLight);
      flickerLights.push({ light: porchLight, baseIntensity: 14, phase: phase + 1.2 });
    }

    group.add(cg);
  };

  // 5 cozy sculpted cottages placed around Oakhaven's rim facing inward toward the village square
  const cottages: [number, number, number, number, number, boolean][] = [
    [-16.2, 92.2, 6.6, 3.9, 5.2, true],
    [0.0, 100.8, 7.6, 4.3, 5.6, false],
    [16.2, 92.2, 6.6, 3.9, 5.2, true],
    [-15.8, 69.2, 6.4, 3.8, 5.0, false],
    [15.8, 69.2, 6.4, 3.8, 5.0, true],
  ];
  cottages.forEach(([cx, cz, w, h, d, isTerra], idx) => {
    const faceAngle = Math.atan2(-cx, oakCenterZ - cz);
    buildCottage(cx, cz, faceAngle, w, h, d, isTerra, idx * 1.9);
    // Solid Rapier & kinematic box collider matching cottage footprint
    physics.addStaticBox(cx, cz, (w + 0.3) * 0.5, (d + 0.3) * 0.5, h + 1.2, faceAngle);
  });

  // ── Blacksmith Forge (x: -10, z: +78) — right behind Torin (-8, 78) ──
  const forgeGroup = new THREE.Group();
  forgeGroup.position.set(-10.8, 0, 78);
  forgeGroup.rotation.y = Math.PI * 0.5;
  // Stone base floor pad
  const forgePad = new THREE.Mesh(track(new THREE.BoxGeometry(6.4, 0.24, 5.2)), stoneV);
  forgePad.position.y = 0.12;
  forgePad.receiveShadow = true;
  forgeGroup.add(forgePad);
  // 4 stout oak awning posts + pitched slate awning roof
  for (const sx of [-2.8, 2.8]) {
    for (const sz of [-2.2, 2.2]) {
      const fPost = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 3.6, 0.32)), timberMat);
      fPost.position.set(sx, 1.9, sz);
      fPost.castShadow = true;
      forgeGroup.add(fPost);
    }
  }
  const fRoof = new THREE.Mesh(track(new THREE.BoxGeometry(6.8, 0.32, 5.8)), slateRoofMat);
  fRoof.position.set(0, 3.78, 0);
  fRoof.rotation.x = 0.16;
  fRoof.castShadow = true;
  forgeGroup.add(fRoof);
  // Glowing red-orange stone hearth furnace + shader flame + chimney
  const hearth = new THREE.Mesh(track(new THREE.BoxGeometry(2.6, 2.1, 1.8)), stoneV);
  hearth.position.set(-1.3, 1.18, -1.2);
  hearth.castShadow = true;
  forgeGroup.add(hearth);
  const hearthChim = new THREE.Mesh(track(new THREE.BoxGeometry(1.3, 3.6, 1.2)), stoneV);
  hearthChim.position.set(-1.3, 3.8, -1.2);
  forgeGroup.add(hearthChim);
  const coalBed = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.65, 0.45, 0.9)),
    track(new THREE.MeshBasicMaterial({ color: 0xff5a1f }))
  );
  coalBed.position.set(-1.3, 1.15, -0.3);
  forgeGroup.add(coalBed);
  const fFlameMat = track(createFlameShaderMaterial(0xffe596, 0xff5518, 0.8));
  flameMats.push(fFlameMat);
  const fFlame = new THREE.Mesh(flameConeGeo, fFlameMat);
  fFlame.scale.set(1.15, 0.92, 1.15);
  fFlame.position.set(-1.3, 1.72, -0.25);
  forgeGroup.add(fFlame);
  const forgeLight = new THREE.PointLight(0xff6b24, 24, 22, 1.35);
  forgeLight.position.set(-10.5, 2.2, 79.3);
  group.add(forgeLight);
  flickerLights.push({ light: forgeLight, baseIntensity: 24, phase: 2.1, flame: fFlame });
  addSmokeStack(-11.8, 5.8, 79.3, 0x453937, 3, 7.5);
  // Iron anvil on stout oak stump
  const stump = new THREE.Mesh(track(new THREE.CylinderGeometry(0.45, 0.52, 0.72, 8)), oakWoodMat);
  stump.position.set(1.45, 0.48, 0.95);
  forgeGroup.add(stump);
  const anvilBase = new THREE.Mesh(track(new THREE.BoxGeometry(0.65, 0.25, 0.36)), ironMat);
  anvilBase.position.set(1.45, 0.94, 0.95);
  forgeGroup.add(anvilBase);
  const anvilTop = new THREE.Mesh(track(new THREE.BoxGeometry(1.12, 0.26, 0.42)), ironMat);
  anvilTop.position.set(1.45, 1.18, 0.95);
  forgeGroup.add(anvilTop);
  // Weapon rack displaying forged blades
  const rackFrame = new THREE.Mesh(track(new THREE.BoxGeometry(1.8, 1.9, 0.16)), timberMat);
  rackFrame.position.set(1.6, 1.1, -1.65);
  forgeGroup.add(rackFrame);
  for (let w = 0; w < 3; w++) {
    const blade = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 1.45, 0.05)), ironMat);
    blade.position.set(1.05 + w * 0.55, 1.25, -1.52);
    forgeGroup.add(blade);
    const guard = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.07, 0.08)), brassMat);
    guard.position.set(1.05 + w * 0.55, 0.85, -1.5);
    forgeGroup.add(guard);
  }
  group.add(forgeGroup);
  // Solid collider for Blacksmith Forge interior (kept clear of Torin at x=-8, z=78!)
  physics.addStaticBox(-11.4, 78, 2.0, 2.9, 3.8, 0);

  // ── Apothecary Market Cart (x: +10, z: +78) — right behind Mira (+8, 78) ──
  const cartGroup = new THREE.Group();
  cartGroup.position.set(10.8, 0, 78);
  cartGroup.rotation.y = -Math.PI * 0.5;
  const apothTealMat = track(new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.78 }));
  const apothGoldMat = track(new THREE.MeshStandardMaterial({ color: 0xe6b44c, roughness: 0.65 }));
  // Cart body & spoked wheels
  const cartBody = new THREE.Mesh(track(new THREE.BoxGeometry(4.6, 1.15, 2.2)), oakWoodMat);
  cartBody.position.set(0, 0.95, 0);
  cartBody.castShadow = true;
  cartGroup.add(cartBody);
  for (const wx of [-1.75, 1.75]) {
    const wheel = new THREE.Mesh(track(new THREE.TorusGeometry(0.62, 0.09, 6, 14)), timberMat);
    wheel.position.set(wx, 0.62, 1.18);
    cartGroup.add(wheel);
  }
  // Striped teal & gold canopy awning
  for (const px of [-2.15, 2.15]) {
    for (const pz of [-0.95, 0.95]) {
      const cp = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 2.4, 0.18)), timberMat);
      cp.position.set(px, 2.45, pz);
      cartGroup.add(cp);
    }
  }
  for (let s = 0; s < 5; s++) {
    const stripe = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.98, 0.16, 2.9)),
      s % 2 === 0 ? apothTealMat : apothGoldMat
    );
    stripe.position.set(-1.96 + s * 0.98, 3.68, 0.1);
    stripe.rotation.x = 0.2;
    stripe.castShadow = true;
    cartGroup.add(stripe);
  }
  // Glowing potion bottles (emerald, magenta, amber) lined along counter
  const potionColors = [0x34d399, 0xf472b6, 0xfbbf24, 0x2dd4bf, 0xe879f9, 0xf59e0b];
  potionColors.forEach((pc, idx) => {
    const bottle = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.16, 8, 8)),
      track(new THREE.MeshBasicMaterial({ color: pc }))
    );
    bottle.position.set(-1.55 + idx * 0.62, 1.72, 0.72);
    cartGroup.add(bottle);
    bubblingBottles.push({ mesh: bottle, baseY: 1.72, phase: idx * 1.1 });
  });
  // Stacked crates & coopered barrels beside Mira's stall
  const bCrate = new THREE.Mesh(track(new THREE.BoxGeometry(1.05, 1.05, 1.05)), crateMat);
  bCrate.position.set(3.0, 0.52, -0.3);
  bCrate.castShadow = true;
  cartGroup.add(bCrate);
  const bBarrel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.46, 0.42, 1.18, 10)), oakWoodMat);
  bBarrel.position.set(-2.95, 0.59, 0.1);
  bBarrel.castShadow = true;
  cartGroup.add(bBarrel);
  const cartLight = new THREE.PointLight(0x5eead4, 14, 16, 1.5);
  cartLight.position.set(9.6, 2.5, 78);
  group.add(cartLight);
  flickerLights.push({ light: cartLight, baseIntensity: 14, phase: 4.3 });
  group.add(cartGroup);
  // Solid collider for Apothecary Cart (kept clear of Mira at x=+8, z=78!)
  physics.addStaticBox(10.8, 78, 1.15, 2.35, 2.8, 0);

  // ── Notice / Quest Board (x: -4, z: +66) ──
  const boardGroup = new THREE.Group();
  boardGroup.position.set(-4.0, 0, 66.0);
  boardGroup.rotation.y = 0.25;
  for (const bx of [-1.25, 1.25]) {
    const post = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 3.0, 0.24)), timberMat);
    post.position.set(bx, 1.5, 0);
    post.castShadow = true;
    boardGroup.add(post);
  }
  const plank = new THREE.Mesh(track(new THREE.BoxGeometry(2.7, 1.6, 0.16)), oakWoodMat);
  plank.position.set(0, 2.05, 0);
  plank.castShadow = true;
  boardGroup.add(plank);
  const bRoof = new THREE.Mesh(track(new THREE.BoxGeometry(3.2, 0.22, 0.9)), terracottaMat);
  bRoof.position.set(0, 3.02, 0);
  bRoof.rotation.x = 0.18;
  boardGroup.add(bRoof);
  // Crisp parchment flyers pinned with golden wax seals
  const flyerMat = track(new THREE.MeshStandardMaterial({ color: 0xf6e8c8, roughness: 0.9 }));
  const flyerCoords: [number, number, number][] = [
    [-0.78, 2.24, -0.06],
    [0.05, 2.18, 0.08],
    [0.82, 2.3, -0.04],
    [-0.36, 1.62, 0.05],
    [0.52, 1.6, -0.09],
  ];
  for (const [fx, fy, frot] of flyerCoords) {
    const flyer = new THREE.Mesh(track(new THREE.PlaneGeometry(0.55, 0.62)), flyerMat);
    flyer.position.set(fx, fy, 0.095);
    flyer.rotation.z = frot;
    boardGroup.add(flyer);
    const pin = new THREE.Mesh(track(new THREE.SphereGeometry(0.05, 6, 6)), brassMat);
    pin.position.set(fx, fy + 0.24, 0.11);
    boardGroup.add(pin);
  }
  const bLantern = new THREE.Mesh(lanternGlobeGeo, warmWinMat);
  bLantern.scale.setScalar(0.75);
  bLantern.position.set(1.55, 2.55, 0.28);
  boardGroup.add(bLantern);
  group.add(boardGroup);
  physics.addStaticBox(-4.0, 66.0, 1.45, 0.55, 3.0, 0.25);

  // ── Warm Hanging String Lantern Garlands across Oakhaven Village Square ──
  const buildStringLanterns = (p1: THREE.Vector3, p2: THREE.Vector3, sag: number, count: number) => {
    const ropePts: THREE.Vector3[] = [];
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const pt = new THREE.Vector3().lerpVectors(p1, p2, t);
      pt.y -= Math.sin(t * Math.PI) * sag;
      ropePts.push(pt);
      if (i > 0 && i < count) {
        const bulb = new THREE.Mesh(
          track(new THREE.SphereGeometry(0.18, 7, 7)),
          warmWinMat
        );
        bulb.position.copy(pt).add(new THREE.Vector3(0, -0.22, 0));
        group.add(bulb);
      }
    }
    const curve = new THREE.CatmullRomCurve3(ropePts);
    const cord = new THREE.Mesh(track(new THREE.TubeGeometry(curve, 16, 0.032, 5, false)), ironMat);
    group.add(cord);
  };
  const lanternPoles: [number, number][] = [
    [-8.8, 73.5],
    [8.8, 73.5],
    [-9.2, 87.5],
    [9.2, 87.5],
  ];
  for (const [lx, lz] of lanternPoles) {
    const lp = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.15, 6.2, 7)), timberMat);
    lp.position.set(lx, 3.1, lz);
    lp.castShadow = true;
    group.add(lp);
  }
  buildStringLanterns(new THREE.Vector3(-8.8, 6.1, 73.5), new THREE.Vector3(8.8, 6.1, 73.5), 1.05, 8);
  buildStringLanterns(new THREE.Vector3(-9.2, 6.1, 87.5), new THREE.Vector3(9.2, 6.1, 87.5), 1.05, 8);
  buildStringLanterns(new THREE.Vector3(-8.8, 6.1, 73.5), new THREE.Vector3(-9.2, 6.1, 87.5), 0.9, 6);
  buildStringLanterns(new THREE.Vector3(8.8, 6.1, 73.5), new THREE.Vector3(9.2, 6.1, 87.5), 0.9, 6);

  // Soft sunlit meadow trees ringing outside Oakhaven Village
  const buildMeadowTree = (tx: number, tz: number, seed: number) => {
    const tg = new THREE.Group();
    tg.position.set(tx, -0.2, tz);
    const s = 0.8 + seeded(seed) * 0.55;
    const trunk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32 * s, 0.58 * s, 4.4 * s, 7)), oakWoodMat);
    trunk.position.y = 2.2 * s;
    trunk.castShadow = true;
    tg.add(trunk);
    const lMat = seeded(seed + 4) > 0.45 ? meadowLeafA : meadowLeafB;
    for (let c = 0; c < 3; c++) {
      const ca = (c / 3) * Math.PI * 2 + seeded(seed + c);
      const lobe = new THREE.Mesh(track(new THREE.DodecahedronGeometry(1.0, 1)), lMat);
      const rs = (2.1 + seeded(seed + c * 5) * 0.85) * s;
      lobe.scale.set(rs * 1.15, rs * 0.82, rs);
      lobe.position.set(Math.cos(ca) * 1.25 * s, (4.3 + c * 0.55) * s, Math.sin(ca) * 1.15 * s);
      lobe.castShadow = true;
      tg.add(lobe);
    }
    group.add(tg);
  };
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const rad = 31 + (i % 3) * 5.2;
    const tx = Math.cos(a) * rad;
    const tz = oakCenterZ + Math.sin(a) * rad;
    if (Math.abs(tx) < 11 && tz < oakCenterZ - 18) continue;
    buildMeadowTree(tx, tz, i * 17.7 + 3.2);
  }

  // ==================== LANTERN KING'S ROAD (road1: z=+58..+22, width 10.4m) ====================
  const roadLen = 36;
  const roadMidZ = 40;
  const roadDeck = new THREE.Mesh(track(new THREE.BoxGeometry(10.4, 1.4, roadLen + 4)), pomBridge1);
  roadDeck.position.set(0, -0.708, roadMidZ);
  roadDeck.receiveShadow = true;
  group.add(roadDeck);

  // Subtle curved mossy border curbs, warm iron lantern posts, heraldic banners & roadside trees
  for (const sx of [-5.1, 5.1]) {
    const wall = new THREE.Mesh(track(new THREE.BoxGeometry(0.9, 1.15, roadLen - 3)), stoneV);
    wall.position.set(sx, 0.575, roadMidZ);
    wall.castShadow = true;
    wall.receiveShadow = true;
    group.add(wall);
    const coping = new THREE.Mesh(track(new THREE.BoxGeometry(1.18, 0.22, roadLen - 2.6)), stoneV);
    coping.position.set(sx, 1.24, roadMidZ);
    group.add(coping);

    for (let k = 0; k < 4; k++) {
      const lz = 54 - k * 9;
      // Arched iron lantern post
      const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.16, 4.4, 7)), ironMat);
      post.position.set(sx, 2.2, lz);
      post.castShadow = true;
      group.add(post);
      const arm = new THREE.Mesh(track(new THREE.BoxGeometry(1.05, 0.11, 0.11)), ironMat);
      arm.position.set(sx - Math.sign(sx) * 0.45, 4.18, lz);
      group.add(arm);
      const lantern = new THREE.Mesh(lanternGlobeGeo, warmWinMat);
      lantern.position.set(sx - Math.sign(sx) * 0.9, 3.82, lz);
      group.add(lantern);

      if (k % 2 === 0 && sx < 0) {
        const pl = new THREE.PointLight(0xffcb74, 14, 18, 1.5);
        pl.position.set(0, 3.6, lz);
        group.add(pl);
        flickerLights.push({ light: pl, baseIntensity: 14, phase: lz * 0.18 });
      }
      if (k === 1 || k === 3) {
        buildWarBanner(sx + Math.sign(sx) * 1.4, 0, lz - 3.2, Math.sign(sx) < 0 ? Math.PI * 0.5 : -Math.PI * 0.5, k === 1 ? 0x9b2226 : 0x1e4070, 0xf3c86b, lz * 0.08, 0.94);
      }
    }
  }
  // Roadside lush trees & boulders flanking King's Road
  for (let i = 0; i < 6; i++) {
    const rz = 54 - i * 5.8;
    buildMeadowTree(-11.5 - (i % 2) * 4.5, rz, i * 11.3 + 8.4);
    buildMeadowTree(11.5 + ((i + 1) % 2) * 4.5, rz, i * 14.1 + 5.7);
  }
  // Ornate archways framing both ends of Lantern King's Road (leaving Oakhaven & Valdoria gates stately!)
  buildBridgeArchway(57.2, stoneV, 0xf5c76b, true);
  buildBridgeArchway(25.2, stoneV, 0xf5c76b, true);

  // ==================== VALDORIA CITY PROPS (Market Awnings + Sculpted Fountain!) ====================
  const buildMarketStall = (sx: number, sz: number, rotY: number, colorA: number, colorB: number) => {
    const mg = new THREE.Group();
    mg.position.set(sx, 0, sz);
    mg.rotation.y = rotY;
    const matA = track(new THREE.MeshStandardMaterial({ color: colorA, roughness: 0.78 }));
    const matB = track(new THREE.MeshStandardMaterial({ color: colorB, roughness: 0.78 }));
    const counter = new THREE.Mesh(track(new THREE.BoxGeometry(4.2, 1.05, 1.5)), oakWoodMat);
    counter.position.y = 0.525;
    counter.castShadow = true;
    mg.add(counter);
    for (const px of [-1.95, 1.95]) {
      const post = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 2.9, 0.18)), timberMat);
      post.position.set(px, 1.45, -0.55);
      mg.add(post);
      const frontP = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 2.45, 0.16)), timberMat);
      frontP.position.set(px, 1.22, 0.55);
      mg.add(frontP);
    }
    for (let s = 0; s < 5; s++) {
      const st = new THREE.Mesh(track(new THREE.BoxGeometry(0.92, 0.14, 2.45)), s % 2 === 0 ? matA : matB);
      st.position.set(-1.84 + s * 0.92, 2.75, 0.08);
      st.rotation.x = 0.22;
      st.castShadow = true;
      mg.add(st);
    }
    const crate = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 0.95, 0.95)), crateMat);
    crate.position.set(1.4, 0.48, 1.35);
    mg.add(crate);
    const barrel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.42, 0.38, 1.05, 9)), oakWoodMat);
    barrel.position.set(-1.55, 0.52, 1.25);
    mg.add(barrel);
    group.add(mg);
  };
  // Tucked cleanly at courtyard flanks (x: +-17.8, z: +10..+16) keeping center flat & wide open!
  buildMarketStall(-17.8, 13.0, Math.PI * 0.42, 0x9b2226, 0xf3d68b);
  physics.addStaticBox(-17.8, 13.0, 2.15, 0.9, 2.8, Math.PI * 0.42);
  buildMarketStall(17.8, 13.0, -Math.PI * 0.42, 0x1e4070, 0xf5e8cf);
  physics.addStaticBox(17.8, 13.0, 2.15, 0.9, 2.8, -Math.PI * 0.42);

  // Sculpted multi-tier stone city fountain near the south gate (x: +11, z: +14)
  const fountainG = new THREE.Group();
  fountainG.position.set(11.0, 0, 14.0);
  const fRim = new THREE.Mesh(track(new THREE.CylinderGeometry(2.65, 2.85, 0.72, 20)), stoneV);
  fRim.position.y = 0.36;
  fRim.castShadow = true;
  fRim.receiveShadow = true;
  fountainG.add(fRim);
  const fWaterMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.82,
    })
  );
  const fPool = new THREE.Mesh(track(new THREE.CircleGeometry(2.3, 24)), fWaterMat);
  fPool.rotation.x = -Math.PI / 2;
  fPool.position.y = 0.74;
  fountainG.add(fPool);
  sparklingDiscs.push(fPool);
  const fStem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.36, 0.55, 2.35, 10)), stoneV);
  fStem.position.y = 1.45;
  fountainG.add(fStem);
  const fBasin2 = new THREE.Mesh(track(new THREE.CylinderGeometry(1.15, 0.55, 0.42, 16)), stoneV);
  fBasin2.position.y = 2.15;
  fountainG.add(fBasin2);
  const fWater2 = new THREE.Mesh(track(new THREE.CircleGeometry(0.95, 18)), fWaterMat);
  fWater2.rotation.x = -Math.PI / 2;
  fWater2.position.y = 2.38;
  fountainG.add(fWater2);
  const fSpire = new THREE.Mesh(track(new THREE.ConeGeometry(0.24, 0.9, 8)), brassMat);
  fSpire.position.y = 2.82;
  fountainG.add(fSpire);
  const fSpray = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.22, 10, 10)),
    track(new THREE.MeshBasicMaterial({ color: 0xe0f2fe }))
  );
  fSpray.position.y = 3.35;
  fountainG.add(fSpray);
  sparklingDiscs.push(fSpray);
  const fLight = new THREE.PointLight(0x60d5ff, 12, 14, 1.5);
  fLight.position.set(11.0, 2.2, 14.0);
  group.add(fLight);
  flickerLights.push({ light: fLight, baseIntensity: 12, phase: 3.1 });
  physics.addStaticPillar(11.0, 14.0, 2.65, 2.6);
  group.add(fountainG);

  // ==================== ANCIENT FOREST HEALING SHRINE / WAYSTONE (x: -12, z: -78) ====================
  const shrineG = new THREE.Group();
  shrineG.position.set(-12.0, 0, -78.0);
  const sBase1 = new THREE.Mesh(track(new THREE.CylinderGeometry(2.5, 2.8, 0.36, 8)), stoneG);
  sBase1.position.y = 0.18;
  sBase1.receiveShadow = true;
  shrineG.add(sBase1);
  const sBase2 = new THREE.Mesh(track(new THREE.CylinderGeometry(1.75, 2.05, 0.34, 8)), stoneG);
  sBase2.position.y = 0.52;
  shrineG.add(sBase2);
  const sGlowRing = new THREE.Mesh(
    track(new THREE.RingGeometry(2.1, 2.38, 32)),
    track(new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.65, side: THREE.DoubleSide }))
  );
  sGlowRing.rotation.x = -Math.PI / 2;
  sGlowRing.position.y = 0.38;
  shrineG.add(sGlowRing);
  const sMonoMat = track(createSSSCrystalMaterial(0x059669, 0x86efac));
  sssMats.push(sMonoMat);
  const sMonolith = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.95, 0)), sMonoMat);
  sMonolith.scale.set(0.75, 2.65, 0.55);
  sMonolith.position.y = 3.05;
  shrineG.add(sMonolith);
  // 3 floating orbiting glowing runes around the Healing Waystone!
  for (let r = 0; r < 3; r++) {
    const runeShard = new THREE.Mesh(
      track(new THREE.OctahedronGeometry(0.24, 0)),
      track(new THREE.MeshBasicMaterial({ color: r % 2 === 0 ? 0x6ee7b7 : 0x67e8f9 }))
    );
    runeShard.scale.set(0.65, 1.4, 0.35);
    group.add(runeShard);
    orbitingRunes.push({
      mesh: runeShard,
      center: new THREE.Vector3(-12.0, 0, -78.0),
      radius: 2.05,
      speed: 1.15,
      phase: (r / 3) * Math.PI * 2,
      baseY: 2.65 + r * 0.48,
    });
  }
  const sLight = new THREE.PointLight(0x4ade80, 20, 18, 1.4);
  sLight.position.set(-12.0, 3.2, -78.0);
  group.add(sLight);
  flickerLights.push({ light: sLight, baseIntensity: 20, phase: 5.2 });
  physics.addStaticPillar(-12.0, -78.0, 1.4, 4.2);
  group.add(shrineG);

  // ==================== 6 LIVING 3D NPCs (EXACT SHARED COORDINATES!) ====================
  const npcDefs: { id: NPCId; name: string; x: number; z: number; yaw: number; accentHex: number }[] = [
    { id: 'seris', name: 'Elder Seris', x: 0, z: 68, yaw: 0, accentHex: 0xf5c76b },
    { id: 'torin', name: 'Blacksmith Torin', x: -8, z: 78, yaw: Math.PI * 0.5, accentHex: 0xff7a33 },
    { id: 'mira', name: 'Apothecary Mira', x: 8, z: 78, yaw: -Math.PI * 0.5, accentHex: 0x2dd4bf },
    { id: 'garret', name: 'Captain Garret', x: -10, z: 14, yaw: Math.PI * 0.25, accentHex: 0x60a5fa },
    { id: 'elowen', name: 'Druid Elowen', x: 11, z: -72, yaw: -Math.PI * 0.72, accentHex: 0x4ade80 },
    { id: 'vance', name: 'Shadow-Seeker Vance', x: -9, z: -142, yaw: Math.PI * 0.22, accentHex: 0xf97316 },
  ];
  const npcs: BuiltOpenWorld['npcs'] = npcDefs.map((def) => {
    const visual = createNPCVisual(def.id, def.name, def.accentHex);
    visual.group.position.set(def.x, 0, def.z);
    visual.group.rotation.y = def.yaw;
    group.add(visual.group);
    // Solid Rapier & enemy-avoidance collider so player and enemies can NEVER clip through NPCs!
    physics.addStaticPillar(def.x, def.z, 0.72, 2.4);
    return {
      id: def.id,
      visual,
      pos: new THREE.Vector3(def.x, 0, def.z),
      accentHex: def.accentHex,
    };
  });

  // ==================== MIRROR RIVER (Planar Reflection + Voronoi Caustics + Shore Foam!) ====================
  let reflector: Reflector | null = null;
  const riverGeo = track(new THREE.PlaneGeometry(144, 36));
  if (highQuality) {
    reflector = new Reflector(riverGeo, {
      clipBias: 0.003,
      textureWidth: 512,
      textureHeight: 512,
      color: 0x3b6e80,
    });
    reflector.rotation.x = -Math.PI / 2;
    reflector.position.set(0, -1.65, -39);
    group.add(reflector);
  }
  const { material: causticMat, uniforms: waterUniforms } = createCausticWaterMaterial(0x3cead8, 0x0b3450);
  track(causticMat);
  const causticOverlay = new THREE.Mesh(track(new THREE.PlaneGeometry(144, 36, 48, 16)), causticMat);
  causticOverlay.rotation.x = -Math.PI / 2;
  causticOverlay.position.set(0, -1.52, -39);
  group.add(causticOverlay);

  // Grounded rocky canyon banks flanking Mirror River outside arenas
  for (const bx of [-28, -42, -56, 28, 42, 56]) {
    buildBoulderCluster(bx, -20.5, 2.8, mossyRockMat, bx * 1.7 + 12);
    buildBoulderCluster(bx, -57.5, 3.0, mossyRockMat, bx * 2.3 + 44);
  }

  // Drifting volumetric fog ribbons over the river
  for (let i = 0; i < 6; i++) {
    const f = new THREE.Mesh(
      track(new THREE.PlaneGeometry(24, 9)),
      track(
        new THREE.MeshBasicMaterial({
          map: smokeTex,
          color: 0x99f6e4,
          transparent: true,
          opacity: 0.13,
          depthWrite: false,
        })
      )
    );
    f.rotation.x = -Math.PI / 2;
    const bx = (i - 2.5) * 14;
    f.position.set(bx, -0.25 + (i % 2) * 0.35, -39 + ((i % 3) - 1) * 8);
    group.add(f);
    fogSheets.push({ mesh: f, speed: 1.05 + (i % 3) * 0.4, baseX: bx });
  }

  // ==================== ANIMATED BOILING LAVA GORGE (under Ashen Causeway!) ====================
  const lavaMat = track(createBoilingLavaMaterial());
  const magmaPlane = new THREE.Mesh(track(new THREE.PlaneGeometry(156, 62, 48, 24)), lavaMat);
  magmaPlane.rotation.x = -Math.PI / 2;
  magmaPlane.position.set(0, -2.15, -124);
  group.add(magmaPlane);

  // Jagged obsidian lava rocks jutting out of the molten river
  const lavaRockCoords: [number, number, number][] = [
    [-14, -112, 2.4],
    [16, -114, 2.8],
    [-22, -128, 3.2],
    [20, -130, 2.9],
    [-34, -118, 3.8],
    [34, -122, 3.6],
  ];
  for (let i = 0; i < lavaRockCoords.length; i++) {
    const [lx, lz, ls] = lavaRockCoords[i];
    const rock = new THREE.Mesh(rockGeo, volcanicRockMat);
    rock.scale.set(ls * 1.15, ls * 0.9, ls * 0.95);
    rock.position.set(lx, -1.65 + ls * 0.18, lz);
    rock.rotation.set(0.18 * i, 0.9 * i, 0.12);
    group.add(rock);
  }

  for (const mx of [-14, -7, 7, 14]) {
    addSmokeStack(mx, -1.35, -117 + (mx > 0 ? 5 : -5), 0x4b2a22, 2, 11);
  }

  // ==================== WHISPERING GROVE (Sculpted Branching Trees + Willow Vines!) ====================
  const trunkMat = track(new THREE.MeshStandardMaterial({ color: 0x332419, roughness: 0.94 }));
  const leafMatA = track(createLeafTranslucencyMaterial(0x145a46, 0x86efac));
  const leafMatB = track(createLeafTranslucencyMaterial(0x1a6b48, 0xbef264));
  leafMats.push(leafMatA, leafMatB);
  const vineMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x6ee7b7,
      transparent: true,
      opacity: 0.56,
    })
  );
  const vineGeo = track(new THREE.CylinderGeometry(0.035, 0.015, 1.0, 4));
  const canopyGeo = track(new THREE.DodecahedronGeometry(1.0, 1));

  const buildGroveTree = (tx: number, tz: number, seed: number) => {
    const tg = new THREE.Group();
    tg.position.set(tx, -0.4, tz);
    const scaleH = 0.85 + seeded(seed) * 0.55;
    const leafMat = seeded(seed + 3.1) > 0.45 ? leafMatA : leafMatB;

    // Buttress flared root spurs grounding trunk deeply into earth
    for (let r = 0; r < 4; r++) {
      const ra = (r / 4) * Math.PI * 2 + seeded(seed + r) * 0.4;
      const root = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.26, 0.68, 2.8, 6)),
        trunkMat
      );
      root.position.set(Math.cos(ra) * 1.15, 0.85, Math.sin(ra) * 1.15);
      root.rotation.z = -Math.cos(ra) * 0.58;
      root.rotation.x = Math.sin(ra) * 0.58;
      tg.add(root);
    }

    // Curved 3-segment main trunk
    let cx = 0;
    let cy = 0;
    let cz = 0;
    const leanX = (seeded(seed + 1.7) - 0.5) * 0.24;
    const leanZ = (seeded(seed + 2.9) - 0.5) * 0.24;
    const segHeights = [4.6 * scaleH, 4.4 * scaleH, 3.8 * scaleH];
    const segR = [
      [1.38, 1.06],
      [1.08, 0.82],
      [0.84, 0.56],
    ];
    for (let s = 0; s < 3; s++) {
      const sh = segHeights[s];
      const seg = new THREE.Mesh(
        track(new THREE.CylinderGeometry(segR[s][1], segR[s][0], sh, 7)),
        trunkMat
      );
      const ax = leanX * (s + 0.6);
      const az = leanZ * (s + 0.6);
      seg.position.set(cx + Math.sin(az) * sh * 0.45, cy + sh * 0.48, cz - Math.sin(ax) * sh * 0.45);
      seg.rotation.z = -az;
      seg.rotation.x = ax;
      seg.castShadow = true;
      tg.add(seg);
      cx += Math.sin(az) * sh * 0.85;
      cy += sh * 0.88;
      cz -= Math.sin(ax) * sh * 0.85;
    }

    // 2–3 reaching asymmetric boughs topped by sunlit translucent canopy clusters + willow vines!
    const boughCount = 3;
    for (let b = 0; b < boughCount; b++) {
      const ba = (b / boughCount) * Math.PI * 2 + seeded(seed + b * 7.2) * 0.7;
      const bLen = (3.4 + seeded(seed + b * 3.3) * 2.2) * scaleH;
      const bough = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.26, 0.52, bLen, 6)),
        trunkMat
      );
      const bEndX = cx + Math.cos(ba) * bLen * 0.68;
      const bEndY = cy - 0.6 + bLen * 0.58;
      const bEndZ = cz + Math.sin(ba) * bLen * 0.68;
      bough.position.set((cx + bEndX) * 0.5, (cy - 0.6 + bEndY) * 0.5, (cz + bEndZ) * 0.5);
      bough.lookAt(tx + bEndX, -0.4 + bEndY, tz + bEndZ);
      bough.rotateX(Math.PI * 0.5);
      tg.add(bough);

      // Asymmetrical clustered canopy lobe at bough tip
      const lobe = new THREE.Mesh(canopyGeo, leafMat);
      const cs = (3.2 + seeded(seed + b * 5.1) * 1.45) * Math.sqrt(scaleH);
      lobe.scale.set(cs * 1.28, cs * 0.74, cs * 1.18);
      lobe.position.set(bEndX, bEndY + 0.5, bEndZ);
      lobe.rotation.y = ba;
      tg.add(lobe);

      // Delicate hanging glowing willow vine strands
      for (let v = 0; v < 2; v++) {
        const va = ba + (v === 0 ? -0.6 : 0.6);
        const vLen = 2.6 + seeded(seed + b * 11 + v * 3) * 2.8;
        const vine = new THREE.Mesh(vineGeo, vineMat);
        vine.scale.y = vLen;
        vine.position.set(
          bEndX + Math.cos(va) * cs * 0.68,
          bEndY - vLen * 0.45,
          bEndZ + Math.sin(va) * cs * 0.68
        );
        tg.add(vine);
      }
    }

    // Main sunlit crown canopy lobe crowning the apex
    const crown = new THREE.Mesh(canopyGeo, leafMat);
    const crownS = (4.1 + seeded(seed + 9.4) * 1.5) * Math.sqrt(scaleH);
    crown.scale.set(crownS * 1.32, crownS * 0.82, crownS * 1.26);
    crown.position.set(cx, cy + 1.65, cz);
    tg.add(crown);

    group.add(tg);
  };

  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    const radX = 30 + (i % 3) * 6.5;
    const radZ = 29 + (i % 2) * 7.5;
    const tx = Math.cos(a) * radX;
    const tz = -78 + Math.sin(a) * radZ;
    // Keep bridge corridors crystal clear
    if (Math.abs(tx) < 11 && Math.abs(tz - -78) > 19) continue;
    buildGroveTree(tx, tz, i * 19.3 + 7.1);
  }

  // ==================== DISTANT ALPINE VISTA, AQUEDUCTS & VOLCANIC SPIRES ====================
  const midRidgeMat = track(new THREE.MeshStandardMaterial({ color: 0x2f2d44, roughness: 0.96, flatShading: true }));
  const farRidgeMat = track(new THREE.MeshStandardMaterial({ color: 0x3b3d5d, roughness: 0.98, flatShading: true }));
  const peakSnowMat = track(new THREE.MeshStandardMaterial({ color: 0x737b9d, roughness: 0.9, flatShading: true }));
  const towerStoneMat = track(new THREE.MeshStandardMaterial({ color: 0x413c50, roughness: 0.88 }));
  const towerRoofMat = track(new THREE.MeshStandardMaterial({ color: 0x252d47, roughness: 0.72, metalness: 0.2 }));
  const winMat = track(new THREE.MeshBasicMaterial({ color: 0xffc169 }));

  // Layered jagged multi-peak alpine mountain ridges ringing the entire world horizon
  const buildMountainCluster = (
    x: number,
    z: number,
    baseScale: number,
    heightScale: number,
    mat: THREE.Material,
    seed: number,
    snowCap: boolean
  ) => {
    const mg = new THREE.Group();
    mg.position.set(x, -4, z);
    const peaks = 3;
    for (let p = 0; p < peaks; p++) {
      const ps = p === 0 ? 1.0 : 0.56 + seeded(seed + p * 3.9) * 0.28;
      const h = heightScale * ps;
      const r = baseScale * (0.65 + ps * 0.35);
      const peak = new THREE.Mesh(mountainPeakGeo, mat);
      peak.scale.set(r * 1.15, h, r * 0.92);
      const px = (p - 1) * baseScale * 0.62;
      const pz = (seeded(seed + p * 7.1) - 0.5) * baseScale * 0.48;
      peak.position.set(px, h * 0.48, pz);
      peak.rotation.y = seeded(seed + p * 11.2) * Math.PI;
      peak.rotation.z = (seeded(seed + p * 5.4) - 0.5) * 0.14;
      mg.add(peak);

      if (snowCap && p === 0) {
        const cap = new THREE.Mesh(mountainPeakGeo, peakSnowMat);
        cap.scale.set(r * 0.44, h * 0.34, r * 0.36);
        cap.position.set(px, h * 0.81, pz);
        cap.rotation.y = peak.rotation.y;
        cap.rotation.z = peak.rotation.z;
        mg.add(cap);
      }
    }
    group.add(mg);
  };

  // Midground flank ridges (east/west canyon backdrop spanning entire ~340m realm)
  for (let i = 0; i < 20; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const z = 112 - i * 16;
    const x = side * (62 + (i % 3) * 12);
    const h = 34 + seeded(i * 13.1) * 28;
    const isVolcanic = z < -118;
    buildMountainCluster(
      x,
      z,
      18 + seeded(i * 7.4) * 10,
      h,
      isVolcanic ? volcanicRockMat : midRidgeMat,
      i * 21.3,
      !isVolcanic && h > 46
    );
  }

  // Far atmospheric alpine silhouette ring surrounding world
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    const rad = 178 + (i % 3) * 18;
    const x = Math.cos(a) * rad;
    const z = -40 + Math.sin(a) * (rad + 22);
    const h = 52 + seeded(i * 29.7) * 44;
    buildMountainCluster(x, z, 28 + seeded(i * 5.9) * 14, h, farRidgeMat, i * 33.1, h > 68);
  }

  // Distant Valdoria Gothic watchtowers + arched aqueduct viaduct with warm lit windows
  const buildCitadelTower = (x: number, z: number, h: number, side: number) => {
    const tg = new THREE.Group();
    tg.position.set(x, -3, z);

    const body = new THREE.Mesh(track(new THREE.CylinderGeometry(3.2, 4.1, h, 8)), towerStoneMat);
    body.position.y = h * 0.5;
    tg.add(body);

    const crown = new THREE.Mesh(track(new THREE.CylinderGeometry(3.9, 3.4, 1.8, 8)), towerStoneMat);
    crown.position.y = h + 0.6;
    tg.add(crown);

    const spire = new THREE.Mesh(track(new THREE.ConeGeometry(4.2, 11.5, 8)), towerRoofMat);
    spire.position.y = h + 7.2;
    tg.add(spire);

    // Warm lit lancet windows facing inward toward arena
    for (const wy of [0.46, 0.72]) {
      const win = new THREE.Mesh(track(new THREE.PlaneGeometry(0.95, 2.1)), winMat);
      win.position.set(-side * 3.65, h * wy, 0);
      win.lookAt(0, -3 + h * wy, z);
      tg.add(win);
    }

    group.add(tg);
  };

  buildCitadelTower(-42, 14, 24, -1);
  buildCitadelTower(44, 8, 28, 1);
  buildCitadelTower(-38, 32, 30, -1);
  buildCitadelTower(38, 34, 27, 1);
  buildCitadelTower(-46, -24, 22, -1);
  buildCitadelTower(46, -34, 26, 1);

  // Arched stone aqueduct spanning distant eastern canyon over Mirror River
  const aqGroup = new THREE.Group();
  aqGroup.position.set(52, 6.5, -39);
  aqGroup.rotation.y = Math.PI * 0.5;
  const aqBeam = new THREE.Mesh(track(new THREE.BoxGeometry(56, 2.4, 4.2)), towerStoneMat);
  aqBeam.position.y = 8;
  aqGroup.add(aqBeam);
  for (let p = -22; p <= 22; p += 11) {
    const aqPier = new THREE.Mesh(track(new THREE.BoxGeometry(3.4, 22, 4.0)), towerStoneMat);
    aqPier.position.set(p, -2, 0);
    aqGroup.add(aqPier);
  }
  group.add(aqGroup);

  // Towering volcanic obsidian spires framing Ashen Citadel (Arena 3)
  const emberSpireMat = track(createSSSCrystalMaterial(0x7c1d12, 0xff8238));
  sssMats.push(emberSpireMat);
  const spireCoords: [number, number, number, number][] = [
    [-34, -142, 34, 0.16],
    [36, -146, 38, -0.18],
    [-32, -174, 44, 0.22],
    [32, -176, 46, -0.20],
    [-20, -190, 52, 0.12],
    [20, -190, 54, -0.12],
  ];
  for (const [sx, sz, sh, lean] of spireCoords) {
    const spire = new THREE.Mesh(track(new THREE.CylinderGeometry(0.65, 5.6, sh, 6)), volcanicRockMat);
    spire.position.set(sx, sh * 0.44 - 3, sz);
    spire.rotation.z = lean;
    group.add(spire);

    // Subtle molten ember vein shard clinging near spire flank
    const vein = new THREE.Mesh(track(new THREE.OctahedronGeometry(1.15, 0)), emberSpireMat);
    vein.scale.set(0.5, 4.5, 0.5);
    vein.position.set(sx * 0.92, sh * 0.34, sz + 2.4);
    vein.rotation.z = lean;
    group.add(vein);
  }

  // Colossal distant Citadel Crown silhouette behind Arena 3 (z = -194)
  const crownGate = new THREE.Group();
  crownGate.position.set(0, -2, -194);
  for (const gx of [-11, 11]) {
    const gt = new THREE.Mesh(track(new THREE.CylinderGeometry(2.6, 3.8, 36, 7)), volcanicRockMat);
    gt.position.set(gx, 18, 0);
    crownGate.add(gt);
    const gCap = new THREE.Mesh(track(new THREE.ConeGeometry(3.5, 10, 7)), volcanicRockMat);
    gCap.position.set(gx, 40, 0);
    crownGate.add(gCap);
  }
  const gSpan = new THREE.Mesh(track(new THREE.BoxGeometry(26, 4.5, 4.2)), volcanicRockMat);
  gSpan.position.set(0, 32, 0);
  crownGate.add(gSpan);
  const gSigil = new THREE.Mesh(
    track(new THREE.TorusGeometry(4.6, 0.35, 8, 32)),
    track(createFresnelRimMaterial(0xff6b35, 2.2, 1.35))
  );
  gSigil.position.set(0, 21, 1.2);
  crownGate.add(gSigil);
  group.add(crownGate);

  // ==================== WAYPOINT BEACONS ====================
  const makeBeacon = (zPos: number, color: number) => {
    const bg = new THREE.Group();
    const beam = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.45, 1.15, 22, 16, 1, true)),
      track(
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.34,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      )
    );
    beam.position.set(0, 11, zPos);
    bg.add(beam);
    const chevron = new THREE.Mesh(
      track(new THREE.OctahedronGeometry(1.1, 0)),
      track(new THREE.MeshBasicMaterial({ color }))
    );
    chevron.position.set(0, 3.8, zPos);
    bg.add(chevron);
    bg.visible = false;
    group.add(bg);
    return bg;
  };
  const waypointBeacons = {
    toCourtyard: makeBeacon(56.0, 0xfcd34d),
    toGrove: makeBeacon(-22.5, 0x4ade80),
    toCitadel: makeBeacon(-100.5, 0xff6b35),
  };

  // ==================== AMBIENT FLOATING PARTICLES ====================
  const count = 520;
  const positions = new Float32Array(count * 3);
  const basePhases = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (seeded(i * 3.1 + 1.2) - 0.5) * 68;
    positions[i * 3 + 1] = 0.8 + seeded(i * 5.7 + 2.4) * 14.5;
    positions[i * 3 + 2] = 112 - seeded(i * 7.9 + 3.6) * 294;
    basePhases[i] = seeded(i * 11.3) * Math.PI * 2;
  }
  const pGeo = track(new THREE.BufferGeometry());
  pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const ambientParticles = new THREE.Points(
    pGeo,
    track(
      new THREE.PointsMaterial({
        color: 0xffdf9a,
        map: softGlowTex,
        size: 0.46,
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    )
  );
  group.add(ambientParticles);

  scene.add(group);

  let rippleCursor = 0;

  // === ZERO-COMPROMISE PERFORMANCE POOL ===
  // Collect all decorative PointLights into a virtual pool driven by ONLY 6 real GPU PointLights!
  // Eliminates ~24 redundant per-pixel forward light loops with ZERO shader recompilations & identical local lighting!
  interface VirtualLight {
    pos: THREE.Vector3;
    color: THREE.Color;
    baseIntensity: number;
    intensity: number;
    distance: number;
    decay: number;
    flame?: THREE.Object3D;
    phase: number;
  }
  const virtualLights: VirtualLight[] = [];
  const toRemove: THREE.PointLight[] = [];
  const flameByLight = new Map<THREE.PointLight, { phase: number; flame?: THREE.Object3D; baseIntensity: number }>();
  for (const fl of flickerLights) {
    flameByLight.set(fl.light, { phase: fl.phase, flame: fl.flame, baseIntensity: fl.baseIntensity });
  }
  group.updateMatrixWorld(true);
  group.traverse((obj) => {
    if ((obj as THREE.PointLight).isPointLight) {
      const pl = obj as THREE.PointLight;
      const wp = new THREE.Vector3();
      pl.getWorldPosition(wp);
      const flMeta = flameByLight.get(pl);
      virtualLights.push({
        pos: wp,
        color: pl.color.clone(),
        baseIntensity: flMeta ? flMeta.baseIntensity : pl.intensity,
        intensity: pl.intensity,
        distance: pl.distance,
        decay: pl.decay,
        flame: flMeta?.flame,
        phase: flMeta?.phase ?? 0,
      });
      toRemove.push(pl);
    }
  });
  for (const pl of toRemove) {
    pl.parent?.remove(pl);
  }
  const ACTIVE_LIGHT_POOL_SIZE = 6;
  const pooledLights: THREE.PointLight[] = [];
  for (let i = 0; i < ACTIVE_LIGHT_POOL_SIZE; i++) {
    const slot = new THREE.PointLight(0xffffff, 0, 24, 1.45);
    group.add(slot);
    pooledLights.push(slot);
  }
  const poolSorted: { vl: VirtualLight; distSq: number }[] = virtualLights.map((vl) => ({ vl, distSq: 0 }));

  return {
    group,
    waterUniforms,
    reflector,
    godRayMats,
    leafMats,
    sssMats,
    flickerLights,
    runeRings,
    smokePuffs,
    fogSheets,
    waypointBeacons,
    npcs,
    skyMat,
    ambientParticles,
    addWaterRipple: (wx, wz, time) => {
      waterUniforms.uRipples.value[rippleCursor].set(wx, 0, wz, time);
      rippleCursor = (rippleCursor + 1) % 8;
    },
    update: (time, dt, heroZ = 0) => {
      // Distance-gate heavy off-screen render passes! (0 quality loss when in view!)
      const riverInView = heroZ < 30 && heroZ > -108;
      if (reflector) reflector.visible = riverInView;
      causticOverlay.visible = riverInView;
      magmaPlane.visible = heroZ < -32;

      skyMat.uniforms.uTime.value = time;
      if (riverInView) waterUniforms.uTime.value = time;
      if (magmaPlane.visible) lavaMat.uniforms.uTime.value = time;
      for (const m of godRayMats) m.uniforms.uTime.value = time;
      if (heroZ < -26) {
        for (const m of leafMats) m.uniforms.uTime.value = time;
      }
      for (const m of sssMats) m.uniforms.uTime.value = time;
      for (const m of bannerMats) m.uniforms.uTime.value = time;
      for (const m of flameMats) m.uniforms.uTime.value = time;
      for (const r of runeRings) r.rotation.z = time * 0.14;

      // Update virtual light pool: assign 6 closest active lights around the player!
      for (let i = 0; i < poolSorted.length; i++) {
        const entry = poolSorted[i];
        const dz = entry.vl.pos.z - heroZ;
        entry.distSq = dz * dz + entry.vl.pos.x * entry.vl.pos.x * 0.25;
        if (entry.vl.flame && Math.abs(dz) < 70) {
          entry.vl.flame.scale.y = 1.0 + Math.sin(time * 10.5 + entry.vl.phase) * 0.16;
        }
      }
      poolSorted.sort((a, b) => a.distSq - b.distSq);
      for (let i = 0; i < ACTIVE_LIGHT_POOL_SIZE; i++) {
        const slot = pooledLights[i];
        const pick = poolSorted[i]?.vl;
        if (pick && Math.abs(pick.pos.z - heroZ) < 68) {
          slot.position.copy(pick.pos);
          slot.color.copy(pick.color);
          slot.distance = pick.distance;
          slot.decay = pick.decay;
          slot.intensity =
            pick.baseIntensity +
            Math.sin(time * 7.8 + pick.phase) * 3.1 +
            Math.sin(time * 13.3 + pick.phase * 1.7) * 1.1;
        } else {
          slot.intensity = 0;
        }
      }

      // Billowing rising volumetric smoke plumes (skip off-screen distant zones)
      for (const s of smokePuffs) {
        if (Math.abs(s.basePos.z - heroZ) > 72) continue;
        const t = ((time * s.speed + s.phase) % s.maxH) / s.maxH;
        s.sprite.position.set(
          s.basePos.x + Math.sin(time * 0.9 + s.phase) * (0.4 + t * 1.8),
          s.basePos.y + t * s.maxH,
          s.basePos.z + Math.cos(time * 0.7 + s.phase) * (0.3 + t * 1.4)
        );
        const mat = s.sprite.material as THREE.SpriteMaterial;
        mat.opacity = Math.sin(t * Math.PI) * 0.30;
        s.sprite.scale.setScalar(2.0 + t * 3.6);
      }
      // Drifting river fog sheets
      if (riverInView) {
        for (const fs of fogSheets) {
          fs.mesh.position.x = fs.baseX + Math.sin(time * 0.25 * fs.speed) * 9;
        }
      }
      // Orbiting healing shrine runes in Whispering Grove
      if (heroZ < -32 && heroZ > -128) {
        for (const or of orbitingRunes) {
          const a = time * or.speed + or.phase;
          or.mesh.position.set(
            or.center.x + Math.cos(a) * or.radius,
            or.baseY + Math.sin(a * 1.9) * 0.22,
            or.center.z + Math.sin(a) * or.radius
          );
          or.mesh.rotation.y = time * 2.1 + or.phase;
        }
      }
      // Fountain shimmer & apothecary bubbling bottles
      if (Math.abs(heroZ) < 62) {
        if (sparklingDiscs[0]) sparklingDiscs[0].rotation.z = time * 0.18;
        if (sparklingDiscs[1]) {
          sparklingDiscs[1].scale.setScalar(0.85 + Math.sin(time * 6.4) * 0.24);
          sparklingDiscs[1].position.y = 3.35 + Math.sin(time * 5.2) * 0.12;
        }
      }
      if (heroZ > 24) {
        for (const bb of bubblingBottles) {
          bb.mesh.position.y = bb.baseY + Math.sin(time * 3.1 + bb.phase) * 0.032;
        }
      }
      // Animate nearby living 3D NPCs
      for (const npc of npcs) {
        if (Math.abs(npc.pos.z - heroZ) < 72) {
          npc.visual.update(time, dt);
        }
      }
      // Bob waypoint beacons
      for (const b of [waypointBeacons.toCourtyard, waypointBeacons.toGrove, waypointBeacons.toCitadel]) {
        if (b.visible) {
          b.children[1].rotation.y = time * 2.4;
          b.children[1].position.y = 3.8 + Math.sin(time * 4) * 0.45;
        }
      }
      // Gentle float & horizontal drift on ambient particles
      const pa = ambientParticles.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < pa.count; i++) {
        let y = pa.getY(i) + dt * 0.5;
        if (y > 15.5) y = 0.8;
        pa.setY(i, y);
        pa.setX(i, pa.getX(i) + Math.sin(time * 0.65 + basePhases[i]) * dt * 0.14);
      }
      pa.needsUpdate = true;
    },
    dispose: () => {
      scene.remove(group);
      reflector?.dispose();
      for (const npc of npcs) npc.visual.dispose();
      for (const d of disposables) d.dispose();
    },
  };
}
