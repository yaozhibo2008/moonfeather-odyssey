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
}

export class Input {
  readonly intents: Intents = {
    moveX: 0, moveZ: 0, lookDX: 0, lookDY: 0,
    light: false, heavy: false, dodge: false, skill: false, ult: false,
    lock: false, interact: false, pause: false, lightHeld: false,
    skills: false, bag: false, potion: false,
  };

  private keys = new Set<string>();
  private pointerLocked = false;
  private dragging = false;
  private lastX = 0;
  private lastY = 0;
  stickX = 0;
  stickZ = 0;
  lookTouchX = 0;
  lookTouchY = 0;
  private lookId: number | null = null;

  constructor(private canvas: HTMLCanvasElement) {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === canvas;
    });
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
  }

  endFrame(): void {
    this.intents.lookDX = 0;
    this.intents.lookDY = 0;
  }

  sampleMove(): void {
    let x = this.stickX;
    let z = this.stickZ;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) z -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) z += 1;
    const l = Math.hypot(x, z);
    if (l > 1) {
      x /= l;
      z /= l;
    }
    this.intents.moveX = x;
    this.intents.moveZ = z;
    this.intents.lightHeld = this.keys.has('KeyJ') || this.mouseLight;
  }

  pulse(name: keyof Intents): void {
    if (name === 'lightHeld') return;
    (this.intents[name] as boolean) = true;
  }

  addLook(dx: number, dy: number): void {
    this.intents.lookDX += dx;
    this.intents.lookDY += dy;
  }

  requestLock(): void {
    if (!matchMedia('(pointer: coarse)').matches) {
      this.canvas.requestPointerLock?.();
    }
  }

  private mouseLight = false;

  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.repeat) return;
    this.keys.add(e.code);
    if (e.code === 'KeyJ') this.intents.light = true;
    if (e.code === 'KeyK') this.intents.heavy = true;
    if (e.code === 'Space') {
      e.preventDefault();
      this.intents.dodge = true;
    }
    if (e.code === 'KeyQ') this.intents.skill = true;
    if (e.code === 'KeyR') this.intents.ult = true;
    if (e.code === 'Tab') {
      e.preventDefault();
      this.intents.lock = true;
    }
    if (e.code === 'KeyF') this.intents.interact = true;
    if (e.code === 'Escape') this.intents.pause = true;
    if (e.code === 'KeyT') this.intents.skills = true;
    if (e.code === 'KeyB') this.intents.bag = true;
    if (e.code === 'KeyH') this.intents.potion = true;
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') {
      if (e.clientX > innerWidth * 0.42 && this.lookId === null) {
        this.lookId = e.pointerId;
        this.lookTouchX = e.clientX;
        this.lookTouchY = e.clientY;
      }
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

  private onPointerMove = (e: PointerEvent): void => {
    if (this.pointerLocked) {
      this.intents.lookDX += e.movementX;
      this.intents.lookDY += e.movementY;
      return;
    }
    if (e.pointerType === 'touch' && e.pointerId === this.lookId) {
      this.intents.lookDX += e.clientX - this.lookTouchX;
      this.intents.lookDY += e.clientY - this.lookTouchY;
      this.lookTouchX = e.clientX;
      this.lookTouchY = e.clientY;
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
    if (e.pointerId === this.lookId) this.lookId = null;
    if (e.button === 0) this.mouseLight = false;
    this.dragging = false;
  };
}
