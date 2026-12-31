export type RegionId = 'camp' | 'lake' | 'forest' | 'temple' | 'arena' | 'dungeon';
export type Rarity = 'common' | 'fine' | 'epic' | 'legend';
export type Slot = 'weapon' | 'amulet';
export type AffixKey = 'atk' | 'crit' | 'critDmg' | 'stam' | 'cdr' | 'lifesteal' | 'speed' | 'pierce' | 'combo' | 'ward';

export const REGION_NAME: Record<RegionId, string> = {
  camp: '雪原营地',
  lake: '冰湖',
  forest: '羽毛森林',
  temple: '沉没神殿',
  arena: '月蚀竞技场',
  dungeon: '沉没神殿地牢',
};

export const LIGHTHOUSES: { id: number; region: RegionId; x: number; z: number; name: string }[] = [
  { id: 1, region: 'camp', x: 8.5, z: -6.5, name: '营地灯塔' },
  { id: 2, region: 'lake', x: -16, z: 58, name: '冰湖灯塔' },
  { id: 3, region: 'forest', x: 108, z: 78, name: '林间灯塔' },
  { id: 4, region: 'temple', x: 70, z: 158, name: '神殿灯塔' },
  { id: 5, region: 'arena', x: 0, z: 268, name: '竞技场灯塔' },
];

export const NPCS = [
  { id: 'sulan', name: '营地长老·苏澜', x: -4.2, z: 3.1, role: 'elder' },
  { id: 'glenn', name: '铁匠·格林', x: 6.2, z: 4.4, role: 'smith' },
  { id: 'luna', name: '行商·露娜', x: -8.4, z: -2.2, role: 'shop' },
  { id: 'stardust', name: '星象学者·星尘', x: 3.4, z: -8.2, role: 'scholar' },
] as const;

export const FEATHERS: { id: number; name: string; lore: string; x: number; z: number; region: RegionId }[] = [
  { id: 1, name: '初雪羽', lore: '第一片落在营地石阶上的月羽，还带着篝火的温度。', x: -2, z: 8, region: 'camp' },
  { id: 2, name: '灯芯羽', lore: '曾绕着营地灯塔盘旋，像一粒不肯熄灭的火星。', x: 10, z: -2, region: 'camp' },
  { id: 3, name: '帐绳羽', lore: '缠在旧帐篷的绳结上，记录过夜行人的停驻。', x: -11, z: 6, region: 'camp' },
  { id: 4, name: '井沿羽', lore: '掉进冻井边的霜里，羽尖仍指向北方。', x: 4, z: -12, region: 'camp' },
  { id: 5, name: '归途羽', lore: '旅人离开营地前拾起它，当作不会迷路的记号。', x: -6, z: 16, region: 'camp' },
  { id: 6, name: '守夜羽', lore: '苏澜说，守夜人听见它落地时，月蚀才刚刚开始。', x: 12, z: 10, region: 'camp' },
  { id: 7, name: '冰镜羽', lore: '湖面把它映成两片，真正的那片却停在裂冰上。', x: -8, z: 48, region: 'lake' },
  { id: 8, name: '霜脊羽', lore: '沿着冰脊滑行，留下一道细白的痕。', x: 14, z: 54, region: 'lake' },
  { id: 9, name: '沉钟羽', lore: '湖心旧钟沉没后，只有这片羽还浮在雾上。', x: 2, z: 66, region: 'lake' },
  { id: 10, name: '哨卫羽', lore: '寒冰哨卫曾把它别在肩甲，如今主人已经倒下。', x: -18, z: 72, region: 'lake' },
  { id: 11, name: '裂岸羽', lore: '被浪一样的冰裂推到岸边，边缘锋利如刀。', x: 18, z: 80, region: 'lake' },
  { id: 12, name: '霜穹羽', lore: '霜穹振翅时落下的冠羽，冷得能冻住呼吸。', x: 6, z: 94, region: 'lake' },
  { id: 13, name: '松针羽', lore: '卡在雪松针叶间，夜里会发出淡淡的银光。', x: 72, z: 70, region: 'forest' },
  { id: 14, name: '雾径羽', lore: '林间雾最浓处，它是唯一还能看清的路标。', x: 84, z: 86, region: 'forest' },
  { id: 15, name: '夜枭羽', lore: '与夜枭的黑羽缠在一起，却仍保持洁白。', x: 98, z: 64, region: 'forest' },
  { id: 16, name: '幽翎羽', lore: '林主掠过树冠后，地上只剩这一片温热的羽。', x: 112, z: 96, region: 'forest' },
  { id: 17, name: '苔石羽', lore: '落在覆苔的石上，像给沉睡的林子盖了一小块月光。', x: 66, z: 108, region: 'forest' },
  { id: 18, name: '回声羽', lore: '你喊出名字时，它会轻轻颤一下。', x: 120, z: 112, region: 'forest' },
  { id: 19, name: '符柱羽', lore: '贴在发光符柱上，把古老的月纹映得更亮。', x: 62, z: 148, region: 'temple' },
  { id: 20, name: '半沉羽', lore: '神殿地面半没在霜雾里，这片羽却始终干燥。', x: 88, z: 152, region: 'temple' },
  { id: 21, name: '石像羽', lore: '石像鬼睁眼前，它就停在那尊石像的掌心。', x: 104, z: 166, region: 'temple' },
  { id: 22, name: '祭阶羽', lore: '沿着沉没的台阶漂上来，像一封迟到的信。', x: 76, z: 178, region: 'temple' },
  { id: 23, name: '封印羽', lore: '停在通往更深殿门的封印前，提醒后来者止步。', x: 112, z: 186, region: 'temple' },
  { id: 24, name: '回廊羽', lore: '神殿回廊的风把它吹成一个小小的旋。', x: 58, z: 190, region: 'temple' },
  { id: 25, name: '环座羽', lore: '竞技场石阶上的第一片羽，观众席早已空无一人。', x: -16, z: 236, region: 'arena' },
  { id: 26, name: '蚀环羽', lore: '月蚀的影子扫过时，它的边缘会变成暗金色。', x: 18, z: 244, region: 'arena' },
  { id: 27, name: '裁决羽', lore: '仲裁者宣判前落下的羽，轻得不像兵器。', x: -10, z: 258, region: 'arena' },
  { id: 28, name: '静场羽', lore: '战斗间隙掉在场心，周围的雪都停了一瞬。', x: 8, z: 272, region: 'arena' },
  { id: 29, name: '终幕羽', lore: '胜负未分时，它仍固执地发着光。', x: -20, z: 280, region: 'arena' },
  { id: 30, name: '重明羽', lore: '三十片月羽中的最后一片，据说能让银月重新睁眼。', x: 14, z: 286, region: 'arena' },
];

