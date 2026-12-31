import type { Settings } from '../core/settings';

export type MusicMode = 'menu' | 'camp' | 'explore' | 'dungeon' | 'combat' | 'boss' | 'victory';

type LayerId = 'camp' | 'explore' | 'dungeon' | 'combat' | 'boss' | 'victory';

const LAYER_IDS: LayerId[] = ['camp', 'explore', 'dungeon', 'combat', 'boss', 'victory'];
const CROSSFADE = 0.52;
const VOICE_CAP = 18;

const MODE_MIX: Record<MusicMode, Record<LayerId, number>> = {
  menu: { camp: 0.62, explore: 0.18, dungeon: 0, combat: 0, boss: 0, victory: 0 },
  camp: { camp: 1, explore: 0.12, dungeon: 0, combat: 0, boss: 0, victory: 0 },
  explore: { camp: 0.08, explore: 1, dungeon: 0, combat: 0, boss: 0, victory: 0 },
  dungeon: { camp: 0, explore: 0.1, dungeon: 1, combat: 0, boss: 0, victory: 0 },
  combat: { camp: 0, explore: 0.28, dungeon: 0, combat: 1, boss: 0, victory: 0 },
  boss: { camp: 0, explore: 0.12, dungeon: 0, combat: 0.48, boss: 1, victory: 0 },
  victory: { camp: 0.22, explore: 0.18, dungeon: 0, combat: 0, boss: 0, victory: 1 },
};

export class AudioSys {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private master: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private started = false;
  private mode: MusicMode = 'menu';
  private dungeonBed = false;
  private layers: Partial<Record<LayerId, GainNode>> = {};
  private noiseBuf: AudioBuffer | null = null;
  private voices = 0;
  private lastSfx = '';
  private stepAt = 0;
  private step = 0;
  private hidden = false;
  settings: Settings;

  constructor(settings: Settings) {
    this.settings = settings;
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  unlock(): void {
    if (!this.started) this.boot();
    if (this.ctx && this.ctx.state === 'suspended' && !this.hidden) void this.ctx.resume();
  }

  applyVolumes(): void {
    if (!this.musicGain || !this.sfxGain || !this.ctx) return;
    const t = this.ctx.currentTime;
    this.musicGain.gain.setTargetAtTime(this.settings.music, t, 0.05);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfx, t, 0.05);
  }

  setMode(mode: MusicMode, dungeon = false): void {
    this.dungeonBed = dungeon;
    if (this.mode === mode && this.started) {
      this.rampLayers();
      return;
    }
    this.mode = mode;
    this.step = 0;
    if (this.ctx) this.stepAt = this.ctx.currentTime + 0.04;
    this.rampLayers();
  }

  update(_dt: number): void {
    if (!this.ctx || !this.started || this.hidden) return;
    const now = this.ctx.currentTime;
    if (this.stepAt <= 0) this.stepAt = now + 0.05;
    while (this.stepAt < now + 0.14) {
      this.scheduleStep(this.stepAt);
      this.stepAt += this.stepDur();
      this.step += 1;
    }
  }

  snapshot(): Record<string, unknown> {
    const layers: Record<string, number> = {};
    for (const id of LAYER_IDS) layers[id] = this.layers[id]?.gain.value ?? 0;
    return {
      started: this.started,
      state: this.ctx?.state ?? 'none',
      mode: this.mode,
      dungeonBed: this.dungeonBed,
      music: this.settings.music,
      sfx: this.settings.sfx,
      musicGain: this.musicGain?.gain.value ?? 0,
      sfxGain: this.sfxGain?.gain.value ?? 0,
      master: this.master?.gain.value ?? 0,
      compressor: Boolean(this.compressor),
      layers,
      voices: this.voices,
      lastSfx: this.lastSfx,
      hidden: this.hidden,
    };
  }

