import { FORGE_ATK } from './balance';
import type { Item } from './inventory';

export interface SkillMap {
  [id: string]: number;
}

export interface DerivedStats {
  maxHp: number;
  maxStam: number;
  atk: number;
  crit: number;
  critDmg: number;
  cdr: number;
  lifesteal: number;
  speed: number;
  cycloneR: number;
  cycloneCd: number;
  charge: number;
  iframe: number;
  dodgeCost: number;
  skillMul: number;
  heavyMul: number;
  pierce: number;
  comboBonus: number;
  ward: number;
}

function affixSum(items: (Item | null)[], key: string): number {
  let n = 0;
  for (const it of items) {
    if (!it) continue;
    for (const a of it.affixes) if (a.key === key) n += a.value;
    if (key === 'atk') n += it.upgrade * FORGE_ATK;
  }
  return n;
}

export function deriveStats(level: number, skills: SkillMap, weapon: Item | null, amulet: Item | null): DerivedStats {
  const gear = [weapon, amulet];
  const s = (id: string) => skills[id] ?? 0;
  return {
    maxHp: 108 + (level - 1) * 14 + s('hp') * 18 + affixSum(gear, 'stam') * 0.4,
    maxStam: 100 + s('dodgeSta') * 6 + affixSum(gear, 'stam'),
    atk: 11 + (level - 1) * 2.15 + affixSum(gear, 'atk'),
    crit: 0.05 + s('crit') * 0.04 + affixSum(gear, 'crit') * 0.01,
    critDmg: 1.5 + s('critdmg') * 0.15 + affixSum(gear, 'critDmg') * 0.02,
    cdr: Math.min(0.4, s('cycloneCd') * 0.06 + affixSum(gear, 'cdr') * 0.01),
    lifesteal: s('leech') * 0.03 + affixSum(gear, 'lifesteal') * 0.01,
    speed: 6.1 * (1 + affixSum(gear, 'speed') * 0.01),
    cycloneR: 2.8 + s('cycloneR') * 0.35,
    cycloneCd: Math.max(2.4, 6 * (1 - (s('cycloneCd') * 0.08 + affixSum(gear, 'cdr') * 0.01))),
    charge: 1 + s('charge') * 0.12,
    iframe: 0.26 + s('iframe') * 0.04,
    dodgeCost: Math.max(10, 20 - s('dodgeSta') * 2),
    skillMul: 1 + s('skillDmg') * 0.1,
    heavyMul: 1 + s('heavy') * 0.12,
    pierce: affixSum(gear, 'pierce'),
    comboBonus: affixSum(gear, 'combo'),
    ward: affixSum(gear, 'ward'),
  };
}
