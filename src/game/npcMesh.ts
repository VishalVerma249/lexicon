import * as THREE from 'three';
import anime from 'animejs';

export type NPCId = 'seris' | 'torin' | 'mira' | 'garret' | 'elowen' | 'vance';

export interface NPCVisual {
  id: NPCId;
  name: string;
  accentHex: number;
  group: THREE.Group;
  beaconGroup: THREE.Group;
  update: (time: number, dt: number) => void;
  setBeaconVisible: (visible: boolean) => void;
  faceToward: (worldX: number, worldZ: number, npcX: number, npcZ: number, dt?: number) => void;
  playTalkGesture: () => void;
  dispose: () => void;
}

// Soft radial canvas texture for contact shadows & ground glow rings
function createShadowDiscTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0, 'rgba(8, 10, 18, 0.56)');
  g.addColorStop(0.55, 'rgba(8, 10, 18, 0.24)');
  g.addColorStop(1, 'rgba(8, 10, 18, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createSkinMaterial(hex: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: hex,
    roughness: 0.68,
    metalness: 0.04,
  });
}

function createClothMaterial(hex: number, roughness = 0.84): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: hex,
    roughness,
    metalness: 0.06,
  });
}

function createMetalMaterial(hex: number, roughness = 0.28, metalness = 0.86): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: hex,
    roughness,
    metalness,
  });
}

function createGlowMaterial(hex: number, intensity = 1.0): THREE.MeshBasicMaterial {
  const c = new THREE.Color(hex).multiplyScalar(intensity);
  return new THREE.MeshBasicMaterial({ color: c });
}