  playNamed(name: string): void {
    const table: Record<string, () => void> = {
      ui: () => this.ui(),
      swing: () => this.swing(),
      hit: () => this.hit(false),
      crit: () => this.hit(true),
      block: () => this.block(),
      dodge: () => this.dodge(),
      skill: () => this.skill(),
      ult: () => this.ult(),
      hurt: () => this.hurt(),
      chime: () => this.chime(),
      warn: () => this.warn(),
      phase: () => this.bossCue('phase'),
      windup: () => this.bossCue('line'),
      level: () => this.level(),
      pickup: () => this.pickup(),
      fox: () => this.fox(),
      heal: () => this.heal(),
      footstep: () => this.footstep(),
    };
    table[name]?.();
  }

  ui(): void { this.tone(this.jit(620), 0.08, 'triangle', 0.07); this.mark('ui'); }
  swing(): void {
    this.noiseBurst(0.09, 0.11, this.jit(1200), 'highpass');
    this.tone(this.jit(420), 0.1, 'sawtooth', 0.038, -180);
    this.mark('swing');
  }
  hit(crit = false): void {
    if (crit) {
      this.tone(this.jit(520), 0.14, 'triangle', 0.07, 80);
      this.tone(this.jit(1040), 0.18, 'sine', 0.045);
      this.noiseBurst(0.07, 0.09, this.jit(1400), 'highpass');
      this.mark('crit');
    } else {
      this.tone(this.jit(180), 0.12, 'square', 0.065, -80);
      this.noiseBurst(0.08, 0.1, this.jit(600), 'highpass');
      this.mark('hit');
    }
  }
  block(): void {
    this.tone(this.jit(880), 0.09, 'square', 0.05, -220);
    this.tone(this.jit(1320), 0.12, 'triangle', 0.035);
    this.noiseBurst(0.06, 0.08, this.jit(1800), 'bandpass');
    this.mark('block');
  }
  dodge(): void {
    this.noiseBurst(0.14, 0.08, this.jit(400), 'highpass');
    this.tone(this.jit(300), 0.16, 'sine', 0.038, 120);
    this.mark('dodge');
  }
  skill(): void {
    this.tone(this.jit(520), 0.28, 'triangle', 0.07, 220);
    this.noiseBurst(0.22, 0.08, this.jit(900), 'highpass');
    this.mark('skill');
  }
  ult(): void {
    this.tone(this.jit(140), 0.6, 'sine', 0.1, 260);
    this.tone(this.jit(420), 0.5, 'triangle', 0.06, 80);
    this.tone(this.jit(840), 0.42, 'sine', 0.035);
    this.mark('ult');
  }
  hurt(): void { this.tone(this.jit(90), 0.18, 'sawtooth', 0.075, -30); this.mark('hurt'); }
  chime(): void { this.tone(this.jit(660), 0.4, 'sine', 0.075); this.tone(this.jit(990), 0.5, 'sine', 0.045); this.mark('chime'); }
  warn(): void { this.tone(this.jit(240), 0.16, 'square', 0.038); this.mark('warn'); }
  bossCue(kind: 'line' | 'ring' | 'circle' | 'phase'): void {
    if (kind === 'phase') {
      this.tone(this.jit(72), 0.55, 'sawtooth', 0.08, 40);
      this.tone(this.jit(148), 0.48, 'square', 0.04, 90);
      this.noiseBurst(0.42, 0.09, this.jit(280), 'lowpass');
      this.mark('phase');
    } else if (kind === 'ring') {
      this.tone(this.jit(160), 0.28, 'square', 0.045, -40);
      this.tone(this.jit(320), 0.18, 'triangle', 0.025);
      this.mark('windup-ring');
    } else if (kind === 'circle') {
      this.tone(this.jit(320), 0.22, 'triangle', 0.04, 60);
      this.tone(this.jit(480), 0.16, 'sine', 0.025);
      this.mark('windup-circle');
    } else {
      this.tone(this.jit(210), 0.2, 'sawtooth', 0.04, -30);
      this.tone(this.jit(420), 0.12, 'square', 0.02);
      this.mark('windup-line');
    }
  }
  level(): void { this.tone(this.jit(520), 0.2, 'sine', 0.07); this.tone(this.jit(780), 0.28, 'triangle', 0.05); this.mark('level'); }
  pickup(): void { this.tone(this.jit(880), 0.16, 'sine', 0.055); this.tone(this.jit(1320), 0.12, 'triangle', 0.03); this.mark('pickup'); }
  fox(): void { this.tone(this.jit(740), 0.12, 'sine', 0.048); this.tone(this.jit(1100), 0.16, 'triangle', 0.028); this.mark('fox'); }
  heal(): void {
    this.tone(this.jit(392), 0.22, 'sine', 0.05);
    this.tone(this.jit(523), 0.28, 'sine', 0.045);
    this.tone(this.jit(784), 0.34, 'triangle', 0.035);
    this.mark('heal');
  }
  footstep(): void {
    this.noiseBurst(0.045, 0.035, this.jit(240), 'lowpass');
    this.tone(this.jit(90), 0.05, 'sine', 0.02, -20);
    this.mark('footstep');
  }

