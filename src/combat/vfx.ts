import * as THREE from 'three';
import { particleBudget, type Quality } from '../core/settings';

interface Spark {
  mesh: THREE.Mesh;
  life: number;
  vx: number;
  vy: number;
  vz: number;
}

export class Vfx {
  readonly group = new THREE.Group();
  private sparks: Spark[] = [];
  private slashes: { mesh: THREE.Mesh; life: number }[] = [];
  private after: { mesh: THREE.Mesh; life: number }[] = [];
  quality: Quality;

  constructor(quality: Quality) {
    this.quality = quality;
    const geo = new THREE.SphereGeometry(0.06, 5, 4);
    const mat = new THREE.MeshBasicMaterial({ color: 0xdce8ff });
    for (let i = 0; i < 180; i++) {
      const mesh = new THREE.Mesh(geo, mat.clone());
      mesh.visible = false;
      this.group.add(mesh);
      this.sparks.push({ mesh, life: 0, vx: 0, vy: 0, vz: 0 });
    }
  }

  setQuality(q: Quality): void {
    this.quality = q;
  }

  burst(x: number, y: number, z: number, color: number, n = 10): void {
    const budget = particleBudget(this.quality);
    let spawned = 0;
    for (const s of this.sparks) {
      if (s.life > 0) continue;
      s.life = 0.28 + Math.random() * 0.18;
      s.mesh.visible = true;
      s.mesh.position.set(x, y, z);
      (s.mesh.material as THREE.MeshBasicMaterial).color.set(color);
      s.vx = (Math.random() - 0.5) * 6;
      s.vy = 1 + Math.random() * 3;
      s.vz = (Math.random() - 0.5) * 6;
      spawned++;
      if (spawned >= Math.min(n, budget)) break;
    }
  }

  slash(x: number, y: number, z: number, yaw: number, heavy = false, combo = 1): void {
    const radius = heavy ? 1.28 : combo >= 3 ? 1.12 : combo === 2 ? 0.98 : 0.78;
    const arc = heavy ? Math.PI * 1.15 : combo >= 3 ? Math.PI * 1.05 : combo === 2 ? Math.PI * 0.95 : Math.PI * 0.72;
    const mesh = new THREE.Mesh(
      new THREE.TorusGeometry(radius, heavy || combo >= 3 ? 0.06 : 0.04, 6, 18, arc),
      new THREE.MeshBasicMaterial({ color: heavy ? 0xb9ccff : combo >= 3 ? 0xf4f7ff : 0xe8f0ff, transparent: true, opacity: 0.92, side: THREE.DoubleSide }),
    );
    mesh.position.set(x, y, z);
    mesh.rotation.set(combo === 2 ? -0.2 : 0.45, yaw, combo === 2 ? -0.8 : 0.55);
    this.group.add(mesh);
    this.slashes.push({ mesh, life: heavy || combo >= 3 ? 0.24 : 0.16 });
  }

  lunarFlash(x: number, z: number): void {
    this.burst(x, 1.1, z, 0xf4f7ff, 14);
    this.burst(x, 1.4, z, 0xb9ccff, 8);
  }

  afterimage(src: THREE.Object3D): void {
    if (this.quality === 'low') return;
    const mesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.28, 0.9, 3, 6),
      new THREE.MeshBasicMaterial({ color: 0xc5d4ff, transparent: true, opacity: 0.35, depthWrite: false }),
    );
    mesh.position.copy(src.position);
    mesh.position.y += 0.9;
    mesh.rotation.copy(src.rotation);
    this.group.add(mesh);
    this.after.push({ mesh, life: 0.22 });
  }

  update(dt: number): void {
    for (const s of this.sparks) {
      if (s.life <= 0) continue;
      s.life -= dt;
      s.mesh.position.x += s.vx * dt;
      s.mesh.position.y += s.vy * dt;
      s.mesh.position.z += s.vz * dt;
      s.vy -= 8 * dt;
      if (s.life <= 0) s.mesh.visible = false;
    }
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const s = this.slashes[i];
      s.life -= dt;
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, s.life * 5);
      s.mesh.scale.multiplyScalar(1 + dt * 2);
      if (s.life <= 0) {
        this.group.remove(s.mesh);
        s.mesh.geometry.dispose();
        this.slashes.splice(i, 1);
      }
    }
    for (let i = this.after.length - 1; i >= 0; i--) {
      const a = this.after[i];
      a.life -= dt;
      (a.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, a.life * 1.4);
      if (a.life <= 0) {
        this.group.remove(a.mesh);
        a.mesh.geometry.dispose();
        this.after.splice(i, 1);
      }
    }
  }
}

export class DamageLayer {
  enabled = true;
  private root: HTMLElement;
  private items: { el: HTMLDivElement; life: number; x: number; y: number; z: number }[] = [];

  constructor(root: HTMLElement) {
    this.root = root;
  }

  spawn(x: number, y: number, z: number, text: string, crit = false, heal = false): void {
    if (!this.enabled) return;
    const el = document.createElement('div');
    el.className = heal ? 'dmg heal' : crit ? 'dmg crit' : 'dmg';
    el.textContent = text;
    this.root.appendChild(el);
    this.items.push({ el, life: 0.8, x, y, z });
  }

  update(dt: number, camera: THREE.Camera, w: number, h: number): void {
    const v = new THREE.Vector3();
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.life -= dt;
      it.y += dt * 1.1;
      v.set(it.x, it.y, it.z).project(camera);
      const sx = (v.x * 0.5 + 0.5) * w;
      const sy = (-v.y * 0.5 + 0.5) * h;
      it.el.style.transform = `translate(${sx}px, ${sy}px)`;
      it.el.style.opacity = String(Math.max(0, it.life / 0.8));
      if (it.life <= 0 || v.z > 1) {
        it.el.remove();
        this.items.splice(i, 1);
      }
    }
  }
}
