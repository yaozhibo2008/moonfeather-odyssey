import * as THREE from 'three';
import { Input } from '../core/input';
import { clamp, dist2, wrapAngle } from '../core/math';
import { hasSave, loadSave, writeSave, type SaveData } from '../core/save';
import { loadSettings, saveSettings, type Settings } from '../core/settings';
import { animateHeroine, createHeroine, type HeroineRig } from '../entities/heroine';
import { createBoss, createSentinel, createWolf, makeTelegraph, type Foe } from '../entities/foes';
import { DamageLayer, Vfx } from '../combat/vfx';
import { Atmosphere } from '../render/atmosphere';
import { profileFor } from '../render/quality';
import { RenderStack } from '../render/renderer';
import { AudioSys } from '../systems/audio';
import { CameraRig } from '../systems/camera';
import { Overlay } from '../ui/overlay';
import { buildWorld, collide, regionAt, setLighthouse, type WorldRefs } from '../world/world';

interface Bolt {
  mesh: THREE.Mesh;
  x: number;
  z: number;
  vx: number;
  vz: number;
  life: number;
  dmg: number;
}

const STEP = 1 / 60;
const ELDER = { x: -4.2, z: 3.1 };

export class Game {
  private settings: Settings;
  private render: RenderStack;
  private scene = new THREE.Scene();
  private input: Input;
  private audio: AudioSys;
  private cam = new CameraRig();
  private ui: Overlay;
  private atmos: Atmosphere;
  private world: WorldRefs;
  private heroine: HeroineRig;
  private vfx: Vfx;
  private dmg: DamageLayer;
  private foes: Foe[] = [];
  private bolts: Bolt[] = [];
  private npc: THREE.Group;

  private mode: 'title' | 'play' | 'pause' | 'dialogue' | 'dead' = 'title';
  private px = 0;
  private pz = 4;
  private pyaw = 0;
  private hp = 100;
  private stamina = 100;
  private lunar = 0;
  private skillCd = 0;
  private combo = 0;
  private comboT = 0;
  private action = 'idle';
  private actionT = 0;
  private iframe = 0;
  private hitstop = 0;
  private stamDelay = 0;
  private lockId: string | null = null;
  private region: 'camp' | 'lake' = 'camp';
  private banner = '';
  private bannerT = 0;
  private playTime = 0;
  private acc = 0;
  private last = 0;
  private fps = 60;
  private fpsAcc = 0;
  private fpsN = 0;
  private time = 0;
  private bossArmed = false;
  private afterT = 0;

  constructor(canvas: HTMLCanvasElement, uiRoot: HTMLElement) {
    this.settings = loadSettings();
    const profile = profileFor(this.settings.quality, 0);
    this.render = new RenderStack(canvas, profile);
    this.input = new Input(canvas);
    this.audio = new AudioSys(this.settings);
    this.ui = new Overlay(uiRoot, this.settings);
    this.ui.hasSave = hasSave();
    this.atmos = new Atmosphere(this.scene, this.settings.quality);
    this.world = buildWorld(this.scene);
    this.heroine = createHeroine();
    this.scene.add(this.heroine.root);
    this.vfx = new Vfx(this.settings.quality);
    this.scene.add(this.vfx.group);
    this.dmg = new DamageLayer(uiRoot);
    this.npc = this.makeElder();
    this.scene.add(this.npc);
    this.spawnFoes();
    this.render.bindScene(this.scene);
    this.applySettings(this.settings);
    this.bindUi();
    this.bindTouch();
    this.ui.setMode('title');
    this.cam.yaw = 0.4;
    window.addEventListener('resize', () => {
      this.render.resize();
      this.ui.setMode(this.ui.mode);
    });
    window.addEventListener('pointerdown', () => this.audio.unlock(), { once: false });
    window.addEventListener('keydown', () => this.audio.unlock(), { once: true });
  }

  start(): void {
    this.last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.frame(dt);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    window.__ready = true;
    window.__app = { renderer: this.render.renderer };
  }

