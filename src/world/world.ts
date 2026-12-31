import * as THREE from 'three';
import { hash2 } from '../core/math';
import { FEATHERS, LIGHTHOUSES, NPCS, regionAt, type RegionId } from '../content/data';
import type { Quality } from '../core/settings';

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
  mesh: THREE.Object3D;
  instance: number;
}

export interface DecorRef {
  object: THREE.Object3D;
  region: RegionId;
  x: number;
  z: number;
}

export interface WorldRefs {
  group: THREE.Group;
  obstacles: Obstacle[];
  lights: LightRef[];
  feathers: FeatherRef[];
  portal: THREE.Group;
  decor: DecorRef[];
  accentLights: THREE.PointLight[];
  featherMesh: THREE.InstancedMesh;
}

const dummy = new THREE.Object3D();
const hiddenScale = new THREE.Matrix4().makeScale(0, 0, 0);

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
  shaft.userData.castShadow = true;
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

function setInstance(mesh: THREE.InstancedMesh, i: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, ry = 0): void {
  dummy.position.set(x, y, z);
  dummy.rotation.set(0, ry, 0);
  dummy.scale.set(sx, sy, sz);
  dummy.updateMatrix();
  mesh.setMatrixAt(i, dummy.matrix);
}

function finishInstances(mesh: THREE.InstancedMesh): void {
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
}

