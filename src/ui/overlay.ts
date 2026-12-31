import type { Settings } from '../core/settings';
import { QUESTS, SKILLS } from '../content/data';
import { describeItem, sellValue, type Item } from '../progress/inventory';

export type UiMode = 'title' | 'play' | 'pause' | 'settings' | 'help' | 'dialogue' | 'dead' | 'bag' | 'skills' | 'shop' | 'forge' | 'travel' | 'victory';

export interface HudState {
  hp: number;
  maxHp: number;
  stamina: number;
  lunar: number;
  skillCd: number;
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
  settings: Settings;
  hasSave = false;

  constructor(root: HTMLElement, settings: Settings) {
    this.root = root;
    this.settings = settings;
    this.root.innerHTML = this.shell();
    this.bind();
  }

  setMode(mode: UiMode): void {
    this.mode = mode;
    this.root.dataset.mode = mode;
    for (const id of ['title', 'pause', 'settings', 'help', 'dialogue', 'dead', 'bag', 'skills', 'shop', 'forge', 'travel', 'victory']) {
      this.el(`#${id}`).hidden = mode !== id;
    }
    const hud = this.el('#hud');
    hud.hidden = !(mode === 'play' || mode === 'dialogue' || mode === 'pause' || mode === 'bag' || mode === 'skills');
    const coarse = matchMedia('(pointer: coarse)').matches || innerWidth < 900;
    this.el('#touch').hidden = !(mode === 'play' && coarse);
    (this.el('#btn-continue') as HTMLButtonElement).disabled = !this.hasSave;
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
    this.el('#hp-text').textContent = `${Math.ceil(h.hp)}`;
    this.el('#region').textContent = h.region;
    this.el('#objective').textContent = h.objective;
    this.el('#banner').textContent = h.banner;
    this.el('#banner').hidden = !h.banner;
    this.el('#prompt').textContent = h.prompt;
    this.el('#prompt').hidden = !h.prompt;
    this.el('#lock-name').textContent = h.lockName;
    this.el('#lock-name').hidden = !h.lockName;
    const fps = this.el('#fps');
    fps.hidden = !h.showFps;
    fps.textContent = `${h.fps.toFixed(0)} FPS`;
    const boss = this.el('#bossbar');
    boss.hidden = !h.bossVisible;
    this.el('#boss-name').textContent = h.bossName;
    (this.el('#boss-fill') as HTMLElement).style.width = `${(h.bossHp / Math.max(1, h.bossMax)) * 100}%`;
    this.el('#skill-cd').textContent = h.skillCd > 0 ? h.skillCd.toFixed(1) : 'Q';
    this.el('#meta').textContent = `Lv.${h.level}  金${h.gold}  药${h.potions}  羽${h.feathers}/30`;
  }

