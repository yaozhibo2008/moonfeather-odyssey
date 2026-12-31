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
    ? { hp: 0.72, dmg: 0.65, bossCd: 1.28, loot: 0.85, gold: 0.9, xp: 0.9 }
    : diff === 'eclipse'
      ? { hp: 1.45, dmg: 1.4, bossCd: 0.72, loot: 1.25, gold: 1.3, xp: 1.25 }
      : { hp: 1, dmg: 1, bossCd: 1, loot: 1, gold: 1, xp: 1 };
  const ng = 1 + ngPlus * 0.18;
  return {
    hp: base.hp * ng,
    dmg: base.dmg * (1 + ngPlus * 0.12),
    bossCd: base.bossCd * Math.max(0.55, 1 - ngPlus * 0.06),
    loot: base.loot + ngPlus * 0.08,
    gold: base.gold * (1 + ngPlus * 0.1),
    xp: base.xp * (1 + ngPlus * 0.08),
  };
}
