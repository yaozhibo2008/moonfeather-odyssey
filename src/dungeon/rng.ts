export function hashSeed(input: string): number {
  let s = 2166136261;
  for (let i = 0; i < input.length; i++) {
    s ^= input.charCodeAt(i);
    s = Math.imul(s, 16777619);
  }
  return s >>> 0;
}

export function stream(seed: number, purpose: string): () => number {
  let s = hashSeed(`${seed}:${purpose}`) || 1;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function randInt(rng: () => number, n: number): number {
  return Math.floor(rng() * n);
}

export function pick<T>(rng: () => number, items: T[]): T {
  return items[randInt(rng, items.length)];
}

export function randomSeedString(): string {
  return `moon-${Math.floor(Math.random() * 1_000_000_000).toString(36)}`;
}
