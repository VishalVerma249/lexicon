import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';

export interface PhysicsProp {
  id: number;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  mesh: THREE.Object3D;
  kind: 'crate' | 'barrel' | 'debris' | 'icewall';
  hp: number;
  maxHp: number;
  ttl?: number;
  radius: number;
}

export interface StaticCircleObstacle {
  x: number;
  z: number;
  radius: number;
}

export interface StaticBoxObstacle {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  rotY: number;
}

let rapierInitialized = false;

export class PhysicsWorld {
  public world!: RAPIER.World;
  public heroBody!: RAPIER.RigidBody;
  public heroCollider!: RAPIER.Collider;
  private staticColliders: RAPIER.Collider[] = [];
  private staticBodies: RAPIER.RigidBody[] = [];
  private staticCircles: StaticCircleObstacle[] = [];
  private staticBoxes: StaticBoxObstacle[] = [];
  public props: PhysicsProp[] = [];
  private nextPropId = 1;
  private arenaRadius = 26;

  public async init(arenaRadius = 26): Promise<void> {
    this.arenaRadius = arenaRadius;
    if (!rapierInitialized) {
      await RAPIER.init();
      rapierInitialized = true;
    }
    this.resetOpenWorld();
  }

  public reset(arenaRadius = 26): void {
    this.arenaRadius = arenaRadius;
    this.resetOpenWorld();
  }

