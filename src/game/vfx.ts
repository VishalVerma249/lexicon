import * as THREE from 'three';
import { createSmokeTexture, createSoftGlowTexture } from './textures';

interface SparkParticle {
  kind: 'spark';
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
  scale0: number;
}

interface EmberParticle {
  kind: 'ember';
  sprite: THREE.Sprite;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
  scale0: number;
  phase: number;
}

type Particle = SparkParticle | EmberParticle;

interface ExpandingShockwave {
  group: THREE.Group;
  outerRing: THREE.Mesh;
  innerRing: THREE.Mesh;
  skirt: THREE.Mesh;
  outerMat: THREE.MeshBasicMaterial;
  innerMat: THREE.MeshBasicMaterial;
  skirtMat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  maxScale: number;
}

interface SlashArc {
  group: THREE.Group;
  auraMesh: THREE.Mesh;
  coreMesh: THREE.Mesh;
  finMesh: THREE.Mesh;
  auraMat: THREE.MeshBasicMaterial;
  coreMat: THREE.MeshBasicMaterial;
  finMat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  spin: number;
  baseScale: number;
}

interface BoltEffect {
  object: THREE.Object3D;
  materials: THREE.Material[];
  baseOpacities: number[];
  ownsGeometries: THREE.BufferGeometry[];
  life: number;
  maxLife: number;
  flicker?: boolean;
  popScale?: number;
}

interface MotionGhost {
  group: THREE.Group;
  outerMat: THREE.MeshBasicMaterial;
  coreMat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
}

interface SmokePuff {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  scale0: number;
  rotSpeed: number;
  peakOpacity: number;
}

interface RunePillar {
  group: THREE.Group;
  column: THREE.Mesh;
  ring1: THREE.Mesh;
  ring2: THREE.Mesh;
  flare: THREE.Sprite;
  colMat: THREE.MeshBasicMaterial;
  ring1Mat: THREE.MeshBasicMaterial;
  ring2Mat: THREE.MeshBasicMaterial;
  flareMat: THREE.SpriteMaterial;
  life: number;
  maxLife: number;
  height: number;
  radius: number;
}

interface TrailParticle {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  scale0: number;
  scaleEnd: number;
  peakOpacity: number;
  active: boolean;
}

const UP_AXIS = new THREE.Vector3(0, 1, 0);
const WHITE = new THREE.Color(0xffffff);