  private bindUi(): void {
    this.ui.onContinue = () => {
      this.audio.unlock();
      this.audio.ui();
      const save = loadSave();
      if (save) this.applySave(save);
      this.enterPlay();
    };
    this.ui.onNew = () => {
      this.audio.unlock();
      this.audio.ui();
      this.resetRun();
      this.enterPlay();
    };
    this.ui.onResume = () => {
      this.audio.ui();
      if (this.mode === 'dead') this.revive();
      else this.enterPlay();
    };
    this.ui.onSave = () => {
      this.audio.ui();
      this.persist();
      this.banner = '进度已保存';
      this.bannerT = 1.6;
    };
    this.ui.onTitle = () => {
      this.audio.ui();
      this.mode = 'title';
      this.ui.hasSave = hasSave();
      this.ui.setMode('title');
      this.audio.setMode('menu');
    };
    this.ui.onSettings = (s) => this.applySettings(s);
    this.ui.onDialogueClose = () => {
      this.audio.ui();
      this.mode = 'play';
      this.ui.setMode('play');
    };
  }

  private bindTouch(): void {
    const stick = this.ui.root.querySelector('#stick') as HTMLElement;
    const knob = this.ui.root.querySelector('#knob') as HTMLElement;
    let sid: number | null = null;
    const setStick = (e: PointerEvent) => {
      const r = stick.getBoundingClientRect();
      let x = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
      let z = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
      const l = Math.hypot(x, z);
      if (l > 1) {
        x /= l;
        z /= l;
      }
      this.input.stickX = x;
      this.input.stickZ = z;
      knob.style.transform = `translate(${x * 28}px, ${z * 28}px)`;
    };
    stick.addEventListener('pointerdown', (e) => {
      sid = e.pointerId;
      stick.setPointerCapture(e.pointerId);
      setStick(e);
    });
    stick.addEventListener('pointermove', (e) => {
      if (e.pointerId === sid) setStick(e);
    });
    const clear = (e: PointerEvent) => {
      if (e.pointerId !== sid) return;
      sid = null;
      this.input.stickX = 0;
      this.input.stickZ = 0;
      knob.style.transform = '';
    };
    stick.addEventListener('pointerup', clear);
    stick.addEventListener('pointercancel', clear);

    this.ui.root.querySelectorAll<HTMLButtonElement>('[data-act]').forEach((btn) => {
      const fire = (ev: Event) => {
        ev.preventDefault();
        this.audio.unlock();
        const act = btn.dataset.act;
        if (act === 'light') this.input.pulse('light');
        if (act === 'heavy') this.input.pulse('heavy');
        if (act === 'dodge') this.input.pulse('dodge');
        if (act === 'skill') this.input.pulse('skill');
        if (act === 'ult') this.input.pulse('ult');
        if (act === 'lock') this.input.pulse('lock');
        if (act === 'interact') this.input.pulse('interact');
      };
      btn.addEventListener('pointerdown', fire);
    });
  }

  private applySettings(s: Settings): void {
    this.settings = s;
    saveSettings(s);
    this.ui.settings = s;
    const profile = profileFor(s.quality, 0);
    this.render.applyProfile(profile);
    this.render.bindScene(this.scene);
    this.atmos.setQuality(s.quality, profile.shadows, profile.shadowSize);
    this.vfx.setQuality(s.quality);
    this.cam.shakeEnabled = s.shake;
    this.audio.settings = s;
    this.audio.applyVolumes();
    this.scene.traverse((o) => {
      const light = o as THREE.Light;
      if ((light as THREE.DirectionalLight).isDirectionalLight) {
        (light as THREE.DirectionalLight).castShadow = profile.shadows;
      }
    });
  }

  private enterPlay(): void {
    this.mode = 'play';
    this.ui.setMode('play');
    this.audio.setMode(this.region === 'lake' ? 'combat' : 'explore');
  }

  private resetRun(): void {
    this.px = 0;
    this.pz = 4;
    this.pyaw = 0;
    this.hp = 100;
    this.stamina = 100;
    this.lunar = 0;
    this.skillCd = 0;
    this.playTime = 0;
    this.lockId = null;
    this.bossArmed = false;
    setLighthouse(this.world, 'camp', true);
    setLighthouse(this.world, 'lake', false);
    this.spawnFoes();
  }

  private applySave(s: SaveData): void {
    this.px = s.x;
    this.pz = s.z;
    this.pyaw = s.yaw;
    this.hp = s.hp;
    this.lunar = s.lunar;
    this.playTime = s.playTime;
    setLighthouse(this.world, 'camp', s.campLit);
    setLighthouse(this.world, 'lake', s.lakeLit);
    this.spawnFoes(s);
  }

