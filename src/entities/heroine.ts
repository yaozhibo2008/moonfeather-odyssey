import * as THREE from 'three';

export interface HeroineRig {
  root: THREE.Group;
  hair: THREE.Group[];
  skirt: THREE.Mesh[];
  wings: THREE.Group;
  blade: THREE.Group;
  body: THREE.Group;
  flash: THREE.MeshStandardMaterial[];
}

function mat(color: number, extras: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.08, ...extras });
}

export function createHeroine(): HeroineRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const skin = mat(0xf0ddd2, { roughness: 0.62 });
  const dress = mat(0xd5def8, { roughness: 0.48, metalness: 0.12 });
  const trim = mat(0x8ea4e8, { roughness: 0.35, metalness: 0.25, emissive: 0x31457a, emissiveIntensity: 0.25 });
  const hairMat = mat(0xb7a6e4, { roughness: 0.42, metalness: 0.18 });
  const feather = mat(0xf4f7ff, { roughness: 0.4 });
  const flash = [skin, dress, trim, hairMat];

  const hips = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), dress);
  hips.position.y = 0.78;
  hips.scale.set(1.15, 0.7, 0.9);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.38, 4, 8), dress);
  torso.position.y = 1.12;
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), trim);
  chest.position.set(0, 1.22, 0.04);
  chest.scale.set(1.15, 0.7, 0.8);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.12, 6), skin);
  neck.position.y = 1.42;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), skin);
  head.position.y = 1.62;
  head.scale.set(0.92, 1.05, 0.9);

  const eyeMat = mat(0x2a3358, { roughness: 0.3 });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 6), eyeMat);
  const eyeR = eyeL.clone();
  eyeL.position.set(-0.07, 1.64, 0.16);
  eyeR.position.set(0.07, 1.64, 0.16);

  body.add(hips, torso, chest, neck, head, eyeL, eyeR);

  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.215, 10, 8), hairMat);
  hairCap.position.set(0, 1.66, -0.02);
  hairCap.scale.set(1.02, 0.95, 1.08);
  body.add(hairCap);

  const hair: THREE.Group[] = [];
  for (let s = 0; s < 11; s++) {
    const chain = new THREE.Group();
    const side = (s - 5) * 0.038;
    chain.position.set(side, 1.68, -0.08 - Math.abs(side) * 0.55);
    let parent: THREE.Object3D = chain;
    for (let i = 0; i < 6; i++) {
      const joint = new THREE.Group();
      const thick = 0.055 - i * 0.006;
      const seg = new THREE.Mesh(new THREE.CapsuleGeometry(thick, 0.16, 3, 5), hairMat);
      seg.position.y = -0.12;
      joint.add(seg);
      joint.position.y = i === 0 ? 0 : -0.2;
      parent.add(joint);
      parent = joint;
    }
    body.add(chain);
    hair.push(chain);
  }

  const pin = new THREE.Group();
  pin.position.set(0.12, 1.74, 0.02);
  for (let i = 0; i < 3; i++) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.28, 5), feather);
    f.rotation.z = -0.6 + i * 0.28;
    f.position.set(i * 0.04, 0.08, 0);
    pin.add(f);
  }
  body.add(pin);

  const skirt: THREE.Mesh[] = [];
  const skirtBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.48, 0.55, 8, 1, true), dress);
  skirtBase.position.y = 0.62;
  body.add(skirtBase);
  for (let i = 0; i < 6; i++) {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.62), dress);
    const a = (i / 6) * Math.PI * 2;
    panel.position.set(Math.sin(a) * 0.28, 0.5, Math.cos(a) * 0.28);
    panel.rotation.y = a;
    body.add(panel);
    skirt.push(panel);
  }

  const mkLimb = (x: number, y: number, len: number, r: number, m: THREE.Material) => {
    const g = new THREE.Group();
    g.position.set(x, y, 0);
    const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 3, 6), m);
    mesh.position.y = -len / 2;
    g.add(mesh);
    return g;
  };
  const armL = mkLimb(-0.28, 1.28, 0.42, 0.055, skin);
  const armR = mkLimb(0.28, 1.28, 0.42, 0.055, skin);
  armL.name = 'armL';
  armR.name = 'armR';
  const legL = mkLimb(-0.1, 0.72, 0.5, 0.07, dress);
  const legR = mkLimb(0.1, 0.72, 0.5, 0.07, dress);
  legL.name = 'legL';
  legR.name = 'legR';
  body.add(armL, armR, legL, legR);

  const blade = new THREE.Group();
  blade.position.set(0.02, -0.42, 0.04);
  const crescent = new THREE.Mesh(
    new THREE.TorusGeometry(0.28, 0.035, 6, 14, Math.PI * 1.15),
    mat(0xdfe8ff, { metalness: 0.7, roughness: 0.22, emissive: 0x8eabff, emissiveIntensity: 0.85 }),
  );
  crescent.rotation.z = Math.PI * 0.15;
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.22, 6), trim);
  hilt.position.y = -0.08;
  blade.add(crescent, hilt);
  armR.add(blade);

  const wings = new THREE.Group();
  wings.position.set(0, 1.22, -0.16);
  const wingMat = new THREE.MeshStandardMaterial({
    color: 0xe7eeff,
    transparent: true,
    opacity: 0.55,
    roughness: 0.35,
    metalness: 0.1,
    emissive: 0x8aa4e8,
    emissiveIntensity: 0.35,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  for (const side of [-1, 1]) {
    const wing = new THREE.Group();
    wing.position.x = side * 0.12;
    for (let i = 0; i < 4; i++) {
      const featherMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.18 + i * 0.05, 0.55 + i * 0.08), wingMat);
      featherMesh.position.set(side * (0.16 + i * 0.12), 0.05 - i * 0.04, -0.02 * i);
      featherMesh.rotation.z = side * (0.4 + i * 0.12);
      featherMesh.rotation.y = side * 0.35;
      wing.add(featherMesh);
    }
    wings.add(wing);
  }
  body.add(wings);

  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });

  return { root, hair, skirt, wings, blade, body, flash };
}

