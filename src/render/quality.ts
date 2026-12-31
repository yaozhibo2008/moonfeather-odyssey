import type { Quality } from '../core/settings';

export interface QualityProfile {
  dpr: number;
  shadows: boolean;
  shadowSize: number;
  bloom: boolean;
  snow: number;
}

export function profileFor(q: Quality, snow: number): QualityProfile {
  if (q === 'high') return { dpr: Math.min(devicePixelRatio, 1.75), shadows: true, shadowSize: 2048, bloom: true, snow };
  if (q === 'medium') return { dpr: Math.min(devicePixelRatio, 1.25), shadows: true, shadowSize: 1024, bloom: true, snow };
  return { dpr: 1, shadows: false, shadowSize: 512, bloom: false, snow };
}
