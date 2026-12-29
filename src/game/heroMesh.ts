import * as THREE from 'three';
import anime from 'animejs';
import { ActiveWeapon, MoveStance } from './types';
import { HeroOrigin } from './story';
import { createBrushedMetalTexture, createMetallicFlakeMaps, createRuneCircleTexture } from './textures';
import { createFresnelRimMaterial } from './shaders';

interface HeroAnimPose {
  weight: number;
  bodyY: number;
  bodyZ: number;
  bodyRotX: number;
  bodyRotY: number;
  bodyRotZ: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  headRotX: number;
  headRotY: number;
  lArmX: number;
  lArmY: number;
  lArmZ: number;
  rArmX: number;
  rArmY: number;
  rArmZ: number;
  lLegX: number;
  lLegZ: number;
  rLegX: number;
  rLegZ: number;
  swordExtraX: number;
  swordExtraZ: number;
  pistolRecoil: number;
  capeBoost: number;
}

function createNeutralPose(): HeroAnimPose {
  return {
    weight: 0,
    bodyY: 0,
    bodyZ: 0,
    bodyRotX: 0,
    bodyRotY: 0,
    bodyRotZ: 0,
    scaleX: 1,
    scaleY: 1,
    scaleZ: 1,
    headRotX: 0,
    headRotY: 0,
    lArmX: 0,
    lArmY: 0,
    lArmZ: 0.12,
    rArmX: 0,
    rArmY: 0,
    rArmZ: -0.12,
    lLegX: 0,
    lLegZ: 0,
    rLegX: 0,
    rLegZ: 0,
    swordExtraX: 0,
    swordExtraZ: 0,
    pistolRecoil: 0,
    capeBoost: 0,
  };
}

export type HeroAnimAction =
  | 'none'
  | 'draw'
  | 'slash'
  | 'slash_alt'
  | 'cleave'
  | 'thrust'
  | 'whirlwind'
  | 'tempest'
  | 'execute'
  | 'slam'
  | 'parry'
  | 'jab'
  | 'flurry'
  | 'sweep'
  | 'kick'
  | 'dragon_kick'
  | 'roundhouse'
  | 'uppercut'
  | 'palm'
  | 'block'
  | 'cast'
  | 'shoot'
  | 'snipe'
  | 'railgun'
  | 'grapple'
  | 'dodge'
  | 'backflip'
  | 'side_dodge_left'
  | 'side_dodge_right'
  | 'shadow_step';

function createSoftShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  g.addColorStop(0, 'rgba(0,0,0,0.68)');
  g.addColorStop(0.5, 'rgba(0,0,0,0.34)');
  g.addColorStop(0.82, 'rgba(0,0,0,0.10)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGrimoirePageTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fdf3d7';
  ctx.fillRect(0, 0, 128, 192);
  // Subtle aged parchment border
  ctx.strokeStyle = 'rgba(139, 92, 246, 0.55)';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 112, 176);
  // Glowing sigil glyph + script lines
  ctx.strokeStyle = '#9333ea';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(64, 58, 22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(64, 34);
  ctx.lineTo(84, 72);
  ctx.lineTo(44, 72);
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = 'rgba(88, 28, 135, 0.72)';
  for (let i = 0; i < 6; i++) {
    const y = 98 + i * 13;
    ctx.fillRect(20, y, i === 5 ? 58 : 88, 3.5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Tapered extruded trapezoid cape panel with optional subtle bottom curve */
function createCapeSegmentGeo(topW: number, botW: number, h: number, thickness = 0.03): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-topW * 0.5, 0);
  s.lineTo(topW * 0.5, 0);
  s.lineTo(botW * 0.5, -h);
  s.quadraticCurveTo(0, -h - 0.045, -botW * 0.5, -h);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 1,
    curveSegments: 6,
  });
  geo.translate(0, 0, -thickness * 0.5);
  return geo;
}

/** Custom forged diamond-cross-section tapered greatsword blade */
function createForgedBladeGeo(length: number, baseW: number, midW: number, ridgeZ: number): THREE.BufferGeometry {
  const y0 = 0;
  const y1 = length * 0.72;
  const y2 = length;
  // Ring helper: [leftEdge, frontRidge, rightEdge, backRidge]
  const pts: number[] = [];
  const pushTri = (a: number[], b: number[], c: number[]) => {
    pts.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };
  const pushQuad = (a: number[], b: number[], c: number[], d: number[]) => {
    pushTri(a, b, c);
    pushTri(a, c, d);
  };

  const bL = [-baseW * 0.5, y0, 0];
  const bF = [0, y0, ridgeZ];
  const bR = [baseW * 0.5, y0, 0];
  const bB = [0, y0, -ridgeZ];

  const mL = [-midW * 0.5, y1, 0];
  const mF = [0, y1, ridgeZ * 0.72];
  const mR = [midW * 0.5, y1, 0];
  const mB = [0, y1, -ridgeZ * 0.72];

  const tip = [0, y2, 0];

  // Lower main blade facets (crisp flat-shaded bevel planes catch specular light dramatically)
  pushQuad(bL, bF, mF, mL);
  pushQuad(bF, bR, mR, mF);
  pushQuad(bR, bB, mB, mR);
  pushQuad(bB, bL, mL, mB);

  // Upper tapered point
  pushTri(mL, mF, tip);
  pushTri(mF, mR, tip);
  pushTri(mR, mB, tip);
  pushTri(mB, mL, tip);

  // Base cap
  pushTri(bL, bB, bF);
  pushTri(bF, bB, bR);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  geo.computeVertexNormals();
  return geo;
}

export class HeroRig {
  public root = new THREE.Group();
  private bodyPivot = new THREE.Group();
  private head = new THREE.Group();
  private leftArm = new THREE.Group();
  private rightArm = new THREE.Group();
  private leftLeg = new THREE.Group();
  private rightLeg = new THREE.Group();
  private capeSegments: THREE.Group[] = [];
  private plumeSegments: THREE.Mesh[] = [];
  private swordInHand = new THREE.Group();
  private swordOnBack = new THREE.Group();
  private swordBladeMat!: THREE.MeshStandardMaterial;
  private swordRuneMat!: THREE.MeshBasicMaterial;
  private swordBackBladeMat!: THREE.MeshStandardMaterial;
  private swordBackRuneMat!: THREE.MeshBasicMaterial;
  private pistolRight = new THREE.Group();
  private pistolLeft = new THREE.Group();
  private grimoire = new THREE.Group();
  private grimoireLeftLeaf = new THREE.Group();
  private grimoireRightLeaf = new THREE.Group();
  private grimoireShards: THREE.Mesh[] = [];
  private castCircle!: THREE.Mesh;
  private shieldSphere!: THREE.Mesh;
  private chiRings: THREE.Mesh[] = [];
  private eyeMat!: THREE.MeshBasicMaterial;
  private coreGemMat!: THREE.MeshBasicMaterial;
  private armorMat!: THREE.MeshPhysicalMaterial;
  private goldMat!: THREE.MeshPhysicalMaterial;
  private darkSteelMat!: THREE.MeshStandardMaterial;
  private clothMat!: THREE.MeshStandardMaterial;
  private capeMat!: THREE.MeshStandardMaterial;
  private rimMat!: THREE.ShaderMaterial;
  private igniteLight!: THREE.PointLight;
  private originEyeHex = 0x7dd3fc;

  private walkPhase = 0;
  private animPose: HeroAnimPose = createNeutralPose();
  private activeTimeline: anime.AnimeTimelineInstance | null = null;
  private locoImpulse = {
    bodyY: 0,
    bodyRotZ: 0,
    bodyRotY: 0,
    bodyRotX: 0,
    scaleX: 1,
    scaleY: 1,
    scaleZ: 1,
    capeBoost: 0,
  };
  private locoAnim: anime.AnimeTimelineInstance | null = null;
  private turnAnim: anime.AnimeTimelineInstance | null = null;
  private pistolSide = 1;
  private pistolLeftRecoil = 0;
  private pistolRightRecoil = 0;
  private prevSpeed = 0;
  private comboSlashToggle = false;

