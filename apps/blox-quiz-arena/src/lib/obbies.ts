export type Difficulty = 'easy' | 'hard' | 'insane' | 'tower-easy' | 'tower-hard' | 'tower-insane';
export type Room = Difficulty | 'hub' | (string & {});

export type Block = {
  x: number; y: number; z: number; w: number; h: number; d: number;
  kind: BlockKind;
  id?: string;
  name?: string;
  color?: string;
  portal?: Difficulty;
  move?: { range: number; speed: number };
  /** Y rotation (radians). */
  rot?: number;
  /** Spinners: radians per second. */
  spin?: number;
  /** Buttons and connectors sharing a link work together. */
  link?: string;
  /** Studio vertex offsets (8 corners × xyz, unit space). */
  verts?: number[];
  /** Chasers: how far (studs) from home they will follow a player. */
  chase?: number;
};

export type BlockKind = 'solid' | 'lava' | 'check' | 'finish' | 'portal' | 'deco' | 'water' | 'truss'
  | 'spinner' | 'wedge' | 'speed' | 'jump' | 'slow' | 'vanish' | 'button' | 'connector' | 'seat' | 'pickup' | 'pad' | 'chaser';

/** Current Y rotation of a block. */
export const blockRot = (b: Block, t: number) => (b.rot ?? 0) + (b.kind === 'spinner' ? t * (b.spin ?? 1.6) : 0);
/** Vanishing blocks: solid 2.5s, gone 1.5s, offset by position so they ripple. */
export const vanished = (b: Block, t: number) => b.kind === 'vanish' && ((t + b.x * 0.37 + b.z * 0.21) % 4 + 4) % 4 > 2.5;

export const COOLDOWN_MS = 5 * 60_000;

export const OBBIES: Record<Difficulty, { name: string; reward: number; minSeconds: number; blurb: string; emoji: string; color: string }> = {
  easy: { name: 'Easy Obby', reward: 25, minSeconds: 10, blurb: 'Big platforms, no lava. Warm up!', emoji: '🟢', color: '#22c55e' },
  hard: { name: 'Hard Obby', reward: 100, minSeconds: 20, blurb: 'Kill bricks and sliding platforms.', emoji: '🟠', color: '#f59e0b' },
  insane: { name: 'Insane Obby', reward: 400, minSeconds: 45, blurb: 'Tiny vanishing jumps, spinners and lava everywhere.', emoji: '🔴', color: '#ef4444' },
  'tower-easy': { name: 'Tower of Easy Ascent', reward: 150, minSeconds: 40, blurb: 'A 4-floor tower. Wedges, speed pads and trusses.', emoji: '🗼', color: '#10b981' },
  'tower-hard': { name: 'Tower of Hard Heights', reward: 450, minSeconds: 70, blurb: '6 floors of spinners, buttons and lava floors.', emoji: '🏯', color: '#f97316' },
  'tower-insane': { name: 'Tower of Insane Inferno', reward: 1000, minSeconds: 110, blurb: '8 brutal floors. Vanishing tiles, moving jumps, no mercy.', emoji: '🔥', color: '#be123c' },
};
export const isTower = (d: Difficulty) => d.startsWith('tower');

export const DIFFICULTIES = Object.keys(OBBIES) as Difficulty[];

