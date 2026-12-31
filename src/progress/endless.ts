export interface LeaderRow {
  wave: number;
  score: number;
  difficulty: string;
  date: string;
  ngPlus: number;
}

const KEY = 'moonfeather_odyssey_endless_v1';

export function loadLeaderboard(): LeaderRow[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const rows = JSON.parse(raw) as LeaderRow[];
    return Array.isArray(rows) ? rows.slice(0, 10) : [];
  } catch {
    return [];
  }
}

export function recordEndless(row: LeaderRow): LeaderRow[] {
  const rows = [...loadLeaderboard(), row]
    .sort((a, b) => b.score - a.score || b.wave - a.wave)
    .slice(0, 10);
  localStorage.setItem(KEY, JSON.stringify(rows));
  return rows;
}

export interface Perk {
  id: string;
  name: string;
  desc: string;
}

export const PERKS: Perk[] = [
  { id: 'blade', name: '剑舞锋芒', desc: '剑舞伤害 +25%' },
  { id: 'cyclone', name: '回风', desc: '月羽旋风冷却 -25%' },
  { id: 'dodgeheal', name: '闪避回春', desc: '闪避时恢复少量生命' },
  { id: 'frostcrit', name: '霜暴', desc: '暴击时引发冰霜爆发' },
  { id: 'stam', name: '深息', desc: '体力恢复 +35%' },
  { id: 'leech', name: '汲月', desc: '吸血 +6%' },
  { id: 'speed', name: '踏雪', desc: '移速 +15%' },
  { id: 'shield', name: '月护充能', desc: '获得可回复的月护盾' },
];

export function rollPerks(rng = Math.random): Perk[] {
  const pool = [...PERKS];
  const out: Perk[] = [];
  while (out.length < 3 && pool.length) {
    const i = Math.floor(rng() * pool.length);
    out.push(pool.splice(i, 1)[0]);
  }
  return out;
}
