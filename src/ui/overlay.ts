import type { Settings } from '../core/settings';

export type UiMode = 'title' | 'play' | 'pause' | 'settings' | 'help' | 'dialogue' | 'dead';

export interface HudState {
  hp: number;
  maxHp: number;
  stamina: number;
  lunar: number;
  skillCd: number;
  skillMax: number;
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
    const title = this.el('#title');
    const pause = this.el('#pause');
    const settings = this.el('#settings');
    const help = this.el('#help');
    const dialogue = this.el('#dialogue');
    const dead = this.el('#dead');
    const hud = this.el('#hud');
    const touch = this.el('#touch');
    title.hidden = mode !== 'title';
    pause.hidden = mode !== 'pause';
    settings.hidden = mode !== 'settings';
    help.hidden = mode !== 'help';
    dialogue.hidden = mode !== 'dialogue';
    dead.hidden = mode !== 'dead';
    hud.hidden = !(mode === 'play' || mode === 'dialogue' || mode === 'pause');
    const coarse = matchMedia('(pointer: coarse)').matches || innerWidth < 900;
    touch.hidden = !(mode === 'play' && coarse);
    (this.el('#btn-continue') as HTMLButtonElement).disabled = !this.hasSave;
  }

  setDialogue(name: string, text: string): void {
    this.el('#dlg-name').textContent = name;
    this.el('#dlg-text').textContent = text;
  }

  updateHud(h: HudState): void {
    (this.el('#hp-fill') as HTMLElement).style.width = `${(h.hp / h.maxHp) * 100}%`;
    (this.el('#st-fill') as HTMLElement).style.width = `${h.stamina}%`;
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
    const cd = this.el('#skill-cd');
    cd.textContent = h.skillCd > 0 ? h.skillCd.toFixed(1) : 'Q';
  }

  drawMinimap(
    player: { x: number; z: number; yaw: number },
    foes: { x: number; z: number; kind: string; alive: boolean }[],
    lights: { x: number; z: number; lit: boolean }[],
  ): void {
    const c = this.el('#minimap') as HTMLCanvasElement;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const w = c.width;
    const h = c.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#152033';
    ctx.fillRect(0, 0, w, h);
    const map = (x: number, z: number) => ({
      x: ((x + 50) / 100) * w,
      y: ((108 - z) / 140) * h,
    });
    ctx.fillStyle = '#6aa7c8';
    ctx.beginPath();
    const lake = map(0, 70);
    ctx.arc(lake.x, lake.y, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d7c39a';
    const camp = map(0, 0);
    ctx.fillRect(camp.x - 18, camp.y - 16, 36, 30);
    ctx.strokeStyle = 'rgba(230,238,255,0.35)';
    ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
    for (const l of lights) {
      const p = map(l.x, l.z);
      ctx.fillStyle = l.lit ? '#dfe9ff' : '#5a6a88';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const f of foes) {
      if (!f.alive) continue;
      const p = map(f.x, f.z);
      ctx.fillStyle = f.kind === 'boss' ? '#ff8a8a' : '#f0c27a';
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
          <div id="objective">修复雪原营地的月光灯塔</div>
        </div>
        <div class="hud-tr">
          <canvas id="minimap" width="148" height="148"></canvas>
          <div id="region">雪原营地</div>
          <button type="button" id="btn-pause" class="icon-btn">暂停</button>
        </div>
        <div id="bossbar" hidden><span id="boss-name">冰冠守卫·霜穹</span><i><em id="boss-fill"></em></i></div>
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
          <p>键盘：WASD 移动，鼠标拖动或锁定后转动视角，空格闪避，J / 左键轻攻击，K / 右键重攻击，Q 月羽旋风，R 月光审判，Tab / 中键锁定，F 交互，Esc 暂停。</p>
          <p>手机：左侧摇杆移动，右侧视角滑动，按钮进行攻击、重击、闪避、技能、大招、锁定与交互。竖屏与横屏均可游玩。</p>
          <button type="button" id="btn-help-back">返回</button>
        </div>
      </div>
      <div id="dialogue" hidden>
        <div class="dialogue-card">
          <strong id="dlg-name">营地长者</strong>
          <p id="dlg-text"></p>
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
    click('#btn-pause', () => this.onResume && this.setMode('pause'));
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
