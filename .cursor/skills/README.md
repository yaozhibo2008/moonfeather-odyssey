# Moonfeather Odyssey skills

Curated agent skills for the Three.js + TypeScript + Vite action-adventure **月羽远征 Moonfeather Odyssey**.

Install method: clone each public source with `git clone --depth 1`, read `LICENSE` plus every script, then copy `SKILL.md` and necessary reference/script/asset files. No remote pipe installers were run. No API keys were added.

Licenses preserved in this folder:

- [`LICENSE.open-3d-skills`](./LICENSE.open-3d-skills) — MIT, Copyright (c) 2026 exploraX (`Moh4696/open-3d-skills`, copied via `yaozhibo2008/wasteland-boss-rush`)
- [`LICENSE.mengto-skills`](./LICENSE.mengto-skills) — MIT, Copyright (c) 2026 Meng To
- [`LICENSE.threejs-game-skills`](./LICENSE.threejs-game-skills) — MIT, Copyright (c) 2026 Majid Manzarpour

## Installed skills (24)

| Skill Name | Source Repo | License | Script Audit | Intended Use in Moonfeather Odyssey |
| --- | --- | --- | --- | --- |
| `threejs-scene` | [yaozhibo2008/wasteland-boss-rush](https://github.com/yaozhibo2008/wasteland-boss-rush) (Open 3D Skills) | MIT | Pass. Starter JS is local Three.js scene code. Only network URLs are pinned jsDelivr imports for `three@0.169.0`. No eval, secrets, or remote installers. | Lighting, shadows, fog, snow shader patches, quality tiers, procedural geometry for snowfield islands and moonlight. |
| `site-check` | [yaozhibo2008/wasteland-boss-rush](https://github.com/yaozhibo2008/wasteland-boss-rush) (Open 3D Skills) | MIT | Pass. `check.py` drives local Playwright/Pillow screenshots, frame timing, blank-canvas and overflow checks. `serve.py` is a local static server with Range support bound to `127.0.0.1`. No subprocess, secrets, or remote code fetch. | Desktop and phone viewport screenshot self-check after each playable milestone. |
| `game-bosses` | [MengTo/Skills](https://github.com/MengTo/Skills) | MIT | Pass. Offline Node encounter clock, tests, and SVG inspect diagram. No network or process spawn. | Three eclipse bosses: readable tells, committed attacks, phase changes, punish windows. |
| `design-action-combat` | [MengTo/Skills](https://github.com/MengTo/Skills) | MIT | Pass. Markdown only. | Light combo, heavy attack, dodge i-frames, lock-on, hitstop, damage numbers. |
| `build-threejs-enemy-systems` | [MengTo/Skills](https://github.com/MengTo/Skills) | MIT | Pass. Markdown only. | Data-driven definitions for 8+ enemy archetypes. |
| `design-game-encounters` | [MengTo/Skills](https://github.com/MengTo/Skills) | MIT | Pass. Markdown only. | Arena composition, spawn pacing, endless-wave arena, difficulty tiers. |
| `author-game-levels` | [MengTo/Skills](https://github.com/MengTo/Skills) | MIT | Pass. Markdown only. | Readable routes, landmarks, pickups, and encounter zones across five regions. |
| `build-game-camera-controls` | [MengTo/Skills](https://github.com/MengTo/Skills) | MIT | Pass. Markdown only. | Follow camera, lock-on, occlusion, indoor pull-in, touch orbit. |
| `procedural-dungeons` | [MengTo/Skills](https://github.com/MengTo/Skills) | MIT | Pass. Seeded floor generator, connectivity verifier, Three.js blockout, local tests. No network. | Sunken Temple seeded dungeon with treasure rooms, elites, and a visible seed. |
| `game-vfx` | [MengTo/Skills](https://github.com/MengTo/Skills) | MIT | Pass. Offline contact/field audit scripts. Muse Video 2 is an optional study path, not a required API. | Moonfeather Cyclone, Moonlight Judgment, hit sparks, weather-tied combat VFX. |
| `tune-enemy-ai` | [MengTo/Skills](https://github.com/MengTo/Skills) | MIT | Pass. Markdown only. | Melee, ranged, charge, flying, and summoner AI with readable telegraphs. |
| `build-game-audio-feedback` | [MengTo/Skills](https://github.com/MengTo/Skills) | MIT | Pass. Markdown only. | Procedural WebAudio combat/explore/boss mix, mute, mobile unlock. |
| `build-mobile-threejs-games` | [MengTo/Skills](https://github.com/MengTo/Skills) | MIT | Pass. Markdown only. | Virtual stick, action buttons, portrait/landscape HUD, safe areas. |
| `optimize-threejs-games` | [MengTo/Skills](https://github.com/MengTo/Skills) | MIT | Pass. Markdown only. | Draw-call, particle-pool, and low-quality-tier performance pass. |
| `build-game-inventory` | [MengTo/Skills](https://github.com/MengTo/Skills) | MIT | Pass. Markdown only. | Loot, rarity affixes, equipment slots, bag UI, save migration. |
| `ship-web-games` | [MengTo/Skills](https://github.com/MengTo/Skills) | MIT | Pass. Markdown only. | GitHub Pages production build and deployed smoke check. |
| `test-playable-web-games` | [MengTo/Skills](https://github.com/MengTo/Skills) | MIT | Pass. Markdown only. | Save/load, combat, mobile, and completion playthrough matrix. |
| `threejs-game-director` | [majidmanzarpour/threejs-game-skills](https://github.com/majidmanzarpour/threejs-game-skills) | MIT | Pass with omission. `check_evidence.py` only inspects local evidence files. `probe_asset_credentials.sh` was **not copied**: it sources the user shell profile and reports Tripo/Gemini/ElevenLabs key presence. | Phase routing for loop, graphics, VFX, UI, debug, and QA. Procedural art only. |
| `threejs-gameplay-systems` | [majidmanzarpour/threejs-game-skills](https://github.com/majidmanzarpour/threejs-game-skills) | MIT | Pass. `create_threejs_game.py` copies a local Vite scaffold. Scaffold and inspector talk only to localhost. | Core loop, input, camera, collision, hitstop, design brief. |
| `threejs-aaa-graphics-builder` | [majidmanzarpour/threejs-game-skills](https://github.com/majidmanzarpour/threejs-game-skills) | MIT | Pass. Markdown, recipes, and scorecard stills. Mentions optional generators; this project stays procedural. | Heroine, fox companion, lighthouses, snow materials, visual scorecard. |
| `threejs-aaa-vfx-builder` | [majidmanzarpour/threejs-game-skills](https://github.com/majidmanzarpour/threejs-game-skills) | MIT | Pass. Local TypeScript VFX kit, no network. | Signature skill/ultimate VFX, trails, impact post, particle budgets. |
| `threejs-game-ui-designer` | [majidmanzarpour/threejs-game-skills](https://github.com/majidmanzarpour/threejs-game-skills) | MIT | Pass. Markdown only. Optional image-generator mention is unused. | Chinese menus, HUD, skill tree, bag, quest tracker, touch layout. |
| `threejs-qa-release` | [majidmanzarpour/threejs-game-skills](https://github.com/majidmanzarpour/threejs-game-skills) | MIT | Pass. `inspect-threejs-canvas.mjs` launches local Playwright against a given http(s) URL and writes screenshots/JSON. No secrets. | Canvas pixel checks, desktop/mobile captures, release verification. |
| `threejs-debug-profiler` | [majidmanzarpour/threejs-game-skills](https://github.com/majidmanzarpour/threejs-game-skills) | MIT | Pass. Markdown playbook only. | Blank canvas, shader NaN, mobile input, frame-time triage. |

## Skipped or rejected

| Skill | Source | Reason |
| --- | --- | --- |
| `threejs-3d-generator` | threejs-game-skills | Requires Tripo OpenAPI and `TRIPO_API_KEY`. |
| `threejs-audio-generator` | threejs-game-skills | Requires ElevenLabs and `ELEVENLABS_API_KEY`. Game audio will be WebAudio synthesis. |
| `threejs-image-generator` | threejs-game-skills | Requires Gemini image API and `GEMINI_API_KEY`. |
| `threejs-game-director/scripts/probe_asset_credentials.sh` | threejs-game-skills | Sources `~/.zshrc` / `~/.bashrc` and inspects paid-provider API keys. Omitted from the installed director skill. |
| `image-to-3d-character` | MengTo/Skills | Tripo textured-master pipeline. |
| `image-to-rigged-character` | MengTo/Skills | Tripo / Meshy paid generation and rigging. |
| `game-dev-character-model` | MengTo/Skills | Meshy / Tripo / Fil credits; paid account flow. |
| `character-turnaround-sheet` | MengTo/Skills | Prepares sheets for Tripo/Meshy image-to-3D. |
| `character-rig` | MengTo/Skills | Tripo3D multipart rig workflow; heroine is procedural. |
| `video-to-animations` | MengTo/Skills | Muse Video 2 study path; `study.mjs` spawns a child process. |
| `game-dev-combat-animation` | MengTo/Skills | Capture tools `eval()` a fetched localhost driver and depend on a project-specific host. |
| `game-dev-combat-skill-polish` | MengTo/Skills | Image-to-3D polish path plus Chrome child-process filming tools. |
| `pixel-game` and pixel siblings | MengTo/Skills | 2D canvas pixel games, not Three.js 3D. |
| `create-game-vfx` | MengTo/Skills | Overlaps `game-vfx` and `threejs-aaa-vfx-builder`. |
| `build-wayfinder-hud`, `design-glass-game-hud` | MengTo/Skills | Overlap `threejs-game-ui-designer`. |
| `aaa-realism-persistence` | MengTo/Skills | Photoreal polish loop overlapping graphics and QA skills. |
| `simulate-character-cloth` | MengTo/Skills | Blender/GLB cloth workflow; skirt and feathers will be procedural. |
| `build-hybrid-game-assets`, `build-rigged-game-assets` | MengTo/Skills | Imported / AI-generated asset pipelines unused by a procedural build. |
| `build-first-person-spellblade` | MengTo/Skills | First-person camera; this game is third-person. |
| `build-game-map-editor` | MengTo/Skills | Private map-editor tooling, outside the playable game. |
| `author-game-foley` | MengTo/Skills | Overlaps `build-game-audio-feedback`; mentions an Earshot workflow. |
| `texture-3d-game-landscapes`, `3d-sky-background` | MengTo/Skills | Useful, but `threejs-scene` already covers snow, sky, and lighting. Left out to keep the set curated. |
| Other Open 3D Skills | Moh4696/open-3d-skills via wasteland-boss-rush | The screened wasteland install kept only `threejs-scene` and `site-check`. |
| MengTo web-design, illustration, video-editing, workflow, mac-development | MengTo/Skills | Not Three.js action-adventure development. |

Sources 1–3 already produced 24 relevant, licensed, non-overlapping skills, so no extra skill repositories were installed.