export function animateHeroine(
  rig: HeroineRig,
  t: number,
  moving: boolean,
  attack: number,
  dodge: number,
  flare: number,
): void {
  const walk = moving ? Math.sin(t * 10) : Math.sin(t * 2) * 0.15;
  rig.body.position.y = moving ? Math.abs(Math.sin(t * 10)) * 0.04 : Math.sin(t * 2) * 0.015;
  const armL = rig.body.getObjectByName('armL');
  const armR = rig.body.getObjectByName('armR');
  const legL = rig.body.getObjectByName('legL');
  const legR = rig.body.getObjectByName('legR');
  if (armL) armL.rotation.x = walk * 0.45;
  if (armR) armR.rotation.x = attack > 0 ? -1.1 + attack * 1.6 : -walk * 0.35;
  if (legL) legL.rotation.x = walk * 0.55;
  if (legR) legR.rotation.x = -walk * 0.55;
  rig.body.rotation.x = dodge > 0 ? dodge * 0.9 : 0;
  rig.body.rotation.z = dodge > 0 ? Math.sin(dodge * 12) * 0.2 : 0;

  rig.hair.forEach((chain, i) => {
    chain.rotation.x = 0.18 + Math.sin(t * 2.2 + i) * 0.08 + (moving ? 0.12 : 0);
    chain.rotation.z = Math.sin(t * 1.7 + i * 0.6) * 0.1;
  });
  rig.skirt.forEach((p, i) => {
    p.rotation.x = Math.sin(t * 3 + i) * 0.08 + (moving ? 0.12 : 0);
  });
  const spread = 0.25 + flare * 0.85;
  rig.wings.rotation.y = Math.sin(t * 2) * 0.05;
  rig.wings.children.forEach((wing, idx) => {
    wing.rotation.z = (idx === 0 ? -1 : 1) * spread;
    wing.scale.setScalar(1 + flare * 0.25);
  });
}