  private persist(): void {
    const data: SaveData = {
      version: 1,
      x: this.px,
      z: this.pz,
      yaw: this.pyaw,
      hp: this.hp,
      lunar: this.lunar,
      campLit: this.world.campLit,
      lakeLit: this.world.lakeLit,
      bossDead: !this.foes.some((f) => f.kind === 'boss' && f.alive),
      wolfDead: this.foes.filter((f) => f.kind === 'wolf').map((f) => !f.alive),
      sentinelDead: !this.foes.some((f) => f.kind === 'sentinel' && f.alive),
      playTime: this.playTime,
    };
    writeSave(data);
    this.ui.hasSave = true;
  }

  private spawnFoes(save?: SaveData): void {
    for (const f of this.foes) this.scene.remove(f.root);
    this.foes = [];
    const wolves = [
      createWolf('wolf-1', -8, 62),
      createWolf('wolf-2', 10, 68),
      createWolf('wolf-3', 4, 76),
    ];
    wolves.forEach((w, i) => {
      if (save?.wolfDead[i]) w.alive = false;
      w.root.visible = w.alive;
      this.scene.add(w.root);
      this.foes.push(w);
    });
    const sen = createSentinel('sentinel-1', -12, 74);
    if (save?.sentinelDead) sen.alive = false;
    sen.root.visible = sen.alive;
    this.scene.add(sen.root);
    this.foes.push(sen);
    const boss = createBoss(0, 86);
    if (save?.bossDead) {
      boss.alive = false;
      boss.hp = 0;
    }
    boss.root.visible = boss.alive;
    this.scene.add(boss.root);
    this.foes.push(boss);
  }

