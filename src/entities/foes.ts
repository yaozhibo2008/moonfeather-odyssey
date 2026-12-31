import * as THREE from 'three';

export type FoeKind =
  | 'wolf' | 'sentinel' | 'bear' | 'owl' | 'summoner' | 'shield' | 'assassin' | 'gargoyle' | 'wisp'
  | 'boss1' | 'boss2' | 'boss3';

export interface Foe {
  id: string;
  kind: FoeKind;
  name: string;
  x: number;
  y: number;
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
  xp: number;
  gold: number;
  root: THREE.Group;
  telegraph: THREE.Mesh | null;
  region: string;
  flashT: number;
  aimLocked: boolean;
  lockX: number;
  lockZ: number;
  windupMax: number;
  moveName: string;
  pendingPhase: number;
}

function std(color: number, extras: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.12, ...extras });
}

function finish(root: THREE.Group, x: number, z: number): void {
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = true;
  });
  root.position.set(x, 0, z);
}

function base(id: string, kind: FoeKind, name: string, x: number, z: number, hp: number, radius: number, xp: number, gold: number, region: string, root: THREE.Group): Foe {
  finish(root, x, z);
  return {
    id, kind, name, x, y: 0, z, yaw: 0, hp, maxHp: hp, radius, alive: true,
    state: 'idle', stateT: 0, cooldown: 0.4, hitOnce: false, phase: 1, xp, gold, root, telegraph: null, region, flashT: 0,
    aimLocked: false, lockX: x, lockZ: z, windupMax: 1, moveName: '', pendingPhase: 0,
  };
}

export function createWolf(id: string, x: number, z: number, region = 'lake'): Foe {
  const root = new THREE.Group();
  const fur = std(0x8aa0b8, { roughness: 0.7 });
  const dark = std(0x3a4a60);
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.7, 4, 6), fur);
  body.rotation.z = Math.PI / 2;
  body.position.y = 0.48;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 7, 6), fur);
  head.position.set(0, 0.58, 0.48);
  root.add(body, head);
  for (const sx of [-0.16, 0.16]) for (const sz of [-0.22, 0.22]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.36, 5), dark);
    leg.position.set(sx, 0.18, sz);
    root.add(leg);
  }
  return base(id, 'wolf', '霜蚀狼', x, z, 52, 0.7, 16, 7, region, root);
}

export function createSentinel(id: string, x: number, z: number, region = 'lake'): Foe {
  const root = new THREE.Group();
  const ice = std(0x9ec8e6, { roughness: 0.25, metalness: 0.35, emissive: 0x1a3a58, emissiveIntensity: 0.25 });
  const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), ice);
  body.position.y = 1.15;
  body.scale.set(0.8, 1.3, 0.8);
  const head = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), ice);
  head.position.y = 1.95;
  root.add(body, head);
  return base(id, 'sentinel', '寒冰哨卫', x, z, 68, 0.65, 20, 9, region, root);
}

export function createBear(id: string, x: number, z: number, region = 'lake'): Foe {
  const root = new THREE.Group();
  const fur = std(0xc9d4e4, { roughness: 0.8 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.55, 0.9, 4, 6), fur);
  body.rotation.z = Math.PI / 2;
  body.position.y = 0.7;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 7, 6), fur);
  head.position.set(0, 0.85, 0.7);
  root.add(body, head);
  return base(id, 'bear', '雪原巨熊', x, z, 128, 1.05, 32, 15, region, root);
}

export function createOwl(id: string, x: number, z: number, region = 'forest'): Foe {
  const root = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.38, 8, 6), std(0x3a3450));
  body.position.y = 1.8;
  const wingL = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.35), std(0x5a4a78, { side: THREE.DoubleSide }));
  const wingR = wingL.clone();
  wingL.position.set(-0.55, 1.8, 0);
  wingR.position.set(0.55, 1.8, 0);
  root.add(body, wingL, wingR);
  const foe = base(id, 'owl', '月蚀夜枭', x, z, 60, 0.6, 22, 10, region, root);
  foe.y = 1.6;
  return foe;
}

export function createSummoner(id: string, x: number, z: number, region = 'forest'): Foe {
  const root = new THREE.Group();
  const robe = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.6, 7), std(0x2a2438, { emissive: 0x3a2060, emissiveIntensity: 0.3 }));
  robe.position.y = 0.9;
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.24, 7, 6), std(0x1a1428));
  hood.position.y = 1.75;
  root.add(robe, hood);
  return base(id, 'summoner', '暗影唤灵师', x, z, 76, 0.6, 26, 13, region, root);
}

export function createShield(id: string, x: number, z: number, region = 'temple'): Foe {
  const root = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.8, 4, 6), std(0x8aa0b4, { metalness: 0.4 }));
  body.position.y = 0.9;
  const shield = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.1, 0.12), std(0xb7d4ea, { metalness: 0.5, roughness: 0.25 }));
  shield.position.set(0, 0.95, 0.45);
  shield.name = 'shield';
  root.add(body, shield);
  return base(id, 'shield', '冰晶盾卫', x, z, 118, 0.75, 30, 14, region, root);
}