export function buildWorld(scene: THREE.Scene): WorldRefs {
  const group = new THREE.Group();
  const obstacles: Obstacle[] = [];
  const decor: DecorRef[] = [];
  const accentLights: THREE.PointLight[] = [];

  const ground = new THREE.Mesh(new THREE.CircleGeometry(220, 56), snowMat());
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  const pathMat = new THREE.MeshStandardMaterial({ color: 0x8b909a, roughness: 0.7 });
  const pathGeo = new THREE.PlaneGeometry(1, 1);
  const paths: [number, number, number, number][] = [
    [0, 16, 4.2, 34],
    [44, 86, 28, 4.2],
    [88, 128, 4.2, 28],
    [50, 176, 40, 4.2],
    [20, 214, 4.2, 28],
  ];
  const pathMesh = new THREE.InstancedMesh(pathGeo, pathMat, paths.length);
  pathMesh.receiveShadow = true;
  paths.forEach(([x, z, w, d], i) => {
    dummy.position.set(x, 0.02, z);
    dummy.rotation.set(-Math.PI / 2, 0, 0);
    dummy.scale.set(w, d, 1);
    dummy.updateMatrix();
    pathMesh.setMatrixAt(i, dummy.matrix);
  });
  finishInstances(pathMesh);
  group.add(pathMesh);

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

  const tentGeo = new THREE.ConeGeometry(1.5, 2.1, 5);
  const tentMat = new THREE.MeshStandardMaterial({ color: 0x6a5a78, roughness: 0.8 });
  const tents = new THREE.InstancedMesh(tentGeo, tentMat, 5);
  tents.castShadow = true;
  tents.userData.castShadow = true;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.4;
    const tx = Math.cos(a) * 9.5;
    const tz = Math.sin(a) * 8.2 - 1;
    setInstance(tents, i, tx, 1.05, tz, 1, 1, 1);
    obstacles.push({ x: tx, z: tz, r: 1.4 });
  }
  finishInstances(tents);
  group.add(tents);
  decor.push({ object: tents, region: 'camp', x: 0, z: 0 });

  const lights: LightRef[] = [];
  for (const lh of LIGHTHOUSES) {
    const built = makeLighthouse(lh.x, lh.z, lh.id === 1);
    group.add(built.root);
    obstacles.push({ x: lh.x, z: lh.z, r: 1.4 });
    lights.push({ id: lh.id, x: lh.x, z: lh.z, light: built.light, beam: built.beam, lit: lh.id === 1 });
    accentLights.push(built.light);
  }

  const iceSlots: { x: number; z: number; h: number; r: number }[] = [];
  for (let i = 0; i < 14; i++) {
    const a = hash2(i, 3) * Math.PI * 2;
    const r = 10 + hash2(i, 9) * 20;
    const x = Math.cos(a) * r;
    const z = 70 + Math.sin(a) * r * 0.85;
    if (Math.hypot(x, z - 82) < 8) continue;
    iceSlots.push({ x, z, h: 2.2 + hash2(i, 4) * 3.4, r: 0.45 + hash2(i, 2) * 0.4 });
  }
  const iceGeo = new THREE.CylinderGeometry(1, 1.35, 1, 6);
  const iceMat = new THREE.MeshStandardMaterial({ color: 0xb7d4ea, roughness: 0.28, metalness: 0.25, emissive: 0x1a3048, emissiveIntensity: 0.2 });
  const iceMesh = new THREE.InstancedMesh(iceGeo, iceMat, iceSlots.length);
  iceMesh.castShadow = true;
  iceMesh.userData.castShadow = true;
  iceSlots.forEach((p, i) => {
    setInstance(iceMesh, i, p.x, p.h / 2, p.z, p.r, p.h, p.r);
    obstacles.push({ x: p.x, z: p.z, r: 0.9 });
  });
  finishInstances(iceMesh);
  group.add(iceMesh);
  decor.push({ object: iceMesh, region: 'lake', x: 0, z: 70 });

  const pineSlots: { x: number; z: number }[] = [];
  for (let i = 0; i < 36; i++) {
    const x = 62 + hash2(i, 31) * 56;
    const z = 58 + hash2(i, 37) * 64;
    if (Math.hypot(x - 96, z - 100) < 8 || Math.hypot(x - 108, z - 78) < 5) continue;
    pineSlots.push({ x, z });
    obstacles.push({ x, z, r: 0.75 });
  }
  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.24, 2.2, 5);
  const crownGeo = new THREE.ConeGeometry(1.7, 4.6, 6);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3a2c24 });
  const crownMat = new THREE.MeshStandardMaterial({ color: 0x243848, roughness: 0.85 });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, pineSlots.length);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, pineSlots.length);
  crowns.castShadow = true;
  crowns.userData.castShadow = true;
  pineSlots.forEach((p, i) => {
    setInstance(trunks, i, p.x, 1.1, p.z, 1, 1, 1);
    setInstance(crowns, i, p.x, 4.2, p.z, 1, 1, 1);
  });
  finishInstances(trunks);
  finishInstances(crowns);
  group.add(trunks, crowns);
  decor.push({ object: trunks, region: 'forest', x: 90, z: 90 }, { object: crowns, region: 'forest', x: 90, z: 90 });

  const rockGeo = new THREE.DodecahedronGeometry(0.55, 0);
  const rockMat = stoneMat(0x7a8494);
  const makeRocks = (count: number, region: RegionId, ox: number, oz: number, sx: number, sz: number, seed: number) => {
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, count);
    rocks.castShadow = true;
    rocks.userData.castShadow = true;
    for (let i = 0; i < count; i++) {
      const x = ox + hash2(i, seed) * sx;
      const z = oz + hash2(i, seed + 6) * sz;
      const s = 0.7 + hash2(i, seed + 12) * 0.8;
      setInstance(rocks, i, x, 0.28 * s, z, s, s * 0.7, s, hash2(i, seed + 18) * Math.PI);
    }
    finishInstances(rocks);
    group.add(rocks);
    decor.push({ object: rocks, region, x: ox + sx * 0.5, z: oz + sz * 0.5 });
  };
  makeRocks(9, 'lake', -16, 52, 28, 28, 11);
  makeRocks(9, 'temple', 70, 150, 36, 28, 13);

  const templeSlots: { x: number; z: number; h: number }[] = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    templeSlots.push({ x: 86 + Math.cos(a) * 18, z: 168 + Math.sin(a) * 16, h: 3.2 + (i % 3) });
    obstacles.push({ x: templeSlots[i].x, z: templeSlots[i].z, r: 0.7 });
  }
  const pillarGeo = new THREE.CylinderGeometry(0.4, 0.55, 1, 6);
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x8aa0b8, roughness: 0.4, emissive: 0x6a88c8, emissiveIntensity: 0.45 });
  const pillars = new THREE.InstancedMesh(pillarGeo, pillarMat, templeSlots.length);
  templeSlots.forEach((p, i) => setInstance(pillars, i, p.x, p.h / 2, p.z, 1, p.h, 1));
  finishInstances(pillars);
  group.add(pillars);
  decor.push({ object: pillars, region: 'temple', x: 86, z: 168 });

  const lanternGeo = new THREE.SphereGeometry(0.16, 8, 6);
  const lanternMat = new THREE.MeshStandardMaterial({ color: 0xdfe9ff, emissive: 0x9eb6ff, emissiveIntensity: 1.4 });
  const lanterns = new THREE.InstancedMesh(lanternGeo, lanternMat, 8);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    setInstance(lanterns, i, 86 + Math.cos(a) * 12, 2.4, 168 + Math.sin(a) * 11, 1, 1, 1);
  }
  finishInstances(lanterns);
  group.add(lanterns);
  decor.push({ object: lanterns, region: 'temple', x: 86, z: 168 });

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

  const seatGeo = new THREE.BoxGeometry(2.2, 1.1, 1.2);
  const seatMat = stoneMat(0x4a4458);
  const seats = new THREE.InstancedMesh(seatGeo, seatMat, 16);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const x = Math.cos(a) * 26;
    const z = 262 + Math.sin(a) * 26;
    dummy.position.set(x, 0.55, z);
    dummy.lookAt(0, 0.55, 262);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    seats.setMatrixAt(i, dummy.matrix);
  }
  finishInstances(seats);
  group.add(seats);
  decor.push({ object: seats, region: 'arena', x: 0, z: 262 });

  const feathers: FeatherRef[] = [];
  const featherGeo = new THREE.ConeGeometry(0.12, 0.55, 5);
  const featherMat = new THREE.MeshStandardMaterial({ color: 0xf4f0ff, emissive: 0xc9b6ff, emissiveIntensity: 1.1, roughness: 0.35 });
  const featherMesh = new THREE.InstancedMesh(featherGeo, featherMat, FEATHERS.length);
  FEATHERS.forEach((f, i) => {
    dummy.position.set(f.x, 0.7, f.z);
    dummy.rotation.set(0, 0, 0.6);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    featherMesh.setMatrixAt(i, dummy.matrix);
    const marker = new THREE.Object3D();
    marker.position.set(f.x, 0, f.z);
    feathers.push({ id: f.id, x: f.x, z: f.z, taken: false, mesh: marker, instance: i });
    decor.push({ object: marker, region: f.region, x: f.x, z: f.z });
  });
  finishInstances(featherMesh);
  group.add(featherMesh);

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
  return { group, obstacles, lights, feathers, portal, decor, accentLights, featherMesh };
}

