import type { Settings } from '../core/settings';
import { QUESTS, RARITY_NAME, SKILLS } from '../content/data';
import { describeItem, sellValue, type Item } from '../progress/inventory';
import { FORGE_ATK, forgeCost, shopPrice } from '../progress/balance';

export type UiMode = 'title' | 'play' | 'pause' | 'settings' | 'help' | 'dialogue' | 'dead' | 'bag' | 'skills' | 'shop' | 'forge' | 'travel' | 'victory' | 'diff' | 'dungeon' | 'perk' | 'endless' | 'board' | 'codex' | 'photo' | 'quests' | 'cutscene' | 'tutorial';

export interface HudState {
  hp: number;
  maxHp: number;
  stamina: number;
  lunar: number;
  skillCd: number;
  skillMax: number;
  ultReady: boolean;
  region: string;
  banner: string;
  fps: number;
  showFps: boolean;
  bossHp: number;
  bossMax: number;
  bossName: string;
  bossVisible: boolean;
  prompt: string;
  lockName: string;
  objective: string;
  level: number;
  gold: number;
  potions: number;
  feathers: number;
  runInfo: string;
  gamepad: boolean;
  toast: string;
  reticle: { x: number; y: number } | null;
}

export class Overlay {
  readonly root: HTMLElement;
  mode: UiMode = 'title';
  settingsFrom: UiMode = 'title';
  onContinue?: () => void;
  onNew?: () => void;
  onResume?: () => void;
  onSave?: () => void;
  onTitle?: () => void;
  onSettings?: (s: Settings) => void;
  onDialogueClose?: () => void;
  onPanelClose?: () => void;
  onEquip?: (uid: string) => void;
  onSell?: (uid: string) => void;
  onSkill?: (id: string) => void;
  onBuy?: (kind: string) => void;
  onForge?: (slot: 'weapon' | 'amulet') => void;
  onTravel?: (id: number) => void;
  onVictoryClose?: () => void;
  onNgPlus?: () => void;
  onDifficulty?: (d: string) => void;
  onDungeonStart?: (seed: string) => void;
  onPerk?: (id: string) => void;
  onEndlessStart?: () => void;
  onCodexTab?: (tab: string) => void;
  onPhotoFilter?: (id: string) => void;
  onPhotoFov?: (v: number) => void;
  onPhotoHide?: () => void;
  onPhotoSave?: () => void;
  onPhotoExit?: () => void;
  onCutsceneNext?: () => void;
  onCutsceneSkip?: () => void;
  onTutorialSkip?: () => void;
  onRebind?: (action: string) => void;
  onResetBinds?: () => void;
  onAccess?: (s: Settings) => void;
  onSide?: (id: string) => void;
  onQuests?: () => void;
  onForgeOpen?: () => void;
  onShopOpen?: () => void;
  onBag?: () => void;
  onSkills?: () => void;
  onHudSettings?: () => void;
  onSettingsBack?: () => void;
  cleared = false;
  settings: Settings;
  hasSave = false;
  private lastFpsText = '';

  constructor(root: HTMLElement, settings: Settings) {
    this.root = root;
    this.settings = settings;
    this.root.innerHTML = this.shell();
    this.bind();
  }

  setMode(mode: UiMode): void {
    this.mode = mode;
    this.root.dataset.mode = mode;
    for (const id of ['title', 'pause', 'settings', 'help', 'dialogue', 'dead', 'bag', 'skills', 'shop', 'forge', 'travel', 'victory', 'diff', 'dungeon', 'perk', 'endless', 'board', 'codex', 'photo', 'quests', 'cutscene', 'tutorial']) {
      this.el(`#${id}`).hidden = mode !== id;
    }
    const hud = this.el('#hud');
    hud.hidden = !(mode === 'play' || mode === 'dialogue' || mode === 'pause' || mode === 'tutorial');
    const coarse = matchMedia('(pointer: coarse)').matches || innerWidth < 900;
    this.el('#touch').hidden = !(mode === 'play' && coarse);
    (this.el('#btn-continue') as HTMLButtonElement).disabled = !this.hasSave;
    this.el('#btn-ng').hidden = !this.cleared;
  }