  private makeElder(): THREE.Group {
    const g = new THREE.Group();
    g.position.set(ELDER.x, 0, ELDER.z);
    const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 1.2, 7), new THREE.MeshStandardMaterial({ color: 0x4d5870, roughness: 0.8 }));
    robe.position.y = 0.7;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshStandardMaterial({ color: 0xe6d2c4 }));
    head.position.y = 1.45;
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.4, 6), new THREE.MeshStandardMaterial({ color: 0x2c3548 }));
    hood.position.y = 1.62;
    g.add(robe, head, hood);
    return g;
  }

  private frame(dt: number): void {
    this.time += dt;
    this.fpsAcc += dt;
    this.fpsN++;
    if (this.fpsAcc >= 0.4) {
      this.fps = this.fpsN / this.fpsAcc;
      this.fpsAcc = 0;
      this.fpsN = 0;
    }

    this.input.sampleMove();
    if (this.input.intents.pause) {
      if (this.mode === 'play') {
        this.mode = 'pause';
        this.ui.setMode('pause');
      } else if (this.mode === 'pause') {
        this.enterPlay();
      }
    }

    if (this.mode === 'play') {
      this.acc += dt;
      while (this.acc >= STEP) {
        this.simulate(STEP);
        this.acc -= STEP;
      }
    } else {
      this.heroine.root.position.set(this.px, 0, this.pz);
      this.heroine.root.rotation.y = this.pyaw;
      animateHeroine(this.heroine, this.time, false, 0, 0, 0.1);
    }

    const target = new THREE.Vector3(this.px, 0, this.pz);
    const lock = this.lockTarget();
    this.cam.update(
      this.render.camera,
      target,
      lock ? new THREE.Vector3(lock.x, 1.2, lock.z) : null,
      dt,
      this.time,
      this.mode === 'title',
    );
    this.atmos.update(dt, target, this.scene);
    this.render.renderer.toneMappingExposure = this.atmos.rendererExposureHint;
    this.vfx.update(dt);
    this.heroine.root.position.set(this.px, 0, this.pz);
    this.heroine.root.rotation.y = this.pyaw;
    this.syncFoes();
    this.render.render(this.scene);
    this.drawUi();
    this.dmg.update(dt, this.render.camera, innerWidth, innerHeight);
    this.input.beginFrame();
  }

  private simulate(dt: number): void {
    this.playTime += dt;
    if (this.hitstop > 0) {
      this.hitstop -= dt;
      return;
    }
    this.bannerT = Math.max(0, this.bannerT - dt);
    if (this.bannerT <= 0) this.banner = '';
    this.skillCd = Math.max(0, this.skillCd - dt);
    this.comboT = Math.max(0, this.comboT - dt);
    if (this.comboT <= 0) this.combo = 0;
    this.iframe = Math.max(0, this.iframe - dt);
    this.stamDelay = Math.max(0, this.stamDelay - dt);
    if (this.stamDelay <= 0) this.stamina = Math.min(100, this.stamina + 22 * dt);

    const look = this.input.intents;
    if (!this.lockId) {
      this.cam.yaw -= look.lookDX * 0.005;
      this.cam.pitch = clamp(this.cam.pitch + look.lookDY * 0.004, 0.12, 1.05);
    }
    if (look.lock) this.toggleLock();
    if (look.interact) this.tryInteract();

    const nextRegion = regionAt(this.pz);
    if (nextRegion !== this.region) {
      this.region = nextRegion;
      this.banner = nextRegion === 'lake' ? '冰湖' : '雪原营地';
      this.bannerT = 2.2;
      this.audio.setMode(nextRegion === 'lake' ? 'combat' : 'explore');
    }

    this.updateAction(dt);
    this.updatePlayerMove(dt);
    this.updateFoes(dt);
    this.updateBolts(dt);

    if (this.hp <= 0) {
      this.mode = 'dead';
      this.ui.setMode('dead');
    }
  }

  private updatePlayerMove(dt: number): void {
    if (this.action === 'dodge' || this.action === 'ult') return;
    const ix = this.input.intents.moveX;
    const iz = this.input.intents.moveZ;
    if (Math.hypot(ix, iz) < 0.08) return;
    const sin = Math.sin(this.cam.yaw);
    const cos = Math.cos(this.cam.yaw);
    const wx = ix * cos + iz * sin;
    const wz = -ix * sin + iz * cos;
    const speed = this.action.startsWith('atk') ? 2.2 : 6.1;
    this.px += wx * speed * dt;
    this.pz += wz * speed * dt;
    const resolved = collide(this.px, this.pz, 0.42, this.world.obstacles);
    this.px = resolved.x;
    this.pz = resolved.z;
    if (!this.lockId) this.pyaw = Math.atan2(wx, wz);
  }

  private updateAction(dt: number): void {
    const i = this.input.intents;
    if (this.action === 'idle' || this.action === 'move') {
      if (i.dodge && this.stamina >= 20) this.beginDodge();
      else if (i.ult && this.lunar >= 100) this.beginUlt();
      else if (i.skill && this.skillCd <= 0 && this.stamina >= 24) this.beginSkill();
      else if (i.heavy) this.beginAttack('heavy');
      else if (i.light || i.lightHeld) this.beginAttack('light');
    } else if (this.action.startsWith('atk') && this.actionT > 0.18 && (i.light || i.lightHeld) && this.combo < 3 && this.action !== 'atk-heavy') {
      this.beginAttack('light');
    }

    if (this.action === 'idle') return;
    this.actionT += dt;

    if (this.action === 'dodge') {
      const dirx = Math.sin(this.pyaw);
      const dirz = Math.cos(this.pyaw);
      this.px += dirx * 11 * dt;
      this.pz += dirz * 11 * dt;
      const r = collide(this.px, this.pz, 0.42, this.world.obstacles);
      this.px = r.x;
      this.pz = r.z;
      this.afterT += dt;
      if (this.afterT > 0.05) {
        this.vfx.afterimage(this.heroine.root);
        this.afterT = 0;
      }
      if (this.actionT >= 0.38) this.action = 'idle';
    } else if (this.action === 'atk-light' || this.action === 'atk-heavy') {
      const heavy = this.action === 'atk-heavy';
      const hitAt = heavy ? 0.28 : 0.12;
      const end = heavy ? 0.72 : 0.42;
      if (this.actionT >= hitAt && this.actionT - dt < hitAt) this.resolvePlayerHit(heavy);
      if (this.actionT >= end) this.action = 'idle';
    } else if (this.action === 'skill') {
      if (this.actionT >= 0.18 && Math.floor(this.actionT * 8) !== Math.floor((this.actionT - dt) * 8)) {
        this.resolveAoe(2.8, 11, false);
        this.vfx.burst(this.px, 1, this.pz, 0xdce8ff, 6);
      }
      this.pyaw += dt * 10;
      if (this.actionT >= 0.85) this.action = 'idle';
    } else if (this.action === 'ult') {
      if (this.actionT >= 0.35 && this.actionT - dt < 0.35) {
        this.resolveAoe(7.5, 78, true);
        this.vfx.burst(this.px, 1.4, this.pz, 0xb9ccff, 18);
        this.cam.addTrauma(0.55);
        this.audio.ult();
      }
      if (this.actionT >= 1.05) this.action = 'idle';
    }

    const moving = Math.hypot(i.moveX, i.moveZ) > 0.08;
    const atk = this.action.startsWith('atk') ? clamp(this.actionT / 0.3, 0, 1) : 0;
    const dodge = this.action === 'dodge' ? this.actionT / 0.38 : 0;
    const flare = this.action === 'dodge' || this.action === 'skill' || this.action === 'ult' ? 1 : 0.15;
    animateHeroine(this.heroine, this.time, moving, atk, dodge, flare);
    if (this.lockId) {
      const t = this.lockTarget();
      if (t) this.pyaw = Math.atan2(t.x - this.px, t.z - this.pz);
    }
  }

  private beginAttack(kind: 'light' | 'heavy'): void {
    if (kind === 'light') {
      this.combo = this.comboT > 0 ? Math.min(3, this.combo + 1) : 1;
      this.comboT = 0.55;
      this.action = 'atk-light';
    } else {
      this.combo = 0;
      this.action = 'atk-heavy';
    }
    this.actionT = 0;
    this.audio.swing();
    const reach = kind === 'heavy' ? 1.3 : 1.0;
    this.vfx.slash(this.px + Math.sin(this.pyaw) * reach, 1.05, this.pz + Math.cos(this.pyaw) * reach, this.pyaw, kind === 'heavy');
  }

  private beginDodge(): void {
    this.action = 'dodge';
    this.actionT = 0;
    this.iframe = 0.26;
    this.stamina -= 20;
    this.stamDelay = 0.35;
    this.audio.dodge();
    const ix = this.input.intents.moveX;
    const iz = this.input.intents.moveZ;
    if (Math.hypot(ix, iz) > 0.1) {
      const sin = Math.sin(this.cam.yaw);
      const cos = Math.cos(this.cam.yaw);
      this.pyaw = Math.atan2(ix * cos + iz * sin, -ix * sin + iz * cos);
    }
  }

  private beginSkill(): void {
    this.action = 'skill';
    this.actionT = 0;
    this.skillCd = 6;
    this.stamina -= 24;
    this.stamDelay = 0.4;
    this.audio.skill();
  }

  private beginUlt(): void {
    this.action = 'ult';
    this.actionT = 0;
    this.lunar = 0;
  }

  private resolvePlayerHit(heavy: boolean): void {
    const dmg = heavy ? 30 : 11 + this.combo * 3;
    const range = heavy ? 2.6 : 2.15;
    let hit = false;
    for (const f of this.foes) {
      if (!f.alive) continue;
      const dx = f.x - this.px;
      const dz = f.z - this.pz;
      const dist = Math.hypot(dx, dz);
      if (dist > range + f.radius) continue;
      const ang = Math.abs(wrapAngle(Math.atan2(dx, dz) - this.pyaw));
      if (ang > (heavy ? 0.9 : 1.15)) continue;
      this.hurtFoe(f, dmg, heavy);
      hit = true;
    }
    if (hit) {
      this.hitstop = heavy ? 0.08 : 0.045;
      this.cam.addTrauma(heavy ? 0.32 : 0.16);
      this.audio.hit();
    }
  }

  private resolveAoe(radius: number, dmg: number, ult: boolean): void {
    for (const f of this.foes) {
      if (!f.alive) continue;
      if (dist2(this.px, this.pz, f.x, f.z) <= (radius + f.radius) ** 2) this.hurtFoe(f, dmg, ult);
    }
  }

  private hurtFoe(f: Foe, dmg: number, heavy: boolean): void {
    f.hp -= dmg;
    this.lunar = Math.min(100, this.lunar + (heavy ? 14 : 8));
    this.vfx.burst(f.x, 1.1, f.z, 0xe8f0ff, heavy ? 12 : 7);
    this.dmg.spawn(f.x, 1.8, f.z, String(Math.round(dmg)), heavy);
    if (f.kind !== 'boss') {
      f.state = 'stagger';
      f.stateT = 0;
    }
    if (f.hp <= 0) this.killFoe(f);
  }

  private killFoe(f: Foe): void {
    f.alive = false;
    f.hp = 0;
    f.root.visible = false;
    this.clearTelegraph(f);
    if (this.lockId === f.id) this.lockId = null;
    if (f.kind === 'boss') {
      setLighthouse(this.world, 'lake', true);
      this.banner = '冰湖灯塔重燃';
      this.bannerT = 2.8;
      this.audio.chime();
      this.persist();
      this.audio.setMode('explore');
    }
  }

  private updateFoes(dt: number): void {
    const boss = this.foes.find((f) => f.kind === 'boss');
    if (boss?.alive && this.pz > 78 && !this.bossArmed) {
      this.bossArmed = true;
      this.audio.setMode('boss');
      this.banner = '冰冠守卫·霜穹';
      this.bannerT = 2.2;
    }
    for (const f of this.foes) {
      if (!f.alive) continue;
      f.cooldown = Math.max(0, f.cooldown - dt);
      f.stateT += dt;
      const dx = this.px - f.x;
      const dz = this.pz - f.z;
      const dist = Math.hypot(dx, dz);
      const aggro = f.kind === 'boss' ? this.bossArmed : this.region === 'lake' && dist < 18;
      if (!aggro && f.state === 'idle') continue;
      f.yaw = Math.atan2(dx, dz);

      if (f.state === 'stagger') {
        if (f.stateT > 0.35) {
          f.state = 'idle';
          f.stateT = 0;
        }
        continue;
      }

      if (f.kind === 'wolf') this.tickWolf(f, dist, dx, dz, dt);
      else if (f.kind === 'sentinel') this.tickSentinel(f, dist, dx, dz, dt);
      else this.tickBoss(f, dist, dx, dz, dt);
    }
  }

  private tickWolf(f: Foe, dist: number, dx: number, dz: number, dt: number): void {
    if (f.state === 'idle') {
      if (dist > 1.7) {
        f.x += (dx / dist) * 4.4 * dt;
        f.z += (dz / dist) * 4.4 * dt;
      } else if (f.cooldown <= 0) {
        f.state = 'windup';
        f.stateT = 0;
        f.hitOnce = false;
        this.showTelegraph(f, 'line');
        this.audio.warn();
      }
    } else if (f.state === 'windup') {
      this.placeTelegraph(f, 2.4);
      if (f.stateT > 0.48) {
        f.state = 'lunge';
        f.stateT = 0;
        this.clearTelegraph(f);
      }
    } else if (f.state === 'lunge') {
      f.x += Math.sin(f.yaw) * 9 * dt;
      f.z += Math.cos(f.yaw) * 9 * dt;
      if (!f.hitOnce && dist < 1.5) {
        this.hurtPlayer(12);
        f.hitOnce = true;
      }
      if (f.stateT > 0.28) {
        f.state = 'recover';
        f.stateT = 0;
        f.cooldown = 1.1;
      }
    } else if (f.state === 'recover' && f.stateT > 0.45) {
      f.state = 'idle';
      f.stateT = 0;
    }
    const r = collide(f.x, f.z, f.radius, this.world.obstacles);
    f.x = r.x;
    f.z = r.z;
  }

  private tickSentinel(f: Foe, dist: number, dx: number, dz: number, dt: number): void {
    if (f.state === 'idle') {
      if (dist < 7) {
        f.x -= (dx / dist) * 2.6 * dt;
        f.z -= (dz / dist) * 2.6 * dt;
      } else if (dist > 12) {
        f.x += (dx / dist) * 2.2 * dt;
        f.z += (dz / dist) * 2.2 * dt;
      } else if (f.cooldown <= 0) {
        f.state = 'windup';
        f.stateT = 0;
        this.showTelegraph(f, 'circle');
        this.audio.warn();
      }
    } else if (f.state === 'windup') {
      if (f.telegraph) f.telegraph.position.set(this.px, 0.06, this.pz);
      if (f.stateT > 0.7) {
        this.spawnBolt(f.x, f.z, this.px, this.pz, 14);
        this.clearTelegraph(f);
        f.state = 'recover';
        f.stateT = 0;
        f.cooldown = 1.8;
      }
    } else if (f.state === 'recover' && f.stateT > 0.4) {
      f.state = 'idle';
    }
  }

  private tickBoss(f: Foe, dist: number, dx: number, dz: number, dt: number): void {
    if (f.hp < f.maxHp * 0.5 && f.phase === 1) {
      f.phase = 2;
      this.banner = '霜穹进入狂暴';
      this.bannerT = 2;
    }
    const haste = f.phase === 2 ? 0.7 : 1;
    if (f.state === 'idle') {
      if (dist > 3.2) {
        f.x += (dx / dist) * (f.phase === 2 ? 3.4 : 2.4) * dt;
        f.z += (dz / dist) * (f.phase === 2 ? 3.4 : 2.4) * dt;
      } else if (f.cooldown <= 0) {
        const roll = Math.random();
        f.hitOnce = false;
        f.stateT = 0;
        if (f.phase === 2 && roll > 0.62) {
          f.state = 'pillars';
          this.audio.warn();
        } else if (roll > 0.45) {
          f.state = 'shock';
          this.showTelegraph(f, 'ring');
          this.audio.warn();
        } else {
          f.state = 'cleave';
          this.showTelegraph(f, 'line');
          this.audio.warn();
        }
      }
    } else if (f.state === 'cleave') {
      this.placeTelegraph(f, 3.6);
      if (f.stateT > 0.95 * haste) {
        if (!f.hitOnce && dist < 4.2 && Math.abs(wrapAngle(Math.atan2(dx, dz) - f.yaw)) < 0.55) this.hurtPlayer(22);
        f.hitOnce = true;
        this.clearTelegraph(f);
        f.state = 'recover';
        f.stateT = 0;
        f.cooldown = 1.3 * haste;
      }
    } else if (f.state === 'shock') {
      if (f.telegraph) {
        f.telegraph.position.set(f.x, 0.06, f.z);
        const s = 0.6 + f.stateT * 2.4;
        f.telegraph.scale.setScalar(s);
      }
      if (f.stateT > 1.05 * haste) {
        if (dist < 5.4) this.hurtPlayer(18);
        this.clearTelegraph(f);
        f.state = 'recover';
        f.stateT = 0;
        f.cooldown = 1.5 * haste;
      }
    } else if (f.state === 'pillars') {
      if (f.stateT < dt * 2) {
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2 + this.time;
          const tx = this.px + Math.cos(a) * (1.5 + (i % 3));
          const tz = this.pz + Math.sin(a) * (1.5 + (i % 3));
          const mark = makeTelegraph('circle', 0xffb0b0);
          mark.position.set(tx, 0.06, tz);
          this.scene.add(mark);
          window.setTimeout(() => {
            this.scene.remove(mark);
            if (dist2(this.px, this.pz, tx, tz) < 2.4) this.hurtPlayer(16);
            this.vfx.burst(tx, 0.6, tz, 0xb9e0ff, 8);
          }, 1000);
        }
      }
      if (f.stateT > 1.3) {
        f.state = 'recover';
        f.stateT = 0;
        f.cooldown = 1.6 * haste;
      }
    } else if (f.state === 'recover' && f.stateT > 0.55 * haste) {
      f.state = 'idle';
      f.stateT = 0;
    }
  }

  private spawnBolt(x: number, z: number, tx: number, tz: number, dmg: number): void {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0xc8ecff, emissive: 0x7ec8ff, emissiveIntensity: 1.4 }),
    );
    const dx = tx - x;
    const dz = tz - z;
    const l = Math.hypot(dx, dz) || 1;
    mesh.position.set(x, 1.3, z);
    this.scene.add(mesh);
    this.bolts.push({ mesh, x, z, vx: (dx / l) * 11, vz: (dz / l) * 11, life: 2.2, dmg });
  }

  private updateBolts(dt: number): void {
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.life -= dt;
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.mesh.position.set(b.x, 1.3, b.z);
      if (dist2(b.x, b.z, this.px, this.pz) < 0.55) {
        this.hurtPlayer(b.dmg);
        b.life = 0;
      }
      if (b.life <= 0) {
        this.scene.remove(b.mesh);
        this.bolts.splice(i, 1);
      }
    }
  }

  private hurtPlayer(amount: number): void {
    if (this.iframe > 0 || this.mode !== 'play') return;
    this.hp -= amount;
    this.iframe = 0.45;
    this.audio.hurt();
    this.cam.addTrauma(0.28);
    this.dmg.spawn(this.px, 1.9, this.pz, `-${amount}`);
    this.vfx.burst(this.px, 1.1, this.pz, 0xffb0b0, 8);
  }

  private tryInteract(): void {
    if (dist2(this.px, this.pz, ELDER.x, ELDER.z) < 6) {
      this.mode = 'dialogue';
      this.ui.setDialogue(
        '营地长者',
        this.world.lakeLit
          ? '冰湖的灯塔已经重新亮起。雪原深处还有更多月羽在等你，先在营地歇一歇吧。'
          : '月蚀吞掉了群岛的灯火。穿过冰湖，击败霜穹，就能让第二座月光灯塔重新照亮归途。营地是安全的，受伤了就回来。',
      );
      this.ui.setMode('dialogue');
      return;
    }
    if (dist2(this.px, this.pz, 8.5, -6.5) < 8 && !this.world.campLit) {
      setLighthouse(this.world, 'camp', true);
      this.audio.chime();
      this.persist();
    }
    if (dist2(this.px, this.pz, 8.5, -6.5) < 8) {
      this.persist();
      this.banner = '营地灯塔已记录旅程';
      this.bannerT = 1.8;
      this.audio.chime();
    }
  }

  private toggleLock(): void {
    if (this.lockId) {
      this.lockId = null;
      return;
    }
    let best: Foe | null = null;
    let bestD = 18;
    for (const f of this.foes) {
      if (!f.alive) continue;
      const d = Math.hypot(f.x - this.px, f.z - this.pz);
      if (d < bestD) {
        bestD = d;
        best = f;
      }
    }
    this.lockId = best?.id ?? null;
  }

  private lockTarget(): Foe | null {
    return this.foes.find((f) => f.id === this.lockId && f.alive) ?? null;
  }

  private showTelegraph(f: Foe, kind: 'ring' | 'line' | 'circle'): void {
    this.clearTelegraph(f);
    f.telegraph = makeTelegraph(kind, f.kind === 'boss' ? 0xff9aa8 : 0x8fd0ff);
    this.scene.add(f.telegraph);
  }

  private placeTelegraph(f: Foe, reach: number): void {
    if (!f.telegraph) return;
    f.telegraph.position.set(f.x + Math.sin(f.yaw) * reach * 0.45, 0.06, f.z + Math.cos(f.yaw) * reach * 0.45);
    f.telegraph.rotation.z = -f.yaw;
  }

  private clearTelegraph(f: Foe): void {
    if (!f.telegraph) return;
    this.scene.remove(f.telegraph);
    f.telegraph = null;
  }

  private syncFoes(): void {
    for (const f of this.foes) {
      f.root.position.set(f.x, 0, f.z);
      f.root.rotation.y = f.yaw;
      f.root.visible = f.alive;
    }
    this.npc.lookAt(this.px, 1.2, this.pz);
  }

  private revive(): void {
    this.hp = 100;
    this.stamina = 100;
    this.px = 0;
    this.pz = 4;
    this.enterPlay();
  }

  private drawUi(): void {
    const lock = this.lockTarget();
    const boss = this.foes.find((f) => f.kind === 'boss');
    const nearElder = dist2(this.px, this.pz, ELDER.x, ELDER.z) < 6;
    const nearCampLh = dist2(this.px, this.pz, 8.5, -6.5) < 8;
    this.ui.updateHud({
      hp: this.hp,
      maxHp: 100,
      stamina: this.stamina,
      lunar: this.lunar,
      skillCd: this.skillCd,
      skillMax: 6,
      region: this.region === 'lake' ? '冰湖' : '雪原营地',
      banner: this.banner,
      fps: this.fps,
      showFps: this.settings.showFps,
      bossHp: boss?.hp ?? 0,
      bossMax: boss?.maxHp ?? 1,
      bossName: '冰冠守卫·霜穹',
      bossVisible: Boolean(boss?.alive && this.bossArmed),
      prompt: this.mode === 'play' ? (nearElder ? 'F 与营地长者交谈' : nearCampLh ? 'F 在灯塔记录进度' : '') : '',
      lockName: lock ? (lock.kind === 'boss' ? '冰冠守卫·霜穹' : lock.kind === 'wolf' ? '霜蚀狼' : '寒冰哨卫') : '',
      objective: this.world.lakeLit ? '冰湖灯塔已修复，可返回营地' : '前往冰湖，击败霜穹并修复灯塔',
    });
    this.ui.drawMinimap(
      { x: this.px, z: this.pz, yaw: this.pyaw },
      this.foes.map((f) => ({ x: f.x, z: f.z, kind: f.kind, alive: f.alive })),
      [
        { x: 8.5, z: -6.5, lit: this.world.campLit },
        { x: -16, z: 58, lit: this.world.lakeLit },
      ],
    );
  }
}

declare global {
  interface Window {
    __ready?: boolean;
    __app?: { renderer: THREE.WebGLRenderer };
  }
}
