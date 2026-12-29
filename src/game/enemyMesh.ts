import * as THREE from 'three';
import anime from 'animejs';
import { EnemyKind } from './types';

export type EnemyHitStyle = 'left' | 'right' | 'overhead' | 'front';

export interface EnemyVisual {
  root: THREE.Group;
  body: THREE.Group;
  telegraphRing: THREE.Mesh;
  shieldDome: THREE.Mesh;
  freezeBlock: THREE.Mesh;
  auraMesh?: THREE.Mesh;
  weaponPivot?: THREE.Group;
  baseY: number;
  height: number;
  hitFlashMats: THREE.MeshStandardMaterial[];
  hitFlashBaseEmissive: THREE.Color[];
  updateAnim: (time: number, isMoving: boolean, isTelegraph: boolean, hpRatio: number, isStunned?: boolean, isFrozen?: boolean) => void;
  playSpawnPop: () => void;
  playHitRecoil: (strength?: number, hitStyle?: EnemyHitStyle) => void;
  playAttackSnap: () => void;
  playDeathDissolve: (onDone?: () => void, isBoss?: boolean) => void;
  playStaggerBreak: () => void;
  playBossPhaseBurst: () => void;
  dispose: () => void;
}

let cachedShadowTex: THREE.CanvasTexture | null = null;
function getSoftShadowTex(): THREE.CanvasTexture {
  if (cachedShadowTex) return cachedShadowTex;
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  g.addColorStop(0, 'rgba(0,0,0,0.72)');
  g.addColorStop(0.5, 'rgba(0,0,0,0.34)');
  g.addColorStop(0.82, 'rgba(0,0,0,0.08)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  cachedShadowTex = new THREE.CanvasTexture(c);
  cachedShadowTex.colorSpace = THREE.SRGBColorSpace;
  return cachedShadowTex;
}

/** Tapered extruded curved horn using CatmullRomCurve3 + TubeGeometry with progressive taper */
function createCurvedHornGeo(points: THREE.Vector3[], baseRadius: number, tubularSegs = 12, radialSegs = 7): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, tubularSegs, baseRadius, radialSegs, false);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const center = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    curve.getPointAt(t, center);
    const taper = Math.max(0.08, 1 - t * 0.92);
    for (let j = 0; j <= radialSegs; j++) {
      const idx = i * (radialSegs + 1) + j;
      v.fromBufferAttribute(pos, idx).sub(center).multiplyScalar(taper).add(center);
      pos.setXYZ(idx, v.x, v.y, v.z);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

/** Curved crescent dagger blade */
function createCrescentDaggerGeo(scale = 1): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(0.24 * scale, 0.34 * scale, 0.1 * scale, 0.88 * scale);
  s.quadraticCurveTo(0.03 * scale, 0.45 * scale, -0.09 * scale, 0.12 * scale);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: 0.03 * scale,
    bevelEnabled: true,
    bevelThickness: 0.01 * scale,
    bevelSize: 0.008 * scale,
    bevelSegments: 1,
    curveSegments: 10,
  });
  g.translate(0, 0, -0.015 * scale);
  return g;
}

/** Sweeping crescent axe head blade */
function createAxeHeadGeo(side = 1): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, -0.26);
  s.quadraticCurveTo(0.55 * side, -0.35, 1.15 * side, -0.85);
  s.quadraticCurveTo(1.52 * side, 0.0, 1.15 * side, 0.85);
  s.quadraticCurveTo(0.55 * side, 0.35, 0, 0.26);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: 0.11,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.025,
    bevelSegments: 2,
    curveSegments: 12,
  });
  g.translate(0, 0, -0.055);
  return g;
}

/** Sculpted seraphic obsidian wing-blade */
function createWingBladeGeo(length: number, width: number, thickness = 0.06): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(length * 0.35, width * 0.68, length, width * 0.18);
  s.lineTo(length * 0.82, -width * 0.28);
  s.quadraticCurveTo(length * 0.38, -width * 0.18, 0, -width * 0.12);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 1,
    curveSegments: 8,
  });
  g.translate(0, 0, -thickness * 0.5);
  return g;
}

/** Tapered jagged cape segment */
function createTatteredPanelGeo(topW: number, botW: number, h: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-topW * 0.5, 0);
  s.lineTo(topW * 0.5, 0);
  s.lineTo(botW * 0.5, -h * 0.84);
  s.lineTo(botW * 0.26, -h);
  s.lineTo(0, -h * 0.78);
  s.lineTo(-botW * 0.24, -h * 1.04);
  s.lineTo(-botW * 0.5, -h * 0.8);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: 0.035,
    bevelEnabled: false,
  });
  g.translate(0, 0, -0.0175);
  return g;
}

/** Towering jagged runic greatsword silhouette for Malakor */
function createJaggedGreatswordGeo(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.22, 0);
  s.lineTo(0.22, 0);
  s.lineTo(0.28, 0.9);
  s.lineTo(0.18, 1.15);
  s.lineTo(0.26, 1.85);
  s.lineTo(0.16, 2.05);
  s.lineTo(0.22, 2.95);
  s.lineTo(0.1, 3.25);
  s.lineTo(0, 4.1);
  s.lineTo(-0.1, 3.25);
  s.lineTo(-0.22, 2.95);
  s.lineTo(-0.16, 2.05);
  s.lineTo(-0.26, 1.85);
  s.lineTo(-0.18, 1.15);
  s.lineTo(-0.28, 0.9);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.038,
    bevelSize: 0.02,
    bevelSegments: 1,
  });
  g.translate(0, 0, -0.04);
  return g;
}

