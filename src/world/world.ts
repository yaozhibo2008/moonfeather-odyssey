import * as THREE from 'three';
import { hash2 } from '../core/math';
import { FEATHERS, LIGHTHOUSES, NPCS, regionAt, type RegionId } from '../content/data';

export interface Obstacle {
  x: number;
  z: number;
  r: number;
}

export interface LightRef {
  id: number;
  x: number;
  z: number;
  light: THREE.PointLight;
  beam: THREE.Mesh;
  lit: boolean;
}

export interface FeatherRef {
  id: number;
  x: number;
  z: number;
  taken: boolean;
  mesh: THREE.Group;
}

export interface WorldRefs {
  group: THREE.Group;
  obstacles: Obstacle[];
  lights: LightRef[];
  feathers: FeatherRef[];
  portal: THREE.Group;
}

function snowMat(color = 0xd9e4f2): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0.02 });
}

function stoneMat(color = 0x6d7380): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.78, metalness: 0.08 });
}

function makeLighthouse(x: number, z: number, lit: boolean): { root: THREE.Group; light: THREE.PointLight; beam: THREE.Mesh } {
  const root = new THREE.Group();
  root.position.set(x, 0, z);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.15, 6.4, 8), stoneMat());
  shaft.position.y = 3.2;
  shaft.castShadow = true;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(1.25, 1.4, 8), new THREE.MeshStandardMaterial({ color: 0xcfd8ea, roughness: 0.4, metalness: 0.2 }));
  cap.position.y = 7.1;
  const lamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.38, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xdfe9ff, emissive: lit ? 0x9eb6ff : 0x223044, emissiveIntensity: lit ? 2.4 : 0.2 }),
  );
  lamp.position.y = 6.15;
  lamp.name = 'lamp';
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 1.6, 14, 10, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xb9ccff, transparent: true, opacity: lit ? 0.18 : 0.03, side: THREE.DoubleSide, depthWrite: false }),
  );
  beam.position.y = 13;
  const light = new THREE.PointLight(0xb9ccff, lit ? 16 : 2, 22, 2);
  light.position.y = 6.2;
  root.add(shaft, cap, lamp, beam, light);
  return { root, light, beam };
}

function addPine(group: THREE.Group, obstacles: Obstacle[], x: number, z: number, tall = false): void {
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, tall ? 2.2 : 1.4, 5), new THREE.MeshStandardMaterial({ color: 0x3a2c24 }));
  trunk.position.set(x, tall ? 1.1 : 0.7, z);
  const crown = new THREE.Mesh(
    new THREE.ConeGeometry(tall ? 1.7 : 1.3, tall ? 4.6 : 3.4, 6),
    new THREE.MeshStandardMaterial({ color: tall ? 0x243848 : 0x2c4450, roughness: 0.85 }),
  );
  crown.position.set(x, tall ? 4.2 : 2.8, z);
  crown.castShadow = true;
  group.add(trunk, crown);
  obstacles.push({ x, z, r: 0.75 });
}

