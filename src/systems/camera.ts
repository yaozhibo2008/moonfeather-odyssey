import * as THREE from 'three';
import { clamp, damp } from '../core/math';

export interface CameraFrame {
  indoor: boolean;
  fovBoost: number;
  lockHeight: number;
  blocked: (x: number, z: number) => boolean;
}

export class CameraRig {
  yaw = 0.35;
  pitch = 0.42;
  distance = 7.2;
  trauma = 0;
  indoor = false;
  pulled = false;
  private look = new THREE.Vector3();
  private desired = new THREE.Vector3();
  private pivot = new THREE.Vector3();
  private lockTmp = new THREE.Vector3();
  private boom = 7.2;
  shakeEnabled = true;
  shakeScale = 1;

  addTrauma(v: number): void {
    if (!this.shakeEnabled) return;
    this.trauma = clamp(this.trauma + v, 0, 1);
  }

  snap(camera: THREE.PerspectiveCamera, target: THREE.Vector3): void {
    const cp = Math.cos(this.pitch);
    camera.position.set(
      target.x - Math.sin(this.yaw) * this.distance * cp,
      target.y + 1.55 + Math.sin(this.pitch) * this.distance,
      target.z - Math.cos(this.yaw) * this.distance * cp,
    );
    camera.lookAt(target.x, target.y + 1.25, target.z);
  }

  update(
    camera: THREE.PerspectiveCamera,
    target: THREE.Vector3,
    lockPoint: THREE.Vector3 | null,
    dt: number,
    time: number,
    titleOrbit: boolean,
    frame?: CameraFrame,
  ): void {
    this.indoor = Boolean(frame?.indoor) && !titleOrbit;
    const baseDist = titleOrbit ? 9.5 : this.indoor ? 4.7 : 7.2;
    if (titleOrbit) {
      this.yaw += dt * 0.12;
      this.pitch = 0.38;
    }
    this.pitch = clamp(this.pitch, 0.14, 0.98);

    if (lockPoint) {
      const dx = lockPoint.x - target.x;
      const dz = lockPoint.z - target.z;
      const want = Math.atan2(dx, dz);
      let diff = want - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * (1 - Math.exp(-5.2 * dt));
      const tall = (frame?.lockHeight ?? lockPoint.y) > 1.8;
      const wantPitch = tall ? 0.34 : 0.42;
      this.pitch = damp(this.pitch, wantPitch, 3.4, dt);
    }

    const sep = lockPoint ? Math.hypot(lockPoint.x - target.x, lockPoint.z - target.z) : 0;
    const wantDist = baseDist + (lockPoint ? Math.min(this.indoor ? 1.1 : 2.4, sep * 0.16) : 0);
    this.distance = damp(this.distance, wantDist, 4.2, dt);

    const cp = Math.cos(this.pitch);
    this.pivot.set(target.x, target.y + (this.indoor ? 1.25 : 1.5), target.z);
    this.desired.set(
      this.pivot.x - Math.sin(this.yaw) * this.distance * cp,
      this.pivot.y + Math.sin(this.pitch) * this.distance,
      this.pivot.z - Math.cos(this.yaw) * this.distance * cp,
    );

    let allowed = this.distance;
    if (frame && !titleOrbit) {
      allowed = this.probe(this.pivot, this.desired, frame.blocked);
    }
    const pullingIn = allowed < this.boom - 0.05;
    this.pulled = allowed < this.distance - 0.15;
    const boomK = pullingIn ? 16 : 3.1;
    this.boom = damp(this.boom, allowed, boomK, dt);

    const scale = this.distance > 0.01 ? this.boom / this.distance : 1;
    const cx = this.pivot.x + (this.desired.x - this.pivot.x) * scale;
    const cy = this.pivot.y + (this.desired.y - this.pivot.y) * scale;
    const cz = this.pivot.z + (this.desired.z - this.pivot.z) * scale;
    camera.position.x = damp(camera.position.x, cx, 10, dt);
    camera.position.y = damp(camera.position.y, cy, 10, dt);
    camera.position.z = damp(camera.position.z, cz, 10, dt);

    this.trauma = Math.max(0, this.trauma - dt * 1.6);
    const shake = this.trauma * this.trauma * this.shakeScale;
    camera.position.x += Math.sin(time * 37.1) * shake * 0.28;
    camera.position.y += Math.cos(time * 29.4) * shake * 0.18;

    const lookY = target.y + 1.25;
    this.look.set(target.x, lookY, target.z);
    if (titleOrbit) this.look.x += 1.8;
    if (lockPoint) {
      const midY = (lookY + (frame?.lockHeight ?? lockPoint.y)) * 0.5;
      this.look.lerp(this.lockTmp.set(lockPoint.x, midY, lockPoint.z), 1 - Math.exp(-6 * dt));
    }
    camera.lookAt(this.look);

    const aspect = camera.aspect;
    const targetFov = (aspect < 0.8 ? 68 : aspect < 1.15 ? 56 : 50) + (frame?.fovBoost ?? 0);
    camera.fov = damp(camera.fov, targetFov, 7, dt);
    camera.updateProjectionMatrix();
  }

  private probe(from: THREE.Vector3, to: THREE.Vector3, blocked: (x: number, z: number) => boolean): number {
    const steps = 10;
    let clear = 1;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const x = from.x + (to.x - from.x) * t;
      const z = from.z + (to.z - from.z) * t;
      if (blocked(x, z)) {
        clear = Math.max(0.28, (i - 1) / steps);
        break;
      }
    }
    return this.distance * clear;
  }
}
