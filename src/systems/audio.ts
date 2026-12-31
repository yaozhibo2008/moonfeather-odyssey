import type { Settings } from '../core/settings';

type MusicMode = 'menu' | 'explore' | 'combat' | 'boss';

export class AudioSys {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private master: GainNode | null = null;
  private started = false;
  private pulse: OscillatorNode | null = null;
  settings: Settings;

  constructor(settings: Settings) {
    this.settings = settings;
  }

  unlock(): void {
    if (this.started) {
      void this.ctx?.resume();
      return;
    }
    const ctx = new AudioContext();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.musicGain = ctx.createGain();
    this.sfxGain = ctx.createGain();
    this.musicGain.connect(this.master);
    this.sfxGain.connect(this.master);
    this.master.connect(ctx.destination);
    this.applyVolumes();
    this.startBed();
    this.started = true;
  }

  applyVolumes(): void {
    if (!this.musicGain || !this.sfxGain || !this.ctx) return;
    this.musicGain.gain.setTargetAtTime(this.settings.music, this.ctx.currentTime, 0.05);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfx, this.ctx.currentTime, 0.05);
  }

  setMode(mode: MusicMode): void {
    if (!this.ctx || !this.pulse) return;
    const t = this.ctx.currentTime;
    const combat = mode === 'combat' || mode === 'boss' ? 1 : 0;
    this.pulse.frequency.setTargetAtTime(mode === 'boss' ? 72 : 58, t, 0.2);
    this.sfxPulseGain?.gain.setTargetAtTime(combat * 0.045, t, 0.25);
  }

  private sfxPulseGain: GainNode | null = null;

  private startBed(): void {
    const ctx = this.ctx!;
    const freqs = [110, 164.8, 196, 246.9];
    for (const f of freqs) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = f;
      g.gain.value = 0.035;
      osc.connect(g);
      g.connect(this.musicGain!);
      osc.start();
    }
    const noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * 0.4;
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuf;
    noise.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    const ng = ctx.createGain();
    ng.gain.value = 0.03;
    noise.connect(filter);
    filter.connect(ng);
    ng.connect(this.musicGain!);
    noise.start();

    const pulse = ctx.createOscillator();
    pulse.type = 'triangle';
    pulse.frequency.value = 58;
    const pg = ctx.createGain();
    pg.gain.value = 0;
    pulse.connect(pg);
    pg.connect(this.musicGain!);
    pulse.start();
    this.pulse = pulse;
    this.sfxPulseGain = pg;
  }

  private env(freq: number, dur: number, type: OscillatorType, vol: number, slide = 0): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private noiseBurst(dur: number, vol: number, hp = 800): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = hp;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.sfxGain);
    src.start(t);
  }

  ui(): void { this.env(620, 0.08, 'triangle', 0.08); }
  swing(): void { this.noiseBurst(0.09, 0.12, 1200); this.env(420, 0.1, 'sawtooth', 0.04, -180); }
  hit(): void { this.env(180, 0.12, 'square', 0.07, -80); this.noiseBurst(0.08, 0.1, 600); }
  dodge(): void { this.noiseBurst(0.14, 0.08, 400); this.env(300, 0.16, 'sine', 0.04, 120); }
  skill(): void { this.env(520, 0.28, 'triangle', 0.07, 220); this.noiseBurst(0.22, 0.08, 900); }
  ult(): void { this.env(140, 0.6, 'sine', 0.1, 260); this.env(420, 0.5, 'triangle', 0.06, 80); }
  hurt(): void { this.env(90, 0.18, 'sawtooth', 0.08, -30); }
  chime(): void { this.env(660, 0.4, 'sine', 0.08); this.env(990, 0.5, 'sine', 0.05); }
  warn(): void { this.env(240, 0.16, 'square', 0.04); }
  bossCue(kind: 'line' | 'ring' | 'circle' | 'phase'): void {
    if (kind === 'phase') { this.env(180, 0.4, 'sawtooth', 0.06, 80); this.env(420, 0.35, 'triangle', 0.04); }
    else if (kind === 'ring') this.env(160, 0.28, 'square', 0.045, -40);
    else if (kind === 'circle') this.env(320, 0.22, 'triangle', 0.04, 60);
    else this.env(210, 0.2, 'sawtooth', 0.04, -30);
  }
  level(): void { this.env(520, 0.2, 'sine', 0.07); this.env(780, 0.28, 'triangle', 0.05); }
  pickup(): void { this.env(880, 0.16, 'sine', 0.06); }
  fox(): void { this.env(740, 0.12, 'sine', 0.05); this.env(1100, 0.16, 'triangle', 0.03); }
  heal(): void { this.env(480, 0.28, 'sine', 0.06); this.env(720, 0.32, 'triangle', 0.04); }
}