  private boot(): void {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.92;
    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -18;
    this.compressor.knee.value = 14;
    this.compressor.ratio.value = 3.4;
    this.compressor.attack.value = 0.008;
    this.compressor.release.value = 0.18;
    this.musicGain = ctx.createGain();
    this.sfxGain = ctx.createGain();
    this.musicGain.gain.value = 0;
    this.sfxGain.gain.value = 0;
    this.musicGain.connect(this.compressor);
    this.sfxGain.connect(this.compressor);
    this.compressor.connect(this.master);
    this.master.connect(ctx.destination);
    this.noiseBuf = this.makeNoise(2);
    this.startBed();
    this.applyVolumes();
    this.rampLayers();
    this.started = true;
    this.stepAt = ctx.currentTime + 0.08;
    void ctx.resume();
  }

  private onVisibility = (): void => {
    this.hidden = document.hidden;
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    if (this.hidden) {
      this.master.gain.setTargetAtTime(0.0001, t, 0.04);
      window.setTimeout(() => { if (this.hidden) void this.ctx?.suspend(); }, 180);
    } else {
      void this.ctx.resume();
      this.master.gain.setTargetAtTime(0.92, t, 0.06);
    }
  };

  private startBed(): void {
    const ctx = this.ctx!;
    for (const id of LAYER_IDS) {
      const g = ctx.createGain();
      g.gain.value = 0;
      g.connect(this.musicGain!);
      this.layers[id] = g;
    }

    this.pad('camp', [130.81, 164.81, 196.0, 246.94], 'sine', 0.028);
    this.pad('camp', [261.63], 'triangle', 0.012);

    this.pad('explore', [110, 164.81, 220, 329.63], 'sine', 0.026);
    this.pad('explore', [440], 'triangle', 0.008);

    this.drone('dungeon', 46.25, 0.05);
    this.drone('dungeon', 69.3, 0.028);
    this.pad('dungeon', [92.5, 138.59], 'sawtooth', 0.012, 420);

    this.pad('combat', [55, 82.41], 'triangle', 0.034);
    this.pad('combat', [110], 'sawtooth', 0.01, 680);

    this.pad('boss', [73.42, 110, 146.83], 'sawtooth', 0.02, 900);
    this.pad('boss', [220, 277.18], 'square', 0.008, 1400);
    this.pad('boss', [49], 'sine', 0.04);

    this.pad('victory', [196, 246.94, 293.66, 392], 'sine', 0.03);
    this.pad('victory', [523.25], 'triangle', 0.012);
  }

