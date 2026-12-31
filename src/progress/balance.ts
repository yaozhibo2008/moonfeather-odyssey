import type { Rarity } from '../content/data';
import type { DiffScale, Difficulty } from './difficulty';

export type LootSource = 'regular' | 'elite' | 'boss' | 'chest' | 'crate';

export const SHOP_PRICE = { potion: 16, crate: 38, shard: 22 } as const;
export const SHOP_DISCOUNT = 0.85;
export const FORGE_ATK = 1.6;
export const START_GOLD = 24;

const XP_TO_NEXT = [0, 72, 98, 128, 164, 206, 254, 310, 374, 446, 528, 620, 722, 836, 962, 1100];

export const RARITY_WEIGHTS: Record<LootSource, Record<Rarity, number>> = {
  regular: { common: 0.58, fine: 0.28, epic: 0.11, legend: 0.03 },
  elite: { common: 0.28, fine: 0.38, epic: 0.26, legend: 0.08 },
  boss: { common: 0.08, fine: 0.32, epic: 0.42, legend: 0.18 },
  chest: { common: 0.06, fine: 0.24, epic: 0.46, legend: 0.24 },
  crate: { common: 0.42, fine: 0.36, epic: 0.18, legend: 0.04 },
};

export const DROP_CHANCE: Record<LootSource, number> = {
  regular: 0.34,
  elite: 0.74,
  boss: 1,
  chest: 1,
  crate: 1,
};

export function xpForLevel(level: number): number {
  if (level < 1) return XP_TO_NEXT[1];
  if (level < XP_TO_NEXT.length) return XP_TO_NEXT[level];
  const last = XP_TO_NEXT[XP_TO_NEXT.length - 1];
  return Math.round(last + (level - 15) * 148 + (level - 15) ** 2 * 18);
}

export function xpToReach(level: number): number {
  let sum = 0;
  for (let lv = 1; lv < level; lv++) sum += xpForLevel(lv);
  return sum;
}

export function regionPower(region: string, wave = 0, floor = 1): { hp: number; xp: number; gold: number } {
  if (region === 'forest') return { hp: 1.16, xp: 1.48, gold: 1.22 };
  if (region === 'temple') return { hp: 1.34, xp: 2.35, gold: 1.4 };
  if (region === 'arena') return { hp: 1.5, xp: 2.45, gold: 1.55 };
  if (region === 'dungeon') return { hp: 1.42 + floor * 0.04, xp: 2.05, gold: 1.38 };
  if (region === 'endless') return { hp: 1.2 + Math.max(0, wave - 1) * 0.12, xp: 1.7 + wave * 0.06, gold: 1.25 + wave * 0.04 };
  return { hp: 1, xp: 1, gold: 1 };
}

export function shopPrice(kind: keyof typeof SHOP_PRICE, discount: boolean): number {
  return Math.ceil(SHOP_PRICE[kind] * (discount ? SHOP_DISCOUNT : 1));
}

export function forgeCost(upgrade: number): number {
  return 18 + upgrade * 7;
}

export function forgeGoldTo(level: number): number {
  let sum = 0;
  for (let u = 0; u < level; u++) sum += forgeCost(u);
  return sum;
}

export function dropChanceFor(source: LootSource, lootMul: number): number {
  return Math.min(1, DROP_CHANCE[source] * lootMul);
}

export function rarityLuck(scale: DiffScale, ngPlus: number, source: LootSource): number {
  const sourceLuck = source === 'boss' ? 0.08 : source === 'elite' || source === 'chest' ? 0.04 : 0;
  return sourceLuck + (scale.loot - 1) * 0.18 + ngPlus * 0.05;
}

export function rollRarity(source: LootSource, luck = 0, rng: () => number = Math.random): Rarity {
  const base = RARITY_WEIGHTS[source];
  const shift = Math.max(-0.2, Math.min(0.35, luck));
  const weights: Record<Rarity, number> = {
    common: Math.max(0.02, base.common - shift * 0.7),
    fine: Math.max(0.04, base.fine - shift * 0.15),
    epic: base.epic + shift * 0.5,
    legend: base.legend + shift * 0.35,
  };
  const total = weights.common + weights.fine + weights.epic + weights.legend;
  let roll = rng() * total;
  const order: Rarity[] = ['common', 'fine', 'epic', 'legend'];
  for (const rarity of order) {
    roll -= weights[rarity];
    if (roll <= 0) return rarity;
  }
  return 'legend';
}

export function expectedPlayerDps(level: number, upgrade = 0): number {
  const atk = 11 + (level - 1) * 2.15 + 3.2 + upgrade * FORGE_ATK;
  const light = 10 + 6 + atk * 0.6;
  const cycle = 0.42;
  const uptime = 0.52;
  const crit = 1 + 0.05 * 0.5;
  return (light / cycle) * uptime * crit;
}

export function bossTtk(hp: number, level: number, upgrade = 0): number {
  return hp / Math.max(1, expectedPlayerDps(level, upgrade));
}

export function campaignXpBudget(): { lake: number; forest: number; temple: number; arena: number; total: number } {
  const lake = Math.round((16 * 3 + 20 + 32 + 210) * regionPower('lake').xp) + 60 + 24;
  const forest = Math.round((22 * 2 + 26 + 24 + 16 + 300) * regionPower('forest').xp) + 80 + 30;
  const temple = Math.round((30 * 2 + 38 * 2 + 20) * regionPower('temple').xp) + 110 + 36;
  const arena = Math.round((24 + 32 + 26 + 540) * regionPower('arena').xp) + 200 + 40;
  return { lake, forest, temple, arena, total: lake + forest + temple + arena };
}

export function difficultyLabel(diff: Difficulty, ngPlus: number): string {
  return ngPlus > 0 ? `${diff}+${ngPlus}` : diff;
}
