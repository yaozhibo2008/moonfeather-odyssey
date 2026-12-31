export const SAVE_KEY = 'moonfeather_odyssey_save_v1';

export interface SaveData {
  version: 1;
  x: number;
  z: number;
  yaw: number;
  hp: number;
  lunar: number;
  campLit: boolean;
  lakeLit: boolean;
  bossDead: boolean;
  wolfDead: boolean[];
  sentinelDead: boolean;
  playTime: number;
}

export function hasSave(): boolean {
  return Boolean(localStorage.getItem(SAVE_KEY));
}

export function loadSave(): SaveData | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as SaveData;
    if (data.version !== 1) return null;
    return data;
  } catch {
    return null;
  }
}

export function writeSave(data: SaveData): void {
  localStorage.setItem(SAVE_KEY, JSON.stringify(data));
}

export function clearSave(): void {
  localStorage.removeItem(SAVE_KEY);
}
