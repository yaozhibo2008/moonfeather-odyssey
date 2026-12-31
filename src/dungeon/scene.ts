import * as THREE from 'three';
import type { DungeonPlan } from './generate';

export interface DungeonScene {
  group: THREE.Group;
  chest: THREE.Group;
  exit: THREE.Group;
}

export function buildDungeonScene(plan: DungeonPlan): DungeonScene {
  const group = new THREE.Group();
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x6d7c94, roughness: 0.62, metalness: 0.12 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x4a5870, roughness: 0.7, metalness: 0.08 });
  const runeMat = new THREE.MeshStandardMaterial({ color: 0x9eb6ff, emissive: 0x6a88ff, emissiveIntensity: 0.8, roughness: 0.3 });

  const addFloor = (x: number, z: number, hw: number, hd: number, color?: number) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, 0.2, hd * 2), color ? floorMat.clone() : floorMat);
    if (color) (mesh.material as THREE.MeshStandardMaterial).color.set(color);
    mesh.position.set(x, -0.05, z);
    mesh.receiveShadow = true;
    group.add(mesh);
  };

  const runeGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.12, 8);
  const runes = new THREE.InstancedMesh(runeGeo, runeMat, plan.rooms.length);
  const dummy = new THREE.Object3D();

  for (const room of plan.rooms) {
    const tint = room.role === 'treasure' ? 0x8a7344 : room.role === 'elite' ? 0x6a4868 : room.role === 'exit' ? 0x5a6e94 : 0x6d7c94;
    addFloor(room.x, room.z, room.hw, room.hd, tint);
    const wallH = 1.7;
    const gaps = plan.links.filter((l) => l.a === room.id || l.b === room.id);
    const sides: { x: number; z: number; w: number; d: number; axis: 'x' | 'z' }[] = [
      { x: room.x, z: room.z - room.hd, w: room.hw * 2, d: 0.35, axis: 'x' },
      { x: room.x, z: room.z + room.hd, w: room.hw * 2, d: 0.35, axis: 'x' },
      { x: room.x - room.hw, z: room.z, w: 0.35, d: room.hd * 2, axis: 'z' },
      { x: room.x + room.hw, z: room.z, w: 0.35, d: room.hd * 2, axis: 'z' },
    ];
    for (const side of sides) {
      const open = gaps.some((g) => Math.abs(g.x - side.x) < 3.2 || Math.abs(g.z - side.z) < 3.2);
      if (open && side.axis === 'x') {
        for (const ox of [-room.hw * 0.62, room.hw * 0.62]) {
          const wall = new THREE.Mesh(new THREE.BoxGeometry(room.hw * 0.7, wallH, side.d), wallMat);
          wall.position.set(room.x + ox, wallH / 2, side.z);
          group.add(wall);
        }
      } else if (open) {
        for (const oz of [-room.hd * 0.62, room.hd * 0.62]) {
          const wall = new THREE.Mesh(new THREE.BoxGeometry(side.w, wallH, room.hd * 0.7), wallMat);
          wall.position.set(side.x, wallH / 2, room.z + oz);
          group.add(wall);
        }
      } else {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(side.w, wallH, side.d), wallMat);
        wall.position.set(side.x, wallH / 2, side.z);
        group.add(wall);
      }
    }
    dummy.position.set(room.x, 0.08, room.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    runes.setMatrixAt(plan.rooms.indexOf(room), dummy.matrix);
  }
  runes.instanceMatrix.needsUpdate = true;
  runes.computeBoundingSphere();
  group.add(runes);

  for (const link of plan.links) addFloor(link.x, link.z, link.hw, link.hd, 0x5c6c84);

  const chest = new THREE.Group();
  chest.position.set(plan.chest.x, 0, plan.chest.z);
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.7, 0.8), new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 0.45, roughness: 0.35, emissive: 0x6a4a10, emissiveIntensity: 0.4 }));
  box.position.y = 0.4;
  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.18, 0.84), new THREE.MeshStandardMaterial({ color: 0xe0c070, metalness: 0.5, roughness: 0.3 }));
  lid.position.y = 0.82;
  chest.add(box, lid);
  group.add(chest);

  const exit = new THREE.Group();
  exit.position.set(plan.exit.x, 0, plan.exit.z);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.12, 8, 20), new THREE.MeshStandardMaterial({ color: 0xdfe9ff, emissive: 0x9eb6ff, emissiveIntensity: 1.4 }));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 1.4;
  const veil = new THREE.Mesh(new THREE.CircleGeometry(1.15, 16), new THREE.MeshBasicMaterial({ color: 0xb9ccff, transparent: true, opacity: 0.35, side: THREE.DoubleSide }));
  veil.position.y = 1.4;
  exit.add(ring, veil);
  group.add(exit);

  const light = new THREE.PointLight(0xd6e4ff, 22, 48, 2);
  light.position.set(plan.start.x, 6, plan.start.z);
  group.add(light);
  for (const room of plan.rooms) {
    const lamp = new THREE.PointLight(0xb9ccff, 8, 18, 2);
    lamp.position.set(room.x, 3.2, room.z);
    lamp.userData.accent = true;
    group.add(lamp);
  }

  return { group, chest, exit };
}