export function createEnemyVisual(kind: EnemyKind): EnemyVisual {
  const root = new THREE.Group();
  // Separate impulse group driven by anime.js so recoil/squash/attack-lunge stack cleanly over base animations!
  const impulseGroup = new THREE.Group();
  const body = new THREE.Group();
  impulseGroup.add(body);
  root.add(impulseGroup);
  const hitFlashMats: THREE.MeshStandardMaterial[] = [];
  const hitFlashBaseEmissive: THREE.Color[] = [];

  const trackMat = (mat: THREE.MeshStandardMaterial) => {
    hitFlashMats.push(mat);
    hitFlashBaseEmissive.push(mat.emissive.clone());
    return mat;
  };

  let baseY = 0;
  let height = 2.4;
  let weaponPivot: THREE.Group | undefined;
  let auraMesh: THREE.Mesh | undefined;
  let animateFn: EnemyVisual['updateAnim'] = () => {};

  if (kind === 'stalker') {
    // ─── HUNCHED HOODED SHADOW REAPER ───
    height = 2.35;
    const cloak = trackMat(new THREE.MeshStandardMaterial({ color: 0x2c121b, roughness: 0.85, side: THREE.DoubleSide }));
    const cloakTrim = trackMat(new THREE.MeshStandardMaterial({ color: 0x5c1a2e, roughness: 0.72, side: THREE.DoubleSide }));
    const bone = trackMat(new THREE.MeshStandardMaterial({ color: 0xd9d2c5, roughness: 0.55, metalness: 0.1 }));
    const steel = trackMat(new THREE.MeshStandardMaterial({ color: 0xc2ccd9, metalness: 0.92, roughness: 0.18 }));
    const voidMat = new THREE.MeshBasicMaterial({ color: 0x050307 });

    // Hunched inner torso
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.44, 1.0, 7), cloak);
    torso.position.set(0, 1.18, 0.04);
    torso.rotation.x = 0.24;
    torso.castShadow = true;
    body.add(torso);

    // Layered tattered cloak ribbons flaring around lower body
    const stripGeo = createTatteredPanelGeo(0.32, 0.48, 0.98);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const strip = new THREE.Mesh(stripGeo, i % 2 === 0 ? cloak : cloakTrim);
      strip.position.set(Math.sin(a) * 0.28, 1.08, Math.cos(a) * 0.28 + 0.02);
      strip.rotation.y = a;
      strip.rotation.x = -0.22;
      strip.castShadow = true;
      body.add(strip);
    }

    // Draped hunched shoulder shawl
    const shawl = new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.52, 7, 1, true), cloakTrim);
    shawl.position.set(0, 1.56, 0.06);
    shawl.rotation.x = 0.28;
    shawl.castShadow = true;
    body.add(shawl);

    // Peaked hooded cowl
    const hoodGroup = new THREE.Group();
    hoodGroup.position.set(0, 1.66, 0.19);
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.27, 12, 10), cloak);
    hood.scale.set(0.96, 1.08, 1.24);
    hood.position.set(0, 0.1, -0.06);
    hood.castShadow = true;
    hoodGroup.add(hood);

    const hoodPeak = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.54, 6), cloak);
    hoodPeak.position.set(0, 0.28, -0.28);
    hoodPeak.rotation.x = -1.25;
    hoodPeak.castShadow = true;
    hoodGroup.add(hoodPeak);

    // Pale horned bone mask inside cowl shadow
    const voidFace = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), voidMat);
    voidFace.position.set(0, 0.08, 0.07);
    hoodGroup.add(voidFace);

    const maskShape = new THREE.Shape();
    maskShape.moveTo(0, -0.17);
    maskShape.lineTo(0.16, 0.04);
    maskShape.lineTo(0.13, 0.19);
    maskShape.lineTo(0, 0.15);
    maskShape.lineTo(-0.13, 0.19);
    maskShape.lineTo(-0.16, 0.04);
    maskShape.closePath();
    const mask = new THREE.Mesh(
      new THREE.ExtrudeGeometry(maskShape, { depth: 0.055, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.01, bevelSegments: 1 }),
      bone
    );
    mask.position.set(0, 0.05, 0.18);
    hoodGroup.add(mask);

    // Swept bone horns crowning the mask
    for (const sx of [-1, 1]) {
      const hornGeo = createCurvedHornGeo(
        [
          new THREE.Vector3(sx * 0.1, 0.18, 0.18),
          new THREE.Vector3(sx * 0.24, 0.36, 0.05),
          new THREE.Vector3(sx * 0.2, 0.54, -0.16),
        ],
        0.042
      );
      const horn = new THREE.Mesh(hornGeo, bone);
      hoodGroup.add(horn);

      // Piercing glowing crimson eye slits
      const eye = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.028, 0.025),
        new THREE.MeshBasicMaterial({ color: 0xff334b })
      );
      eye.position.set(sx * 0.068, 0.095, 0.252);
      eye.rotation.z = sx * 0.32;
      hoodGroup.add(eye);
    }
    body.add(hoodGroup);

    // Arms + Twin curved crescent daggers
    weaponPivot = new THREE.Group();
    weaponPivot.position.set(0, 1.38, 0.12);
    const daggerGeo = createCrescentDaggerGeo(1.0);
    for (const sx of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.58, 7), cloak);
      arm.position.set(sx * 0.44, -0.14, 0.16);
      arm.rotation.x = -0.65;
      arm.rotation.z = sx * 0.22;
      weaponPivot.add(arm);

      const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.24, 6), bone);
      hilt.position.set(sx * 0.52, -0.32, 0.34);
      hilt.rotation.x = Math.PI * 0.32;
      weaponPivot.add(hilt);

      const blade = new THREE.Mesh(daggerGeo, steel);
      blade.position.set(sx * 0.52, -0.26, 0.42);
      blade.rotation.x = 0.85;
      blade.rotation.y = sx === -1 ? Math.PI - 0.22 : 0.22;
      blade.castShadow = true;
      weaponPivot.add(blade);
    }
    body.add(weaponPivot);

    // Dark floating shadow wisps orbiting the stalker
    const wisps: THREE.Mesh[] = [];
    const wispMat = new THREE.MeshBasicMaterial({ color: 0x3b0f26, transparent: true, opacity: 0.72 });
    for (let i = 0; i < 4; i++) {
      const w = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), wispMat);
      w.scale.set(0.6, 1.8, 0.6);
      body.add(w);
      wisps.push(w);
    }

    animateFn = (t, moving, tele) => {
      body.position.y = moving ? Math.abs(Math.sin(t * 10)) * 0.18 : Math.sin(t * 3.1) * 0.06;
      body.rotation.x = tele ? -0.28 : moving ? 0.26 : 0.06;
      if (weaponPivot) {
        weaponPivot.rotation.x = tele ? -1.45 : Math.sin(t * 4.2) * 0.14;
      }
      wisps.forEach((w, i) => {
        const a = t * (tele ? 4.5 : 2.1) + (i * Math.PI * 2) / wisps.length;
        w.position.set(Math.cos(a) * 0.72, 0.65 + Math.sin(t * 3.4 + i) * 0.42, Math.sin(a) * 0.72);
        w.rotation.y = -a;
      });
    };
  } else if (kind === 'golem') {
    // ─── MASSIVE ASYMMETRICAL RUNIC STONE BEHEMOTH ───
    height = 3.55;
    const stone = trackMat(new THREE.MeshStandardMaterial({ color: 0x525960, roughness: 0.92, metalness: 0.14 }));
    const darkStone = trackMat(new THREE.MeshStandardMaterial({ color: 0x33383d, roughness: 0.95, metalness: 0.18 }));
    const rune = trackMat(new THREE.MeshStandardMaterial({ color: 0xffb347, emissive: 0xff6e14, emissiveIntensity: 1.75, roughness: 0.25 }));

    // Tapered craggy torso core
    const chest = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 0), stone);
    chest.scale.set(1.18, 0.96, 0.78);
    chest.position.y = 1.75;
    chest.castShadow = true;
    body.add(chest);

    // Tapered stone waist pelvis
    const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.48, 0.62, 6), darkStone);
    pelvis.position.y = 1.02;
    pelvis.castShadow = true;
    body.add(pelvis);

    // Glowing cracked amber furnace chest core behind stony ribs
    const furnace = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), rune);
    furnace.position.set(0, 1.78, 0.56);
    body.add(furnace);

    for (const ry of [1.56, 1.78, 2.0]) {
      for (const sx of [-1, 1]) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.11, 0.18), darkStone);
        rib.position.set(sx * 0.34, ry, 0.66);
        rib.rotation.y = sx * -0.25;
        rib.rotation.z = sx * (ry === 2.0 ? -0.2 : 0.15);
        rib.castShadow = true;
        body.add(rib);
      }
    }

    // Asymmetrical jagged shoulder boulders (left towering with monolith crystals!)
    const leftBoulder = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 0), stone);
    leftBoulder.scale.set(1.15, 1.25, 0.95);
    leftBoulder.position.set(-1.05, 2.38, -0.04);
    leftBoulder.rotation.set(0.2, 0.4, 0.32);
    leftBoulder.castShadow = true;
    body.add(leftBoulder);

    for (let i = 0; i < 2; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.85 - i * 0.2, 5), i === 0 ? darkStone : rune);
      spike.position.set(-1.18 + i * 0.26, 3.12 - i * 0.16, -0.08 + i * 0.14);
      spike.rotation.z = 0.25 - i * 0.3;
      body.add(spike);
    }

    const rightBoulder = new THREE.Mesh(new THREE.DodecahedronGeometry(0.56, 0), stone);
    rightBoulder.scale.set(1.12, 0.92, 0.92);
    rightBoulder.position.set(1.02, 2.18, 0.04);
    rightBoulder.rotation.set(-0.2, -0.3, -0.25);
    rightBoulder.castShadow = true;
    body.add(rightBoulder);

    // Recessed carved stone head & glowing rune visor
    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 0), darkStone);
    head.scale.set(1.08, 0.95, 0.95);
    head.position.set(0, 2.7, 0.18);
    head.castShadow = true;
    body.add(head);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.11, 0.16), rune);
    visor.position.set(0, 2.72, 0.56);
    body.add(visor);

    // Articulated giant rocky fists & heavy pillar legs
    weaponPivot = new THREE.Group();
    weaponPivot.position.set(0, 2.15, 0.05);
    for (const sx of [-1, 1]) {
      const armGrp = new THREE.Group();
      armGrp.position.set(sx * 1.25, 0, 0);
      const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.72, 6), stone);
      upperArm.position.y = -0.34;
      upperArm.castShadow = true;
      const elbowRune = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 5, 8), rune);
      elbowRune.rotation.x = Math.PI / 2;
      elbowRune.position.y = -0.7;
      const forearm = new THREE.Mesh(new THREE.DodecahedronGeometry(0.44, 0), stone);
      forearm.scale.set(0.95, 1.38, 1.0);
      forearm.position.set(sx * 0.06, -1.16, 0.12);
      forearm.castShadow = true;
      const knuckleStrip = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 0.14), rune);
      knuckleStrip.position.set(sx * 0.06, -1.48, 0.42);
      armGrp.add(upperArm, elbowRune, forearm, knuckleStrip);
      weaponPivot.add(armGrp);

      // Heavy pillar legs
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.27, 0.55, 6), stone);
      thigh.position.set(sx * 0.5, 0.74, 0);
      thigh.castShadow = true;
      const kneeSlab = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.18), darkStone);
      kneeSlab.position.set(sx * 0.5, 0.52, 0.26);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.46, 0.76), darkStone);
      foot.position.set(sx * 0.52, 0.23, 0.1);
      foot.castShadow = true;
      body.add(thigh, kneeSlab, foot);
    }
    body.add(weaponPivot);

    // 4 floating orbiting rune stone slabs
    const slabs: THREE.Group[] = [];
    for (let i = 0; i < 4; i++) {
      const slabGrp = new THREE.Group();
      const slab = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.78, 0.14), darkStone);
      const glyph = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.48, 0.18), rune);
      slabGrp.add(slab, glyph);
      body.add(slabGrp);
      slabs.push(slabGrp);
    }

    animateFn = (t, moving, tele) => {
      body.position.y = moving ? Math.abs(Math.sin(t * 4.2)) * 0.16 : Math.sin(t * 1.8) * 0.05;
      body.rotation.z = moving ? Math.sin(t * 4.2) * 0.06 : 0;
      if (weaponPivot) {
        weaponPivot.rotation.x = tele ? -1.78 : moving ? Math.sin(t * 4.2) * 0.28 : Math.sin(t * 1.8) * 0.06;
      }
      furnace.scale.setScalar(1 + Math.sin(t * 8) * 0.12);
      slabs.forEach((s, i) => {
        const a = t * (tele ? 3.2 : 1.05) + (i * Math.PI * 2) / 4;
        s.position.set(Math.cos(a) * 1.65, 2.35 + Math.sin(t * 2.5 + i * 1.6) * 0.28, Math.sin(a) * 1.35);
        s.rotation.y = -a + Math.PI * 0.5;
        s.rotation.x = Math.sin(t * 2 + i) * 0.22;
      });
    };
  } else if (kind === 'wisp') {
    // ─── ORNATE CRYSTALLINE ASTROLABE SENTINEL ───
    baseY = 2.9;
    height = 1.9;
    const coreMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 1.8,
        roughness: 0.08,
        metalness: 0.25,
      })
    );
    const goldMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe6b94c, metalness: 0.92, roughness: 0.18 }));
    const cyanMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });

    // Multi-facet diamond eye core
    const outerCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.56, 0), coreMat);
    outerCrystal.scale.set(0.92, 1.18, 0.92);
    outerCrystal.castShadow = true;
    body.add(outerCrystal);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    iris.position.z = 0.36;
    body.add(iris);

    const pupil = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), new THREE.MeshBasicMaterial({ color: 0x082f49 }));
    pupil.scale.set(0.65, 1.35, 0.65);
    pupil.position.z = 0.54;
    body.add(pupil);

    // Nested tilted gilded astrolabe gyro rings with tick studs
    const makeGyro = (rad: number, tube: number, mat: THREE.Material) => {
      const grp = new THREE.Group();
      const ring = new THREE.Mesh(new THREE.TorusGeometry(rad, tube, 8, 32), mat);
      grp.add(ring);
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        const stud = new THREE.Mesh(new THREE.OctahedronGeometry(tube * 2.1, 0), cyanMat);
        stud.position.set(Math.cos(a) * rad, Math.sin(a) * rad, 0);
        grp.add(stud);
      }
      return grp;
    };

    const gyro1 = makeGyro(0.96, 0.048, goldMat);
    const gyro2 = makeGyro(1.18, 0.036, cyanMat);
    gyro2.rotation.x = Math.PI * 0.42;
    const gyro3 = makeGyro(1.38, 0.028, goldMat);
    gyro3.rotation.y = Math.PI * 0.38;
    body.add(gyro1, gyro2, gyro3);

    // 6 orbiting crystalline prism shards
    const shards: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const sh = new THREE.Mesh(new THREE.OctahedronGeometry(0.17, 0), coreMat);
      sh.scale.set(0.48, 1.9, 0.48);
      body.add(sh);
      shards.push(sh);
    }

    animateFn = (t, _m, tele) => {
      body.position.y = baseY + Math.sin(t * 3.1) * 0.35;
      const spd = tele ? 5.8 : 1.9;
      gyro1.rotation.z = t * spd;
      gyro1.rotation.x = Math.sin(t * 1.4) * 0.45;
      gyro2.rotation.y = -t * spd * 0.85;
      gyro2.rotation.z = Math.cos(t * 1.2) * 0.35;
      gyro3.rotation.x = t * spd * 0.65;
      outerCrystal.scale.setScalar(tele ? 1.22 + Math.sin(t * 20) * 0.1 : 1.0);
      const rad = tele ? 1.9 : 1.56;
      shards.forEach((sh, i) => {
        const a = t * (tele ? 4.4 : 1.65) + (i * Math.PI * 2) / 6;
        sh.position.set(Math.cos(a) * rad, Math.sin(t * 3 + i) * 0.32, Math.sin(a) * rad);
        sh.rotation.z = Math.PI / 2;
        sh.rotation.y = -a;
      });
    };
  } else if (kind === 'acolyte') {
    // ─── TALL DRAPED CULTIST MAGE ───
    height = 2.85;
    const robe = trackMat(new THREE.MeshStandardMaterial({ color: 0x2b1445, roughness: 0.72, side: THREE.DoubleSide }));
    const gold = trackMat(new THREE.MeshStandardMaterial({ color: 0xdba93f, metalness: 0.88, roughness: 0.24 }));
    const trim = trackMat(new THREE.MeshStandardMaterial({ color: 0xc084fc, emissive: 0x9333ea, emissiveIntensity: 1.05 }));
    const voidMat = new THREE.MeshBasicMaterial({ color: 0x09040f });

    // Tall layered fluted gown
    const lowerGown = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.72, 1.55, 8), robe);
    lowerGown.position.y = 0.78;
    lowerGown.castShadow = true;
    body.add(lowerGown);

    const hemBand = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.045, 6, 16), gold);
    hemBand.rotation.x = Math.PI / 2;
    hemBand.position.y = 0.14;
    body.add(hemBand);

    // Tapered upper torso robe + front embroidered stole
    const upperRobe = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.26, 0.68, 8), robe);
    upperRobe.position.y = 1.72;
    upperRobe.castShadow = true;
    body.add(upperRobe);

    const stole = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.72, 0.04), gold);
    stole.position.set(0, 1.08, 0.42);
    stole.rotation.x = -0.18;
    body.add(stole);

    const stoleGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), trim);
    stoleGem.scale.set(0.85, 1.2, 0.5);
    stoleGem.position.set(0, 1.62, 0.34);
    body.add(stoleGem);

    // Sweeping gilded high collar fanning behind shoulders
    const collarShape = new THREE.Shape();
    collarShape.moveTo(-0.46, 0);
    collarShape.quadraticCurveTo(-0.62, 0.38, -0.34, 0.58);
    collarShape.lineTo(0, 0.68);
    collarShape.lineTo(0.34, 0.58);
    collarShape.quadraticCurveTo(0.62, 0.38, 0.46, 0);
    collarShape.closePath();
    const collarGeo = new THREE.ExtrudeGeometry(collarShape, {
      depth: 0.045,
      bevelEnabled: true,
      bevelThickness: 0.016,
      bevelSize: 0.012,
      bevelSegments: 1,
    });
    const collar = new THREE.Mesh(collarGeo, gold);
    collar.position.set(0, 1.88, -0.2);
    collar.rotation.x = 0.22;
    collar.castShadow = true;
    body.add(collar);

    // Peaked horned cowl & deep shadow face
    const headGrp = new THREE.Group();
    headGrp.position.set(0, 2.15, 0.04);
    const faceVoid = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 10), voidMat);
    headGrp.add(faceVoid);
    const cowl = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.92, 6), robe);
    cowl.position.set(0, 0.32, -0.08);
    cowl.rotation.x = -0.38;
    cowl.castShadow = true;
    headGrp.add(cowl);
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), new THREE.MeshBasicMaterial({ color: 0xf0abfc }));
      eye.position.set(sx * 0.078, 0.03, 0.19);
      headGrp.add(eye);
      const horn = new THREE.Mesh(
        createCurvedHornGeo(
          [
            new THREE.Vector3(sx * 0.2, 0.16, 0.06),
            new THREE.Vector3(sx * 0.36, 0.44, -0.02),
            new THREE.Vector3(sx * 0.28, 0.72, -0.14),
          ],
          0.048
        ),
        gold
      );
      headGrp.add(horn);
    }
    body.add(headGrp);

    // Ornate ringed cultist staff with suspended violet sigil orb
    weaponPivot = new THREE.Group();
    weaponPivot.position.set(0.68, 1.2, 0.2);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.034, 2.35, 8), gold);
    shaft.position.y = 0.22;
    shaft.castShadow = true;
    weaponPivot.add(shaft);

    const cradle = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.038, 8, 16, Math.PI * 1.45), gold);
    cradle.position.y = 1.56;
    cradle.rotation.z = -Math.PI * 0.22;
    weaponPivot.add(cradle);

    const staffRing = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.022, 6, 22), new THREE.MeshBasicMaterial({ color: 0xe879f9 }));
    staffRing.position.y = 1.62;
    weaponPivot.add(staffRing);

    const sigilOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), new THREE.MeshBasicMaterial({ color: 0xf5d0fe }));
    sigilOrb.position.y = 1.62;
    weaponPivot.add(sigilOrb);

    body.add(weaponPivot);

    animateFn = (t, _m, tele) => {
      body.position.y = Math.sin(t * 2.5) * 0.12;
      staffRing.rotation.y = t * (tele ? 6 : 2.5);
      staffRing.rotation.x = Math.sin(t * 1.8) * 0.4;
      sigilOrb.rotation.y = -t * 3;
      sigilOrb.scale.setScalar(tele ? 1.35 + Math.sin(t * 18) * 0.12 : 1.0);
      if (weaponPivot) weaponPivot.rotation.z = tele ? 0.55 : Math.sin(t * 2) * 0.08;
    };
  } else if (kind === 'boss_warden') {
    // ─── VARNOK: COLOSSAL HORNED DREAD-KNIGHT ───
    height = 5.5;
    const iron = trackMat(new THREE.MeshStandardMaterial({ color: 0x262229, metalness: 0.86, roughness: 0.3 }));
    const gold = trackMat(new THREE.MeshStandardMaterial({ color: 0xd99b26, metalness: 0.92, roughness: 0.2 }));
    const capeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.78, side: THREE.DoubleSide }));
    const fire = new THREE.MeshBasicMaterial({ color: 0xff5a1f });
    const moltenCore = new THREE.MeshBasicMaterial({ color: 0xffb703 });

    // Wide tapered dread breastplate
    const torsoShape = new THREE.Shape();
    torsoShape.moveTo(-0.78, 0);
    torsoShape.lineTo(0.78, 0);
    torsoShape.lineTo(1.25, 1.45);
    torsoShape.lineTo(0.92, 2.05);
    torsoShape.lineTo(-0.92, 2.05);
    torsoShape.lineTo(-1.25, 1.45);
    torsoShape.closePath();
    const torsoGeo = new THREE.ExtrudeGeometry(torsoShape, {
      depth: 1.02,
      bevelEnabled: true,
      bevelThickness: 0.16,
      bevelSize: 0.08,
      bevelSegments: 2,
    });
    torsoGeo.translate(0, 0, -0.51);
    const torso = new THREE.Mesh(torsoGeo, iron);
    torso.position.y = 1.55;
    torso.castShadow = true;
    body.add(torso);

    // Molten furnace chest cage behind curved iron ribs
    const furnace = new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 10), fire);
    furnace.position.set(0, 2.55, 0.42);
    body.add(furnace);
    const furnaceInner = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), moltenCore);
    furnaceInner.position.set(0, 2.55, 0.56);
    body.add(furnaceInner);

    for (let i = -2; i <= 2; i++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.96, 0.14), iron);
      rib.position.set(i * 0.18, 2.55, 0.72 + (2 - Math.abs(i)) * 0.04);
      rib.castShadow = true;
      body.add(rib);
    }

    // Colossal horned dread-helm with crown spikes
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.54, 0.92, 7), iron);
    head.position.set(0, 4.02, 0.08);
    head.castShadow = true;
    body.add(head);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.14), moltenCore);
    visor.position.set(0, 4.04, 0.54);
    body.add(visor);

    // Crown spikes
    for (let i = -2; i <= 2; i++) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.58 - Math.abs(i) * 0.08, 4), gold);
      sp.position.set(i * 0.2, 4.68, 0.34);
      sp.rotation.x = 0.22;
      body.add(sp);
    }

    // Giant sweeping curved dread horns + layered armored pauldrons
    for (const sx of [-1, 1]) {
      const horn = new THREE.Mesh(
        createCurvedHornGeo(
          [
            new THREE.Vector3(sx * 0.44, 4.22, 0.08),
            new THREE.Vector3(sx * 1.15, 4.62, 0.12),
            new THREE.Vector3(sx * 1.48, 5.38, 0.34),
          ],
          0.19
        ),
        gold
      );
      body.add(horn);

      // 2-tier heavy pauldron
      const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.76, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), iron);
      pauldron.scale.set(1.15, 0.95, 1.05);
      pauldron.position.set(sx * 1.46, 3.38, 0);
      pauldron.rotation.z = -sx * 0.38;
      pauldron.castShadow = true;
      body.add(pauldron);

      const pRim = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.08, 6, 16), gold);
      pRim.rotation.x = Math.PI / 2;
      pRim.rotation.y = sx * 0.38;
      pRim.position.set(sx * 1.52, 3.12, 0);
      body.add(pRim);

      const pSpike = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.72, 5), gold);
      pSpike.position.set(sx * 1.88, 3.85, 0);
      pSpike.rotation.z = -sx * 0.75;
      body.add(pSpike);

      // Heavy armored pillar legs with knee guards
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.34, 1.42, 7), iron);
      leg.position.set(sx * 0.56, 0.85, 0);
      leg.castShadow = true;
      const knee = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), gold);
      knee.scale.set(0.9, 1.1, 0.7);
      knee.position.set(sx * 0.56, 0.98, 0.34);
      const sabaton = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.36, 0.94), iron);
      sabaton.position.set(sx * 0.58, 0.18, 0.14);
      sabaton.castShadow = true;
      body.add(leg, knee, sabaton);
    }

    // Tattered crimson war cape trailing behind broad shoulders
    const capeSegs: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const seg = new THREE.Mesh(createTatteredPanelGeo(2.0 + i * 0.25, 2.25 + i * 0.3, 0.95), capeMat);
      seg.position.set(0, 3.45 - i * 0.72, -0.78 - i * 0.12);
      seg.castShadow = true;
      body.add(seg);
      capeSegs.push(seg);
    }

    // Giant sweeping double-headed runic battleaxe
    weaponPivot = new THREE.Group();
    weaponPivot.position.set(1.75, 2.85, 0.32);
    const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 4.9, 8), iron);
    haft.position.y = 0.7;
    haft.castShadow = true;
    weaponPivot.add(haft);

    const spearTip = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.95, 4), gold);
    spearTip.position.y = 3.55;
    weaponPivot.add(spearTip);

    const axeGeoR = createAxeHeadGeo(1);
    const axeGeoL = createAxeHeadGeo(-1);
    const headR = new THREE.Mesh(axeGeoR, iron);
    headR.position.set(0.05, 2.45, 0);
    headR.castShadow = true;
    const headL = new THREE.Mesh(axeGeoL, iron);
    headL.position.set(-0.05, 2.45, 0);
    headL.castShadow = true;
    const edgeGlowR = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.048, 6, 14, Math.PI * 0.56), fire);
    edgeGlowR.position.set(0.36, 2.45, 0);
    edgeGlowR.rotation.z = -Math.PI * 0.28;
    const edgeGlowL = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.048, 6, 14, Math.PI * 0.56), fire);
    edgeGlowL.position.set(-0.36, 2.45, 0);
    edgeGlowL.rotation.z = Math.PI * 0.72;
    weaponPivot.add(headR, headL, edgeGlowR, edgeGlowL);
    body.add(weaponPivot);

    animateFn = (t, moving, tele) => {
      body.position.y = moving ? Math.abs(Math.sin(t * 4.5)) * 0.22 : Math.sin(t * 1.8) * 0.08;
      if (weaponPivot) weaponPivot.rotation.x = tele ? -1.85 : Math.sin(t * 2) * 0.14;
      furnace.scale.setScalar(1 + Math.sin(t * 10) * 0.12);
      furnaceInner.rotation.y = t * 2.5;
      capeSegs.forEach((s, i) => {
        s.rotation.x = 0.18 + i * 0.08 + Math.sin(t * 3.5 - i * 0.7) * 0.09 + (moving ? 0.28 : 0);
      });
    };
  } else if (kind === 'boss_weaver') {
    // ─── SYLVARA: MAJESTIC TEMPEST ARCHMAGE ───
    baseY = 2.4;
    height = 4.4;
    const jade = trackMat(new THREE.MeshStandardMaterial({ color: 0x0b5247, roughness: 0.4, metalness: 0.35, side: THREE.DoubleSide }));
    const gold = trackMat(new THREE.MeshStandardMaterial({ color: 0xe6be5c, metalness: 0.9, roughness: 0.2 }));
    const glow = trackMat(new THREE.MeshStandardMaterial({ color: 0x5efcb0, emissive: 0x10b981, emissiveIntensity: 1.5, roughness: 0.18 }));
    const wingMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x10b981,
      emissiveIntensity: 0.75,
      transparent: true,
      opacity: 0.72,
      roughness: 0.1,
      side: THREE.DoubleSide,
    });

    // Core dark jade inner gown
    const innerDress = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.7, 10), jade);
    innerDress.position.y = 1.35;
    innerDress.castShadow = true;
    body.add(innerDress);

    // Layered flared emerald-gold lotus skirt (8 overlapping petal plates)
    const petalShape = new THREE.Shape();
    petalShape.moveTo(-0.34, 0);
    petalShape.quadraticCurveTo(-0.52, -1.1, 0, -1.95);
    petalShape.quadraticCurveTo(0.52, -1.1, 0.34, 0);
    petalShape.closePath();
    const petalGeo = new THREE.ExtrudeGeometry(petalShape, {
      depth: 0.04,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.012,
      bevelSegments: 1,
    });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const petal = new THREE.Mesh(petalGeo, i % 2 === 0 ? jade : gold);
      petal.position.set(Math.sin(a) * 0.42, 2.38, Math.cos(a) * 0.42);
      petal.rotation.y = a;
      petal.rotation.x = -0.52;
      petal.castShadow = true;
      body.add(petal);
    }

    // Slender armored jade & gold torso + glowing emerald heart
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.38, 1.15, 8), jade);
    torso.position.y = 2.86;
    body.add(torso);
    const heart = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), glow);
    heart.scale.set(0.85, 1.25, 0.6);
    heart.position.set(0, 2.94, 0.44);
    body.add(heart);

    // Serene masked head + sweeping gilded crescent headdress
    const head = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 1), gold);
    head.position.y = 3.82;
    body.add(head);
    const crescent = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.06, 8, 18, Math.PI * 1.15), glow);
    crescent.position.set(0, 4.18, 0);
    crescent.rotation.z = Math.PI * 0.92;
    body.add(crescent);

    // Sweeping crystalline wing-sails
    const wingGeo = createWingBladeGeo(2.85, 1.35, 0.06);
    const wings: THREE.Mesh[] = [];
    for (const sx of [-1, 1]) {
      for (let tier = 0; tier < 2; tier++) {
        const w = new THREE.Mesh(wingGeo, wingMat);
        w.position.set(sx * 0.38, 3.25 - tier * 0.55, -0.35);
        w.scale.set(sx * (1 - tier * 0.22), 1 - tier * 0.18, 1);
        w.rotation.y = sx * -0.45;
        w.rotation.z = sx * (0.28 - tier * 0.38);
        body.add(w);
        wings.push(w);
      }
    }

    // Aura halo (kept as MeshBasicMaterial so engine can tint if needed)
    const crown = new THREE.Mesh(
      new THREE.TorusGeometry(1.55, 0.075, 8, 32),
      new THREE.MeshBasicMaterial({ color: 0x7dd3fc })
    );
    crown.position.y = 3.45;
    crown.rotation.x = 0.35;
    body.add(crown);
    auraMesh = crown;

    // Levitating halo of 8 crackling storm spears
    const spears: THREE.Group[] = [];
    for (let i = 0; i < 8; i++) {
      const spGrp = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.03, 1.3, 6), gold);
      const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), glow);
      tip.scale.set(0.65, 2.2, 0.65);
      tip.position.y = 0.72;
      spGrp.add(shaft, tip);
      body.add(spGrp);
      spears.push(spGrp);
    }

    animateFn = (t, _m, tele) => {
      body.position.y = baseY + Math.sin(t * 2.4) * 0.42;
      body.rotation.y = Math.sin(t * 0.9) * 0.3;
      crown.rotation.z = t * (tele ? 4.5 : 1.4);
      const sRad = tele ? 2.45 : 2.15;
      spears.forEach((sp, i) => {
        const a = t * (tele ? 3.2 : 1.15) + (i * Math.PI * 2) / 8;
        sp.position.set(Math.cos(a) * sRad, 3.15 + Math.sin(t * 3 + i) * 0.25, Math.sin(a) * sRad);
        sp.rotation.x = tele ? 1.15 : 0.25;
        sp.rotation.y = -a;
      });
      wings.forEach((w, idx) => {
        const sx = idx < 2 ? -1 : 1;
        w.rotation.y = sx * (-0.42 + Math.sin(t * 2.4 + idx) * 0.14);
      });
    };
  } else {
    // ─── MALAKOR: DARK SERAPHIC SOVEREIGN (boss_sovereign) ───
    baseY = 1.1;
    height = 5.6;
    const obs = trackMat(new THREE.MeshStandardMaterial({ color: 0x16101f, metalness: 0.88, roughness: 0.2 }));
    const gold = trackMat(new THREE.MeshStandardMaterial({ color: 0xdcb14d, metalness: 0.92, roughness: 0.18 }));
    const accent = trackMat(new THREE.MeshStandardMaterial({ color: 0xff4d6d, emissive: 0xff2a5f, emissiveIntensity: 1.5, roughness: 0.25 }));

    // Sculpted regal obsidian armor torso
    const torsoShape = new THREE.Shape();
    torsoShape.moveTo(-0.62, 0);
    torsoShape.lineTo(0.62, 0);
    torsoShape.lineTo(1.12, 1.5);
    torsoShape.lineTo(0.75, 2.08);
    torsoShape.lineTo(-0.75, 2.08);
    torsoShape.lineTo(-1.12, 1.5);
    torsoShape.closePath();
    const torsoGeo = new THREE.ExtrudeGeometry(torsoShape, {
      depth: 0.82,
      bevelEnabled: true,
      bevelThickness: 0.14,
      bevelSize: 0.08,
      bevelSegments: 2,
    });
    torsoGeo.translate(0, 0, -0.41);
    const torso = new THREE.Mesh(torsoGeo, obs);
    torso.position.y = 1.45;
    torso.castShadow = true;
    body.add(torso);

    // Chest sigil core
    const chestSigil = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), accent);
    chestSigil.scale.set(0.85, 1.35, 0.55);
    chestSigil.position.set(0, 2.7, 0.52);
    body.add(chestSigil);

    // Flared war-kilt tassets trailing below waist
    const kiltGeo = createTatteredPanelGeo(0.56, 0.72, 1.45);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const plate = new THREE.Mesh(kiltGeo, i % 2 === 0 ? obs : gold);
      plate.position.set(Math.sin(a) * 0.56, 1.52, Math.cos(a) * 0.42);
      plate.rotation.y = a;
      plate.rotation.x = -0.22;
      plate.castShadow = true;
      body.add(plate);
    }

    // Crowned starlight mask + floating celestial crown
    const helm = new THREE.Mesh(new THREE.OctahedronGeometry(0.58, 1), obs);
    helm.scale.set(0.95, 1.15, 1.0);
    helm.position.y = 4.08;
    helm.castShadow = true;
    body.add(helm);

    const starlightMask = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 0.16), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    starlightMask.position.set(0, 4.06, 0.48);
    body.add(starlightMask);

    const visorSlit = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.2), accent);
    visorSlit.position.set(0, 4.08, 0.52);
    body.add(visorSlit);

    // Floating spiked celestial crown
    const crownGrp = new THREE.Group();
    crownGrp.position.y = 4.82;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.085, i === 0 ? 0.78 : 0.52, 4), gold);
      sp.position.set(Math.sin(a) * 0.56, 0, Math.cos(a) * 0.56);
      sp.rotation.x = -Math.cos(a) * 0.22;
      sp.rotation.z = Math.sin(a) * 0.22;
      crownGrp.add(sp);
    }
    body.add(crownGrp);

    // 6 sculpted floating obsidian wing-blades framing his torso
    const wingBladeMeshes: THREE.Group[] = [];
    const wingSpecs = [
      { y: 3.55, len: 3.25, wid: 0.92, zAng: 0.58 },
      { y: 2.85, len: 2.85, wid: 0.78, zAng: 0.18 },
      { y: 2.15, len: 2.25, wid: 0.64, zAng: -0.26 },
    ];
    for (const sx of [-1, 1]) {
      wingSpecs.forEach((ws, tier) => {
        const wGrp = new THREE.Group();
        wGrp.position.set(sx * 0.95, ws.y, -0.52 - tier * 0.08);
        const blade = new THREE.Mesh(createWingBladeGeo(ws.len, ws.wid, 0.08), obs);
        if (sx === -1) blade.rotation.y = Math.PI;
        blade.castShadow = true;
        const rim = new THREE.Mesh(new THREE.BoxGeometry(ws.len * 0.78, 0.06, 0.11), accent);
        rim.position.set(sx * ws.len * 0.44, 0.06, 0);
        rim.rotation.z = sx * 0.14;
        wGrp.add(blade, rim);
        wGrp.rotation.z = sx * ws.zAng;
        wGrp.rotation.y = sx * -0.28;
        body.add(wGrp);
        wingBladeMeshes.push(wGrp);
      });
    }

    // Radiant rotating halo ring (auraMesh MUST remain MeshBasicMaterial for dynamic stance color shift!)
    auraMesh = new THREE.Mesh(
      new THREE.TorusGeometry(2.35, 0.11, 8, 36),
      new THREE.MeshBasicMaterial({ color: 0xfcd34d })
    );
    auraMesh.position.set(0, 3.0, -0.55);
    body.add(auraMesh);

    const innerHaloRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.92, 0.045, 6, 32),
      gold
    );
    innerHaloRing.position.set(0, 3.0, -0.55);
    body.add(innerHaloRing);

    // Towering jagged runic greatsword
    weaponPivot = new THREE.Group();
    weaponPivot.position.set(1.62, 2.65, 0.36);
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.15, 8), gold);
    hilt.position.y = -0.35;
    weaponPivot.add(hilt);

    const crossguard = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.22, 0.28), gold);
    crossguard.position.y = 0.22;
    weaponPivot.add(crossguard);

    const swordBlade = new THREE.Mesh(createJaggedGreatswordGeo(), obs);
    swordBlade.position.y = 0.26;
    swordBlade.castShadow = true;
    weaponPivot.add(swordBlade);

    const swordSpine = new THREE.Mesh(new THREE.BoxGeometry(0.11, 3.6, 0.14), accent);
    swordSpine.position.y = 2.15;
    weaponPivot.add(swordSpine);
    body.add(weaponPivot);

    animateFn = (t, _m, tele) => {
      body.position.y = baseY + Math.sin(t * 2.2) * 0.36;
      crownGrp.rotation.y = t * 0.9;
      if (auraMesh) auraMesh.rotation.z = t * (tele ? 4.4 : 1.15);
      innerHaloRing.rotation.z = -t * (tele ? 3.2 : 0.85);
      if (weaponPivot) weaponPivot.rotation.x = tele ? -1.85 : Math.sin(t * 2.2) * 0.22;
      wingBladeMeshes.forEach((wg, idx) => {
        const sx = idx < 3 ? -1 : 1;
        const tier = idx % 3;
        const flare = tele ? -0.55 : -0.25 + Math.sin(t * 2.3 + tier * 0.7) * 0.12;
        wg.rotation.y = sx * flare;
      });
    };
  }

  // Soft grounded contact shadow disc so every enemy pops cleanly off the stone floor
  const shadowRad = kind.startsWith('boss_') ? 4.8 : kind === 'golem' ? 3.1 : 1.9;
  const shadowDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(shadowRad, shadowRad),
    new THREE.MeshBasicMaterial({
      map: getSoftShadowTex(),
      transparent: true,
      opacity: baseY > 0.5 ? 0.52 : 0.78,
      depthWrite: false,
    })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.04;
  root.add(shadowDisc);

  // Telegraph danger ring on ground (razor-clear crimson pulse during wind-up!)
  const ringRad = kind.startsWith('boss_') ? 3.2 : kind === 'golem' ? 2.1 : 1.45;
  const telegraphRing = new THREE.Mesh(
    new THREE.RingGeometry(ringRad * 0.78, ringRad, 36),
    new THREE.MeshBasicMaterial({
      color: 0xff2d44,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  telegraphRing.rotation.x = -Math.PI / 2;
  telegraphRing.position.y = 0.08;
  root.add(telegraphRing);

  // Runic Shield Dome (visible on shielded acolytes / bosses)
  const shieldRad = kind.startsWith('boss_') ? 2.8 : 1.65;
  const shieldDome = new THREE.Mesh(
    new THREE.SphereGeometry(shieldRad, 18, 14),
    new THREE.MeshBasicMaterial({
      color: 0xc084fc,
      wireframe: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  shieldDome.position.y = height * 0.5;
  root.add(shieldDome);

  // Freeze ice block overlay
  const freezeBlock = new THREE.Mesh(
    new THREE.BoxGeometry(ringRad * 1.15, height * 0.95, ringRad * 1.15),
    new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.0,
      roughness: 0.08,
      metalness: 0.2,
    })
  );
  freezeBlock.position.y = height * 0.48;
  root.add(freezeBlock);

  const impulseState = {
    scaleX: 1,
    scaleY: 1,
    scaleZ: 1,
    rotX: 0,
    rotY: 0,
    rotZ: 0,
    posX: 0,
    posY: 0,
    posZ: 0,
  };
  let impulseAnim: anime.AnimeTimelineInstance | null = null;
  let disposed = false;
  let isDying = false;

  const syncImpulse = () => {
    if (disposed) return;
    impulseGroup.scale.set(impulseState.scaleX, impulseState.scaleY, impulseState.scaleZ);
    impulseGroup.rotation.set(impulseState.rotX, impulseState.rotY, impulseState.rotZ);
    impulseGroup.position.set(impulseState.posX, impulseState.posY, impulseState.posZ);
  };

  const playSpawnPop = () => {
    if (disposed || isDying) return;
    impulseAnim?.pause();
    anime.remove(impulseState);
    impulseState.scaleX = 0.08;
    impulseState.scaleY = 0.08;
    impulseState.scaleZ = 0.08;
    impulseState.posX = 0;
    impulseState.posY = -0.35;
    impulseState.posZ = 0;
    impulseState.rotX = 0;
    impulseState.rotY = 0;
    impulseState.rotZ = 0;
    syncImpulse();
    impulseAnim = anime.timeline({ autoplay: true }).add({
      targets: impulseState,
      scaleX: 1,
      scaleY: 1,
      scaleZ: 1,
      posY: 0,
      duration: 580,
      easing: 'easeOutElastic(1, 0.55)',
      update: syncImpulse,
    });
  };

  const playHitRecoil = (strength = 1, hitStyle: EnemyHitStyle = 'front') => {
    if (disposed || isDying) return;
    const s = Math.max(0.5, Math.min(1.6, strength));
    impulseAnim?.pause();
    anime.remove(impulseState);

    let peak: anime.AnimeAnimParams;
    if (hitStyle === 'overhead') {
      // Crushed downward into the stone by cleave / execute / slam!
      peak = {
        scaleX: 1 + 0.34 * s,
        scaleY: Math.max(0.52, 1 - 0.38 * s),
        scaleZ: 1 + 0.28 * s,
        rotX: 0.28 * s,
        rotY: 0,
        rotZ: (Math.random() > 0.5 ? 1 : -1) * 0.08 * s,
        posX: 0,
        posY: -0.26 * s,
        posZ: -0.22 * s,
      };
    } else if (hitStyle === 'left' || hitStyle === 'right') {
      // Whipped cleanly sideways along the incoming blade arc!
      const dir = hitStyle === 'left' ? -1 : 1;
      peak = {
        scaleX: 1 + 0.2 * s,
        scaleY: Math.max(0.76, 1 - 0.16 * s),
        scaleZ: 1 + 0.16 * s,
        rotX: -0.22 * s,
        rotY: -dir * 0.54 * s,
        rotZ: -dir * 0.32 * s,
        posX: dir * 0.44 * s,
        posY: 0.06 * s,
        posZ: -0.34 * s,
      };
    } else {
      // Snapped straight back by thrust / kick / palm / gunshot!
      peak = {
        scaleX: 1 + 0.22 * s,
        scaleY: Math.max(0.7, 1 - 0.2 * s),
        scaleZ: 1 + 0.22 * s,
        rotX: -0.44 * s,
        rotY: 0,
        rotZ: (Math.random() > 0.5 ? 1 : -1) * 0.14 * s,
        posX: 0,
        posY: 0.04 * s,
        posZ: -0.62 * s,
      };
    }

    impulseAnim = anime.timeline({ autoplay: true })
      .add({
        targets: impulseState,
        ...peak,
        duration: 85,
        easing: 'easeOutQuad',
        update: syncImpulse,
      })
      .add({
        targets: impulseState,
        scaleX: 1,
        scaleY: 1,
        scaleZ: 1,
        rotX: 0,
        rotY: 0,
        rotZ: 0,
        posX: 0,
        posZ: 0,
        posY: 0,
        duration: hitStyle === 'overhead' ? 420 : 360,
        easing: 'easeOutElastic(1, 0.5)',
        update: syncImpulse,
      });
  };

  const playAttackSnap = () => {
    if (disposed || isDying) return;
    impulseAnim?.pause();
    anime.remove(impulseState);
    impulseAnim = anime.timeline({ autoplay: true })
      .add({
        targets: impulseState,
        scaleX: 0.9,
        scaleY: 1.14,
        scaleZ: 1.24,
        rotX: 0.36,
        rotY: 0,
        posX: 0,
        posZ: 0.65,
        duration: 120,
        easing: 'easeOutExpo',
        update: syncImpulse,
      })
      .add({
        targets: impulseState,
        scaleX: 1,
        scaleY: 1,
        scaleZ: 1,
        rotX: 0,
        rotY: 0,
        rotZ: 0,
        posX: 0,
        posZ: 0,
        posY: 0,
        duration: 340,
        easing: 'easeOutElastic(1, 0.6)',
        update: syncImpulse,
      });
  };

  const playDeathDissolve = (onDone?: () => void, isBoss = false) => {
    if (disposed) return;
    isDying = true;
    const side = Math.random() > 0.5 ? 1 : -1;
    const tScale = isBoss ? 1.48 : 1.0;
    impulseAnim?.pause();
    anime.remove(impulseState);
    // 3-beat dramatic defeat: hit-stagger recoil -> heavy tumble fall -> ash/shadow dissolve shrink
    impulseAnim = anime.timeline({
      autoplay: true,
      complete: () => {
        if (!disposed) onDone?.();
      },
    })
      .add({
        targets: impulseState,
        scaleX: 1.18,
        scaleY: 0.84,
        scaleZ: 1.18,
        rotX: -0.52,
        rotY: side * 0.48,
        rotZ: side * 0.26,
        posX: side * 0.22,
        posY: 0.34,
        posZ: -0.68,
        duration: Math.round(150 * tScale),
        easing: 'easeOutQuad',
        update: syncImpulse,
      })
      .add({
        targets: impulseState,
        scaleX: 1.06,
        scaleY: 0.72,
        scaleZ: 1.02,
        rotX: -1.18,
        rotY: side * 1.15,
        rotZ: side * 0.48,
        posX: side * 0.28,
        posY: -0.32,
        posZ: -1.05,
        duration: Math.round(240 * tScale),
        easing: 'easeInQuad',
        update: syncImpulse,
      })
      .add({
        targets: impulseState,
        scaleX: 0.01,
        scaleY: 0.01,
        scaleZ: 0.01,
        rotX: -1.42,
        rotY: side * Math.PI * 1.45,
        rotZ: side * 0.55,
        posX: side * 0.16,
        posY: -0.78,
        posZ: -1.25,
        duration: Math.round(360 * tScale),
        easing: 'easeInBack(1.2)',
        update: syncImpulse,
      });
  };

  const playStaggerBreak = () => {
    if (disposed || isDying) return;
    impulseAnim?.pause();
    anime.remove(impulseState);
    impulseAnim = anime.timeline({ autoplay: true })
      .add({
        targets: impulseState,
        posX: 0.34,
        posZ: -0.28,
        rotX: -0.22,
        rotY: 0,
        rotZ: -0.22,
        scaleX: 1.24,
        scaleY: 0.68,
        scaleZ: 1.2,
        duration: 60,
        easing: 'easeOutQuad',
        update: syncImpulse,
      })
      .add({
        targets: impulseState,
        posX: -0.32,
        posZ: -0.36,
        rotX: -0.28,
        rotZ: 0.24,
        scaleX: 1.28,
        scaleY: 0.62,
        scaleZ: 1.22,
        duration: 65,
        easing: 'easeInOutQuad',
        update: syncImpulse,
      })
      .add({
        targets: impulseState,
        posX: 0.24,
        posZ: -0.22,
        rotX: -0.2,
        rotZ: -0.18,
        scaleX: 1.18,
        scaleY: 0.72,
        scaleZ: 1.14,
        duration: 65,
        easing: 'easeInOutQuad',
        update: syncImpulse,
      })
      .add({
        targets: impulseState,
        posX: -0.14,
        posZ: -0.12,
        rotX: -0.12,
        rotZ: 0.12,
        scaleX: 1.1,
        scaleY: 0.82,
        scaleZ: 1.08,
        duration: 70,
        easing: 'easeInOutQuad',
        update: syncImpulse,
      })
      .add({
        targets: impulseState,
        posX: 0,
        posY: 0,
        posZ: 0,
        rotX: 0,
        rotY: 0,
        rotZ: 0,
        scaleX: 1,
        scaleY: 1,
        scaleZ: 1,
        duration: 300,
        easing: 'easeOutElastic(1, 0.48)',
        update: syncImpulse,
      });
  };

  const playBossPhaseBurst = () => {
    if (disposed || isDying) return;
    impulseAnim?.pause();
    anime.remove(impulseState);
    impulseAnim = anime.timeline({ autoplay: true })
      .add({
        targets: impulseState,
        posX: 0,
        posY: -0.18,
        posZ: 0,
        rotX: 0.12,
        rotY: 0,
        rotZ: 0,
        scaleX: 1.08,
        scaleY: 0.88,
        scaleZ: 1.08,
        duration: 110,
        easing: 'easeInQuad',
        update: syncImpulse,
      })
      .add({
        targets: impulseState,
        posY: 0.78,
        posZ: 0.15,
        rotX: -0.18,
        scaleX: 1.22,
        scaleY: 1.22,
        scaleZ: 1.22,
        duration: 190,
        easing: 'easeOutExpo',
        update: syncImpulse,
      })
      .add({
        targets: impulseState,
        posX: 0,
        posY: 0,
        posZ: 0,
        rotX: 0,
        rotY: 0,
        rotZ: 0,
        scaleX: 1,
        scaleY: 1,
        scaleZ: 1,
        duration: 380,
        easing: 'easeOutElastic(1, 0.56)',
        update: syncImpulse,
      });
  };

  const updateAnim: EnemyVisual['updateAnim'] = (
    time,
    isMoving,
    isTelegraph,
    hpRatio,
    isStunned = false,
    isFrozen = false
  ) => {
    if (disposed) return;
    if (isFrozen) {
      body.position.x = Math.sin(time * 42) * 0.032;
      body.rotation.z = Math.sin(time * 36) * 0.022;
      return;
    }
    body.position.x = 0;
    body.rotation.x = 0;
    body.rotation.z = 0;
    animateFn(
      isStunned ? time * 0.45 : time,
      isStunned ? false : isMoving,
      isStunned ? false : isTelegraph,
      hpRatio
    );
    if (isStunned) {
      body.position.x = Math.sin(time * 6.5) * 0.055;
      body.rotation.z += Math.sin(time * 7.8) * 0.11;
      body.rotation.x += Math.sin(time * 5.2) * 0.055;
    }
  };

  const dispose = () => {
    disposed = true;
    impulseAnim?.pause();
    impulseAnim = null;
    anime.remove(impulseState);
  };

  return {
    root,
    body,
    telegraphRing,
    shieldDome,
    freezeBlock,
    auraMesh,
    weaponPivot,
    baseY,
    height,
    hitFlashMats,
    hitFlashBaseEmissive,
    updateAnim,
    playSpawnPop,
    playHitRecoil,
    playAttackSnap,
    playDeathDissolve,
    playStaggerBreak,
    playBossPhaseBurst,
    dispose,
  };
}