export function buildWorld(scene: THREE.Scene): WorldRefs {
  const group = new THREE.Group();
  const obstacles: Obstacle[] = [];

  const ground = new THREE.Mesh(new THREE.CircleGeometry(220, 56), snowMat());
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  const pathMat = new THREE.MeshStandardMaterial({ color: 0x8b909a, roughness: 0.7 });
  const paths: [number, number, number, number][] = [
    [0, 16, 4.2, 34],
    [44, 86, 28, 4.2],
    [88, 128, 4.2, 28],
    [50, 176, 40, 4.2],
    [20, 214, 4.2, 28],
  ];
  for (const [x, z, w, d] of paths) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), pathMat);
    p.rotation.x = -Math.PI / 2;
    p.position.set(x, 0.02, z);
    group.add(p);
  }

  const ice = new THREE.Mesh(
    new THREE.CircleGeometry(34, 40),
    new THREE.MeshStandardMaterial({ color: 0x9ec4de, roughness: 0.12, metalness: 0.72, transparent: true, opacity: 0.92 }),
  );
  ice.rotation.x = -Math.PI / 2;
  ice.position.set(0, 0.03, 70);
  group.add(ice);

  const forestFloor = new THREE.Mesh(new THREE.CircleGeometry(38, 28), snowMat(0xc5d4c8));
  forestFloor.rotation.x = -Math.PI / 2;
  forestFloor.position.set(90, 0.015, 90);
  group.add(forestFloor);

  const templeFloor = new THREE.Mesh(
    new THREE.CircleGeometry(32, 24),
    new THREE.MeshStandardMaterial({ color: 0x6d7c8c, roughness: 0.55, metalness: 0.15 }),
  );
  templeFloor.rotation.x = -Math.PI / 2;
  templeFloor.position.set(86, 0.02, 168);
  group.add(templeFloor);

  const arena = new THREE.Mesh(
    new THREE.RingGeometry(8, 28, 32),
    new THREE.MeshStandardMaterial({ color: 0x3a3348, roughness: 0.45, metalness: 0.2 }),
  );
  arena.rotation.x = -Math.PI / 2;
  arena.position.set(0, 0.03, 262);
  group.add(arena);

  const campfire = new THREE.Group();
  campfire.position.set(1.6, 0, 1.2);
  const logs = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 0.28, 7), new THREE.MeshStandardMaterial({ color: 0x4a3428, roughness: 0.9 }));
  logs.position.y = 0.14;
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.8, 6), new THREE.MeshStandardMaterial({ color: 0xffb15a, emissive: 0xff7a2a, emissiveIntensity: 2.2 }));
  flame.position.y = 0.7;
  const fireLight = new THREE.PointLight(0xffa45a, 14, 12, 2);
  fireLight.position.y = 1.1;
  campfire.add(logs, flame, fireLight);
  group.add(campfire);
  obstacles.push({ x: 1.6, z: 1.2, r: 0.8 });

  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.4;
    const tx = Math.cos(a) * 9.5;
    const tz = Math.sin(a) * 8.2 - 1;
    const tent = new THREE.Mesh(new THREE.ConeGeometry(1.5, 2.1, 5), new THREE.MeshStandardMaterial({ color: 0x6a5a78, roughness: 0.8 }));
    tent.position.set(tx, 1.05, tz);
    tent.castShadow = true;
    group.add(tent);
    obstacles.push({ x: tx, z: tz, r: 1.4 });
  }

  const lights: LightRef[] = [];
  for (const lh of LIGHTHOUSES) {
    const built = makeLighthouse(lh.x, lh.z, lh.id === 1);
    group.add(built.root);
    obstacles.push({ x: lh.x, z: lh.z, r: 1.4 });
    lights.push({ id: lh.id, x: lh.x, z: lh.z, light: built.light, beam: built.beam, lit: lh.id === 1 });
  }

  for (let i = 0; i < 14; i++) {
    const a = hash2(i, 3) * Math.PI * 2;
    const r = 10 + hash2(i, 9) * 20;
    const x = Math.cos(a) * r;
    const z = 70 + Math.sin(a) * r * 0.85;
    if (Math.hypot(x, z - 82) < 8) continue;
    const h = 2.2 + hash2(i, 4) * 3.4;
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45 + hash2(i, 2) * 0.4, 0.7, h, 6),
      new THREE.MeshStandardMaterial({ color: 0xb7d4ea, roughness: 0.28, metalness: 0.25, emissive: 0x1a3048, emissiveIntensity: 0.2 }),
    );
    pillar.position.set(x, h / 2, z);
    pillar.castShadow = true;
    group.add(pillar);
    obstacles.push({ x, z, r: 0.9 });
  }

  for (let i = 0; i < 36; i++) {
    const x = 62 + hash2(i, 31) * 56;
    const z = 58 + hash2(i, 37) * 64;
    if (Math.hypot(x - 96, z - 100) < 8 || Math.hypot(x - 108, z - 78) < 5) continue;
    addPine(group, obstacles, x, z, true);
  }

  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const x = 86 + Math.cos(a) * 18;
    const z = 168 + Math.sin(a) * 16;
    const h = 3.2 + (i % 3);
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.4, 0.55, h, 6),
      new THREE.MeshStandardMaterial({ color: 0x8aa0b8, roughness: 0.4, emissive: 0x6a88c8, emissiveIntensity: 0.45 }),
    );
    pillar.position.set(x, h / 2, z);
    group.add(pillar);
    obstacles.push({ x, z, r: 0.7 });
  }

  const portal = new THREE.Group();
  portal.position.set(112, 0, 188);
  const gateL = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.2, 0.4), stoneMat(0x8a93a4));
  const gateR = gateL.clone();
  gateL.position.set(-1.4, 2.1, 0);
  gateR.position.set(1.4, 2.1, 0);
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.4, 0.5), stoneMat(0x9aa6ba));
  lintel.position.y = 4.2;
  const veil = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 3.6),
    new THREE.MeshBasicMaterial({ color: 0x6a4cff, transparent: true, opacity: 0.28, side: THREE.DoubleSide }),
  );
  veil.position.y = 2;
  portal.add(gateL, gateR, lintel, veil);
  group.add(portal);
  obstacles.push({ x: 110.4, z: 188, r: 0.5 }, { x: 113.6, z: 188, r: 0.5 });

  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const x = Math.cos(a) * 26;
    const z = 262 + Math.sin(a) * 26;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.1, 1.2), stoneMat(0x4a4458));
    seat.position.set(x, 0.55, z);
    seat.lookAt(0, 0.55, 262);
    group.add(seat);
  }

  const feathers: FeatherRef[] = [];
  const featherMat = new THREE.MeshStandardMaterial({ color: 0xf4f0ff, emissive: 0xc9b6ff, emissiveIntensity: 1.1, roughness: 0.35 });
  for (const f of FEATHERS) {
    const mesh = new THREE.Group();
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.55, 5), featherMat);
    blade.rotation.z = 0.6;
    blade.position.y = 0.7;
    mesh.add(blade);
    mesh.position.set(f.x, 0, f.z);
    group.add(mesh);
    feathers.push({ id: f.id, x: f.x, z: f.z, taken: false, mesh });
  }

  for (const npc of NPCS) {
    const g = new THREE.Group();
    g.position.set(npc.x, 0, npc.z);
    const robeColor = npc.role === 'smith' ? 0x6a4a38 : npc.role === 'shop' ? 0x6a3a58 : npc.role === 'scholar' ? 0x3a4a6a : 0x4d5870;
    const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 1.2, 7), new THREE.MeshStandardMaterial({ color: robeColor, roughness: 0.8 }));
    robe.position.y = 0.7;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshStandardMaterial({ color: 0xe6d2c4 }));
    head.position.y = 1.45;
    g.add(robe, head);
    g.name = npc.id;
    group.add(g);
  }

  const obelisk = new THREE.Group();
  obelisk.position.set(10, 0, 246);
  obelisk.name = 'obelisk';
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.7, 3.4, 0.7), stoneMat(0x3a3048));
  shaft.position.y = 1.7;
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), new THREE.MeshStandardMaterial({ color: 0xffb0c8, emissive: 0xff6a88, emissiveIntensity: 1.2 }));
  gem.position.y = 3.6;
  obelisk.add(shaft, gem);
  group.add(obelisk);
  obstacles.push({ x: 10, z: 246, r: 0.8 });

  scene.add(group);
  return { group, obstacles, lights, feathers, portal };
}

