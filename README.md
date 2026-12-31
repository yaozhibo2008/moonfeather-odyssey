# 月羽远征 Moonfeather Odyssey

Three.js + TypeScript + Vite 第三人称动作冒险。穿越五座雪原区域，修复月光灯塔，收集三十片月羽。

操作：WASD 移动，J/K 轻击与重击，空格闪避，Q/R 技能，F 交互，T 技能树，B 背包，H 喝药。已点亮的灯塔可以传送。

- 试玩：https://yaozhibo2008.github.io/moonfeather-odyssey/  
  若链接尚未生效，请在仓库 Settings → Pages 将 Source 设为 GitHub Actions。当前集成令牌无法自行创建 Pages 站点。
- 技能说明：[`.cursor/skills/README.md`](./.cursor/skills/README.md)

本地开发：

```bash
npm install
npm run dev
```

生产构建：`npm run build`。推送到 `main` 后由 GitHub Actions 部署到 GitHub Pages。

