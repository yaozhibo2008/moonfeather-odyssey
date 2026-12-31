export type Quality = 'high' | 'medium' | 'low';

export interface Settings {
  quality: Quality;
  showFps: boolean;
  music: number;
  sfx: number;
  shake: boolean;
  shakeIntensity: number;
  damageNumbers: boolean;
  colorblind: boolean;
}

const KEY = 'moonfeather_odyssey_settings_v1';

export const defaultSettings = (): Settings => ({
  quality: matchMedia('(pointer: coarse)').matches ? 'medium' : 'high',
  showFps: false,
  music: 0.55,
  sfx: 0.8,
  shake: true,
  shakeIntensity: 1,
  damageNumbers: true,
  colorblind: false,
});

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultSettings();
    const parsed = JSON.parse(raw) as Partial<Settings>;
    const base = defaultSettings();
    return {
      quality: parsed.quality === 'low' || parsed.quality === 'medium' || parsed.quality === 'high' ? parsed.quality : base.quality,
      showFps: Boolean(parsed.showFps),
      music: typeof parsed.music === 'number' ? parsed.music : base.music,
      sfx: typeof parsed.sfx === 'number' ? parsed.sfx : base.sfx,
      shake: parsed.shake !== false,
      shakeIntensity: typeof parsed.shakeIntensity === 'number' ? Math.max(0, Math.min(1, parsed.shakeIntensity)) : base.shakeIntensity,
      damageNumbers: parsed.damageNumbers !== false,
      colorblind: Boolean(parsed.colorblind),
    };
  } catch {
    return defaultSettings();
  }
}

export function saveSettings(s: Settings): void {
  localStorage.setItem(KEY, JSON.stringify(s));
}

export function snowCount(q: Quality): number {
  if (q === 'high') return 1400;
  if (q === 'medium') return 840;
  return 350;
}

export function particleBudget(q: Quality): number {
  if (q === 'high') return 180;
  if (q === 'medium') return 108;
  return 45;
}