  constructor() {
    const steelTex = createBrushedMetalTexture('#d4dce8');
    const flakeMaps = createMetallicFlakeMaps();

    // Clearcoat Metallic Flake Shader on hero armor & gold trim
    const armorMat = new THREE.MeshPhysicalMaterial({
      color: 0x2a3144,
      metalness: 0.72,
      roughness: 0.28,
      roughnessMap: flakeMaps.roughnessMap,
      normalMap: flakeMaps.normalMap,
      normalScale: new THREE.Vector2(0.32, 0.32),
      clearcoat: 1.0,
      clearcoatRoughness: 0.09,
      envMapIntensity: 1.35,
    });
    const goldMat = new THREE.MeshPhysicalMaterial({
      color: 0xf0be59,
      metalness: 0.92,
      roughness: 0.18,
      clearcoat: 0.9,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.5,
    });
    const darkSteelMat = new THREE.MeshStandardMaterial({
      color: 0x191f2a,
      metalness: 0.84,
      roughness: 0.26,
    });
    const clothMat = new THREE.MeshStandardMaterial({
      color: 0x1d3557,
      roughness: 0.78,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });
    const capeMat = new THREE.MeshStandardMaterial({
      color: 0x9b2226,
      roughness: 0.7,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    const leatherMat = new THREE.MeshStandardMaterial({
      color: 0x4a2f1d,
      roughness: 0.7,
      metalness: 0.06,
    });
    const deepShadowMat = new THREE.MeshStandardMaterial({
      color: 0x07090f,
      roughness: 0.95,
      metalness: 0.1,
    });

    this.armorMat = armorMat;
    this.goldMat = goldMat;
    this.darkSteelMat = darkSteelMat;
    this.clothMat = clothMat;
    this.capeMat = capeMat;

    // Slight heroic scale boost for crisp tactical silhouette readability
    this.root.scale.setScalar(1.12);
    this.root.add(this.bodyPivot);

    // Soft grounded contact shadow disc
    const shadowDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(1.75, 1.75),
      new THREE.MeshBasicMaterial({
        map: createSoftShadowTexture(),
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.025;
    this.root.add(shadowDisc);

    // Tight, subtle Fresnel rim-light shell hugging the torso/shoulders (NO giant bubble!)
    this.rimMat = createFresnelRimMaterial(0x7dd3fc, 4.4, 0.24);
    const rimShell = new THREE.Mesh(new THREE.CapsuleGeometry(0.39, 0.86, 6, 12), this.rimMat);
    rimShell.scale.set(1.06, 1.0, 0.74);
    rimShell.position.y = 1.24;
    this.bodyPivot.add(rimShell);

    // ─── SCULPTED TAPERED BREASTPLATE & TORSO ───
    const torsoShape = new THREE.Shape();
    torsoShape.moveTo(-0.22, 0.0);    // tapered athletic waist left
    torsoShape.lineTo(0.22, 0.0);     // waist right
    torsoShape.lineTo(0.36, 0.48);    // broad heroic lats right
    torsoShape.lineTo(0.28, 0.66);    // shoulder slope right
    torsoShape.lineTo(0.11, 0.72);    // collar right
    torsoShape.lineTo(-0.11, 0.72);   // collar left
    torsoShape.lineTo(-0.28, 0.66);   // shoulder slope left
    torsoShape.lineTo(-0.36, 0.48);   // broad heroic lats left
    torsoShape.closePath();

    const breastplateGeo = new THREE.ExtrudeGeometry(torsoShape, {
      depth: 0.28,
      bevelEnabled: true,
      bevelThickness: 0.065,
      bevelSize: 0.032,
      bevelSegments: 2,
    });
    breastplateGeo.translate(0, 0, -0.14);
    const breastplate = new THREE.Mesh(breastplateGeo, armorMat);
    breastplate.position.y = 0.94;
    breastplate.castShadow = true;
    this.bodyPivot.add(breastplate);

    // Undersuit abdomen / rib flex segments
    const midriff = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.20, 0.28, 8), darkSteelMat);
    midriff.scale.set(1.08, 1.0, 0.76);
    midriff.position.y = 0.98;
    midriff.castShadow = true;
    this.bodyPivot.add(midriff);

    // Ornate sternum ridge + gilded V-chevron crest
    const sternum = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.09), armorMat);
    sternum.position.set(0, 1.32, 0.19);
    sternum.rotation.x = -0.12;
    this.bodyPivot.add(sternum);

    const crestShape = new THREE.Shape();
    crestShape.moveTo(0, -0.16);
    crestShape.lineTo(0.28, 0.14);
    crestShape.lineTo(0.24, 0.2);
    crestShape.lineTo(0, -0.05);
    crestShape.lineTo(-0.24, 0.2);
    crestShape.lineTo(-0.28, 0.14);
    crestShape.closePath();
    const crestGeo = new THREE.ExtrudeGeometry(crestShape, {
      depth: 0.04,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.008,
      bevelSegments: 1,
    });
    const chestCrest = new THREE.Mesh(crestGeo, goldMat);
    chestCrest.position.set(0, 1.38, 0.19);
    this.bodyPivot.add(chestCrest);

    // Gorget / armored neck collar
    const gorget = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.042, 8, 16, Math.PI * 1.4), goldMat);
    gorget.rotation.x = Math.PI / 2 - 0.18;
    gorget.rotation.z = -Math.PI * 0.2;
    gorget.position.set(0, 1.66, 0.01);
    this.bodyPivot.add(gorget);

    // Faceted core mana gem inset in beveled gold diamond bezel
    const bezel = new THREE.Mesh(new THREE.OctahedronGeometry(0.115, 0), goldMat);
    bezel.scale.set(0.95, 1.18, 0.48);
    bezel.position.set(0, 1.38, 0.235);
    this.bodyPivot.add(bezel);

    this.coreGemMat = new THREE.MeshBasicMaterial({ color: 0x5eead4 });
    const coreGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.082, 0), this.coreGemMat);
    coreGem.scale.set(0.85, 1.1, 0.55);
    coreGem.position.set(0, 1.38, 0.258);
    this.bodyPivot.add(coreGem);

    // Shoulder mantle clasps tying cape cleanly to chest
    for (const sx of [-1, 1]) {
      const clasp = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 0), goldMat);
      clasp.scale.set(1.1, 1.1, 0.55);
      clasp.position.set(sx * 0.25, 1.56, 0.16);
      this.bodyPivot.add(clasp);
    }

    // ─── WAIST BELT, BUCKLE, FAULDS/CUISSE & TABARD ───
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.25, 0.11, 10), leatherMat);
    belt.scale.set(1.12, 1.0, 0.78);
    belt.position.y = 0.90;
    this.bodyPivot.add(belt);

    const buckle = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), goldMat);
    buckle.scale.set(1.2, 0.9, 0.5);
    buckle.position.set(0, 0.90, 0.215);
    this.bodyPivot.add(buckle);

    // Side potion vial / leather pouch detail
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.08), leatherMat);
    pouch.position.set(-0.27, 0.85, 0.1);
    pouch.rotation.z = 0.18;
    this.bodyPivot.add(pouch);

    const vialBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.036, 0.1, 8),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    vialBody.position.set(0.27, 0.86, 0.1);
    vialBody.rotation.z = -0.18;
    this.bodyPivot.add(vialBody);

    // Sculpted waist fauld plates (flared side hip armor with gold trim)
    const tassetShape = new THREE.Shape();
    tassetShape.moveTo(-0.11, 0);
    tassetShape.lineTo(0.11, 0);
    tassetShape.lineTo(0.145, -0.34);
    tassetShape.lineTo(0, -0.4);
    tassetShape.lineTo(-0.145, -0.34);
    tassetShape.closePath();
    const tassetGeo = new THREE.ExtrudeGeometry(tassetShape, {
      depth: 0.035,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.008,
      bevelSegments: 1,
    });
    tassetGeo.translate(0, 0, -0.0175);

    for (const sx of [-1, 1]) {
      const tasset = new THREE.Group();
      tasset.position.set(sx * 0.26, 0.92, 0.01);
      tasset.rotation.y = sx * Math.PI * 0.44;
      tasset.rotation.x = -0.22;
      const plate = new THREE.Mesh(tassetGeo, armorMat);
      plate.castShadow = true;
      const rim = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.035, 0.055), goldMat);
      rim.position.set(0, -0.32, 0);
      tasset.add(plate, rim);
      this.bodyPivot.add(tasset);
    }

    // Tapered front & back knightly tabards with gold hem stripe
    const tabardGeo = createCapeSegmentGeo(0.25, 0.34, 0.56, 0.025);
    const frontTabard = new THREE.Mesh(tabardGeo, clothMat);
    frontTabard.position.set(0, 0.89, 0.175);
    frontTabard.rotation.x = -0.14;
    frontTabard.castShadow = true;
    const frontTrim = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.48, 0.036), goldMat);
    frontTrim.position.set(0, -0.25, 0.01);
    frontTabard.add(frontTrim);
    this.bodyPivot.add(frontTabard);

    const backTabard = new THREE.Mesh(tabardGeo, clothMat);
    backTabard.position.set(0, 0.89, -0.175);
    backTabard.rotation.x = 0.14;
    backTabard.castShadow = true;
    this.bodyPivot.add(backTabard);

    // ─── SCULPTED HOODED HELM, SHADOW FACE, ANGLED EYES & PLUME ───
    this.head.position.set(0, 1.72, 0);

    // Deep shadowed face core inside helm
    const faceShadow = new THREE.Mesh(new THREE.SphereGeometry(0.185, 14, 12), deepShadowMat);
    faceShadow.scale.set(0.92, 1.05, 0.96);
    faceShadow.position.set(0, 0.13, 0.035);
    this.head.add(faceShadow);

    // Armored jaw/cheek guards
    for (const sx of [-1, 1]) {
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.19, 0.22), armorMat);
      cheek.position.set(sx * 0.155, 0.09, 0.08);
      cheek.rotation.y = sx * -0.35;
      cheek.rotation.z = sx * 0.16;
      cheek.castShadow = true;
      this.head.add(cheek);
    }

    // Hooded cowl sculpted shell (sweeping arched silhouette)
    const hoodDome = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.72), clothMat);
    hoodDome.scale.set(1.02, 1.08, 1.2);
    hoodDome.position.set(0, 0.16, -0.02);
    hoodDome.rotation.x = -0.16;
    hoodDome.castShadow = true;
    this.head.add(hoodDome);

    // Swept pointed hood tail curving backwards
    const hoodTail = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.44, 6), clothMat);
    hoodTail.scale.set(1.05, 1.0, 0.85);
    hoodTail.position.set(0, 0.24, -0.22);
    hoodTail.rotation.x = -1.15;
    hoodTail.castShadow = true;
    this.head.add(hoodTail);

    // Beveled gilded hood brow peak arching over the shadowed eyes
    const brow = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.024, 6, 16, Math.PI * 0.92), goldMat);
    brow.position.set(0, 0.15, 0.13);
    brow.rotation.x = 0.35;
    brow.rotation.z = Math.PI * 0.04;
    this.head.add(brow);

    // Helm crest ridge spike
    const crestBladeShape = new THREE.Shape();
    crestBladeShape.moveTo(0, 0);
    crestBladeShape.lineTo(0.22, 0.02);
    crestBladeShape.lineTo(0.14, 0.13);
    crestBladeShape.lineTo(-0.08, 0.08);
    crestBladeShape.closePath();
    const helmCrest = new THREE.Mesh(
      new THREE.ExtrudeGeometry(crestBladeShape, { depth: 0.032, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 1 }),
      goldMat
    );
    helmCrest.rotation.y = Math.PI / 2;
    helmCrest.position.set(-0.016, 0.33, -0.02);
    this.head.add(helmCrest);

    // Sharp glowing angled visor eyes
    this.eyeMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.026, 0.028), this.eyeMat);
      eye.position.set(sx * 0.068, 0.145, 0.215);
      eye.rotation.z = sx * 0.26; // fierce determined downward inward slant
      eye.rotation.y = sx * -0.22;
      this.head.add(eye);
    }

    // Flowing helmet plume / scarf crest (3 tapered segments trailing off back crown)
    for (let i = 0; i < 3; i++) {
      const pSeg = new THREE.Mesh(
        createCapeSegmentGeo(0.11 - i * 0.02, 0.095 - i * 0.028, 0.22, 0.025),
        capeMat
      );
      pSeg.position.set(0, 0.36 - i * 0.14, -0.18 - i * 0.12);
      pSeg.rotation.x = 0.65 + i * 0.18;
      pSeg.castShadow = true;
      this.head.add(pSeg);
      this.plumeSegments.push(pSeg);
    }

    this.bodyPivot.add(this.head);

    // ─── LAYERED CURVED PAULDRONS & ARTICULATED ARMS ───
    this.leftArm.position.set(-0.42, 1.54, 0);
    this.rightArm.position.set(0.42, 1.54, 0);

    for (const [idx, arm] of [this.leftArm, this.rightArm].entries()) {
      const sx = idx === 0 ? -1 : 1;

      // Multi-layered curved shoulder pauldron attached to arm pivot
      const pMain = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), armorMat);
      pMain.scale.set(1.18, 0.92, 1.08);
      pMain.position.set(sx * 0.04, 0.06, 0);
      pMain.rotation.z = -sx * 0.42;
      pMain.castShadow = true;
      arm.add(pMain);

      // Beveled gold pauldron trim rim
      const pRim = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.024, 6, 16), goldMat);
      pRim.rotation.x = Math.PI / 2;
      pRim.rotation.y = sx * 0.42;
      pRim.scale.set(1.16, 1.06, 1);
      pRim.position.set(sx * 0.06, -0.02, 0);
      arm.add(pRim);

      // Secondary lower lame overlapping upper arm
      const pLame = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.125, 0.14, 10), armorMat);
      pLame.position.set(sx * 0.07, -0.1, 0);
      pLame.rotation.z = -sx * 0.18;
      arm.add(pLame);

      // Subtle angled crest fin on pauldron outer shoulder
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 4), goldMat);
      fin.position.set(sx * 0.14, 0.2, 0);
      fin.rotation.z = -sx * 0.55;
      arm.add(fin);

      // Upper arm (fitted sleeve + bicep contour)
      const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.082, 0.30, 8), clothMat);
      upperArm.position.y = -0.21;
      upperArm.castShadow = true;
      arm.add(upperArm);

      // Sculpted elbow couter guard
      const elbow = new THREE.Mesh(new THREE.OctahedronGeometry(0.078, 0), goldMat);
      elbow.scale.set(0.95, 0.85, 1.15);
      elbow.position.set(sx * 0.015, -0.36, -0.02);
      arm.add(elbow);

      // Tapered armored bracer / vambrace with gold cuff ring
      const bracer = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.072, 0.25, 8), armorMat);
      bracer.position.y = -0.49;
      bracer.castShadow = true;
      arm.add(bracer);

      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.016, 6, 12), goldMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.y = -0.39;
      arm.add(cuff);

      // Articulated armored gauntlet hand
      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.14, 0.125), darkSteelMat);
      hand.position.y = -0.64;
      hand.castShadow = true;
      arm.add(hand);

      const knucklePlate = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.055, 0.065), goldMat);
      knucklePlate.position.set(sx * 0.01, -0.63, 0.05);
      arm.add(knucklePlate);

      // Glowing Chi ring (shown for martial arts / unarmed stance)
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.21, 0.024, 6, 18),
        new THREE.MeshBasicMaterial({ color: 0xfb923c, transparent: true, opacity: 0 })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = -0.56;
      arm.add(ring);
      this.chiRings.push(ring);
    }
    this.bodyPivot.add(this.leftArm, this.rightArm);

    // ─── ARTICULATED LEGS: THIGHS, KNEE GUARDS, GREAVES & FLARED BOOTS ───
    this.leftLeg.position.set(-0.17, 0.88, 0);
    this.rightLeg.position.set(0.17, 0.88, 0);
    for (const leg of [this.leftLeg, this.rightLeg]) {
      // Tapered thigh cuisse
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.098, 0.42, 8), armorMat);
      thigh.scale.set(0.95, 1, 1.05);
      thigh.position.y = -0.2;
      thigh.castShadow = true;
      leg.add(thigh);

      // Diamond knee guard (poleyn) with gold stud
      const knee = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), goldMat);
      knee.scale.set(0.95, 1.08, 0.65);
      knee.position.set(0, -0.41, 0.088);
      leg.add(knee);

      // Tapered shin greave
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.094, 0.078, 0.30, 8), armorMat);
      shin.position.y = -0.55;
      shin.castShadow = true;
      leg.add(shin);

      // Flared leather boot cuff
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.09, 0.11, 8), leatherMat);
      cuff.position.y = -0.56;
      leg.add(cuff);

      // Lower leather boot foot with angled armored toe cap
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.14, 0.28), leatherMat);
      foot.position.set(0, -0.78, 0.045);
      foot.castShadow = true;
      leg.add(foot);

      const toeCap = new THREE.Mesh(new THREE.ConeGeometry(0.092, 0.13, 5), darkSteelMat);
      toeCap.rotation.x = Math.PI / 2;
      toeCap.scale.set(0.95, 0.72, 1.0);
      toeCap.position.set(0, -0.79, 0.21);
      leg.add(toeCap);

      const heel = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.08, 0.1), darkSteelMat);
      heel.position.set(0, -0.82, -0.05);
      leg.add(heel);
    }
    this.bodyPivot.add(this.leftLeg, this.rightLeg);

    // ─── MULTI-SEGMENT TAPERED FLOWING CAPE WITH GOLD HEM TRIM ───
    const segCount = 5;
    for (let i = 0; i < segCount; i++) {
      const grp = new THREE.Group();
      const topW = 0.56 + i * 0.095;
      const botW = 0.56 + (i + 1) * 0.105;
      const segH = 0.285;
      const mesh = new THREE.Mesh(createCapeSegmentGeo(topW, botW, segH, 0.028), capeMat);
      mesh.castShadow = true;
      grp.add(mesh);

      // Subtle vertical gold side edging
      if (i >= 1) {
        for (const sx of [-1, 1]) {
          const edgeTrim = new THREE.Mesh(new THREE.BoxGeometry(0.026, segH, 0.046), goldMat);
          edgeTrim.position.set(sx * ((topW + botW) * 0.245), -segH * 0.5, 0);
          edgeTrim.rotation.z = sx * -0.15;
          grp.add(edgeTrim);
        }
      }

      // Rich gold hem trim band on bottom-most cape segment
      if (i === segCount - 1) {
        const hemTrim = new THREE.Mesh(new THREE.BoxGeometry(botW * 0.98, 0.05, 0.05), goldMat);
        hemTrim.position.set(0, -segH + 0.015, 0);
        grp.add(hemTrim);
        const hemCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.058, 0), goldMat);
        hemCrest.scale.set(0.95, 1.35, 0.55);
        hemCrest.position.set(0, -segH - 0.02, 0.015);
        grp.add(hemCrest);
      }

      grp.position.set(0, 1.56 - i * 0.24, -0.21 - i * 0.045);
      this.bodyPivot.add(grp);
      this.capeSegments.push(grp);
    }

    // ─── ORNATE FORGED RUNIC GREATSWORD ───
    const makeSword = (forHand: boolean) => {
      const g = new THREE.Group();

      // Fluted dark leather grip with gold spacer rings
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.34, 8), leatherMat);
      g.add(grip);
      for (const gy of [-0.09, 0, 0.09]) {
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.033, 0.007, 6, 12), goldMat);
        band.rotation.x = Math.PI / 2;
        band.position.y = gy;
        g.add(band);
      }

      // Ornate gemmed pommel
      const pommelRing = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.014, 6, 12), goldMat);
      pommelRing.position.y = -0.2;
      g.add(pommelRing);
      const pommelGem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.042, 0),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
      );
      pommelGem.position.y = -0.2;
      g.add(pommelGem);

      // Swept curved wing-like crossguard
      const guardShape = new THREE.Shape();
      guardShape.moveTo(0, -0.02);
      guardShape.lineTo(0.24, 0.05);
      guardShape.lineTo(0.29, 0.14);
      guardShape.lineTo(0.2, 0.095);
      guardShape.lineTo(0.06, 0.06);
      guardShape.lineTo(-0.06, 0.06);
      guardShape.lineTo(-0.2, 0.095);
      guardShape.lineTo(-0.29, 0.14);
      guardShape.lineTo(-0.24, 0.05);
      guardShape.closePath();
      const guardGeo = new THREE.ExtrudeGeometry(guardShape, {
        depth: 0.075,
        bevelEnabled: true,
        bevelThickness: 0.012,
        bevelSize: 0.008,
        bevelSegments: 1,
      });
      guardGeo.translate(0, 0, -0.0375);
      const guard = new THREE.Mesh(guardGeo, goldMat);
      guard.position.y = 0.16;
      g.add(guard);

      // Crossguard center arcane gem
      const quillonGem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.042, 0),
        new THREE.MeshBasicMaterial({ color: 0x7dd3fc })
      );
      quillonGem.scale.set(0.85, 1.15, 1.0);
      quillonGem.position.set(0, 0.21, 0.048);
      g.add(quillonGem);
      const quillonGemBack = quillonGem.clone();
      quillonGemBack.position.z = -0.048;
      g.add(quillonGemBack);

      // Forged chamfered diamond-section tapered blade
      const bladeMat = new THREE.MeshStandardMaterial({
        map: steelTex,
        color: 0xe6f1ff,
        emissive: 0x3b82f6,
        emissiveIntensity: 0.26,
        metalness: 0.92,
        roughness: 0.14,
      });
      const runeMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
      if (forHand) {
        this.swordBladeMat = bladeMat;
        this.swordRuneMat = runeMat;
      } else {
        this.swordBackBladeMat = bladeMat;
        this.swordBackRuneMat = runeMat;
      }

      const blade = new THREE.Mesh(createForgedBladeGeo(1.56, 0.19, 0.135, 0.038), bladeMat);
      blade.position.y = 0.21;
      blade.castShadow = true;
      g.add(blade);

      // Glowing rune fuller channel running down center ridge on both sides
      const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.022, 1.02, 0.056), runeMat);
      fuller.position.y = 0.78;
      g.add(fuller);

      // Gold ricasso collar clasp near base of blade
      const ricasso = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.07), goldMat);
      ricasso.position.y = 0.26;
      g.add(ricasso);

      return g;
    };

    this.swordInHand = makeSword(true);
    this.swordInHand.position.set(0.01, -0.64, 0.07);
    this.swordInHand.rotation.x = Math.PI * 0.44;
    this.rightArm.add(this.swordInHand);
    this.swordInHand.visible = false;

    this.swordOnBack = makeSword(false);
    this.swordOnBack.position.set(-0.12, 1.18, -0.29);
    this.swordOnBack.rotation.z = -0.64;
    this.swordOnBack.rotation.y = 0.08;
    this.bodyPivot.add(this.swordOnBack);

    // Ignite point light attached to blade
    this.igniteLight = new THREE.PointLight(0xff7722, 0, 8);
    this.igniteLight.position.set(0, 0.92, 0);
    this.swordInHand.add(this.igniteLight);

    // ─── DETAILED BRASS & DARK-STEEL TWIN ARCANE PISTOLS ───
    const makePistol = () => {
      const g = new THREE.Group();
      const brass = new THREE.MeshStandardMaterial({ color: 0xe0aa3e, metalness: 0.9, roughness: 0.2 });
      const aetherMat = new THREE.MeshBasicMaterial({ color: 0x5eead4 });

      // Octagonal dark-steel barrel
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 0.56, 8), darkSteelMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.025, 0.24);
      barrel.castShadow = true;
      g.add(barrel);

      // Flared brass muzzle crown
      const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.038, 0.06, 8), brass);
      muzzle.rotation.x = Math.PI / 2;
      muzzle.position.set(0, 0.025, 0.51);
      g.add(muzzle);

      // Brass barrel support bands
      for (const bz of [0.16, 0.34]) {
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.008, 6, 8), brass);
        band.position.set(0, 0.025, bz);
        g.add(band);
      }

      // Glowing crystal aether chamber caged by thin brass rails
      const chamber = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.19, 6), aetherMat);
      chamber.rotation.x = Math.PI / 2;
      chamber.position.set(0, 0.025, 0.08);
      g.add(chamber);

      for (const a of [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.22), brass);
        rail.position.set(Math.cos(a) * 0.036, 0.025 + Math.sin(a) * 0.036, 0.08);
        g.add(rail);
      }

      // Sculpted brass receiver frame
      const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.082, 0.16), brass);
      receiver.position.set(0, 0.01, -0.02);
      g.add(receiver);

      // Flintlock hammer
      const hammer = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.095, 0.045), darkSteelMat);
      hammer.position.set(0, 0.075, -0.055);
      hammer.rotation.x = -0.45;
      g.add(hammer);

      // Trigger guard loop
      const tGuard = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.008, 6, 10, Math.PI), brass);
      tGuard.position.set(0, -0.042, 0.01);
      tGuard.rotation.y = Math.PI / 2;
      tGuard.rotation.x = Math.PI;
      g.add(tGuard);

      // Curved flintlock grip
      const gripShape = new THREE.Shape();
      gripShape.moveTo(-0.02, 0);
      gripShape.lineTo(0.04, 0);
      gripShape.quadraticCurveTo(0.02, -0.1, -0.035, -0.19);
      gripShape.lineTo(-0.088, -0.165);
      gripShape.quadraticCurveTo(-0.045, -0.09, -0.02, 0);
      const gripGeo = new THREE.ExtrudeGeometry(gripShape, {
        depth: 0.048,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.006,
        bevelSegments: 1,
      });
      gripGeo.translate(0, 0, -0.024);
      const grip = new THREE.Mesh(gripGeo, leatherMat);
      grip.rotation.y = Math.PI / 2;
      grip.position.set(0, -0.015, -0.05);
      g.add(grip);

      // Brass buttcap
      const butt = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), brass);
      butt.position.set(0, -0.18, -0.11);
      g.add(butt);

      return g;
    };

    this.pistolRight = makePistol();
    this.pistolRight.position.set(0, -0.64, 0.14);
    this.rightArm.add(this.pistolRight);
    this.pistolRight.visible = false;

    this.pistolLeft = makePistol();
    this.pistolLeft.position.set(0, -0.64, 0.14);
    this.leftArm.add(this.pistolLeft);
    this.pistolLeft.visible = false;

    // ─── FLOATING OPEN ANIMATED GRIMOIRE + ORBITING SIGIL SHARDS ───
    const coverMat = new THREE.MeshStandardMaterial({ color: 0x3b126e, roughness: 0.42, metalness: 0.25 });
    const pageTex = createGrimoirePageTexture();
    const pageMat = new THREE.MeshStandardMaterial({
      map: pageTex,
      color: 0xfef3c7,
      emissive: 0xc084fc,
      emissiveIntensity: 0.42,
      roughness: 0.65,
    });

    // Central spine ridge
    const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.42, 8), goldMat);
    spine.rotation.x = Math.PI / 2;
    this.grimoire.add(spine);

    // Left hinged cover & flapping rune page
    const coverL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.035, 0.4), coverMat);
    coverL.position.set(-0.145, 0.0, 0);
    const claspL = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.045, 0.055), goldMat);
    claspL.position.set(-0.265, 0.0, 0.18);
    const claspL2 = claspL.clone();
    claspL2.position.z = -0.18;
    const pageL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 0.35), pageMat);
    pageL.position.set(-0.125, 0.028, 0);
    this.grimoireLeftLeaf.add(coverL, claspL, claspL2, pageL);

    // Right hinged cover & flapping rune page
    const coverR = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.035, 0.4), coverMat);
    coverR.position.set(0.145, 0.0, 0);
    const claspR = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.045, 0.055), goldMat);
    claspR.position.set(0.265, 0.0, 0.18);
    const claspR2 = claspR.clone();
    claspR2.position.z = -0.18;
    const pageR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 0.35), pageMat);
    pageR.position.set(0.125, 0.028, 0);
    this.grimoireRightLeaf.add(coverR, claspR, claspR2, pageR);

    this.grimoireLeftLeaf.rotation.z = -0.45;
    this.grimoireRightLeaf.rotation.z = 0.45;
    this.grimoire.add(this.grimoireLeftLeaf, this.grimoireRightLeaf);

    // Glowing arcane heart hovering above spine
    const bookGlow = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.055, 0),
      new THREE.MeshBasicMaterial({ color: 0xe879f9 })
    );
    bookGlow.position.set(0, 0.14, 0);
    this.grimoire.add(bookGlow);

    // 3 tiny orbiting golden sigil shards
    const shardMat = new THREE.MeshBasicMaterial({ color: 0xfcd34d });
    for (let i = 0; i < 3; i++) {
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), shardMat);
      shard.scale.set(0.65, 1.55, 0.65);
      this.grimoire.add(shard);
      this.grimoireShards.push(shard);
    }

    this.grimoire.position.set(-0.92, 1.58, 0.18);
    this.grimoire.rotation.x = 0.55;
    this.grimoire.visible = false;
    this.root.add(this.grimoire);

    // Ground spell circle (shows during magic / typing slow-mo)
    const circleTex = createRuneCircleTexture('#c084fc');
    this.castCircle = new THREE.Mesh(
      new THREE.PlaneGeometry(3.6, 3.6),
      new THREE.MeshBasicMaterial({
        map: circleTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.castCircle.rotation.x = -Math.PI / 2;
    this.castCircle.position.y = 0.06;
    this.root.add(this.castCircle);

    // Shimmering arcane shield dome
    this.shieldSphere = new THREE.Mesh(
      new THREE.SphereGeometry(1.45, 22, 16),
      new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        wireframe: true,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.shieldSphere.position.y = 1.15;
    this.root.add(this.shieldSphere);
  }

  public setEnvMap(envMap: THREE.Texture | null): void {
    this.armorMat.envMap = envMap;
    this.armorMat.needsUpdate = true;
    this.goldMat.envMap = envMap;
    this.goldMat.needsUpdate = true;
    this.darkSteelMat.envMap = envMap;
    this.darkSteelMat.needsUpdate = true;
    if (this.swordBladeMat) {
      this.swordBladeMat.envMap = envMap;
      this.swordBladeMat.needsUpdate = true;
    }
    if (this.swordBackBladeMat) {
      this.swordBackBladeMat.envMap = envMap;
      this.swordBackBladeMat.needsUpdate = true;
    }
  }

  public applyOriginTheme(origin: HeroOrigin): void {
    this.capeMat.color.setHex(origin.capeHex);
    this.armorMat.color.setHex(origin.armorHex);
    this.clothMat.color.setHex(origin.clothHex);
    this.goldMat.color.setHex(origin.goldHex);
    this.coreGemMat.color.setHex(origin.eyeHex);
    this.originEyeHex = origin.eyeHex;
    this.eyeMat.color.setHex(origin.eyeHex);
    this.rimMat.uniforms.uColor.value.setHex(origin.eyeHex);
    if (this.swordRuneMat) this.swordRuneMat.color.setHex(origin.eyeHex);
    if (this.swordBackRuneMat) this.swordBackRuneMat.color.setHex(origin.eyeHex);
  }

  public triggerTurnBank(dir: 'left' | 'right' | 'around'): void {
    this.turnAnim?.pause();
    const leanZ = dir === 'left' ? 0.34 : dir === 'right' ? -0.34 : 0.24;
    const twistY = dir === 'left' ? 0.26 : dir === 'right' ? -0.26 : 0.45;
    this.turnAnim = anime.timeline({ autoplay: true })
      .add({
        targets: this.locoImpulse,
        bodyRotZ: leanZ,
        bodyRotY: twistY,
        bodyRotX: 0.12,
        capeBoost: 1.05,
        duration: 130,
        easing: 'easeOutQuad',
      })
      .add({
        targets: this.locoImpulse,
        bodyRotZ: 0,
        bodyRotY: 0,
        bodyRotX: 0,
        capeBoost: 0,
        duration: 380,
        easing: 'easeOutElastic(1, 0.55)',
      });
  }

  public triggerJumpLaunch(): void {
    this.locoAnim?.pause();
    this.locoAnim = anime.timeline({ autoplay: true })
      .add({
        targets: this.locoImpulse,
        bodyY: -0.24,
        scaleX: 1.18,
        scaleY: 0.78,
        scaleZ: 1.18,
        capeBoost: 0.65,
        duration: 75,
        easing: 'easeOutQuad',
      })
      .add({
        targets: this.locoImpulse,
        bodyY: 0.18,
        scaleX: 0.84,
        scaleY: 1.24,
        scaleZ: 0.84,
        capeBoost: 1.25,
        duration: 180,
        easing: 'easeOutCubic',
      })
      .add({
        targets: this.locoImpulse,
        bodyY: 0,
        scaleX: 1,
        scaleY: 1,
        scaleZ: 1,
        capeBoost: 0,
        duration: 320,
        easing: 'easeOutElastic(1, 0.6)',
      });
  }

  public triggerLandBounce(): void {
    this.locoAnim?.pause();
    this.locoAnim = anime.timeline({ autoplay: true })
      .add({
        targets: this.locoImpulse,
        bodyY: -0.22,
        scaleX: 1.24,
        scaleY: 0.74,
        scaleZ: 1.24,
        capeBoost: 0.85,
        duration: 85,
        easing: 'easeOutQuad',
      })
      .add({
        targets: this.locoImpulse,
        bodyY: 0,
        scaleX: 1,
        scaleY: 1,
        scaleZ: 1,
        capeBoost: 0,
        duration: 360,
        easing: 'easeOutElastic(1, 0.5)',
      });
  }

  public triggerNextSlash(duration = 0.4): HeroAnimAction {
    const action: HeroAnimAction = this.comboSlashToggle ? 'slash_alt' : 'slash';
    this.comboSlashToggle = !this.comboSlashToggle;
    this.triggerAction(action, duration);
    return action;
  }

  public triggerAction(action: HeroAnimAction, duration = 0.42): void {
    // Kill any previous anime.js action timeline cleanly
    if (this.activeTimeline) {
      this.activeTimeline.pause();
      anime.remove(this.animPose);
    }

    const p = this.animPose;
    const wrapAngle = (a: number) => {
      const twoPi = Math.PI * 2;
      let r = ((a + Math.PI) % twoPi + twoPi) % twoPi - Math.PI;
      if (r === -Math.PI) r = Math.PI;
      return r;
    };
    p.bodyRotX = wrapAngle(p.bodyRotX);
    p.bodyRotY = wrapAngle(p.bodyRotY);
    p.bodyRotZ = wrapAngle(p.bodyRotZ);

    const ms = Math.max(260, Math.round(duration * 1000));
    const neutral = createNeutralPose();
    p.weight = 1;
    p.capeBoost = 0;
    p.pistolRecoil = 0;

    const tl = anime.timeline({
      autoplay: true,
    });
    this.activeTimeline = tl;

    const settle = (dur = Math.round(ms * 0.4)) =>
      tl.add({
        targets: p,
        ...neutral,
        weight: 0,
        duration: Math.max(140, dur),
        easing: 'easeOutElastic(1, 0.62)',
      });

    switch (action) {
      case 'slash': {
        // Weight shifts BACK into planted coil -> step-in forward lunge -> crisp follow-through hold -> elastic settle
        tl.add({
          targets: p,
          weight: 1,
          bodyY: -0.16,
          bodyZ: -0.24,
          bodyRotY: -0.96,
          bodyRotX: -0.18,
          bodyRotZ: 0.18,
          headRotY: 0.62,
          rArmX: -2.22,
          rArmZ: 1.48,
          lArmX: -0.78,
          lArmZ: 0.56,
          rLegX: 0.34,
          lLegX: -0.32,
          swordExtraZ: 0.54,
          scaleX: 1.09,
          scaleY: 0.9,
          scaleZ: 1.08,
          capeBoost: 0.55,
          duration: Math.round(ms * 0.24),
          easing: 'easeOutQuad',
        })
          .add({
            targets: p,
            bodyY: -0.12,
            bodyZ: 0.66,
            bodyRotY: 1.32,
            bodyRotX: 0.38,
            bodyRotZ: -0.26,
            headRotY: -0.74,
            rArmX: -1.36,
            rArmZ: -1.92,
            lArmX: 0.68,
            lArmZ: 0.58,
            rLegX: -0.62,
            lLegX: 0.58,
            swordExtraZ: -0.92,
            swordExtraX: 0.42,
            scaleX: 0.9,
            scaleY: 1.08,
            scaleZ: 1.18,
            capeBoost: 1.65,
            duration: Math.round(ms * 0.22),
            easing: 'easeOutExpo',
          })
          // Follow-through weight hold so the blade visibly carries momentum past the cut!
          .add({
            targets: p,
            bodyY: -0.14,
            bodyZ: 0.58,
            bodyRotY: 1.18,
            bodyRotX: 0.32,
            swordExtraZ: -0.98,
            capeBoost: 1.15,
            duration: Math.round(ms * 0.16),
            easing: 'easeOutSine',
          });
        settle(Math.round(ms * 0.48));
        break;
      }

      case 'slash_alt': {
        // Reverse low-left coil -> rising right-to-left diagonal lunge -> follow-through hold
        tl.add({
          targets: p,
          weight: 1,
          bodyY: -0.18,
          bodyZ: -0.22,
          bodyRotY: 1.06,
          bodyRotX: 0.18,
          bodyRotZ: -0.2,
          headRotY: -0.64,
          rArmX: -0.78,
          rArmZ: -1.62,
          lArmX: -0.56,
          lArmZ: 0.82,
          rLegX: -0.3,
          lLegX: 0.34,
          swordExtraZ: -0.62,
          swordExtraX: 0.24,
          scaleX: 1.1,
          scaleY: 0.89,
          scaleZ: 1.08,
          capeBoost: 0.62,
          duration: Math.round(ms * 0.24),
          easing: 'easeOutQuad',
        })
          .add({
            targets: p,
            bodyY: 0.08,
            bodyZ: 0.68,
            bodyRotY: -1.36,
            bodyRotX: -0.22,
            bodyRotZ: 0.28,
            headRotY: 0.78,
            rArmX: -2.08,
            rArmZ: 1.72,
            lArmX: 0.72,
            lArmZ: 0.56,
            rLegX: 0.58,
            lLegX: -0.62,
            swordExtraZ: 0.86,
            swordExtraX: -0.28,
            scaleX: 0.88,
            scaleY: 1.1,
            scaleZ: 1.18,
            capeBoost: 1.72,
            duration: Math.round(ms * 0.22),
            easing: 'easeOutExpo',
          })
          .add({
            targets: p,
            bodyY: 0.02,
            bodyZ: 0.6,
            bodyRotY: -1.2,
            swordExtraZ: 0.94,
            capeBoost: 1.2,
            duration: Math.round(ms * 0.16),
            easing: 'easeOutSine',
          });
        settle(Math.round(ms * 0.48));
        break;
      }

      case 'cleave': {
        // Heavy two-handed overhead coil -> crushing downward arc lunge -> rebound bounce
        tl.add({
          targets: p,
          weight: 1,
          bodyY: 0.22,
          bodyZ: -0.22,
          bodyRotX: -0.42,
          bodyRotY: -0.45,
          headRotX: 0.24,
          rArmX: -2.85,
          rArmZ: 0.38,
          lArmX: -2.65,
          lArmZ: -0.35,
          swordExtraX: -0.45,
          scaleX: 0.88,
          scaleY: 1.2,
          scaleZ: 0.88,
          capeBoost: 0.95,
          duration: Math.round(ms * 0.32),
          easing: 'easeOutCubic',
        })
          .add({
            targets: p,
            bodyY: -0.24,
            bodyZ: 0.56,
            bodyRotX: 0.54,
            bodyRotY: 0.65,
            headRotX: -0.22,
            rArmX: -0.68,
            rArmZ: -0.95,
            lArmX: -0.72,
            lArmZ: 0.42,
            rLegX: -0.55,
            lLegX: 0.62,
            swordExtraX: 0.65,
            scaleX: 1.24,
            scaleY: 0.78,
            scaleZ: 1.2,
            capeBoost: 1.8,
            duration: Math.round(ms * 0.22),
            easing: 'easeInBack',
          });
        settle(Math.round(ms * 0.54));
        break;
      }

      case 'draw': {
        // Iaijutsu crouched hip draw -> lightning unsheathe arc
        tl.add({
          targets: p,
          weight: 1,
          bodyY: -0.24,
          bodyRotY: -1.15,
          bodyRotX: 0.26,
          rArmX: -0.35,
          rArmZ: 0.95,
          lArmX: -0.55,
          lArmZ: -0.35,
          scaleX: 1.12,
          scaleY: 0.86,
          scaleZ: 1.12,
          duration: Math.round(ms * 0.32),
          easing: 'easeOutQuad',
        })
          .add({
            targets: p,
            bodyY: 0.04,
            bodyZ: 0.38,
            bodyRotY: 0.95,
            bodyRotX: 0.08,
            rArmX: -1.35,
            rArmZ: -1.62,
            swordExtraZ: -0.65,
            scaleX: 0.94,
            scaleY: 1.08,
            scaleZ: 1.08,
            capeBoost: 1.5,
            duration: Math.round(ms * 0.22),
            easing: 'easeOutExpo',
          });
        settle(Math.round(ms * 0.48));
        break;
      }

      case 'thrust': {
        // Pulled-back fencing coil -> blazing spear lunge
        tl.add({
          targets: p,
          weight: 1,
          bodyY: -0.14,
          bodyZ: -0.24,
          bodyRotY: -0.65,
          rArmX: -0.5,
          rArmZ: -0.4,
          lArmX: -0.9,
          scaleX: 1.1,
          scaleY: 0.9,
          scaleZ: 1.1,
          duration: Math.round(ms * 0.24),
          easing: 'easeOutQuad',
        })
          .add({
            targets: p,
            bodyY: -0.12,
            bodyZ: 0.78,
            bodyRotX: 0.42,
            bodyRotY: 0.38,
            headRotX: -0.28,
            rArmX: -1.65,
            rArmZ: -0.05,
            lArmX: 0.85,
            lArmZ: 0.38,
            rLegX: -0.68,
            lLegX: 0.72,
            swordExtraX: 0.22,
            scaleX: 0.86,
            scaleY: 0.92,
            scaleZ: 1.28,
            capeBoost: 1.75,
            duration: Math.round(ms * 0.24),
            easing: 'easeOutExpo',
          });
        settle(Math.round(ms * 0.52));
        break;
      }

      case 'whirlwind': {
        // Crouch wind-up -> blazing 720° tornado spin -> heroic settle
        tl.add({
          targets: p,
          weight: 1,
          bodyY: -0.18,
          bodyRotY: -0.9,
          rArmZ: 1.2,
          rArmX: -1.2,
          capeBoost: 0.8,
          duration: Math.round(ms * 0.14),
          easing: 'easeOutQuad',
        })
          .add({
            targets: p,
            bodyY: 0.14,
            bodyRotY: Math.PI * 4,
            bodyRotX: 0.22,
            rArmZ: -1.58,
            rArmX: -1.35,
            lArmZ: 1.38,
            lArmX: -1.1,
            swordExtraZ: -0.5,
            scaleX: 1.12,
            scaleY: 0.92,
            scaleZ: 1.12,
            capeBoost: 2.1,
            duration: Math.round(ms * 0.62),
            easing: 'easeInOutCubic',
          })
          .add({
            targets: p,
            bodyRotY: Math.PI * 4,
            duration: 1,
          });
        tl.add({
          targets: p,
          ...neutral,
          weight: 0,
          bodyRotY: Math.PI * 4,
          duration: Math.round(ms * 0.34),
          easing: 'easeOutElastic(1, 0.58)',
          complete: () => {
            p.bodyRotY = 0;
          },
        });
        break;
      }

      case 'tempest': {
        // Low coiled wind-up -> accelerating double-blade 1080° cyclone vortex -> crisp settle
        tl.add({
          targets: p,
          weight: 1,
          bodyY: -0.24,
          bodyRotY: -1.12,
          bodyRotX: 0.16,
          rArmZ: 1.48,
          lArmZ: -1.48,
          rArmX: -0.95,
          lArmX: -0.95,
          swordExtraZ: 0.48,
          scaleX: 1.16,
          scaleY: 0.85,
          scaleZ: 1.14,
          capeBoost: 0.85,
          duration: Math.round(ms * 0.14),
          easing: 'easeOutQuad',
        })
          .add({
            targets: p,
            bodyY: 0.46,
            bodyZ: 0.26,
            bodyRotY: Math.PI * 6,
            bodyRotX: 0.26,
            bodyRotZ: 0.14,
            rArmZ: -1.68,
            lArmZ: 1.68,
            rArmX: -1.48,
            lArmX: -1.48,
            swordExtraZ: -0.72,
            rLegX: 0.48,
            lLegX: -0.48,
            scaleX: 1.18,
            scaleY: 1.12,
            scaleZ: 1.18,
            capeBoost: 2.55,
            duration: Math.round(ms * 0.56),
            easing: 'easeInOutQuart',
          })
          .add({
            targets: p,
            ...neutral,
            weight: 0,
            bodyRotY: Math.PI * 6,
            duration: Math.round(ms * 0.34),
            easing: 'easeOutElastic(1, 0.56)',
            complete: () => {
              p.bodyRotY = 0;
            },
          });
        break;
      }

      case 'execute': {
        // Low predator coil -> soaring overhead draw-back -> savage plunging cleave finisher
        tl.add({
          targets: p,
          weight: 1,
          bodyY: -0.42,
          bodyZ: -0.26,
          bodyRotX: 0.38,
          bodyRotY: -0.35,
          headRotX: -0.32,
          rArmX: -0.6,
          lArmX: -0.55,
          rLegX: -0.55,
          lLegX: 0.48,
          swordExtraX: -0.35,
          scaleX: 1.26,
          scaleY: 0.72,
          scaleZ: 1.22,
          capeBoost: 0.65,
          duration: Math.round(ms * 0.24),
          easing: 'easeOutQuad',
        })
          .add({
            targets: p,
            bodyY: 0.82,
            bodyZ: 0.14,
            bodyRotX: -0.58,
            bodyRotY: 0.12,
            headRotX: 0.35,
            rArmX: -3.02,
            lArmX: -2.92,
            rArmZ: 0.22,
            lArmZ: -0.22,
            swordExtraX: -0.58,
            rLegX: 0.62,
            lLegX: -0.42,
            scaleX: 0.78,
            scaleY: 1.32,
            scaleZ: 0.82,
            capeBoost: 1.75,
            duration: Math.round(ms * 0.24),
            easing: 'easeOutCubic',
          })
          .add({
            targets: p,
            bodyY: -0.36,
            bodyZ: 0.68,
            bodyRotX: 0.78,
            bodyRotY: 0.28,
            headRotX: -0.42,
            rArmX: -0.28,
            lArmX: -0.34,
            rArmZ: -0.24,
            lArmZ: 0.24,
            swordExtraX: 0.82,
            rLegX: -0.62,
            lLegX: 0.72,
            scaleX: 1.36,
            scaleY: 0.68,
            scaleZ: 1.34,
            capeBoost: 2.35,
            duration: Math.round(ms * 0.18),
            easing: 'easeInExpo',
          });
        settle(Math.round(ms * 0.42));
        break;
      }

      case 'slam': {
        // Airborne leap raise -> crushing ground smash squash -> elastic bounce
        tl.add({
          targets: p,
          weight: 1,
          bodyY: 0.68,
          bodyRotX: -0.52,
          rArmX: -2.9,
          lArmX: -2.85,
          rLegX: 0.5,
          lLegX: -0.3,
          swordExtraX: -0.38,
          scaleX: 0.82,
          scaleY: 1.28,
          scaleZ: 0.82,
          capeBoost: 1.25,
          duration: Math.round(ms * 0.34),
          easing: 'easeOutCubic',
        })
          .add({
            targets: p,
            bodyY: -0.3,
            bodyZ: 0.38,
            bodyRotX: 0.72,
            rArmX: -0.35,
            lArmX: -0.45,
            rLegX: -0.45,
            lLegX: 0.55,
            swordExtraX: 0.7,
            scaleX: 1.32,
            scaleY: 0.72,
            scaleZ: 1.3,
            capeBoost: 1.9,
            duration: Math.round(ms * 0.18),
            easing: 'easeInExpo',
          });
        settle(Math.round(ms * 0.56));
        break;
      }

      case 'parry':
      case 'block': {
        tl.add({
          targets: p,
          weight: 1,
          bodyY: -0.14,
          bodyZ: -0.14,
          bodyRotX: -0.18,
          bodyRotY: action === 'parry' ? -0.42 : 0,
          rArmX: -1.65,
          rArmZ: 0.68,
          lArmX: -1.5,
          lArmZ: -0.55,
          swordExtraZ: 0.55,
          scaleX: 1.14,
          scaleY: 0.9,
          scaleZ: 1.14,
          capeBoost: 1.1,
          duration: Math.round(ms * 0.24),
          easing: 'easeOutBack',
        });
        settle(Math.round(ms * 0.65));
        break;
      }

      case 'jab': {
        tl.add({
          targets: p,
          weight: 1,
          bodyZ: 0.36,
          bodyRotY: -0.52,
          bodyRotX: 0.18,
          rArmX: -1.78,
          rArmZ: 0.08,
          lArmX: -1.1,
          lArmZ: -0.35,
          scaleZ: 1.14,
          capeBoost: 0.75,
          duration: Math.round(ms * 0.26),
          easing: 'easeOutExpo',
        });
        settle(Math.round(ms * 0.55));
        break;
      }

      case 'flurry': {
        // Rapid multi-beat alternating left/right punching rush with surging lunge
        tl.add({
          targets: p,
          weight: 1,
          bodyY: -0.18,
          bodyRotY: -0.45,
          bodyRotX: 0.22,
          lArmX: -0.95,
          rArmX: -0.55,
          scaleX: 1.12,
          scaleY: 0.88,
          scaleZ: 1.12,
          capeBoost: 0.5,
          duration: Math.round(ms * 0.12),
          easing: 'easeOutQuad',
        })
          .add({
            targets: p,
            bodyZ: 0.24,
            bodyRotY: 0.5,
            rArmX: -1.86,
            rArmZ: 0.14,
            lArmX: -0.52,
            lArmZ: 0.28,
            scaleX: 0.94,
            scaleY: 1.04,
            scaleZ: 1.16,
            capeBoost: 1.1,
            duration: Math.round(ms * 0.13),
            easing: 'easeOutExpo',
          })
          .add({
            targets: p,
            bodyZ: 0.36,
            bodyRotY: -0.54,
            lArmX: -1.92,
            lArmZ: -0.16,
            rArmX: -0.48,
            rArmZ: -0.32,
            scaleX: 0.93,
            scaleY: 1.05,
            scaleZ: 1.18,
            capeBoost: 1.25,
            duration: Math.round(ms * 0.13),
            easing: 'easeOutExpo',
          })
          .add({
            targets: p,
            bodyZ: 0.46,
            bodyRotY: 0.6,
            rArmX: -1.96,
            rArmZ: 0.18,
            lArmX: -0.62,
            lArmZ: 0.26,
            scaleX: 0.92,
            scaleY: 1.06,
            scaleZ: 1.2,
            capeBoost: 1.45,
            duration: Math.round(ms * 0.13),
            easing: 'easeOutExpo',
          })
          .add({
            targets: p,
            bodyY: -0.06,
            bodyZ: 0.64,
            bodyRotY: -0.8,
            bodyRotX: 0.32,
            lArmX: -2.04,
            lArmZ: -0.22,
            rArmX: 0.58,
            rLegX: 0.54,
            lLegX: -0.48,
            scaleX: 0.9,
            scaleY: 1.08,
            scaleZ: 1.26,
            capeBoost: 1.85,
            duration: Math.round(ms * 0.16),
            easing: 'easeOutExpo',
          });
        settle(Math.round(ms * 0.35));
        break;
      }

      case 'sweep': {
        // Deep crouching coil -> explosive 360° low spinning leg sweep
        tl.add({
          targets: p,
          weight: 1,
          bodyY: -0.44,
          bodyRotY: -0.88,
          bodyRotX: 0.34,
          rLegX: -0.42,
          lLegX: 0.38,
          rArmX: -0.6,
          lArmX: 0.45,
          scaleX: 1.22,
          scaleY: 0.74,
          scaleZ: 1.22,
          capeBoost: 0.72,
          duration: Math.round(ms * 0.2),
          easing: 'easeOutQuad',
        })
          .add({
            targets: p,
            bodyY: -0.38,
            bodyZ: 0.34,
            bodyRotY: Math.PI * 2,
            bodyRotX: 0.48,
            bodyRotZ: -0.24,
            rLegX: -1.56,
            rLegZ: -0.74,
            lLegX: 0.68,
            rArmX: 0.65,
            lArmX: -0.95,
            lArmZ: 0.72,
            rArmZ: -0.58,
            headRotX: -0.32,
            scaleX: 1.18,
            scaleY: 0.82,
            scaleZ: 1.18,
            capeBoost: 2.18,
            duration: Math.round(ms * 0.46),
            easing: 'easeInOutCubic',
          })
          .add({
            targets: p,
            ...neutral,
            weight: 0,
            bodyRotY: Math.PI * 2,
            duration: Math.round(ms * 0.36),
            easing: 'easeOutElastic(1, 0.58)',
            complete: () => {
              p.bodyRotY = 0;
            },
          });
        break;
      }

      case 'dragon_kick': {
        // Coiled power crouch -> soaring flying blaze kick with high torso tilt & stretch -> landing absorb
        tl.add({
          targets: p,
          weight: 1,
          bodyY: -0.3,
          bodyZ: -0.2,
          bodyRotX: 0.28,
          bodyRotY: -0.42,
          rLegX: 0.72,
          lLegX: -0.42,
          rArmX: 0.55,
          lArmX: 0.45,
          scaleX: 1.24,
          scaleY: 0.76,
          scaleZ: 1.2,
          capeBoost: 0.7,
          duration: Math.round(ms * 0.2),
          easing: 'easeOutQuad',
        })
          .add({
            targets: p,
            bodyY: 0.76,
            bodyZ: 0.86,
            bodyRotX: -0.78,
            bodyRotY: -0.35,
            bodyRotZ: 0.22,
            headRotX: 0.58,
            rLegX: -1.84,
            rLegZ: -0.18,
            lLegX: 0.88,
            rArmX: 0.85,
            lArmX: -1.32,
            lArmZ: 0.62,
            rArmZ: -0.48,
            scaleX: 0.8,
            scaleY: 1.24,
            scaleZ: 1.28,
            capeBoost: 2.35,
            duration: Math.round(ms * 0.36),
            easing: 'easeOutExpo',
          })
          .add({
            targets: p,
            bodyY: -0.18,
            bodyZ: 0.34,
            bodyRotX: 0.22,
            rLegX: -0.32,
            lLegX: 0.34,
            scaleX: 1.18,
            scaleY: 0.84,
            scaleZ: 1.16,
            capeBoost: 1.1,
            duration: Math.round(ms * 0.16),
            easing: 'easeOutQuad',
          });
        settle(Math.round(ms * 0.34));
        break;
      }

      case 'palm': {
        // Coiled chi gather -> thunderous twin-palm blast
        tl.add({
          targets: p,
          weight: 1,
          bodyY: -0.18,
          bodyZ: -0.16,
          bodyRotX: -0.18,
          rArmX: -0.35,
          lArmX: -0.35,
          rArmZ: -0.48,
          lArmZ: 0.48,
          scaleX: 1.14,
          scaleY: 0.88,
          scaleZ: 1.14,
          duration: Math.round(ms * 0.26),
          easing: 'easeOutQuad',
        })
          .add({
            targets: p,
            bodyY: -0.06,
            bodyZ: 0.58,
            bodyRotX: 0.34,
            rArmX: -1.62,
            lArmX: -1.58,
            rArmZ: -0.08,
            lArmZ: 0.08,
            rLegX: -0.58,
            lLegX: 0.62,
            scaleX: 0.9,
            scaleY: 1.08,
            scaleZ: 1.24,
            capeBoost: 1.75,
            duration: Math.round(ms * 0.22),
            easing: 'easeOutExpo',
          });
        settle(Math.round(ms * 0.54));
        break;
      }

      case 'uppercut': {
        tl.add({
          targets: p,
          weight: 1,
          bodyY: -0.28,
          bodyRotX: 0.32,
          bodyRotY: -0.5,
          rArmX: 0.6,
          scaleX: 1.22,
          scaleY: 0.78,
          scaleZ: 1.22,
          duration: Math.round(ms * 0.22),
          easing: 'easeOutQuad',
        })
          .add({
            targets: p,
            bodyY: 0.66,
            bodyZ: 0.26,
            bodyRotX: -0.32,
            bodyRotY: 0.58,
            rArmX: -2.75,
            lArmX: 0.55,
            rLegX: -0.62,
            lLegX: 0.48,
            scaleX: 0.82,
            scaleY: 1.28,
            scaleZ: 0.82,
            capeBoost: 1.65,
            duration: Math.round(ms * 0.28),
            easing: 'easeOutExpo',
          });
        settle(Math.round(ms * 0.52));
        break;
      }

      case 'kick': {
        tl.add({
          targets: p,
          weight: 1,
          bodyY: -0.1,
          bodyRotX: -0.12,
          rLegX: 0.55,
          duration: Math.round(ms * 0.2),
          easing: 'easeOutQuad',
        })
          .add({
            targets: p,
            bodyY: 0.16,
            bodyZ: 0.38,
            bodyRotX: -0.4,
            bodyRotY: -0.38,
            headRotX: 0.26,
            rLegX: -2.02,
            lLegX: 0.38,
            rArmX: 0.65,
            lArmX: -1.15,
            scaleX: 0.9,
            scaleY: 1.12,
            scaleZ: 1.16,
            capeBoost: 1.5,
            duration: Math.round(ms * 0.24),
            easing: 'easeOutExpo',
          });
        settle(Math.round(ms * 0.54));
        break;
      }

      case 'roundhouse': {
        tl.add({
          targets: p,
          weight: 1,
          bodyY: 0.28,
          bodyRotY: Math.PI * 2,
          bodyRotX: -0.26,
          bodyRotZ: 0.32,
          rLegX: -1.68,
          rLegZ: -0.68,
          lLegX: 0.32,
          rArmX: -0.85,
          lArmX: 0.65,
          scaleX: 1.08,
          scaleY: 1.08,
          scaleZ: 1.08,
          capeBoost: 2.0,
          duration: Math.round(ms * 0.56),
          easing: 'easeInOutCubic',
        });
        tl.add({
          targets: p,
          ...neutral,
          weight: 0,
          bodyRotY: Math.PI * 2,
          duration: Math.round(ms * 0.42),
          easing: 'easeOutElastic(1, 0.58)',
          complete: () => {
            p.bodyRotY = 0;
          },
        });
        break;
      }

      case 'cast': {
        // Dramatic floating mystic channel surge
        tl.add({
          targets: p,
          weight: 1,
          bodyY: 0.32,
          bodyRotX: -0.18,
          rArmX: -1.85,
          lArmX: -1.78,
          rArmZ: -0.52,
          lArmZ: 0.52,
          scaleX: 0.9,
          scaleY: 1.16,
          scaleZ: 0.9,
          capeBoost: 1.55,
          duration: Math.round(ms * 0.3),
          easing: 'easeOutBack',
        })
          .add({
            targets: p,
            bodyY: 0.16,
            bodyZ: 0.24,
            bodyRotX: 0.16,
            rArmX: -1.55,
            lArmX: -1.55,
            rArmZ: -0.18,
            lArmZ: 0.18,
            scaleX: 1.14,
            scaleY: 0.94,
            scaleZ: 1.14,
            capeBoost: 1.85,
            duration: Math.round(ms * 0.22),
            easing: 'easeOutExpo',
          });
        settle(Math.round(ms * 0.5));
        break;
      }

      case 'shoot':
      case 'snipe': {
        const heavy = action === 'snipe';
        if (heavy) {
          this.pistolLeftRecoil = 0.78;
          this.pistolRightRecoil = 0.78;
        } else {
          this.pistolSide = -this.pistolSide;
          if (this.pistolSide > 0) {
            this.pistolRightRecoil = 0.58;
            this.pistolLeftRecoil = Math.max(this.pistolLeftRecoil, 0.08);
          } else {
            this.pistolLeftRecoil = 0.58;
            this.pistolRightRecoil = Math.max(this.pistolRightRecoil, 0.08);
          }
        }
        const twist = heavy ? 0 : this.pistolSide * 0.22;
        tl.add({
          targets: p,
          weight: 1,
          bodyZ: heavy ? -0.36 : -0.14,
          bodyRotX: heavy ? -0.28 : -0.12,
          bodyRotY: twist,
          rArmX: heavy ? -1.94 : this.pistolSide > 0 ? -1.86 : -1.5,
          lArmX: heavy ? -1.88 : this.pistolSide < 0 ? -1.86 : -1.5,
          pistolRecoil: heavy ? 0.65 : 0.22,
          scaleX: heavy ? 1.16 : 1.06,
          scaleY: heavy ? 0.9 : 0.96,
          scaleZ: heavy ? 0.86 : 0.94,
          capeBoost: heavy ? 1.5 : 0.82,
          duration: Math.round(ms * 0.22),
          easing: 'easeOutExpo',
        });
        settle(Math.round(ms * 0.62));
        break;
      }

      case 'railgun': {
        // Braced low marksman lock-on -> heavy beam discharge kickback recoil
        this.pistolLeftRecoil = 0.92;
        this.pistolRightRecoil = 0.96;
        tl.add({
          targets: p,
          weight: 1,
          bodyY: -0.26,
          bodyZ: -0.08,
          bodyRotX: 0.16,
          bodyRotY: -0.12,
          headRotX: -0.14,
          rArmX: -1.62,
          lArmX: -1.62,
          rArmZ: -0.1,
          lArmZ: 0.1,
          rLegX: 0.45,
          lLegX: -0.45,
          scaleX: 1.14,
          scaleY: 0.86,
          scaleZ: 1.12,
          capeBoost: 0.55,
          duration: Math.round(ms * 0.26),
          easing: 'easeOutQuad',
        })
          .add({
            targets: p,
            bodyY: -0.18,
            bodyZ: -0.58,
            bodyRotX: -0.46,
            headRotX: 0.28,
            rArmX: -2.18,
            lArmX: -2.14,
            pistolRecoil: 0.95,
            rLegX: -0.36,
            lLegX: 0.46,
            scaleX: 1.24,
            scaleY: 0.82,
            scaleZ: 0.78,
            capeBoost: 2.25,
            duration: Math.round(ms * 0.2),
            easing: 'easeOutExpo',
          });
        settle(Math.round(ms * 0.54));
        break;
      }

      case 'grapple': {
        // Pull-back coil -> extended forward snare throw -> sharp yank-back recoil
        tl.add({
          targets: p,
          weight: 1,
          bodyY: -0.1,
          bodyZ: -0.2,
          bodyRotY: 0.58,
          bodyRotX: -0.1,
          lArmX: -0.48,
          lArmZ: 0.82,
          rArmX: -0.55,
          scaleX: 1.08,
          scaleY: 0.94,
          scaleZ: 1.08,
          capeBoost: 0.45,
          duration: Math.round(ms * 0.18),
          easing: 'easeOutQuad',
        })
          .add({
            targets: p,
            bodyY: -0.06,
            bodyZ: 0.52,
            bodyRotY: -0.56,
            bodyRotX: 0.34,
            headRotY: 0.48,
            lArmX: -1.78,
            lArmZ: -0.08,
            rArmX: 0.48,
            rArmZ: -0.34,
            lLegX: -0.58,
            rLegX: 0.58,
            scaleX: 0.88,
            scaleY: 1.04,
            scaleZ: 1.24,
            capeBoost: 1.45,
            duration: Math.round(ms * 0.24),
            easing: 'easeOutExpo',
          })
          .add({
            targets: p,
            bodyY: -0.16,
            bodyZ: -0.32,
            bodyRotY: 0.72,
            bodyRotX: -0.28,
            headRotY: -0.52,
            lArmX: -0.38,
            lArmZ: 0.58,
            rArmX: -1.05,
            lLegX: 0.42,
            rLegX: -0.52,
            scaleX: 1.18,
            scaleY: 0.88,
            scaleZ: 0.92,
            capeBoost: 1.65,
            duration: Math.round(ms * 0.22),
            easing: 'easeOutBack',
          });
        settle(Math.round(ms * 0.38));
        break;
      }

      case 'dodge': {
        tl.add({
          targets: p,
          weight: 1,
          bodyY: 0.58,
          bodyRotX: Math.PI * 2,
          scaleX: 0.86,
          scaleY: 1.18,
          scaleZ: 0.86,
          rLegX: 0.8,
          lLegX: 0.8,
          rArmX: 0.5,
          lArmX: 0.5,
          capeBoost: 1.9,
          duration: Math.round(ms * 0.6),
          easing: 'easeInOutCubic',
        });
        tl.add({
          targets: p,
          ...neutral,
          weight: 0,
          bodyRotX: Math.PI * 2,
          duration: Math.round(ms * 0.38),
          easing: 'easeOutElastic(1, 0.55)',
          complete: () => {
            p.bodyRotX = 0;
          },
        });
        break;
      }

      case 'backflip': {
        // Spring crouch -> crisp acrobatic backward tuck flip -> landing absorb & settle
        tl.add({
          targets: p,
          weight: 1,
          bodyY: -0.28,
          bodyZ: 0.12,
          bodyRotX: 0.34,
          lLegX: -0.55,
          rLegX: -0.55,
          lArmX: 0.42,
          rArmX: 0.42,
          scaleX: 1.2,
          scaleY: 0.78,
          scaleZ: 1.2,
          capeBoost: 0.55,
          duration: Math.round(ms * 0.18),
          easing: 'easeOutQuad',
        })
          .add({
            targets: p,
            bodyY: 0.88,
            bodyZ: -0.42,
            bodyRotX: -Math.PI * 2,
            lLegX: -0.95,
            rLegX: -0.95,
            lArmX: -1.1,
            rArmX: -1.1,
            lArmZ: 0.35,
            rArmZ: -0.35,
            scaleX: 0.84,
            scaleY: 1.22,
            scaleZ: 0.84,
            capeBoost: 2.2,
            duration: Math.round(ms * 0.46),
            easing: 'easeInOutCubic',
          })
          .add({
            targets: p,
            bodyY: -0.18,
            bodyZ: -0.1,
            bodyRotX: -Math.PI * 2 + 0.16,
            rLegX: -0.28,
            lLegX: 0.24,
            scaleX: 1.18,
            scaleY: 0.82,
            scaleZ: 1.18,
            capeBoost: 1.1,
            duration: Math.round(ms * 0.14),
            easing: 'easeOutQuad',
          })
          .add({
            targets: p,
            ...neutral,
            weight: 0,
            bodyRotX: -Math.PI * 2,
            duration: Math.round(ms * 0.28),
            easing: 'easeOutElastic(1, 0.55)',
            complete: () => {
              p.bodyRotX = 0;
            },
          });
        break;
      }

      case 'side_dodge_left':
      case 'side_dodge_right': {
        // Low evasive banking sidestep lean/roll with skid catch
        const side = action === 'side_dodge_left' ? 1 : -1;
        tl.add({
          targets: p,
          weight: 1,
          bodyY: -0.26,
          bodyRotZ: -side * 0.22,
          bodyRotX: 0.24,
          scaleX: 1.16,
          scaleY: 0.84,
          scaleZ: 1.14,
          capeBoost: 0.65,
          duration: Math.round(ms * 0.18),
          easing: 'easeOutQuad',
        })
          .add({
            targets: p,
            bodyY: -0.14,
            bodyZ: 0.12,
            bodyRotZ: side * 0.82,
            bodyRotY: side * 0.68,
            bodyRotX: 0.42,
            lLegX: side > 0 ? -0.72 : 0.44,
            rLegX: side > 0 ? 0.44 : -0.72,
            lLegZ: side * 0.34,
            rLegZ: side * 0.22,
            lArmX: -0.85,
            rArmX: -0.85,
            lArmZ: side > 0 ? 0.62 : 0.18,
            rArmZ: side < 0 ? -0.62 : -0.18,
            scaleX: 0.88,
            scaleY: 0.86,
            scaleZ: 1.24,
            capeBoost: 1.95,
            duration: Math.round(ms * 0.36),
            easing: 'easeOutExpo',
          })
          .add({
            targets: p,
            bodyY: -0.22,
            bodyRotZ: side * 0.28,
            bodyRotY: -side * 0.24,
            scaleX: 1.16,
            scaleY: 0.86,
            scaleZ: 1.12,
            capeBoost: 1.0,
            duration: Math.round(ms * 0.16),
            easing: 'easeOutQuad',
          });
        settle(Math.round(ms * 0.34));
        break;
      }

      case 'shadow_step': {
        // Vanishing tight crouch snap -> low assassin emerge twist
        tl.add({
          targets: p,
          weight: 1,
          bodyY: -0.48,
          bodyZ: -0.14,
          bodyRotX: 0.46,
          bodyRotY: -0.95,
          rArmX: -0.55,
          lArmX: -0.55,
          rArmZ: 0.42,
          lArmZ: -0.42,
          rLegX: -0.62,
          lLegX: 0.52,
          scaleX: 0.68,
          scaleY: 0.64,
          scaleZ: 0.68,
          capeBoost: 1.6,
          duration: Math.round(ms * 0.24),
          easing: 'easeInExpo',
        })
          .add({
            targets: p,
            bodyY: -0.16,
            bodyZ: 0.62,
            bodyRotX: 0.36,
            bodyRotY: 1.38,
            bodyRotZ: -0.26,
            headRotY: -0.78,
            headRotX: -0.24,
            rArmX: -1.42,
            rArmZ: -1.28,
            lArmX: 0.62,
            lArmZ: 0.62,
            swordExtraZ: -0.62,
            rLegX: -0.58,
            lLegX: 0.64,
            scaleX: 1.12,
            scaleY: 0.96,
            scaleZ: 1.24,
            capeBoost: 2.1,
            duration: Math.round(ms * 0.32),
            easing: 'easeOutExpo',
          });
        settle(Math.round(ms * 0.44));
        break;
      }
    }
  }

  public update(
    dt: number,
    time: number,
    speed: number,
    stance: MoveStance,
    weapon: ActiveWeapon,
    isGrounded: boolean,
    isIgnited: boolean,
    hasShield: boolean,
    isSlowMo: boolean,
    isLevitation: boolean,
    vy = 0
  ): void {
    // Toggle weapon visibility
    const showSword = weapon === 'sword';
    this.swordInHand.visible = showSword;
    this.swordOnBack.visible = !showSword;
    this.pistolRight.visible = weapon === 'gun';
    this.pistolLeft.visible = weapon === 'gun';
    this.grimoire.visible = weapon === 'magic';

    // Blade flame enchant visual + rune fuller channel glow
    if (isIgnited) {
      this.swordBladeMat.emissive.setHex(0xff5511);
      this.swordBladeMat.emissiveIntensity = 1.6 + Math.sin(time * 18) * 0.4;
      this.swordRuneMat.color.setHex(0xffdd66);
      this.igniteLight.intensity = 6 + Math.sin(time * 16) * 2;
    } else {
      this.swordBladeMat.emissive.setHex(0x38bdf8);
      this.swordBladeMat.emissiveIntensity = 0.35;
      this.swordRuneMat.color.setHex(this.originEyeHex);
      this.igniteLight.intensity = 0;
    }

    // Chi rings glow when unarmed or martial arts
    const chiTarget = weapon === 'unarmed' ? 0.55 : 0;
    for (const r of this.chiRings) {
      const m = r.material as THREE.MeshBasicMaterial;
      m.opacity = THREE.MathUtils.lerp(m.opacity, chiTarget, Math.min(1, dt * 8));
      r.rotation.z = time * 4;
    }

    // Floating open animated grimoire + flapping pages + orbiting golden shards
    if (this.grimoire.visible) {
      this.grimoire.position.y = 1.56 + Math.sin(time * 3.0) * 0.14;
      this.grimoire.rotation.y = Math.sin(time * 1.3) * 0.38 + 0.42;
      this.grimoire.rotation.x = 0.52 + Math.sin(time * 1.9) * 0.08;
      const flap = Math.sin(time * 4.2) * 0.16;
      this.grimoireLeftLeaf.rotation.z = -0.42 - flap;
      this.grimoireRightLeaf.rotation.z = 0.42 + flap;
      this.grimoireShards.forEach((shard, idx) => {
        const a = time * 2.4 + (idx * Math.PI * 2) / 3;
        shard.position.set(Math.cos(a) * 0.42, 0.16 + Math.sin(time * 3.5 + idx) * 0.09, Math.sin(a) * 0.34);
        shard.rotation.y = a + Math.PI * 0.25;
        shard.rotation.x = Math.sin(time * 2 + idx) * 0.35;
      });
    }

    // Ground rune circle appears while slow-mo typing or casting
    const circleTarget = isSlowMo || weapon === 'magic' ? 0.68 : 0.12;
    const cm = this.castCircle.material as THREE.MeshBasicMaterial;
    cm.opacity = THREE.MathUtils.lerp(cm.opacity, circleTarget, Math.min(1, dt * 8));
    this.castCircle.rotation.z = time * (isSlowMo ? 1.8 : 0.45);
    const cScale = isSlowMo ? 1.18 + Math.sin(time * 5) * 0.06 : 0.9;
    this.castCircle.scale.setScalar(THREE.MathUtils.lerp(this.castCircle.scale.x, cScale, Math.min(1, dt * 8)));

    // Shield dome
    const sm = this.shieldSphere.material as THREE.MeshBasicMaterial;
    sm.opacity = THREE.MathUtils.lerp(sm.opacity, hasShield ? 0.28 + Math.sin(time * 4) * 0.06 : 0, Math.min(1, dt * 8));
    this.shieldSphere.rotation.y = time * 0.8;

    // Eye color blends origin identity with active weapon
    this.eyeMat.color.setHex(
      weapon === 'sword'
        ? 0xfcd34d
        : weapon === 'magic'
          ? 0xe879f9
          : weapon === 'gun'
            ? 0x5eead4
            : this.originEyeHex
    );

    // Stop-skid brake settle when decelerating hard to a halt on ground
    if (this.prevSpeed > 4.2 && speed < 1.2 && isGrounded) {
      this.locoAnim?.pause();
      this.locoAnim = anime.timeline({ autoplay: true })
        .add({
          targets: this.locoImpulse,
          bodyY: -0.11,
          bodyRotX: 0.22,
          scaleX: 1.09,
          scaleY: 0.91,
          scaleZ: 1.09,
          capeBoost: 0.72,
          duration: 100,
          easing: 'easeOutQuad',
        })
        .add({
          targets: this.locoImpulse,
          bodyY: 0,
          bodyRotX: 0,
          scaleX: 1,
          scaleY: 1,
          scaleZ: 1,
          capeBoost: 0,
          duration: 280,
          easing: 'easeOutElastic(1, 0.58)',
        });
    }
    this.prevSpeed = speed;

    // Decay alternating dual-pistol recoil smoothly
    const pistolDecay = Math.exp(-dt * 12);
    this.pistolLeftRecoil *= pistolDecay;
    this.pistolRightRecoil *= pistolDecay;

    // Base locomotion pose (rich hip bounce, counter-twist, pumping elbows & heroic guard!)
    this.walkPhase += dt * (speed > 0.6 ? Math.min(15.5, 4.5 + speed * 1.25) : 2.3);
    const moving = speed > 0.6 && isGrounded && !isLevitation;
    const runAmp = stance === 'sprint' ? 1.08 : stance === 'run' ? 0.82 : stance === 'walk' ? 0.48 : 0.42;

    const baseY = isLevitation
      ? 0.48 + Math.sin(time * 3.8) * 0.14
      : stance === 'crouch'
        ? -0.34
        : 0;
    let locoX = 0;
    let locoY = baseY;
    let locoRotX = 0;
    let locoRotY = 0;
    let locoRotZ = 0;
    let lLegX = 0;
    let rLegX = 0;
    let lArmX = 0;
    let rArmX = 0;
    let lArmZ = 0.14;
    let rArmZ = -0.14;
    let headRotY = 0;
    let headRotX = 0;
    let swordBaseX = 0;
    let swordBaseZ = 0;

    if (moving) {
      const s = Math.sin(this.walkPhase);
      const bounce = Math.abs(s);
      lLegX = s * runAmp;
      rLegX = -s * runAmp;
      lArmX = -s * runAmp * 0.78 - (stance === 'sprint' ? 0.35 : 0.12);
      rArmX = s * runAmp * (weapon === 'sword' ? 0.42 : 0.68) - (weapon === 'sword' ? 0.25 : 0.12);
      locoX = s * (stance === 'sprint' ? 0.09 : 0.045);
      locoY += bounce * (stance === 'sprint' ? 0.2 : stance === 'run' ? 0.13 : 0.06);
      locoRotX = stance === 'sprint' ? 0.28 : stance === 'run' ? 0.15 : 0.05;
      locoRotY = -s * (stance === 'sprint' ? 0.22 : 0.13);
      locoRotZ = -s * (stance === 'sprint' ? 0.07 : 0.035);
      headRotY = -locoRotY * 0.85;
      headRotX = -locoRotX * 0.6;

      // Distinct weapon-drawn run postures
      if (weapon === 'sword') {
        rArmX = -0.34 + s * runAmp * 0.22;
        rArmZ = -0.68;
        locoRotY -= 0.14;
        swordBaseX = -0.32;
        swordBaseZ = -0.46;
      } else if (weapon === 'gun') {
        const gunBob = Math.cos(this.walkPhase) * 0.06;
        lArmX = -1.38 + gunBob;
        rArmX = -1.44 - gunBob;
        lArmZ = 0.16;
        rArmZ = -0.16;
        locoRotX += 0.08;
      } else if (weapon === 'magic') {
        lArmX = -1.18 + Math.sin(time * 3.5) * 0.08;
        lArmZ = 0.58;
        rArmX = s * runAmp * 0.5 - 0.18;
        rArmZ = -0.28;
      }

      if (stance === 'circle') {
        locoY -= 0.06;
        locoRotX += 0.08;
        locoRotZ += 0.16 + Math.sin(time * 3.8) * 0.04;
      }
    } else if (!isGrounded && !isLevitation) {
      // Distinct airborne arcs: rising launch vs apex hang vs descending landing prep
      if (vy > 1.5) {
        lLegX = -0.78;
        rLegX = 0.56;
        lArmX = -0.95;
        rArmX = -0.72;
        lArmZ = 0.42;
        rArmZ = -0.42;
        locoRotX = -0.14;
        headRotX = -0.12;
      } else if (vy < -1.5) {
        lLegX = -0.24;
        rLegX = -0.14;
        lArmX = -1.45;
        rArmX = -1.32;
        lArmZ = 0.52;
        rArmZ = -0.52;
        locoRotX = 0.22;
        headRotX = -0.22;
      } else {
        lLegX = -0.42;
        rLegX = 0.28;
        lArmX = -0.45;
        rArmX = -0.35;
        lArmZ = 0.62;
        rArmZ = -0.62;
        locoRotX = 0.04;
      }
    } else if (stance === 'crouch') {
      // Coiled crouch idle with subtle tense breathing
      const breathe = Math.sin(time * 3.1);
      locoY += breathe * 0.022;
      locoRotX = 0.24;
      headRotX = -0.18;
      lLegX = -0.42;
      rLegX = 0.36;
      lArmX = weapon === 'gun' ? -1.36 + breathe * 0.02 : -0.52 + breathe * 0.04;
      rArmX = weapon === 'gun' ? -1.42 - breathe * 0.02 : -0.58 - breathe * 0.04;
      lArmZ = 0.28;
      rArmZ = weapon === 'sword' ? -0.46 : -0.28;
      if (weapon === 'sword') {
        swordBaseX = -0.2;
        swordBaseZ = -0.32;
      }
    } else {
      // Heroic athletic breathing combat idle!
      const breathe = Math.sin(time * 2.5);
      locoY += breathe * 0.035;
      locoRotY = weapon === 'sword' ? -0.18 : weapon === 'gun' ? 0.08 : 0;
      lArmX = weapon === 'gun' ? -1.35 + breathe * 0.03 : weapon === 'magic' ? -1.05 + breathe * 0.06 : -0.14 + breathe * 0.05;
      rArmX = weapon === 'gun' ? -1.48 - breathe * 0.03 : weapon === 'sword' ? -0.48 + breathe * 0.06 : -0.22 - breathe * 0.05;
      lArmZ = weapon === 'magic' ? 0.52 : 0.22;
      rArmZ = weapon === 'sword' ? -0.34 : -0.22;
      lLegX = -0.12;
      rLegX = 0.12;
      headRotY = -locoRotY * 0.7;
      if (stance === 'circle') {
        locoY -= 0.08;
        locoRotX = 0.1;
        locoRotZ = 0.15 + Math.sin(time * 3.6) * 0.035;
      }
    }

    // Blend Anime.js action timeline pose smoothly on top of locomotion + movement impulses!
    const ap = this.animPose;
    const li = this.locoImpulse;
    const w = ap.weight;

    this.bodyPivot.position.x = THREE.MathUtils.lerp(locoX, 0, w);
    this.bodyPivot.position.y = THREE.MathUtils.lerp(locoY, baseY + ap.bodyY, w) + li.bodyY;
    this.bodyPivot.position.z = ap.bodyZ * w;

    this.bodyPivot.rotation.x = THREE.MathUtils.lerp(locoRotX, ap.bodyRotX, w) + li.bodyRotX;
    this.bodyPivot.rotation.y = THREE.MathUtils.lerp(locoRotY, ap.bodyRotY, w) + li.bodyRotY;
    this.bodyPivot.rotation.z = THREE.MathUtils.lerp(locoRotZ, ap.bodyRotZ, w) + li.bodyRotZ;

    this.bodyPivot.scale.set(
      THREE.MathUtils.lerp(1, ap.scaleX, w) * li.scaleX,
      THREE.MathUtils.lerp(1, ap.scaleY, w) * li.scaleY,
      THREE.MathUtils.lerp(1, ap.scaleZ, w) * li.scaleZ
    );

    this.head.rotation.x = THREE.MathUtils.lerp(headRotX, ap.headRotX, w);
    this.head.rotation.y = THREE.MathUtils.lerp(headRotY, ap.headRotY, w);

    this.leftLeg.rotation.x = THREE.MathUtils.lerp(lLegX, ap.lLegX, w);
    this.leftLeg.rotation.z = ap.lLegZ * w;
    this.rightLeg.rotation.x = THREE.MathUtils.lerp(rLegX, ap.rLegX, w);
    this.rightLeg.rotation.z = ap.rLegZ * w;

    this.leftArm.rotation.x = THREE.MathUtils.lerp(lArmX, ap.lArmX, w);
    this.leftArm.rotation.y = ap.lArmY * w;
    this.leftArm.rotation.z = THREE.MathUtils.lerp(lArmZ, ap.lArmZ, w);
    this.rightArm.rotation.x = THREE.MathUtils.lerp(rArmX, ap.rArmX, w);
    this.rightArm.rotation.y = ap.rArmY * w;
    this.rightArm.rotation.z = THREE.MathUtils.lerp(rArmZ, ap.rArmZ, w);

    // Expressive blade whip & alternating dual-pistol recoil driven by anime.js + impulse decay!
    this.swordInHand.rotation.x = Math.PI * 0.44 + THREE.MathUtils.lerp(swordBaseX, ap.swordExtraX, w);
    this.swordInHand.rotation.z = THREE.MathUtils.lerp(swordBaseZ, ap.swordExtraZ, w);
    this.pistolRight.rotation.x = -(this.pistolRightRecoil + ap.pistolRecoil * 0.25 * w);
    this.pistolLeft.rotation.x = -(this.pistolLeftRecoil + ap.pistolRecoil * 0.25 * w);

    // Dynamic cape billowing physics boosted by anime.js attacks/turns/jumps!
    const flutter = Math.min(1.6, speed / 8.5 + ap.capeBoost * 0.68 + li.capeBoost * 0.6);
    this.capeSegments.forEach((seg, i) => {
      const wave = Math.sin(time * (6.2 + flutter * 8.5) - i * 0.85) * (0.07 + flutter * 0.14);
      const twist = Math.cos(time * 4.0 - i * 0.7) * (0.03 + flutter * 0.06);
      seg.rotation.x = 0.16 + flutter * 0.48 + wave + i * 0.065;
      seg.rotation.z = twist;
      seg.position.z = -0.20 - i * (0.06 + flutter * 0.145);
      seg.position.y = 1.56 - i * (0.245 - flutter * 0.032);
    });

    // Helmet plume trail
    this.plumeSegments.forEach((pSeg, i) => {
      const wave = Math.sin(time * (7.2 + flutter * 9.5) - i * 1.1) * (0.08 + flutter * 0.17);
      pSeg.rotation.x = 0.68 + flutter * 0.42 + wave + i * 0.14;
      pSeg.rotation.z = Math.sin(time * 4.6 - i * 0.8) * 0.07;
    });
  }

  public dispose(): void {
    this.activeTimeline?.pause();
    this.activeTimeline = null;
    this.locoAnim?.pause();
    this.locoAnim = null;
    this.turnAnim?.pause();
    this.turnAnim = null;
    anime.remove(this.animPose);
    anime.remove(this.locoImpulse);
    this.pistolLeftRecoil = 0;
    this.pistolRightRecoil = 0;
  }
}
