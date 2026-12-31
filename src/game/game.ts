import * as THREE from 'three';
import { FEATHERS, LIGHTHOUSES, NPCS, REGION_NAME, SKILLS, regionAt, xpForLevel, type RegionId } from '../content/data';
import { Input } from '../core/input';
import { clamp, dist2, wrapAngle } from '../core/math';
import { hasSave, loadSave, writeSave, type SaveData } from '../core/save';
import { loadSettings, saveSettings, type Settings } from '../core/settings';
import {
  createAssassin, createBear, createBoss1, createBoss2, createBoss3, createGargoyle, createOwl,
  createSentinel, createShield, createSummoner, createWisp, createWolf, isBoss, makeTelegraph, setTelegraphFill, type Foe,
} from '../entities/foes';
import { animateHeroine, createHeroine, type HeroineRig } from '../entities/heroine';
import { DamageLayer, Vfx } from '../combat/vfx';
import { rollItem, sellValue, type Item } from '../progress/inventory';
import { deriveStats, type DerivedStats } from '../progress/stats';
import { DIFFICULTY_NAME, scaleFor, type Difficulty, type DiffScale } from '../progress/difficulty';
import {
  FORGE_ATK, START_GOLD, bossTtk, campaignXpBudget, dropChanceFor, forgeCost, rarityLuck,
  expectedPlayerDps, regionPower, shopPrice, xpForLevel as xpNeed, xpToReach, type LootSource,
} from '../progress/balance';
import { SAVE_KEY } from '../core/save';
import { loadLeaderboard, recordEndless, rollPerks } from '../progress/endless';
import { clampDungeon, generateDungeon, type DungeonPlan } from '../dungeon/generate';
import { buildDungeonScene, type DungeonScene } from '../dungeon/scene';
import { hashSeed, randomSeedString } from '../dungeon/rng';
import { animateFox, createMoonFox, type FoxRig } from '../entities/fox';
import { ACHIEVEMENTS, BESTIARY, type BestiaryCount } from '../progress/codex';
import { BIND_LABEL, DEFAULT_BINDS, keyName, loadBinds, rebind, saveBinds, type BindAction, type Keybinds } from '../core/binds';
import { Atmosphere } from '../render/atmosphere';
import { profileFor } from '../render/quality';
import { RenderStack } from '../render/renderer';
import { AudioSys } from '../systems/audio';
import { CameraRig } from '../systems/camera';
import { Overlay } from '../ui/overlay';
import { applyWorldQuality, biomeFog, buildWorld, collide, setLighthouseLit, tickFeathers, type WorldRefs } from '../world/world';
import { inWalkable } from '../dungeon/generate';

