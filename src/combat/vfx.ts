import * as THREE from 'three';
import { particleBudget, type Quality } from '../core/settings';

interface Spark {
  life: number;
  vx: number;
  vy: number;
  vz: number;
  x: number;
  y: number;
  z: number;
}

interface SlashSlot {
  mesh: THREE.Mesh;
  life: number;
}

interface AfterSlot {
  mesh: THREE.Mesh;
  life: number;
}

const SPARK_CAP = 180;
const SLASH_CAP = 10;
const AFTER_CAP = 8;
const dummy = new THREE.Object3D();
const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
const sparkColor = new THREE.Color();

export class Vfx {
  readonly group = new THREE.Group();
  quality: Quality;
  private sparks: Spark[] = [];
  private sparkMesh: THREE.InstancedMesh;
  private slashes: SlashSlot[] = [];
  private slashGeos: THREE.TorusGeometry[] = [];
  private after: AfterSlot[] = [];

  constructor(quality: Quality) {
    this.quality = quality;
    const geo = new THREE.SphereGeometry(0.06, 5, 4);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.sparkMesh = new THREE.InstancedMesh(geo, mat, SPARK_CAP);
    this.sparkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.sparkMesh.frustumCulled = false;
    for (let i = 0; i < SPARK_CAP; i++) {
      this.sparks.push({ life: 0, vx: 0, vy: 0, vz: 0, x: 0, y: 0, z: 0 });
      this.sparkMesh.setMatrixAt(i, hidden);
      this.sparkMesh.setColorAt(i, sparkColor.set(0xdce8ff));
    }
    this.sparkMesh.instanceMatrix.needsUpdate = true;
    if (this.sparkMesh.instanceColor) this.sparkMesh.instanceColor.needsUpdate = true;
    this.sparkMesh.count = 0;
    this.sparkMesh.visible = false;
    this.group.add(this.sparkMesh);

    this.slashGeos = [
      new THREE.TorusGeometry(0.78, 0.04, 6, 18, Math.PI * 0.72),
      new THREE.TorusGeometry(0.98, 0.04, 6, 18, Math.PI * 0.95),
      new THREE.TorusGeometry(1.12, 0.06, 6, 18, Math.PI * 1.05),
      new THREE.TorusGeometry(1.28, 0.06, 6, 18, Math.PI * 1.15),
    ];
    const slashMat = new THREE.MeshBasicMaterial({ color: 0xe8f0ff, transparent: true, opacity: 0.92, side: THREE.DoubleSide });
    for (let i = 0; i < SLASH_CAP; i++) {
      const mesh = new THREE.Mesh(this.slashGeos[i % 4], slashMat.clone());
      mesh.visible = false;
      this.group.add(mesh);
      this.slashes.push({ mesh, life: 0 });
    }

    const afterGeo = new THREE.CapsuleGeometry(0.28, 0.9, 3, 6);
    const afterMat = new THREE.MeshBasicMaterial({ color: 0xc5d4ff, transparent: true, opacity: 0.35, depthWrite: false });
    for (let i = 0; i < AFTER_CAP; i++) {
      const mesh = new THREE.Mesh(afterGeo, afterMat.clone());
      mesh.visible = false;
      this.group.add(mesh);
      this.after.push({ mesh, life: 0 });
    }
  }

  setQuality(q: Quality): void {
    this.quality = q;
  }

  burst(x: number, y: number, z: number, color: number, n = 10): void {
    const budget = particleBudget(this.quality);
    let spawned = 0;
    for (let i = 0; i < this.sparks.length; i++) {
      const s = this.sparks[i];
      if (s.life > 0) continue;
      s.life = 0.28 + Math.random() * 0.18;
      s.x = x;
      s.y = y;
      s.z = z;
      s.vx = (Math.random() - 0.5) * 6;
      s.vy = 1 + Math.random() * 3;
      s.vz = (Math.random() - 0.5) * 6;
      this.sparkMesh.setColorAt(i, sparkColor.set(color));
      spawned++;
      if (spawned >= Math.min(n, budget)) break;
    }
    if (this.sparkMesh.instanceColor) this.sparkMesh.instanceColor.needsUpdate = true;
  }

