import type { Item } from '../progress/inventory';
import type { Difficulty } from '../progress/difficulty';

export const SAVE_KEY = 'moonfeather_odyssey_save_v1';

export interface SaveData {
  version: 1 | 2 | 3 | 4;
  x: number;
  z: number;
  yaw: number;
  hp: number;
  lunar: number;
  campLit?: boolean;
  lakeLit?: boolean;
  bossDead?: boolean;
  wolfDead?: boolean[];
  sentinelDead?: boolean;
  playTime: number;
  level?: number;
  xp?: number;
  gold?: number;
  skillPoints?: number;
  skills?: Record<string, number>;
  bag?: Item[];
  weapon?: Item | null;
  amulet?: Item | null;
  potions?: number;
  shards?: number;
  quest?: number;
  feathers?: number[];
  lights?: boolean[];
  deadIds?: string[];
  cleared?: boolean;
  forestKills?: number;
  difficulty?: Difficulty;
  ngPlus?: number;
  dungeonUnlocked?: boolean;
  endlessUnlocked?: boolean;
  lastSeed?: string;
  bestDungeonRooms?: number;
  clearedSeeds?: string[];
  achievements?: string[];
  bestiary?: Record<string, { seen: number; kills: number }>;
  sides?: Record<string, number>;
  shardsGot?: string[];
  cratesGot?: string[];
  tutorialDone?: boolean;
  cutscenes?: string[];
  foxHeals?: number;
  perfectDodges?: number;
  shopDiscount?: boolean;
  binds?: Record<string, string>;
  shakeIntensity?: number;
  damageNumbers?: boolean;
  colorblind?: boolean;
}

export function hasSave(): boolean {
  return Boolean(localStorage.getItem(SAVE_KEY));
}

export function loadSave(): SaveData | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as SaveData;
    if (data.version !== 1 && data.version !== 2 && data.version !== 3 && data.version !== 4) return null;
    return migrate(data);
  } catch {
    return null;
  }
}

export function migrate(data: SaveData): SaveData {
  const lights = data.lights ?? [true, Boolean(data.lakeLit), false, false, false];
  if (data.campLit === false) lights[0] = false;
  if (data.lakeLit) lights[1] = true;
  const deadIds = data.deadIds ?? [];
  if (data.bossDead && !deadIds.includes('boss-frostcrown')) deadIds.push('boss-frostcrown');
  if (data.sentinelDead && !deadIds.includes('sentinel-1')) deadIds.push('sentinel-1');
  data.wolfDead?.forEach((dead, i) => {
    const id = `wolf-${i + 1}`;
    if (dead && !deadIds.includes(id)) deadIds.push(id);
  });
  const difficulty: Difficulty = data.difficulty === 'relaxed' || data.difficulty === 'eclipse' ? data.difficulty : 'normal';
  return {
    ...data,
    version: 4,
    level: data.level ?? 1,
    xp: data.xp ?? 0,
    gold: data.gold ?? 24,
    skillPoints: data.skillPoints ?? 0,
    skills: data.skills ?? {},
    bag: data.bag ?? [],
    weapon: data.weapon ?? null,
    amulet: data.amulet ?? null,
    potions: data.potions ?? 2,
    shards: data.shards ?? 0,
    quest: data.quest ?? 1,
    feathers: data.feathers ?? [],
    lights,
    deadIds,
    cleared: data.cleared ?? false,
    forestKills: data.forestKills ?? 0,
    difficulty,
    ngPlus: data.ngPlus ?? 0,
    dungeonUnlocked: data.dungeonUnlocked ?? Boolean(lights[3]),
    endlessUnlocked: data.endlessUnlocked ?? Boolean(lights[4]),
    lastSeed: data.lastSeed ?? '',
    bestDungeonRooms: data.bestDungeonRooms ?? 0,
    clearedSeeds: data.clearedSeeds ?? [],
    achievements: data.achievements ?? [],
    bestiary: data.bestiary ?? {},
    sides: data.sides ?? { sulan: 0, glenn: 0, luna: 0, stardust: 0 },
    shardsGot: data.shardsGot ?? [],
    cratesGot: data.cratesGot ?? [],
    tutorialDone: data.tutorialDone ?? false,
    cutscenes: data.cutscenes ?? [],
    foxHeals: data.foxHeals ?? 0,
    perfectDodges: data.perfectDodges ?? 0,
    shopDiscount: data.shopDiscount ?? false,
    binds: data.binds,
    shakeIntensity: data.shakeIntensity,
    damageNumbers: data.damageNumbers,
    colorblind: data.colorblind,
  };
}

export function writeSave(data: SaveData): void {
  localStorage.setItem(SAVE_KEY, JSON.stringify({ ...data, version: 4 }));
}

export function clearSave(): void {
  localStorage.removeItem(SAVE_KEY);
}
