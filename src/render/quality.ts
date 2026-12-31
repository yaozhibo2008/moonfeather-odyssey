import type { Quality } from '../core/settings';

export interface QualityProfile {
  dpr: number;
  shadows: boolean;
  shadowSize: number;
  bloom: boolean;
  snow: number;
  far: number;
  fogMul: number;
  accentLights: boolean;
  cullDistant: boolean;
}

export function profileFor(q: Quality, snow: number): QualityProfile {
  if (q === 'high') {
    return { dpr: Math.min(devicePixelRatio, 2), shadows: true, shadowSize: 2048, bloom: true, snow, far: 280, fogMul: 1, accentLights: true, cullDistant: false };
  }
  if (q === 'medium') {
    return { dpr: Math.min(devicePixelRatio, 1.5), shadows: true, shadowSize: 1024, bloom: true, snow, far: 240, fogMul: 1.08, accentLights: true, cullDistant: false };
  }
  return { dpr: 1, shadows: false, shadowSize: 512, bloom: false, snow, far: 168, fogMul: 1.42, accentLights: false, cullDistant: true };
}