export function createNPCVisual(id: NPCId, name: string, accentHex: number): NPCVisual {
  const group = new THREE.Group();
  group.name = `npc_${id}`;

  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Phase offset so neighboring NPCs don't breathe/bob in lockstep
  const phase =
    id === 'seris' ? 0.0 :
    id === 'torin' ? 1.1 :
    id === 'mira' ? 2.3 :
    id === 'garret' ? 3.5 :
    id === 'elowen' ? 4.7 :
    5.9;

  // Grounded contact shadow disc
  const shadowTex = track(createShadowDiscTexture());
  const shadowDisc = new THREE.Mesh(
    track(new THREE.PlaneGeometry(1.75, 1.75)),
    track(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
      })
    )
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.032;
  group.add(shadowDisc);

  // Subtle grounded aura ring signaling interactable NPC
  const ringMat = track(
    new THREE.MeshBasicMaterial({
      color: accentHex,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const footRing = new THREE.Mesh(track(new THREE.RingGeometry(0.76, 0.88, 28)), ringMat);
  footRing.rotation.x = -Math.PI / 2;
  footRing.position.y = 0.04;
  group.add(footRing);

  // Articulated rig root (rotates toward player, breathes gently)
  const rig = new THREE.Group();
  group.add(rig);

  const upperBody = new THREE.Group();
  upperBody.position.y = 0.92;
  rig.add(upperBody);

  const headPivot = new THREE.Group();
  headPivot.position.y = 0.72;
  upperBody.add(headPivot);

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.34, 0.44, 0);
  upperBody.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.34, 0.44, 0);
  upperBody.add(rightArmPivot);

  const animExtras: { obj: THREE.Object3D; kind: 'spin' | 'bob' | 'orbit' | 'sway'; speed: number; radius?: number; baseY?: number; angle?: number }[] = [];

  const leatherMat = track(createClothMaterial(0x4a2e1d, 0.78));
  const darkBootMat = track(createClothMaterial(0x281c16, 0.8));
  const goldMat = track(createMetalMaterial(0xd9a84e, 0.25, 0.88));
  const ironMat = track(createMetalMaterial(0x525866, 0.34, 0.85));
  const woodMat = track(createClothMaterial(0x6b4423, 0.88));

  // Common sculpted eyes helper
  const addEyes = (parent: THREE.Object3D, eyeHex: number, y = 0.04, z = 0.21) => {
    const eyeMat = track(createGlowMaterial(eyeHex));
    const eyeGeo = track(new THREE.SphereGeometry(0.032, 8, 8));
    for (const sx of [-0.085, 0.085]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(sx, y, z);
      eye.scale.set(1, 0.82, 0.65);
      parent.add(eye);
    }
  };

  // Common boots helper
  const addBoots = (spread = 0.14, scale = 1.0) => {
    const bootGeo = track(new THREE.BoxGeometry(0.18 * scale, 0.16 * scale, 0.29 * scale));
    for (const sx of [-spread, spread]) {
      const boot = new THREE.Mesh(bootGeo, darkBootMat);
      boot.position.set(sx, 0.08 * scale, 0.04 * scale);
      boot.castShadow = true;
      rig.add(boot);
    }
  };

  // Common limbs helper
  const addArm = (
    pivot: THREE.Group,
    sleeveMat: THREE.Material,
    skinMat: THREE.Material,
    thickness = 0.105,
    length = 0.48
  ) => {
    const sleeve = new THREE.Mesh(
      track(new THREE.CylinderGeometry(thickness * 0.88, thickness, length, 8)),
      sleeveMat
    );
    sleeve.position.y = -length * 0.48;
    sleeve.castShadow = true;
    pivot.add(sleeve);

    const hand = new THREE.Mesh(track(new THREE.SphereGeometry(thickness * 0.85, 8, 8)), skinMat);
    hand.position.y = -length - 0.02;
    pivot.add(hand);
  };

  // ==================== BUILD UNIQUE CHARACTER PER NPC ID ====================
  if (id === 'seris') {
    // Elder Seris — Grand Sage in cream & royal navy robes with golden trim, white beard, pointed hat & chronos staff
    const robeMat = track(createClothMaterial(0x283a62, 0.86));
    const creamMat = track(createClothMaterial(0xede3cf, 0.84));
    const beardMat = track(createClothMaterial(0xeef2f7, 0.92));
    const skinMat = track(createSkinMaterial(0xdfbaa0));

    addBoots(0.13, 0.92);

    // Sweeping lower robe
    const skirt = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.48, 0.96, 12)), robeMat);
    skirt.position.y = 0.5;
    skirt.castShadow = true;
    rig.add(skirt);

    // Cream center tabard stole
    const stole = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.88, 0.06)), creamMat);
    stole.position.set(0, 0.52, 0.34);
    rig.add(stole);
    const hemTrim = new THREE.Mesh(track(new THREE.TorusGeometry(0.46, 0.032, 6, 18)), goldMat);
    hemTrim.rotation.x = Math.PI / 2;
    hemTrim.position.y = 0.06;
    rig.add(hemTrim);

    // Torso & sage mantle shawl
    const torso = new THREE.Mesh(track(new THREE.CylinderGeometry(0.29, 0.27, 0.62, 10)), robeMat);
    torso.position.y = 0.28;
    torso.castShadow = true;
    upperBody.add(torso);

    const mantle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.42, 0.26, 12)), creamMat);
    mantle.position.y = 0.46;
    mantle.castShadow = true;
    upperBody.add(mantle);

    const belt = new THREE.Mesh(track(new THREE.CylinderGeometry(0.29, 0.29, 0.09, 10)), goldMat);
    belt.position.y = 0.02;
    upperBody.add(belt);

    // Head + long flowing silver beard + mustache
    const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.23, 12, 10)), skinMat);
    head.castShadow = true;
    headPivot.add(head);
    addEyes(headPivot, 0xffdf9a, 0.03, 0.205);

    const beard = new THREE.Mesh(track(new THREE.ConeGeometry(0.16, 0.52, 9)), beardMat);
    beard.rotation.x = Math.PI + 0.14;
    beard.position.set(0, -0.24, 0.13);
    headPivot.add(beard);

    // Classic gilded pointed sage hat
    const brim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.44, 0.46, 0.055, 16)), robeMat);
    brim.position.y = 0.17;
    brim.rotation.x = -0.06;
    headPivot.add(brim);
    const hatBand = new THREE.Mesh(track(new THREE.TorusGeometry(0.245, 0.035, 6, 14)), goldMat);
    hatBand.rotation.x = Math.PI / 2;
    hatBand.position.y = 0.21;
    headPivot.add(hatBand);
    const hatCone = new THREE.Mesh(track(new THREE.ConeGeometry(0.26, 0.64, 12)), robeMat);
    hatCone.position.set(0, 0.48, -0.04);
    hatCone.rotation.x = -0.2;
    hatCone.castShadow = true;
    headPivot.add(hatCone);

    // Arms & Chronos Lantern Staff
    addArm(leftArmPivot, robeMat, skinMat, 0.11, 0.48);
    leftArmPivot.rotation.set(0.22, 0, 0.18);
    addArm(rightArmPivot, robeMat, skinMat, 0.11, 0.48);
    rightArmPivot.rotation.set(-0.55, 0, -0.18);

    const staff = new THREE.Group();
    staff.position.set(0.06, -0.5, 0.14);
    staff.rotation.x = 0.55;
    const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.038, 0.048, 2.2, 8)), woodMat);
    pole.position.y = 0.3;
    pole.castShadow = true;
    staff.add(pole);

    const crook = new THREE.Mesh(track(new THREE.TorusGeometry(0.18, 0.032, 6, 14, Math.PI * 1.45)), goldMat);
    crook.position.set(0, 1.48, 0);
    crook.rotation.z = -Math.PI * 0.2;
    staff.add(crook);

    const orb = new THREE.Mesh(
      track(new THREE.OctahedronGeometry(0.125, 0)),
      track(createGlowMaterial(0xffe596))
    );
    orb.position.set(0, 1.48, 0);
    staff.add(orb);
    animExtras.push({ obj: orb, kind: 'spin', speed: 1.8 });
    rightArmPivot.add(staff);
  } else if (id === 'torin') {
    // Master Blacksmith Torin — broad sturdy build, soot-stained leather apron, braided beard & iron hammer
    const tunicMat = track(createClothMaterial(0x8a3324, 0.86));
    const apronMat = track(createClothMaterial(0x3a2518, 0.78));
    const beardMat = track(createClothMaterial(0x9a4620, 0.9));
    const skinMat = track(createSkinMaterial(0xd5a382));

    addBoots(0.18, 1.12);

    // Sturdy legs
    const legGeo = track(new THREE.CylinderGeometry(0.14, 0.13, 0.72, 8));
    for (const sx of [-0.18, 0.18]) {
      const leg = new THREE.Mesh(legGeo, track(createClothMaterial(0x32343d)));
      leg.position.set(sx, 0.48, 0);
      leg.castShadow = true;
      rig.add(leg);
    }

    // Broad barrel chest
    const torso = new THREE.Mesh(track(new THREE.CylinderGeometry(0.41, 0.35, 0.74, 10)), tunicMat);
    torso.position.y = 0.32;
    torso.castShadow = true;
    upperBody.add(torso);

    // Heavy blacksmith leather apron
    const apronFront = new THREE.Mesh(track(new THREE.BoxGeometry(0.56, 1.05, 0.1)), apronMat);
    apronFront.position.set(0, 0.04, 0.35);
    apronFront.castShadow = true;
    upperBody.add(apronFront);
    const buckle = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.14, 0.08)), goldMat);
    buckle.position.set(0, 0.12, 0.4);
    upperBody.add(buckle);

    // Shoulder pads / rolled sleeves
    for (const sx of [-0.4, 0.4]) {
      const shoulder = new THREE.Mesh(track(new THREE.SphereGeometry(0.16, 8, 8)), tunicMat);
      shoulder.position.set(sx, 0.54, 0);
      upperBody.add(shoulder);
    }

    // Head + braided ginger beard + brow goggles band
    headPivot.position.y = 0.82;
    const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.25, 12, 10)), skinMat);
    head.castShadow = true;
    headPivot.add(head);
    addEyes(headPivot, 0xffd0a0, 0.03, 0.22);

    const beard = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.34, 0.18)), beardMat);
    beard.position.set(0, -0.2, 0.15);
    headPivot.add(beard);
    const braid = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.035, 0.22, 6)), goldMat);
    braid.position.set(0, -0.34, 0.2);
    headPivot.add(braid);

    const band = new THREE.Mesh(track(new THREE.TorusGeometry(0.245, 0.045, 6, 14)), ironMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.12;
    headPivot.add(band);

    // Muscular bare forearms & heavy forging hammer
    leftArmPivot.position.set(-0.46, 0.5, 0);
    rightArmPivot.position.set(0.46, 0.5, 0);
    addArm(leftArmPivot, skinMat, skinMat, 0.125, 0.52);
    leftArmPivot.rotation.set(0.18, 0, 0.26);
    addArm(rightArmPivot, skinMat, skinMat, 0.125, 0.52);
    rightArmPivot.rotation.set(-0.85, 0, -0.18);

    const hammer = new THREE.Group();
    hammer.position.set(0.02, -0.52, 0.08);
    hammer.rotation.x = 0.65;
    const handle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.036, 0.042, 1.1, 8)), woodMat);
    handle.position.y = 0.38;
    hammer.add(handle);
    const hHead = new THREE.Mesh(track(new THREE.BoxGeometry(0.26, 0.26, 0.48)), ironMat);
    hHead.position.y = 0.92;
    hHead.castShadow = true;
    hammer.add(hHead);
    // Warm ember glow on hammer face
    const hGlow = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.24, 0.22, 0.05)),
      track(createGlowMaterial(0xff7a33))
    );
    hGlow.position.set(0, 0.92, 0.24);
    hammer.add(hGlow);
    rightArmPivot.add(hammer);
  } else if (id === 'mira') {
    // Apothecary Mira — vibrant teal & plum tunic, satchel with glowing potions, feathered beret, bubbling flask
    const tunicMat = track(createClothMaterial(0x0f766e, 0.82));
    const plumMat = track(createClothMaterial(0x701a75, 0.84));
    const hairMat = track(createClothMaterial(0x4a2518, 0.88));
    const skinMat = track(createSkinMaterial(0xecd0b8));

    addBoots(0.13, 0.9);

    const skirt = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.44, 0.82, 12)), tunicMat);
    skirt.position.y = 0.5;
    skirt.castShadow = true;
    rig.add(skirt);

    const apron = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.6, 0.06)), plumMat);
    apron.position.set(0, 0.56, 0.32);
    rig.add(apron);

    const torso = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.22, 0.58, 10)), tunicMat);
    torso.position.y = 0.28;
    torso.castShadow = true;
    upperBody.add(torso);

    // Cozy scarf collar
    const scarf = new THREE.Mesh(track(new THREE.TorusGeometry(0.24, 0.075, 7, 14)), plumMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 0.54;
    upperBody.add(scarf);

    // Leather potion satchel across hip with 3 glowing glass vials
    const satchel = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.24, 0.14)), leatherMat);
    satchel.position.set(-0.34, 0.02, 0.08);
    satchel.rotation.z = 0.15;
    upperBody.add(satchel);
    const vialColors = [0x34d399, 0xf472b6, 0xfbbf24];
    vialColors.forEach((vc, idx) => {
      const vial = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.036, 0.036, 0.14, 7)),
        track(createGlowMaterial(vc))
      );
      vial.position.set(-0.42 + idx * 0.075, 0.14, 0.12);
      upperBody.add(vial);
    });

    // Head + hair + jaunty feathered beret
    const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.22, 12, 10)), skinMat);
    head.castShadow = true;
    headPivot.add(head);
    addEyes(headPivot, 0x5eead4, 0.03, 0.195);

    const hair = new THREE.Mesh(track(new THREE.SphereGeometry(0.235, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58)), hairMat);
    hair.position.set(0, 0.02, -0.04);
    headPivot.add(hair);

    const beret = new THREE.Mesh(track(new THREE.CylinderGeometry(0.27, 0.23, 0.11, 12)), plumMat);
    beret.position.set(0.04, 0.21, -0.02);
    beret.rotation.z = -0.22;
    beret.castShadow = true;
    headPivot.add(beret);

    const feather = new THREE.Mesh(
      track(new THREE.ConeGeometry(0.045, 0.34, 5)),
      track(createGlowMaterial(0x5eead4))
    );
    feather.position.set(-0.2, 0.32, -0.05);
    feather.rotation.z = 0.52;
    headPivot.add(feather);

    // Arms + held glowing bubbling potion flask
    addArm(leftArmPivot, tunicMat, skinMat, 0.095, 0.44);
    leftArmPivot.rotation.set(0.2, 0, 0.16);
    addArm(rightArmPivot, tunicMat, skinMat, 0.095, 0.44);
    rightArmPivot.rotation.set(-0.78, 0, -0.16);

    const flask = new THREE.Group();
    flask.position.set(0, -0.46, 0.14);
    const bulb = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.11, 10, 10)),
      track(createGlowMaterial(0x34d399))
    );
    flask.add(bulb);
    const neck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.04, 0.05, 0.12, 8)), track(createClothMaterial(0xd6d3d1)));
    neck.position.y = 0.12;
    flask.add(neck);
    rightArmPivot.add(flask);
    animExtras.push({ obj: flask, kind: 'bob', speed: 3.4, baseY: -0.46 });
  } else if (id === 'garret') {
    // Captain Garret — Valdoria knight in steel plate, gilded pauldrons, crimson cape, crested helm & halberd
    const armorMat = track(createMetalMaterial(0x94a3b8, 0.28, 0.85));
    const tabardMat = track(createClothMaterial(0x1e3a8a, 0.82));
    const capeMat = track(createClothMaterial(0x991b1b, 0.84));
    const skinMat = track(createSkinMaterial(0xdab392));

    addBoots(0.16, 1.04);

    // Armored greaves
    for (const sx of [-0.16, 0.16]) {
      const leg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.125, 0.11, 0.72, 8)), armorMat);
      leg.position.set(sx, 0.48, 0);
      leg.castShadow = true;
      rig.add(leg);
    }

    // Blue tabard front
    const tabard = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.62, 0.06)), tabardMat);
    tabard.position.set(0, 0.66, 0.26);
    rig.add(tabard);

    // Steel breastplate cuirass
    const torso = new THREE.Mesh(track(new THREE.CylinderGeometry(0.34, 0.28, 0.68, 10)), armorMat);
    torso.position.y = 0.3;
    torso.castShadow = true;
    upperBody.add(torso);
    const chestEmblem = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.1, 0)), goldMat);
    chestEmblem.scale.set(0.8, 1.25, 0.35);
    chestEmblem.position.set(0, 0.36, 0.32);
    upperBody.add(chestEmblem);

    // Pauldrons
    for (const sx of [-0.38, 0.38]) {
      const pauldron = new THREE.Mesh(track(new THREE.SphereGeometry(0.18, 10, 8)), armorMat);
      pauldron.scale.set(1.15, 0.82, 1.0);
      pauldron.position.set(sx, 0.52, 0);
      pauldron.castShadow = true;
      upperBody.add(pauldron);
    }

    // Flowing crimson knight cape behind
    const cape = new THREE.Mesh(track(new THREE.BoxGeometry(0.68, 1.48, 0.06)), capeMat);
    cape.position.set(0, -0.14, -0.32);
    cape.rotation.x = 0.12;
    cape.castShadow = true;
    upperBody.add(cape);
    animExtras.push({ obj: cape, kind: 'sway', speed: 1.8 });

    // Head + open-visor crested Valdoria helm
    const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.22, 12, 10)), skinMat);
    headPivot.add(head);
    addEyes(headPivot, 0xbfdbfe, 0.02, 0.205);

    const helm = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.26, 0.26, 10)), armorMat);
    helm.position.y = 0.12;
    helm.castShadow = true;
    headPivot.add(helm);
    const plume = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.24, 0.42)), capeMat);
    plume.position.set(0, 0.32, -0.02);
    headPivot.add(plume);

    // Arms + heater shield (left) + tall halberd (right)
    addArm(leftArmPivot, armorMat, armorMat, 0.11, 0.48);
    leftArmPivot.rotation.set(-0.22, 0, 0.22);
    const shield = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.62, 0.08)), tabardMat);
    shield.position.set(-0.14, -0.32, 0.12);
    shield.rotation.y = 0.45;
    shield.castShadow = true;
    leftArmPivot.add(shield);
    const shieldTrim = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.66, 0.04)), goldMat);
    shieldTrim.position.set(-0.14, -0.32, 0.09);
    shieldTrim.rotation.y = 0.45;
    leftArmPivot.add(shieldTrim);

    addArm(rightArmPivot, armorMat, armorMat, 0.11, 0.48);
    rightArmPivot.rotation.set(-0.32, 0, -0.18);
    const halberd = new THREE.Group();
    halberd.position.set(0.08, -0.5, 0.12);
    halberd.rotation.x = 0.32;
    const shaft = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.038, 2.55, 7)), woodMat);
    shaft.position.y = 0.42;
    halberd.add(shaft);
    const blade = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 0.56, 0.28)), armorMat);
    blade.position.set(0, 1.54, 0.12);
    halberd.add(blade);
    const tip = new THREE.Mesh(track(new THREE.ConeGeometry(0.07, 0.34, 4)), goldMat);
    tip.position.y = 1.84;
    halberd.add(tip);
    rightArmPivot.add(halberd);
  } else if (id === 'elowen') {
    // Druid Elowen — forest moss hooded cloak, pale blonde hair, leaf mantle, living-wood blossom staff & fireflies
    const cloakMat = track(createClothMaterial(0x166534, 0.88));
    const mossMat = track(createClothMaterial(0x4d7c0f, 0.86));
    const hairMat = track(createClothMaterial(0xfde68a, 0.84));
    const skinMat = track(createSkinMaterial(0xf0d7c4));

    addBoots(0.12, 0.9);

    const skirt = new THREE.Mesh(track(new THREE.CylinderGeometry(0.25, 0.48, 0.94, 12)), cloakMat);
    skirt.position.y = 0.5;
    skirt.castShadow = true;
    rig.add(skirt);

    const torso = new THREE.Mesh(track(new THREE.CylinderGeometry(0.25, 0.24, 0.58, 10)), cloakMat);
    torso.position.y = 0.28;
    torso.castShadow = true;
    upperBody.add(torso);

    // Leaf-scalloped druid shoulder mantle
    const mantle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.45, 0.28, 8)), mossMat);
    mantle.position.y = 0.48;
    upperBody.add(mantle);

    // Head + flowing hair + pointed druid hood
    const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.215, 12, 10)), skinMat);
    headPivot.add(head);
    addEyes(headPivot, 0x86efac, 0.03, 0.195);

    const hair = new THREE.Mesh(track(new THREE.CylinderGeometry(0.2, 0.26, 0.34, 9)), hairMat);
    hair.position.set(0, -0.06, -0.08);
    headPivot.add(hair);

    const hood = new THREE.Mesh(track(new THREE.SphereGeometry(0.28, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.65)), cloakMat);
    hood.position.set(0, 0.05, -0.05);
    hood.castShadow = true;
    headPivot.add(hood);

    const circlet = new THREE.Mesh(track(new THREE.TorusGeometry(0.23, 0.025, 5, 16)), track(createGlowMaterial(0x6ee7b7)));
    circlet.rotation.x = Math.PI / 2;
    circlet.position.y = 0.14;
    headPivot.add(circlet);

    // Arms + living-wood blossom staff
    addArm(leftArmPivot, cloakMat, skinMat, 0.095, 0.46);
    leftArmPivot.rotation.set(0.24, 0, 0.16);
    addArm(rightArmPivot, cloakMat, skinMat, 0.095, 0.46);
    rightArmPivot.rotation.set(-0.5, 0, -0.18);

    const staff = new THREE.Group();
    staff.position.set(0.06, -0.48, 0.14);
    staff.rotation.x = 0.5;
    const branch = new THREE.Mesh(track(new THREE.CylinderGeometry(0.036, 0.05, 2.25, 7)), woodMat);
    branch.position.y = 0.32;
    staff.add(branch);
    const seedOrb = new THREE.Mesh(
      track(new THREE.OctahedronGeometry(0.135, 1)),
      track(createGlowMaterial(0x6ee7b7))
    );
    seedOrb.position.set(0, 1.54, 0);
    staff.add(seedOrb);
    const petalRing = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.22, 0.026, 6, 12)),
      track(createGlowMaterial(0xbef264))
    );
    petalRing.position.set(0, 1.54, 0);
    staff.add(petalRing);
    animExtras.push({ obj: seedOrb, kind: 'spin', speed: 2.1 });
    animExtras.push({ obj: petalRing, kind: 'spin', speed: -1.5 });
    rightArmPivot.add(staff);

    // Orbiting emerald forest fireflies around Elowen
    for (let f = 0; f < 3; f++) {
      const ff = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.052, 6, 6)),
        track(createGlowMaterial(f % 2 === 0 ? 0x86efac : 0x67e8f9))
      );
      upperBody.add(ff);
      animExtras.push({ obj: ff, kind: 'orbit', speed: 1.4 + f * 0.25, radius: 0.72, baseY: 0.22 + f * 0.28, angle: (f / 3) * Math.PI * 2 });
    }
  } else {
    // Shadow-Seeker Vance — obsidian-indigo hooded duster coat, crimson scarf, glowing amber eyes & rune blade
    const coatMat = track(createClothMaterial(0x1e1b2e, 0.86));
    const scarfMat = track(createClothMaterial(0xb91c1c, 0.84));
    const hoodMat = track(createClothMaterial(0x141220, 0.9));

    addBoots(0.15, 1.0);

    // Long split duster coat tails
    const coatTail = new THREE.Mesh(track(new THREE.CylinderGeometry(0.27, 0.44, 0.9, 10)), coatMat);
    coatTail.position.y = 0.52;
    coatTail.castShadow = true;
    rig.add(coatTail);

    const torso = new THREE.Mesh(track(new THREE.CylinderGeometry(0.29, 0.26, 0.66, 10)), coatMat);
    torso.position.y = 0.3;
    torso.castShadow = true;
    upperBody.add(torso);

    // Buckled leather chest strap
    const strap = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, 0.72, 0.54)), leatherMat);
    strap.rotation.z = 0.58;
    strap.position.set(0, 0.3, 0);
    upperBody.add(strap);

    // Dramatic ember-crimson neck scarf
    const scarf = new THREE.Mesh(track(new THREE.TorusGeometry(0.27, 0.085, 7, 14)), scarfMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 0.56;
    upperBody.add(scarf);
    const scarfTail = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.55, 0.04)), scarfMat);
    scarfTail.position.set(-0.18, 0.26, -0.3);
    scarfTail.rotation.x = 0.24;
    upperBody.add(scarfTail);
    animExtras.push({ obj: scarfTail, kind: 'sway', speed: 2.3 });

    // Deep mysterious shadow face with glowing amber eyes under pointed hood
    const shadowFace = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.2, 10, 10)),
      track(new THREE.MeshBasicMaterial({ color: 0x0b0a12 }))
    );
    headPivot.add(shadowFace);
    addEyes(headPivot, 0xff9238, 0.02, 0.19);

    const hood = new THREE.Mesh(track(new THREE.ConeGeometry(0.32, 0.56, 10)), hoodMat);
    hood.position.set(0, 0.18, -0.05);
    hood.rotation.x = -0.25;
    hood.castShadow = true;
    headPivot.add(hood);

    // Arms + glowing rune-etched ember blade
    addArm(leftArmPivot, coatMat, ironMat, 0.1, 0.48);
    leftArmPivot.rotation.set(0.18, 0, 0.22);
    addArm(rightArmPivot, coatMat, ironMat, 0.1, 0.48);
    rightArmPivot.rotation.set(-0.55, 0, -0.2);

    const bladeGroup = new THREE.Group();
    bladeGroup.position.set(0.05, -0.48, 0.12);
    bladeGroup.rotation.x = 0.35;
    const hilt = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.05, 0.06)), goldMat);
    bladeGroup.add(hilt);
    const blade = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.075, 1.12, 0.03)),
      track(createGlowMaterial(0xf97316))
    );
    blade.position.y = 0.58;
    bladeGroup.add(blade);
    rightArmPivot.add(bladeGroup);
  }

  // ==================== FLOATING GOLDEN `!` / DIAMOND QUEST BEACON ====================
  const beaconGroup = new THREE.Group();
  beaconGroup.position.set(0, 3.05, 0);

  const beaconMat = track(createGlowMaterial(0xffd466));
  const beaconAccentMat = track(createGlowMaterial(accentHex));

  // Crisp faceted golden diamond core
  const diamond = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.21, 0)), beaconMat);
  diamond.scale.set(0.75, 1.28, 0.75);
  beaconGroup.add(diamond);

  // Subtle vertical `!` exclamation pip underneath the diamond
  const exBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.09, 0.34, 0.09)), beaconMat);
  exBar.position.y = 0.44;
  beaconGroup.add(exBar);

  // Thin glowing spinning halo ring around beacon
  const halo = new THREE.Mesh(track(new THREE.TorusGeometry(0.32, 0.025, 6, 20)), beaconAccentMat);
  halo.rotation.x = Math.PI / 2;
  beaconGroup.add(halo);

  group.add(beaconGroup);

  const baseLeftArmX = leftArmPivot.rotation.x;
  const baseLeftArmZ = leftArmPivot.rotation.z;
  const gesture = {
    nod: 0,
    armWave: 0,
    lean: 0,
    beaconPop: 0,
  };
  let gestureAnim: anime.AnimeTimelineInstance | null = null;
  let disposed = false;

  const playTalkGesture = () => {
    if (disposed) return;
    gestureAnim?.pause();
    anime.remove(gesture);
    gestureAnim = anime.timeline({ autoplay: true })
      .add({
        targets: gesture,
        nod: 0.24,
        armWave: 1,
        lean: 0.1,
        beaconPop: 0.42,
        duration: 180,
        easing: 'easeOutQuad',
      })
      .add({
        targets: gesture,
        nod: -0.06,
        armWave: 0.58,
        lean: 0.06,
        beaconPop: 0.18,
        duration: 150,
        easing: 'easeInOutQuad',
      })
      .add({
        targets: gesture,
        nod: 0,
        armWave: 0,
        lean: 0,
        beaconPop: 0,
        duration: 390,
        easing: 'easeOutElastic(1, 0.58)',
      });
  };

  return {
    id,
    name,
    accentHex,
    group,
    beaconGroup,
    setBeaconVisible: (visible: boolean) => {
      beaconGroup.visible = visible;
    },
    faceToward: (worldX, worldZ, npcX, npcZ, dt = 0.016) => {
      const targetYaw = Math.atan2(worldX - npcX, worldZ - npcZ);
      let diff = targetYaw - rig.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      rig.rotation.y += diff * Math.min(1, dt * 4.5);
    },
    playTalkGesture,
    update: (time: number) => {
      if (disposed) return;
      // Gentle living idle breathing, subtle head nod & talk gesture overlay
      const breath = Math.sin(time * 2.1 + phase);
      upperBody.position.y = 0.92 + breath * 0.022;
      upperBody.rotation.x = gesture.lean;
      upperBody.scale.set(1 + breath * 0.014, 1 + breath * 0.018, 1 + breath * 0.014);
      headPivot.rotation.x = Math.sin(time * 1.15 + phase) * 0.055 + gesture.nod;
      headPivot.rotation.y = Math.sin(time * 0.75 + phase * 1.3) * 0.14;
      leftArmPivot.rotation.x = baseLeftArmX - gesture.armWave * 0.58;
      leftArmPivot.rotation.z = baseLeftArmZ + Math.sin(time * 1.7 + phase) * 0.025 + gesture.armWave * 0.24;

      // Ground aura pulse
      ringMat.opacity = Math.min(0.85, 0.24 + 0.14 * Math.sin(time * 2.4 + phase) + gesture.beaconPop * 0.5);
      footRing.scale.setScalar(1 + 0.04 * Math.sin(time * 2.4 + phase) + gesture.beaconPop * 0.22);

      // Floating quest beacon bob, rotation & talk pop pulse
      if (beaconGroup.visible) {
        beaconGroup.position.y = 3.05 + Math.sin(time * 3.1 + phase) * 0.18 + gesture.beaconPop * 0.35;
        beaconGroup.scale.setScalar(1 + gesture.beaconPop);
        diamond.rotation.y = time * 1.9 + phase;
        exBar.rotation.y = time * 1.9 + phase;
        halo.rotation.z = time * 2.2;
      }

      // Unique prop animations (staff orbs, fireflies, capes, flask)
      for (const extra of animExtras) {
        if (extra.kind === 'spin') {
          extra.obj.rotation.y = time * extra.speed + phase;
          extra.obj.rotation.x = Math.sin(time * extra.speed * 0.7) * 0.35;
        } else if (extra.kind === 'bob') {
          extra.obj.position.y = (extra.baseY ?? 0) + Math.sin(time * extra.speed + phase) * 0.045;
        } else if (extra.kind === 'sway') {
          extra.obj.rotation.x = 0.14 + Math.sin(time * extra.speed + phase) * 0.075;
        } else if (extra.kind === 'orbit') {
          const a = time * extra.speed + (extra.angle ?? 0);
          const r = extra.radius ?? 0.7;
          extra.obj.position.set(
            Math.cos(a) * r,
            (extra.baseY ?? 0.25) + Math.sin(a * 1.7) * 0.14,
            Math.sin(a) * r
          );
        }
      }
    },
    dispose: () => {
      disposed = true;
      gestureAnim?.pause();
      gestureAnim = null;
      anime.remove(gesture);
      for (const d of disposables) d.dispose();
    },
  };
}
