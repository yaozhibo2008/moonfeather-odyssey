export interface AchievementDef {
  id: string;
  name: string;
  desc: string;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first_kill', name: '初试锋芒', desc: '首次击败敌人' },
  { id: 'combo3', name: '三连月舞', desc: '完成 3 连斩' },
  { id: 'dodge5', name: '踏雪无痕', desc: '极限闪避 5 次' },
  { id: 'light1', name: '初光', desc: '修复第 1 座灯塔' },
  { id: 'light3', name: '林间灯火', desc: '修复第 3 座灯塔' },
  { id: 'light5', name: '五灯齐明', desc: '修复第 5 座灯塔' },
  { id: 'boss1', name: '霜冠坠落', desc: '击败冰冠守卫·霜穹' },
  { id: 'boss2', name: '林影消散', desc: '击败蚀羽林主·幽翎' },
  { id: 'boss3', name: '暗月沉寂', desc: '击败月蚀之核·暗月仲裁者' },
  { id: 'feather10', name: '十羽', desc: '收集 10 根月羽' },
  { id: 'feather20', name: '二十羽', desc: '收集 20 根月羽' },
  { id: 'feather30', name: '月羽齐聚', desc: '收集 30 根月羽' },
  { id: 'forge3', name: '初锻', desc: '装备强化至 +3' },
  { id: 'forge5', name: '霜钢', desc: '装备强化至 +5' },
  { id: 'level5', name: '月途渐明', desc: '升至 5 级' },
  { id: 'level10', name: '远征者', desc: '升至 10 级' },
  { id: 'dungeon', name: '神殿回廊', desc: '通关随机地牢' },
  { id: 'endless5', name: '五波长夜', desc: '无尽波次达到 5 波' },
  { id: 'endless10', name: '十波不退', desc: '无尽波次达到 10 波' },
  { id: 'sides', name: '营地之托', desc: '完成 4 个营地支线' },
  { id: 'ngplus', name: '再启银月', desc: '开启新周目+' },
  { id: 'eclipse_boss', name: '月蚀试刃', desc: '在月蚀难度击败首领' },
  { id: 'photo', name: '雪原留影', desc: '拍照留念' },
  { id: 'foxheal5', name: '狐火相伴', desc: '小狐狸治愈 5 次' },
];

export interface BestiaryDef {
  kind: string;
  name: string;
  stats: string;
  pattern: string;
  tip: string;
  lore: string;
}

export const BESTIARY: BestiaryDef[] = [
  { kind: 'wolf', name: '霜蚀狼', stats: '生命中等 · 近战扑咬', pattern: '短促前摇后直线扑击', tip: '看准扑击方向侧向闪避', lore: '被月蚀冻伤的雪原狼，成群时最危险。' },
  { kind: 'sentinel', name: '寒冰哨卫', stats: '生命中等 · 远程冰弹', pattern: '地面圆标后射出冰弹', tip: '冰弹出手前离开标记圈', lore: '古灯塔的守望残响，仍会驱逐靠近的旅人。' },
  { kind: 'bear', name: '雪原巨熊', stats: '生命较高 · 冲锋', pattern: '长前摇后直线冲撞', tip: '冲锋开始后立刻侧闪', lore: '它把整片雪坡都当成自己的领地。' },
  { kind: 'owl', name: '月蚀夜枭', stats: '生命偏低 · 飞行羽镖', pattern: '空中盘旋并射出羽镖', tip: '拉开距离或锁定后抢攻', lore: '夜枭的羽上沾着蚀月的灰。' },
  { kind: 'summoner', name: '暗影唤灵师', stats: '生命中等 · 召唤游灵', pattern: '远程施法并唤出蚀影游灵', tip: '优先打断唤灵师本人', lore: '他们把失落的影子重新缝回雪原。' },
  { kind: 'wisp', name: '蚀影游灵', stats: '生命很低 · 近身撕咬', pattern: '快速贴近后短扑', tip: '范围技能可一次清掉', lore: '没有完整形体，只剩一点不肯散去的寒意。' },
  { kind: 'shield', name: '冰晶盾卫', stats: '生命较高 · 正面持盾', pattern: '正面大幅减伤，缓慢逼近', tip: '重攻击或绕到背后', lore: '盾面映着旧神殿的月纹。' },
  { kind: 'assassin', name: '蚀羽刺客', stats: '生命偏低 · 闪现背刺', pattern: '短暂标记后闪到身后', tip: '闪现落地瞬间拉开或反击', lore: '他们只在羽落的空隙里现身。' },
  { kind: 'gargoyle', name: '沉没石像鬼', stats: '生命很高 · 震地', pattern: '环形预警后砸地震波', tip: '震波扩散前离开圆环', lore: '神殿沉没后，石像仍记得守卫的职责。' },
  { kind: 'boss1', name: '冰冠守卫·霜穹', stats: '首领 · 两阶段', pattern: '冰刃横扫、震波，半血后冰柱弹幕', tip: '冰柱落地前离开红圈，狂暴时保持距离', lore: '冰湖灯塔的旧守卫，冠冕已被月蚀冻裂。' },
  { kind: 'boss2', name: '蚀羽林主·幽翎', stats: '首领 · 两阶段', pattern: '羽扇齐射、闪现斩，半血后影涡', tip: '齐射时横向移动，影涡出现就离开中心', lore: '羽毛森林的主人，羽翼上缠着不肯散的夜色。' },
  { kind: 'boss3', name: '月蚀之核·暗月仲裁者', stats: '首领 · 三阶段', pattern: '月镰光束、重力环，后期轨道光刃与狂暴连段', tip: '光刃扫过时贴着空隙闪避，留体力应对连段', lore: '月蚀的核心意志，宣判整片雪原沉入长夜。' },
];

export interface BestiaryCount {
  seen: number;
  kills: number;
}
