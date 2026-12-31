import * as THREE from 'three';
import { hash2 } from '../core/math';

export interface Obstacle {
  x: number;
  z: number;
  r: number;
}

export interface WorldRefs {
  group: THREE.Group;
  obstacles: Obstacle[];
  campLight: THREE.PointLight;
  lakeLight: THREE.PointLight;
  campBeam: THREE.Mesh;
  lakeBeam: THREE.Mesh;
  campLit: boolean;
  lakeLit: boolean;
}

function snowMat(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: 0xd9e4f2, roughness: 0.92, metalness: 0.02 });
}

function stoneMat(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: 0x6d7380, roughness: 0.78, metalness: 0.08 });
}

function makeLighthouse(x: number, z: number, lit: boolean): { root: THREE.Group; light: THREE.PointLight; beam: THREE.Mesh } {
  const root = new THREE.Group();
  root.position.set(x, 0, z);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.15, 6.4, 8), stoneMat());
  shaft.position.y = 3.2;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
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
  const light = new THREE.PointLight(0xb9ccff, lit ? 18 : 2, 22, 2);
  light.position.y = 6.2;
  root.add(shaft, cap, lamp, beam, light);
  return { root, light, beam };
}

export function buildWorld(scene: THREE.Scene): WorldRefs {
  const group = new THREE.Group();
  const obstacles: Obstacle[] = [];

  const ground = new THREE.Mesh(new THREE.CircleGeometry(130, 48), snowMat());
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  const path = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 34), new THREE.MeshStandardMaterial({ color: 0x8b909a, roughness: 0.7 }));
  path.rotation.x = -Math.PI / 2;
  path.position.set(0, 0.02, 16);
  path.receiveShadow = true;
  group.add(path);

  const ice = new THREE.Mesh(
    new THREE.CircleGeometry(34, 40),
    new THREE.MeshStandardMaterial({
      color: 0x9ec4de,
      roughness: 0.12,
      metalness: 0.72,
      transparent: true,
      opacity: 0.92,
    }),
  );
  ice.rotation.x = -Math.PI / 2;
  ice.position.set(0, 0.03, 70);
  ice.receiveShadow = true;
  group.add(ice);

  const campfire = new THREE.Group();
  campfire.position.set(1.6, 0, 1.2);
  const logs = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 0.28, 7), new THREE.MeshStandardMaterial({ color: 0x4a3428, roughness: 0.9 }));
  logs.position.y = 0.14;
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.28, 0.8, 6),
    new THREE.MeshStandardMaterial({ color: 0xffb15a, emissive: 0xff7a2a, emissiveIntensity: 2.2 }),
  );
  flame.position.y = 0.7;
  flame.name = 'flame';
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

  const lanternMat = new THREE.MeshStandardMaterial({ color: 0xffe2b0, emissive: 0xffc27a, emissiveIntensity: 1.6 });
  for (const [lx, lz] of [[-3.2, 6], [3.4, 8], [0.2, 14], [-1.5, 22]] as const) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.2, 6), stoneMat());
    pole.position.set(lx, 1.1, lz);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), lanternMat);
    lamp.position.set(lx, 2.25, lz);
    group.add(pole, lamp);
  }

  const campLh = makeLighthouse(8.5, -6.5, true);
  group.add(campLh.root);
  obstacles.push({ x: 8.5, z: -6.5, r: 1.4 });

  const lakeLh = makeLighthouse(-16, 58, false);
  group.add(lakeLh.root);
  obstacles.push({ x: -16, z: 58, r: 1.4 });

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

  for (let i = 0; i < 18; i++) {
    const x = (hash2(i, 11) - 0.5) * 70;
    const z = (hash2(i, 17) - 0.5) * 40 + (i > 8 ? 70 : 0);
    const drift = new THREE.Mesh(new THREE.SphereGeometry(1.1 + hash2(i, 5), 7, 5), snowMat());
    drift.scale.set(1.6, 0.45, 1.3);
    drift.position.set(x, 0.2, z);
    drift.receiveShadow = true;
    group.add(drift);
  }

  const pineMat = new THREE.MeshStandardMaterial({ color: 0x2c4450, roughness: 0.85 });
  for (let i = 0; i < 28; i++) {
    const x = (hash2(i, 21) - 0.5) * 90;
    const z = hash2(i, 23) * 120 - 20;
    if (Math.hypot(x, z) < 16 || (Math.abs(x) < 8 && z > 20 && z < 40) || Math.hypot(x, z - 70) < 30) continue;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.4, 5), new THREE.MeshStandardMaterial({ color: 0x3a2c24 }));
    trunk.position.set(x, 0.7, z);
    const crown = new THREE.Mesh(new THREE.ConeGeometry(1.3, 3.4, 6), pineMat);
    crown.position.set(x, 2.8, z);
    crown.castShadow = true;
    group.add(trunk, crown);
    obstacles.push({ x, z, r: 0.7 });
  }

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(33.2, 0.55, 6, 40),
    new THREE.MeshStandardMaterial({ color: 0xc5d8ea, roughness: 0.5 }),
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.set(0, 0.2, 70);
  group.add(rim);

  scene.add(group);
  return {
    group,
    obstacles,
    campLight: campLh.light,
    lakeLight: lakeLh.light,
    campBeam: campLh.beam,
    lakeBeam: lakeLh.beam,
    campLit: true,
    lakeLit: false,
  };
}

export function setLighthouse(world: WorldRefs, which: 'camp' | 'lake', lit: boolean): void {
  const light = which === 'camp' ? world.campLight : world.lakeLight;
  const beam = which === 'camp' ? world.campBeam : world.lakeBeam;
  const root = light.parent!;
  const lamp = root.getObjectByName('lamp') as THREE.Mesh;
  const mat = lamp.material as THREE.MeshStandardMaterial;
  light.intensity = lit ? 18 : 2;
  (beam.material as THREE.MeshBasicMaterial).opacity = lit ? 0.18 : 0.03;
  mat.emissiveIntensity = lit ? 2.4 : 0.2;
  mat.emissive.set(lit ? 0x9eb6ff : 0x223044);
  if (which === 'camp') world.campLit = lit;
  else world.lakeLit = lit;
}

export function regionAt(z: number): 'camp' | 'lake' {
  return z < 32 ? 'camp' : 'lake';
}

export function collide(x: number, z: number, r: number, obstacles: Obstacle[]): { x: number; z: number } {
  let px = x;
  let pz = z;
  px = Math.max(-48, Math.min(48, px));
  pz = Math.max(-24, Math.min(108, pz));
  if (pz > 24 && pz < 36) px = Math.max(-7.5, Math.min(7.5, px));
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
