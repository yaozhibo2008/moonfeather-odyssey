import * as THREE from 'three';
import { FEATHERS, LIGHTHOUSES, NPCS, REGION_NAME, SKILLS, regionAt, xpForLevel, type RegionId } from '../content/data';
import { Input } from '../core/input';
import { clamp, dist2, wrapAngle } from '../core/math';
import { hasSave, loadSave, writeSave, type SaveData } from '../core/save';
import { loadSettings, saveSettings, type Settings } from '../core/settings';
import {
  createAssassin, createBear, createBoss1, createBoss2, createBoss3, createGargoyle, createOwl,
  createSentinel, createShield, createSummoner, createWisp, createWolf, isBoss, makeTelegraph, type Foe,
} from '../entities/foes';
import { animateHeroine, createHeroine, type HeroineRig } from '../entities/heroine';
import { DamageLayer, Vfx } from '../combat/vfx';
import { rollItem, sellValue, type Item } from '../progress/inventory';
import { deriveStats, type DerivedStats } from '../progress/stats';
import { DIFFICULTY_NAME, scaleFor, type Difficulty, type DiffScale } from '../progress/difficulty';
import { loadLeaderboard, recordEndless, rollPerks } from '../progress/endless';
import { clampDungeon, generateDungeon, type DungeonPlan } from '../dungeon/generate';
import { buildDungeonScene, type DungeonScene } from '../dungeon/scene';
import { hashSeed, randomSeedString } from '../dungeon/rng';
import { animateFox, createMoonFox, type FoxRig } from '../entities/fox';
import { Atmosphere } from '../render/atmosphere';
import { profileFor } from '../render/quality';
import { RenderStack } from '../render/renderer';
import { AudioSys } from '../systems/audio';
import { CameraRig } from '../systems/camera';
import { Overlay } from '../ui/overlay';
import { biomeFog, buildWorld, collide, setLighthouseLit, type WorldRefs } from '../world/world';

interface Bolt { mesh: THREE.Mesh; x: number; z: number; vx: number; vz: number; life: number; dmg: number }
interface Drop { mesh: THREE.Mesh; x: number; z: number; item: Item | null; gold: number; potion: boolean }