export function tickFeathers(world: WorldRefs, time: number): void {
  for (const f of world.feathers) {
    if (f.taken) {
      world.featherMesh.setMatrixAt(f.instance, hiddenScale);
      continue;
    }
    dummy.position.set(f.x, 0.7 + Math.sin(time * 2 + f.id) * 0.08, f.z);
    dummy.rotation.set(0, time * 1.4 + f.id, 0.6);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    world.featherMesh.setMatrixAt(f.instance, dummy.matrix);
  }
  world.featherMesh.instanceMatrix.needsUpdate = true;
}

export function applyWorldQuality(world: WorldRefs, quality: Quality, px: number, pz: number, region: RegionId): void {
  const shadows = quality !== 'low';
  world.group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.userData.castShadow) mesh.castShadow = shadows;
  });
  for (const light of world.accentLights) {
    const ref = world.lights.find((l) => l.light === light);
    if (!ref) continue;
    if (quality === 'low' && !ref.lit) {
      light.visible = false;
      light.intensity = 0;
    } else {
      light.visible = true;
      light.intensity = ref.lit ? 16 : 2;
    }
  }
  const cull = quality === 'low';
  for (const d of world.decor) {
    if (!cull) {
      d.object.visible = true;
      continue;
    }
    const near = d.region === region || Math.hypot(d.x - px, d.z - pz) < 42;
    d.object.visible = near;
  }
  world.featherMesh.visible = true;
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