function rng(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

const CFG = {
  easy: { count: 14, size: [4, 5], gap: [1.5, 2.5], rise: 0.6, lavaEvery: 0, moveEvery: 0, seed: 7 },
  hard: { count: 22, size: [2.6, 3.4], gap: [2.5, 3.4], rise: 0.8, lavaEvery: 4, moveEvery: 5, seed: 21 },
  insane: { count: 44, size: [1.2, 1.6], gap: [3.4, 4], rise: 0.9, lavaEvery: 2, moveEvery: 3, seed: 99 },
};

/** Deterministic 3D course along +x, so every player in a room sees the same map. */
export function buildCourse(d: Difficulty): Block[] {
  if (d === 'tower-easy' || d === 'tower-hard' || d === 'tower-insane') return buildTower(d);
  const c = CFG[d];
  const r = rng(c.seed);
  const blocks: Block[] = [{ x: 0, y: -0.5, z: 0, w: 8, h: 1, d: 8, kind: 'check' }];
  let x = 4, y = 0, z = 0;
  for (let i = 1; i < c.count; i++) {
    const check = i % 8 === 0;
    const lava = !check && !!c.lavaEvery && i % c.lavaEvery === 0;
    const size = lava ? 6 : c.size[0] + r() * (c.size[1] - c.size[0]);
    x += c.gap[0] + r() * (c.gap[1] - c.gap[0]) + size / 2;
    y = Math.max(-2, Math.min(8, y + (r() * 2 - 0.7) * c.rise));
    z = Math.max(-3, Math.min(3, z + (r() - 0.5) * 2));
    const move = !lava && c.moveEvery && i % c.moveEvery === 0 ? { range: 2 + r() * 1.5, speed: 0.8 + r() * 0.6 } : undefined;
    const spinner = d === 'insane' && !check && !lava && i % 5 === 1;
    const vanish = d === 'insane' && !check && !lava && !move && i % 4 === 3;
    const kind = check ? 'check' : vanish ? 'vanish' : 'solid';
    const w = check ? Math.max(size, 2.5) : spinner ? 4.5 : size;
    blocks.push({ x, y: y - 0.5, z, w, h: 1, d: lava ? 4 : w, kind, move });
    if (lava) blocks.push({ x, y: y + 0.25, z, w: d === 'insane' ? 1.4 : 0.8, h: 0.5, d: 4, kind: 'lava' });
    if (spinner) blocks.push({ x, y: y + 0.45, z, w: 4.2, h: 0.35, d: 0.35, kind: 'spinner', spin: 2.4 + r() });
    if (spinner) x += (w - size) / 2;
    x += size / 2;
  }
  blocks.push({ x: x + 4, y: y - 0.5, z, w: 6, h: 1, d: 6, kind: 'finish' });
  return blocks;
}

export function buildHub(): Block[] {
  const g = '#4ade80';
  const b: Block[] = [
    { x: 0, y: 0.15, z: 0, w: 10, h: 0.3, d: 10, kind: 'solid', color: '#e5e7eb' }, // spawn
    { x: -31.5, y: -2.5, z: 0, w: 7, h: 5, d: 70, kind: 'solid', color: g },
    { x: 9.5, y: -2.5, z: 0, w: 51, h: 5, d: 70, kind: 'solid', color: g },
    { x: -22, y: -2.5, z: -24, w: 12, h: 5, d: 22, kind: 'solid', color: g },
    { x: -22, y: -2.5, z: 16, w: 12, h: 5, d: 38, kind: 'solid', color: g },
  ];
  (['easy', 'hard', 'insane'] as const).forEach((d, i) => {
    const x = -12 + i * 10;
    b.push({ x, y: 0.1, z: -18, w: 5, h: 0.2, d: 5, kind: 'portal', portal: d, color: OBBIES[d].color, name: `${OBBIES[d].emoji} ${OBBIES[d].name}` });
    b.push({ x: x - 2.3, y: 2, z: -18, w: 0.4, h: 4, d: 0.4, kind: 'deco', color: '#334155' });
    b.push({ x: x + 2.3, y: 2, z: -18, w: 0.4, h: 4, d: 0.4, kind: 'deco', color: '#334155' });
    b.push({ x, y: 4.2, z: -18, w: 5, h: 0.4, d: 0.4, kind: 'deco', color: OBBIES[d].color });
  });
  // Climbable stairs + tower for fun.
  for (let i = 0; i < 8; i++) b.push({ x: 18 + i * 1.6, y: i * 0.8 + 0.4, z: 12, w: 1.6, h: 0.8, d: 3, kind: 'solid', color: '#a78bfa' });
  b.push({ x: 33, y: 6.2, z: 12, w: 4, h: 0.6, d: 4, kind: 'solid', color: '#facc15' });
  // Trees.
  [[-20, 10], [-25, -5], [-15, 22], [25, -12], [8, 25], [-28, 20]].forEach(([x, z]) => {
    b.push({ x, y: 1.5, z, w: 0.8, h: 3, d: 0.8, kind: 'deco', color: '#92400e' });
    b.push({ x, y: 3.8, z, w: 3, h: 2.5, d: 3, kind: 'solid', color: '#15803d' });
  });
  // Pond to swim in (dug below ground level: the ground has a gap filled by water).
  b.push({ x: -22, y: -2, z: -8, w: 12, h: 4, d: 10, kind: 'water', color: '#38bdf8' });
  b.push({ x: -22, y: -4.25, z: -8, w: 12, h: 0.5, d: 10, kind: 'solid', color: '#fde68a' });
  // Truss tower to climb.
  b.push({ x: 20, y: 5.25, z: -22, w: 1.2, h: 10.5, d: 1.2, kind: 'truss', color: '#94a3b8' });
  b.push({ x: 20, y: 10.25, z: -22, w: 5, h: 0.5, d: 5, kind: 'solid', color: '#f472b6' });
  // Tower portals (ETOH style) with tall tower models.
  (['tower-easy', 'tower-hard', 'tower-insane'] as const).forEach((d, i) => {
    const x = -8 + i * 10, z = 20, col = OBBIES[d].color;
    b.push({ x, y: 0.1, z, w: 5, h: 0.2, d: 5, kind: 'portal', portal: d, color: col, name: `${OBBIES[d].emoji} ${OBBIES[d].name}` });
    b.push({ x, y: 6 + i * 2, z: z + 5, w: 3, h: 12 + i * 4, d: 3, kind: 'deco', color: col });
  });
  // Benches to sit on.
  [[-6, 6], [6, 6], [-6, -6], [6, -6]].forEach(([x, z]) => {
    b.push({ x, y: 0.4, z, w: 2.4, h: 0.8, d: 1, kind: 'seat', color: '#78350f' });
  });
  // Fountain.
  b.push({ x: 0, y: 0.5, z: -8, w: 4, h: 0.6, d: 4, kind: 'solid', color: '#cbd5e1' });
  b.push({ x: 0, y: 1.8, z: -8, w: 0.8, h: 2, d: 0.8, kind: 'deco', color: '#cbd5e1' });
  b.push({ x: 0, y: 2.9, z: -8, w: 1.6, h: 0.4, d: 1.6, kind: 'water', color: '#38bdf8' });
  // Playground: jump pad, speed track, spinner pit, vanishing bridge, button bridge.
  b.push({ x: -10, y: 0.2, z: 30, w: 2.5, h: 0.4, d: 2.5, kind: 'jump' });
  b.push({ x: -10, y: 9, z: 30, w: 4, h: 0.6, d: 4, kind: 'solid', color: '#f59e0b' });
  b.push({ x: 12, y: 0.15, z: 33, w: 24, h: 0.3, d: 3, kind: 'speed' });
  b.push({ x: 30, y: 0.15, z: 0, w: 3, h: 0.3, d: 14, kind: 'slow' });
  b.push({ x: -10, y: 0.3, z: -28, w: 8, h: 0.6, d: 8, kind: 'solid', color: '#e2e8f0' });
  b.push({ x: -10, y: 0.9, z: -28, w: 7, h: 0.35, d: 0.35, kind: 'spinner', spin: 1.8 });
  for (let i = 0; i < 6; i++) b.push({ x: 2 + i * 2.2, y: 3, z: -30, w: 2, h: 0.4, d: 2, kind: 'vanish' });
  b.push({ x: -1, y: 1.5, z: -30, w: 2, h: 3, d: 2, kind: 'solid', color: '#a78bfa' });
  b.push({ x: 18, y: 1.5, z: -30, w: 3, h: 3, d: 3, kind: 'solid', color: '#a78bfa' });
  b.push({ x: 18, y: 3.2, z: -30, w: 1, h: 0.4, d: 1, kind: 'button', link: 'hub' });
  b.push({ x: 18, y: 2.8, z: -22, w: 1.6, h: 0.4, d: 13, kind: 'connector', link: 'hub' });
  b.push({ x: 18, y: 1.5, z: -14, w: 3, h: 3, d: 3, kind: 'solid', color: '#a78bfa' });
  b.push({ x: 26, y: 1, z: -2, w: 6, h: 2, d: 4, kind: 'wedge', color: '#94a3b8' });
  b.push({ x: 31, y: 1, z: -2, w: 4, h: 2, d: 4, kind: 'solid', color: '#94a3b8' });
  // Pick-up crates and placement pads.
  [[4, 14, '#f59e0b'], [6, 15.5, '#3b82f6'], [3, 16.5, '#ec4899']].forEach(([x, z, color], i) => {
    b.push({ x: x as number, y: 0.5, z: z as number, w: 1, h: 1, d: 1, kind: 'pickup', color: color as string, name: `Crate ${i + 1}` });
    b.push({ x: -2 + i * 3.5, y: 0.1, z: 30, w: 2.5, h: 0.2, d: 2.5, kind: 'pad' });
  });
  // Jail cell.
  const [jx, jz] = [JAIL.x, JAIL.z];
  b.push({ x: jx, y: 0.1, z: jz, w: JAIL.size, h: 0.2, d: JAIL.size, kind: 'solid', color: '#475569' });
  for (let i = 0; i <= 6; i++) {
    const o = -JAIL.size / 2 + (i * JAIL.size) / 6;
    b.push({ x: jx + o, y: 2, z: jz - JAIL.size / 2, w: 0.15, h: 4, d: 0.15, kind: 'deco', color: '#1e293b' });
    b.push({ x: jx + o, y: 2, z: jz + JAIL.size / 2, w: 0.15, h: 4, d: 0.15, kind: 'deco', color: '#1e293b' });
    b.push({ x: jx - JAIL.size / 2, y: 2, z: jz + o, w: 0.15, h: 4, d: 0.15, kind: 'deco', color: '#1e293b' });
    b.push({ x: jx + JAIL.size / 2, y: 2, z: jz + o, w: 0.15, h: 4, d: 0.15, kind: 'deco', color: '#1e293b' });
  }
  b.push({ x: jx, y: 4.1, z: jz, w: JAIL.size, h: 0.2, d: JAIL.size, kind: 'deco', color: '#1e293b' });
  return b;
}

export const JAIL = { x: 28, z: 26, size: 6 };

const TOWER = {
  'tower-easy': { floors: 4, g: 4.8, sz: 4.4, seed: 5, lava: false, types: ['plat', 'plat', 'plat', 'wedge', 'speed', 'truss'] },
  'tower-hard': { floors: 6, g: 6, sz: 2.6, seed: 13, lava: true, types: ['plat', 'wedge', 'spinner', 'vanish', 'bridge', 'slow', 'truss', 'moving', 'jumpgap'] },
  'tower-insane': { floors: 8, g: 5.8, sz: 1.8, seed: 77, lava: true, types: ['plat', 'spinner', 'vanish', 'vanish', 'bridge', 'moving', 'lava', 'wedge', 'slow'] },
} as const;
const FLOOR_COLORS = ['#22c55e', '#84cc16', '#eab308', '#f97316', '#ef4444', '#ec4899', '#a855f7', '#3b82f6'];

/** ETOH-style tower: each floor spirals once around the walls, then you climb through a corner hole. */
function buildTower(d: 'tower-easy' | 'tower-hard' | 'tower-insane'): Block[] {
  const c = TOWER[d];
  const r = rng(c.seed);
  const H = 12;
  const pt = (u: number): [number, number] => {
    const s = Math.floor(u / 16) % 4, k = u - Math.floor(u / 16) * 16;
    return s === 0 ? [8 - k, 8] : s === 1 ? [-8, 8 - k] : s === 2 ? [-8 + k, -8] : [8, -8 + k];
  };
  const rotAt = (u: number) => [Math.PI, Math.PI / 2, 0, -Math.PI / 2][Math.floor(u / 16) % 4];
  const b: Block[] = [{ x: 8, y: -0.5, z: 8, w: 4, h: 1, d: 4, kind: 'check', color: FLOOR_COLORS[0] }];
  for (let f = 0; f < c.floors; f++) {
    const base = f * H, col = FLOOR_COLORS[f % FLOOR_COLORS.length];
    if (f === 0) b.push({ x: 0, y: base - 1.2, z: 0, w: 26, h: 0.4, d: 26, kind: 'solid', color: '#475569' });
    else {
      b.push({ x: 8, y: base - 0.5, z: 8, w: 4, h: 1, d: 4, kind: 'check', color: col });
    }
    for (const [px, pz] of [[-12.5, -12.5], [12.5, -12.5], [-12.5, 12.5], [12.5, 12.5]]) b.push({ x: px, y: base + H / 2 - 1.2, z: pz, w: 1, h: H, d: 1, kind: 'deco', color: col });
    let u = 0, y = base, prev = '';
    const steps = Math.floor(56 / c.g);
    const rise = (H - 4) / steps;
    for (let i = 0; i < steps; i++) {
      u += c.g;
      if (u > 52) break;
      let t: string = c.types[Math.floor(r() * c.types.length)];
      if ((t === 'truss' || t === 'jumpgap' || t === 'wedge') && y + 5 > base + H - 3.5) t = 'plat';
      if (t === 'vanish' && prev === 'vanish') t = 'plat';
      if (t === 'bridge' && Math.floor(u / 16) !== Math.floor((u + 9) / 16)) t = 'plat';
      prev = t;
      const [x, z] = pt(u);
      const sz = c.sz;
      const top = Math.min(y + rise, base + H - 3.5);
      if (t === 'wedge') {
        b.push({ x, y: y + 0.6, z, w: 4, h: 1.2, d: sz + 0.6, kind: 'wedge', rot: rotAt(u), color: col });
        y += 1.2;
        continue;
      }
      if (t === 'truss') {
        b.push({ x, y: top - 0.5, z, w: sz, h: 1, d: sz, kind: 'solid', color: col });
        b.push({ x, y: top + 1.75, z, w: 1, h: 3.5, d: 1, kind: 'truss', color: '#94a3b8' });
        u += 2.5;
        const [x2, z2] = pt(u);
        b.push({ x: x2, y: top + 3, z: z2, w: sz, h: 1, d: sz, kind: 'solid', color: col });
        y = top + 3.5;
        continue;
      }
      if (t === 'jumpgap') {
        b.push({ x, y: top - 0.3, z, w: 2, h: 0.4, d: 2, kind: 'jump' });
        u += 3;
        const [x2, z2] = pt(u);
        b.push({ x: x2, y: top + 4, z: z2, w: sz + 1, h: 1, d: sz + 1, kind: 'solid', color: col });
        y = top + 4.5;
        continue;
      }
      if (t === 'bridge') {
        b.push({ x, y: top - 0.5, z, w: sz + 1, h: 1, d: sz + 1, kind: 'solid', color: col });
        const link = `${d}-${f}-${i}`;
        b.push({ x, y: top + 0.2, z, w: 1, h: 0.4, d: 1, kind: 'button', link });
        const [mx, mz] = pt(u + 4.5);
        const along = Math.floor(u / 16) === Math.floor((u + 9) / 16);
        if (along) {
          const horiz = Math.floor(u / 16) % 2 === 0;
          b.push({ x: mx, y: top - 0.3, z: mz, w: horiz ? 8 : 1.4, h: 0.4, d: horiz ? 1.4 : 8, kind: 'connector', link });
          u += 9;
          const [x2, z2] = pt(u);
          b.push({ x: x2, y: top - 0.5, z: z2, w: sz + 1, h: 1, d: sz + 1, kind: 'solid', color: col });
        }
        y = top;
        continue;
      }
      const kind = t === 'vanish' ? 'vanish' : t === 'speed' ? 'speed' : t === 'slow' ? 'slow' : 'solid';
      const w = t === 'spinner' ? 5 : t === 'slow' ? 4 : t === 'lava' ? 4 : sz;
      b.push({ x, y: top - 0.5, z, w, h: kind === 'solid' ? 1 : 0.6, d: w, kind, color: kind === 'solid' ? col : undefined, move: t === 'moving' ? { range: 1.5, speed: 1 + r() * 0.6 } : undefined });
      if (t === 'spinner') b.push({ x, y: top + 0.4, z, w: 4.6, h: 0.35, d: 0.35, kind: 'spinner', spin: d === 'tower-insane' ? 3 : 2 });
      if (t === 'lava') b.push({ x, y: top + 0.2, z, w: 1, h: 0.4, d: 4, kind: 'lava', rot: rotAt(u) });
      y = top;
    }
    // Finish the lap so the climb spot is always reachable.
    while (u < 60) {
      u = Math.min(u + Math.min(c.g, 5), 60);
      const [x, z] = pt(u);
      b.push({ x, y: y - 0.5, z, w: c.sz + 0.4, h: 1, d: c.sz + 0.4, kind: 'solid', color: col });
    }
    if (d !== 'tower-easy') b.push({ x: 11, y: y - 0.5, z: 6.2, w: c.sz + 0.4, h: 1, d: c.sz + 0.4, kind: 'solid', color: col });
    // Climb to the next floor through the corner hole.
    const last = f === c.floors - 1;
    const nextTop = base + H;
    if (d === 'tower-easy') {
      b.push({ x: 10.6, y: y - 0.5, z: 10.6, w: 2.4, h: 1, d: 2.4, kind: 'solid', color: col });
      const h = nextTop - y + 1.5;
      b.push({ x: 11.4, y: y + h / 2, z: 11.4, w: 1, h, d: 1, kind: 'truss', color: '#94a3b8' });
    } else {
      b.push({ x: 11, y: y - 0.3, z: 9.4, w: 1.8, h: 0.4, d: 1.8, kind: 'jump' });
    }
    if (last) {
      b.push({ x: 8, y: nextTop - 0.5, z: 8, w: 4, h: 1, d: 4, kind: 'finish' });
    }
  }
  return b;
}

export function blockZ(b: Block, t: number) {
  return b.move ? b.z + Math.sin(t * b.move.speed) * b.move.range : b.z;
}

/** Milliseconds left on a level's cooldown, 0 when it's playable. */
export function cooldownLeft(last: string | undefined, now = Date.now()) {
  return last ? Math.max(0, new Date(last).getTime() + COOLDOWN_MS - now) : 0;
}

export function formatLeft(ms: number) {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
