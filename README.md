# 月羽远征 Moonfeather Odyssey

《月羽远征》是一款用 Three.js + TypeScript + Vite 制作的第三人称动作冒险。你将扮演月羽旅人，穿越雪原营地、冰湖、羽毛森林、沉没神殿与月蚀竞技场，修复五座月光灯塔，收集三十片月羽，并在终局击败暗月仲裁者。

**在线试玩：** [https://yaozhibo2008.github.io/moonfeather-odyssey/](https://yaozhibo2008.github.io/moonfeather-odyssey/)

## 操作

| 动作 | 键盘 + 鼠标 | 移动端触控 | 手柄 |
| --- | --- | --- | --- |
| 移动 | WASD | 左侧虚拟摇杆 | 左摇杆 |
| 视角 | 鼠标拖动 / 锁定时自动跟随 | 右侧空白区域拖动 | 右摇杆 |
| 轻攻击 / 重攻击 | J / K 或鼠标左键 / 右键 | 攻击 / 重击 | X / Y |
| 闪避 | 空格 | 闪避 | A |
| 月羽旋风 / 月光审判 | Q / R | 旋风 / 审判 | LB / RB |
| 锁定 / 交互 | Tab / F | 锁定 / 交互 | 右摇杆按下 / B |
| 背包 / 技能 / 喝药 | B / T / H | 背包 / 喝药 | 菜单键组合见操作说明 |
| 暂停 | Esc | 暂停 | Start |

已点亮的灯塔可以传送。设置中可重绑按键，并调整画质、音乐、音效、震屏、伤害数字与色弱高亮。

## 核心内容

- 五座雪原区域、八类以上敌人、三位月蚀首领，以及可读的地面预警与阶段转换。
- 轻攻击连段、重击破盾、闪避无敌、完美闪避、技能与大招。
- 装备掉落、四档稀有度、背包比较、露娜商店与格林锻造（+1 至 +10）。
- 升级曲线按区域推进：冰湖约 Lv1–4，森林约 Lv4–7，神殿约 Lv7–10，竞技场约 Lv10–13。
- 轻松 / 普通 / 月蚀三档难度，通关后可开启新周目+。

## 扩展内容

- 沉没神殿种子地牢：随机房间、精英守卫与宝箱。
- 月蚀竞技场无尽波次、波间强化与本地排行。
- 月狐同伴：协助拾取，并在危急时治疗。
- 图鉴与成就、拍照模式、支线委托、教程与过场。
- 程序化 WebAudio 分层配乐：营地、探索、战斗、首领、地牢与胜利会平滑交叉淡化。

## 本地运行

```bash
npm install
npm run dev
```

生产构建：`npm run build`。推送到 `main` 后由 GitHub Actions 部署到 GitHub Pages。

## 二十四项精选技能

本项目按下列已安装技能推进设计、实现与验收，完整清单见 [`.cursor/skills/README.md`](./.cursor/skills/README.md)。

1. `threejs-scene` — 场景光照、雾效与程序化雪原
2. `site-check` — 桌面与手机视口自检
3. `game-bosses` — 首领预警、阶段与惩罚窗口
4. `design-action-combat` — 连段、闪避、硬直与打击反馈
5. `build-threejs-enemy-systems` — 敌人原型与数据定义
6. `design-game-encounters` — 遭遇编排与难度验证
7. `author-game-levels` — 区域路线、地标与遭遇空间
8. `build-game-camera-controls` — 跟随、锁定、遮挡与室内拉近
9. `procedural-dungeons` — 种子地牢生成与连通校验
10. `game-vfx` — 技能、命中与天气相关特效
11. `tune-enemy-ai` — 近战、远程、冲锋与召唤行为
12. `build-game-audio-feedback` — 程序化音效与自适应配乐
13. `build-mobile-threejs-games` — 虚拟摇杆、多点触控与横竖屏
14. `optimize-threejs-games` — 绘制调用、对象池与画质档
15. `build-game-inventory` — 掉落、词缀、装备与存档
16. `ship-web-games` — 生产构建与 Pages 发布
17. `test-playable-web-games` — 可玩流程与回归验证
18. `threejs-game-director` — 阶段规划与制作节奏
19. `threejs-gameplay-systems` — 输入、循环、碰撞与核心循环
20. `threejs-aaa-graphics-builder` — 角色、同伴与场景视觉
21. `threejs-aaa-vfx-builder` — 招牌技能与打击特效
22. `threejs-game-ui-designer` — 中文菜单、HUD 与触控布局
23. `threejs-qa-release` — 画布检查与发布验收
24. `threejs-debug-profiler` — 空白画布、性能与输入排查
