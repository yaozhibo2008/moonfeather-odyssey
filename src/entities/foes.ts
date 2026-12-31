import * as THREE from 'three';

export type FoeKind = 'wolf' | 'sentinel' | 'boss';

export interface Foe {
  id: string;
  kind: FoeKind;
  x: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  radius: number;
  alive: boolean;
  state: string;
  stateT: number;
  cooldown: number;
  hitOnce: boolean;
  phase: number;
  root: THREE.Group;
  telegraph: THREE.Mesh | null;
}

function std(color: number, extras: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.12, ...extras });
}

export function createWolf(id: string, x: number, z: number): Foe {
  const root = new THREE.Group();
  const fur = std(0x8aa0b8, { roughness: 0.7 });
  const dark = std(0x3a4a60);
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.7, 4, 6), fur);
  body.rotation.z = Math.PI / 2;
  body.position.y = 0.48;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 7, 6), fur);
  head.position.set(0, 0.58, 0.48);
  const snout = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.28, 6), dark);
  snout.rotation.x = Math.PI / 2;
  snout.position.set(0, 0.52, 0.7);
  const earL = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 5), dark);
  const earR = earL.clone();
  earL.position.set(-0.1, 0.78, 0.42);
  earR.position.set(0.1, 0.78, 0.42);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.45, 5), fur);
  tail.position.set(0, 0.55, -0.55);
  tail.rotation.x = -0.8;
  root.add(body, head, snout, earL, earR, tail);
  for (const sx of [-0.16, 0.16]) {
    for (const sz of [-0.22, 0.22]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.36, 5), dark);
      leg.position.set(sx, 0.18, sz);
      root.add(leg);
    }
  }
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = true;
  });
  root.position.set(x, 0, z);
  return {
    id, kind: 'wolf', x, z, yaw: 0, hp: 48, maxHp: 48, radius: 0.7, alive: true,
    state: 'idle', stateT: 0, cooldown: 0, hitOnce: false, phase: 1, root, telegraph: null,
  };
}

export function createSentinel(id: string, x: number, z: number): Foe {
  const root = new THREE.Group();
  const ice = std(0x9ec8e6, { roughness: 0.25, metalness: 0.35, emissive: 0x1a3a58, emissiveIntensity: 0.25 });
  const core = std(0xdff3ff, { emissive: 0x7ec8ff, emissiveIntensity: 1.1, roughness: 0.2 });
  const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), ice);
  body.position.y = 1.15;
  body.scale.set(0.8, 1.3, 0.8);
  const head = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), ice);
  head.position.y = 1.95;
  const gem = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), core);
  gem.position.set(0, 1.95, 0.18);
  const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.6, 6), ice);
  staff.position.set(0.42, 1.1, 0.1);
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), core);
  orb.position.set(0.42, 1.95, 0.1);
  root.add(body, head, gem, staff, orb);
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = true;
  });
  root.position.set(x, 0, z);
  return {
    id, kind: 'sentinel', x, z, yaw: 0, hp: 62, maxHp: 62, radius: 0.65, alive: true,
    state: 'idle', stateT: 0, cooldown: 0, hitOnce: false, phase: 1, root, telegraph: null,
  };
}

export function createBoss(x: number, z: number): Foe {
  const root = new THREE.Group();
  const ice = std(0x7ea8c8, { roughness: 0.3, metalness: 0.4, emissive: 0x16324c, emissiveIntensity: 0.3 });
  const crownMat = std(0xd7ecff, { metalness: 0.55, roughness: 0.2, emissive: 0x6aa0d8, emissiveIntensity: 0.6 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.7, 1.1, 4, 8), ice);
  body.position.y = 1.35;
  const shoulderL = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 0), ice);
  const shoulderR = shoulderL.clone();
  shoulderL.position.set(-0.85, 1.85, 0);
  shoulderR.position.set(0.85, 1.85, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 8, 6), ice);
  head.position.y = 2.25;
  const crown = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.55, 6), crownMat);
  crown.position.y = 2.7;
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.6, 0.28), crownMat);
  blade.position.set(1.05, 1.2, 0.2);
  blade.name = 'blade';
  root.add(body, shoulderL, shoulderR, head, crown, blade);
  root.scale.setScalar(1.15);
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = true;
  });
  root.position.set(x, 0, z);
  return {
    id: 'boss-frostcrown', kind: 'boss', x, z, yaw: Math.PI, hp: 420, maxHp: 420, radius: 1.35, alive: true,
    state: 'idle', stateT: 0, cooldown: 1.2, hitOnce: false, phase: 1, root, telegraph: null,
  };
}

export function makeTelegraph(kind: 'ring' | 'line' | 'circle', color = 0x7ec8ff): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide });
  let mesh: THREE.Mesh;
  if (kind === 'line') mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 8), mat);
  else if (kind === 'circle') mesh = new THREE.Mesh(new THREE.RingGeometry(0.2, 1.6, 20), mat);
  else mesh = new THREE.Mesh(new THREE.RingGeometry(0.4, 3.4, 24), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.06;
  return mesh;
}