  /**
   * Open-world compound physics layout (~294m playable span from z=+112 to z=-182):
   * - Oakhaven Village: (0, +82) r=24.4 (open north)
   * - Lantern King's Road (road1): z=+58 to +22, width 10.4
   * - Valdoria Courtyard: (0, 0) r=26.4 (open south & north)
   * - Bridge 1 (Mirror River): z=-21 to -57, width 10.4
   * - Whispering Grove: (0, -78) r=24.4 (open south & north)
   * - Bridge 2 (Ashen Causeway): z=-99 to -135, width 10.4
   * - Ashen Citadel: (0, -156) r=24.4 (open south)
   */
  public resetOpenWorld(): void {
    if (this.world) this.world.free();
    // Crisp, grounded action-RPG gravity for punchy jumps and weighty debris
    this.world = new RAPIER.World({ x: 0, y: -29, z: 0 });
    this.staticColliders = [];
    this.staticBodies = [];
    this.staticCircles = [];
    this.staticBoxes = [];
    this.props = [];

    const addFixed = (bodyDesc: RAPIER.RigidBodyDesc, colDesc: RAPIER.ColliderDesc) => {
      const b = this.world.createRigidBody(bodyDesc);
      const c = this.world.createCollider(colDesc, b);
      this.staticBodies.push(b);
      this.staticColliders.push(c);
    };

    // Unified seamless ground slab covering z=+117 all the way to z=-187 cleanly
    addFixed(
      RAPIER.RigidBodyDesc.fixed(),
      RAPIER.ColliderDesc.cuboid(36, 0.5, 152)
        .setTranslation(0, -0.5, -35)
        .setFriction(0.88)
        .setRestitution(0.02)
    );

    // Arena boundary arcs (leaving clean open bridge/road gates!)
    const addArenaWalls = (centerZ: number, r: number, openSouth: boolean, openNorth: boolean) => {
      const segs = 18;
      const segLen = (2 * Math.PI * r) / segs;
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const wx = Math.cos(a) * r;
        const wz = centerZ + Math.sin(a) * r;
        if (openNorth && Math.abs(wx) < 5.6 && wz < centerZ - r * 0.5) continue;
        if (openSouth && Math.abs(wx) < 5.6 && wz > centerZ + r * 0.5) continue;
        const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a);
        addFixed(
          RAPIER.RigidBodyDesc.fixed().setTranslation(wx, 4, wz).setRotation(q),
          RAPIER.ColliderDesc.cuboid(0.8, 5, segLen * 0.58)
            .setFriction(0.35)
            .setRestitution(0.12)
        );
      }
    };

    addArenaWalls(82, 24.4, false, true);
    addArenaWalls(0, 26.4, true, true);
    addArenaWalls(-78, 24.4, true, true);
    addArenaWalls(-156, 24.4, true, false);

    // Side parapet rails along road1 & both bridges, plus subtle corner wings sealing wall-to-rail seams
    const addBridgeRails = (startZ: number, endZ: number) => {
      const midZ = (startZ + endZ) * 0.5;
      const halfLen = Math.abs(endZ - startZ) * 0.5 + 0.6;
      for (const sx of [-5.2, 5.2]) {
        addFixed(
          RAPIER.RigidBodyDesc.fixed().setTranslation(sx, 2.5, midZ),
          RAPIER.ColliderDesc.cuboid(0.65, 3.5, halfLen)
            .setFriction(0.25)
            .setRestitution(0.08)
        );
        // Short corner wing blocks at both ends connecting x=+-5.2 out to x=+-8.8 arena walls
        for (const ez of [startZ, endZ]) {
          addFixed(
            RAPIER.RigidBodyDesc.fixed().setTranslation(sx + Math.sign(sx) * 1.9, 2.5, ez),
            RAPIER.ColliderDesc.cuboid(2.1, 3.5, 0.7)
              .setFriction(0.3)
              .setRestitution(0.1)
          );
        }
      }
    };
    addBridgeRails(58, 25);
    addBridgeRails(-25, -55);
    addBridgeRails(-101, -133);

    // Hero dynamic capsule body — grounded inside Oakhaven Village looking north toward Valdoria!
    const heroDesc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(0, 1.1, 88)
      .setLinearDamping(0.95)
      .lockRotations();
    this.heroBody = this.world.createRigidBody(heroDesc);
    this.heroCollider = this.world.createCollider(
      RAPIER.ColliderDesc.capsule(0.55, 0.45)
        .setFriction(0.16)
        .setRestitution(0.0)
        .setMass(72),
      this.heroBody
    );
  }

  public addStaticPillar(x: number, z: number, radius: number, height: number): void {
    const b = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(x, height * 0.5, z)
    );
    const c = this.world.createCollider(
      RAPIER.ColliderDesc.cylinder(height * 0.5, radius).setFriction(0.4).setRestitution(0.15),
      b
    );
    this.staticBodies.push(b);
    this.staticColliders.push(c);
    this.staticCircles.push({ x, z, radius });
  }

  public addStaticBox(
    x: number,
    z: number,
    halfW: number,
    halfD: number,
    height: number,
    rotY = 0
  ): void {
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
    const b = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed()
        .setTranslation(x, height * 0.5, z)
        .setRotation({ x: q.x, y: q.y, z: q.z, w: q.w })
    );
    const c = this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(halfW, height * 0.5, halfD).setFriction(0.4).setRestitution(0.1),
      b
    );
    this.staticBodies.push(b);
    this.staticColliders.push(c);
    this.staticBoxes.push({ x, z, halfW, halfD, rotY });
  }

  /**
   * Resolves horizontal overlap between a moving circle entity (enemy or teleported hero)
   * and all registered static pillars, NPCs, shrines, cottages, stalls, and props.
   */
  public resolveCircleObstacles(pos: THREE.Vector3, entityRadius: number): void {
    // 1. Cylindrical obstacles (pillars, NPCs, fountain, shrine)
    for (const c of this.staticCircles) {
      const dx = pos.x - c.x;
      const dz = pos.z - c.z;
      const minD = c.radius + entityRadius;
      const distSq = dx * dx + dz * dz;
      if (distSq < minD * minD) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.001) {
          const push = minD - dist;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
        } else {
          pos.z += minD;
        }
      }
    }

    // 2. Oriented rectangular obstacles (cottages, forge, cart, notice board, stalls)
    for (const b of this.staticBoxes) {
      const relX = pos.x - b.x;
      const relZ = pos.z - b.z;
      const cos = Math.cos(-b.rotY);
      const sin = Math.sin(-b.rotY);
      // Local coordinates relative to box center
      const lx = relX * cos + relZ * sin;
      const lz = -relX * sin + relZ * cos;

      const clampedX = Math.max(-b.halfW, Math.min(b.halfW, lx));
      const clampedZ = Math.max(-b.halfD, Math.min(b.halfD, lz));
      const diffX = lx - clampedX;
      const diffZ = lz - clampedZ;
      const distSq = diffX * diffX + diffZ * diffZ;

      if (distSq < entityRadius * entityRadius) {
        let nlx = lx;
        let nlz = lz;
        const dist = Math.sqrt(distSq);
        if (dist > 0.001) {
          const push = entityRadius - dist;
          nlx += (diffX / dist) * push;
          nlz += (diffZ / dist) * push;
        } else {
          // Inside box: push out along nearest face
          const penX = b.halfW - Math.abs(lx);
          const penZ = b.halfD - Math.abs(lz);
          if (penX < penZ) {
            nlx = (lx >= 0 ? 1 : -1) * (b.halfW + entityRadius);
          } else {
            nlz = (lz >= 0 ? 1 : -1) * (b.halfD + entityRadius);
          }
        }
        // Transform back to world space
        const wCos = Math.cos(b.rotY);
        const wSin = Math.sin(b.rotY);
        pos.x = b.x + nlx * wCos + nlz * wSin;
        pos.z = b.z - nlx * wSin + nlz * wCos;
      }
    }
  }

  /**
   * Clamps a world XZ coordinate strictly inside the 7-region playable open-world spine
   * (Oakhaven Village z=+102 all the way to Ashen Citadel z=-176).
   */
  public clampToPlayableBounds(pos: THREE.Vector3, margin = 1.0): void {
    pos.z = Math.max(-176 + margin, Math.min(102 - margin, pos.z));
    // Check circular arenas vs narrow road/bridge corridors
    if (pos.z > 58) {
      this.clampToCircle(pos, 0, 82, 22.8 - margin);
    } else if (pos.z > 24) {
      pos.x = Math.max(-(4.2 - margin * 0.5), Math.min(4.2 - margin * 0.5, pos.x));
    } else if (pos.z > -24) {
      this.clampToCircle(pos, 0, 0, 24.8 - margin);
    } else if (pos.z > -56) {
      pos.x = Math.max(-(4.2 - margin * 0.5), Math.min(4.2 - margin * 0.5, pos.x));
    } else if (pos.z > -100) {
      this.clampToCircle(pos, 0, -78, 22.8 - margin);
    } else if (pos.z > -134) {
      pos.x = Math.max(-(4.2 - margin * 0.5), Math.min(4.2 - margin * 0.5, pos.x));
    } else {
      this.clampToCircle(pos, 0, -156, 22.8 - margin);
    }
  }

  private clampToCircle(pos: THREE.Vector3, cx: number, cz: number, maxR: number): void {
    const dx = pos.x - cx;
    const dz = pos.z - cz;
    const d = Math.hypot(dx, dz);
    if (d > maxR && d > 0.001) {
      pos.x = cx + (dx / d) * maxR;
      pos.z = cz + (dz / d) * maxR;
    }
  }

  public addDestructibleBox(
    mesh: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    halfSize: number,
    kind: 'crate' | 'barrel' = 'crate'
  ): PhysicsProp {
    const isCrate = kind === 'crate';
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(x, y, z)
        // Crates settle with weighty wooden thud; barrels carry a touch more roll momentum
        .setLinearDamping(isCrate ? 0.68 : 0.52)
        .setAngularDamping(isCrate ? 0.85 : 0.62)
    );
    const desc = isCrate
      ? RAPIER.ColliderDesc.cuboid(halfSize, halfSize, halfSize)
      : RAPIER.ColliderDesc.cylinder(halfSize * 1.15, halfSize * 0.85);
    const collider = this.world.createCollider(
      desc
        .setFriction(isCrate ? 0.78 : 0.68)
        .setRestitution(isCrate ? 0.14 : 0.22)
        .setMass(isCrate ? 18 : 14),
      body
    );
    const prop: PhysicsProp = {
      id: this.nextPropId++,
      body,
      collider,
      mesh,
      kind,
      hp: 35,
      maxHp: 35,
      radius: halfSize * 1.25,
    };
    this.props.push(prop);
    return prop;
  }

  public addDebris(
    mesh: THREE.Object3D,
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    halfSize: number,
    ttl = 2.8
  ): PhysicsProp {
    // Rich spin variety: lively base tumble + random dominant-axis kick for splinter drama
    const spinBoost = 1 + Math.random() * 0.9;
    const dominantAxis = Math.floor(Math.random() * 3);
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(pos.x, pos.y, pos.z)
        .setLinvel(vel.x, vel.y, vel.z)
        .setAngvel({
          x: (Math.random() - 0.5) * 18 * spinBoost + (dominantAxis === 0 ? (Math.random() > 0.5 ? 7 : -7) : 0),
          y: (Math.random() - 0.5) * 18 * spinBoost + (dominantAxis === 1 ? (Math.random() > 0.5 ? 7 : -7) : 0),
          z: (Math.random() - 0.5) * 18 * spinBoost + (dominantAxis === 2 ? (Math.random() > 0.5 ? 7 : -7) : 0),
        })
        .setLinearDamping(0.28)
        .setAngularDamping(0.34)
    );
    const collider = this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(halfSize, halfSize * 0.55, halfSize * 1.35)
        .setFriction(0.52)
        .setRestitution(0.46)
        .setMass(1.9),
      body
    );
    const prop: PhysicsProp = {
      id: this.nextPropId++,
      body,
      collider,
      mesh,
      kind: 'debris',
      hp: 999,
      maxHp: 999,
      ttl,
      radius: halfSize,
    };
    this.props.push(prop);
    return prop;
  }

  public addIceWall(
    mesh: THREE.Object3D,
    x: number,
    z: number,
    yaw: number,
    halfW: number,
    halfH: number,
    halfD: number,
    ttl = 10
  ): PhysicsProp {
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed()
        .setTranslation(x, halfH, z)
        .setRotation({ x: q.x, y: q.y, z: q.z, w: q.w })
    );
    const collider = this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(halfW, halfH, halfD).setFriction(0.22).setRestitution(0.25),
      body
    );
    const prop: PhysicsProp = {
      id: this.nextPropId++,
      body,
      collider,
      mesh,
      kind: 'icewall',
      hp: 150,
      maxHp: 150,
      ttl,
      radius: Math.max(halfW, halfD),
    };
    this.props.push(prop);
    return prop;
  }

  public removeProp(prop: PhysicsProp, scene: THREE.Scene): void {
    scene.remove(prop.mesh);
    try {
      this.world.removeRigidBody(prop.body);
    } catch {}
    const idx = this.props.indexOf(prop);
    if (idx !== -1) this.props.splice(idx, 1);
  }

  public step(dt: number, scene: THREE.Scene): void {
    if (!this.world) return;
    this.world.timestep = Math.min(0.05, Math.max(0.004, dt));
    this.world.step();

    for (let i = this.props.length - 1; i >= 0; i--) {
      const p = this.props[i];
      const t = p.body.translation();
      const r = p.body.rotation();
      p.mesh.position.set(t.x, t.y, t.z);
      p.mesh.quaternion.set(r.x, r.y, r.z, r.w);

      if (p.ttl !== undefined) {
        p.ttl -= dt;
        // Smoothstep shrink fade so flying debris holds crisp size while bouncing then dissolves smoothly
        if (p.kind === 'debris' && p.ttl < 0.85) {
          const k = Math.max(0.001, p.ttl / 0.85);
          const smooth = k * k * (3 - 2 * k);
          p.mesh.scale.setScalar(smooth);
        }
        if (p.kind === 'icewall' && p.ttl < 0.65) {
          const k = Math.max(0.001, p.ttl / 0.65);
          const smooth = k * k * (3 - 2 * k);
          p.mesh.scale.y = smooth;
        }
        if (p.ttl <= 0) {
          this.removeProp(p, scene);
        }
      }
    }
  }

  public getHeroPosition(out = new THREE.Vector3()): THREE.Vector3 {
    const t = this.heroBody.translation();
    return out.set(t.x, t.y, t.z);
  }

  public setHeroPosition(x: number, y: number, z: number): void {
    this.heroBody.setTranslation({ x, y, z }, true);
  }

  public getHeroVelocity(out = new THREE.Vector3()): THREE.Vector3 {
    const v = this.heroBody.linvel();
    return out.set(v.x, v.y, v.z);
  }

  public setHeroHorizontalVelocity(vx: number, vz: number): void {
    const v = this.heroBody.linvel();
    this.heroBody.setLinvel({ x: vx, y: v.y, z: vz }, true);
  }

  public setHeroVelocity(vx: number, vy: number, vz: number): void {
    this.heroBody.setLinvel({ x: vx, y: vy, z: vz }, true);
  }

  public isHeroGrounded(): boolean {
    const t = this.heroBody.translation();
    const v = this.heroBody.linvel();
    return t.y <= 1.24 && Math.abs(v.y) < 3.2;
  }

  public getArenaRadius(): number {
    return this.arenaRadius;
  }

  public applyRadialImpulse(center: THREE.Vector3, radius: number, strength: number): void {
    if (radius <= 0 || strength === 0) return;
    for (const p of this.props) {
      if (p.kind === 'icewall') continue;
      const t = p.body.translation();
      const dx = t.x - center.x;
      const dy = t.y - center.y;
      const dz = t.z - center.z;
      const dist = Math.hypot(dx, dz);
      if (dist >= radius) continue;

      let nx: number;
      let nz: number;
      if (dist > 0.01) {
        nx = dx / dist;
        nz = dz / dist;
      } else {
        const angle = Math.random() * Math.PI * 2;
        nx = Math.cos(angle);
        nz = Math.sin(angle);
      }

      // Punchy falloff curve keeps mid-ring blasts kinetic and responsive
      const falloff = Math.pow(Math.max(0, 1 - dist / radius), 0.75);
      const mag = strength * falloff;
      const liftBias = 0.42 + falloff * 0.28 + Math.min(0.25, Math.abs(dy) * 0.08);
      p.body.applyImpulse(
        {
          x: nx * mag,
          y: liftBias * Math.abs(mag),
          z: nz * mag,
        },
        true
      );
      // Add subtle tumble torque so blasted crates/barrels pitch & spin cinematically
      const torqueMag = mag * (p.kind === 'debris' ? 0.14 : 0.22);
      p.body.applyTorqueImpulse(
        {
          x: nz * torqueMag + (Math.random() - 0.5) * torqueMag * 0.4,
          y: (Math.random() - 0.5) * torqueMag * 0.8,
          z: -nx * torqueMag + (Math.random() - 0.5) * torqueMag * 0.4,
        },
        true
      );
    }
  }

  /**
   * Apply a vortex/swirl impulse around a center point (for whirlwinds, arcane vortices, spins).
   * - tangentialStrength: rotational push around Y (positive = CCW from above)
   * - pullStrength: inward pull toward center (positive pulls in, negative repels out)
   * - liftStrength: upward buoyant lift impulse
   */
  public applySwirlImpulse(
    center: THREE.Vector3,
    radius: number,
    tangentialStrength: number,
    pullStrength = 0,
    liftStrength = 0
  ): void {
    if (radius <= 0) return;
    for (const p of this.props) {
      if (p.kind === 'icewall') continue;
      const t = p.body.translation();
      const dx = t.x - center.x;
      const dz = t.z - center.z;
      const dist = Math.hypot(dx, dz);
      if (dist >= radius || dist < 0.05) continue;

      const nx = dx / dist;
      const nz = dz / dist;
      // Tangent vector perpendicular to radial vector in XZ plane
      const tx = -nz;
      const tz = nx;

      const falloff = Math.pow(Math.max(0, 1 - dist / radius), 0.72);
      const tMag = tangentialStrength * falloff;
      const pMag = pullStrength * falloff;
      const lMag = liftStrength * falloff;

      p.body.applyImpulse(
        {
          x: tx * tMag - nx * pMag,
          y: lMag,
          z: tz * tMag - nz * pMag,
        },
        true
      );
      const spin = tMag * (p.kind === 'debris' ? 0.16 : 0.24);
      p.body.applyTorqueImpulse(
        {
          x: (Math.random() - 0.5) * Math.abs(spin) * 0.5,
          y: spin * 0.9,
          z: (Math.random() - 0.5) * Math.abs(spin) * 0.5,
        },
        true
      );
    }
  }

  public dispose(): void {
    try {
      if (this.world) {
        this.world.free();
        (this as { world: RAPIER.World | undefined }).world = undefined;
      }
    } catch {
      // Ignore already-freed WASM world during teardown
    }
    this.staticColliders = [];
    this.staticBodies = [];
    this.staticCircles = [];
    this.staticBoxes = [];
    this.props = [];
  }
}
