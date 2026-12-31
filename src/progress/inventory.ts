import { AFFIX_NAME, RARITY_NAME, type AffixKey, type Rarity, type Slot } from '../content/data';
import { rollRarity, type LootSource } from './balance';

export interface Affix {
  key: AffixKey;
  value: number;
}

export interface Item {
  uid: string;
  name: string;
  slot: Slot;
  rarity: Rarity;
  level: number;
  upgrade: number;
  affixes: Affix[];
}

const PREFIX: Record<Rarity, string[]> = {
  common: ['霜纹', '旧月', '旅人'],
  fine: ['银辉', '澄霜', '羽纹'],
  epic: ['月冕', '极夜', '誓约'],
  legend: ['重明', '永昼', '天羽'],
};

let seq = 1;

export function rollItem(slot: Slot, itemLevel: number, luck = 0, ngPlus = 0, force?: Rarity, source: LootSource = 'regular'): Item {
  const rarity: Rarity = force ?? rollRarity(source, luck);
  const count = rarity === 'legend' ? 4 : rarity === 'epic' ? 3 : rarity === 'fine' ? 2 : 1;
  const keys: AffixKey[] = ['atk', 'crit', 'critDmg', 'stam', 'cdr', 'lifesteal', 'speed'];
  if (ngPlus > 0) keys.push('pierce', 'combo', 'ward');
  const affixes: Affix[] = [];
  for (let i = 0; i < count; i++) {
    const key = keys[Math.floor(Math.random() * keys.length)];
    const scale = rarity === 'legend' ? 1.6 : rarity === 'epic' ? 1.3 : rarity === 'fine' ? 1.1 : 1;
    affixes.push({ key, value: Math.round((2 + itemLevel * 0.6) * scale * (0.7 + Math.random() * 0.6) * 10) / 10 });
  }
  const base = slot === 'weapon' ? '月刃' : '护符';
  const name = `${PREFIX[rarity][Math.floor(Math.random() * 3)]}${base}`;
  return { uid: `it-${Date.now()}-${seq++}`, name, slot, rarity, level: itemLevel, upgrade: 0, affixes };
}

export function itemPower(item: Item | null): number {
  if (!item) return 0;
  const atk = item.affixes.filter((a) => a.key === 'atk').reduce((s, a) => s + a.value, 0);
  return item.level * 2 + item.upgrade * 3 + atk;
}

export function describeItem(item: Item): string {
  const lines = item.affixes.map((a) => `${AFFIX_NAME[a.key]} +${a.value}`);
  return `${item.name} · ${RARITY_NAME[item.rarity]} +${item.upgrade}\n${lines.join('，')}`;
}

export function sellValue(item: Item): number {
  const mul = item.rarity === 'legend' ? 40 : item.rarity === 'epic' ? 22 : item.rarity === 'fine' ? 12 : 6;
  return mul + item.upgrade * 4;
}