interface Bolt { mesh: THREE.Mesh; x: number; z: number; vx: number; vz: number; life: number; dmg: number }
interface Drop { mesh: THREE.Mesh; x: number; z: number; item: Item | null; gold: number; potion: boolean }
interface Hazard { mesh: THREE.Mesh; x: number; z: number; t: number; max: number; dmg: number }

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
  private hazards: Hazard[] = [];
  private boltPool: THREE.Mesh[] = [];
  private dropPool: THREE.Mesh[] = [];
  private outlinePool: THREE.Mesh[] = [];
  private camTarget = new THREE.Vector3();
  private lockVec = new THREE.Vector3();
  private projVec = new THREE.Vector3();

  private mode: 'title' | 'play' | 'pause' | 'dialogue' | 'dead' | 'bag' | 'skills' | 'shop' | 'forge' | 'travel' | 'victory' | 'diff' | 'dungeon' | 'perk' | 'endless' | 'board' | 'codex' | 'photo' | 'quests' | 'cutscene' | 'tutorial' = 'title';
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
  private combatUntil = 0;
  private stepT = 0;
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
  private achievements: string[] = [];
  private bestiary: Record<string, BestiaryCount> = {};
  private sides: Record<string, number> = { sulan: 0, glenn: 0, luna: 0, stardust: 0 };
  private shardsGot: string[] = [];
  private cratesGot: string[] = [];
  private tutorialDone = false;
  private tutorialStep = 0;
  private cutscenes: string[] = [];
  private foxHeals = 0;
  private perfectDodges = 0;
  private shopDiscount = false;
  private forgeKills = 0;
  private toast = '';
  private toastT = 0;
  private binds: Keybinds = loadBinds();
  private rebindAction: BindAction | null = null;
  private bindNote = '';
  private cutId = '';
  private cutLines: { name: string; text: string }[] = [];
  private cutIndex = 0;
  private photoYaw = 0.4;
  private photoPitch = 0.35;
  private photoX = 0;
  private photoY = 3;
  private photoZ = 8;
  private photoBarHidden = false;
  private camSave = { yaw: 0.35, pitch: 0.42, distance: 7.2, fov: 50 };
  private dummy!: THREE.Group;
  private pickups: { id: string; kind: 'shard' | 'crate'; x: number; z: number; mesh: THREE.Object3D }[] = [];
  private bufLight = 0;
  private bufHeavy = 0;
  private bufDodge = 0;
  private bufSkill = 0;
  private dodgeGuard = 0;
  private lastHitstop = 0;
  private swingHit = false;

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
    this.input.setBinds(this.binds);
    this.makeWorldPickups();
    this.makeDummy();
    this.spawnFoes();
    this.initPools();
    this.render.bindScene(this.scene);
    this.applySettings(this.settings);
    this.bindUi();
    this.bindTouch();
    this.ui.setMode('title');
    this.cam.yaw = 0.4;
    const onViewportChange = () => {
      this.render.resize();
      this.resetTouchControls();
      this.ui.setMode(this.ui.mode);
    };
    window.addEventListener('resize', onViewportChange);
    window.addEventListener('orientationchange', onViewportChange);
    window.addEventListener('blur', () => this.resetTouchControls());
    window.addEventListener('pointerdown', () => this.audio.unlock());
    window.addEventListener('keydown', () => this.audio.unlock());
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
        startNew: (diff: string) => {
          this.pendingNg = false;
          this.ngPlus = 0;
          this.mode = 'diff';
          this.applyDifficulty(diff);
          this.finishCutscene();
          this.finishTutorial(false);
        },
        startNg: (diff: string, ng: number) => {
          this.cleared = true;
          this.pendingNg = true;
          this.ngPlus = Math.max(0, Math.round(ng) - 1);
          this.mode = 'diff';
          this.applyDifficulty(diff);
          this.finishCutscene();
          this.finishTutorial(false);
        },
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
          achievements: ACHIEVEMENTS.length,
          unlocked: this.achievements.length,
          bestiary: BESTIARY.length,
          feathers: FEATHERS.length,
          sides: this.sides,
          mode: this.mode,
          tutorial: this.tutorialStep,
          action: this.action,
          combo: this.combo,
          hitstop: this.hitstop,
          lastHitstop: this.lastHitstop,
          perfectDodges: this.perfectDodges,
          stamina: this.stamina,
          lunar: this.lunar,
          skillCd: this.skillCd,
        }),
        warp: (x: number, z: number) => { this.px = x; this.pz = z; this.region = this.inDungeon ? 'dungeon' : regionAt(x, z); },
        foeHp: (id: string) => this.foes.find((f) => f.id === id)?.hp ?? -1,
        foeState: (id: string) => this.foes.find((f) => f.id === id)?.state ?? '',
        boss: (id: string) => {
          const f = this.foes.find((x) => x.id === id);
          return f ? { state: f.state, phase: f.phase, move: f.moveName, telegraph: Boolean(f.telegraph), hp: f.hp, maxHp: f.maxHp, aimLocked: f.aimLocked } : null;
        },
        setBossHp: (id: string, ratio: number) => {
          const f = this.foes.find((x) => x.id === id);
          if (f) f.hp = f.maxHp * ratio;
        },
        warpBoss: (id: string) => {
          const f = this.foes.find((x) => x.id === id);
          if (!f) return;
          this.px = f.x;
          this.pz = f.z - 3.2;
          this.region = f.region === 'forest' ? 'forest' : f.region === 'arena' ? 'arena' : 'lake';
        },
        playerHp: () => this.hp,
        pos: () => ({ x: this.px, z: this.pz }),
        leaveDungeon: () => { if (this.inDungeon) this.leaveDungeon(); },
        camera: () => ({
          distance: this.cam.distance,
          boom: this.cam.distance,
          indoor: this.cam.indoor,
          pulled: this.cam.pulled,
          yaw: this.cam.yaw,
          pitch: this.cam.pitch,
          fov: this.render.camera.fov,
          lockId: this.lockId,
          camDist: this.render.camera.position.distanceTo(new THREE.Vector3(this.px, 1.4, this.pz)),
        }),
        lockNearest: () => { this.lockId = null; this.toggleLock(); return this.lockId; },
        parkAdds: () => {
          for (const f of this.foes) {
            if (!isBoss(f.kind) && f.region === 'arena') { f.alive = false; f.root.visible = false; }
          }
        },
        openCodex: () => { this.mode = 'codex'; this.ui.setMode('codex'); this.renderCodex('ach'); },
        openPhoto: () => this.enterPhoto(),
        openSettings: () => { this.ui.syncSettingsForm(); this.refreshBinds(); this.ui.setMode('settings'); },
        skipIntro: () => { this.finishCutscene(); this.finishTutorial(false); },
        touch: () => ({
          stickX: this.input.stickX,
          stickZ: this.input.stickZ,
          moveX: this.input.intents.moveX,
          moveZ: this.input.intents.moveZ,
          lookId: this.input.lookId,
          stickId: this.stickPointer,
          yaw: this.cam.yaw,
          mode: this.mode,
        }),
        audio: () => this.audio.snapshot(),
        playSfx: (name: string) => { this.audio.unlock(); this.audio.playNamed(name); },
        setMusic: (mode: string) => this.audio.setMode(mode as 'menu' | 'camp' | 'explore' | 'dungeon' | 'combat' | 'boss' | 'victory', this.inDungeon),
        balance: () => this.balanceSnapshot(),
        rollLoot: (source: string, n: number) => this.rollLootSample(source as LootSource, n),
        sampleAffix: () => rollItem('weapon', this.level, 0.1, this.ngPlus, 'legend', 'boss').affixes.map((a) => a.key),
        saveRoundtrip: () => this.saveRoundtrip(),
        grantProgress: (level: number, gold: number, shards: number) => {
          this.level = Math.max(1, Math.round(level));
          this.gold = Math.max(0, Math.round(gold));
          this.shards = Math.max(0, Math.round(shards));
          this.refreshStats();
          this.hp = this.stats.maxHp;
        },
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
    this.ui.onCodexTab = (tab) => this.renderCodex(tab);
    this.ui.onPhotoFilter = (id) => this.onPhotoUi(id);
    this.ui.onPhotoFov = (v) => { this.render.camera.fov = v; this.render.camera.updateProjectionMatrix(); };
    this.ui.onPhotoHide = () => { this.photoBarHidden = !this.photoBarHidden; this.ui.setPhotoBar(this.photoBarHidden); };
    this.ui.onPhotoSave = () => this.savePhoto();
    this.ui.onPhotoExit = () => this.exitPhoto();
    this.ui.onCutsceneNext = () => this.advanceCutscene();
    this.ui.onCutsceneSkip = () => this.finishCutscene();
    this.ui.onTutorialSkip = () => this.finishTutorial(false);
    this.ui.onRebind = (action) => { this.rebindAction = action as BindAction; this.bindNote = '请按下新的按键'; this.refreshBinds(); };
    this.ui.onResetBinds = () => { this.binds = { ...DEFAULT_BINDS }; saveBinds(this.binds); this.input.setBinds(this.binds); this.bindNote = '已恢复默认按键'; this.refreshBinds(); };
    this.ui.onSide = (id) => this.handleSide(id);
    this.ui.onQuests = () => this.renderQuestPanel();
    this.ui.onForgeOpen = () => this.ui.renderForge(this.weapon, this.amulet);
    this.ui.onShopOpen = () => this.ui.renderShop(this.weapon, this.amulet, this.gold, this.shopDiscount);
    this.ui.onBag = () => this.openBag();
    this.ui.onSkills = () => this.openSkills();
    this.ui.onHudSettings = () => {
      this.mode = 'pause';
      this.ui.settingsFrom = 'play';
      this.ui.syncSettingsForm();
      this.refreshBinds();
      this.ui.setMode('settings');
    };
    this.ui.onSettingsBack = () => {
      if (this.ui.settingsFrom === 'play') this.enterPlay();
      else this.ui.setMode(this.ui.settingsFrom);
    };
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

  private stickPointer: number | null = null;

  private shapeStick(x: number, z: number): { x: number; z: number } {
    const mag = Math.hypot(x, z);
    if (mag < 0.12) return { x: 0, z: 0 };
    const t = Math.min(1, (mag - 0.12) / 0.88);
    const curved = Math.pow(t, 1.35);
    const scale = mag > 1 ? 1 / mag : 1;
    return { x: x * scale * curved, z: z * scale * curved };
  }

  private resetTouchControls(): void {
    this.stickPointer = null;
    this.input.resetTouch();
    const knob = this.ui.root.querySelector('#knob') as HTMLElement | null;
    if (knob) knob.style.transform = '';
    this.ui.root.querySelectorAll('.touch-actions button.pressed, #stick.pressed').forEach((el) => el.classList.remove('pressed'));
  }

  private bindTouch(): void {
    const zone = this.ui.root.querySelector('#stick-zone') as HTMLElement;
    const stick = this.ui.root.querySelector('#stick') as HTMLElement;
    const knob = this.ui.root.querySelector('#knob') as HTMLElement;
    const lookzone = this.ui.root.querySelector('#lookzone') as HTMLElement;
    const setStick = (e: PointerEvent) => {
      const r = stick.getBoundingClientRect();
      const rawX = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
      const rawZ = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
      const shaped = this.shapeStick(rawX, rawZ);
      this.input.stickX = shaped.x;
      this.input.stickZ = shaped.z;
      const visual = Math.min(1, Math.hypot(rawX, rawZ));
      const nx = Math.hypot(rawX, rawZ) > 0.001 ? rawX / Math.hypot(rawX, rawZ) : 0;
      const nz = Math.hypot(rawX, rawZ) > 0.001 ? rawZ / Math.hypot(rawX, rawZ) : 0;
      knob.style.transform = `translate(${nx * visual * 28}px, ${nz * visual * 28}px)`;
    };
    const clearStick = (e: PointerEvent) => {
      if (e.pointerId !== this.stickPointer) return;
      this.stickPointer = null;
      this.input.stickX = 0;
      this.input.stickZ = 0;
      knob.style.transform = '';
      stick.classList.remove('pressed');
    };
    zone.addEventListener('pointerdown', (e) => {
      if (this.stickPointer !== null) return;
      e.preventDefault();
      this.stickPointer = e.pointerId;
      try { zone.setPointerCapture(e.pointerId); } catch { /* synthetic or already released */ }
      stick.classList.add('pressed');
      setStick(e);
    });
    zone.addEventListener('pointermove', (e) => { if (e.pointerId === this.stickPointer) setStick(e); });
    zone.addEventListener('pointerup', clearStick);
    zone.addEventListener('pointercancel', clearStick);
    zone.addEventListener('lostpointercapture', clearStick);

    const endLook = (e: PointerEvent) => this.input.endLook(e);
    lookzone.addEventListener('pointerdown', (e) => {
      if (e.pointerId === this.stickPointer) return;
      e.preventDefault();
      try { lookzone.setPointerCapture(e.pointerId); } catch { /* synthetic or already released */ }
      this.input.beginLook(e);
    });
    lookzone.addEventListener('pointermove', (e) => this.input.moveLook(e));
    lookzone.addEventListener('pointerup', endLook);
    lookzone.addEventListener('pointercancel', endLook);
    lookzone.addEventListener('lostpointercapture', endLook);

    this.ui.root.querySelectorAll<HTMLButtonElement>('[data-act]').forEach((btn) => {
      let pid: number | null = null;
      btn.addEventListener('pointerdown', (ev) => {
        if (pid !== null) return;
        ev.preventDefault();
        ev.stopPropagation();
        pid = ev.pointerId;
        try { btn.setPointerCapture(ev.pointerId); } catch { /* synthetic or already released */ }
        btn.classList.add('pressed');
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
      const release = (ev: PointerEvent) => {
        if (ev.pointerId !== pid) return;
        pid = null;
        btn.classList.remove('pressed');
      };
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('lostpointercapture', release);
    });
  }

  private applySettings(s: Settings): void {
    this.settings = s;
    saveSettings(s);
    this.ui.settings = s;
    const profile = profileFor(s.quality, 0);
    this.render.applyProfile(profile);
    this.render.bindScene(this.scene);
    this.atmos.setQuality(s.quality, profile.shadows, profile.shadowSize, profile.fogMul, profile.far);
    this.vfx.setQuality(s.quality);
    this.applyQualityScene(s.quality);
    this.cam.shakeEnabled = s.shake && s.shakeIntensity > 0;
    this.cam.shakeScale = s.shakeIntensity;
    this.dmg.enabled = s.damageNumbers;
    this.audio.settings = s;
    this.audio.applyVolumes();
  }

  private enterPlay(): void {
    this.mode = 'play';
    this.ui.setMode('play');
  }

  private tickMusic(dt: number): void {
    this.audio.update(dt);
    if (this.mode === 'title' || this.mode === 'diff') {
      this.audio.setMode('menu');
      return;
    }
    if (this.mode === 'victory') {
      this.audio.setMode('victory');
      return;
    }
    const nearby = this.foes.filter((f) => {
      if (!f.alive || f.kind === 'wisp') return false;
      if (this.inDungeon && f.region !== 'dungeon') return false;
      if (this.endless && f.region !== 'endless') return false;
      if (!this.inDungeon && !this.endless && f.region !== 'dungeon' && f.region !== 'endless' && regionAt(f.x, f.z) !== this.region && !isBoss(f.kind)) return false;
      return Math.hypot(f.x - this.px, f.z - this.pz) < (isBoss(f.kind) || f.id.startsWith('dung-elite') || f.id.startsWith('wave-elite') ? 22 : 14);
    });
    const bossNear = nearby.some((f) => isBoss(f.kind) || f.id.startsWith('dung-elite') || f.id.startsWith('wave-elite'));
    const now = performance.now();
    if (bossNear) {
      this.combatUntil = now + 2500;
      this.audio.setMode('boss', this.inDungeon);
      return;
    }
    if (nearby.length > 0) {
      this.combatUntil = now + 2500;
      this.audio.setMode('combat', this.inDungeon);
      return;
    }
    if (now < this.combatUntil) return;
    if (this.inDungeon) this.audio.setMode('dungeon', true);
    else if (this.region === 'camp') this.audio.setMode('camp');
    else this.audio.setMode('explore');
  }

  private resetRun(): void {
    this.px = 0; this.pz = 4; this.pyaw = 0;
    this.level = 1; this.xp = 0; this.gold = START_GOLD; this.skillPoints = 0;
    this.skills = {}; this.bag = []; this.weapon = rollItem('weapon', 1, 0, this.ngPlus, this.ngPlus > 0 ? 'fine' : 'common', 'regular'); this.amulet = null;
    this.potions = 2; this.shards = 0; this.quest = 1; this.feathers = [];
    this.forestKills = 0; this.cleared = false; this.lunar = 0; this.playTime = 0;
    this.sides = { sulan: 0, glenn: 0, luna: 0, stardust: 0 };
    this.shardsGot = []; this.cratesGot = []; this.tutorialDone = false; this.tutorialStep = 0;
    this.cutscenes = []; this.foxHeals = 0; this.perfectDodges = 0; this.shopDiscount = false; this.forgeKills = 0;
    this.achievements = []; this.bestiary = {};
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
    this.level = s.level ?? 1; this.xp = s.xp ?? 0; this.gold = s.gold ?? START_GOLD;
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
    this.achievements = s.achievements ?? [];
    this.bestiary = s.bestiary ?? {};
    this.sides = s.sides ?? { sulan: 0, glenn: 0, luna: 0, stardust: 0 };
    this.shardsGot = s.shardsGot ?? [];
    this.cratesGot = s.cratesGot ?? [];
    this.tutorialDone = s.tutorialDone ?? false;
    this.cutscenes = s.cutscenes ?? [];
    this.foxHeals = s.foxHeals ?? 0;
    this.perfectDodges = s.perfectDodges ?? 0;
    this.shopDiscount = s.shopDiscount ?? false;
    if (s.binds) { this.binds = { ...DEFAULT_BINDS, ...s.binds } as Keybinds; this.input.setBinds(this.binds); }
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
      achievements: this.achievements, bestiary: this.bestiary, sides: this.sides,
      shardsGot: this.shardsGot, cratesGot: this.cratesGot, tutorialDone: this.tutorialDone,
      cutscenes: this.cutscenes, foxHeals: this.foxHeals, perfectDodges: this.perfectDodges,
      shopDiscount: this.shopDiscount, binds: this.binds,
      shakeIntensity: this.settings.shakeIntensity, damageNumbers: this.settings.damageNumbers, colorblind: this.settings.colorblind,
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
    if (this.fpsAcc >= 0.25) { this.fps = this.fpsN / this.fpsAcc; this.fpsAcc = 0; this.fpsN = 0; }
    if (this.mode !== 'play' && this.mode !== 'tutorial') this.resetTouchControls();
    this.input.sampleMove();
    const i = this.input.intents;
    if (this.rebindAction) this.captureRebind();
    if (i.pause) {
      if (this.mode === 'cutscene') this.finishCutscene();
      else if (this.mode === 'photo') this.exitPhoto();
      else if (this.mode === 'play' || this.mode === 'tutorial') { this.mode = 'pause'; this.ui.setMode('pause'); }
      else if (this.mode === 'pause') this.enterPlay();
    }
    if (this.mode === 'play' || this.mode === 'tutorial') {
      if (i.skills) this.openSkills();
      if (i.bag) this.openBag();
      if (i.potion) this.drink();
      if (i.codex) { this.mode = 'codex'; this.ui.setMode('codex'); this.renderCodex('ach'); }
      if (i.photo) this.enterPhoto();
      this.acc += dt;
      while (this.acc >= STEP) { this.simulate(STEP); this.acc -= STEP; }
    } else if (this.mode === 'photo') {
      this.updatePhoto(dt);
    } else {
      animateHeroine(this.heroine, this.time, false, 0, 0, 0.1);
    }
    this.camTarget.set(this.px, 0, this.pz);
    const target = this.camTarget;
    const lock = this.lockTarget();
    if (this.mode !== 'photo') {
      const lockY = lock ? this.lockHeight(lock) : 1.2;
      this.cam.update(
        this.render.camera,
        target,
        lock ? this.lockVec.set(lock.x, lockY, lock.z) : null,
        dt,
        this.time,
        this.mode === 'title',
        {
          indoor: this.inDungeon || this.nearTightWalls(),
          fovBoost: this.action === 'dodge' ? 4 : this.action === 'ult' ? 7 : 0,
          lockHeight: lockY,
          blocked: (x, z) => this.cameraBlocked(x, z),
        },
      );
    }
    const fog = biomeFog(this.region);
    this.atmos.setBiome(fog.color, fog.density, this.scene);
    this.atmos.update(dt, target, this.scene);
    this.render.renderer.toneMappingExposure = this.atmos.rendererExposureHint;
    this.vfx.update(dt);
    this.heroine.root.position.set(this.px, 0, this.pz);
    this.heroine.root.rotation.y = this.pyaw;
    this.syncWorld();
    tickFeathers(this.world, this.time);
    if (this.settings.quality === 'low') applyWorldQuality(this.world, 'low', this.px, this.pz, this.region);
    this.syncFox();
    this.syncOutlines();
    this.render.render(this.scene);
    this.drawUi();
    this.dmg.update(dt, this.render.camera, innerWidth, innerHeight);
    this.tickMusic(dt);
    this.input.beginFrame();
  }

  private simulate(dt: number): void {
    this.playTime += dt;
    if (this.hitstop > 0) { this.hitstop -= dt; return; }
    this.bannerT = Math.max(0, this.bannerT - dt);
    if (this.bannerT <= 0) this.banner = '';
    this.toastT = Math.max(0, this.toastT - dt);
    this.tickTutorial();
    this.collectSidePickups();
    this.noteEncounters();
    this.maybeBossCutscene();
    this.skillCd = Math.max(0, this.skillCd - dt);
    this.comboT = Math.max(0, this.comboT - dt);
    if (this.comboT <= 0) this.combo = 0;
    this.iframe = Math.max(0, this.iframe - dt);
    this.dodgeGuard = Math.max(0, this.dodgeGuard - dt);
    this.bufLight = Math.max(0, this.bufLight - dt);
    this.bufHeavy = Math.max(0, this.bufHeavy - dt);
    this.bufDodge = Math.max(0, this.bufDodge - dt);
    this.bufSkill = Math.max(0, this.bufSkill - dt);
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
    this.releaseLockIfLost();
    if (look.interact) this.tryInteract();
    if (this.region === 'temple') this.dungeonUnlocked = true;
    if (this.region === 'arena') this.endlessUnlocked = true;
    const next = this.inDungeon ? 'dungeon' : regionAt(this.px, this.pz);
    if (next !== this.region) {
      this.region = next;
      this.banner = REGION_NAME[next];
      this.bannerT = 2.2;
      if (next === 'forest' && this.quest === 4) this.advanceQuest(4);
    }
    this.updateAction(dt);
    this.updatePlayerMove(dt);
    this.updateFoes(dt);
    this.updateBolts(dt);
    this.updateHazards(dt);
    this.checkPerfectDodge();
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
    this.stepT -= dt;
    if (this.stepT <= 0) {
      this.audio.footstep();
      this.stepT = 0.34;
    }
  }

  private updateAction(dt: number): void {
    const i = this.input.intents;
    if (i.light || i.lightHeld) this.bufLight = 0.18;
    if (i.heavy) this.bufHeavy = 0.18;
    if (i.dodge) this.bufDodge = 0.16;
    if (i.skill) this.bufSkill = 0.16;

    const attacking = this.action === 'atk-light' || this.action === 'atk-heavy';
    const timing = this.attackTiming();
    const inRecovery = attacking && this.actionT >= timing.hitAt;
    const lateWindup = attacking && this.actionT >= timing.hitAt * 0.5 && this.actionT < timing.hitAt;

    if (this.action === 'idle' || this.action === 'move') {
      if (this.bufDodge > 0 && this.stamina >= this.stats.dodgeCost) this.beginDodge();
      else if (i.ult && this.lunar >= 100) this.beginUlt();
      else if (this.bufSkill > 0 && this.skillCd <= 0 && this.stamina >= 24) this.beginSkill();
      else if (this.bufHeavy > 0) this.beginAttack('heavy');
      else if (this.bufLight > 0) this.beginAttack('light');
    } else if ((inRecovery || lateWindup) && this.bufDodge > 0 && this.stamina >= this.stats.dodgeCost) {
      this.beginDodge();
    } else if (inRecovery && this.action === 'atk-light' && this.bufLight > 0 && this.combo < 3) {
      this.beginAttack('light');
    } else if (inRecovery && this.bufSkill > 0 && this.skillCd <= 0 && this.stamina >= 24) {
      this.beginSkill();
    }
    if (this.action === 'idle') return;
    this.actionT += dt;
    if (this.action === 'dodge') {
      this.px += Math.sin(this.pyaw) * 12 * dt;
      this.pz += Math.cos(this.pyaw) * 12 * dt;
      const r = this.resolveMove(this.px, this.pz);
      this.px = r.x; this.pz = r.z;
      this.afterT += dt;
      if (this.afterT > 0.045) { this.vfx.afterimage(this.heroine.root); this.afterT = 0; }
      if (this.actionT >= 0.36) this.action = 'idle';
    } else if (this.action === 'atk-light' || this.action === 'atk-heavy') {
      const heavy = this.action === 'atk-heavy';
      const now = this.attackTiming();
      if (!this.swingHit && this.actionT >= now.hitAt) {
        this.swingHit = true;
        this.resolvePlayerHit(heavy);
      }
      if (this.actionT >= now.end) this.action = 'idle';
    } else if (this.action === 'skill') {
      if (this.actionT >= 0.16 && this.actionT <= 0.72 && Math.floor(this.actionT * 9) !== Math.floor((this.actionT - dt) * 9)) {
        this.resolveAoe(this.stats.cycloneR, (10 + this.stats.atk * 0.4) * this.stats.skillMul, false);
        this.vfx.burst(this.px, 1, this.pz, 0xdce8ff, 6);
      }
      this.pyaw += dt * 11;
      if (this.actionT >= 0.92) this.action = 'idle';
    } else if (this.action === 'ult') {
      if (this.actionT >= 0.42 && this.actionT - dt < 0.42) {
        this.resolveAoe(7.5, (70 + this.stats.atk) * this.stats.skillMul, true);
        this.vfx.burst(this.px, 1.4, this.pz, 0xb9ccff, 22);
        this.vfx.lunarFlash(this.px, this.pz);
        this.applyHitstop(0.14);
        this.cam.addTrauma(0.62);
        this.audio.ult();
      }
      if (this.actionT >= 1.18) this.action = 'idle';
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
      if (this.combo >= 3) this.unlock('combo3');
      if (this.tutorialStep === 2) this.tutorialStep = 3;
      this.comboT = 0.55;
      this.action = 'atk-light';
    } else {
      this.combo = 0;
      this.action = 'atk-heavy';
    }
    this.actionT = 0;
    this.swingHit = false;
    this.bufLight = 0;
    this.bufHeavy = 0;
    const step = kind === 'heavy' ? 0.62 : this.combo >= 3 ? 0.48 : this.combo === 2 ? 0.34 : 0.26;
    this.px += Math.sin(this.pyaw) * step;
    this.pz += Math.cos(this.pyaw) * step;
    const landed = this.resolveMove(this.px, this.pz);
    this.px = landed.x; this.pz = landed.z;
    this.audio.swing();
    this.vfx.slash(this.px + Math.sin(this.pyaw), 1.05, this.pz + Math.cos(this.pyaw), this.pyaw, kind === 'heavy', this.combo);
  }

  private attackTiming(): { hitAt: number; end: number } {
    if (this.action === 'atk-heavy') return { hitAt: 0.32, end: 0.78 };
    if (this.combo >= 3) return { hitAt: 0.2, end: 0.58 };
    if (this.combo === 2) return { hitAt: 0.14, end: 0.4 };
    return { hitAt: 0.1, end: 0.32 };
  }

  private applyHitstop(seconds: number): void {
    this.hitstop = Math.max(this.hitstop, seconds);
    this.lastHitstop = seconds;
  }

  private beginDodge(): void {
    this.action = 'dodge'; this.actionT = 0;
    this.iframe = this.stats.iframe;
    this.dodgeGuard = Math.max(0.22, this.stats.iframe);
    this.stamina -= this.stats.dodgeCost;
    this.stamDelay = 0.35;
    this.bufDodge = 0;
    this.audio.dodge();
    if (this.perkDodgeHeal) this.hp = Math.min(this.stats.maxHp, this.hp + 6);
    if (this.tutorialStep === 3) this.tutorialStep = 4;
  }

  private beginSkill(): void {
    this.action = 'skill'; this.actionT = 0;
    this.skillCd = this.stats.cycloneCd * this.perkCd;
    this.stamina -= 24; this.stamDelay = 0.4;
    this.bufSkill = 0;
    this.audio.skill();
    if (this.tutorialStep === 4) this.tutorialStep = 5;
  }

  private beginUlt(): void { this.action = 'ult'; this.actionT = 0; this.lunar = 0; }

  private resolvePlayerHit(heavy: boolean): void {
    const comboMul = 1 + (this.skills.combo ?? 0) * 0.08;
    const finisher = !heavy && this.combo >= 3 ? 1.35 : 1;
    let dmg = (heavy ? (26 + this.stats.atk) * this.stats.heavyMul : (10 + this.combo * 3 + this.stats.atk * 0.6) * comboMul * finisher) * this.perkBlade * (1 + this.stats.comboBonus * 0.02);
    const crit = Math.random() < this.stats.crit;
    if (crit) dmg *= this.stats.critDmg;
    const range = heavy ? 2.75 : this.combo >= 3 ? 2.45 : this.combo === 2 ? 2.3 : 2.05;
    let hit = false;
    let blocked = false;
    for (const f of this.foes) {
      if (!f.alive) continue;
      const dx = f.x - this.px, dz = f.z - this.pz;
      const dist = Math.hypot(dx, dz);
      if (dist > range + f.radius) continue;
      if (Math.abs(wrapAngle(Math.atan2(dx, dz) - this.pyaw)) > (heavy ? 0.9 : 1.15)) continue;
      const result = this.hurtFoe(f, dmg, heavy || crit, crit);
      hit = true;
      if (result === 'block') blocked = true;
    }
    if (hit) {
      const stop = heavy ? 0.1 : this.combo >= 3 ? 0.075 : 0.034;
      this.applyHitstop(crit ? stop + 0.028 : stop);
      this.cam.addTrauma(heavy || this.combo >= 3 ? 0.34 : 0.14);
      if (blocked && !crit) this.audio.block();
      else this.audio.hit(crit);
      const leech = this.stats.lifesteal + this.perkLeech;
      if (leech > 0) this.hp = Math.min(this.stats.maxHp, this.hp + dmg * leech);
      if (crit && this.perkFrost) this.resolveAoe(2.4, 8 + this.stats.atk * 0.3, false);
    }
  }

  private resolveAoe(radius: number, dmg: number, ult: boolean): void {
    for (const f of this.foes) {
      if (!f.alive) continue;
      if (dist2(this.px, this.pz, f.x, f.z) <= (radius + f.radius) ** 2) this.hurtFoe(f, dmg, ult, ult);
    }
  }

  private hurtFoe(f: Foe, dmg: number, heavy: boolean, crit = false): 'block' | 'hit' {
    let blocked = false;
    if (f.kind === 'shield' && !heavy && this.stats.pierce <= 0) {
      const facing = Math.abs(wrapAngle(Math.atan2(this.px - f.x, this.pz - f.z) - f.yaw));
      if (facing < 0.9) { dmg *= 0.25; blocked = true; }
    } else if (f.kind === 'shield' && this.stats.pierce > 0) {
      dmg *= 1 + this.stats.pierce * 0.04;
    }
    f.hp -= dmg;
    this.lunar = Math.min(100, this.lunar + (heavy ? 14 : 8) * this.stats.charge);
    this.vfx.burst(f.x, 1.1, f.z, crit ? 0xffe08a : 0xe8f0ff, crit ? 16 : heavy ? 12 : 7);
    this.dmg.spawn(f.x, 1.8, f.z, String(Math.round(dmg)), crit || heavy);
    const dx = f.x - this.px;
    const dz = f.z - this.pz;
    const len = Math.hypot(dx, dz) || 1;
    const knock = heavy ? 0.62 : this.combo >= 3 ? 0.42 : 0.2;
    f.x += (dx / len) * knock;
    f.z += (dz / len) * knock;
    f.flashT = crit || heavy ? 0.2 : 0.12;
    if (!isBoss(f.kind)) { f.state = 'stagger'; f.stateT = heavy || this.combo >= 3 ? -0.12 : 0; }
    if (f.hp <= 0) this.killFoe(f);
    return blocked ? 'block' : 'hit';
  }

  private killFoe(f: Foe): void {
    f.alive = false; f.hp = 0; f.root.visible = false;
    this.clearTelegraph(f);
    if (this.lockId === f.id) this.lockId = null;
    this.gainXp(Math.round(f.xp * this.scale.xp));
    this.gold += Math.round(f.gold * this.scale.gold);
    if (this.endless) this.score += Math.round(20 + f.maxHp);
    if (f.region === 'forest' && !isBoss(f.kind)) this.forestKills++;
    const elite = f.id.startsWith('dung-elite') || f.id.startsWith('wave-elite');
    const source: LootSource = isBoss(f.kind) ? 'boss' : elite ? 'elite' : 'regular';
    if (Math.random() < dropChanceFor(source, this.scale.loot)) {
      this.spawnDrop(f.x, f.z, rollItem(Math.random() < 0.5 ? 'weapon' : 'amulet', this.level, rarityLuck(this.scale, this.ngPlus, source), this.ngPlus, undefined, source));
    }
    const shardChance = source === 'boss' ? 1 : source === 'elite' ? 0.48 : 0.22;
    if (Math.random() < shardChance) this.shards += source === 'boss' ? 2 : 1;
    if (f.kind === 'boss1') this.lightTower(2, '冰湖灯塔重燃');
    if (f.kind === 'boss2') this.lightTower(3, '林间灯塔重燃');
    if (f.kind === 'boss3') this.lightTower(5, '终焉灯塔重燃');
    if (f.kind === 'gargoyle' && !this.foes.some((x) => x.kind === 'gargoyle' && x.alive && x.region !== 'dungeon')) this.lightTower(4, '神殿灯塔重燃');
    this.noteKill(f);
  }

  private lightTower(id: number, text: string): void {
    setLighthouseLit(this.world, id, true);
    this.gainXp(id === 1 ? 16 : id === 2 ? 24 : id === 3 ? 30 : id === 4 ? 36 : 40);
    this.banner = text; this.bannerT = 2.8;
    this.audio.chime();
    if (id === 1) this.unlock('light1');
    if (id === 3) this.unlock('light3');
    if (id === 5) this.unlock('light5');
    if (this.world.lights.every((l) => l.lit)) this.playCutscene('finale');
    this.persist();
  }

  private gainXp(n: number): void {
    this.xp += n;
    while (this.xp >= xpForLevel(this.level)) {
      this.xp -= xpForLevel(this.level);
      this.level++;
      if (this.level >= 5) this.unlock('level5');
      if (this.level >= 10) this.unlock('level10');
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
      f.flashT = Math.max(0, f.flashT - dt);
      f.stateT += dt;
      const dx = this.px - f.x, dz = this.pz - f.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      const home = f.region === 'dungeon' || f.region === 'endless' ? f.region : regionAt(f.x, f.z);
      const here = this.inDungeon ? 'dungeon' : this.endless ? 'endless' : this.region;
      if (this.endless && f.region !== 'endless') continue;
      if (here !== home && !isBoss(f.kind) && f.kind !== 'wisp') continue;
      if (dist > 22 && !isBoss(f.kind)) continue;
      if (!(isBoss(f.kind) && f.aimLocked)) f.yaw = Math.atan2(dx, dz);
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
    if (f.hp < f.maxHp * 0.5 && f.phase === 1) this.queueBossPhase(f, 2, '霜穹进入狂暴');
    if (this.tickBossGate(f)) return;
    if (f.state === 'idle') {
      if (dist > 3.2) { f.x += (dx / dist) * 2.6 * dt; f.z += (dz / dist) * 2.6 * dt; }
      else if (f.cooldown <= 0) {
        if (f.phase === 2 && Math.random() > 0.55) this.beginBossMove(f, 'pillars', '冰柱弹幕', 1.15, 'circle');
        else if (Math.random() > 0.45) this.beginBossMove(f, 'shock', '霜环震波', 1.1, 'ring');
        else this.beginBossMove(f, 'cleave', '冰冠横扫', 0.9, 'line');
      }
    } else if (f.state === 'cleave') {
      this.lockBossAim(f, 0.9);
      this.placeTelegraph(f, 3.6);
      this.fillBossTelegraph(f, 0.9);
      if (f.stateT > 0.9) {
        const facing = Math.abs(wrapAngle(Math.atan2(this.px - f.x, this.pz - f.z) - f.yaw));
        if (dist < 4.2 && facing < 0.55) this.hurtPlayer(22);
        this.endBossMove(f, 1.05);
      }
    } else if (f.state === 'shock') {
      if (f.telegraph) f.telegraph.position.set(f.x, 0.06, f.z);
      this.fillBossTelegraph(f, 1.1);
      if (f.stateT > 1.1) {
        if (dist < 5.4) this.hurtPlayer(18);
        this.endBossMove(f, 1.1);
      }
    } else if (f.state === 'pillars') {
      if (f.stateT < dt * 2) this.delayedHazards(5, 16, 1.15);
      this.fillBossTelegraph(f, 1.15);
      if (f.stateT > 1.2) this.endBossMove(f, 1.15);
    } else if (f.state === 'recover' && f.stateT > 0.95) { f.state = 'idle'; f.moveName = ''; }
  }

  private tickBoss2(f: Foe, dist: number, dx: number, dz: number, dt: number): void {
    if (f.hp < f.maxHp * 0.5 && f.phase === 1) this.queueBossPhase(f, 2, '幽翎展开影涡');
    if (this.tickBossGate(f)) return;
    if (f.state === 'idle') {
      if (dist > 4) { f.x += (dx / dist) * 3 * dt; f.z += (dz / dist) * 3 * dt; }
      else if (f.cooldown <= 0) {
        const r = Math.random();
        if (f.phase === 2 && r > 0.66) this.beginBossMove(f, 'vortex', '影涡', 1.15, 'ring');
        else if (r > 0.4) this.beginBossMove(f, 'volley', '羽扇齐射', 0.95, 'circle');
        else this.beginBossMove(f, 'blink', '影闪斩', 1.0, 'circle');
      }
    } else if (f.state === 'volley') {
      this.lockBossAim(f, 0.95);
      if (!f.aimLocked) { f.lockX = this.px; f.lockZ = this.pz; }
      if (f.telegraph) f.telegraph.position.set(f.lockX, 0.06, f.lockZ);
      this.fillBossTelegraph(f, 0.95);
      if (f.stateT > 0.95) {
        const yaw = Math.atan2(f.lockX - f.x, f.lockZ - f.z);
        for (let i = -2; i <= 2; i++) {
          this.spawnBolt(f.x, f.z, f.lockX + Math.cos(yaw) * i * 1.1, f.lockZ - Math.sin(yaw) * i * 1.1, 13);
        }
        this.endBossMove(f, 1.05);
      }
    } else if (f.state === 'blink') {
      this.lockBossAim(f, 1.0);
      if (!f.aimLocked) { f.lockX = this.px; f.lockZ = this.pz; }
      if (f.telegraph) f.telegraph.position.set(f.lockX, 0.06, f.lockZ);
      this.fillBossTelegraph(f, 1.0);
      if (f.stateT > 1.0) {
        f.x = f.lockX; f.z = f.lockZ;
        if (Math.hypot(this.px - f.lockX, this.pz - f.lockZ) < 1.8) this.hurtPlayer(20);
        this.endBossMove(f, 1.0);
      }
    } else if (f.state === 'vortex') {
      this.lockBossAim(f, 1.15);
      if (!f.aimLocked) { f.lockX = this.px; f.lockZ = this.pz; }
      if (f.telegraph) f.telegraph.position.set(f.lockX, 0.06, f.lockZ);
      this.fillBossTelegraph(f, 1.15);
      if (f.stateT > 1.15) {
        if (Math.hypot(this.px - f.lockX, this.pz - f.lockZ) < 4.2) this.hurtPlayer(18);
        this.spawnWispNear(f);
        this.endBossMove(f, 1.2);
      }
    } else if (f.state === 'recover' && f.stateT > 0.95) { f.state = 'idle'; f.moveName = ''; }
  }

  private tickBoss3(f: Foe, dist: number, dx: number, dz: number, dt: number): void {
    if (f.hp < f.maxHp * 0.66 && f.phase === 1) this.queueBossPhase(f, 2, '暗月升起轨道光刃');
    if (f.hp < f.maxHp * 0.33 && f.phase === 2) this.queueBossPhase(f, 3, '仲裁者进入狂暴');
    if (this.tickBossGate(f)) return;
    if (f.state === 'idle') {
      if (dist > 4.5) { f.x += (dx / dist) * 2.4 * dt; f.z += (dz / dist) * 2.4 * dt; }
      else if (f.cooldown <= 0) {
        const r = Math.random();
        if (f.phase >= 3 && r > 0.72) this.beginBossMove(f, 'nova', '月蚀新星', 1.2, 'ring');
        else if (f.phase >= 2 && r > 0.55) this.beginBossMove(f, 'laser', '轨道光刃', 1.15, 'line');
        else if (r > 0.4) this.beginBossMove(f, 'rings', '重力环', 1.1, 'ring');
        else this.beginBossMove(f, 'scythe', '月镰横扫', 0.95, 'line');
      }
    } else if (f.state === 'scythe') {
      this.lockBossAim(f, 0.95);
      this.placeTelegraph(f, 5);
      this.fillBossTelegraph(f, 0.95);
      if (f.stateT > 0.95) {
        const facing = Math.abs(wrapAngle(Math.atan2(this.px - f.x, this.pz - f.z) - f.yaw));
        if (dist < 5.2 && facing < 0.62) this.hurtPlayer(f.phase === 3 ? 26 : 20);
        this.endBossMove(f, 1.0);
      }
    } else if (f.state === 'rings' || f.state === 'nova') {
      const wind = f.state === 'nova' ? 1.2 : 1.1;
      if (f.telegraph) f.telegraph.position.set(f.x, 0.06, f.z);
      this.fillBossTelegraph(f, wind);
      if (f.stateT > wind) {
        const radius = f.state === 'nova' ? 7.2 : 6;
        if (dist < radius) this.hurtPlayer(f.state === 'nova' ? 24 : 18);
        if (f.state === 'rings') this.spawnWispNear(f);
        this.endBossMove(f, 1.1);
      }
    } else if (f.state === 'laser') {
      if (!f.aimLocked) f.yaw += dt * 1.1;
      this.lockBossAim(f, 1.15);
      this.placeTelegraph(f, 8);
      this.fillBossTelegraph(f, 1.15);
      if (f.stateT > 1.15) {
        const facing = Math.abs(wrapAngle(Math.atan2(this.px - f.x, this.pz - f.z) - f.yaw));
        if (dist < 8 && facing < 0.32) this.hurtPlayer(16);
        this.endBossMove(f, 1.05);
      }
    } else if (f.state === 'recover' && f.stateT > 0.9) { f.state = 'idle'; f.moveName = ''; }
  }

  private delayedHazards(n: number, dmg: number, delay: number): void {
    if (this.hazards.length) return;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + this.time;
      const tx = this.px + Math.cos(a) * (1.5 + (i % 3));
      const tz = this.pz + Math.sin(a) * (1.5 + (i % 3));
      const mark = makeTelegraph('circle', this.settings.colorblind ? 0xffc14a : 0xffb0b0);
      mark.position.set(tx, 0.06, tz);
      this.scene.add(mark);
      this.hazards.push({ mesh: mark, x: tx, z: tz, t: delay, max: delay, dmg });
    }
  }

  private updateHazards(dt: number): void {
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.t -= dt;
      setTelegraphFill(h.mesh, 1 - h.t / h.max);
      if (h.t > 0) continue;
      this.scene.remove(h.mesh);
      if (dist2(this.px, this.pz, h.x, h.z) < 2.4 * 2.4) this.hurtPlayer(h.dmg);
      this.vfx.burst(h.x, 0.6, h.z, 0xb9e0ff, 8);
      this.hazards.splice(i, 1);
    }
  }

  private queueBossPhase(f: Foe, phase: number, text: string): void {
    if (f.pendingPhase >= phase || f.phase >= phase) return;
    f.pendingPhase = phase;
    this.banner = text;
    this.bannerT = 2.2;
  }

  private tickBossGate(f: Foe): boolean {
    if (f.state === 'transition') {
      f.flashT = 0.16;
      f.aimLocked = true;
      if (f.stateT > 1.2) {
        f.state = 'idle';
        f.stateT = 0;
        f.cooldown = 0.85;
        f.aimLocked = false;
        f.moveName = '';
      }
      return true;
    }
    if (f.pendingPhase && (f.state === 'idle' || (f.state === 'recover' && f.stateT > 0.35))) {
      f.phase = f.pendingPhase;
      f.pendingPhase = 0;
      f.state = 'transition';
      f.stateT = 0;
      f.moveName = '阶段转换';
      this.clearTelegraph(f);
      this.audio.bossCue('phase');
      return true;
    }
    return false;
  }

  private beginBossMove(f: Foe, state: string, name: string, windup: number, tele: 'ring' | 'line' | 'circle'): void {
    f.state = state;
    f.stateT = 0;
    f.hitOnce = false;
    f.aimLocked = false;
    f.windupMax = windup;
    f.moveName = name;
    f.lockX = this.px;
    f.lockZ = this.pz;
    this.showTelegraph(f, tele);
    this.audio.bossCue(tele);
  }

  private lockBossAim(f: Foe, windup: number): void {
    if (!f.aimLocked && f.stateT >= Math.max(0.2, windup - 0.28)) f.aimLocked = true;
    f.flashT = Math.max(f.flashT, 0.08);
  }

  private fillBossTelegraph(f: Foe, windup: number): void {
    if (f.telegraph) setTelegraphFill(f.telegraph, f.stateT / windup);
  }

  private endBossMove(f: Foe, recover: number): void {
    this.clearTelegraph(f);
    f.state = 'recover';
    f.stateT = 0;
    f.cooldown = recover;
    f.aimLocked = false;
  }

  private spawnWispNear(f: Foe): void {
    if (this.foes.filter((x) => x.kind === 'wisp' && x.alive).length >= 5) return;
    const w = createWisp(`wisp-${++this.wispSeq}`, f.x + 1.5, f.z - 1.2, f.region);
    this.scene.add(w.root);
    this.foes.push(w);
  }

  private spawnBolt(x: number, z: number, tx: number, tz: number, dmg: number): void {
    const mesh = this.boltPool.find((m) => !m.visible);
    if (!mesh) return;
    const dx = tx - x, dz = tz - z, l = Math.hypot(dx, dz) || 1;
    mesh.visible = true;
    mesh.position.set(x, 1.3, z);
    this.bolts.push({ mesh, x, z, vx: (dx / l) * 11, vz: (dz / l) * 11, life: 2.2, dmg });
  }

  private updateBolts(dt: number): void {
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.life -= dt; b.x += b.vx * dt; b.z += b.vz * dt;
      b.mesh.position.set(b.x, 1.3, b.z);
      if (dist2(b.x, b.z, this.px, this.pz) < 0.55 * 0.55) { this.hurtPlayer(b.dmg); b.life = 0; }
      if (b.life <= 0) { b.mesh.visible = false; this.bolts.splice(i, 1); }
    }
  }

  private spawnDrop(x: number, z: number, item: Item): void {
    const mesh = this.dropPool.find((m) => !m.visible);
    if (!mesh) return;
    mesh.visible = true;
    mesh.position.set(x, 0.5, z);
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
        d.mesh.visible = false;
        this.drops.splice(i, 1);
        this.audio.pickup();
      }
    }
    for (const f of this.world.feathers) {
      if (!f.taken && dist2(this.px, this.pz, f.x, f.z) < 1.8 * 1.8) this.takeFeather(f.id);
    }
  }

  private takeFeather(id: number): void {
    if (this.feathers.includes(id)) return;
    this.feathers.push(id);
    const ref = this.world.feathers.find((f) => f.id === id);
    if (ref) { ref.taken = true; }
    const info = FEATHERS.find((f) => f.id === id);
    this.banner = info ? `获得月羽·${info.name}` : '获得月羽';
    this.bannerT = 2;
    this.audio.pickup();
    const n = this.feathers.length;
    if (n >= 10) this.unlock('feather10');
    if (n >= 20) this.unlock('feather20');
    if (n >= 30) this.unlock('feather30');
    if ([5, 10, 15, 20, 25, 30].includes(n)) {
      this.gold += n * 4;
      this.potions += 1;
      if (n === 10 || n === 20 || n === 30) this.skillPoints += 1;
      this.banner = `月羽收集 ${n}/30，获得里程奖励`;
    }
    this.persist();
  }

  private checkPerfectDodge(): void {
    if (this.dodgeGuard <= 0) return;
    const threat = this.foes.some((f) => f.alive && (f.state === 'lunge' || f.state === 'cleave' || f.state === 'shock' || f.state === 'slam' || Boolean(f.telegraph)) && Math.hypot(f.x - this.px, f.z - this.pz) < f.radius + 2.1);
    if (threat) this.triggerPerfectDodge();
  }

  private triggerPerfectDodge(): void {
    if (this.dodgeGuard <= 0) return;
    this.perfectDodges++;
    if (this.perfectDodges >= 5) this.unlock('dodge5');
    this.stamina = Math.min(this.stats.maxStam, this.stamina + 14);
    this.lunar = Math.min(100, this.lunar + 12);
    this.applyHitstop(0.07);
    this.vfx.lunarFlash(this.px, this.pz);
    this.banner = '完美闪避';
    this.bannerT = 0.8;
    this.audio.dodge();
    this.dodgeGuard = 0;
  }

  private hurtPlayer(amount: number): void {
    if (this.mode !== 'play' && this.mode !== 'tutorial') return;
    if (this.dodgeGuard > 0) {
      this.triggerPerfectDodge();
      return;
    }
    if (this.iframe > 0) return;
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
    this.dmg.spawn(this.px, 1.9, this.pz, `-${Math.round(amount)}`);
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
        { id: 'side-sulan', label: this.sideLabel('sulan', '旧日灯油') },
      ]);
    } else if (id === 'glenn') {
      this.ui.setDialogue('铁匠·格林', '把武器或护符交给我，我能用金币和碎片把它打得更亮。', [{ id: 'forge', label: '打开锻造' }, { id: 'side-glenn', label: this.sideLabel('glenn', '霜钢试炼') }]);
    } else if (id === 'luna') {
      this.ui.setDialogue('行商·露娜', `雪原路上什么都缺。药水、装备匣和碎片，价钱公道。${this.shopDiscount ? '你找回货箱后，商店永久八五折。' : ''}`, [{ id: 'shop', label: '看看货物' }, { id: 'side-luna', label: this.sideLabel('luna', '迷失货箱') }]);
    } else {
      this.ui.setDialogue('星象学者·星尘', `你已拾起 ${this.feathers.length} 片月羽。三十片齐聚时，银月会重新认得回家的路。`, [{ id: 'side-stardust', label: this.sideLabel('stardust', '地牢星图') }]);
    }
    this.ui.setMode('dialogue');
  }

  private advanceQuest(step: number): void {
    if (this.quest !== step) return;
    this.quest = step + 1;
    const questXp = [0, 36, 48, 60, 80, 90, 110, 200, 80];
    this.gainXp(questXp[step] ?? 40);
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
    this.audio.setMode('victory');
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
    if (kind === 'potion' && this.gold >= shopPrice('potion', this.shopDiscount)) { this.gold -= shopPrice('potion', this.shopDiscount); this.potions++; }
    if (kind === 'crate' && this.gold >= shopPrice('crate', this.shopDiscount)) { this.gold -= shopPrice('crate', this.shopDiscount); this.bag.push(rollItem(Math.random() < 0.5 ? 'weapon' : 'amulet', this.level, rarityLuck(this.scale, this.ngPlus, 'crate'), this.ngPlus, undefined, 'crate')); }
    if (kind === 'shard' && this.gold >= shopPrice('shard', this.shopDiscount)) { this.gold -= shopPrice('shard', this.shopDiscount); this.shards++; }
    this.ui.renderShop(this.weapon, this.amulet, this.gold, this.shopDiscount);
    this.banner = `金币 ${this.gold}`;
    this.bannerT = 1.2;
  }

  private forge(slot: 'weapon' | 'amulet'): void {
    const item = slot === 'weapon' ? this.weapon : this.amulet;
    if (!item || item.upgrade >= 10) return;
    const cost = forgeCost(item.upgrade);
    if (this.gold < cost || this.shards < 1) {
      this.banner = '金币或碎片不足';
      this.bannerT = 1.4;
      return;
    }
    this.gold -= cost;
    this.shards -= 1;
    item.upgrade++;
    if (item.upgrade >= 3) this.unlock('forge3');
    if (item.upgrade >= 5) this.unlock('forge5');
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
    if (this.tutorialStep === 5) this.tutorialStep = 6;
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

  private projectReticle(f: Foe): { x: number; y: number } | null {
    this.projVec.set(f.x, this.lockHeight(f), f.z).project(this.render.camera);
    if (this.projVec.z > 1) return null;
    return { x: (this.projVec.x * 0.5 + 0.5) * innerWidth, y: (-this.projVec.y * 0.5 + 0.5) * innerHeight };
  }

  private lockHeight(f: Foe): number {
    if (f.kind === 'boss1' || f.kind === 'boss2' || f.kind === 'boss3') return 2.35;
    if (f.kind === 'owl') return 2.05;
    return 1.35;
  }

  private releaseLockIfLost(): void {
    if (!this.lockId) return;
    const t = this.lockTarget();
    if (!t || Math.hypot(t.x - this.px, t.z - this.pz) > 24) this.lockId = null;
  }

  private cameraBlocked(x: number, z: number): boolean {
    if (this.inDungeon && this.dungeon) return !inWalkable(this.dungeon, x, z, 0.15);
    return this.world.obstacles.some((o) => Math.hypot(x - o.x, z - o.z) < o.r + 0.45);
  }

  private nearTightWalls(): boolean {
    if (this.region !== 'temple' || this.inDungeon) return false;
    return this.world.obstacles.some((o) => Math.hypot(this.px - o.x, this.pz - o.z) < o.r + 2.4);
  }

  private saveCamera(): void {
    this.camSave = { yaw: this.cam.yaw, pitch: this.cam.pitch, distance: this.cam.distance, fov: this.render.camera.fov };
  }

  private restoreCamera(): void {
    this.cam.yaw = this.camSave.yaw;
    this.cam.pitch = this.camSave.pitch;
    this.cam.distance = this.camSave.distance;
    this.render.camera.fov = this.camSave.fov;
    this.cam.snap(this.render.camera, new THREE.Vector3(this.px, 0, this.pz));
  }

  private showTelegraph(f: Foe, kind: 'ring' | 'line' | 'circle'): void {
    this.clearTelegraph(f);
    const color = this.settings.colorblind ? (isBoss(f.kind) ? 0xffc14a : 0x3df0ff) : (isBoss(f.kind) ? 0xff9aa8 : 0x8fd0ff);
    f.telegraph = makeTelegraph(kind, color);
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
      f.root.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const mat = mesh.material as THREE.MeshStandardMaterial;
        if (!mat || !('emissive' in mat)) return;
        if (mat.userData.baseEmissive === undefined) {
          mat.userData.baseEmissive = mat.emissive.getHex();
          mat.userData.baseIntensity = mat.emissiveIntensity;
        }
        if (f.flashT > 0) {
          mat.emissive.set(0xffffff);
          mat.emissiveIntensity = 0.9;
        } else {
          mat.emissive.setHex(mat.userData.baseEmissive as number);
          mat.emissiveIntensity = mat.userData.baseIntensity as number;
        }
      });
    }
  }

  private resolveMove(x: number, z: number): { x: number; z: number } {
    if (this.inDungeon && this.dungeon) return clampDungeon(this.dungeon, x, z);
    return collide(x, z, 0.42, this.world.obstacles);
  }

  private scaleFoe(f: Foe, wave = 0, floor = 1): void {
    const region = f.region === 'dungeon' || f.region === 'endless' ? f.region : regionAt(f.x, f.z);
    const power = regionPower(region, wave, floor);
    const hpMul = isBoss(f.kind) ? 1 : power.hp;
    f.maxHp = Math.round(f.maxHp * this.scale.hp * hpMul);
    f.hp = f.maxHp;
    f.gold = Math.round(f.gold * power.gold);
    f.xp = Math.round(f.xp * power.xp);
  }

  private balanceSnapshot(): Record<string, unknown> {
    const bosses = ['boss-frostcrown', 'boss-youling', 'boss-arbiter'].map((id) => {
      const f = this.foes.find((x) => x.id === id);
      const level = id === 'boss-frostcrown' ? 4 : id === 'boss-youling' ? 7 : 11;
      const upgrade = id === 'boss-frostcrown' ? 2 : id === 'boss-youling' ? 4 : 6;
      return {
        id,
        hp: f?.maxHp ?? 0,
        level,
        dps: Math.round(expectedPlayerDps(level, upgrade) * 10) / 10,
        ttk: Math.round(bossTtk(f?.maxHp ?? 1, level, upgrade) * 10) / 10,
      };
    });
    return {
      difficulty: this.difficulty,
      ngPlus: this.ngPlus,
      scale: this.scale,
      level: this.level,
      gold: this.gold,
      xpCurve: Array.from({ length: 15 }, (_, i) => ({ level: i + 1, toNext: xpNeed(i + 1), toReach: xpToReach(i + 1) })),
      campaign: campaignXpBudget(),
      shop: { potion: shopPrice('potion', this.shopDiscount), crate: shopPrice('crate', this.shopDiscount), shard: shopPrice('shard', this.shopDiscount), discount: this.shopDiscount },
      forge: { to5: forgeCost(0) + forgeCost(1) + forgeCost(2) + forgeCost(3) + forgeCost(4), to10: Array.from({ length: 10 }, (_, u) => forgeCost(u)).reduce((a, b) => a + b, 0), atk: FORGE_ATK },
      bosses,
      stats: { hp: this.stats.maxHp, atk: this.stats.atk },
    };
  }

  private rollLootSample(source: LootSource, n: number): Record<string, number> {
    const hist = { rolls: n, drops: 0, common: 0, fine: 0, epic: 0, legend: 0 };
    const chance = dropChanceFor(source, this.scale.loot);
    for (let i = 0; i < n; i++) {
      if (Math.random() >= chance) continue;
      hist.drops += 1;
      const item = rollItem('weapon', Math.max(1, this.level), rarityLuck(this.scale, this.ngPlus, source), this.ngPlus, undefined, source);
      hist[item.rarity] += 1;
    }
    return hist;
  }

  private saveRoundtrip(): Record<string, unknown> {
    this.persist();
    const before = { level: this.level, gold: this.gold, xp: this.xp, weapon: this.weapon?.uid ?? '', difficulty: this.difficulty, ngPlus: this.ngPlus };
    const loaded = loadSave();
    return {
      ok: Boolean(loaded && loaded.level === before.level && loaded.gold === before.gold && loaded.xp === before.xp && (loaded.weapon?.uid ?? '') === before.weapon && loaded.difficulty === before.difficulty && (loaded.ngPlus ?? 0) === before.ngPlus),
      key: SAVE_KEY,
      before,
      after: loaded ? { level: loaded.level, gold: loaded.gold, xp: loaded.xp, weapon: loaded.weapon?.uid ?? '', difficulty: loaded.difficulty, ngPlus: loaded.ngPlus ?? 0 } : null,
    };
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
      this.playCutscene('opening');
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
    this.ngPlus = keep.ngPlus;
    this.pendingNg = true;
    this.scale = scaleFor(this.difficulty, this.ngPlus);
    this.resetRun();
    this.level = keep.level; this.xp = keep.xp; this.gold = keep.gold;
    this.skillPoints = keep.skillPoints; this.skills = keep.skills;
    this.bag = keep.bag; this.weapon = keep.weapon; this.amulet = keep.amulet;
    this.potions = keep.potions; this.shards = keep.shards; this.feathers = keep.feathers;
    this.ngPlus = keep.ngPlus;
    this.unlock('ngplus');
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
    this.applyQualityScene(this.settings.quality);
    this.world.group.visible = false;
    this.inDungeon = true;
    this.region = 'dungeon';
    this.chestOpened = false;
    this.lastSeed = use;
    this.px = plan.start.x;
    this.pz = plan.start.z;
    this.render.camera.position.set(this.px, 4.2, this.pz - 7);
    for (const s of plan.spawns) {
      const foe = this.makeSpawn(s.kind, s.id, s.x, s.z, 'dungeon', 0, plan.floor);
      if (s.elite) {
        foe.name = '神殿精英守卫';
        foe.maxHp = Math.round(foe.maxHp * 2.15);
        foe.hp = foe.maxHp;
        foe.xp += 96;
        foe.gold += 46;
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

  private makeSpawn(kind: string, id: string, x: number, z: number, region: string, wave = 0, floor = 1): Foe {
    let foe: Foe;
    if (kind === 'sentinel') foe = createSentinel(id, x, z, region);
    else if (kind === 'shield') foe = createShield(id, x, z, region);
    else if (kind === 'gargoyle') foe = createGargoyle(id, x, z, region);
    else if (kind === 'assassin') foe = createAssassin(id, x, z, region);
    else if (kind === 'summoner') foe = createSummoner(id, x, z, region);
    else if (kind === 'bear') foe = createBear(id, x, z, region);
    else if (kind === 'owl') foe = createOwl(id, x, z, region);
    else foe = createWolf(id, x, z, region);
    this.scaleFoe(foe, wave, floor);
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
    this.bag.push(rollItem(Math.random() < 0.5 ? 'weapon' : 'amulet', this.level + 2, rarityLuck(this.scale, this.ngPlus, 'chest'), this.ngPlus, undefined, 'chest'));
    this.gold += Math.round(72 * this.scale.gold);
    this.shards += 2;
    this.banner = '宝箱房：获得史诗或传说装备';
    this.bannerT = 2.2;
    this.audio.chime();
    this.persist();
  }

  private leaveDungeon(): void {
    if (this.dungeon && !this.foes.some((f) => f.id.startsWith('dung-elite') && f.alive)) {
      this.unlock('dungeon');
      if (this.sides.stardust === 1) this.sides.stardust = 2;
    }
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
    this.applyQualityScene(this.settings.quality);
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
    if (this.wave >= 5) this.unlock('endless5');
    if (this.wave >= 10) this.unlock('endless10');
    this.waveTime = 0;
    const elite = this.wave % 5 === 0;
    const count = elite ? 3 : 2 + Math.min(6, this.wave);
    const kinds = ['wolf', 'sentinel', 'bear', 'owl', 'assassin', 'shield', 'summoner', 'gargoyle'];
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      const foe = this.makeSpawn(kinds[(this.wave + i) % kinds.length], `wave-${this.wave}-${i}`, Math.cos(ang) * 8, 262 + Math.sin(ang) * 8, 'endless', this.wave);
      this.scene.add(foe.root);
      this.foes.push(foe);
    }
    if (elite) {
      const mini = this.makeSpawn('gargoyle', `wave-elite-${this.wave}`, 0, 262, 'endless', this.wave);
      mini.name = `无尽精英 · 第${this.wave}波`;
      mini.maxHp = Math.round(mini.maxHp * (1.55 + this.wave * 0.07));
      mini.hp = mini.maxHp;
      this.scene.add(mini.root);
      this.foes.push(mini);
    }
    this.banner = `无尽试炼 第 ${this.wave} 波`;
    this.bannerT = 1.8;
    this.combatUntil = performance.now() + 2500;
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
      loot.mesh.visible = false;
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
      this.foxHeals++;
      if (this.foxHeals >= 5) this.unlock('foxheal5');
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

  private unlock(id: string): void {
    if (this.achievements.includes(id)) return;
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (!def) return;
    this.achievements.push(id);
    this.toast = `成就解锁：${def.name}`;
    this.toastT = 2.4;
    this.audio.chime();
  }

  private noteKill(f: Foe): void {
    const row = this.bestiary[f.kind] ?? { seen: 0, kills: 0 };
    row.kills++;
    this.bestiary[f.kind] = row;
    this.unlock('first_kill');
    if (f.kind === 'boss1') this.unlock('boss1');
    if (f.kind === 'boss2') this.unlock('boss2');
    if (f.kind === 'boss3') this.unlock('boss3');
    if (isBoss(f.kind) && this.difficulty === 'eclipse') this.unlock('eclipse_boss');
    if ((f.kind === 'shield' || f.kind === 'gargoyle') && this.sides.glenn === 1) {
      this.forgeKills++;
    }
  }

  private noteEncounters(): void {
    for (const f of this.foes) {
      if (!f.alive) continue;
      if (Math.hypot(f.x - this.px, f.z - this.pz) > 16) continue;
      const row = this.bestiary[f.kind] ?? { seen: 0, kills: 0 };
      if (row.seen === 0) row.seen = 1;
      this.bestiary[f.kind] = row;
    }
  }

  private renderCodex(tab: string): void {
    if (tab === 'ach') {
      const html = ACHIEVEMENTS.map((a) => `<div class="item-row"><span>${this.achievements.includes(a.id) ? '◆' : '◇'} ${a.name} · ${a.desc}</span></div>`).join('');
      this.ui.renderCodex(`成就 ${this.achievements.length}/${ACHIEVEMENTS.length}`, html);
    } else if (tab === 'best') {
      const html = BESTIARY.map((b) => {
        const c = this.bestiary[b.kind];
        if (!c?.seen) return `<div class="item-row"><span>？？？ · 尚未遭遇</span></div>`;
        return `<div class="item-row"><span>${b.name} · 遭遇 ${c.seen} · 击败 ${c.kills}<br>${b.stats}<br>${b.pattern}<br>对策：${b.tip}<br>${b.lore}</span></div>`;
      }).join('');
      this.ui.renderCodex('敌人图鉴', html);
    } else {
      const html = FEATHERS.map((f) => {
        const got = this.feathers.includes(f.id);
        return `<div class="item-row"><span>${REGION_NAME[f.region]} · ${got ? f.name : '？？？'}<br>${got ? f.lore : '尚未拾起这片月羽。'}</span></div>`;
      }).join('');
      this.ui.renderCodex(`月羽 ${this.feathers.length}/30`, html);
    }
  }

  private refreshBinds(): void {
    const rows = (Object.keys(BIND_LABEL) as BindAction[]).map((action) => ({ action, label: BIND_LABEL[action], key: keyName(this.binds[action]) }));
    this.ui.renderBinds(rows, this.bindNote);
  }

  private rebindArmed = false;

  private captureRebind(): void {
    if (this.rebindArmed) return;
    this.rebindArmed = true;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      if (!this.rebindAction) return;
      const result = rebind(this.binds, this.rebindAction, e.code);
      this.binds = result.binds;
      this.input.setBinds(this.binds);
      this.bindNote = result.swapped ? `按键冲突，已与「${BIND_LABEL[result.swapped]}」交换` : '按键已更新';
      this.rebindAction = null;
      this.rebindArmed = false;
      window.removeEventListener('keydown', onKey, true);
      this.refreshBinds();
    };
    window.addEventListener('keydown', onKey, true);
  }

  private enterPhoto(): void {
    this.saveCamera();
    this.mode = 'photo';
    this.photoX = this.render.camera.position.x;
    this.photoY = this.render.camera.position.y;
    this.photoZ = this.render.camera.position.z;
    this.photoYaw = this.cam.yaw;
    this.photoPitch = this.cam.pitch;
    this.photoBarHidden = false;
    this.ui.setPhotoBar(false);
    this.ui.setMode('photo');
  }

  private exitPhoto(): void {
    document.getElementById('gl')?.classList.remove('filter-moon', 'filter-frost', 'filter-eclipse', 'filter-dream');
    this.restoreCamera();
    this.enterPlay();
  }

  private onPhotoUi(id: string): void {
    if (id === 'open') { this.enterPhoto(); return; }
    const canvas = document.getElementById('gl');
    canvas?.classList.remove('filter-moon', 'filter-frost', 'filter-eclipse', 'filter-dream');
    if (id !== 'none') canvas?.classList.add(`filter-${id}`);
  }

  private updatePhoto(dt: number): void {
    const i = this.input.intents;
    this.photoYaw -= i.lookDX * 0.005;
    this.photoPitch = clamp(this.photoPitch + i.lookDY * 0.004, -0.2, 1.2);
    const speed = 8 * dt;
    this.photoX += (i.moveX * Math.cos(this.photoYaw) + i.moveZ * Math.sin(this.photoYaw)) * speed;
    this.photoZ += (-i.moveX * Math.sin(this.photoYaw) + i.moveZ * Math.cos(this.photoYaw)) * speed;
    this.photoY = clamp(this.photoY - i.zoom * 0.4, 0.6, 18);
    const cam = this.render.camera;
    cam.position.set(this.photoX, this.photoY, this.photoZ);
    cam.lookAt(this.photoX + Math.sin(this.photoYaw) * 4, this.photoY - Math.sin(this.photoPitch), this.photoZ + Math.cos(this.photoYaw) * 4);
  }

  private savePhoto(): void {
    const url = this.render.renderer.domElement.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = 'moonfeather-photo.png';
    a.click();
    this.unlock('photo');
  }

  private playCutscene(id: string): void {
    if (this.cutscenes.includes(id) && id !== 'opening') return;
    const scripts: Record<string, { name: string; text: string }[]> = {
      opening: [
        { name: '旁白', text: '月蚀吞没了雪原的灯火。月光少女在营地醒来，银月只剩一线微光。' },
        { name: '营地长老·苏澜', text: '去吧。先学会在雪里站稳，再把失落的灯一盏盏点回来。' },
      ],
      boss1: [{ name: '冰冠守卫·霜穹', text: '冰湖不欢迎持刃的旅人。灯火若要重燃，先踏过我的冠冕。' }],
      boss2: [{ name: '蚀羽林主·幽翎', text: '林中的羽会记住每一个闯入者。你听见风了吗？那是审判。' }],
      boss3: [{ name: '暗月仲裁者', text: '五座灯塔都指向这里。银月与月蚀，只能留下一个。' }],
      finale: [{ name: '旁白', text: '五座月光灯塔重新亮起。雪原的长夜退开，银月终于认得回家的路。' }],
    };
    this.saveCamera();
    this.cutId = id;
    this.cutLines = scripts[id] ?? [];
    this.cutIndex = 0;
    if (!this.cutLines.length) return;
    this.mode = 'cutscene';
    this.ui.setCutscene(this.cutLines[0].name, this.cutLines[0].text);
    this.ui.setMode('cutscene');
  }

  private advanceCutscene(): void {
    this.cutIndex++;
    if (this.cutIndex >= this.cutLines.length) this.finishCutscene();
    else this.ui.setCutscene(this.cutLines[this.cutIndex].name, this.cutLines[this.cutIndex].text);
  }

  private finishCutscene(): void {
    if (this.cutId && !this.cutscenes.includes(this.cutId)) this.cutscenes.push(this.cutId);
    const wasOpening = this.cutId === 'opening';
    this.cutId = '';
    this.restoreCamera();
    if (wasOpening && !this.tutorialDone) this.startTutorial();
    else this.enterPlay();
  }

  private startTutorial(): void {
    this.tutorialStep = 1;
    this.mode = 'tutorial';
    this.ui.setTutorial('第一步：用 WASD 或摇杆移动，并转动视角。');
    this.ui.setMode('tutorial');
  }

  private tickTutorial(): void {
    if (this.mode !== 'tutorial') return;
    if (this.tutorialStep === 1 && Math.hypot(this.input.intents.moveX, this.input.intents.moveZ) > 0.2) this.tutorialStep = 2;
    if (this.tutorialStep === 2 && this.dummy && dist2(this.px, this.pz, this.dummy.position.x, this.dummy.position.z) < 16 && (this.input.intents.light || this.input.intents.heavy)) this.tutorialStep = 3;
    const texts = [
      '',
      '第一步：用 WASD 或摇杆移动，并转动视角。',
      '第二步：对训练场的寒霜木偶进行轻攻击与重攻击连段。',
      '第三步：在木偶出手或靠近时闪避，感受无敌帧。',
      '第四步：施放月羽旋风。',
      '第五步：锁定寒霜木偶。',
      '第六步：靠近营地灯塔或长老并交互。',
    ];
    this.ui.setTutorial(texts[this.tutorialStep] ?? texts[1]);
    if (this.tutorialStep >= 6 && (dist2(this.px, this.pz, 8.5, -6.5) < 64 || dist2(this.px, this.pz, -4.2, 3.1) < 36) && this.input.intents.interact) {
      this.finishTutorial(true);
    }
  }

  private finishTutorial(reward: boolean): void {
    this.tutorialDone = true;
    if (reward) {
      this.gold += 30;
      this.potions += 1;
      this.banner = '教程完成：获得金币与药水';
      this.bannerT = 2;
    }
    this.enterPlay();
    this.persist();
  }

  private makeDummy(): void {
    const g = new THREE.Group();
    g.position.set(2.2, 0, 12);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 1.4, 7), new THREE.MeshStandardMaterial({ color: 0xb9d4ea, roughness: 0.4 }));
    body.position.y = 0.8;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), new THREE.MeshStandardMaterial({ color: 0xdff3ff, emissive: 0x7ec8ff, emissiveIntensity: 0.4 }));
    head.position.y = 1.7;
    g.add(body, head);
    this.scene.add(g);
    this.dummy = g;
  }

  private makeWorldPickups(): void {
    const shards = [['shard-1', -6, 52], ['shard-2', 8, 64], ['shard-3', -14, 78]] as const;
    const crates = [['crate-1', 80, 74], ['crate-2', 100, 90], ['crate-3', 114, 108]] as const;
    for (const [id, x, z] of shards) {
      const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), new THREE.MeshStandardMaterial({ color: 0xb9e7ff, emissive: 0x7ec8ff, emissiveIntensity: 1 }));
      mesh.position.set(x, 0.5, z);
      this.scene.add(mesh);
      this.pickups.push({ id, kind: 'shard', x, z, mesh });
    }
    for (const [id, x, z] of crates) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 0.55), new THREE.MeshStandardMaterial({ color: 0xc9a46a, roughness: 0.6 }));
      mesh.position.set(x, 0.3, z);
      this.scene.add(mesh);
      this.pickups.push({ id, kind: 'crate', x, z, mesh });
    }
  }

  private collectSidePickups(): void {
    for (const p of this.pickups) {
      p.mesh.rotation.y += 0.02;
      const taken = p.kind === 'shard' ? this.shardsGot.includes(p.id) : this.cratesGot.includes(p.id);
      p.mesh.visible = !taken && !this.inDungeon;
      if (taken || this.inDungeon) continue;
      if (dist2(this.px, this.pz, p.x, p.z) > 2.2) continue;
      if (p.kind === 'shard' && this.sides.sulan >= 1) {
        this.shardsGot.push(p.id);
        this.banner = `冰晶星屑 ${this.shardsGot.length}/3`;
        this.bannerT = 1.4;
      }
      if (p.kind === 'crate' && this.sides.luna >= 1) {
        this.cratesGot.push(p.id);
        this.banner = `月光商箱 ${this.cratesGot.length}/3`;
        this.bannerT = 1.4;
      }
    }
  }

  private sideLabel(id: string, name: string): string {
    const s = this.sides[id] ?? 0;
    if (s >= 3) return `${name}（已完成）`;
    if (s === 2) return `交付·${name}`;
    if (s === 1) return `${name}（进行中）`;
    return `支线·${name}`;
  }

  private handleSide(id: string): void {
    const key = id.replace('side-', '');
    const state = this.sides[key] ?? 0;
    if (state === 0) {
      this.sides[key] = 1;
      this.banner = '支线已接取';
      this.bannerT = 1.6;
      this.enterPlay();
      return;
    }
    if (state >= 3) { this.enterPlay(); return; }
    const ready = (key === 'sulan' && this.shardsGot.length >= 3)
      || (key === 'glenn' && this.forgeKills >= 5 && ((this.weapon?.upgrade ?? 0) >= 2 || (this.amulet?.upgrade ?? 0) >= 2))
      || (key === 'luna' && this.cratesGot.length >= 3)
      || (key === 'stardust' && state === 2);
    if (!ready) {
      this.banner = '支线尚未完成';
      this.bannerT = 1.6;
      this.enterPlay();
      return;
    }
    this.sides[key] = 3;
    if (key === 'sulan') {
      this.gainXp(40); this.gold += 35;
      this.bag.push(rollItem('amulet', this.level, 0.2, this.ngPlus, 'fine'));
    } else if (key === 'glenn') {
      this.shards += 3;
      this.bag.push(rollItem('weapon', this.level + 1, 0.4, this.ngPlus, 'epic'));
    } else if (key === 'luna') {
      this.gold += 80;
      this.shopDiscount = true;
    } else {
      this.bag.push(rollItem('amulet', this.level + 2, 0.5, this.ngPlus, 'legend'));
      this.skillPoints += 1;
    }
    if (Object.values(this.sides).every((v) => v >= 3)) this.unlock('sides');
    this.banner = '支线完成，奖励已发放';
    this.bannerT = 2;
    this.persist();
    this.enterPlay();
  }

  private maybeBossCutscene(): void {
    if (this.mode !== 'play') return;
    if (this.region === 'lake' && this.pz > 78) this.playCutscene('boss1');
    if (this.region === 'forest' && Math.hypot(this.px - 96, this.pz - 100) < 16) this.playCutscene('boss2');
    if (this.region === 'arena' && this.pz > 240) this.playCutscene('boss3');
  }

  private initPools(): void {
    const boltGeo = new THREE.SphereGeometry(0.16, 8, 6);
    const boltMat = new THREE.MeshStandardMaterial({ color: 0xc8ecff, emissive: 0x7ec8ff, emissiveIntensity: 1.4 });
    for (let i = 0; i < 28; i++) {
      const mesh = new THREE.Mesh(boltGeo, boltMat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.boltPool.push(mesh);
    }
    const dropGeo = new THREE.OctahedronGeometry(0.22, 0);
    const dropMat = new THREE.MeshStandardMaterial({ color: 0xffe08a, emissive: 0xffc14a, emissiveIntensity: 1.2 });
    for (let i = 0; i < 24; i++) {
      const mesh = new THREE.Mesh(dropGeo, dropMat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.dropPool.push(mesh);
    }
    const ringGeo = new THREE.RingGeometry(0.55, 0.78, 16);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x3df0ff, side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
    for (let i = 0; i < 28; i++) {
      const ring = new THREE.Mesh(ringGeo, ringMat.clone());
      ring.rotation.x = -Math.PI / 2;
      ring.visible = false;
      this.scene.add(ring);
      this.outlinePool.push(ring);
    }
  }

  private applyQualityScene(quality: Settings['quality']): void {
    applyWorldQuality(this.world, quality, this.px, this.pz, this.region);
    const shadows = quality !== 'low';
    this.scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      if (mesh.userData.castShadow === undefined) mesh.userData.castShadow = mesh.castShadow;
      mesh.castShadow = shadows && Boolean(mesh.userData.castShadow);
    });
    if (this.dungeonScene) {
      this.dungeonScene.group.traverse((o) => {
        const light = o as THREE.PointLight;
        if (light.isPointLight && light.userData.accent) light.visible = quality !== 'low';
      });
    }
  }

  private syncOutlines(): void {
    for (const ring of this.outlinePool) ring.visible = false;
    if (!this.settings.colorblind) return;
    let n = 0;
    for (const f of this.foes) {
      if (!f.alive || !f.root.visible || n >= this.outlinePool.length) continue;
      const ring = this.outlinePool[n++];
      ring.visible = true;
      ring.position.set(f.x, 0.08, f.z);
      ring.scale.setScalar((f.radius + 0.26) / 0.66);
      (ring.material as THREE.MeshBasicMaterial).color.set(isBoss(f.kind) ? 0xffc14a : 0x3df0ff);
    }
  }

  private renderQuestPanel(): void {
    const side = (id: string, title: string, detail: string) => {
      const s = this.sides[id] ?? 0;
      const state = s >= 3 ? '已完成' : s === 2 ? '可交付' : s === 1 ? '进行中' : '未接取';
      return `<div class="item-row"><span>${title} · ${state}<br>${detail}</span></div>`;
    };
    this.ui.renderQuests(`
      <div class="item-row"><span>主线 · ${this.ui.questText(Math.min(this.quest, 8))}</span></div>
      ${side('sulan', '旧日灯油', `冰晶星屑 ${this.shardsGot.length}/3`)}
      ${side('glenn', '霜钢试炼', `盾卫或石像鬼 ${this.forgeKills}/5，装备强化至 +2`)}
      ${side('luna', '迷失货箱', `月光商箱 ${this.cratesGot.length}/3`)}
      ${side('stardust', '地牢星图', '进入种子地牢并击败精英守卫')}
    `);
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
      skillCd: this.skillCd, skillMax: this.stats.cycloneCd * this.perkCd, ultReady: this.lunar >= 100, region: this.inDungeon ? '沉没神殿地牢' : REGION_NAME[this.region], banner: this.banner, fps: this.fps, showFps: this.settings.showFps,
      bossHp: boss?.hp ?? 0, bossMax: boss?.maxHp ?? 1, bossName: boss ? `${boss.name} · ${boss.phase}阶段${boss.moveName ? ` · ${boss.moveName}` : ''}` : '', bossVisible: Boolean(boss),
      prompt, lockName: lock?.name ?? '', objective: this.ui.questText(Math.min(this.quest, 8)),
      reticle: lock ? this.projectReticle(lock) : null,
      level: this.level, gold: this.gold, potions: this.potions, feathers: this.feathers.length,
      runInfo: this.runInfo(),
      gamepad: this.input.gamepadActive,
      toast: this.toastT > 0 ? this.toast : '',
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