function buildSparkNeedleGeometry(): THREE.BufferGeometry {
  // Elongated diamond/needle shard oriented along +Y (-0.5..+0.5) for dynamic velocity stretching
  const w = 0.065;
  const positions = new Float32Array([
    0, 0.52, 0, // tip
    w, 0.02, 0,
    0, 0.02, w,
    -w, 0.02, 0,
    0, 0.02, -w,
    0, -0.52, 0, // tail
  ]);
  const indices = [
    0, 1, 2,
    0, 2, 3,
    0, 3, 4,
    0, 4, 1,
    5, 2, 1,
    5, 3, 2,
    5, 4, 3,
    5, 1, 4,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildCrescentRibbonGeometry(
  radius: number,
  arc: number,
  innerFactor: number,
  outerFactor: number,
  segments: number,
  fullCircle: boolean,
  camber = 0
): THREE.BufferGeometry {
  // 3 vertices per cross-section: inner (lum 0), mid (lum ~0.68), outer (lum 1.0)
  const cols = segments + 1;
  const positions = new Float32Array(cols * 3 * 3);
  const colors = new Float32Array(cols * 3 * 3);
  const indices: number[] = [];

  for (let i = 0; i < cols; i++) {
    const u = i / segments;
    let angle: number;
    let widthProfile: number;
    let edgeFade: number;
    let yOff: number;

    if (fullCircle) {
      angle = u * Math.PI * 2;
      // Twin sweeping scythe crests chasing around the full 360° whirlwind
      const wave = 0.5 + 0.5 * Math.sin(u * Math.PI * 4 - 0.35);
      widthProfile = 0.28 + 0.72 * Math.pow(wave, 0.85);
      edgeFade = 0.4 + 0.6 * Math.pow(wave, 0.55);
      yOff = Math.sin(u * Math.PI * 4) * camber * 0.65;
    } else {
      angle = (u - 0.5) * arc;
      // Slight forward-weighted crescent taper pinching smoothly to razor points at both tips
      const s = Math.sin(u * Math.PI);
      widthProfile = Math.pow(Math.max(0, s), 0.78);
      edgeFade = Math.pow(Math.max(0, s), 0.42);
      yOff = s * camber;
    }

    const rBase = radius * 0.99;
    const rOut = rBase + (radius * outerFactor - rBase) * Math.pow(widthProfile, 0.45);
    const rIn = rBase - (rBase - radius * innerFactor) * Math.pow(widthProfile, 1.15);
    const rMid = rIn + (rOut - rIn) * 0.66;

    const sinA = Math.sin(angle);
    const cosA = Math.cos(angle);

    const vBase = i * 9;
    // Inner trailing edge (fades smoothly to zero luminance under additive blending)
    positions[vBase + 0] = sinA * rIn;
    positions[vBase + 1] = yOff - camber * 0.15;
    positions[vBase + 2] = cosA * rIn;
    colors[vBase + 0] = 0;
    colors[vBase + 1] = 0;
    colors[vBase + 2] = 0;

    // Mid body edge
    positions[vBase + 3] = sinA * rMid;
    positions[vBase + 4] = yOff;
    positions[vBase + 5] = cosA * rMid;
    const midLum = 0.66 * edgeFade;
    colors[vBase + 3] = midLum;
    colors[vBase + 4] = midLum;
    colors[vBase + 5] = midLum;

    // Outer razor cutting edge (hottest line)
    positions[vBase + 6] = sinA * rOut;
    positions[vBase + 7] = yOff + camber * 0.08;
    positions[vBase + 8] = cosA * rOut;
    const outLum = 1.0 * edgeFade;
    colors[vBase + 6] = outLum;
    colors[vBase + 7] = outLum;
    colors[vBase + 8] = outLum;

    if (i < segments) {
      const a0 = i * 3;
      const b0 = (i + 1) * 3;
      // Inner-to-mid quad
      indices.push(a0, a0 + 1, b0);
      indices.push(a0 + 1, b0 + 1, b0);
      // Mid-to-outer quad
      indices.push(a0 + 1, a0 + 2, b0 + 1);
      indices.push(a0 + 2, b0 + 2, b0 + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(indices);
  return geo;
}

function buildRingGradientGeometry(innerR: number, outerR: number, segments: number, rimBias = 0.72): THREE.BufferGeometry {
  const cols = segments + 1;
  const positions = new Float32Array(cols * 3 * 3);
  const colors = new Float32Array(cols * 3 * 3);
  const indices: number[] = [];
  const midR = innerR + (outerR - innerR) * rimBias;

  for (let i = 0; i < cols; i++) {
    const a = (i / segments) * Math.PI * 2;
    const cosA = Math.cos(a);
    const sinA = Math.sin(a);
    const v = i * 9;

    // Inner fade edge (luminance 0)
    positions[v + 0] = cosA * innerR;
    positions[v + 1] = 0;
    positions[v + 2] = sinA * innerR;
    colors[v + 0] = 0;
    colors[v + 1] = 0;
    colors[v + 2] = 0;

    // Bright crest
    positions[v + 3] = cosA * midR;
    positions[v + 4] = 0;
    positions[v + 5] = sinA * midR;
    colors[v + 3] = 1;
    colors[v + 4] = 1;
    colors[v + 5] = 1;

    // Outer edge softened slightly so it reads razor-clean without aliasing
    positions[v + 6] = cosA * outerR;
    positions[v + 7] = 0;
    positions[v + 8] = sinA * outerR;
    colors[v + 6] = 0.25;
    colors[v + 7] = 0.25;
    colors[v + 8] = 0.25;

    if (i < segments) {
      const a0 = i * 3;
      const b0 = (i + 1) * 3;
      indices.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1);
      indices.push(a0 + 1, b0 + 1, a0 + 2, a0 + 2, b0 + 1, b0 + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(indices);
  return geo;
}

function buildBlastSkirtGeometry(segments = 36, height = 0.56): THREE.BufferGeometry {
  // Subtle translucent vertical blast skirt dome fading smoothly from bright ground rim to zero at top
  const rows = 4;
  const cols = segments + 1;
  const positions = new Float32Array(cols * (rows + 1) * 3);
  const colors = new Float32Array(cols * (rows + 1) * 3);
  const indices: number[] = [];

  for (let i = 0; i < cols; i++) {
    const a = (i / segments) * Math.PI * 2;
    const cosA = Math.cos(a);
    const sinA = Math.sin(a);
    for (let r = 0; r <= rows; r++) {
      const t = r / rows; // 0 = ground rim, 1 = upper dome fade
      const rad = 1.0 - t * t * 0.28;
      const y = Math.sin(t * Math.PI * 0.5) * height;
      const lum = Math.pow(1 - t, 1.85);
      const idx = (i * (rows + 1) + r) * 3;
      positions[idx + 0] = cosA * rad;
      positions[idx + 1] = y;
      positions[idx + 2] = sinA * rad;
      colors[idx + 0] = lum;
      colors[idx + 1] = lum;
      colors[idx + 2] = lum;
    }
  }

  const stride = rows + 1;
  for (let i = 0; i < segments; i++) {
    for (let r = 0; r < rows; r++) {
      const a = i * stride + r;
      const b = (i + 1) * stride + r;
      indices.push(a, b, a + 1);
      indices.push(a + 1, b, b + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(indices);
  return geo;
}

function buildMotionGhostGeometry(width = 0.44, height = 2.15, depth = 0.2): THREE.BufferGeometry {
  // Stylized vertical tapered energy streak silhouette (cross-fins + diamond body contour)
  const rings = 6;
  const ringProfile: Array<[number, number, number]> = [
    [0.0, 0.08, 0.0], // foot tip (faded)
    [0.24, 0.55, 0.35], // lower leg taper
    [0.52, 0.85, 0.72], // waist/hip
    [0.74, 1.0, 1.0], // shoulders peak
    [0.89, 0.62, 0.75], // neck/head
    [1.0, 0.1, 0.0], // crown wisp (faded)
  ];

  const sides = 6;
  const cols = sides + 1;
  const positions = new Float32Array(rings * cols * 3);
  const colors = new Float32Array(rings * cols * 3);
  const indices: number[] = [];

  for (let r = 0; r < rings; r++) {
    const [yFrac, wScale, lum] = ringProfile[r];
    const y = yFrac * height;
    const rx = width * wScale;
    const rz = depth * wScale;
    for (let s = 0; s < cols; s++) {
      const a = (s / sides) * Math.PI * 2;
      const idx = (r * cols + s) * 3;
      positions[idx + 0] = Math.cos(a) * rx;
      positions[idx + 1] = y;
      positions[idx + 2] = Math.sin(a) * rz;
      // Soft edge bias so side silhouette reads sleek & airy
      const edge = 0.55 + 0.45 * Math.abs(Math.sin(a));
      const c = lum * edge;
      colors[idx + 0] = c;
      colors[idx + 1] = c;
      colors[idx + 2] = c;
    }
  }

  for (let r = 0; r < rings - 1; r++) {
    for (let s = 0; s < sides; s++) {
      const a = r * cols + s;
      const b = a + cols;
      indices.push(a, b, a + 1);
      indices.push(a + 1, b, b + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(indices);
  return geo;
}

function buildRunePillarColumnGeometry(): THREE.BufferGeometry {
  // Open-ended tapered cylinder with vertical vertex-color fade (soft bottom rim, glowing lower body, feathered top)
  const geo = new THREE.CylinderGeometry(0.62, 1.0, 1, 24, 3, true);
  const posAttr = geo.getAttribute('position');
  const colors = new Float32Array(posAttr.count * 3);
  for (let i = 0; i < posAttr.count; i++) {
    const t = Math.max(0, Math.min(1, posAttr.getY(i) + 0.5));
    const fadeIn = Math.sin(Math.min(1, t / 0.16) * Math.PI * 0.5);
    const fadeOut = Math.pow(1 - t, 1.55);
    const lum = fadeIn * fadeOut;
    colors[i * 3 + 0] = lum;
    colors[i * 3 + 1] = lum;
    colors[i * 3 + 2] = lum;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

export class VFXSystem {
  private static readonly MAX_PILLARS = 8;
  private static readonly MAX_TRAIL_PARTICLES = 64;

  private scene: THREE.Scene;
  private particles: Particle[] = [];
  private rings: ExpandingShockwave[] = [];
  private slashes: SlashArc[] = [];
  private bolts: BoltEffect[] = [];
  private ghosts: MotionGhost[] = [];
  private smokes: SmokePuff[] = [];
  private pillars: RunePillar[] = [];
  private trailPool: TrailParticle[] = [];
  private trailCursor = 0;

  // Shared unit geometries (disposed ONLY in VFXSystem.dispose()!)
  private sparkGeo = buildSparkNeedleGeometry();
  private ringOuterGeo = buildRingGradientGeometry(0.78, 1.02, 48, 0.72);
  private ringInnerGeo = buildRingGradientGeometry(0.52, 0.88, 36, 0.65);
  private domeSkirtGeo = buildBlastSkirtGeometry(36, 0.58);
  private beamUnitGeo = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
  private pillarColGeo = buildRunePillarColumnGeometry();
  private pillarRingGeo = new THREE.TorusGeometry(1, 0.034, 8, 40);
  private ghostOuterGeo = buildMotionGhostGeometry(0.46, 2.15, 0.22);
  private ghostCoreGeo = buildMotionGhostGeometry(0.16, 2.05, 0.08);
  private glowTex = createSoftGlowTexture();
  private smokeTex = createSmokeTexture();

  private tmpDir = new THREE.Vector3();
  private tmpMid = new THREE.Vector3();

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  /**
   * Kinetic impact burst: velocity-stretched streaking spark shards + warm floating glow embers.
   */
  public burst(
    pos: THREE.Vector3,
    color: number,
    count = 16,
    speed = 8,
    size = 1,
    gravity = 16,
    life = 0.55
  ): void {
    const baseCol = new THREE.Color(color);
    const sparkCol = baseCol.clone().lerp(WHITE, 0.45);
    const emberCol = baseCol.clone().lerp(new THREE.Color(0xfff1d6), 0.35);

    const sparkCount = Math.max(1, Math.round(count * 0.68));
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI;
      const pLife = life * (0.68 + Math.random() * 0.58);

      if (i < sparkCount) {
        const mat = new THREE.MeshBasicMaterial({
          color: sparkCol,
          transparent: true,
          opacity: 1,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const m = new THREE.Mesh(this.sparkGeo, mat);
        m.position.copy(pos);
        const spd = speed * (0.65 + Math.random() * 0.85);
        const vel = new THREE.Vector3(
          Math.sin(phi) * Math.cos(theta) * spd,
          Math.abs(Math.cos(phi)) * spd * 0.82 + 2.4,
          Math.sin(phi) * Math.sin(theta) * spd
        );
        const scale0 = (0.75 + Math.random() * 0.85) * size;
        this.tmpDir.copy(vel).normalize();
        m.quaternion.setFromUnitVectors(UP_AXIS, this.tmpDir);
        m.scale.set(scale0, scale0 * (1.2 + spd * 0.14), scale0);
        this.scene.add(m);
        this.particles.push({
          kind: 'spark',
          mesh: m,
          vel,
          life: pLife,
          maxLife: pLife,
          gravity: gravity * 1.15,
          scale0,
        });
      } else {
        const mat = new THREE.SpriteMaterial({
          map: this.glowTex,
          color: emberCol,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const sp = new THREE.Sprite(mat);
        sp.position.copy(pos);
        const spd = speed * (0.3 + Math.random() * 0.55);
        const vel = new THREE.Vector3(
          Math.sin(phi) * Math.cos(theta) * spd,
          Math.abs(Math.cos(phi)) * spd * 0.72 + 1.8,
          Math.sin(phi) * Math.sin(theta) * spd
        );
        const scale0 = (0.42 + Math.random() * 0.52) * size;
        sp.scale.setScalar(scale0);
        this.scene.add(sp);
        this.particles.push({
          kind: 'ember',
          sprite: sp,
          vel,
          life: pLife * 1.25,
          maxLife: pLife * 1.25,
          gravity: gravity * 0.34,
          scale0,
          phase: Math.random() * Math.PI * 2,
        });
      }
    }
  }

  /**
   * Layered shockwave: crisp expanding ground ring + trailing echo ripple + translucent vertical blast skirt dome.
   */
  public shockwave(pos: THREE.Vector3, color: number, maxRadius = 6, duration = 0.48): void {
    const baseCol = new THREE.Color(color);
    const hotCol = baseCol.clone().lerp(WHITE, 0.52);

    const group = new THREE.Group();
    group.position.set(pos.x, Math.max(0.08, pos.y), pos.z);
    group.scale.setScalar(0.32);

    const outerMat = new THREE.MeshBasicMaterial({
      color: hotCol,
      vertexColors: true,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const outerRing = new THREE.Mesh(this.ringOuterGeo, outerMat);

    const innerMat = new THREE.MeshBasicMaterial({
      color: baseCol,
      vertexColors: true,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const innerRing = new THREE.Mesh(this.ringInnerGeo, innerMat);
    innerRing.position.y = 0.025;

    const skirtMat = new THREE.MeshBasicMaterial({
      color: baseCol,
      vertexColors: true,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const skirt = new THREE.Mesh(this.domeSkirtGeo, skirtMat);

    group.add(outerRing, innerRing, skirt);
    this.scene.add(group);
    this.rings.push({
      group,
      outerRing,
      innerRing,
      skirt,
      outerMat,
      innerMat,
      skirtMat,
      life: duration,
      maxLife: duration,
      maxScale: maxRadius,
    });
  }

  /**
   * Tapered crescent blade ribbon built with custom BufferGeometry:
   * wide glowing hot edge tapering to sharp razor points + dual-layer white-hot inner core & colored outer aura.
   */
  public slashArc(
    pos: THREE.Vector3,
    yaw: number,
    color: number,
    radius = 3.2,
    tiltX = 0,
    duration = 0.28,
    fullCircle = false
  ): void {
    const arc = fullCircle ? Math.PI * 2 : Math.PI * 1.18;
    const segs = fullCircle ? 48 : 28;
    const baseCol = new THREE.Color(color);
    const coreCol = baseCol.clone().lerp(WHITE, 0.78);
    const auraCol = baseCol.clone();

    // Outer wide colored energy aura ribbon
    const auraGeo = buildCrescentRibbonGeometry(radius, arc, 0.56, 1.07, segs, fullCircle, 0.14);
    const auraMat = new THREE.MeshBasicMaterial({
      color: auraCol,
      vertexColors: true,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const auraMesh = new THREE.Mesh(auraGeo, auraMat);

    // Inner razor-sharp white-hot cutting core ribbon
    const coreGeo = buildCrescentRibbonGeometry(radius, arc, 0.84, 1.04, segs, fullCircle, 0.14);
    const coreMat = new THREE.MeshBasicMaterial({
      color: coreCol,
      vertexColors: true,
      transparent: true,
      opacity: 1.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    coreMesh.position.y = 0.025;

    // Slight angled shimmer fin so the slash reads sharply from both low action & isometric angles
    const finGeo = buildCrescentRibbonGeometry(radius, arc, 0.76, 1.02, segs, fullCircle, 0.22);
    const finMat = new THREE.MeshBasicMaterial({
      color: auraCol,
      vertexColors: true,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const finMesh = new THREE.Mesh(finGeo, finMat);
    finMesh.rotation.x = 0.24;

    const group = new THREE.Group();
    group.position.set(pos.x, pos.y + 1.25, pos.z);
    group.rotation.order = 'YXZ';
    // Orient blade belly directly along hero forward (+Z after yaw rotation)
    group.rotation.set(tiltX, yaw, (Math.random() - 0.5) * 0.18);
    group.add(auraMesh, coreMesh, finMesh);
    this.scene.add(group);

    this.slashes.push({
      group,
      auraMesh,
      coreMesh,
      finMesh,
      auraMat,
      coreMat,
      finMat,
      life: duration,
      maxLife: duration,
      spin: fullCircle ? 11.5 : 3.4,
      baseScale: 0.94,
    });
  }

  /**
   * Dual-layer energy beam: thin white-hot inner filament + glowing colored outer sheath.
   */
  public beam(from: THREE.Vector3, to: THREE.Vector3, color: number, radius = 0.12, duration = 0.22): void {
    const dist = from.distanceTo(to);
    if (dist < 0.05) return;

    const baseCol = new THREE.Color(color);
    const coreCol = baseCol.clone().lerp(WHITE, 0.78);

    const group = new THREE.Group();
    this.tmpMid.addVectors(from, to).multiplyScalar(0.5);
    group.position.copy(this.tmpMid);
    this.tmpDir.subVectors(to, from).normalize();
    group.quaternion.setFromUnitVectors(UP_AXIS, this.tmpDir);

    const outerMat = new THREE.MeshBasicMaterial({
      color: baseCol,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const outerMesh = new THREE.Mesh(this.beamUnitGeo, outerMat);
    outerMesh.scale.set(radius * 1.35, dist, radius * 1.35);

    const coreMat = new THREE.MeshBasicMaterial({
      color: coreCol,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const coreMesh = new THREE.Mesh(this.beamUnitGeo, coreMat);
    coreMesh.scale.set(radius * 0.48, dist, radius * 0.48);

    group.add(outerMesh, coreMesh);
    this.scene.add(group);
    this.bolts.push({
      object: group,
      materials: [outerMat, coreMat],
      baseOpacities: [0.62, 0.98],
      ownsGeometries: [],
      life: duration,
      maxLife: duration,
    });
  }

  /**
   * Multi-layered forked lightning: bright white-cyan inner filament, glowing violet/blue/element outer corona,
   * and 2-3 jagged branching mini-forks leaping off the main bolt.
   */
  public lightning(from: THREE.Vector3, to: THREE.Vector3, color = 0xa5b4fc, segments = 6): void {
    const segCount = Math.max(4, segments);
    const totalLen = from.distanceTo(to);
    const jitterScale = Math.min(1.65, Math.max(0.45, totalLen * 0.11));

    const baseCol = new THREE.Color(color);
    // Preserve warm/golden bolts when requested; default cool lightning gets crisp white-cyan core + violet-blue corona
    const isWarm = baseCol.r > baseCol.b + 0.18;
    const coreColor = isWarm
      ? baseCol.clone().lerp(WHITE, 0.85)
      : new THREE.Color(0xe6ffff);
    const coronaColor = isWarm
      ? baseCol
      : baseCol.clone().lerp(new THREE.Color(0x7c5cff), 0.32);

    const group = new THREE.Group();
    const materials: THREE.Material[] = [];
    const baseOpacities: number[] = [];

    const mainPoints: THREE.Vector3[] = [from.clone()];
    for (let i = 1; i < segCount; i++) {
      const t = i / segCount;
      const p = new THREE.Vector3().lerpVectors(from, to, t);
      const envelope = Math.sin(t * Math.PI);
      p.x += (Math.random() - 0.5) * 2.0 * jitterScale * envelope;
      p.y += (Math.random() - 0.5) * 0.9 * jitterScale * envelope;
      p.z += (Math.random() - 0.5) * 2.0 * jitterScale * envelope;
      mainPoints.push(p);
    }
    mainPoints.push(to.clone());

    const addSegment = (
      a: THREE.Vector3,
      b: THREE.Vector3,
      coreR: number,
      coronaR: number,
      coreMat: THREE.MeshBasicMaterial,
      coronaMat: THREE.MeshBasicMaterial
    ) => {
      const len = a.distanceTo(b);
      if (len < 0.04) return;
      this.tmpMid.addVectors(a, b).multiplyScalar(0.5);
      this.tmpDir.subVectors(b, a).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(UP_AXIS, this.tmpDir);

      const outer = new THREE.Mesh(this.beamUnitGeo, coronaMat);
      outer.position.copy(this.tmpMid);
      outer.quaternion.copy(q);
      outer.scale.set(coronaR, len, coronaR);

      const inner = new THREE.Mesh(this.beamUnitGeo, coreMat);
      inner.position.copy(this.tmpMid);
      inner.quaternion.copy(q);
      inner.scale.set(coreR, len, coreR);

      group.add(outer, inner);
    };

    const mainCoronaMat = new THREE.MeshBasicMaterial({
      color: coronaColor,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mainCoreMat = new THREE.MeshBasicMaterial({
      color: coreColor,
      transparent: true,
      opacity: 1.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    materials.push(mainCoronaMat, mainCoreMat);
    baseOpacities.push(0.72, 1.0);

    for (let i = 0; i < mainPoints.length - 1; i++) {
      addSegment(mainPoints[i], mainPoints[i + 1], 0.055, 0.21, mainCoreMat, mainCoronaMat);
    }

    // 2–3 branching jagged mini-forks leaping off interior spine vertices
    const forkCount = Math.min(3, Math.max(2, mainPoints.length - 2));
    const forkCoronaMat = new THREE.MeshBasicMaterial({
      color: coronaColor,
      transparent: true,
      opacity: 0.56,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const forkCoreMat = new THREE.MeshBasicMaterial({
      color: coreColor,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    materials.push(forkCoronaMat, forkCoreMat);
    baseOpacities.push(0.56, 0.9);

    const boltDir = new THREE.Vector3().subVectors(to, from).normalize();
    for (let f = 0; f < forkCount; f++) {
      const idx = 1 + Math.floor(((f + 0.5) / forkCount) * (mainPoints.length - 2));
      let cur = mainPoints[Math.min(mainPoints.length - 2, idx)].clone();
      const sideAngle = Math.random() * Math.PI * 2;
      const forkDir = new THREE.Vector3(
        Math.cos(sideAngle) * 0.72 + boltDir.x * 0.52,
        boltDir.y * 0.65 - 0.15 + (Math.random() - 0.5) * 0.45,
        Math.sin(sideAngle) * 0.72 + boltDir.z * 0.52
      ).normalize();
      const subSegs = 2 + Math.floor(Math.random() * 2);
      const stepLen = Math.max(0.75, Math.min(2.1, totalLen * 0.16));

      for (let s = 0; s < subSegs; s++) {
        const taper = 1 - s / (subSegs + 0.6);
        const nxt = cur.clone().addScaledVector(forkDir, stepLen * taper);
        nxt.x += (Math.random() - 0.5) * 0.75;
        nxt.y += (Math.random() - 0.5) * 0.55;
        nxt.z += (Math.random() - 0.5) * 0.75;
        addSegment(cur, nxt, 0.028 * taper, 0.095 * taper, forkCoreMat, forkCoronaMat);
        cur = nxt;
      }
    }

    // Subtle additive corona flash at the strike endpoint
    const endMat = new THREE.SpriteMaterial({
      map: this.glowTex,
      color: coreColor,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity: 0.9,
    });
    const endFlash = new THREE.Sprite(endMat);
    endFlash.position.copy(to);
    endFlash.scale.setScalar(2.6);
    group.add(endFlash);
    materials.push(endMat);
    baseOpacities.push(0.9);

    this.scene.add(group);
    this.bolts.push({
      object: group,
      materials,
      baseOpacities,
      ownsGeometries: [],
      life: 0.3,
      maxLife: 0.3,
      flicker: true,
    });
  }

  public muzzleFlash(pos: THREE.Vector3, color = 0x5eead4): void {
    const mat = new THREE.SpriteMaterial({
      map: this.glowTex,
      color,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity: 1.0,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.copy(pos);
    sprite.scale.setScalar(1.6);
    this.scene.add(sprite);
    this.bolts.push({
      object: sprite,
      materials: [mat],
      baseOpacities: [1.0],
      ownsGeometries: [],
      life: 0.12,
      maxLife: 0.12,
      popScale: 2.8,
    });
  }

  /**
   * Stylized vertical tapered energy streak afterimage silhouette trailing behind dashing/sprinting hero.
   * Kept subtle so combat readability stays crisp.
   */
  public motionGhost(pos: THREE.Vector3, yaw: number, color = 0x7dd3fc, duration = 0.28): void {
    const baseCol = new THREE.Color(color);
    const coreCol = baseCol.clone().lerp(WHITE, 0.55);

    const group = new THREE.Group();
    group.position.set(pos.x, pos.y + 0.08, pos.z);
    group.rotation.y = yaw;

    const outerMat = new THREE.MeshBasicMaterial({
      color: baseCol,
      vertexColors: true,
      transparent: true,
      opacity: 0.26,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const outerMesh = new THREE.Mesh(this.ghostOuterGeo, outerMat);

    const coreMat = new THREE.MeshBasicMaterial({
      color: coreCol,
      vertexColors: true,
      transparent: true,
      opacity: 0.2,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const coreMesh = new THREE.Mesh(this.ghostCoreGeo, coreMat);

    group.add(outerMesh, coreMesh);
    this.scene.add(group);
    this.ghosts.push({ group, outerMat, coreMat, life: duration, maxLife: duration });
  }

  /**
   * Soft multi-tone billowing smoke plume with smooth fade-in, gentle drift, and slow fade-out.
   */
  public smokeBurst(pos: THREE.Vector3, color = 0x5a5050, count = 6, scale = 2.2): void {
    const baseCol = new THREE.Color(color);
    const highlightCol = baseCol.clone().lerp(new THREE.Color(0xc8bfb5), 0.32);
    const shadowCol = baseCol.clone().multiplyScalar(0.68);

    for (let i = 0; i < count; i++) {
      const tone = i % 3 === 0 ? highlightCol : i % 3 === 1 ? baseCol : shadowCol;
      const mat = new THREE.SpriteMaterial({
        map: this.smokeTex,
        color: tone,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
        rotation: Math.random() * Math.PI * 2,
      });
      const sp = new THREE.Sprite(mat);
      sp.position.copy(pos).add(
        new THREE.Vector3(
          (Math.random() - 0.5) * 1.15,
          0.18 + Math.random() * 0.55,
          (Math.random() - 0.5) * 1.15
        )
      );
      const s0 = scale * (0.68 + Math.random() * 0.65);
      sp.scale.setScalar(s0 * 0.72);
      const pLife = 0.95 + Math.random() * 0.65;
      this.scene.add(sp);
      this.smokes.push({
        sprite: sp,
        mat,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 3.1,
          1.9 + Math.random() * 2.4,
          (Math.random() - 0.5) * 3.1
        ),
        life: pLife,
        maxLife: pLife,
        scale0: s0,
        rotSpeed: (Math.random() - 0.5) * 0.85,
        peakOpacity: i % 3 === 2 ? 0.36 : 0.42,
      });
    }
  }

  /**
   * Sacred vertical rune pillar: translucent additive tapered open cylinder column +
   * 2 rising spinning thin torus sigil rings + soft ground flare. Reuses shared unit geometries.
   */
  public runePillar(
    pos: THREE.Vector3,
    color: number,
    height = 7.5,
    radius = 1.85,
    duration = 0.72
  ): void {
    // Enforce active cap by evicting the oldest pillar cleanly
    while (this.pillars.length >= VFXSystem.MAX_PILLARS) {
      const oldest = this.pillars.shift();
      if (!oldest) break;
      this.scene.remove(oldest.group);
      oldest.colMat.dispose();
      oldest.ring1Mat.dispose();
      oldest.ring2Mat.dispose();
      oldest.flareMat.dispose();
    }

    const baseCol = new THREE.Color(color);
    const hotCol = baseCol.clone().lerp(WHITE, 0.55);

    const group = new THREE.Group();
    group.position.set(pos.x, Math.max(0.05, pos.y), pos.z);

    const colMat = new THREE.MeshBasicMaterial({
      color: baseCol,
      vertexColors: true,
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const column = new THREE.Mesh(this.pillarColGeo, colMat);
    const initH = height * 0.35;
    column.position.y = initH * 0.5;
    column.scale.set(radius * 0.92, initH, radius * 0.92);

    const ring1Mat = new THREE.MeshBasicMaterial({
      color: hotCol,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ring1 = new THREE.Mesh(this.pillarRingGeo, ring1Mat);
    ring1.rotation.order = 'YXZ';
    ring1.rotation.set(Math.PI * 0.5 + 0.14, Math.random() * Math.PI * 2, 0);
    ring1.position.y = height * 0.08;
    ring1.scale.setScalar(radius * 0.88);

    const ring2Mat = new THREE.MeshBasicMaterial({
      color: baseCol,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ring2 = new THREE.Mesh(this.pillarRingGeo, ring2Mat);
    ring2.rotation.order = 'YXZ';
    ring2.rotation.set(Math.PI * 0.5 - 0.16, Math.random() * Math.PI * 2, 0);
    ring2.position.y = height * 0.02;
    ring2.scale.setScalar(radius * 1.06);

    const flareMat = new THREE.SpriteMaterial({
      map: this.glowTex,
      color: hotCol,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const flare = new THREE.Sprite(flareMat);
    flare.position.y = 0.32;
    flare.scale.setScalar(radius * 2.1);

    group.add(column, ring1, ring2, flare);
    this.scene.add(group);

    this.pillars.push({
      group,
      column,
      ring1,
      ring2,
      flare,
      colMat,
      ring1Mat,
      ring2Mat,
      flareMat,
      life: duration,
      maxLife: duration,
      height,
      radius,
    });
  }

  private acquireTrailSlot(): TrailParticle {
    if (this.trailPool.length < VFXSystem.MAX_TRAIL_PARTICLES) {
      const mat = new THREE.SpriteMaterial({
        map: this.glowTex,
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.scene.add(sprite);
      const slot: TrailParticle = {
        sprite,
        mat,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        scale0: 0.4,
        scaleEnd: 0.1,
        peakOpacity: 0.7,
        active: false,
      };
      this.trailPool.push(slot);
      return slot;
    }

    const slot = this.trailPool[this.trailCursor];
    this.trailCursor = (this.trailCursor + 1) % VFXSystem.MAX_TRAIL_PARTICLES;
    return slot;
  }

  /**
   * Pooled, hard-capped lightweight projectile trail embers/glints tuned per element.
   */
  public projectileTrail(
    pos: THREE.Vector3,
    color: number,
    element: 'fire' | 'ice' | 'lightning' | 'arcane' | 'silver' | 'physical' = 'arcane'
  ): void {
    const baseCol = new THREE.Color(color);
    const emitCount = element === 'fire' || element === 'lightning' ? 2 : 1;

    for (let i = 0; i < emitCount; i++) {
      const slot = this.acquireTrailSlot();
      const jitter = element === 'silver' ? 0.06 : 0.22;
      slot.sprite.position.set(
        pos.x + (Math.random() - 0.5) * jitter,
        pos.y + (Math.random() - 0.5) * jitter,
        pos.z + (Math.random() - 0.5) * jitter
      );

      if (element === 'fire') {
        const col = i === 0
          ? baseCol.clone().lerp(new THREE.Color(0xffb347), 0.45)
          : new THREE.Color(0xff6b2b);
        slot.mat.color.copy(col);
        slot.vel.set(
          (Math.random() - 0.5) * 1.4,
          1.6 + Math.random() * 1.5,
          (Math.random() - 0.5) * 1.4
        );
        slot.scale0 = i === 0 ? 0.56 + Math.random() * 0.22 : 0.72 + Math.random() * 0.28;
        slot.scaleEnd = 0.12;
        slot.maxLife = 0.26 + Math.random() * 0.14;
        slot.peakOpacity = i === 0 ? 0.85 : 0.55;
      } else if (element === 'ice') {
        slot.mat.color.copy(baseCol).lerp(new THREE.Color(0xe0f8ff), 0.5);
        slot.vel.set(
          (Math.random() - 0.5) * 1.2,
          -0.35 + (Math.random() - 0.5) * 0.8,
          (Math.random() - 0.5) * 1.2
        );
        slot.scale0 = 0.36 + Math.random() * 0.16;
        slot.scaleEnd = 0.08;
        slot.maxLife = 0.30 + Math.random() * 0.14;
        slot.peakOpacity = 0.82;
      } else if (element === 'lightning') {
        const col = i === 0 ? new THREE.Color(0xa5f3fc) : baseCol.clone().lerp(new THREE.Color(0xc084fc), 0.45);
        slot.mat.color.copy(col);
        slot.vel.set(
          (Math.random() - 0.5) * 2.8,
          (Math.random() - 0.5) * 2.8,
          (Math.random() - 0.5) * 2.8
        );
        slot.scale0 = 0.34 + Math.random() * 0.18;
        slot.scaleEnd = 0.06;
        slot.maxLife = 0.15 + Math.random() * 0.09;
        slot.peakOpacity = 0.9;
      } else if (element === 'silver') {
        slot.mat.color.copy(baseCol).lerp(WHITE, 0.72);
        slot.vel.set(
          (Math.random() - 0.5) * 0.5,
          (Math.random() - 0.5) * 0.5,
          (Math.random() - 0.5) * 0.5
        );
        slot.scale0 = 0.24 + Math.random() * 0.1;
        slot.scaleEnd = 0.05;
        slot.maxLife = 0.14 + Math.random() * 0.08;
        slot.peakOpacity = 0.92;
      } else if (element === 'physical') {
        slot.mat.color.copy(baseCol).lerp(WHITE, 0.25);
        slot.vel.set(
          (Math.random() - 0.5) * 1.1,
          0.35 + Math.random() * 0.7,
          (Math.random() - 0.5) * 1.1
        );
        slot.scale0 = 0.28 + Math.random() * 0.12;
        slot.scaleEnd = 0.08;
        slot.maxLife = 0.18 + Math.random() * 0.08;
        slot.peakOpacity = 0.55;
      } else {
        // arcane wisp
        slot.mat.color.copy(baseCol).lerp(new THREE.Color(0xc4b5fd), 0.32);
        slot.vel.set(
          (Math.random() - 0.5) * 1.35,
          0.5 + Math.random() * 1.0,
          (Math.random() - 0.5) * 1.35
        );
        slot.scale0 = 0.44 + Math.random() * 0.22;
        slot.scaleEnd = 0.1;
        slot.maxLife = 0.24 + Math.random() * 0.12;
        slot.peakOpacity = 0.78;
      }

      slot.life = slot.maxLife;
      slot.sprite.scale.setScalar(slot.scale0);
      slot.mat.opacity = slot.peakOpacity;
      slot.sprite.visible = true;
      slot.active = true;
    }
  }

  public update(dt: number): void {
    // 1. Velocity-stretched spark shards + warm drifting embers
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        if (p.kind === 'spark') {
          this.scene.remove(p.mesh);
          (p.mesh.material as THREE.Material).dispose();
        } else {
          this.scene.remove(p.sprite);
          (p.sprite.material as THREE.Material).dispose();
        }
        this.particles.splice(i, 1);
        continue;
      }

      const ratio = Math.max(0, p.life / p.maxLife);
      p.vel.y -= p.gravity * dt;

      if (p.kind === 'spark') {
        // Gentle air drag keeps initial sparks explosive without flying off-arena
        p.vel.multiplyScalar(Math.max(0, 1 - dt * 1.9));
        p.mesh.position.addScaledVector(p.vel, dt);
        const spd = p.vel.length();
        if (spd > 0.08) {
          this.tmpDir.copy(p.vel).divideScalar(spd);
          p.mesh.quaternion.setFromUnitVectors(UP_AXIS, this.tmpDir);
        }
        const width = p.scale0 * (0.28 + ratio * 0.72);
        const streakLen = p.scale0 * (0.65 + spd * 0.16) * (0.35 + ratio * 0.65);
        p.mesh.scale.set(width, streakLen, width);
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = Math.min(1, ratio * 1.35);
      } else {
        // Warm glow embers float, flutter horizontally, and fade smoothly
        const elapsed = p.maxLife - p.life;
        p.vel.x += Math.sin(elapsed * 9 + p.phase) * dt * 2.4;
        p.vel.z += Math.cos(elapsed * 7 + p.phase) * dt * 2.4;
        p.vel.multiplyScalar(Math.max(0, 1 - dt * 2.6));
        p.sprite.position.addScaledVector(p.vel, dt);
        const pulse = 0.8 + 0.2 * Math.sin(elapsed * 18 + p.phase);
        p.sprite.scale.setScalar(p.scale0 * (0.35 + ratio * 0.65) * pulse);
        (p.sprite.material as THREE.SpriteMaterial).opacity = Math.pow(ratio, 1.2) * 0.88;
      }
    }

    // 2. Layered expanding shockwaves + vertical blast skirt domes
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.scene.remove(r.group);
        r.outerMat.dispose();
        r.innerMat.dispose();
        r.skirtMat.dispose();
        this.rings.splice(i, 1);
        continue;
      }
      const p = 1 - r.life / r.maxLife;
      const easeOut = 1 - Math.pow(1 - p, 3);
      const outerS = 0.32 + easeOut * r.maxScale;
      r.group.scale.set(outerS, 1 + easeOut * 1.55, outerS);
      r.innerRing.scale.setScalar(0.8 + easeOut * 0.16);
      r.outerMat.opacity = Math.pow(1 - p, 1.4) * 0.94;
      r.innerMat.opacity = Math.pow(1 - p, 1.75) * 0.56;
      r.skirtMat.opacity = Math.pow(1 - p, 1.9) * 0.46;
    }

    // 3. Tapered crescent blade ribbons
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const s = this.slashes[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.scene.remove(s.group);
        s.auraMesh.geometry.dispose();
        s.coreMesh.geometry.dispose();
        s.finMesh.geometry.dispose();
        s.auraMat.dispose();
        s.coreMat.dispose();
        s.finMat.dispose();
        this.slashes.splice(i, 1);
        continue;
      }
      const ratio = s.life / s.maxLife;
      const p = 1 - ratio;
      const easeOut = 1 - Math.pow(1 - p, 2.6);
      // Fast snap follow-through spin slowing cleanly at end of arc
      s.group.rotation.y += dt * s.spin * (0.35 + ratio * 0.85);
      const sc = s.baseScale + easeOut * 0.32;
      s.group.scale.set(sc, 1 + easeOut * 0.12, sc);
      // Core flashes razor white-hot first then recedes faster than colored energy aura
      s.coreMat.opacity = Math.pow(ratio, 1.75);
      s.auraMat.opacity = Math.pow(ratio, 1.15) * 0.82;
      s.finMat.opacity = Math.pow(ratio, 1.45) * 0.42;
    }

    // 4. Beams, forked lightning, muzzle flashes
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.scene.remove(b.object);
        for (const g of b.ownsGeometries) g.dispose();
        for (const m of b.materials) m.dispose();
        this.bolts.splice(i, 1);
        continue;
      }
      const ratio = b.life / b.maxLife;
      const flickerMult = b.flicker
        ? 0.62 + 0.38 * Math.abs(Math.sin(b.life * 92 + i * 1.7))
        : 1.0;
      const fade = Math.pow(ratio, b.flicker ? 0.95 : 1.25) * flickerMult;
      for (let k = 0; k < b.materials.length; k++) {
        (b.materials[k] as THREE.MeshBasicMaterial | THREE.SpriteMaterial).opacity =
          b.baseOpacities[k] * fade;
      }
      if (b.popScale !== undefined) {
        const p = 1 - ratio;
        b.object.scale.setScalar(1.4 + Math.sin(Math.min(1, p * 1.6) * Math.PI * 0.5) * b.popScale);
      }
    }

    // 5. Stylized tapered motion ghosts
    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      const g = this.ghosts[i];
      g.life -= dt;
      if (g.life <= 0) {
        this.scene.remove(g.group);
        g.outerMat.dispose();
        g.coreMat.dispose();
        this.ghosts.splice(i, 1);
        continue;
      }
      const r = g.life / g.maxLife;
      const p = 1 - r;
      g.outerMat.opacity = Math.pow(r, 1.35) * 0.26;
      g.coreMat.opacity = Math.pow(r, 1.65) * 0.2;
      g.group.scale.set(1 - p * 0.22, 1 + p * 0.14, 1 - p * 0.22);
    }

    // 6. Multi-tone billowing smoke puffs
    for (let i = this.smokes.length - 1; i >= 0; i--) {
      const s = this.smokes[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.scene.remove(s.sprite);
        s.mat.dispose();
        this.smokes.splice(i, 1);
        continue;
      }
      const r = s.life / s.maxLife;
      const p = 1 - r;
      const easeOut = 1 - Math.pow(1 - p, 2.4);
      s.vel.multiplyScalar(Math.max(0, 1 - dt * 1.65));
      s.sprite.position.addScaledVector(s.vel, dt);
      s.mat.rotation += s.rotSpeed * dt;
      s.sprite.scale.setScalar(s.scale0 * (0.72 + easeOut * 1.48));
      // Gentle fade-in over first 18% of lifetime, then long silky fade-out
      const fadeIn = Math.min(1, p / 0.18);
      s.mat.opacity = fadeIn * Math.pow(r, 1.35) * s.peakOpacity;
    }

    // 7. Rising sacred rune pillars
    for (let i = this.pillars.length - 1; i >= 0; i--) {
      const rp = this.pillars[i];
      rp.life -= dt;
      if (rp.life <= 0) {
        this.scene.remove(rp.group);
        rp.colMat.dispose();
        rp.ring1Mat.dispose();
        rp.ring2Mat.dispose();
        rp.flareMat.dispose();
        this.pillars.splice(i, 1);
        continue;
      }
      const r = rp.life / rp.maxLife;
      const t = 1 - r;
      const easeOut = 1 - Math.pow(1 - t, 3);
      const fadeIn = Math.min(1, t / 0.1);
      const fade = fadeIn * Math.pow(r, 1.35);

      const colH = rp.height * (0.35 + Math.min(1, t / 0.18) * 0.65 + easeOut * 0.12);
      const colR = rp.radius * (0.92 + easeOut * 0.24);
      rp.column.position.y = colH * 0.5;
      rp.column.scale.set(colR, colH, colR);
      rp.colMat.opacity = fade * 0.58;

      rp.ring1.position.y = rp.height * (0.08 + easeOut * 0.84);
      rp.ring1.rotation.y += dt * 5.2;
      rp.ring1.scale.setScalar(rp.radius * (0.88 + easeOut * 0.3));
      rp.ring1Mat.opacity = fade * 0.92;

      rp.ring2.position.y = rp.height * (0.02 + easeOut * 0.74);
      rp.ring2.rotation.y -= dt * 6.4;
      rp.ring2.scale.setScalar(rp.radius * (1.08 - easeOut * 0.16 + Math.sin(t * Math.PI) * 0.12));
      rp.ring2Mat.opacity = fade * 0.78;

      rp.flare.scale.setScalar(rp.radius * (2.1 + easeOut * 1.1));
      rp.flareMat.opacity = fade * 0.75;
    }

    // 8. Pooled projectile trail embers/glints
    const drag = Math.max(0, 1 - dt * 2.2);
    for (let i = 0; i < this.trailPool.length; i++) {
      const tr = this.trailPool[i];
      if (!tr.active) continue;
      tr.life -= dt;
      if (tr.life <= 0) {
        tr.active = false;
        tr.sprite.visible = false;
        continue;
      }
      const r = tr.life / tr.maxLife;
      const t = 1 - r;
      tr.vel.multiplyScalar(drag);
      tr.sprite.position.addScaledVector(tr.vel, dt);
      tr.sprite.scale.setScalar(tr.scale0 + (tr.scaleEnd - tr.scale0) * t);
      tr.mat.opacity = Math.pow(r, 1.3) * tr.peakOpacity;
    }
  }

  public dispose(): void {
    for (const p of this.particles) {
      if (p.kind === 'spark') {
        this.scene.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
      } else {
        this.scene.remove(p.sprite);
        (p.sprite.material as THREE.Material).dispose();
      }
    }
    for (const r of this.rings) {
      this.scene.remove(r.group);
      r.outerMat.dispose();
      r.innerMat.dispose();
      r.skirtMat.dispose();
    }
    for (const s of this.slashes) {
      this.scene.remove(s.group);
      s.auraMesh.geometry.dispose();
      s.coreMesh.geometry.dispose();
      s.finMesh.geometry.dispose();
      s.auraMat.dispose();
      s.coreMat.dispose();
      s.finMat.dispose();
    }
    for (const b of this.bolts) {
      this.scene.remove(b.object);
      for (const g of b.ownsGeometries) g.dispose();
      for (const m of b.materials) m.dispose();
    }
    for (const g of this.ghosts) {
      this.scene.remove(g.group);
      g.outerMat.dispose();
      g.coreMat.dispose();
    }
    for (const s of this.smokes) {
      this.scene.remove(s.sprite);
      s.mat.dispose();
    }
    for (const rp of this.pillars) {
      this.scene.remove(rp.group);
      rp.colMat.dispose();
      rp.ring1Mat.dispose();
      rp.ring2Mat.dispose();
      rp.flareMat.dispose();
    }
    for (const tr of this.trailPool) {
      this.scene.remove(tr.sprite);
      tr.mat.dispose();
    }
    this.particles = [];
    this.rings = [];
    this.slashes = [];
    this.bolts = [];
    this.ghosts = [];
    this.smokes = [];
    this.pillars = [];
    this.trailPool = [];
    this.trailCursor = 0;

    this.sparkGeo.dispose();
    this.ringOuterGeo.dispose();
    this.ringInnerGeo.dispose();
    this.domeSkirtGeo.dispose();
    this.beamUnitGeo.dispose();
    this.pillarColGeo.dispose();
    this.pillarRingGeo.dispose();
    this.ghostOuterGeo.dispose();
    this.ghostCoreGeo.dispose();
    this.glowTex.dispose();
    this.smokeTex.dispose();
  }
}
