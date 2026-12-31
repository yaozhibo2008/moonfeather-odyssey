import { loadBinds, type Keybinds } from './binds';

export interface Intents {
  moveX: number;
  moveZ: number;
  lookDX: number;
  lookDY: number;
  light: boolean;
  heavy: boolean;
  dodge: boolean;
  skill: boolean;
  ult: boolean;
  lock: boolean;
  interact: boolean;
  pause: boolean;
  lightHeld: boolean;
  skills: boolean;
  bag: boolean;
  potion: boolean;
  codex: boolean;
  photo: boolean;
  zoom: number;
}

export class Input {
  readonly intents: Intents = {
    moveX: 0, moveZ: 0, lookDX: 0, lookDY: 0,
    light: false, heavy: false, dodge: false, skill: false, ult: false,
    lock: false, interact: false, pause: false, lightHeld: false,
    skills: false, bag: false, potion: false, codex: false, photo: false, zoom: 0,
  };

  binds: Keybinds = loadBinds();
  gamepadActive = false;
  private keys = new Set<string>();
  private pointerLocked = false;
  private dragging = false;
  private lastX = 0;
  private lastY = 0;
  stickX = 0;
  stickZ = 0;
  lookTouchX = 0;
  lookTouchY = 0;
  lookId: number | null = null;
  private padPrev: boolean[] = [];
  private mouseLight = false;

  constructor(private canvas: HTMLCanvasElement) {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    window.addEventListener('blur', this.resetTouch);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.resetTouch();
    });
    canvas.addEventListener('wheel', (e) => {
      this.intents.zoom += e.deltaY > 0 ? 1 : -1;
    }, { passive: true });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === canvas;
    });
  }

  setBinds(binds: Keybinds): void {
    this.binds = binds;
  }

  beginFrame(): void {
    const i = this.intents;
    i.lookDX = 0;
    i.lookDY = 0;
    i.light = false;
    i.heavy = false;
    i.dodge = false;
    i.skill = false;
    i.ult = false;
    i.lock = false;
    i.interact = false;
    i.pause = false;
    i.skills = false;
    i.bag = false;
    i.potion = false;
    i.codex = false;
    i.photo = false;
    i.zoom = 0;
  }

  sampleMove(): void {
    let x = this.stickX;
    let z = this.stickZ;
    if (this.keys.has(this.binds.left) || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has(this.binds.right) || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has(this.binds.forward) || this.keys.has('ArrowUp')) z -= 1;
    if (this.keys.has(this.binds.back) || this.keys.has('ArrowDown')) z += 1;
    this.pollPad();
    const pad = navigator.getGamepads?.()[0];
    if (pad) {
      const ax = Math.abs(pad.axes[0] ?? 0) > 0.18 ? pad.axes[0] : 0;
      const az = Math.abs(pad.axes[1] ?? 0) > 0.18 ? pad.axes[1] : 0;
      x += ax;
      z += az;
      const lx = Math.abs(pad.axes[2] ?? 0) > 0.18 ? pad.axes[2] : 0;
      const ly = Math.abs(pad.axes[3] ?? 0) > 0.18 ? pad.axes[3] : 0;
      this.intents.lookDX += lx * 14;
      this.intents.lookDY += ly * 10;
    }
    const l = Math.hypot(x, z);
    if (l > 1) {
      x /= l;
      z /= l;
    }
    this.intents.moveX = x;
    this.intents.moveZ = z;
    this.intents.lightHeld = this.keys.has(this.binds.light) || this.mouseLight || Boolean(pad?.buttons[2]?.pressed);
  }

  pulse(name: keyof Intents): void {
    if (name === 'lightHeld' || name === 'moveX' || name === 'moveZ' || name === 'lookDX' || name === 'lookDY' || name === 'zoom') return;
    (this.intents[name] as boolean) = true;
  }

  beginLook(e: PointerEvent): void {
    if (this.lookId !== null) return;
    this.lookId = e.pointerId;
    this.lookTouchX = e.clientX;
    this.lookTouchY = e.clientY;
  }

  moveLook(e: PointerEvent): void {
    if (e.pointerId !== this.lookId) return;
    this.intents.lookDX += e.clientX - this.lookTouchX;
    this.intents.lookDY += e.clientY - this.lookTouchY;
    this.lookTouchX = e.clientX;
    this.lookTouchY = e.clientY;
  }

  endLook(e: PointerEvent): void {
    if (e.pointerId === this.lookId) this.lookId = null;
  }

  resetTouch = (): void => {
    this.stickX = 0;
    this.stickZ = 0;
    this.lookId = null;
    this.intents.lookDX = 0;
    this.intents.lookDY = 0;
    this.intents.moveX = 0;
    this.intents.moveZ = 0;
    this.mouseLight = false;
    this.dragging = false;
  };

  private pollPad(): void {
    const pad = navigator.getGamepads?.()[0];
    this.gamepadActive = Boolean(pad);
    if (!pad) return;
    const edge = (i: number) => {
      const down = Boolean(pad.buttons[i]?.pressed);
      const was = this.padPrev[i] ?? false;
      this.padPrev[i] = down;
      return down && !was;
    };
    if (edge(0)) this.intents.dodge = true;
    if (edge(1)) this.intents.interact = true;
    if (edge(2)) this.intents.light = true;
    if (edge(3)) this.intents.heavy = true;
    if (edge(4)) this.intents.skill = true;
    if (edge(5)) this.intents.ult = true;
    if (edge(9)) this.intents.pause = true;
    if (edge(10) || edge(11)) this.intents.lock = true;
    if (edge(13)) this.intents.potion = true;
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.repeat) return;
    this.keys.add(e.code);
    const b = this.binds;
    if (e.code === b.light) this.intents.light = true;
    if (e.code === b.heavy) this.intents.heavy = true;
    if (e.code === b.dodge) {
      e.preventDefault();
      this.intents.dodge = true;
    }
    if (e.code === b.skill) this.intents.skill = true;
    if (e.code === b.ult) this.intents.ult = true;
    if (e.code === b.lock) {
      e.preventDefault();
      this.intents.lock = true;
    }
    if (e.code === b.interact) this.intents.interact = true;
    if (e.code === 'Escape') this.intents.pause = true;
    if (e.code === b.skills) this.intents.skills = true;
    if (e.code === b.bag) this.intents.bag = true;
    if (e.code === b.potion) this.intents.potion = true;
    if (e.code === b.codex) this.intents.codex = true;
    if (e.code === b.photo) this.intents.photo = true;
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') {
      if (e.clientX > innerWidth * 0.42) this.beginLook(e);
      return;
    }
    if (e.button === 0) {
      this.intents.light = true;
      this.mouseLight = true;
      this.requestLock();
    }
    if (e.button === 1) {
      e.preventDefault();
      this.intents.lock = true;
    }
    if (e.button === 2) this.intents.heavy = true;
    this.dragging = true;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
  };

  requestLock(): void {
    if (!matchMedia('(pointer: coarse)').matches) this.canvas.requestPointerLock?.();
  }

  private onPointerMove = (e: PointerEvent): void => {
    if (this.pointerLocked) {
      this.intents.lookDX += e.movementX;
      this.intents.lookDY += e.movementY;
      return;
    }
    if (e.pointerType === 'touch') {
      this.moveLook(e);
      return;
    }
    if (this.dragging && e.pointerType !== 'touch') {
      this.intents.lookDX += e.clientX - this.lastX;
      this.intents.lookDY += e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    this.endLook(e);
    if (e.pointerType !== 'touch' && e.button === 0) this.mouseLight = false;
    if (e.pointerType !== 'touch') this.dragging = false;
  };
}