const STEP = 1 / 60;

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
  private drops: Drop[] = [];

  private mode: 'title' | 'play' | 'pause' | 'dialogue' | 'dead' | 'bag' | 'skills' | 'shop' | 'forge' | 'travel' | 'victory' | 'diff' | 'dungeon' | 'perk' | 'endless' | 'board' = 'title';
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
  private region: RegionId = 'camp';
  private banner = '';
  private bannerT = 0;
  private playTime = 0;
  private acc = 0;
  private last = 0;
  private fps = 60;
  private fpsAcc = 0;
  private fpsN = 0;
  private time = 0;
  private afterT = 0;
  private level = 1;
  private xp = 0;
  private gold = 20;
  private skillPoints = 0;
  private skills: Record<string, number> = {};
  private bag: Item[] = [];
  private weapon: Item | null = null;
  private amulet: Item | null = null;
  private potions = 2;
  private shards = 0;
  private quest = 1;
  private feathers: number[] = [];
  private forestKills = 0;
  private cleared = false;
  private stats: DerivedStats = deriveStats(1, {}, null, null);
  private wispSeq = 0;
  private fox: FoxRig;
  private foxX = 1.2;
  private foxZ = 3.2;
  private foxCd = 8;
  private foxHop = 0;
  private difficulty: Difficulty = 'normal';
  private ngPlus = 0;
  private scale: DiffScale = scaleFor('normal', 0);
  private dungeonUnlocked = false;
  private endlessUnlocked = false;
  private inDungeon = false;
  private dungeon: DungeonPlan | null = null;
  private dungeonScene: DungeonScene | null = null;
  private chestOpened = false;
  private lastSeed = '';
  private bestDungeonRooms = 0;
  private clearedSeeds: string[] = [];
  private endless = false;
  private wave = 0;
  private score = 0;
  private waveTime = 0;
  private perkBlade = 1;
  private perkCd = 1;
  private perkStam = 1;
  private perkSpeed = 1;
  private perkLeech = 0;
  private perkDodgeHeal = false;
  private perkFrost = false;
  private shield = 0;
  private shieldMax = 0;
  private pendingNg = false;

  constructor(canvas: HTMLCanvasElement, uiRoot: HTMLElement) {
    this.settings = loadSettings();
    this.render = new RenderStack(canvas, profileFor(this.settings.quality, 0));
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
    this.fox = createMoonFox();
    this.scene.add(this.fox.root);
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
    window.addEventListener('pointerdown', () => this.audio.unlock());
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
    window.__app = {
      renderer: this.render.renderer,
      debug: {
        startNew: (diff: string) => this.applyDifficulty(diff),
        enterDungeon: (seed: string) => {
          this.dungeonUnlocked = true;
          this.enterDungeon(seed);
        },
        startEndless: () => {
          this.endlessUnlocked = true;
          this.startEndless();
        },
        state: () => ({
          region: this.region,
          inDungeon: this.inDungeon,
          seed: this.dungeon?.seed ?? '',
          floor: this.dungeon?.floor ?? 0,
          endless: this.endless,
          wave: this.wave,
          difficulty: this.difficulty,
          fox: true,
          rooms: this.dungeon?.rooms.length ?? 0,
        }),
      },
    };
  }

  private refreshStats(): void {
    this.stats = deriveStats(this.level, this.skills, this.weapon, this.amulet);
    this.hp = Math.min(this.hp, this.stats.maxHp);
  }

  private bindUi(): void {
    this.ui.onContinue = () => {
      this.audio.unlock();
      const save = loadSave();
      if (save) this.applySave(save);
      this.enterPlay();
    };
    this.ui.onNew = () => {
      this.audio.unlock();
      this.pendingNg = false;
      this.mode = 'diff';
      this.ui.setMode('diff');
    };
    this.ui.onNgPlus = () => {
      this.audio.unlock();
      this.startNgPlus();
    };
    this.ui.onDifficulty = (d) => this.applyDifficulty(d);
    this.ui.onDungeonStart = (seed) => this.enterDungeon(seed);
    this.ui.onPerk = (id) => this.choosePerk(id);
    this.ui.onEndlessStart = () => this.startEndless();
    this.ui.onResume = () => {
      if (this.mode === 'dead') this.revive();
      else this.enterPlay();
    };
    this.ui.onSave = () => {
      this.persist();
      this.banner = '进度已保存';
      this.bannerT = 1.6;
    };
    this.ui.onTitle = () => {
      this.mode = 'title';
      this.ui.hasSave = hasSave();
      this.ui.cleared = this.cleared || Boolean(loadSave()?.cleared);
      this.ui.setMode('title');
      this.audio.setMode('menu');
    };
    this.ui.onSettings = (s) => this.applySettings(s);
    this.ui.onDialogueClose = () => this.enterPlay();
    this.ui.onPanelClose = () => {
      if (this.mode === 'diff' || this.ui.mode === 'diff') {
        this.mode = 'title';
        this.ui.setMode('title');
        return;
      }
      this.enterPlay();
    };
    this.ui.onEquip = (uid) => this.equip(uid);
    this.ui.onSell = (uid) => this.sell(uid);
    this.ui.onSkill = (id) => this.spendSkill(id);
    this.ui.onBuy = (kind) => this.buy(kind);
    this.ui.onForge = (slot) => this.forge(slot);
    this.ui.onTravel = (id) => this.travel(id);
    this.ui.onVictoryClose = () => this.enterPlay();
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
      if (l > 1) { x /= l; z /= l; }
      this.input.stickX = x;
      this.input.stickZ = z;
      knob.style.transform = `translate(${x * 28}px, ${z * 28}px)`;
    };
    stick.addEventListener('pointerdown', (e) => {
      sid = e.pointerId;
      stick.setPointerCapture(e.pointerId);
      setStick(e);
    });
    stick.addEventListener('pointermove', (e) => { if (e.pointerId === sid) setStick(e); });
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
      btn.addEventListener('pointerdown', (ev) => {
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
        if (act === 'bag') this.openBag();
        if (act === 'potion') this.drink();
      });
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
  }

  private enterPlay(): void {
    this.mode = 'play';
    this.ui.setMode('play');
  }

  private resetRun(): void {
    this.px = 0; this.pz = 4; this.pyaw = 0;
    this.level = 1; this.xp = 0; this.gold = 20; this.skillPoints = 0;
    this.skills = {}; this.bag = []; this.weapon = rollItem('weapon', 1); this.amulet = null;
    this.potions = 2; this.shards = 0; this.quest = 1; this.feathers = [];
    this.forestKills = 0; this.cleared = false; this.lunar = 0; this.playTime = 0;
    this.ngPlus = this.pendingNg ? this.ngPlus : 0;
    this.dungeonUnlocked = false; this.endlessUnlocked = false;
    this.inDungeon = false; this.endless = false;
    this.scale = scaleFor(this.difficulty, this.ngPlus);
    this.refreshStats();
    this.hp = this.stats.maxHp;
    this.stamina = this.stats.maxStam;
    for (const lh of this.world.lights) setLighthouseLit(this.world, lh.id, lh.id === 1);
    for (const f of this.world.feathers) { f.taken = false; f.mesh.visible = true; }
    this.spawnFoes();
    this.foxX = 1.2; this.foxZ = 3.2;
  }

  private applySave(s: SaveData): void {
    this.px = s.x; this.pz = s.z; this.pyaw = s.yaw;
    this.hp = s.hp; this.lunar = s.lunar; this.playTime = s.playTime;
    this.level = s.level ?? 1; this.xp = s.xp ?? 0; this.gold = s.gold ?? 20;
    this.skillPoints = s.skillPoints ?? 0; this.skills = s.skills ?? {};
    this.bag = s.bag ?? []; this.weapon = s.weapon ?? null; this.amulet = s.amulet ?? null;
    this.potions = s.potions ?? 2; this.shards = s.shards ?? 0; this.quest = s.quest ?? 1;
    this.feathers = s.feathers ?? []; this.cleared = s.cleared ?? false; this.forestKills = s.forestKills ?? 0;
    this.difficulty = s.difficulty ?? 'normal';
    this.ngPlus = s.ngPlus ?? 0;
    this.dungeonUnlocked = s.dungeonUnlocked ?? false;
    this.endlessUnlocked = s.endlessUnlocked ?? false;
    this.lastSeed = s.lastSeed ?? '';
    this.bestDungeonRooms = s.bestDungeonRooms ?? 0;
    this.clearedSeeds = s.clearedSeeds ?? [];
    this.scale = scaleFor(this.difficulty, this.ngPlus);
    this.ui.setDifficultyValue(this.difficulty);
    this.ui.cleared = this.cleared;
    this.refreshStats();
    (s.lights ?? [true, false, false, false, false]).forEach((lit, i) => setLighthouseLit(this.world, i + 1, lit));
    for (const f of this.world.feathers) {
      f.taken = this.feathers.includes(f.id);
      f.mesh.visible = !f.taken;
    }
    this.spawnFoes(s.deadIds ?? []);
  }

  private persist(): void {
    const data: SaveData = {
      version: 2, x: this.px, z: this.pz, yaw: this.pyaw, hp: this.hp, lunar: this.lunar, playTime: this.playTime,
      level: this.level, xp: this.xp, gold: this.gold, skillPoints: this.skillPoints, skills: this.skills,
      bag: this.bag, weapon: this.weapon, amulet: this.amulet, potions: this.potions, shards: this.shards,
      quest: this.quest, feathers: this.feathers, lights: this.world.lights.map((l) => l.lit),
      deadIds: this.foes.filter((f) => !f.alive && f.kind !== 'wisp').map((f) => f.id),
      cleared: this.cleared, forestKills: this.forestKills,
      difficulty: this.difficulty, ngPlus: this.ngPlus,
      dungeonUnlocked: this.dungeonUnlocked, endlessUnlocked: this.endlessUnlocked,
      lastSeed: this.lastSeed, bestDungeonRooms: this.bestDungeonRooms, clearedSeeds: this.clearedSeeds,
    };
    writeSave(data);
    this.ui.hasSave = true;
  }

  private spawnFoes(dead: string[] = []): void {
    for (const f of this.foes) this.scene.remove(f.root);
    this.foes = [];
    const add = (f: Foe) => {
      this.scaleFoe(f);
      if (dead.includes(f.id)) { f.alive = false; f.hp = 0; f.root.visible = false; }
      this.scene.add(f.root);
      this.foes.push(f);
    };
    add(createWolf('wolf-1', -8, 62));
    add(createWolf('wolf-2', 10, 68));
    add(createWolf('wolf-3', 4, 76));
    add(createSentinel('sentinel-1', -12, 74));
    add(createBear('bear-1', 16, 60));
    add(createBoss1(0, 90));
    add(createOwl('owl-1', 78, 80));
    add(createOwl('owl-2', 104, 100));
    add(createSummoner('summoner-1', 92, 108));
    add(createAssassin('assassin-1', 70, 96));
    add(createWolf('wolf-4', 84, 72, 'forest'));
    add(createBoss2(96, 100));
    add(createShield('shield-1', 74, 160));
    add(createShield('shield-2', 98, 172));
    add(createGargoyle('gargoyle-1', 86, 150));
    add(createGargoyle('gargoyle-2', 100, 180));
    add(createSentinel('sentinel-2', 68, 176, 'temple'));
    add(createAssassin('assassin-2', -12, 248, 'arena'));
    add(createBear('bear-2', 14, 250, 'arena'));
    add(createSummoner('summoner-2', 10, 274, 'arena'));
    add(createBoss3(0, 262));
  }

  private frame(dt: number): void {
    this.time += dt;
    this.fpsAcc += dt; this.fpsN++;
    if (this.fpsAcc >= 0.4) { this.fps = this.fpsN / this.fpsAcc; this.fpsAcc = 0; this.fpsN = 0; }
    this.input.sampleMove();
    const i = this.input.intents;
    if (i.pause) {
      if (this.mode === 'play') { this.mode = 'pause'; this.ui.setMode('pause'); }
      else if (this.mode === 'pause') this.enterPlay();
    }
    if (this.mode === 'play') {
      if (i.skills) this.openSkills();
      if (i.bag) this.openBag();
      if (i.potion) this.drink();
      this.acc += dt;
      while (this.acc >= STEP) { this.simulate(STEP); this.acc -= STEP; }
    } else {
      animateHeroine(this.heroine, this.time, false, 0, 0, 0.1);
    }
    const target = new THREE.Vector3(this.px, 0, this.pz);
    const lock = this.lockTarget();
    this.cam.update(this.render.camera, target, lock ? new THREE.Vector3(lock.x, 1.2, lock.z) : null, dt, this.time, this.mode === 'title');
    const fog = biomeFog(this.region);
    this.atmos.setBiome(fog.color, fog.density, this.scene);
    this.atmos.update(dt, target, this.scene);
    this.render.renderer.toneMappingExposure = this.atmos.rendererExposureHint;
    this.vfx.update(dt);
    this.heroine.root.position.set(this.px, 0, this.pz);
    this.heroine.root.rotation.y = this.pyaw;
    this.syncWorld();
    this.syncFox();
    this.render.render(this.scene);
    this.drawUi();
    this.dmg.update(dt, this.render.camera, innerWidth, innerHeight);
    this.input.beginFrame();
  }

  private simulate(dt: number): void {
    this.playTime += dt;
    if (this.hitstop > 0) { this.hitstop -= dt; return; }
    this.bannerT = Math.max(0, this.bannerT - dt);
    if (this.bannerT <= 0) this.banner = '';
    this.skillCd = Math.max(0, this.skillCd - dt);
    this.comboT = Math.max(0, this.comboT - dt);
    if (this.comboT <= 0) this.combo = 0;
    this.iframe = Math.max(0, this.iframe - dt);
    this.stamDelay = Math.max(0, this.stamDelay - dt);
    if (this.stamDelay <= 0) this.stamina = Math.min(this.stats.maxStam, this.stamina + 22 * this.perkStam * dt);
    this.updateFox(dt);
    if (this.endless) this.tickEndless(dt);
    const look = this.input.intents;
    if (!this.lockId) {
      this.cam.yaw -= look.lookDX * 0.005;
      this.cam.pitch = clamp(this.cam.pitch + look.lookDY * 0.004, 0.12, 1.05);
    }
    if (look.lock) this.toggleLock();
    if (look.interact) this.tryInteract();
    if (this.region === 'temple') this.dungeonUnlocked = true;
    if (this.region === 'arena') this.endlessUnlocked = true;
    const next = this.inDungeon ? 'dungeon' : regionAt(this.px, this.pz);
    if (next !== this.region) {
      this.region = next;
      this.banner = REGION_NAME[next];
      this.bannerT = 2.2;
      this.audio.setMode(next === 'camp' ? 'explore' : 'combat');
      if (next === 'forest' && this.quest === 4) this.advanceQuest(4);
    }
    this.updateAction(dt);
    this.updatePlayerMove(dt);
    this.updateFoes(dt);
    this.updateBolts(dt);
    this.collectNearby();
    this.checkQuest();
    if (this.hp <= 0) { this.mode = 'dead'; this.ui.setMode('dead'); }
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
    const speed = (this.action.startsWith('atk') ? this.stats.speed * 0.4 : this.stats.speed) * this.perkSpeed;
    this.px += wx * speed * dt;
    this.pz += wz * speed * dt;
    const resolved = this.resolveMove(this.px, this.pz);
    this.px = resolved.x; this.pz = resolved.z;
    if (!this.lockId) this.pyaw = Math.atan2(wx, wz);
  }

  private updateAction(dt: number): void {
    const i = this.input.intents;
    if (this.action === 'idle' || this.action === 'move') {
      if (i.dodge && this.stamina >= this.stats.dodgeCost) this.beginDodge();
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
      this.px += Math.sin(this.pyaw) * 11 * dt;
      this.pz += Math.cos(this.pyaw) * 11 * dt;
      const r = this.resolveMove(this.px, this.pz);
      this.px = r.x; this.pz = r.z;
      this.afterT += dt;
      if (this.afterT > 0.05) { this.vfx.afterimage(this.heroine.root); this.afterT = 0; }
      if (this.actionT >= 0.38) this.action = 'idle';
    } else if (this.action === 'atk-light' || this.action === 'atk-heavy') {
      const heavy = this.action === 'atk-heavy';
      const hitAt = heavy ? 0.28 : 0.12;
      if (this.actionT >= hitAt && this.actionT - dt < hitAt) this.resolvePlayerHit(heavy);
      if (this.actionT >= (heavy ? 0.72 : 0.42)) this.action = 'idle';
    } else if (this.action === 'skill') {
      if (this.actionT >= 0.18 && Math.floor(this.actionT * 8) !== Math.floor((this.actionT - dt) * 8)) {
        this.resolveAoe(this.stats.cycloneR, (10 + this.stats.atk * 0.4) * this.stats.skillMul, false);
        this.vfx.burst(this.px, 1, this.pz, 0xdce8ff, 6);
      }
      this.pyaw += dt * 10;
      if (this.actionT >= 0.85) this.action = 'idle';
    } else if (this.action === 'ult') {
      if (this.actionT >= 0.35 && this.actionT - dt < 0.35) {
        this.resolveAoe(7.5, (70 + this.stats.atk) * this.stats.skillMul, true);
        this.vfx.burst(this.px, 1.4, this.pz, 0xb9ccff, 18);
        this.cam.addTrauma(0.55);
        this.audio.ult();
      }
      if (this.actionT >= 1.05) this.action = 'idle';
    }
    const moving = Math.hypot(i.moveX, i.moveZ) > 0.08;
    animateHeroine(this.heroine, this.time, moving, this.action.startsWith('atk') ? clamp(this.actionT / 0.3, 0, 1) : 0, this.action === 'dodge' ? this.actionT / 0.38 : 0, this.action === 'dodge' || this.action === 'skill' || this.action === 'ult' ? 1 : 0.15);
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
    this.vfx.slash(this.px + Math.sin(this.pyaw), 1.05, this.pz + Math.cos(this.pyaw), this.pyaw, kind === 'heavy');
  }

  private beginDodge(): void {
    this.action = 'dodge'; this.actionT = 0;
    this.iframe = this.stats.iframe;
    this.stamina -= this.stats.dodgeCost;
    this.stamDelay = 0.35;
    this.audio.dodge();
    if (this.perkDodgeHeal) this.hp = Math.min(this.stats.maxHp, this.hp + 6);
  }

  private beginSkill(): void {
    this.action = 'skill'; this.actionT = 0;
    this.skillCd = this.stats.cycloneCd * this.perkCd;
    this.stamina -= 24; this.stamDelay = 0.4;
    this.audio.skill();
  }

  private beginUlt(): void { this.action = 'ult'; this.actionT = 0; this.lunar = 0; }

  private resolvePlayerHit(heavy: boolean): void {
    const comboMul = 1 + (this.skills.combo ?? 0) * 0.08;
    let dmg = (heavy ? (26 + this.stats.atk) * this.stats.heavyMul : (10 + this.combo * 3 + this.stats.atk * 0.6) * comboMul) * this.perkBlade * (1 + this.stats.comboBonus * 0.02);
    const crit = Math.random() < this.stats.crit;
    if (crit) dmg *= this.stats.critDmg;
    const range = heavy ? 2.6 : 2.15;
    let hit = false;
    for (const f of this.foes) {
      if (!f.alive) continue;
      const dx = f.x - this.px, dz = f.z - this.pz;
      const dist = Math.hypot(dx, dz);
      if (dist > range + f.radius) continue;
      if (Math.abs(wrapAngle(Math.atan2(dx, dz) - this.pyaw)) > (heavy ? 0.9 : 1.15)) continue;
      this.hurtFoe(f, dmg, heavy || crit);
      hit = true;
    }
    if (hit) {
      this.hitstop = heavy ? 0.08 : 0.045;
      this.cam.addTrauma(heavy ? 0.32 : 0.16);
      this.audio.hit();
      const leech = this.stats.lifesteal + this.perkLeech;
      if (leech > 0) this.hp = Math.min(this.stats.maxHp, this.hp + dmg * leech);
      if (crit && this.perkFrost) this.resolveAoe(2.4, 8 + this.stats.atk * 0.3, false);
    }
  }

  private resolveAoe(radius: number, dmg: number, ult: boolean): void {
    for (const f of this.foes) {
      if (!f.alive) continue;
      if (dist2(this.px, this.pz, f.x, f.z) <= (radius + f.radius) ** 2) this.hurtFoe(f, dmg, ult);
    }
  }

  private hurtFoe(f: Foe, dmg: number, heavy: boolean): void {
    if (f.kind === 'shield' && !heavy && this.stats.pierce <= 0) {
      const facing = Math.abs(wrapAngle(Math.atan2(this.px - f.x, this.pz - f.z) - f.yaw));
      if (facing < 0.9) dmg *= 0.25;
    } else if (f.kind === 'shield' && this.stats.pierce > 0) {
      dmg *= 1 + this.stats.pierce * 0.04;
    }
    f.hp -= dmg;
    this.lunar = Math.min(100, this.lunar + (heavy ? 14 : 8) * this.stats.charge);
    this.vfx.burst(f.x, 1.1, f.z, 0xe8f0ff, heavy ? 12 : 7);
    this.dmg.spawn(f.x, 1.8, f.z, String(Math.round(dmg)), heavy);
    if (!isBoss(f.kind)) { f.state = 'stagger'; f.stateT = 0; }
    if (f.hp <= 0) this.killFoe(f);
  }

  private killFoe(f: Foe): void {
    f.alive = false; f.hp = 0; f.root.visible = false;
    this.clearTelegraph(f);
    if (this.lockId === f.id) this.lockId = null;
    this.gainXp(Math.round(f.xp * this.scale.xp));
    this.gold += Math.round(f.gold * this.scale.gold);
    if (this.endless) this.score += Math.round(20 + f.maxHp);
    if (f.region === 'forest' && !isBoss(f.kind)) this.forestKills++;
    if (Math.random() < (isBoss(f.kind) ? 1 : 0.35 * this.scale.loot)) this.spawnDrop(f.x, f.z, rollItem(Math.random() < 0.5 ? 'weapon' : 'amulet', this.level, (isBoss(f.kind) ? 0.3 : 0) + (this.scale.loot - 1) * 0.2, this.ngPlus));
    if (Math.random() < 0.25) this.shards += 1;
    if (f.kind === 'boss1') this.lightTower(2, '冰湖灯塔重燃');
    if (f.kind === 'boss2') this.lightTower(3, '林间灯塔重燃');
    if (f.kind === 'boss3') this.lightTower(5, '终焉灯塔重燃');
    if (f.kind === 'gargoyle' && !this.foes.some((x) => x.kind === 'gargoyle' && x.alive)) this.lightTower(4, '神殿灯塔重燃');
  }

  private lightTower(id: number, text: string): void {
    setLighthouseLit(this.world, id, true);
    this.banner = text; this.bannerT = 2.8;
    this.audio.chime();
    this.persist();
  }

  private gainXp(n: number): void {
    this.xp += n;
    while (this.xp >= xpForLevel(this.level)) {
      this.xp -= xpForLevel(this.level);
      this.level++;
      this.skillPoints++;
      this.refreshStats();
      this.hp = this.stats.maxHp;
      this.banner = `升至 ${this.level} 级`;
      this.bannerT = 2;
      this.audio.level();
      this.vfx.burst(this.px, 1.4, this.pz, 0xffe08a, 14);
    }
  }

  private updateFoes(dt: number): void {
    for (const f of this.foes) {
      if (!f.alive) continue;
      f.cooldown = Math.max(0, f.cooldown - dt);
      f.stateT += dt;
      const dx = this.px - f.x, dz = this.pz - f.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      const home = f.region === 'dungeon' || f.region === 'endless' ? f.region : regionAt(f.x, f.z);
      const here = this.inDungeon ? 'dungeon' : this.endless ? 'endless' : this.region;
      if (this.endless && f.region !== 'endless') continue;
      if (here !== home && !isBoss(f.kind) && f.kind !== 'wisp') continue;
      if (dist > 22 && !isBoss(f.kind)) continue;
      f.yaw = Math.atan2(dx, dz);
      if (f.kind === 'owl') f.root.position.y = 0.4 + Math.sin(this.time * 3 + f.x) * 0.2;
      if (isBoss(f.kind)) f.cooldown = Math.max(0, f.cooldown - dt * Math.max(0, 1 / this.scale.bossCd - 1));
      if (f.state === 'stagger') {
        if (f.stateT > 0.35) { f.state = 'idle'; f.stateT = 0; }
        continue;
      }
      if (f.kind === 'wolf' || f.kind === 'wisp') this.tickMelee(f, dist, dx, dz, dt, f.kind === 'wisp' ? 5.2 : 4.4, 12);
      else if (f.kind === 'bear') this.tickCharge(f, dist, dx, dz, dt);
      else if (f.kind === 'sentinel' || f.kind === 'owl') this.tickRanged(f, dist, dx, dz, dt);
      else if (f.kind === 'summoner') this.tickSummoner(f, dist, dx, dz, dt);
      else if (f.kind === 'shield') this.tickMelee(f, dist, dx, dz, dt, 2.6, 16);
      else if (f.kind === 'assassin') this.tickAssassin(f, dist, dt);
      else if (f.kind === 'gargoyle') this.tickSlam(f, dist, dt);
      else if (f.kind === 'boss1') this.tickBoss1(f, dist, dx, dz, dt);
      else if (f.kind === 'boss2') this.tickBoss2(f, dist, dx, dz, dt);
      else if (f.kind === 'boss3') this.tickBoss3(f, dist, dx, dz, dt);
      if (f.kind !== 'owl') {
        const r = f.region === 'dungeon' && this.dungeon ? clampDungeon(this.dungeon, f.x, f.z) : collide(f.x, f.z, f.radius, this.world.obstacles);
        f.x = r.x; f.z = r.z;
      }
    }
  }

  private tickMelee(f: Foe, dist: number, dx: number, dz: number, dt: number, speed: number, dmg: number): void {
    if (f.state === 'idle') {
      if (dist > 1.7) { f.x += (dx / dist) * speed * dt; f.z += (dz / dist) * speed * dt; }
      else if (f.cooldown <= 0) { f.state = 'windup'; f.stateT = 0; f.hitOnce = false; this.showTelegraph(f, 'line'); }
    } else if (f.state === 'windup') {
      this.placeTelegraph(f, 2.2);
      if (f.stateT > 0.42) { f.state = 'lunge'; f.stateT = 0; this.clearTelegraph(f); }
    } else if (f.state === 'lunge') {
      f.x += Math.sin(f.yaw) * 8 * dt; f.z += Math.cos(f.yaw) * 8 * dt;
      if (!f.hitOnce && dist < 1.6) { this.hurtPlayer(dmg); f.hitOnce = true; }
      if (f.stateT > 0.26) { f.state = 'recover'; f.stateT = 0; f.cooldown = 1.05; }
    } else if (f.state === 'recover' && f.stateT > 0.4) { f.state = 'idle'; f.stateT = 0; }
  }

  private tickCharge(f: Foe, dist: number, dx: number, dz: number, dt: number): void {
    if (f.state === 'idle') {
      if (dist > 8) { f.x += (dx / dist) * 2.4 * dt; f.z += (dz / dist) * 2.4 * dt; }
      else if (f.cooldown <= 0) { f.state = 'windup'; f.stateT = 0; f.hitOnce = false; this.showTelegraph(f, 'line'); this.audio.warn(); }
    } else if (f.state === 'windup') {
      this.placeTelegraph(f, 6);
      if (f.stateT > 0.85) { f.state = 'lunge'; f.stateT = 0; this.clearTelegraph(f); }
    } else if (f.state === 'lunge') {
      f.x += Math.sin(f.yaw) * 12 * dt; f.z += Math.cos(f.yaw) * 12 * dt;
      if (!f.hitOnce && dist < 1.8) { this.hurtPlayer(24); f.hitOnce = true; }
      if (f.stateT > 0.55) { f.state = 'recover'; f.stateT = 0; f.cooldown = 1.8; }
    } else if (f.state === 'recover' && f.stateT > 0.7) { f.state = 'idle'; }
  }

  private tickRanged(f: Foe, dist: number, dx: number, dz: number, dt: number): void {
    if (f.state === 'idle') {
      if (dist < 7) { f.x -= (dx / dist) * 2.4 * dt; f.z -= (dz / dist) * 2.4 * dt; }
      else if (dist > 13) { f.x += (dx / dist) * 2.2 * dt; f.z += (dz / dist) * 2.2 * dt; }
      else if (f.cooldown <= 0) { f.state = 'windup'; f.stateT = 0; this.showTelegraph(f, 'circle'); }
    } else if (f.state === 'windup') {
      if (f.telegraph) f.telegraph.position.set(this.px, 0.06, this.pz);
      if (f.stateT > 0.65) {
        this.spawnBolt(f.x, f.z, this.px, this.pz, f.kind === 'owl' ? 12 : 14);
        this.clearTelegraph(f); f.state = 'recover'; f.stateT = 0; f.cooldown = 1.7;
      }
    } else if (f.state === 'recover' && f.stateT > 0.35) f.state = 'idle';
  }

  private tickSummoner(f: Foe, dist: number, dx: number, dz: number, dt: number): void {
    this.tickRanged(f, dist, dx, dz, dt);
    if (f.state === 'idle' && f.cooldown <= 0.05 && this.foes.filter((x) => x.kind === 'wisp' && x.alive).length < 4) {
      const w = createWisp(`wisp-${++this.wispSeq}`, f.x + 1.2, f.z + 1.2, f.region);
      this.scene.add(w.root);
      this.foes.push(w);
    }
  }

  private tickAssassin(f: Foe, dist: number, dt: number): void {
    if (f.state === 'idle' && f.cooldown <= 0) {
      f.state = 'windup'; f.stateT = 0; this.showTelegraph(f, 'circle');
    } else if (f.state === 'windup' && f.stateT > 0.4) {
      f.x = this.px - Math.sin(this.pyaw) * 1.4;
      f.z = this.pz - Math.cos(this.pyaw) * 1.4;
      this.clearTelegraph(f);
      this.hurtPlayer(16);
      f.state = 'recover'; f.stateT = 0; f.cooldown = 2.2;
    } else if (f.state === 'recover' && f.stateT > 0.4) f.state = 'idle';
    else if (f.state === 'idle' && dist > 2) {
      f.x += Math.sin(f.yaw) * 5.5 * dt;
      f.z += Math.cos(f.yaw) * 5.5 * dt;
    }
  }

  private tickSlam(f: Foe, dist: number, dt: number): void {
    if (f.state === 'idle') {
      if (dist > 2.4) { f.x += Math.sin(f.yaw) * 2.1 * dt; f.z += Math.cos(f.yaw) * 2.1 * dt; }
      else if (f.cooldown <= 0) { f.state = 'windup'; f.stateT = 0; this.showTelegraph(f, 'ring'); this.audio.warn(); }
    } else if (f.state === 'windup') {
      if (f.telegraph) f.telegraph.position.set(f.x, 0.06, f.z);
      if (f.stateT > 0.9) {
        if (dist < 4.2) this.hurtPlayer(22);
        this.clearTelegraph(f); f.state = 'recover'; f.stateT = 0; f.cooldown = 2;
      }
    } else if (f.state === 'recover' && f.stateT > 0.5) f.state = 'idle';
  }

  private tickBoss1(f: Foe, dist: number, dx: number, dz: number, dt: number): void {
    if (f.hp < f.maxHp * 0.5 && f.phase === 1) { f.phase = 2; this.banner = '霜穹进入狂暴'; this.bannerT = 2; }
    const haste = f.phase === 2 ? 0.7 : 1;
    if (f.state === 'idle') {
      if (dist > 3.2) { f.x += (dx / dist) * 2.6 * dt; f.z += (dz / dist) * 2.6 * dt; }
      else if (f.cooldown <= 0) {
        f.hitOnce = false; f.stateT = 0;
        if (f.phase === 2 && Math.random() > 0.55) f.state = 'pillars';
        else if (Math.random() > 0.45) { f.state = 'shock'; this.showTelegraph(f, 'ring'); }
        else { f.state = 'cleave'; this.showTelegraph(f, 'line'); }
        this.audio.warn();
      }
    } else if (f.state === 'cleave') {
      this.placeTelegraph(f, 3.6);
      if (f.stateT > 0.95 * haste) {
        if (dist < 4.2 && Math.abs(wrapAngle(Math.atan2(dx, dz) - f.yaw)) < 0.55) this.hurtPlayer(22);
        this.clearTelegraph(f); f.state = 'recover'; f.stateT = 0; f.cooldown = 1.3 * haste;
      }
    } else if (f.state === 'shock') {
      if (f.telegraph) { f.telegraph.position.set(f.x, 0.06, f.z); f.telegraph.scale.setScalar(0.6 + f.stateT * 2.4); }
      if (f.stateT > 1.05 * haste) {
        if (dist < 5.4) this.hurtPlayer(18);
        this.clearTelegraph(f); f.state = 'recover'; f.stateT = 0; f.cooldown = 1.5 * haste;
      }
    } else if (f.state === 'pillars') {
      if (f.stateT < dt * 2) this.delayedHazards(5, 16);
      if (f.stateT > 1.3) { f.state = 'recover'; f.stateT = 0; f.cooldown = 1.6 * haste; }
    } else if (f.state === 'recover' && f.stateT > 0.55 * haste) f.state = 'idle';
  }

  private tickBoss2(f: Foe, dist: number, dx: number, dz: number, dt: number): void {
    if (f.hp < f.maxHp * 0.5 && f.phase === 1) { f.phase = 2; this.banner = '幽翎展开影涡'; this.bannerT = 2; }
    if (f.state === 'idle') {
      if (dist > 4) { f.x += (dx / dist) * 3 * dt; f.z += (dz / dist) * 3 * dt; }
      else if (f.cooldown <= 0) {
        f.stateT = 0; f.hitOnce = false;
        const r = Math.random();
        if (f.phase === 2 && r > 0.66) { f.state = 'vortex'; this.showTelegraph(f, 'ring'); }
        else if (r > 0.4) { f.state = 'volley'; this.showTelegraph(f, 'circle'); }
        else { f.state = 'blink'; this.showTelegraph(f, 'line'); }
        this.audio.warn();
      }
    } else if (f.state === 'volley' && f.stateT > 0.7) {
      for (let i = -2; i <= 2; i++) this.spawnBolt(f.x, f.z, this.px + i * 1.2, this.pz + i * 0.4, 13);
      this.clearTelegraph(f); f.state = 'recover'; f.stateT = 0; f.cooldown = 1.6;
    } else if (f.state === 'blink' && f.stateT > 0.55) {
      f.x = this.px + 1.5; f.z = this.pz;
      if (dist < 3) this.hurtPlayer(20);
      this.clearTelegraph(f); f.state = 'recover'; f.stateT = 0; f.cooldown = 1.4;
    } else if (f.state === 'vortex') {
      if (f.telegraph) f.telegraph.position.set(this.px, 0.06, this.pz);
      if (f.stateT > 1.1) {
        if (dist < 4.5) this.hurtPlayer(18);
        this.spawnWispNear(f);
        this.clearTelegraph(f); f.state = 'recover'; f.stateT = 0; f.cooldown = 1.8;
      }
    } else if (f.state === 'recover' && f.stateT > 0.45) f.state = 'idle';
  }

  private tickBoss3(f: Foe, dist: number, dx: number, dz: number, dt: number): void {
    if (f.hp < f.maxHp * 0.66 && f.phase === 1) { f.phase = 2; this.banner = '暗月升起轨道光刃'; this.bannerT = 2; }
    if (f.hp < f.maxHp * 0.33 && f.phase === 2) { f.phase = 3; this.banner = '仲裁者进入狂暴'; this.bannerT = 2; }
    const haste = f.phase === 3 ? 0.62 : f.phase === 2 ? 0.8 : 1;
    if (f.state === 'idle') {
      if (dist > 4.5) { f.x += (dx / dist) * 2.4 * dt; f.z += (dz / dist) * 2.4 * dt; }
      else if (f.cooldown <= 0) {
        f.stateT = 0;
        const r = Math.random();
        if (f.phase >= 2 && r > 0.7) { f.state = 'laser'; this.showTelegraph(f, 'line'); }
        else if (r > 0.45) { f.state = 'rings'; this.showTelegraph(f, 'ring'); }
        else { f.state = 'scythe'; this.showTelegraph(f, 'line'); }
        this.audio.warn();
      }
    } else if (f.state === 'scythe') {
      this.placeTelegraph(f, 5);
      if (f.stateT > 0.8 * haste) {
        if (dist < 5.5) this.hurtPlayer(f.phase === 3 ? 26 : 20);
        this.clearTelegraph(f); f.state = 'recover'; f.stateT = 0; f.cooldown = 1.2 * haste;
      }
    } else if (f.state === 'rings') {
      if (f.telegraph) { f.telegraph.position.set(f.x, 0.06, f.z); f.telegraph.scale.setScalar(0.5 + f.stateT * 2); }
      if (f.stateT > 1.0 * haste) {
        if (dist < 6) this.hurtPlayer(18);
        this.spawnWispNear(f);
        this.clearTelegraph(f); f.state = 'recover'; f.stateT = 0; f.cooldown = 1.5 * haste;
      }
    } else if (f.state === 'laser') {
      this.placeTelegraph(f, 8);
      f.yaw += dt * 1.4;
      if (f.stateT > 1.3 * haste) {
        if (dist < 8 && Math.abs(wrapAngle(Math.atan2(dx, dz) - f.yaw)) < 0.35) this.hurtPlayer(16);
        this.clearTelegraph(f); f.state = 'recover'; f.stateT = 0; f.cooldown = 1.3 * haste;
      }
    } else if (f.state === 'recover' && f.stateT > 0.4 * haste) f.state = 'idle';
  }

  private delayedHazards(n: number, dmg: number): void {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + this.time;
      const tx = this.px + Math.cos(a) * (1.5 + (i % 3));
      const tz = this.pz + Math.sin(a) * (1.5 + (i % 3));
      const mark = makeTelegraph('circle', 0xffb0b0);
      mark.position.set(tx, 0.06, tz);
      this.scene.add(mark);
      window.setTimeout(() => {
        this.scene.remove(mark);
        if (dist2(this.px, this.pz, tx, tz) < 2.4 * 2.4) this.hurtPlayer(dmg);
        this.vfx.burst(tx, 0.6, tz, 0xb9e0ff, 8);
      }, 1000);
    }
  }

  private spawnWispNear(f: Foe): void {
    if (this.foes.filter((x) => x.kind === 'wisp' && x.alive).length >= 5) return;
    const w = createWisp(`wisp-${++this.wispSeq}`, f.x + 1.5, f.z - 1.2, f.region);
    this.scene.add(w.root);
    this.foes.push(w);
  }

  private spawnBolt(x: number, z: number, tx: number, tz: number, dmg: number): void {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshStandardMaterial({ color: 0xc8ecff, emissive: 0x7ec8ff, emissiveIntensity: 1.4 }));
    const dx = tx - x, dz = tz - z, l = Math.hypot(dx, dz) || 1;
    mesh.position.set(x, 1.3, z);
    this.scene.add(mesh);
    this.bolts.push({ mesh, x, z, vx: (dx / l) * 11, vz: (dz / l) * 11, life: 2.2, dmg });
  }

  private updateBolts(dt: number): void {
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.life -= dt; b.x += b.vx * dt; b.z += b.vz * dt;
      b.mesh.position.set(b.x, 1.3, b.z);
      if (dist2(b.x, b.z, this.px, this.pz) < 0.55 * 0.55) { this.hurtPlayer(b.dmg); b.life = 0; }
      if (b.life <= 0) { this.scene.remove(b.mesh); this.bolts.splice(i, 1); }
    }
  }

  private spawnDrop(x: number, z: number, item: Item): void {
    const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), new THREE.MeshStandardMaterial({ color: 0xffe08a, emissive: 0xffc14a, emissiveIntensity: 1.2 }));
    mesh.position.set(x, 0.5, z);
    this.scene.add(mesh);
    this.drops.push({ mesh, x, z, item, gold: 0, potion: false });
  }

  private collectNearby(): void {
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.mesh.rotation.y += 0.04;
      if (dist2(this.px, this.pz, d.x, d.z) < 1.6 * 1.6) {
        if (d.item) this.bag.push(d.item);
        this.gold += d.gold;
        if (d.potion) this.potions++;
        this.scene.remove(d.mesh);
        this.drops.splice(i, 1);
        this.audio.pickup();
      }
    }
    for (const f of this.world.feathers) {
      f.mesh.rotation.y += 0.03;
      if (!f.taken && dist2(this.px, this.pz, f.x, f.z) < 1.8 * 1.8) this.takeFeather(f.id);
    }
  }

  private takeFeather(id: number): void {
    if (this.feathers.includes(id)) return;
    this.feathers.push(id);
    const ref = this.world.feathers.find((f) => f.id === id);
    if (ref) { ref.taken = true; ref.mesh.visible = false; }
    const info = FEATHERS.find((f) => f.id === id);
    this.banner = info ? `获得月羽·${info.name}` : '获得月羽';
    this.bannerT = 2;
    this.audio.pickup();
    const n = this.feathers.length;
    if ([5, 10, 15, 20, 25, 30].includes(n)) {
      this.gold += n * 4;
      this.potions += 1;
      if (n === 10 || n === 20 || n === 30) this.skillPoints += 1;
      this.banner = `月羽收集 ${n}/30，获得里程奖励`;
    }
    this.persist();
  }

  private hurtPlayer(amount: number): void {
    if (this.iframe > 0 || this.mode !== 'play') return;
    amount *= this.scale.dmg;
    if (this.shield > 0) {
      const soak = Math.min(this.shield, amount);
      this.shield -= soak;
      amount -= soak;
    }
    amount *= Math.max(0.7, 1 - this.stats.ward * 0.02);
    if (amount <= 0) return;
    this.hp -= amount;
    this.iframe = 0.45;
    this.audio.hurt();
    this.cam.addTrauma(0.28);
    this.dmg.spawn(this.px, 1.9, this.pz, `-${amount}`);
  }

  private tryInteract(): void {
    for (const npc of NPCS) {
      if (dist2(this.px, this.pz, npc.x, npc.z) < 36) {
        this.talk(npc.id);
        return;
      }
    }
    for (const lh of this.world.lights) {
      if (dist2(this.px, this.pz, lh.x, lh.z) < 64) {
        if (lh.id === 1 && this.quest <= 2) {
          setLighthouseLit(this.world, 1, true);
          this.advanceQuest(2);
        }
        this.ui.renderTravel(LIGHTHOUSES.map((l) => ({ id: l.id, name: l.name, lit: this.world.lights.find((x) => x.id === l.id)?.lit ?? false })));
        this.mode = 'travel';
        this.ui.setMode('travel');
        this.persist();
        return;
      }
    }
    if (!this.inDungeon && dist2(this.px, this.pz, 112, 188) < 64) {
      if (!this.dungeonUnlocked) {
        this.mode = 'dialogue';
        this.ui.setDialogue('封印之门', '门后的霜雾仍在回旋。踏入沉没神殿后，封印会为你打开。');
        this.ui.setMode('dialogue');
        return;
      }
      this.mode = 'dungeon';
      this.ui.setDungeonSeed(this.lastSeed);
      this.ui.setMode('dungeon');
      return;
    }
    if (this.inDungeon && this.dungeon) {
      if (!this.chestOpened && dist2(this.px, this.pz, this.dungeon.chest.x, this.dungeon.chest.z) < 9) {
        this.openChest();
        return;
      }
      if (dist2(this.px, this.pz, this.dungeon.exit.x, this.dungeon.exit.z) < 9) {
        this.leaveDungeon();
        return;
      }
    }
    if (!this.inDungeon && dist2(this.px, this.pz, 10, 246) < 16) {
      this.endlessUnlocked = true;
      this.ui.setEndlessText(`当前难度 ${DIFFICULTY_NAME[this.difficulty]}。波次越高，敌人越多。每五波会出现精英。`);
      this.ui.renderBoard(loadLeaderboard());
      this.mode = 'endless';
      this.ui.setMode('endless');
    }
  }

  private talk(id: string): void {
    this.mode = 'dialogue';
    if (id === 'sulan') {
      if (this.quest === 1) this.advanceQuest(1);
      if (this.quest >= 8 && this.world.lights.every((l) => l.lit)) {
        this.showVictory();
        return;
      }
      const text = this.quest === 1 || this.quest === 2
        ? '月蚀吞掉了群岛的灯火。先点亮营地灯塔，再去冰湖寻找霜穹。'
        : '灯塔一盏盏亮起来了。把散落的月羽也带回来吧，银月需要它们。';
      this.ui.setDialogue('营地长老·苏澜', `${text} 当前难度：${DIFFICULTY_NAME[this.difficulty]}${this.ngPlus ? ` · 新周目+${this.ngPlus}` : ''}。`, [
        { id: 'diff-relaxed', label: '轻松' },
        { id: 'diff-normal', label: '普通' },
        { id: 'diff-eclipse', label: '月蚀' },
      ]);
    } else if (id === 'glenn') {
      this.ui.setDialogue('铁匠·格林', '把武器或护符交给我，我能用金币和碎片把它打得更亮。', [{ id: 'forge', label: '打开锻造' }]);
    } else if (id === 'luna') {
      this.ui.setDialogue('行商·露娜', '雪原路上什么都缺。药水、装备匣和碎片，价钱公道。', [{ id: 'shop', label: '看看货物' }]);
    } else {
      this.ui.setDialogue('星象学者·星尘', `你已拾起 ${this.feathers.length} 片月羽。三十片齐聚时，银月会重新认得回家的路。`);
    }
    this.ui.setMode('dialogue');
  }

  private advanceQuest(step: number): void {
    if (this.quest === step) this.quest = step + 1;
  }

  private checkQuest(): void {
    if (this.quest === 3 && this.world.lights[1].lit) this.advanceQuest(3);
    if (this.quest === 4 && this.region === 'forest' && (this.feathers.length >= 8 || this.forestKills >= 3)) this.advanceQuest(4);
    if (this.quest === 5 && this.world.lights[2].lit) this.advanceQuest(5);
    if (this.quest === 6 && this.world.lights[3].lit) this.advanceQuest(6);
    if (this.quest === 7 && this.world.lights[4].lit) this.advanceQuest(7);
  }

  private showVictory(): void {
    this.cleared = true;
    this.quest = 9;
    this.persist();
    this.mode = 'victory';
    this.ui.renderVictory(`用时 ${Math.floor(this.playTime / 60)}分${Math.floor(this.playTime % 60)}秒 · 等级 ${this.level} · 月羽 ${this.feathers.length}/30 · 首领已尽数击败。你可以继续在雪原漫游。`);
    this.ui.setMode('victory');
  }

  private openBag(): void {
    this.mode = 'bag';
    this.ui.renderBag(this.bag, this.weapon, this.amulet);
    this.ui.setMode('bag');
  }

  private openSkills(): void {
    this.mode = 'skills';
    this.ui.renderSkills(this.skillPoints, this.skills);
    this.ui.setMode('skills');
  }

  private equip(uid: string): void {
    const idx = this.bag.findIndex((i) => i.uid === uid);
    if (idx < 0) return;
    const item = this.bag[idx];
    this.bag.splice(idx, 1);
    if (item.slot === 'weapon') {
      if (this.weapon) this.bag.push(this.weapon);
      this.weapon = item;
    } else {
      if (this.amulet) this.bag.push(this.amulet);
      this.amulet = item;
    }
    this.refreshStats();
    this.ui.renderBag(this.bag, this.weapon, this.amulet);
    this.persist();
  }

  private sell(uid: string): void {
    const idx = this.bag.findIndex((i) => i.uid === uid);
    if (idx < 0) return;
    this.gold += sellValue(this.bag[idx]);
    this.bag.splice(idx, 1);
    this.ui.renderBag(this.bag, this.weapon, this.amulet);
  }

  private spendSkill(id: string): void {
    const node = SKILLS.find((s) => s.id === id);
    if (!node || this.skillPoints <= 0) return;
    const rank = this.skills[id] ?? 0;
    if (rank >= node.max) return;
    this.skills[id] = rank + 1;
    this.skillPoints--;
    this.refreshStats();
    this.ui.renderSkills(this.skillPoints, this.skills);
    this.persist();
  }

  private buy(kind: string): void {
    if (kind === 'potion' && this.gold >= 18) { this.gold -= 18; this.potions++; }
    if (kind === 'crate' && this.gold >= 40) { this.gold -= 40; this.bag.push(rollItem(Math.random() < 0.5 ? 'weapon' : 'amulet', this.level, 0.15)); }
    if (kind === 'shard' && this.gold >= 25) { this.gold -= 25; this.shards++; }
    this.banner = `金币 ${this.gold}`;
    this.bannerT = 1.2;
  }

  private forge(slot: 'weapon' | 'amulet'): void {
    const item = slot === 'weapon' ? this.weapon : this.amulet;
    if (!item || item.upgrade >= 10) return;
    const cost = 20 + item.upgrade * 8;
    if (this.gold < cost || this.shards < 1) {
      this.banner = '金币或碎片不足';
      this.bannerT = 1.4;
      return;
    }
    this.gold -= cost;
    this.shards -= 1;
    item.upgrade++;
    this.refreshStats();
    this.banner = `${item.name} 强化至 +${item.upgrade}`;
    this.bannerT = 1.6;
    this.persist();
  }

  private travel(id: number): void {
    const lh = LIGHTHOUSES.find((l) => l.id === id);
    if (!lh || !this.world.lights.find((l) => l.id === id)?.lit) return;
    this.px = lh.x + 2;
    this.pz = lh.z + 2;
    this.enterPlay();
  }

  private drink(): void {
    if (this.potions <= 0) return;
    this.potions--;
    this.hp = Math.min(this.stats.maxHp, this.hp + 40);
    this.audio.pickup();
  }

  private toggleLock(): void {
    if (this.lockId) { this.lockId = null; return; }
    let best: Foe | null = null;
    let bestD = 18;
    for (const f of this.foes) {
      if (!f.alive) continue;
      const d = Math.hypot(f.x - this.px, f.z - this.pz);
      if (d < bestD) { bestD = d; best = f; }
    }
    this.lockId = best?.id ?? null;
  }

  private lockTarget(): Foe | null {
    return this.foes.find((f) => f.id === this.lockId && f.alive) ?? null;
  }

  private showTelegraph(f: Foe, kind: 'ring' | 'line' | 'circle'): void {
    this.clearTelegraph(f);
    f.telegraph = makeTelegraph(kind, isBoss(f.kind) ? 0xff9aa8 : 0x8fd0ff);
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

  private syncWorld(): void {
    for (const f of this.foes) {
      f.root.position.x = f.x;
      f.root.position.z = f.z;
      f.root.rotation.y = f.yaw;
      f.root.visible = f.alive;
    }
  }

  private resolveMove(x: number, z: number): { x: number; z: number } {
    if (this.inDungeon && this.dungeon) return clampDungeon(this.dungeon, x, z);
    return collide(x, z, 0.42, this.world.obstacles);
  }

  private scaleFoe(f: Foe): void {
    f.maxHp = Math.round(f.maxHp * this.scale.hp);
    f.hp = f.maxHp;
    f.gold = Math.round(f.gold * this.scale.gold);
    f.xp = Math.round(f.xp * this.scale.xp);
  }

  private applyDifficulty(d: string): void {
    const next: Difficulty = d === 'relaxed' || d === 'eclipse' ? d : 'normal';
    this.difficulty = next;
    this.scale = scaleFor(this.difficulty, this.ngPlus);
    this.ui.setDifficultyValue(this.difficulty);
    if (this.mode === 'diff' || this.ui.mode === 'diff') {
      if (this.pendingNg) this.beginNgPlusRun();
      else this.resetRun();
      this.pendingNg = false;
      this.enterPlay();
      this.persist();
      return;
    }
    this.persist();
  }

  private startNgPlus(): void {
    if (!this.cleared && !loadSave()?.cleared) return;
    this.pendingNg = true;
    this.mode = 'diff';
    this.ui.setMode('diff');
  }

  private beginNgPlusRun(): void {
    const keep = {
      level: this.level, xp: this.xp, gold: this.gold, skillPoints: this.skillPoints, skills: { ...this.skills },
      bag: [...this.bag], weapon: this.weapon, amulet: this.amulet, potions: this.potions, shards: this.shards,
      feathers: [...this.feathers], ngPlus: this.ngPlus + 1,
    };
    this.resetRun();
    this.level = keep.level; this.xp = keep.xp; this.gold = keep.gold;
    this.skillPoints = keep.skillPoints; this.skills = keep.skills;
    this.bag = keep.bag; this.weapon = keep.weapon; this.amulet = keep.amulet;
    this.potions = keep.potions; this.shards = keep.shards; this.feathers = keep.feathers;
    this.ngPlus = keep.ngPlus;
    this.cleared = true;
    this.scale = scaleFor(this.difficulty, this.ngPlus);
    this.refreshStats();
    this.hp = this.stats.maxHp;
    for (const f of this.world.feathers) {
      f.taken = this.feathers.includes(f.id);
      f.mesh.visible = !f.taken;
    }
    this.banner = `新周目+${this.ngPlus}`;
    this.bannerT = 2.4;
  }

  private enterDungeon(seed: string): void {
    const use = seed || randomSeedString();
    if (this.dungeonScene) this.scene.remove(this.dungeonScene.group);
    this.clearDungeonFoes();
    const plan = generateDungeon(use, hashSeed(use));
    this.dungeon = plan;
    this.dungeonScene = buildDungeonScene(plan);
    this.scene.add(this.dungeonScene.group);
    this.world.group.visible = false;
    this.inDungeon = true;
    this.region = 'dungeon';
    this.chestOpened = false;
    this.lastSeed = use;
    this.px = plan.start.x;
    this.pz = plan.start.z;
    this.render.camera.position.set(this.px, 4.2, this.pz - 7);
    for (const s of plan.spawns) {
      const foe = this.makeSpawn(s.kind, s.id, s.x, s.z, 'dungeon');
      if (s.elite) {
        foe.name = '神殿精英守卫';
        foe.maxHp = Math.round(foe.maxHp * 2.2);
        foe.hp = foe.maxHp;
        foe.xp += 80;
        foe.gold += 40;
      }
      this.scene.add(foe.root);
      this.foes.push(foe);
    }
    this.bestDungeonRooms = Math.max(this.bestDungeonRooms, plan.rooms.length);
    this.banner = `地牢种子 ${use}`;
    this.bannerT = 2.4;
    this.enterPlay();
    this.persist();
  }

  private makeSpawn(kind: string, id: string, x: number, z: number, region: string): Foe {
    let foe: Foe;
    if (kind === 'sentinel') foe = createSentinel(id, x, z, region);
    else if (kind === 'shield') foe = createShield(id, x, z, region);
    else if (kind === 'gargoyle') foe = createGargoyle(id, x, z, region);
    else if (kind === 'assassin') foe = createAssassin(id, x, z, region);
    else if (kind === 'summoner') foe = createSummoner(id, x, z, region);
    else if (kind === 'bear') foe = createBear(id, x, z, region);
    else if (kind === 'owl') foe = createOwl(id, x, z, region);
    else foe = createWolf(id, x, z, region);
    this.scaleFoe(foe);
    return foe;
  }

  private clearDungeonFoes(): void {
    for (const f of this.foes) {
      if (f.region === 'dungeon' || f.region === 'endless') {
        this.clearTelegraph(f);
        this.scene.remove(f.root);
      }
    }
    this.foes = this.foes.filter((f) => f.region !== 'dungeon' && f.region !== 'endless');
  }

  private openChest(): void {
    if (!this.dungeon || this.chestOpened) return;
    this.chestOpened = true;
    if (this.dungeonScene) this.dungeonScene.chest.visible = false;
    const rarity = Math.random() < 0.35 + this.ngPlus * 0.05 ? 'legend' : 'epic';
    this.bag.push(rollItem(Math.random() < 0.5 ? 'weapon' : 'amulet', this.level + 2, 0.4, this.ngPlus, rarity));
    this.gold += Math.round(60 * this.scale.gold);
    this.banner = '宝箱房：获得史诗或传说装备';
    this.bannerT = 2.2;
    this.audio.chime();
    this.persist();
  }

  private leaveDungeon(): void {
    if (this.dungeon && this.chestOpened && !this.foes.some((f) => f.region === 'dungeon' && f.alive)) {
      if (!this.clearedSeeds.includes(this.dungeon.seed)) this.clearedSeeds.push(this.dungeon.seed);
    }
    this.clearDungeonFoes();
    if (this.dungeonScene) {
      this.scene.remove(this.dungeonScene.group);
      this.dungeonScene = null;
    }
    this.dungeon = null;
    this.inDungeon = false;
    this.world.group.visible = true;
    this.px = 112;
    this.pz = 184;
    this.region = 'temple';
    this.enterPlay();
    this.persist();
  }

  private startEndless(): void {
    if (this.inDungeon) this.leaveDungeon();
    this.clearDungeonFoes();
    this.endless = true;
    this.wave = 0;
    this.score = 0;
    this.waveTime = 0;
    this.px = 0;
    this.pz = 250;
    this.region = 'arena';
    this.enterPlay();
    this.nextWave();
  }

  private nextWave(): void {
    this.wave += 1;
    this.waveTime = 0;
    const elite = this.wave % 5 === 0;
    const count = elite ? 3 : 2 + Math.min(6, this.wave);
    const kinds = ['wolf', 'sentinel', 'bear', 'owl', 'assassin', 'shield', 'summoner', 'gargoyle'];
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      const foe = this.makeSpawn(kinds[(this.wave + i) % kinds.length], `wave-${this.wave}-${i}`, Math.cos(ang) * 8, 262 + Math.sin(ang) * 8, 'endless');
      this.scene.add(foe.root);
      this.foes.push(foe);
    }
    if (elite) {
      const mini = this.makeSpawn('gargoyle', `wave-elite-${this.wave}`, 0, 262, 'endless');
      mini.name = `无尽精英 · 第${this.wave}波`;
      mini.maxHp = Math.round(mini.maxHp * (1.6 + this.wave * 0.08));
      mini.hp = mini.maxHp;
      this.scene.add(mini.root);
      this.foes.push(mini);
    }
    this.banner = `无尽试炼 第 ${this.wave} 波`;
    this.bannerT = 1.8;
    this.audio.setMode(elite ? 'boss' : 'combat');
  }

  private tickEndless(dt: number): void {
    this.waveTime += dt;
    if (this.shieldMax > 0) this.shield = Math.min(this.shieldMax, this.shield + 4 * dt);
    const left = this.foes.filter((f) => f.region === 'endless' && f.alive).length;
    if (left === 0 && this.mode === 'play') {
      this.score += Math.round(100 + this.wave * 15);
      this.mode = 'perk';
      this.ui.renderPerks(rollPerks());
      this.ui.setMode('perk');
    }
  }

  private choosePerk(id: string): void {
    if (id === 'blade') this.perkBlade *= 1.25;
    if (id === 'cyclone') this.perkCd *= 0.75;
    if (id === 'dodgeheal') this.perkDodgeHeal = true;
    if (id === 'frostcrit') this.perkFrost = true;
    if (id === 'stam') this.perkStam *= 1.35;
    if (id === 'leech') this.perkLeech += 0.06;
    if (id === 'speed') this.perkSpeed *= 1.15;
    if (id === 'shield') { this.shieldMax += 30; this.shield = this.shieldMax; }
    this.enterPlay();
    this.nextWave();
  }

  private finishEndless(): void {
    if (!this.endless) return;
    recordEndless({
      wave: this.wave,
      score: this.score,
      difficulty: DIFFICULTY_NAME[this.difficulty],
      date: new Date().toISOString().slice(0, 10),
      ngPlus: this.ngPlus,
    });
    this.clearDungeonFoes();
    this.endless = false;
    this.ui.renderBoard(loadLeaderboard());
    this.banner = `无尽结束 · 第${this.wave}波 · ${this.score}分`;
    this.bannerT = 3;
  }

  private updateFox(dt: number): void {
    const tx = this.px - Math.sin(this.pyaw) * 1.3;
    const tz = this.pz - Math.cos(this.pyaw) * 1.3;
    let loot: Drop | null = null;
    let best = 64;
    for (const d of this.drops) {
      const dist = dist2(this.foxX, this.foxZ, d.x, d.z);
      if (dist < best) { best = dist; loot = d; }
    }
    const gx = loot ? loot.x : tx;
    const gz = loot ? loot.z : tz;
    this.foxX += (gx - this.foxX) * Math.min(1, dt * 4.5);
    this.foxZ += (gz - this.foxZ) * Math.min(1, dt * 4.5);
    if (loot && dist2(this.foxX, this.foxZ, loot.x, loot.z) < 1.2) {
      if (loot.item) this.bag.push(loot.item);
      this.gold += loot.gold;
      if (loot.potion) this.potions++;
      this.scene.remove(loot.mesh);
      this.drops = this.drops.filter((d) => d !== loot);
      this.audio.fox();
      this.vfx.burst(this.foxX, 0.6, this.foxZ, 0xdce8ff, 6);
    }
    this.foxCd = Math.max(0, this.foxCd - dt);
    this.foxHop = Math.max(0, this.foxHop - dt);
    if (this.foxCd <= 0 && this.hp < this.stats.maxHp * 0.85 && this.mode === 'play') {
      const heal = Math.round(12 + this.level * 1.5);
      this.hp = Math.min(this.stats.maxHp, this.hp + heal);
      this.foxCd = 18;
      this.foxHop = 0.45;
      this.audio.heal();
      this.dmg.spawn(this.px, 2.1, this.pz, `+${heal}`, false, true);
      this.vfx.burst(this.px, 1.2, this.pz, 0x8dffb0, 8);
    }
  }

  private syncFox(): void {
    this.fox.root.position.set(this.foxX, 0, this.foxZ);
    this.fox.root.rotation.y = Math.atan2(this.px - this.foxX, this.pz - this.foxZ);
    const moving = Math.hypot(this.px - this.foxX, this.pz - this.foxZ) > 1.6;
    animateFox(this.fox, this.time, moving, this.foxHop > 0 ? 1 - this.foxHop / 0.45 : 0);
    this.world.group.visible = !this.inDungeon;
    for (const f of this.foes) {
      if (this.inDungeon) f.root.visible = f.alive && f.region === 'dungeon';
      else if (this.endless) f.root.visible = f.alive && f.region === 'endless';
    }
  }

  private runInfo(): string {
    const bits = [DIFFICULTY_NAME[this.difficulty]];
    if (this.ngPlus) bits.push(`NG+${this.ngPlus}`);
    if (this.inDungeon && this.dungeon) bits.push(`种子 ${this.dungeon.seed} · 第${this.dungeon.floor}层`);
    if (this.endless) {
      const left = this.foes.filter((f) => f.region === 'endless' && f.alive).length;
      bits.push(`波次 ${this.wave} · 剩余 ${left} · 分数 ${this.score} · ${this.waveTime.toFixed(0)}秒`);
    }
    return bits.join(' · ');
  }

  private revive(): void {
    this.hp = this.stats.maxHp;
    this.stamina = this.stats.maxStam;
    if (this.endless) this.finishEndless();
    if (this.inDungeon) this.leaveDungeon();
    this.px = 0; this.pz = 4;
    this.enterPlay();
  }

  private drawUi(): void {
    const lock = this.lockTarget();
    const boss = this.foes.find((f) => (isBoss(f.kind) || f.id.startsWith('dung-elite') || f.id.startsWith('wave-elite')) && f.alive && Math.hypot(f.x - this.px, f.z - this.pz) < 20 && (this.inDungeon ? f.region === 'dungeon' : this.endless ? f.region === 'endless' : regionAt(f.x, f.z) === this.region));
    let prompt = '';
    if (this.mode === 'play') {
      const npc = NPCS.find((n) => dist2(this.px, this.pz, n.x, n.z) < 36);
      const lh = this.world.lights.find((l) => dist2(this.px, this.pz, l.x, l.z) < 64);
      if (npc) prompt = `F 与${npc.name}交谈`;
      else if (lh) prompt = 'F 使用灯塔传送 / 记录进度';
      else if (this.inDungeon && this.dungeon && !this.chestOpened && dist2(this.px, this.pz, this.dungeon.chest.x, this.dungeon.chest.z) < 9) prompt = 'F 打开宝箱';
      else if (this.inDungeon && this.dungeon && dist2(this.px, this.pz, this.dungeon.exit.x, this.dungeon.exit.z) < 9) prompt = 'F 离开地牢';
      else if (!this.inDungeon && dist2(this.px, this.pz, 112, 188) < 64) prompt = this.dungeonUnlocked ? 'F 进入随机地牢' : 'F 查看封印之门';
      else if (!this.inDungeon && dist2(this.px, this.pz, 10, 246) < 16) prompt = 'F 挑战无尽试炼';
    }
    this.ui.updateHud({
      hp: this.hp, maxHp: this.stats.maxHp, stamina: (this.stamina / this.stats.maxStam) * 100, lunar: this.lunar,
      skillCd: this.skillCd, region: this.inDungeon ? '沉没神殿地牢' : REGION_NAME[this.region], banner: this.banner, fps: this.fps, showFps: this.settings.showFps,
      bossHp: boss?.hp ?? 0, bossMax: boss?.maxHp ?? 1, bossName: boss?.name ?? '', bossVisible: Boolean(boss),
      prompt, lockName: lock?.name ?? '', objective: this.ui.questText(Math.min(this.quest, 8)),
      level: this.level, gold: this.gold, potions: this.potions, feathers: this.feathers.length,
      runInfo: this.runInfo(),
    });
    this.ui.drawMinimap(
      { x: this.px, z: this.pz, yaw: this.pyaw },
      this.foes.map((f) => ({ x: f.x, z: f.z, kind: f.kind, alive: f.alive })),
      this.world.lights.map((l) => ({ x: l.x, z: l.z, lit: l.lit })),
      [
        ...NPCS.map((n) => ({ x: n.x, z: n.z, color: '#9ad0ff' })),
        ...this.world.feathers.filter((f) => !f.taken).map((f) => ({ x: f.x, z: f.z, color: '#efe6ff' })),
      ],
    );
  }
}

declare global {
  interface Window {
    __ready?: boolean;
    __app?: { renderer: THREE.WebGLRenderer; debug?: Record<string, unknown> };
  }
}