  slash(x: number, y: number, z: number, yaw: number, heavy = false, combo = 1): void {
    const slot = this.slashes.find((s) => s.life <= 0);
    if (!slot) return;
    const geoIndex = heavy ? 3 : combo >= 3 ? 2 : combo === 2 ? 1 : 0;
    slot.mesh.geometry = this.slashGeos[geoIndex];
    slot.life = heavy || combo >= 3 ? 0.24 : 0.16;
    slot.mesh.visible = true;
    slot.mesh.position.set(x, y, z);
    slot.mesh.rotation.set(combo === 2 ? -0.2 : 0.45, yaw, combo === 2 ? -0.8 : 0.55);
    slot.mesh.scale.set(1, 1, 1);
    const mat = slot.mesh.material as THREE.MeshBasicMaterial;
    mat.color.set(heavy ? 0xb9ccff : combo >= 3 ? 0xf4f7ff : 0xe8f0ff);
    mat.opacity = 0.92;
  }

  lunarFlash(x: number, z: number): void {
    this.burst(x, 1.1, z, 0xf4f7ff, 14);
    this.burst(x, 1.4, z, 0xb9ccff, 8);
  }

  afterimage(src: THREE.Object3D): void {
    if (this.quality === 'low') return;
    const slot = this.after.find((a) => a.life <= 0);
    if (!slot) return;
    slot.life = 0.22;
    slot.mesh.visible = true;
    slot.mesh.position.copy(src.position);
    slot.mesh.position.y += 0.9;
    slot.mesh.rotation.copy(src.rotation);
    (slot.mesh.material as THREE.MeshBasicMaterial).opacity = 0.35;
  }

  update(dt: number): void {
    let live = 0;
    for (let i = 0; i < this.sparks.length; i++) {
      const s = this.sparks[i];
      if (s.life <= 0) continue;
      s.life -= dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      s.vy -= 8 * dt;
      if (s.life <= 0) continue;
      if (live !== i) {
        const dst = this.sparks[live];
        dst.life = s.life;
        dst.vx = s.vx;
        dst.vy = s.vy;
        dst.vz = s.vz;
        dst.x = s.x;
        dst.y = s.y;
        dst.z = s.z;
        s.life = 0;
        if (this.sparkMesh.instanceColor) {
          this.sparkMesh.getColorAt(i, sparkColor);
          this.sparkMesh.setColorAt(live, sparkColor);
        }
      }
      dummy.position.set(this.sparks[live].x, this.sparks[live].y, this.sparks[live].z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      this.sparkMesh.setMatrixAt(live, dummy.matrix);
      live++;
    }
    this.sparkMesh.count = live;
    this.sparkMesh.visible = live > 0;
    this.sparkMesh.instanceMatrix.needsUpdate = true;
    if (this.sparkMesh.instanceColor) this.sparkMesh.instanceColor.needsUpdate = true;

    for (const s of this.slashes) {
      if (s.life <= 0) continue;
      s.life -= dt;
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, s.life * 5);
      s.mesh.scale.multiplyScalar(1 + dt * 2);
      if (s.life <= 0) s.mesh.visible = false;
    }
    for (const a of this.after) {
      if (a.life <= 0) continue;
      a.life -= dt;
      (a.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, a.life * 1.4);
      if (a.life <= 0) a.mesh.visible = false;
    }
  }
}

export class DamageLayer {
  enabled = true;
  private root: HTMLElement;
  private pool: HTMLDivElement[] = [];
  private items: { el: HTMLDivElement; life: number; x: number; y: number; z: number }[] = [];
  private proj = new THREE.Vector3();

  constructor(root: HTMLElement) {
    this.root = root;
    for (let i = 0; i < 32; i++) {
      const el = document.createElement('div');
      el.className = 'dmg';
      el.hidden = true;
      this.root.appendChild(el);
      this.pool.push(el);
    }
  }

  spawn(x: number, y: number, z: number, text: string, crit = false, heal = false): void {
    if (!this.enabled) return;
    const el = this.pool.find((n) => n.hidden);
    if (!el) return;
    el.hidden = false;
    el.className = heal ? 'dmg heal' : crit ? 'dmg crit' : 'dmg';
    el.textContent = text;
    this.items.push({ el, life: 0.8, x, y, z });
  }

  update(dt: number, camera: THREE.Camera, w: number, h: number): void {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.life -= dt;
      it.y += dt * 1.1;
      this.proj.set(it.x, it.y, it.z).project(camera);
      const sx = (this.proj.x * 0.5 + 0.5) * w;
      const sy = (-this.proj.y * 0.5 + 0.5) * h;
      it.el.style.transform = `translate(${sx}px, ${sy}px)`;
      it.el.style.opacity = String(Math.max(0, it.life / 0.8));
      if (it.life <= 0 || this.proj.z > 1) {
        it.el.hidden = true;
        this.items.splice(i, 1);
      }
    }
  }
}
