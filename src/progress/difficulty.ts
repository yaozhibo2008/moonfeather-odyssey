export type Difficulty = 'relaxed' | 'normal' | 'eclipse';

export const DIFFICULTY_NAME: Record<Difficulty, string> = {
  relaxed: '轻松',
  normal: '普通',
  eclipse: '月蚀',
};

export interface DiffScale {
  hp: number;
  dmg: number;
  bossCd: number;
  loot: number;
  gold: number;
  xp: number;
}

export function scaleFor(diff: Difficulty, ngPlus: number): DiffScale {
  const base: DiffScale = diff === 'relaxed'
    ? { hp: 0.68, dmg: 0.58, bossCd: 1.38, loot: 0.78, gold: 0.82, xp: 0.86 }
    : diff === 'eclipse'
      ? { hp: 1.58, dmg: 1.52, bossCd: 0.64, loot: 1.38, gold: 1.42, xp: 1.32 }
      : { hp: 1, dmg: 1, bossCd: 1, loot: 1, gold: 1, xp: 1 };
  const ng = Math.max(0, ngPlus);
  return {
    hp: base.hp * (1 + ng * 0.26),
    dmg: base.dmg * (1 + ng * 0.16),
    bossCd: base.bossCd * Math.max(0.5, 1 - ng * 0.07),
    loot: base.loot + ng * 0.1,
    gold: base.gold * (1 + ng * 0.12),
    xp: base.xp * (1 + ng * 0.1),
  };
}