  private pad(layer: LayerId, freqs: number[], type: OscillatorType, vol: number, cutoff = 0): void {
    const ctx = this.ctx!;
    const dest = this.layers[layer]!;
    for (const f of freqs) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.value = f;
      g.gain.value = vol;
      osc.connect(g);
      if (cutoff > 0) {
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = cutoff;
        g.connect(filter);
        filter.connect(dest);
      } else {
        g.connect(dest);
      }
      osc.start();
    }
  }

  private drone(layer: LayerId, freq: number, vol: number): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    osc.type = 'sawtooth';
    osc.frequency.value = freq;
    filter.type = 'lowpass';
    filter.frequency.value = 180;
    g.gain.value = vol;
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.layers[layer]!);
    osc.start();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.07;
    lfoGain.gain.value = 40;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();
  }

  private rampLayers(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const mix = { ...MODE_MIX[this.mode] };
    if (this.dungeonBed && (this.mode === 'combat' || this.mode === 'boss')) {
      mix.dungeon = this.mode === 'boss' ? 0.42 : 0.55;
      mix.explore = 0.04;
    }
    for (const id of LAYER_IDS) {
      this.layers[id]?.gain.setTargetAtTime(mix[id], t, CROSSFADE);
    }
  }

  private stepDur(): number {
    if (this.mode === 'boss') return 0.18;
    if (this.mode === 'combat') return 0.25;
    if (this.mode === 'dungeon') return 0.62;
    if (this.mode === 'victory') return 0.32;
    if (this.mode === 'camp' || this.mode === 'menu') return 0.42;
    return 0.3;
  }

  private scheduleStep(when: number): void {
    const i = this.step;
    if (this.mode === 'camp' || this.mode === 'menu') {
      const harp = [261.63, 329.63, 392.0, 440.0, 392.0, 329.63];
      this.pluck('camp', harp[i % harp.length], when, 0.045, 0.38);
    } else if (this.mode === 'explore') {
      const celesta = [523.25, 659.25, 783.99, 987.77, 783.99, 659.25, 587.33, 659.25];
      this.pluck('explore', celesta[i % celesta.length], when, 0.038, 0.28);
    } else if (this.mode === 'dungeon') {
      if (i % 2 === 0) this.pluck('dungeon', i % 4 === 0 ? 92.5 : 103.83, when, 0.03, 0.7);
    } else if (this.mode === 'combat' || this.mode === 'boss') {
      const layer: LayerId = this.mode === 'boss' ? 'boss' : 'combat';
      this.kick(layer, when, this.mode === 'boss' ? 0.07 : 0.055);
      if (i % 2 === 1) this.hat(layer, when, this.mode === 'boss' ? 0.028 : 0.02);
      if (this.mode === 'boss' && i % 4 === 0) this.pluck('boss', 311.13, when, 0.03, 0.2);
      if (this.dungeonBed) this.pluck('dungeon', 92.5, when, 0.018, 0.4);
    } else if (this.mode === 'victory') {
      const rise = [392, 493.88, 587.33, 783.99, 987.77, 783.99];
      this.pluck('victory', rise[i % rise.length], when, 0.05, 0.34);
    }
  }

  private pluck(layer: LayerId, freq: number, when: number, vol: number, dur: number): void {
    if (!this.ctx || !this.layers[layer]) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, when);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(vol, when + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(g);
    g.connect(this.layers[layer]!);
    osc.start(when);
    osc.stop(when + dur + 0.03);
  }

  private kick(layer: LayerId, when: number, vol: number): void {
    if (!this.ctx || !this.layers[layer]) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(92, when);
    osc.frequency.exponentialRampToValueAtTime(42, when + 0.12);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(vol, when + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.16);
    osc.connect(g);
    g.connect(this.layers[layer]!);
    osc.start(when);
    osc.stop(when + 0.18);
  }

  private hat(layer: LayerId, when: number, vol: number): void {
    if (!this.ctx || !this.layers[layer] || !this.noiseBuf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 2400;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(vol, when + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.05);
    src.connect(f);
    f.connect(g);
    g.connect(this.layers[layer]!);
    src.start(when);
    src.stop(when + 0.07);
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, slide = 0): void {
    if (!this.ctx || !this.sfxGain || this.voices >= VOICE_CAP) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    filter.type = 'lowpass';
    filter.frequency.value = this.jit(type === 'sine' ? 4200 : 2800);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    this.track(osc, t + dur + 0.03);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  private noiseBurst(dur: number, vol: number, freq: number, type: BiquadFilterType): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuf || this.voices >= VOICE_CAP) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.sfxGain);
    this.voices += 1;
    src.onended = () => { this.voices = Math.max(0, this.voices - 1); };
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  private track(osc: OscillatorNode, _until: number): void {
    this.voices += 1;
    osc.onended = () => { this.voices = Math.max(0, this.voices - 1); };
  }

  private makeNoise(seconds: number): AudioBuffer {
    const ctx = this.ctx!;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  private jit(freq: number): number {
    return freq * (1 + (Math.random() * 2 - 1) * 0.06);
  }

  private mark(name: string): void {
    this.lastSfx = name;
  }
}