export function createAssassin(id: string, x: number, z: number, region = 'forest'): Foe {
  const root = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.7, 4, 6), std(0x2c2438));
  body.position.y = 0.8;
  const hood = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.4, 6), std(0x1a1424));
  hood.position.y = 1.4;
  root.add(body, hood);
  return base(id, 'assassin', '蚀羽刺客', x, z, 64, 0.5, 24, 12, region, root);
}

export function createGargoyle(id: string, x: number, z: number, region = 'temple'): Foe {
  const root = new THREE.Group();
  const stone = std(0x7a8494, { roughness: 0.7 });
  const body = new THREE.Mesh(new THREE.DodecahedronGeometry(0.7, 0), stone);
  body.position.y = 1.1;
  const wing = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 0.5), stone);
  wing.position.y = 1.4;
  root.add(body, wing);
  return base(id, 'gargoyle', '沉没石像鬼', x, z, 172, 0.95, 38, 18, region, root);
}

export function createWisp(id: string, x: number, z: number, region = 'forest'): Foe {
  const root = new THREE.Group();
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), std(0xb9a0ff, { emissive: 0x8a6cff, emissiveIntensity: 1.2, transparent: true, opacity: 0.85 }));
  orb.position.y = 1.1;
  root.add(orb);
  return base(id, 'wisp', '蚀影游灵', x, z, 22, 0.4, 6, 2, region, root);
}

export function createBoss1(x: number, z: number): Foe {
  const root = new THREE.Group();
  const ice = std(0x7ea8c8, { roughness: 0.3, metalness: 0.4, emissive: 0x16324c, emissiveIntensity: 0.3 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.7, 1.1, 4, 8), ice);
  body.position.y = 1.35;
  const crown = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.55, 6), std(0xd7ecff, { emissive: 0x6aa0d8, emissiveIntensity: 0.6 }));
  crown.position.y = 2.7;
  root.add(body, crown);
  root.scale.setScalar(1.15);
  return base('boss-frostcrown', 'boss1', '冰冠守卫·霜穹', x, z, 540, 1.35, 210, 96, 'lake', root);
}

export function createBoss2(x: number, z: number): Foe {
  const root = new THREE.Group();
  const body = new THREE.Mesh(new THREE.ConeGeometry(0.7, 2.2, 7), std(0x3a2a55, { emissive: 0x4a2870, emissiveIntensity: 0.35 }));
  body.position.y = 1.3;
  const wing = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.8), std(0x6a4a88, { side: THREE.DoubleSide }));
  wing.position.y = 1.6;
  root.add(body, wing);
  return base('boss-youling', 'boss2', '蚀羽林主·幽翎', x, z, 760, 1.4, 300, 128, 'forest', root);
}

export function createBoss3(x: number, z: number): Foe {
  const root = new THREE.Group();
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 0), std(0x2a1838, { emissive: 0xff6a88, emissiveIntensity: 0.7 }));
  core.position.y = 1.8;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.08, 6, 20), std(0xf0d0ff, { emissive: 0xaa88ff, emissiveIntensity: 0.8 }));
  ring.position.y = 1.8;
  ring.rotation.x = Math.PI / 2;
  root.add(core, ring);
  return base('boss-arbiter', 'boss3', '月蚀之核·暗月仲裁者', x, z, 1080, 1.6, 540, 196, 'arena', root);
}

export function makeTelegraph(kind: 'ring' | 'line' | 'circle', color = 0x7ec8ff): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide });
  let mesh: THREE.Mesh;
  if (kind === 'line') mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 8), mat);
  else if (kind === 'circle') mesh = new THREE.Mesh(new THREE.RingGeometry(0.2, 1.6, 20), mat);
  else mesh = new THREE.Mesh(new THREE.RingGeometry(0.4, 3.4, 24), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.06;
  const fill = new THREE.Mesh(
    kind === 'line' ? new THREE.PlaneGeometry(1.15, 7.4) : new THREE.CircleGeometry(kind === 'circle' ? 1.45 : 3.1, 24),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide }),
  );
  fill.name = 'fill';
  fill.rotation.x = -Math.PI / 2;
  fill.position.y = 0.01;
  fill.scale.set(kind === 'line' ? 1 : 0.15, kind === 'line' ? 0.08 : 0.15, 1);
  mesh.add(fill);
  return mesh;
}

export function setTelegraphFill(mesh: THREE.Mesh, progress: number): void {
  const fill = mesh.getObjectByName('fill') as THREE.Mesh | undefined;
  if (!fill) return;
  const t = Math.max(0.08, Math.min(1, progress));
  if (fill.geometry.type === 'PlaneGeometry') fill.scale.set(1, t, 1);
  else fill.scale.setScalar(t);
  (fill.material as THREE.MeshBasicMaterial).opacity = 0.22 + t * 0.4;
}

export function isBoss(kind: FoeKind): boolean {
  return kind === 'boss1' || kind === 'boss2' || kind === 'boss3';
}