export function setLighthouseLit(world: WorldRefs, id: number, lit: boolean): void {
  const lh = world.lights.find((l) => l.id === id);
  if (!lh) return;
  lh.lit = lit;
  lh.light.intensity = lit ? 16 : 2;
  (lh.beam.material as THREE.MeshBasicMaterial).opacity = lit ? 0.18 : 0.03;
  const lamp = lh.light.parent?.getObjectByName('lamp') as THREE.Mesh | undefined;
  if (lamp) {
    const mat = lamp.material as THREE.MeshStandardMaterial;
    mat.emissiveIntensity = lit ? 2.4 : 0.2;
    mat.emissive.set(lit ? 0x9eb6ff : 0x223044);
  }
}

export function collide(x: number, z: number, r: number, obstacles: Obstacle[]): { x: number; z: number } {
  let px = Math.max(-50, Math.min(140, x));
  let pz = Math.max(-24, Math.min(300, z));
  if (pz > 24 && pz < 36 && px < 40) px = Math.max(-7.5, Math.min(7.5, px));
  for (const o of obstacles) {
    const dx = px - o.x;
    const dz = pz - o.z;
    const d = Math.hypot(dx, dz);
    const min = r + o.r;
    if (d < min && d > 0.0001) {
      const k = (min - d) / d;
      px += dx * k;
      pz += dz * k;
    }
  }
  return { x: px, z: pz };
}

export function biomeFog(region: RegionId): { color: number; density: number } {
  if (region === 'dungeon') return { color: 0x101624, density: 0.034 };
  if (region === 'lake') return { color: 0x1a3048, density: 0.02 };
  if (region === 'forest') return { color: 0x1a2830, density: 0.028 };
  if (region === 'temple') return { color: 0x1c2438, density: 0.03 };
  if (region === 'arena') return { color: 0x1a1024, density: 0.018 };
  return { color: 0x121a2c, density: 0.02 };
}

export { regionAt };
