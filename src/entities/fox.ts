import * as THREE from 'three';

export interface FoxRig {
  root: THREE.Group;
  tail: THREE.Group;
  legs: THREE.Mesh[];
}

export function createMoonFox(): FoxRig {
  const root = new THREE.Group();
  const fur = new THREE.MeshStandardMaterial({ color: 0xe8eef8, roughness: 0.55, metalness: 0.05 });
  const glow = new THREE.MeshStandardMaterial({ color: 0xc9d8ff, emissive: 0x8ab4ff, emissiveIntensity: 0.7, roughness: 0.35 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.38, 4, 6), fur);
  body.rotation.z = Math.PI / 2;
  body.position.y = 0.32;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), fur);
  head.position.set(0, 0.4, 0.28);
  const earL = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 5), glow);
  const earR = earL.clone();
  earL.position.set(-0.07, 0.54, 0.26);
  earR.position.set(0.07, 0.54, 0.26);
  const tail = new THREE.Group();
  tail.position.set(0, 0.34, -0.28);
  for (let i = 0; i < 4; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.1 - i * 0.012, 6, 5), glow);
    puff.position.set(0, 0.02 * i, -0.1 * i);
    tail.add(puff);
  }
  const legs: THREE.Mesh[] = [];
  for (const sx of [-0.08, 0.08]) {
    for (const sz of [-0.12, 0.14]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.2, 5), fur);
      leg.position.set(sx, 0.1, sz);
      legs.push(leg);
      root.add(leg);
    }
  }
  root.add(body, head, earL, earR, tail);
  return { root, tail, legs };
}

export function animateFox(rig: FoxRig, t: number, moving: boolean, hop: number): void {
  rig.tail.rotation.y = Math.sin(t * 3.2) * 0.45;
  rig.tail.rotation.x = -0.3 + Math.sin(t * 2.4) * 0.12;
  const swing = moving ? Math.sin(t * 10) * 0.35 : Math.sin(t * 2) * 0.05;
  rig.legs.forEach((leg, i) => {
    leg.rotation.x = (i % 2 === 0 ? swing : -swing);
  });
  rig.root.position.y = hop > 0 ? Math.sin(hop * Math.PI) * 0.35 : 0;
}
