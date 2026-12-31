import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import type { QualityProfile } from './quality';

export class RenderStack {
  readonly renderer: THREE.WebGLRenderer;
  readonly camera: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private bloom: UnrealBloomPass | null = null;
  profile: QualityProfile;

  constructor(canvas: HTMLCanvasElement, profile: QualityProfile) {
    this.profile = profile;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'high-performance',
      stencil: false,
      preserveDrawingBuffer: true,
    });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.92;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = profile.shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.12, profile.far);
    this.resize();
    this.rebuildComposer();
  }

  applyProfile(profile: QualityProfile): void {
    this.profile = profile;
    this.renderer.shadowMap.enabled = profile.shadows;
    this.renderer.shadowMap.needsUpdate = true;
    this.camera.far = profile.far;
    this.camera.updateProjectionMatrix();
    this.resize();
    this.rebuildComposer();
  }

  resize(): void {
    const w = innerWidth;
    const h = innerHeight;
    this.renderer.setPixelRatio(this.profile.dpr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.composer?.setSize(w, h);
  }

  render(scene: THREE.Scene): void {
    if (this.composer && this.profile.bloom) this.composer.render();
    else this.renderer.render(scene, this.camera);
  }

  private rebuildComposer(): void {
    this.composer?.dispose();
    this.composer = null;
    this.bloom = null;
    if (!this.profile.bloom) return;
    const rt = new THREE.WebGLRenderTarget(innerWidth, innerHeight, {
      type: THREE.HalfFloatType,
      samples: this.profile.dpr > 1.2 ? 2 : 0,
    });
    this.composer = new EffectComposer(this.renderer, rt);
    this.composer.addPass(new RenderPass(this.scenePlaceholder(), this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.28, 0.55, 0.82);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.composer.setPixelRatio(this.profile.dpr);
    this.composer.setSize(innerWidth, innerHeight);
  }

  bindScene(scene: THREE.Scene): void {
    if (!this.composer) return;
    const pass = this.composer.passes[0] as RenderPass;
    pass.scene = scene;
    pass.camera = this.camera;
  }

  private scenePlaceholder(): THREE.Scene {
    return new THREE.Scene();
  }
}
