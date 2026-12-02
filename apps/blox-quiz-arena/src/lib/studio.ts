import { z } from 'zod';
import type { Block } from './obbies';

export const PART_KINDS = ['solid', 'check', 'lava', 'finish', 'water', 'truss', 'wedge', 'spinner', 'speed', 'jump', 'slow', 'vanish', 'button', 'connector', 'seat', 'pickup', 'pad', 'chaser'] as const;
export type PartKind = (typeof PART_KINDS)[number];
export type Part = { id: string; name: string; x: number; y: number; z: number; w: number; h: number; d: number; kind: PartKind; color: string; move?: { range: number; speed: number }; rot?: number; spin?: number; link?: string; verts?: number[]; chase?: number };

export const KIND_INFO: Record<PartKind, { label: string; color: string; icon: string }> = {
  solid: { label: 'Part', color: '#a3a3a3', icon: '🧱' },
  check: { label: 'Checkpoint', color: '#3b82f6', icon: '🟦' },
  lava: { label: 'KillBrick', color: '#ef4444', icon: '🟥' },
  finish: { label: 'Finish', color: '#facc15', icon: '🏁' },
  water: { label: 'Water', color: '#38bdf8', icon: '💧' },
  truss: { label: 'Truss', color: '#94a3b8', icon: '🪜' },
  wedge: { label: 'Wedge', color: '#a3a3a3', icon: '📐' },
  spinner: { label: 'Spinner', color: '#ef4444', icon: '🌀' },
  speed: { label: 'SpeedPad', color: '#22d3ee', icon: '⚡' },
  jump: { label: 'JumpPad', color: '#84cc16', icon: '🦘' },
  slow: { label: 'SlowPad', color: '#a16207', icon: '🐌' },
  vanish: { label: 'Vanishing', color: '#e879f9', icon: '👻' },
  button: { label: 'Button', color: '#f43f5e', icon: '🔴' },
  connector: { label: 'Connector', color: '#fb923c', icon: '🔗' },
  seat: { label: 'Seat', color: '#78350f', icon: '🪑' },
  pickup: { label: 'Pickup', color: '#f59e0b', icon: '📦' },
  pad: { label: 'PlacePad', color: '#14b8a6', icon: '⭕' },
  chaser: { label: 'Chaser', color: '#dc2626', icon: '👹' },
};

const num = z.number().finite();
export const partSchema = z.object({
  id: z.string().max(40), name: z.string().max(40),
  x: num.min(-500).max(500), y: num.min(-50).max(200), z: num.min(-500).max(500),
  w: num.min(0.2).max(200), h: num.min(0.2).max(100), d: num.min(0.2).max(200),
  kind: z.enum(PART_KINDS), color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  move: z.object({ range: num.min(0).max(30), speed: num.min(0).max(5) }).optional(),
  rot: num.min(-50).max(50).optional(), spin: num.min(-10).max(10).optional(), link: z.string().max(12).optional(), chase: num.min(1).max(200).optional(),
  verts: z.array(num.min(-3).max(3)).refine(v => v.length === 24 || v.length === 81).optional(),
});

export function newPart(kind: PartKind, at: { x: number; z: number }, count: number): Part {
  const big = kind === 'spinner' ? { w: 10, h: 0.6, d: 0.6 } : kind === 'button' ? { w: 1.5, h: 0.4, d: 1.5 } : kind === 'seat' ? { w: 1.6, h: 0.8, d: 1.6 } : kind === 'pickup' || kind === 'chaser' ? { w: 1.2, h: 1.2, d: 1.2 } : kind === 'pad' ? { w: 2.5, h: 0.2, d: 2.5 } : ['speed', 'jump', 'slow'].includes(kind) ? { w: 4, h: 0.4, d: 4 } : kind === 'wedge' ? { w: 4, h: 2, d: 4 } : kind === 'water' ? { w: 8, h: 3, d: 8 } : kind === 'truss' ? { w: 1.2, h: 8, d: 1.2 } : kind === 'check' || kind === 'finish' ? { w: 6, h: 1, d: 6 } : { w: 4, h: 1, d: 4 };
  return {
    id: Math.random().toString(36).slice(2, 10), name: `${KIND_INFO[kind].label}${count ? count + 1 : ''}`,
    x: at.x, y: big.h / 2, z: at.z, ...big, kind, color: KIND_INFO[kind].color,
    ...(kind === 'button' || kind === 'connector' ? { link: 'A' } : {}), ...(kind === 'spinner' ? { spin: 1.6 } : {}), ...(kind === 'chaser' ? { chase: 15 } : {}),
  };
}

export const STARTER: Part[] = [
  { id: 'base', name: 'Baseplate', x: 0, y: -0.5, z: 0, w: 16, h: 1, d: 16, kind: 'solid', color: '#4ade80' },
  { id: 'spawn', name: 'SpawnLocation', x: 0, y: 0.25, z: 0, w: 5, h: 0.5, d: 5, kind: 'check', color: '#3b82f6' },
  { id: 'p1', name: 'Part', x: 12, y: 1, z: 0, w: 4, h: 1, d: 4, kind: 'solid', color: '#a3a3a3' },
  { id: 'p2', name: 'Part2', x: 20, y: 2, z: 0, w: 4, h: 1, d: 4, kind: 'solid', color: '#a3a3a3' },
  { id: 'fin', name: 'Finish', x: 29, y: 2.5, z: 0, w: 6, h: 1, d: 6, kind: 'finish', color: '#facc15' },
];

/** Problems that stop a game being published (empty when it's playable). */
export function validateParts(parts: Part[]) {
  const issues: string[] = [];
  if (!parts.some(p => p.kind === 'check')) issues.push('Add a Checkpoint — the first one is where players spawn.');
  if (!parts.some(p => p.kind === 'finish')) issues.push('Add a 🏁 Finish part.');
  return issues;
}

/** Older games were saved as a 2D grid of cells; convert them to parts. */
type LegacyCell = { gx: number; gz: number; level: number; kind: 'solid' | 'check' | 'lava' | 'finish'; color?: string };
export function parseParts(json: string | undefined): Part[] {
  if (!json) return [];
  try {
    const raw = JSON.parse(json);
    if (raw && Array.isArray(raw.parts)) return raw.parts as Part[];
    if (Array.isArray(raw)) {
      return (raw as LegacyCell[]).map((c, i) => ({
        id: `c${i}`, name: KIND_INFO[c.kind].label, x: c.gx * 2, y: c.level - 0.5, z: (c.gz - 8) * 2, w: 2, h: 1, d: 2,
        kind: c.kind, color: c.color ?? KIND_INFO[c.kind].color,
      }));
    }
  } catch { /* ignore */ }
  return [];
}

/** Blocks for World3D — the first SpawnLocation goes first so players spawn on it. */
export function partsToBlocks(parts: Part[]): Block[] {
  const spawn = parts.findIndex(p => p.kind === 'check');
  const ordered = spawn > 0 ? [parts[spawn], ...parts.filter((_, i) => i !== spawn)] : parts;
  return ordered.map(p => ({ ...p }));
}