  setDialogue(name: string, text: string, actions: { id: string; label: string }[] = []): void {
    this.el('#dlg-name').textContent = name;
    this.el('#dlg-text').textContent = text;
    const box = this.el('#dlg-actions');
    box.innerHTML = '';
    for (const a of actions) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = a.label;
      b.dataset.dlg = a.id;
      box.appendChild(b);
    }
  }

  updateHud(h: HudState): void {
    (this.el('#hp-fill') as HTMLElement).style.width = `${(h.hp / h.maxHp) * 100}%`;
    (this.el('#st-fill') as HTMLElement).style.width = `${Math.min(100, h.stamina)}%`;
    (this.el('#ln-fill') as HTMLElement).style.width = `${h.lunar}%`;
    this.el('#hp-text').textContent = `${Math.ceil(h.hp)}/${Math.ceil(h.maxHp)}`;
    this.el('#st-text').textContent = `${Math.round(h.stamina)}`;
    this.el('#ln-text').textContent = `${Math.round(h.lunar)}`;
    this.el('#region').textContent = h.region;
    this.el('#objective-text').textContent = h.objective;
    this.el('#banner').textContent = h.banner;
    this.el('#banner').hidden = !h.banner;
    this.el('#prompt').textContent = h.prompt;
    this.el('#prompt').hidden = !h.prompt;
    this.el('#lock-name').textContent = h.lockName;
    this.el('#lock-name').hidden = !h.lockName;
    const reticle = this.el('#lock-reticle');
    reticle.hidden = !h.reticle;
    if (h.reticle) {
      reticle.style.left = `${h.reticle.x}px`;
      reticle.style.top = `${h.reticle.y}px`;
    }
    const fps = this.el('#fps');
    fps.hidden = !h.showFps;
    if (h.showFps) {
      const text = `${h.fps.toFixed(0)} FPS`;
      if (text !== this.lastFpsText) {
        fps.textContent = text;
        this.lastFpsText = text;
      }
    }
    const boss = this.el('#bossbar');
    boss.hidden = !h.bossVisible;
    this.el('#boss-name').textContent = h.bossName;
    (this.el('#boss-fill') as HTMLElement).style.width = `${(h.bossHp / Math.max(1, h.bossMax)) * 100}%`;
    const pip = this.el('#skill-cd');
    const cdRatio = Math.max(0, Math.min(1, h.skillCd / Math.max(0.01, h.skillMax)));
    pip.querySelector('b')!.textContent = h.skillCd > 0 ? h.skillCd.toFixed(1) : 'Q';
    (pip.querySelector('i') as HTMLElement).style.height = `${cdRatio * 100}%`;
    pip.classList.toggle('cooling', h.skillCd > 0);
    this.el('#ult-pip').classList.toggle('ready', h.ultReady);
    this.el('#ln-fill').parentElement?.parentElement?.classList.toggle('ready', h.ultReady);
    this.paintTouchCd('[data-act="skill"]', h.skillCd, cdRatio, false);
    this.paintTouchCd('[data-act="ult"]', h.ultReady ? 0 : 1, h.ultReady ? 0 : 1 - h.lunar / 100, h.ultReady);
    this.el('#meta').textContent = `Lv.${h.level}  金${h.gold}  药${h.potions}  羽${h.feathers}/30`;
    const run = this.el('#runinfo');
    run.textContent = h.runInfo;
    run.hidden = !h.runInfo;
    this.el('#pad').hidden = !h.gamepad;
    const toast = this.el('#toast');
    toast.textContent = h.toast;
    toast.hidden = !h.toast;
  }

  renderBag(bag: Item[], weapon: Item | null, amulet: Item | null): void {
    const eq = this.el('#bag-equip');
    eq.innerHTML = `${this.equipLine('武器', weapon)}<br>${this.equipLine('护符', amulet)}`;
    const list = this.el('#bag-list');
    list.innerHTML = '';
    if (!bag.length) {
      list.innerHTML = '<p class="empty-note">背包是空的。击败敌人、打开宝箱或购买装备匣后，战利品会出现在这里。</p>';
      return;
    }
    for (const it of bag) {
      const row = document.createElement('div');
      row.className = 'item-row';
      const equipped = it.slot === 'weapon' ? weapon : amulet;
      const stats = describeItem(it).split('\n')[1] ?? '';
      row.innerHTML = `<span>${this.itemTitle(it)}<br>${stats}<br>${this.compareText(it, equipped)}</span>`;
      const eqb = document.createElement('button');
      eqb.textContent = '装备';
      eqb.onclick = () => this.onEquip?.(it.uid);
      const sell = document.createElement('button');
      sell.textContent = `出售 ${sellValue(it)}`;
      sell.onclick = () => this.onSell?.(it.uid);
      row.append(eqb, sell);
      list.appendChild(row);
    }
  }

  renderShop(weapon: Item | null, amulet: Item | null, gold: number, discount = false): void {
    this.el('#shop-equip').innerHTML = `金币 ${gold}${discount ? ' · 八五折' : ''}<br>${this.equipLine('武器', weapon)}<br>${this.equipLine('护符', amulet)}`;
    const potion = this.root.querySelector('[data-buy="potion"]');
    const crate = this.root.querySelector('[data-buy="crate"]');
    const shard = this.root.querySelector('[data-buy="shard"]');
    if (potion) potion.textContent = `治疗药水 ${shopPrice('potion', discount)}金 · 恢复生命`;
    if (crate) crate.textContent = `装备匣 ${shopPrice('crate', discount)}金 · 随机武器或护符`;
    if (shard) shard.textContent = `强化碎片 ${shopPrice('shard', discount)}金 · 用于铁匠强化`;
  }

  private paintTouchCd(sel: string, cd: number, ratio: number, ready: boolean): void {
    const btn = this.root.querySelector(sel) as HTMLElement | null;
    if (!btn) return;
    const fill = btn.querySelector('i');
    const label = btn.querySelector('b');
    if (fill) (fill as HTMLElement).style.height = `${Math.max(0, Math.min(1, ratio)) * 100}%`;
    if (label) label.textContent = cd > 0 && sel.includes('skill') ? cd.toFixed(1) : (sel.includes('ult') ? '审判' : '旋风');
    btn.classList.toggle('cooling', cd > 0 && !ready);
    btn.classList.toggle('ready', ready);
  }

  private itemTitle(it: Item): string {
    return `<em class="rarity ${it.rarity}">${RARITY_NAME[it.rarity]}</em> ${it.name} +${it.upgrade}`;
  }

  private equipLine(label: string, it: Item | null): string {
    return it ? `${label}：${this.itemTitle(it)}` : `${label}：无`;
  }

  private compareText(item: Item, equipped: Item | null): string {
    const sum = (it: Item | null, key: string) => it ? it.affixes.filter((a) => a.key === key).reduce((n, a) => n + a.value, 0) + (key === 'atk' ? it.upgrade * FORGE_ATK : 0) : 0;
    const keys = ['atk', 'crit', 'speed'] as const;
    return keys.map((k) => {
      const d = Math.round((sum(item, k) - sum(equipped, k)) * 10) / 10;
      const label = k === 'atk' ? '攻击' : k === 'crit' ? '暴击' : '移速';
      const cls = d > 0 ? 'up' : d < 0 ? 'down' : 'same';
      return `<em class="delta ${cls}">${label} ${d >= 0 ? '+' : ''}${d}</em>`;
    }).join(' ');
  }

  renderForge(weapon: Item | null, amulet: Item | null): void {
    const line = (label: string, it: Item | null) => {
      if (!it) return `${label}：未装备`;
      const next = Math.min(10, it.upgrade + 1);
      const gain = next > it.upgrade ? ` · 攻击 +${FORGE_ATK} · ${forgeCost(it.upgrade)}金+1碎片` : ' · 已满级';
      return `${label}：${this.itemTitle(it)} → +${next}${gain}`;
    };
    this.el('#forge-info').innerHTML = `${line('武器', weapon)}<br>${line('护符', amulet)}`;
  }

  renderSkills(points: number, ranks: Record<string, number>): void {
    this.el('#skill-points').textContent = `技能点 ${points}`;
    const list = this.el('#skill-list');
    list.innerHTML = '';
    for (const s of SKILLS) {
      const row = document.createElement('div');
      row.className = 'item-row';
      const rank = ranks[s.id] ?? 0;
      row.innerHTML = `<span>${s.name} ${rank}/${s.max} · ${s.desc}</span>`;
      const b = document.createElement('button');
      b.textContent = '点亮';
      b.disabled = points <= 0 || rank >= s.max;
      b.onclick = () => this.onSkill?.(s.id);
      row.appendChild(b);
      list.appendChild(row);
    }
  }

  renderTravel(lights: { id: number; name: string; lit: boolean }[]): void {
    const list = this.el('#travel-list');
    list.innerHTML = '';
    for (const l of lights) {
      const b = document.createElement('button');
      b.textContent = l.lit ? `前往${l.name}` : `${l.name}（未修复）`;
      b.disabled = !l.lit;
      b.onclick = () => this.onTravel?.(l.id);
      list.appendChild(b);
    }
  }

  renderVictory(text: string): void {
    this.el('#victory-text').textContent = text;
  }

  drawMinimap(
    player: { x: number; z: number; yaw: number },
    foes: { x: number; z: number; kind: string; alive: boolean }[],
    lights: { x: number; z: number; lit: boolean }[],
    extras: { x: number; z: number; color: string }[] = [],
  ): void {
    const c = this.el('#minimap') as HTMLCanvasElement;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const w = c.width;
    const h = c.height;
    ctx.fillStyle = '#152033';
    ctx.fillRect(0, 0, w, h);
    const map = (x: number, z: number) => ({
      x: ((x + 55) / 200) * w,
      y: ((300 - z) / 340) * h,
    });
    const blot = (x: number, z: number, r: number, color: string) => {
      const p = map(x, z);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    };
    blot(0, 0, 10, '#d7c39a');
    blot(0, 70, 12, '#6aa7c8');
    blot(90, 90, 12, '#7aa888');
    blot(86, 168, 11, '#8a90b0');
    blot(0, 262, 12, '#8a6a98');
    for (const l of lights) {
      const p = map(l.x, l.z);
      ctx.fillStyle = l.lit ? '#dfe9ff' : '#5a6a88';
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
    for (const e of extras) {
      const p = map(e.x, e.z);
      ctx.fillStyle = e.color;
      ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
    }
    for (const f of foes) {
      if (!f.alive) continue;
      const p = map(f.x, f.z);
      ctx.fillStyle = f.kind.startsWith('boss') ? '#ff8a8a' : '#f0c27a';
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
    const me = map(player.x, player.z);
    ctx.save();
    ctx.translate(me.x, me.y);
    ctx.rotate(-player.yaw);
    ctx.fillStyle = '#c9b6ff';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4, 5);
    ctx.lineTo(-4, 5);
    ctx.fill();
    ctx.restore();
  }

  questText(step: number): string {
    const q = QUESTS.find((x) => x.step === step) ?? QUESTS[QUESTS.length - 1];
    return `${q.title}：${q.detail}`;
  }

  private el(sel: string): HTMLElement {
    return this.root.querySelector(sel) as HTMLElement;
  }

  private shell(): string {
    return `
      <div id="hud" hidden>
        <div class="hud-top">
          <div class="hud-tl">
            <div class="meter"><span>生命</span><b id="hp-text">100/100</b><i><em id="hp-fill"></em></i></div>
            <div class="meter stamina"><span>体力</span><b id="st-text">100</b><i><em id="st-fill"></em></i></div>
            <div class="meter lunar"><span>月辉</span><b id="ln-text">0</b><i><em id="ln-fill"></em></i></div>
            <div id="meta">Lv.1</div>
            <div id="runinfo" hidden></div>
            <div id="objective"><span class="obj-kicker">任务</span><span id="objective-text">与苏澜对话</span></div>
          </div>
          <div id="bossbar" hidden><span id="boss-name"></span><i><em id="boss-fill"></em></i></div>
          <div class="hud-tr">
            <canvas id="minimap" width="148" height="148"></canvas>
            <div id="region">雪原营地</div>
            <div class="hud-menu">
              <button type="button" id="btn-pause" class="icon-btn">暂停</button>
              <button type="button" id="btn-bag" class="icon-btn">背包</button>
              <button type="button" id="btn-skills" class="icon-btn">技能</button>
              <button type="button" id="btn-codex" class="icon-btn">图鉴</button>
              <button type="button" id="btn-quests" class="icon-btn">任务</button>
              <button type="button" id="btn-photo" class="icon-btn">拍照</button>
              <button type="button" id="btn-hud-settings" class="icon-btn">设置</button>
            </div>
          </div>
        </div>
        <div id="pad" hidden>手柄已连接</div>
        <div id="toast" hidden></div>
        <div id="banner" hidden></div>
        <div id="prompt" hidden></div>
        <div id="lock-name" hidden></div>
        <div id="lock-reticle" hidden></div>
        <div id="fps" hidden></div>
        <div class="skill-pip" id="skill-cd"><i></i><b>Q</b></div>
        <div class="skill-pip ult" id="ult-pip">R</div>
      </div>
      <div id="title">
        <div class="title-card">
          <p class="eyebrow">月蚀雪原 · 第一夜</p>
          <h1>月羽远征</h1>
          <p class="en">Moonfeather Odyssey</p>
          <div class="menu-col">
            <button type="button" id="btn-continue">继续游戏</button>
            <button type="button" id="btn-new">新游戏</button>
            <button type="button" id="btn-ng" hidden>新周目+</button>
            <button type="button" id="btn-settings">设置</button>
            <button type="button" id="btn-help">操作说明</button>
          </div>
        </div>
      </div>
      <div id="pause" hidden>
        <div class="panel">
          <h2>暂停</h2>
          <button type="button" id="btn-resume">继续</button>
          <button type="button" id="btn-save">保存进度</button>
          <button type="button" id="btn-pause-settings">设置</button>
          <button type="button" id="btn-pause-photo">拍照模式</button>
          <button type="button" id="btn-quit">返回标题</button>
        </div>
      </div>
      <div id="settings" hidden>
        <div class="panel">
          <h2>设置</h2>
          <div class="panel-body">
          <label>画质
            <select id="set-quality">
              <option value="high">高</option>
              <option value="medium">中</option>
              <option value="low">低</option>
            </select>
          </label>
          <label class="row"><input type="checkbox" id="set-fps" /> 显示帧率</label>
          <label>音乐 <input type="range" id="set-music" min="0" max="1" step="0.01" /></label>
          <label>音效 <input type="range" id="set-sfx" min="0" max="1" step="0.01" /></label>
          <div class="tab-row">
            <button type="button" data-settab="base">画面</button>
            <button type="button" data-settab="binds">按键设置</button>
            <button type="button" data-settab="access">无障碍</button>
          </div>
          <div id="set-base">
          <label class="row"><input type="checkbox" id="set-shake" /> 屏幕震动</label>
          <label>难度
            <select id="set-diff">
              <option value="relaxed">轻松</option>
              <option value="normal">普通</option>
              <option value="eclipse">月蚀</option>
            </select>
          </label>
          </div>
          <div id="set-binds" hidden>
            <div id="bind-list"></div>
            <p id="bind-note"></p>
            <button type="button" id="btn-binds-reset">恢复默认</button>
          </div>
          <div id="set-access" hidden>
            <label>震屏强度 <input type="range" id="set-shake-int" min="0" max="1" step="0.05" /></label>
            <label class="row"><input type="checkbox" id="set-dmgnum" /> 显示伤害数字</label>
            <label class="row"><input type="checkbox" id="set-colorblind" /> 色弱友好敌人高亮</label>
          </div>
          </div>
          <button type="button" id="btn-settings-back">返回</button>
        </div>
      </div>
      <div id="help" hidden>
        <div class="panel wide">
          <h2>操作说明</h2>
          <p>WASD 移动，鼠标视角，空格闪避，J/左键轻攻击，K/右键重攻击，Q 月羽旋风，R 月光审判，Tab 锁定，F 交互，T 技能树，B 背包，H 喝药，Esc 暂停。</p>
          <p>手机：左侧摇杆，右侧按钮。竖屏与横屏均可游玩。</p>
          <button type="button" id="btn-help-back">返回</button>
        </div>
      </div>
      <div id="dialogue" hidden>
        <div class="dialogue-card">
          <strong id="dlg-name"></strong>
          <p id="dlg-text"></p>
          <div id="dlg-actions"></div>
          <button type="button" id="btn-dlg">继续</button>
        </div>
      </div>
      <div id="dead" hidden>
        <div class="panel">
          <h2>月华暂熄</h2>
          <p>你在雪原上倒下了。可从营地重新起身。</p>
          <button type="button" id="btn-revive">在营地苏醒</button>
        </div>
      </div>
      <div id="bag" hidden>
        <div class="panel wide">
          <h2>背包</h2>
          <div class="panel-body">
            <p id="bag-equip"></p>
            <div id="bag-list"></div>
          </div>
          <button type="button" class="btn-close">关闭</button>
        </div>
      </div>
      <div id="skills" hidden>
        <div class="panel wide">
          <h2>技能树</h2>
          <div class="panel-body">
            <p id="skill-points"></p>
            <div id="skill-list"></div>
          </div>
          <button type="button" class="btn-close">关闭</button>
        </div>
      </div>
      <div id="shop" hidden>
        <div class="panel">
          <h2>行商·露娜</h2>
          <div class="panel-body">
            <p id="shop-equip"></p>
            <button type="button" data-buy="potion">治疗药水 18金 · 恢复生命</button>
            <button type="button" data-buy="crate">装备匣 40金 · 随机武器或护符</button>
            <button type="button" data-buy="shard">强化碎片 25金 · 用于铁匠强化</button>
          </div>
          <button type="button" class="btn-close">离开</button>
        </div>
      </div>
      <div id="forge" hidden>
        <div class="panel">
          <h2>铁匠·格林</h2>
          <div class="panel-body">
            <p id="forge-info"></p>
            <button type="button" data-forge="weapon">强化武器</button>
            <button type="button" data-forge="amulet">强化护符</button>
          </div>
          <button type="button" class="btn-close">离开</button>
        </div>
      </div>
      <div id="travel" hidden>
        <div class="panel">
          <h2>灯塔传送</h2>
          <div id="travel-list"></div>
          <button type="button" class="btn-close">取消</button>
        </div>
      </div>
      <div id="victory" hidden>
        <div class="panel">
          <h2>银月重明</h2>
          <p id="victory-text"></p>
          <button type="button" id="btn-victory">继续漫游</button>
          <button type="button" id="btn-victory-ng">开启新周目+</button>
        </div>
      </div>
      <div id="diff" hidden>
        <div class="panel">
          <h2>选择难度</h2>
          <button type="button" data-diff="relaxed">轻松 · 敌人更弱，收益略低</button>
          <button type="button" data-diff="normal">普通 · 标准旅程</button>
          <button type="button" data-diff="eclipse">月蚀 · 敌人更强，掉落更好</button>
          <button type="button" class="btn-close">返回</button>
        </div>
      </div>
      <div id="dungeon" hidden>
        <div class="panel">
          <h2>沉没神殿地牢</h2>
          <p>同一串种子会生成同一座地牢。可随机，也可自己填写。</p>
          <label>种子 <input id="dungeon-seed" type="text" maxlength="32" /></label>
          <button type="button" id="btn-dungeon-random">随机种子并进入</button>
          <button type="button" id="btn-dungeon-go">使用此种子进入</button>
          <button type="button" class="btn-close">离开</button>
        </div>
      </div>
      <div id="perk" hidden>
        <div class="panel">
          <h2>波间强化</h2>
          <div id="perk-list" class="perk-row"></div>
        </div>
      </div>
      <div id="endless" hidden>
        <div class="panel">
          <h2>无尽试炼</h2>
          <p id="endless-text"></p>
          <button type="button" id="btn-endless-go">开始试炼</button>
          <button type="button" id="btn-board">最高纪录</button>
          <button type="button" class="btn-close">离开</button>
        </div>
      </div>
      <div id="board" hidden>
        <div class="panel wide">
          <h2>无尽最高纪录</h2>
          <div id="board-list"></div>
          <button type="button" class="btn-close">关闭</button>
        </div>
      </div>
      <div id="codex" hidden>
        <div class="panel wide">
          <h2>图鉴与成就</h2>
          <div class="panel-body">
            <div class="tab-row">
              <button type="button" data-codex="ach">成就</button>
              <button type="button" data-codex="best">敌人图鉴</button>
              <button type="button" data-codex="feather">月羽图鉴</button>
            </div>
            <p id="codex-count"></p>
            <div id="codex-list"></div>
          </div>
          <button type="button" class="btn-close">关闭</button>
        </div>
      </div>
      <div id="quests" hidden>
        <div class="panel wide">
          <h2>任务</h2>
          <div class="panel-body">
            <div id="quest-list"></div>
          </div>
          <button type="button" class="btn-close">关闭</button>
        </div>
      </div>
      <div id="photo" hidden>
        <div class="photo-bar" id="photo-bar">
          <button type="button" data-filter="none">原色</button>
          <button type="button" data-filter="moon">月蓝冷调</button>
          <button type="button" data-filter="frost">霜雪胶片</button>
          <button type="button" data-filter="eclipse">日蚀高对比</button>
          <button type="button" data-filter="dream">柔和梦境</button>
          <label>视野 <input id="photo-fov" type="range" min="30" max="80" value="50" /></label>
          <button type="button" id="btn-photo-hide">隐藏工具栏</button>
          <button type="button" id="btn-photo-save">导出截图</button>
          <button type="button" id="btn-photo-exit">退出拍照</button>
        </div>
      </div>
      <div id="cutscene" hidden>
        <div class="letterbox top"></div>
        <div class="cut-card">
          <strong id="cut-name"></strong>
          <p id="cut-text"></p>
          <button type="button" id="btn-cut-next">继续</button>
          <button type="button" id="btn-cut-skip">跳过</button>
        </div>
        <div class="letterbox bot"></div>
      </div>
      <div id="tutorial" hidden>
        <div class="tutorial-card">
          <strong>新手引导</strong>
          <p id="tut-text"></p>
          <button type="button" id="btn-tut-skip">跳过教程</button>
        </div>
      </div>
      <div id="touch" hidden>
        <div id="stick-zone"><div id="stick"><i id="knob"></i></div></div>
        <div class="touch-look" id="lookzone"></div>
        <div class="touch-actions">
          <button type="button" data-act="lock">锁定</button>
          <button type="button" data-act="interact">交互</button>
          <button type="button" data-act="skill" class="touch-skill"><i></i><b>旋风</b></button>
          <button type="button" data-act="ult" class="touch-ult"><i></i><b>审判</b></button>
          <button type="button" data-act="dodge">闪避</button>
          <button type="button" data-act="heavy">重击</button>
          <button type="button" data-act="light" class="atk">攻击</button>
          <button type="button" data-act="bag" class="touch-menu">背包</button>
          <button type="button" data-act="potion">喝药</button>
        </div>
      </div>
    `;
  }

  private bind(): void {
    const click = (id: string, fn: () => void) => this.el(id).addEventListener('click', fn);
    click('#btn-continue', () => this.onContinue?.());
    click('#btn-new', () => this.setMode('diff'));
    click('#btn-ng', () => this.onNgPlus?.());
    click('#btn-victory-ng', () => this.onNgPlus?.());
    click('#btn-dungeon-random', () => this.onDungeonStart?.(''));
    click('#btn-dungeon-go', () => this.onDungeonStart?.((this.el('#dungeon-seed') as HTMLInputElement).value.trim()));
    click('#btn-endless-go', () => this.onEndlessStart?.());
    click('#btn-board', () => this.setMode('board'));
    this.root.querySelectorAll<HTMLButtonElement>('[data-diff]').forEach((b) => {
      b.addEventListener('click', () => this.onDifficulty?.(b.dataset.diff ?? 'normal'));
    });
    click('#btn-settings', () => {
      this.settingsFrom = 'title';
      this.syncSettingsForm();
      this.setMode('settings');
    });
    click('#btn-help', () => this.setMode('help'));
    click('#btn-help-back', () => this.setMode('title'));
    click('#btn-pause', () => this.setMode('pause'));
    click('#btn-bag', () => this.onBag?.());
    click('#btn-skills', () => this.onSkills?.());
    click('#btn-codex', () => { this.setMode('codex'); this.onCodexTab?.('ach'); });
    click('#btn-quests', () => { this.setMode('quests'); this.onQuests?.(); });
    click('#btn-photo', () => this.onPhotoFilter?.('open'));
    click('#btn-hud-settings', () => this.onHudSettings?.());
    click('#btn-pause-photo', () => this.onPhotoFilter?.('open'));
    click('#btn-photo-hide', () => this.onPhotoHide?.());
    click('#btn-photo-save', () => this.onPhotoSave?.());
    click('#btn-photo-exit', () => this.onPhotoExit?.());
    click('#btn-cut-next', () => this.onCutsceneNext?.());
    click('#btn-cut-skip', () => this.onCutsceneSkip?.());
    click('#btn-tut-skip', () => this.onTutorialSkip?.());
    click('#btn-binds-reset', () => this.onResetBinds?.());
    this.root.querySelectorAll<HTMLButtonElement>('[data-codex]').forEach((b) => b.addEventListener('click', () => this.onCodexTab?.(b.dataset.codex ?? 'ach')));
    this.root.querySelectorAll<HTMLButtonElement>('[data-filter]').forEach((b) => b.addEventListener('click', () => this.onPhotoFilter?.(b.dataset.filter ?? 'none')));
    this.root.querySelectorAll<HTMLButtonElement>('[data-settab]').forEach((b) => b.addEventListener('click', () => this.showSettingsTab(b.dataset.settab ?? 'base')));
    (this.el('#photo-fov') as HTMLInputElement).addEventListener('input', (e) => this.onPhotoFov?.(Number((e.target as HTMLInputElement).value)));
    click('#btn-resume', () => this.onResume?.());
    click('#btn-save', () => this.onSave?.());
    click('#btn-pause-settings', () => {
      this.settingsFrom = 'pause';
      this.syncSettingsForm();
      this.setMode('settings');
    });
    click('#btn-quit', () => this.onTitle?.());
    click('#btn-settings-back', () => this.onSettingsBack ? this.onSettingsBack() : this.setMode(this.settingsFrom));
    click('#btn-dlg', () => this.onDialogueClose?.());
    click('#btn-revive', () => this.onResume?.());
    click('#btn-victory', () => this.onVictoryClose?.());
    this.root.querySelectorAll('.btn-close').forEach((b) => b.addEventListener('click', () => this.onPanelClose?.()));
    this.root.querySelectorAll<HTMLButtonElement>('[data-buy]').forEach((b) => {
      b.addEventListener('click', () => this.onBuy?.(b.dataset.buy ?? ''));
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-forge]').forEach((b) => {
      b.addEventListener('click', () => this.onForge?.((b.dataset.forge as 'weapon' | 'amulet') ?? 'weapon'));
    });
    this.el('#dlg-actions').addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t.dataset.dlg === 'shop') { this.setMode('shop'); this.onShopOpen?.(); }
      if (t.dataset.dlg === 'forge') { this.setMode('forge'); this.onForgeOpen?.(); }
      if (t.dataset.dlg === 'travel') this.setMode('travel');
      if (t.dataset.dlg === 'diff-relaxed') this.onDifficulty?.('relaxed');
      if (t.dataset.dlg === 'diff-normal') this.onDifficulty?.('normal');
      if (t.dataset.dlg === 'diff-eclipse') this.onDifficulty?.('eclipse');
      if (t.dataset.dlg?.startsWith('side-')) this.onSide?.(t.dataset.dlg);
    });

    const q = this.el('#set-quality') as HTMLSelectElement;
    const fps = this.el('#set-fps') as HTMLInputElement;
    const music = this.el('#set-music') as HTMLInputElement;
    const sfx = this.el('#set-sfx') as HTMLInputElement;
    const shake = this.el('#set-shake') as HTMLInputElement;
    const diff = this.el('#set-diff') as HTMLSelectElement;
    const shakeInt = this.el('#set-shake-int') as HTMLInputElement;
    const dmgnum = this.el('#set-dmgnum') as HTMLInputElement;
    const colorblind = this.el('#set-colorblind') as HTMLInputElement;
    const emit = () => {
      this.settings = {
        quality: q.value as Settings['quality'],
        showFps: fps.checked,
        music: Number(music.value),
        sfx: Number(sfx.value),
        shake: shake.checked,
        shakeIntensity: Number(shakeInt.value),
        damageNumbers: dmgnum.checked,
        colorblind: colorblind.checked,
      };
      this.onSettings?.(this.settings);
      this.onDifficulty?.(diff.value);
    };
    diff.addEventListener('change', emit);
    q.addEventListener('change', emit);
    fps.addEventListener('change', emit);
    music.addEventListener('input', emit);
    sfx.addEventListener('input', emit);
    shake.addEventListener('change', emit);
    shakeInt.addEventListener('input', emit);
    dmgnum.addEventListener('change', emit);
    colorblind.addEventListener('change', emit);
  }

  syncSettingsForm(): void {
    (this.el('#set-quality') as HTMLSelectElement).value = this.settings.quality;
    (this.el('#set-fps') as HTMLInputElement).checked = this.settings.showFps;
    (this.el('#set-music') as HTMLInputElement).value = String(this.settings.music);
    (this.el('#set-sfx') as HTMLInputElement).value = String(this.settings.sfx);
    (this.el('#set-shake') as HTMLInputElement).checked = this.settings.shake;
    (this.el('#set-shake-int') as HTMLInputElement).value = String(this.settings.shakeIntensity);
    (this.el('#set-dmgnum') as HTMLInputElement).checked = this.settings.damageNumbers;
    (this.el('#set-colorblind') as HTMLInputElement).checked = this.settings.colorblind;
  }

  showSettingsTab(tab: string): void {
    this.el('#set-base').hidden = tab !== 'base';
    this.el('#set-binds').hidden = tab !== 'binds';
    this.el('#set-access').hidden = tab !== 'access';
  }

  renderBinds(rows: { action: string; label: string; key: string }[], note: string): void {
    const list = this.el('#bind-list');
    list.innerHTML = '';
    for (const r of rows) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = `${r.label} · ${r.key}`;
      b.onclick = () => this.onRebind?.(r.action);
      list.appendChild(b);
    }
    this.el('#bind-note').textContent = note;
  }

  renderCodex(count: string, html: string): void {
    this.el('#codex-count').textContent = count;
    this.el('#codex-list').innerHTML = html;
  }

  renderQuests(html: string): void {
    this.el('#quest-list').innerHTML = html;
  }

  setCutscene(name: string, text: string): void {
    this.el('#cut-name').textContent = name;
    this.el('#cut-text').textContent = text;
  }

  setTutorial(text: string): void {
    this.el('#tut-text').textContent = text;
  }

  setPhotoBar(hidden: boolean): void {
    this.el('#photo-bar').hidden = hidden;
  }

  setDifficultyValue(value: string): void {
    (this.el('#set-diff') as HTMLSelectElement).value = value;
  }

  renderPerks(perks: { id: string; name: string; desc: string }[]): void {
    const list = this.el('#perk-list');
    list.innerHTML = '';
    for (const p of perks) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = `${p.name} · ${p.desc}`;
      b.onclick = () => this.onPerk?.(p.id);
      list.appendChild(b);
    }
  }

  renderBoard(rows: { wave: number; score: number; difficulty: string; date: string }[]): void {
    const list = this.el('#board-list');
    list.innerHTML = rows.length
      ? rows.map((r, i) => `<div class="item-row"><span>${i + 1}. 第${r.wave}波 · ${r.score}分 · ${r.difficulty} · ${r.date}</span></div>`).join('')
      : '<p>还没有纪录。</p>';
  }

  setEndlessText(text: string): void {
    this.el('#endless-text').textContent = text;
  }

  setDungeonSeed(seed: string): void {
    (this.el('#dungeon-seed') as HTMLInputElement).value = seed;
  }
}