  renderBag(bag: Item[], weapon: Item | null, amulet: Item | null): void {
    const eq = this.el('#bag-equip');
    eq.textContent = `武器：${weapon ? describeItem(weapon) : '无'} ｜ 护符：${amulet ? describeItem(amulet) : '无'}`;
    const list = this.el('#bag-list');
    list.innerHTML = '';
    for (const it of bag) {
      const row = document.createElement('div');
      row.className = 'item-row';
      row.innerHTML = `<span>${describeItem(it).replace('\n', ' · ')}</span>`;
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
        <div class="hud-tl">
          <div class="meter"><span>生命</span><b id="hp-text">100</b><i><em id="hp-fill"></em></i></div>
          <div class="meter stamina"><span>体力</span><i><em id="st-fill"></em></i></div>
          <div class="meter lunar"><span>月辉</span><i><em id="ln-fill"></em></i></div>
          <div id="meta">Lv.1</div>
          <div id="objective">与苏澜对话</div>
        </div>
        <div class="hud-tr">
          <canvas id="minimap" width="148" height="148"></canvas>
          <div id="region">雪原营地</div>
          <button type="button" id="btn-pause" class="icon-btn">暂停</button>
          <button type="button" id="btn-bag" class="icon-btn">背包</button>
          <button type="button" id="btn-skills" class="icon-btn">技能</button>
        </div>
        <div id="bossbar" hidden><span id="boss-name"></span><i><em id="boss-fill"></em></i></div>
        <div id="banner" hidden></div>
        <div id="prompt" hidden></div>
        <div id="lock-name" hidden></div>
        <div id="fps" hidden></div>
        <div class="skill-pip" id="skill-cd">Q</div>
      </div>
      <div id="title">
        <div class="title-card">
          <p class="eyebrow">月蚀雪原 · 第一夜</p>
          <h1>月羽远征</h1>
          <p class="en">Moonfeather Odyssey</p>
          <div class="menu-col">
            <button type="button" id="btn-continue">继续游戏</button>
            <button type="button" id="btn-new">新游戏</button>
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
          <button type="button" id="btn-quit">返回标题</button>
        </div>
      </div>
      <div id="settings" hidden>
        <div class="panel">
          <h2>设置</h2>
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
          <label class="row"><input type="checkbox" id="set-shake" /> 屏幕震动</label>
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
          <p id="bag-equip"></p>
          <div id="bag-list"></div>
          <button type="button" class="btn-close">关闭</button>
        </div>
      </div>
      <div id="skills" hidden>
        <div class="panel wide">
          <h2>技能树</h2>
          <p id="skill-points"></p>
          <div id="skill-list"></div>
          <button type="button" class="btn-close">关闭</button>
        </div>
      </div>
      <div id="shop" hidden>
        <div class="panel">
          <h2>行商·露娜</h2>
          <button type="button" data-buy="potion">治疗药水 18金</button>
          <button type="button" data-buy="crate">装备匣 40金</button>
          <button type="button" data-buy="shard">强化碎片 25金</button>
          <button type="button" class="btn-close">离开</button>
        </div>
      </div>
      <div id="forge" hidden>
        <div class="panel">
          <h2>铁匠·格林</h2>
          <button type="button" data-forge="weapon">强化武器</button>
          <button type="button" data-forge="amulet">强化护符</button>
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
        </div>
      </div>
      <div id="touch" hidden>
        <div id="stick"><i id="knob"></i></div>
        <div class="touch-look" id="lookzone"></div>
        <div class="touch-actions">
          <button type="button" data-act="lock">锁定</button>
          <button type="button" data-act="interact">交互</button>
          <button type="button" data-act="skill">旋风</button>
          <button type="button" data-act="ult">审判</button>
          <button type="button" data-act="dodge">闪避</button>
          <button type="button" data-act="heavy">重击</button>
          <button type="button" data-act="light" class="atk">攻击</button>
          <button type="button" data-act="bag">背包</button>
          <button type="button" data-act="potion">喝药</button>
        </div>
      </div>
    `;
  }

  private bind(): void {
    const click = (id: string, fn: () => void) => this.el(id).addEventListener('click', fn);
    click('#btn-continue', () => this.onContinue?.());
    click('#btn-new', () => this.onNew?.());
    click('#btn-settings', () => {
      this.settingsFrom = 'title';
      this.syncSettingsForm();
      this.setMode('settings');
    });
    click('#btn-help', () => this.setMode('help'));
    click('#btn-help-back', () => this.setMode('title'));
    click('#btn-pause', () => this.setMode('pause'));
    click('#btn-bag', () => this.onPanelClose && this.setMode('bag'));
    click('#btn-skills', () => this.setMode('skills'));
    click('#btn-resume', () => this.onResume?.());
    click('#btn-save', () => this.onSave?.());
    click('#btn-pause-settings', () => {
      this.settingsFrom = 'pause';
      this.syncSettingsForm();
      this.setMode('settings');
    });
    click('#btn-quit', () => this.onTitle?.());
    click('#btn-settings-back', () => this.setMode(this.settingsFrom));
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
      if (t.dataset.dlg === 'shop') this.setMode('shop');
      if (t.dataset.dlg === 'forge') this.setMode('forge');
      if (t.dataset.dlg === 'travel') this.setMode('travel');
    });

    const q = this.el('#set-quality') as HTMLSelectElement;
    const fps = this.el('#set-fps') as HTMLInputElement;
    const music = this.el('#set-music') as HTMLInputElement;
    const sfx = this.el('#set-sfx') as HTMLInputElement;
    const shake = this.el('#set-shake') as HTMLInputElement;
    const emit = () => {
      this.settings = {
        quality: q.value as Settings['quality'],
        showFps: fps.checked,
        music: Number(music.value),
        sfx: Number(sfx.value),
        shake: shake.checked,
      };
      this.onSettings?.(this.settings);
    };
    q.addEventListener('change', emit);
    fps.addEventListener('change', emit);
    music.addEventListener('input', emit);
    sfx.addEventListener('input', emit);
    shake.addEventListener('change', emit);
  }

  syncSettingsForm(): void {
    (this.el('#set-quality') as HTMLSelectElement).value = this.settings.quality;
    (this.el('#set-fps') as HTMLInputElement).checked = this.settings.showFps;
    (this.el('#set-music') as HTMLInputElement).value = String(this.settings.music);
    (this.el('#set-sfx') as HTMLInputElement).value = String(this.settings.sfx);
    (this.el('#set-shake') as HTMLInputElement).checked = this.settings.shake;
  }
}