export const QUESTS = [
  { step: 1, title: '苏醒于雪原营地', detail: '与营地长老·苏澜对话' },
  { step: 2, title: '点亮初光', detail: '在营地灯塔前确认初光，并熟悉战斗' },
  { step: 3, title: '冰湖之寒', detail: '击败冰冠守卫·霜穹，修复冰湖灯塔' },
  { step: 4, title: '步入羽毛森林', detail: '进入羽毛森林，收集月羽并清剿蚀羽敌群' },
  { step: 5, title: '林中幽影', detail: '击败蚀羽林主·幽翎，修复林间灯塔' },
  { step: 6, title: '沉没神殿的回响', detail: '击败神殿守卫，修复神殿灯塔' },
  { step: 7, title: '决战月蚀竞技场', detail: '击败月蚀之核·暗月仲裁者，修复终焉灯塔' },
  { step: 8, title: '银月重明', detail: '返回营地，见证月光重临' },
];

export interface SkillNode {
  id: string;
  branch: 'blade' | 'feather' | 'watch';
  name: string;
  desc: string;
  max: number;
}

export const SKILLS: SkillNode[] = [
  { id: 'combo', branch: 'blade', name: '连舞', desc: '轻攻击连段伤害提高', max: 3 },
  { id: 'crit', branch: 'blade', name: '锐目', desc: '暴击率提高', max: 3 },
  { id: 'critdmg', branch: 'blade', name: '裂月', desc: '暴击伤害提高', max: 3 },
  { id: 'heavy', branch: 'blade', name: '沉锋', desc: '重攻击伤害与破盾提高', max: 3 },
  { id: 'cycloneR', branch: 'feather', name: '旋羽', desc: '月羽旋风范围提高', max: 3 },
  { id: 'cycloneCd', branch: 'feather', name: '回风', desc: '月羽旋风冷却缩短', max: 3 },
  { id: 'charge', branch: 'feather', name: '盈辉', desc: '月光审判充能加快', max: 3 },
  { id: 'skillDmg', branch: 'feather', name: '羽刃', desc: '技能与大招伤害提高', max: 3 },
  { id: 'hp', branch: 'watch', name: '月躯', desc: '生命上限提高', max: 3 },
  { id: 'iframe', branch: 'watch', name: '流影', desc: '闪避无敌时间延长', max: 3 },
  { id: 'dodgeSta', branch: 'watch', name: '轻息', desc: '闪避体力消耗降低', max: 3 },
  { id: 'leech', branch: 'watch', name: '汲光', desc: '攻击附带吸血', max: 3 },
];

export const RARITY_NAME: Record<Rarity, string> = {
  common: '普通',
  fine: '精良',
  epic: '史诗',
  legend: '传说',
};

export const AFFIX_NAME: Record<AffixKey, string> = {
  atk: '攻击',
  crit: '暴击率',
  critDmg: '暴击伤害',
  stam: '体力上限',
  cdr: '冷却缩减',
  lifesteal: '吸血',
  speed: '移速',
  pierce: '月蚀穿透',
  combo: '星辉连击',
  ward: '不屈月护',
};

export function regionAt(x: number, z: number): RegionId {
  if (z >= 220) return 'arena';
  if (z >= 136 && x > 42) return 'temple';
  if (x >= 50 && z >= 48 && z < 136) return 'forest';
  if (z >= 30) return 'lake';
  return 'camp';
}

export function xpForLevel(level: number): number {
  return Math.round(40 + level * 28 + level * level * 6);
}
