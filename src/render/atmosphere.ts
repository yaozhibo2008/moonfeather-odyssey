import * as THREE from 'three';
import { snowCount, type Quality } from '../core/settings';

export class Atmosphere {
  readonly sun: THREE.DirectionalLight;
  readonly hemi: THREE.HemisphereLight;
  readonly moonFill: THREE.PointLight;
  readonly snow: THREE.Points;
  timeOfDay = 0.72;
  private snowPos: Float32Array;
  private count: number;
  private sky: THREE.Mesh;
  night = 1;
  private biomeColor = 0x121a2c;
  private biomeDensity = 0.02;
  private fogMul = 1;
  private skyRadius = 220;

  constructor(scene: THREE.Scene, quality: Quality) {
    this.hemi = new THREE.HemisphereLight(0x8ea4d8, 0x1a2230, 0.42);
    scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xc9d7ff, 0.55);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 90;
    this.sun.shadow.camera.left = -28;
    this.sun.shadow.camera.right = 28;
    this.sun.shadow.camera.top = 28;
    this.sun.shadow.camera.bottom = -28;
    this.sun.shadow.bias = -0.00025;
    this.sun.shadow.normalBias = 0.04;
    scene.add(this.sun);
    scene.add(this.sun.target);

    this.moonFill = new THREE.PointLight(0x9eb6ff, 8, 26, 2);
    scene.add(this.moonFill);

    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uNight: { value: 1 },
        uTime: { value: 0 },
      },
      vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform float uNight; uniform float uTime; varying vec3 vD;
        float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719))) * 43758.5453); }
        void main(){
          float y = clamp(vD.y, 0.0, 1.0);
          vec3 day = mix(vec3(0.62,0.74,0.88), vec3(0.28,0.46,0.72), pow(y, 0.65));
          vec3 night = mix(vec3(0.08,0.11,0.2), vec3(0.015,0.03,0.08), pow(y, 0.55));
          vec3 col = mix(day, night, uNight);
          col += vec3(0.18,0.14,0.22) * pow(1.0 - y, 7.0) * (0.35 + 0.65 * uNight);
          float stars = step(0.996, h(floor(vD * 680.0))) * smoothstep(0.04, 0.28, y) * uNight;
          col += vec3(0.85,0.9,1.0) * stars;
          float moon = smoothstep(0.035, 0.0, length(vD - normalize(vec3(-0.35, 0.55, -0.4))));
          col += vec3(0.85,0.9,1.0) * moon * (0.35 + 0.65 * uNight);
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(220, 24, 16), skyMat);
    this.sky.frustumCulled = false;
    scene.add(this.sky);

    scene.fog = new THREE.FogExp2(0x8aa0c0, 0.018);
    scene.background = new THREE.Color(0x8aa0c0);

    this.count = snowCount('high');
    this.snowPos = new Float32Array(this.count * 3);
    for (let i = 0; i < this.count; i++) this.resetFlake(i, true);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.snowPos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xe8f0ff,
      size: 0.09,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    this.snow = new THREE.Points(geo, mat);
    this.snow.frustumCulled = false;
    scene.add(this.snow);
    this.snow.geometry.setDrawRange(0, snowCount(quality));
  }

  setQuality(quality: Quality, shadows: boolean, shadowSize: number, fogMul = 1, far = 280): void {
    this.sun.castShadow = shadows;
    this.sun.shadow.mapSize.set(shadowSize, shadowSize);
    this.sun.shadow.map?.dispose();
    this.sun.shadow.map = null;
    this.fogMul = fogMul;
    this.skyRadius = Math.max(120, far - 8);
    this.sky.scale.setScalar(this.skyRadius / 220);
    this.moonFill.visible = quality !== 'low';
    const next = snowCount(quality);
    this.snow.geometry.setDrawRange(0, Math.min(next, this.count));
  }

  setBiome(color: number, density: number, scene: THREE.Scene): void {
    this.biomeColor = color;
    this.biomeDensity = density;
    this.applyBiome(scene);
  }

  private applyBiome(scene: THREE.Scene): void {
    const fog = scene.fog as THREE.FogExp2;
    fog.color.set(this.biomeColor);
    fog.density = this.biomeDensity * this.fogMul;
    (scene.background as THREE.Color).set(this.biomeColor);
  }

  update(dt: number, player: THREE.Vector3, scene: THREE.Scene): void {
    this.timeOfDay = (this.timeOfDay + dt / 240) % 1;
    const sunAng = this.timeOfDay * Math.PI * 2;
    const elev = Math.sin(sunAng);
    this.night = THREE.MathUtils.clamp(0.55 - elev * 0.7, 0.18, 1);
    const skyMat = this.sky.material as THREE.ShaderMaterial;
    skyMat.uniforms.uNight.value = this.night;
    skyMat.uniforms.uTime.value += dt;

    const moon = this.night > 0.55;
    this.sun.color.set(moon ? 0xb7c8ff : 0xffe2c4);
    this.sun.intensity = moon ? 0.38 : 1.35;
    this.hemi.intensity = moon ? 0.32 : 0.55;
    this.hemi.color.set(moon ? 0x6d82b8 : 0xc5d7f2);
    this.rendererExposureHint = moon ? 1.02 : 0.78;

    const sx = Math.cos(sunAng) * 40;
    const sy = 18 + Math.max(elev, 0.15) * 22;
    const sz = Math.sin(sunAng) * 28;
    this.sun.position.set(player.x + sx, sy, player.z + sz);
    this.sun.target.position.copy(player);
    this.sun.target.updateMatrixWorld();
    this.moonFill.position.set(player.x, player.y + 6, player.z);
    this.moonFill.intensity = moon ? 6 : 1.5;

    this.applyBiome(scene);
    this.sky.position.copy(player);

    const pos = this.snowPos;
    const draw = this.snow.geometry.drawRange.count === Infinity ? this.count : this.snow.geometry.drawRange.count;
    for (let i = 0; i < draw; i++) {
      const i3 = i * 3;
      pos[i3] += Math.sin(i + this.timeOfDay * 20) * dt * 0.35;
      pos[i3 + 1] -= (1.4 + (i % 5) * 0.15) * dt;
      pos[i3 + 2] += Math.cos(i * 0.7) * dt * 0.25;
      if (pos[i3 + 1] < player.y - 1 || Math.hypot(pos[i3] - player.x, pos[i3 + 2] - player.z) > 28) {
        this.resetFlake(i, false, player);
      }
    }
    (this.snow.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
  }

  rendererExposureHint = 0.95;

  private resetFlake(i: number, anywhere: boolean, player?: THREE.Vector3): void {
    const px = player?.x ?? 0;
    const pz = player?.z ?? 0;
    const i3 = i * 3;
    this.snowPos[i3] = px + (Math.random() - 0.5) * 36;
    this.snowPos[i3 + 1] = (anywhere ? Math.random() * 16 : 12 + Math.random() * 6) + (player?.y ?? 0);
    this.snowPos[i3 + 2] = pz + (Math.random() - 0.5) * 36;
  }
}
