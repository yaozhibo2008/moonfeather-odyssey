export type BindAction =
  | 'forward' | 'back' | 'left' | 'right'
  | 'light' | 'heavy' | 'dodge' | 'skill' | 'ult' | 'lock' | 'interact'
  | 'potion' | 'bag' | 'skills' | 'codex' | 'photo';

export type Keybinds = Record<BindAction, string>;

export const BIND_LABEL: Record<BindAction, string> = {
  forward: '前进', back: '后退', left: '左移', right: '右移',
  light: '轻攻击', heavy: '重攻击', dodge: '闪避', skill: '月羽旋风', ult: '月光审判',
  lock: '锁定', interact: '交互', potion: '喝药', bag: '背包', skills: '技能树',
  codex: '图鉴', photo: '拍照',
};

export const DEFAULT_BINDS: Keybinds = {
  forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD',
  light: 'KeyJ', heavy: 'KeyK', dodge: 'Space', skill: 'KeyQ', ult: 'KeyR',
  lock: 'Tab', interact: 'KeyF', potion: 'KeyH', bag: 'KeyB', skills: 'KeyT',
  codex: 'KeyC', photo: 'KeyP',
};

const KEY = 'moonfeather_odyssey_binds_v1';

export function loadBinds(): Keybinds {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT_BINDS };
    return { ...DEFAULT_BINDS, ...(JSON.parse(raw) as Partial<Keybinds>) };
  } catch {
    return { ...DEFAULT_BINDS };
  }
}

export function saveBinds(binds: Keybinds): void {
  localStorage.setItem(KEY, JSON.stringify(binds));
}

export function rebind(binds: Keybinds, action: BindAction, code: string): { binds: Keybinds; swapped: BindAction | null } {
  const next = { ...binds };
  const other = (Object.keys(next) as BindAction[]).find((k) => k !== action && next[k] === code) ?? null;
  if (other) next[other] = next[action];
  next[action] = code;
  saveBinds(next);
  return { binds: next, swapped: other };
}

export function keyName(code: string): string {
  if (code === 'Space') return '空格';
  if (code === 'Tab') return 'Tab';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  return code;
}
