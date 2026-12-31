import { pick, randInt, stream } from './rng';

export type RoomRole = 'start' | 'combat' | 'treasure' | 'elite' | 'exit';

export interface DungeonRoom {
  id: number;
  role: RoomRole;
  gx: number;
  gz: number;
  x: number;
  z: number;
  hw: number;
  hd: number;
}

export interface DungeonLink {
  a: number;
  b: number;
  x: number;
  z: number;
  hw: number;
  hd: number;
}

export interface DungeonSpawn {
  id: string;
  kind: 'wolf' | 'sentinel' | 'shield' | 'gargoyle' | 'assassin' | 'summoner';
  x: number;
  z: number;
  elite: boolean;
}

export interface DungeonPlan {
  seed: string;
  seedHash: number;
  floor: number;
  rooms: DungeonRoom[];
  links: DungeonLink[];
  spawns: DungeonSpawn[];
  chest: { x: number; z: number };
  exit: { x: number; z: number };
  start: { x: number; z: number };
}

const CELL = 22;
const ORIGIN_Z = 520;

function roomAt(id: number, role: RoomRole, gx: number, gz: number): DungeonRoom {
  return {
    id, role, gx, gz,
    x: gx * CELL,
    z: ORIGIN_Z + gz * CELL,
    hw: 11,
    hd: 11,
  };
}

export function generateDungeon(seed: string, seedHash: number): DungeonPlan {
  const layout = stream(seedHash, 'layout');
  const fight = stream(seedHash, 'encounters');
  const combatCount = 3 + randInt(layout, 3);
  const rooms: DungeonRoom[] = [];
  const links: DungeonLink[] = [];
  const used = new Set<string>();

  const place = (role: RoomRole, gx: number, gz: number) => {
    const room = roomAt(rooms.length, role, gx, gz);
    rooms.push(room);
    used.add(`${gx},${gz}`);
    return room;
  };

  const connect = (a: DungeonRoom, b: DungeonRoom) => {
    const horizontal = a.gz === b.gz;
    links.push({
      a: a.id,
      b: b.id,
      x: (a.x + b.x) / 2,
      z: (a.z + b.z) / 2,
      hw: horizontal ? Math.abs(b.x - a.x) / 2 : 2.4,
      hd: horizontal ? 2.4 : Math.abs(b.z - a.z) / 2,
    });
  };

  const start = place('start', 0, 0);
  let cx = 0;
  let cz = 0;
  let prev = start;
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

  for (let i = 0; i < combatCount; i++) {
    let placed: DungeonRoom | null = null;
    for (let attempt = 0; attempt < 12 && !placed; attempt++) {
      const [dx, dz] = dirs[randInt(layout, 4)];
      const nx = cx + dx;
      const nz = cz + dz;
      if (used.has(`${nx},${nz}`)) continue;
      placed = place('combat', nx, nz);
      connect(prev, placed);
      cx = nx;
      cz = nz;
      prev = placed;
    }
    if (!placed) {
      placed = place('combat', cx, cz + 1);
      connect(prev, placed);
      cz += 1;
      prev = placed;
    }
  }

  const combatRooms = rooms.filter((r) => r.role === 'combat');
  const host = combatRooms[randInt(layout, combatRooms.length)];
  let treasure: DungeonRoom | null = null;
  for (const [dx, dz] of dirs) {
    const nx = host.gx + dx;
    const nz = host.gz + dz;
    if (!used.has(`${nx},${nz}`)) {
      treasure = place('treasure', nx, nz);
      connect(host, treasure);
      break;
    }
  }
  if (!treasure) {
    treasure = place('treasure', host.gx + 2, host.gz);
    connect(host, treasure);
  }

  const elite = place('elite', cx, cz + 1);
  connect(prev, elite);
  const exit = place('exit', cx, cz + 2);
  connect(elite, exit);

  const kinds: DungeonSpawn['kind'][] = ['wolf', 'sentinel', 'shield', 'gargoyle', 'assassin', 'summoner'];
  const spawns: DungeonSpawn[] = [];
  let n = 0;
  for (const room of combatRooms) {
    const count = 2 + randInt(fight, 2);
    for (let i = 0; i < count; i++) {
      const ang = fight() * Math.PI * 2;
      const rad = 1.6 + fight() * 3.2;
      spawns.push({
        id: `dung-${seedHash}-${n++}`,
        kind: pick(fight, kinds),
        x: room.x + Math.cos(ang) * rad,
        z: room.z + Math.sin(ang) * rad,
        elite: false,
      });
    }
  }
  spawns.push({
    id: `dung-elite-${seedHash}`,
    kind: 'gargoyle',
    x: elite.x,
    z: elite.z,
    elite: true,
  });

  return {
    seed,
    seedHash,
    floor: 1,
    rooms,
    links,
    spawns,
    chest: { x: treasure.x, z: treasure.z },
    exit: { x: exit.x, z: exit.z },
    start: { x: start.x, z: start.z },
  };
}

export function inWalkable(plan: DungeonPlan, x: number, z: number, pad = 0.45): boolean {
  for (const r of plan.rooms) {
    if (Math.abs(x - r.x) <= r.hw - pad && Math.abs(z - r.z) <= r.hd - pad) return true;
  }
  for (const l of plan.links) {
    if (Math.abs(x - l.x) <= l.hw - pad && Math.abs(z - l.z) <= l.hd - pad) return true;
  }
  return false;
}

export function clampDungeon(plan: DungeonPlan, x: number, z: number): { x: number; z: number } {
  if (inWalkable(plan, x, z)) return { x, z };
  let best = { x: plan.start.x, z: plan.start.z };
  let bestD = Infinity;
  const consider = (cx: number, cz: number, hw: number, hd: number) => {
    const px = Math.max(cx - hw + 0.5, Math.min(cx + hw - 0.5, x));
    const pz = Math.max(cz - hd + 0.5, Math.min(cz + hd - 0.5, z));
    const d = (px - x) ** 2 + (pz - z) ** 2;
    if (d < bestD) {
      bestD = d;
      best = { x: px, z: pz };
    }
  };
  for (const r of plan.rooms) consider(r.x, r.z, r.hw, r.hd);
  for (const l of plan.links) consider(l.x, l.z, l.hw, l.hd);
  return best;
}
