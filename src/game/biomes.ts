import * as THREE from 'three';
import { BiomeId } from './types';
import { PhysicsWorld } from './physics';
import {
  createPillarStoneTexture,
  createRuneCircleTexture,
  createSoftGlowTexture,
  createStoneTileTextures,
  createWoodCrateTexture,
} from './textures';

export interface BiomeConfig {
  id: BiomeId;
  name: string;
  act: number;
  tagline: string;
  skyTop: number;
  skyMid: number;
  skyHorizon: number;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  sunPos: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  accentColor: number;
  ambientParticleColor: number;
}

export const BIOME_CONFIGS: Record<BiomeId, BiomeConfig> = {
  valdoria: {
    id: 'valdoria',
    name: 'Ruins of Valdoria',
    act: 1,
    tagline: 'Sunlit courtyard of shattered oaths — steel and wit shall open the gate.',
    skyTop: 0x1c2b56,
    skyMid: 0x5c5b84,
    skyHorizon: 0xf4a86e,
    fogColor: 0x3b354d,
    fogDensity: 0.0078,
    sunColor: 0xffe2b0,
    sunIntensity: 3.25,
    sunPos: [26, 38, 18],
    hemiSky: 0xbad2ff,
    hemiGround: 0x6e583b,
    hemiIntensity: 1.15,
    accentColor: 0xf5c76b,
    ambientParticleColor: 0xffdc92,
  },
  grove: {
    id: 'grove',
    name: 'Whispering Grove',
    act: 2,
    tagline: 'Bioluminescent sanctuary where lightning dances through ancient roots.',
    skyTop: 0x061621,
    skyMid: 0x0f3b3c,
    skyHorizon: 0x2dd4a8,
    fogColor: 0x0f2d2c,
    fogDensity: 0.0095,
    sunColor: 0xb5fff0,
    sunIntensity: 2.75,
    sunPos: [-22, 34, 20],
    hemiSky: 0x6ff5d2,
    hemiGround: 0x19362a,
    hemiIntensity: 1.18,
    accentColor: 0x4ade80,
    ambientParticleColor: 0x5efcb0,
  },
  citadel: {
    id: 'citadel',
    name: 'Ashen Citadel',
    act: 3,
    tagline: 'Volcanic sanctum of the Sovereign — master all four arts or fall silent.',
    skyTop: 0x140814,
    skyMid: 0x3d1426,
    skyHorizon: 0xc23821,
    fogColor: 0x2c141c,
    fogDensity: 0.0088,
    sunColor: 0xff9f73,
    sunIntensity: 3.1,
    sunPos: [18, 30, -26],
    hemiSky: 0xd8a8ff,
    hemiGround: 0x6f2110,
    hemiIntensity: 1.12,
    accentColor: 0xff6b35,
    ambientParticleColor: 0xff8a3d,
  },
};

export interface BuiltBiome {
  group: THREE.Group;
  lights: THREE.Light[];
  flickerLights: { light: THREE.PointLight; baseIntensity: number; phase: number; flame?: THREE.Object3D }[];
  ambientParticles: THREE.Points;
  runeRing: THREE.Mesh;
  dispose: () => void;
}

