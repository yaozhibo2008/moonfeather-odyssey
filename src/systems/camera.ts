import * as THREE from 'three';
import { clamp, damp } from '../core/math';

export class CameraRig {
  yaw = 0.35;
  pitch = 0.42;
  distance = 7.2;
  trauma = 0;
  private look = new THREE.Vector3();
  private desired = new THREE.Vector3();
  shakeEnabled = true;
  shakeScale = 1;

  addTrauma(v: number): void {
    if (!this.shakeEnabled) return;
    this.trauma = clamp(this.trauma + v, 0, 1);
  }

  update(
    camera: THREE.PerspectiveCamera,
    target: THREE.Vector3,
    lockPoint: THREE.Vector3 | null,
    dt: number,
    time: number,
    titleOrbit: boolean,
  ): void {
    if (titleOrbit) {
      this.yaw += dt * 0.12;
      this.pitch = 0.38;
      this.distance = 9.5;
    }
    if (lockPoint) {
      const dx = lockPoint.x - target.x;
      const dz = lockPoint.z - target.z;
      const want = Math.atan2(dx, dz);
      let diff = want - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * (1 - Math.exp(-4 * dt));
    }

    const cp = Math.cos(this.pitch);
    this.desired.set(
      target.x - Math.sin(this.yaw) * this.distance * cp,
      target.y + 1.55 + Math.sin(this.pitch) * this.distance,
      target.z - Math.cos(this.yaw) * this.distance * cp,
    );
    camera.position.x = damp(camera.position.x, this.desired.x, 8, dt);
    camera.position.y = damp(camera.position.y, this.desired.y, 8, dt);
    camera.position.z = damp(camera.position.z, this.desired.z, 8, dt);

    this.trauma = Math.max(0, this.trauma - dt * 1.6);
    const shake = this.trauma * this.trauma * this.shakeScale;
    const ox = Math.sin(time * 37.1) * shake * 0.28;
    const oy = Math.cos(time * 29.4) * shake * 0.18;
    camera.position.x += ox;
    camera.position.y += oy;

    const lookY = target.y + 1.25;
    this.look.set(target.x, lookY, target.z);
    if (titleOrbit) this.look.x += 1.8;
    if (lockPoint) this.look.lerp(lockPoint, 0.28);
    camera.lookAt(this.look);

    const aspect = camera.aspect;
    const targetFov = aspect < 0.8 ? 62 : 50;
    camera.fov = damp(camera.fov, targetFov, 6, dt);
    camera.updateProjectionMatrix();
  }
}