function createSkyDome(cfg: BiomeConfig): THREE.Mesh {
  const geo = new THREE.SphereGeometry(140, 32, 20);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(cfg.skyTop) },
      midColor: { value: new THREE.Color(cfg.skyMid) },
      horizonColor: { value: new THREE.Color(cfg.skyHorizon) },
    },
    vertexShader: `
      varying vec3 vWorldPosition;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      varying vec3 vWorldPosition;
      void main() {
        float h = normalize(vWorldPosition).y;
        float t1 = smoothstep(-0.08, 0.25, h);
        float t2 = smoothstep(0.22, 0.85, h);
        vec3 col = mix(horizonColor, midColor, t1);
        col = mix(col, topColor, t2);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

export function buildBiome(
  biomeId: BiomeId,
  scene: THREE.Scene,
  physics: PhysicsWorld
): BuiltBiome {
  const cfg = BIOME_CONFIGS[biomeId];
  const group = new THREE.Group();
  const lights: THREE.Light[] = [];
  const flickerLights: BuiltBiome['flickerLights'] = [];
  const arenaR = physics.getArenaRadius();

  // Fog & background
  scene.background = new THREE.Color(cfg.fogColor);
  scene.fog = new THREE.FogExp2(cfg.fogColor, cfg.fogDensity);

  // Sky dome
  const sky = createSkyDome(cfg);
  group.add(sky);

  // Lighting
  const hemi = new THREE.HemisphereLight(cfg.hemiSky, cfg.hemiGround, cfg.hemiIntensity);
  group.add(hemi);
  lights.push(hemi);

  const sun = new THREE.DirectionalLight(cfg.sunColor, cfg.sunIntensity);
  sun.position.set(...cfg.sunPos);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 5;
  sun.shadow.camera.far = 110;
  const sBound = 32;
  sun.shadow.camera.left = -sBound;
  sun.shadow.camera.right = sBound;
  sun.shadow.camera.top = sBound;
  sun.shadow.camera.bottom = -sBound;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.04;
  group.add(sun);
  lights.push(sun);

  // Opposite crisp rim fill light for hero/enemy edge separation
  const rim = new THREE.DirectionalLight(cfg.accentColor, 0.95);
  rim.position.set(-cfg.sunPos[0], 16, -cfg.sunPos[2]);
  group.add(rim);
  lights.push(rim);

  // Subtle raised central stone dais ring for spatial clarity
  const dais = new THREE.Mesh(
    new THREE.RingGeometry(6.9, 7.45, 48),
    new THREE.MeshStandardMaterial({
      color: cfg.accentColor,
      emissive: cfg.accentColor,
      emissiveIntensity: 0.35,
      metalness: 0.7,
      roughness: 0.3,
    })
  );
  dais.rotation.x = -Math.PI / 2;
  dais.position.y = 0.03;
  group.add(dais);

  // Ground stone floor
  const floorTex = createStoneTileTextures(biomeId, 11);
  const floorGeo = new THREE.CylinderGeometry(arenaR + 1.5, arenaR + 4, 2, 48);
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex.map,
    bumpMap: floorTex.bumpMap,
    bumpScale: 0.14,
    roughnessMap: floorTex.roughnessMap,
    roughness: 0.85,
    metalness: biomeId === 'citadel' ? 0.25 : 0.08,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.position.y = -1;
  floor.receiveShadow = true;
  group.add(floor);

  // Outer lower abyss/landscape shelf
  const outerGeo = new THREE.RingGeometry(arenaR + 1.4, 95, 48);
  const outerMat = new THREE.MeshStandardMaterial({
    color: biomeId === 'valdoria' ? 0x2c3627 : biomeId === 'grove' ? 0x0a1f1a : 0x3b0f0a,
    emissive: biomeId === 'citadel' ? 0x7c1f08 : 0x000000,
    emissiveIntensity: biomeId === 'citadel' ? 0.65 : 0,
    roughness: 0.95,
  });
  const outer = new THREE.Mesh(outerGeo, outerMat);
  outer.rotation.x = -Math.PI / 2;
  outer.position.y = biomeId === 'citadel' ? -2.2 : -1.2;
  group.add(outer);

  // Center glowing rune ring decal
  const runeTex = createRuneCircleTexture(
    biomeId === 'valdoria' ? '#f5c76b' : biomeId === 'grove' ? '#4ef2b8' : '#ff6b35'
  );
  const runeGeo = new THREE.PlaneGeometry(14, 14);
  const runeMat = new THREE.MeshBasicMaterial({
    map: runeTex,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const runeRing = new THREE.Mesh(runeGeo, runeMat);
  runeRing.rotation.x = -Math.PI / 2;
  runeRing.position.y = 0.04;
  group.add(runeRing);

  // Outer stone balustrade / parapet wall segments
  const pillarTex = createPillarStoneTexture(biomeId);
  const stoneMat = new THREE.MeshStandardMaterial({
    map: pillarTex.map,
    bumpMap: pillarTex.bumpMap,
    bumpScale: 0.12,
    roughnessMap: pillarTex.roughnessMap,
    roughness: 0.82,
    metalness: 0.12,
  });

  const rimCount = 12;
  for (let i = 0; i < rimCount; i++) {
    const a = (i / rimCount) * Math.PI * 2;
    const x = Math.cos(a) * (arenaR + 0.5);
    const z = Math.sin(a) * (arenaR + 0.5);
    const isTall = i % 2 === 0;
    const h = isTall ? 7.5 + (i % 3) * 1.4 : 2.6;
    const pGeo = new THREE.CylinderGeometry(isTall ? 0.85 : 0.7, isTall ? 1.05 : 0.9, h, 10);
    const pMesh = new THREE.Mesh(pGeo, stoneMat);
    pMesh.position.set(x, h * 0.5, z);
    pMesh.castShadow = true;
    pMesh.receiveShadow = true;
    group.add(pMesh);

    // Capital & base plinth
    const cap = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.5, 2.3), stoneMat);
    cap.position.set(x, h + 0.25, z);
    cap.castShadow = true;
    group.add(cap);

    // Archway beam connecting alternate pillars
    if (isTall) {
      const nextA = ((i + 1) / rimCount) * Math.PI * 2;
      const mx = (x + Math.cos(nextA) * (arenaR + 0.5)) * 0.5;
      const mz = (z + Math.sin(nextA) * (arenaR + 0.5)) * 0.5;
      const lowWall = new THREE.Mesh(new THREE.BoxGeometry(11.6, 1.55, 1.15), stoneMat);
      lowWall.position.set(mx, 0.78, mz);
      lowWall.lookAt(0, 0.78, 0);
      lowWall.castShadow = true;
      lowWall.receiveShadow = true;
      group.add(lowWall);

      // Brazier / glowing crystal atop every tall pillar
      const bowl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.95, 0.45, 0.6, 8),
        new THREE.MeshStandardMaterial({ color: 0x26262a, metalness: 0.75, roughness: 0.35 })
      );
      bowl.position.set(x, h + 0.8, z);
      group.add(bowl);

      const flameMat = new THREE.MeshBasicMaterial({
        color: biomeId === 'valdoria' ? 0xffae42 : biomeId === 'grove' ? 0x5efcb0 : 0xff4d1c,
      });
      const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 1), flameMat);
      flame.position.set(x, h + 1.55, z);
      flame.scale.set(0.8, 1.35, 0.8);
      group.add(flame);

      const pLight = new THREE.PointLight(
        biomeId === 'valdoria' ? 0xffa63b : biomeId === 'grove' ? 0x4ef2b8 : 0xff511a,
        i % 4 === 0 ? 18 : 10,
        24,
        1.5
      );
      pLight.position.set(x, h + 2.1, z);
      group.add(pLight);
      flickerLights.push({ light: pLight, baseIntensity: pLight.intensity, phase: i * 1.4, flame });
    }
  }

  // 4 inner tactical pillars (with real Rapier static colliders!)
  const innerPillars: [number, number, number][] = [
    [-11.5, -9.5, 6.2],
    [11.5, -9.5, 5.4],
    [-12.5, 7.5, 4.8],
    [12.5, 7.5, 6.8],
  ];
  innerPillars.forEach(([px, pz, h], idx) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, h, 10), stoneMat);
    col.position.set(px, h * 0.5, pz);
    col.castShadow = true;
    col.receiveShadow = true;
    group.add(col);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.65, 3.1), stoneMat);
    plinth.position.set(px, 0.325, pz);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    group.add(plinth);

    const topCap = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.55, 2.8), stoneMat);
    topCap.position.set(px, h + 0.27, pz);
    topCap.castShadow = true;
    group.add(topCap);

    // Register Rapier collider
    physics.addStaticPillar(px, pz, 1.45, h + 0.6);

    // Biome-specific banner / mushroom / crystal decoration
    if (biomeId === 'valdoria') {
      const banner = new THREE.Mesh(
        new THREE.PlaneGeometry(1.1, 2.9),
        new THREE.MeshStandardMaterial({
          color: idx % 2 === 0 ? 0x8f2424 : 0x1e4070,
          side: THREE.DoubleSide,
          roughness: 0.9,
        })
      );
      banner.position.set(px, h - 1.7, pz + (pz > 0 ? -1.25 : 1.25));
      group.add(banner);
    } else if (biomeId === 'grove') {
      const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.75, 0),
        new THREE.MeshStandardMaterial({
          color: 0x34d399,
          emissive: 0x10b981,
          emissiveIntensity: 1.4,
          roughness: 0.2,
          metalness: 0.1,
        })
      );
      crystal.scale.set(0.7, 1.6, 0.7);
      crystal.position.set(px, h + 1.5, pz);
      group.add(crystal);
    } else {
      const emberCore = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.65, 0),
        new THREE.MeshBasicMaterial({ color: 0xff6b2b })
      );
      emberCore.position.set(px, h + 1.4, pz);
      group.add(emberCore);
    }
  });

  // Distant atmospheric silhouette scenery around the arena
  if (biomeId === 'grove') {
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x261f1a, roughness: 0.95 });
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0x0f4c3f,
      emissive: 0x0e6b54,
      emissiveIntensity: 0.35,
      roughness: 0.85,
    });
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + 0.15;
      const dist = arenaR + 9 + (i % 3) * 8;
      const tx = Math.cos(a) * dist;
      const tz = Math.sin(a) * dist;
      const th = 14 + (i % 4) * 4;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.9, th, 7), trunkMat);
      trunk.position.set(tx, th * 0.5 - 1, tz);
      group.add(trunk);
      const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(5 + (i % 3) * 1.6, 0), leafMat);
      canopy.position.set(tx, th, tz);
      canopy.scale.set(1.25, 0.85, 1.25);
      group.add(canopy);
    }
  } else if (biomeId === 'valdoria') {
    // Distant ruined castle towers with battlements & soft mountain silhouette horizon
    const farMat = new THREE.MeshStandardMaterial({ color: 0x3a394c, roughness: 0.92 });
    const glowWin = new THREE.MeshBasicMaterial({ color: 0xffb35c });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const dist = arenaR + 28 + (i % 3) * 14;
      const x = Math.cos(a) * dist;
      const z = Math.sin(a) * dist;
      if (i % 3 === 0) {
        // Ruined watchtower with crenellations
        const h = 16 + (i % 4) * 4;
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 4.1, h, 8), farMat);
        tower.position.set(x, h * 0.45 - 3, z);
        group.add(tower);
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(4.1, 3.5, 1.6, 8), farMat);
        rim.position.set(x, h * 0.9 - 2.2, z);
        group.add(rim);
        const win = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.6), glowWin);
        win.position.set(x * 0.92, h * 0.62, z * 0.92);
        win.lookAt(0, h * 0.62, 0);
        group.add(win);
      } else {
        // Soft rounded distant hillside ridge
        const h = 11 + (i % 4) * 5;
        const hill = new THREE.Mesh(new THREE.DodecahedronGeometry(9 + (i % 3) * 4, 1), farMat);
        hill.scale.set(1.8, h / 12, 1.1);
        hill.position.set(x, h * 0.15 - 3, z);
        hill.lookAt(0, hill.position.y, 0);
        group.add(hill);
      }
    }
  } else {
    // Towering obsidian jagged monoliths around the citadel
    const obsMat = new THREE.MeshStandardMaterial({
      color: 0x1e1624,
      emissive: 0x380c08,
      emissiveIntensity: 0.25,
      roughness: 0.55,
      metalness: 0.35,
    });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const dist = arenaR + 12 + (i % 4) * 9;
      const h = 22 + (i % 4) * 10;
      const shard = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 4.2, h, 6), obsMat);
      shard.position.set(Math.cos(a) * dist, h * 0.45 - 2, Math.sin(a) * dist);
      shard.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.14;
      group.add(shard);
    }
  }

  // Destructible wooden crates & barrels powered by Rapier3D physics!
  const crateTex = createWoodCrateTexture();
  const crateMat = new THREE.MeshStandardMaterial({
    map: crateTex.map,
    bumpMap: crateTex.bumpMap,
    bumpScale: 0.1,
    roughnessMap: crateTex.roughnessMap,
    roughness: 0.88,
  });
  const barrelMat = new THREE.MeshStandardMaterial({
    color: 0x6b4426,
    roughness: 0.85,
  });
  const propSpots: [number, number, 'crate' | 'barrel'][] = [
    [-7.5, 4.5, 'crate'],
    [-8.6, 5.2, 'barrel'],
    [8.2, 3.8, 'crate'],
    [7.4, 5.4, 'barrel'],
    [-6.0, -7.8, 'barrel'],
    [6.5, -7.2, 'crate'],
    [-16.0, -2.5, 'crate'],
    [16.2, -1.8, 'barrel'],
    [0.5, -14.5, 'crate'],
    [-1.2, -15.4, 'barrel'],
  ];
  for (const [px, pz, kind] of propSpots) {
    if (kind === 'crate') {
      const m = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.3, 1.3), crateMat);
      m.castShadow = true;
      m.receiveShadow = true;
      scene.add(m);
      physics.addDestructibleBox(m, px, 0.72, pz, 0.65, 'crate');
    } else {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.52, 1.35, 10), barrelMat);
      body.castShadow = true;
      body.receiveShadow = true;
      g.add(body);
      const bandMat = new THREE.MeshStandardMaterial({ color: 0x2f2f35, metalness: 0.8, roughness: 0.35 });
      for (const by of [-0.42, 0.42]) {
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.04, 6, 14), bandMat);
        band.rotation.x = Math.PI / 2;
        band.position.y = by;
        g.add(band);
      }
      scene.add(g);
      physics.addDestructibleBox(g, px, 0.78, pz, 0.6, 'barrel');
    }
  }

  // Ambient floating particles (dust motes / fireflies / embers)
  const count = 220;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const r = Math.sqrt(Math.random()) * (arenaR + 6);
    const a = Math.random() * Math.PI * 2;
    positions[i * 3] = Math.cos(a) * r;
    positions[i * 3 + 1] = 0.8 + Math.random() * 14;
    positions[i * 3 + 2] = Math.sin(a) * r;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const pMat = new THREE.PointsMaterial({
    color: cfg.ambientParticleColor,
    map: createSoftGlowTexture(),
    size: biomeId === 'grove' ? 0.55 : biomeId === 'citadel' ? 0.48 : 0.38,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const ambientParticles = new THREE.Points(pGeo, pMat);
  group.add(ambientParticles);

  scene.add(group);

  return {
    group,
    lights,
    flickerLights,
    ambientParticles,
    runeRing,
    dispose: () => {
      scene.remove(group);
      floorTex.map.dispose();
      floorTex.bumpMap.dispose();
      floorTex.roughnessMap.dispose();
      pillarTex.map.dispose();
      pillarTex.bumpMap.dispose();
      pillarTex.roughnessMap.dispose();
      crateTex.map.dispose();
      crateTex.bumpMap.dispose();
      crateTex.roughnessMap.dispose();
      runeTex.dispose();
    },
  };
}
