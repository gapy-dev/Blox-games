export type Pattern = 'none' | 'stripes' | 'dots' | 'checker' | 'split' | 'zigzag';
export type Design = { color: string; pattern: Pattern; patternColor: string; decal: string; /** Brush strokes: transparent PNG data URL. */ paint?: string };
export type Avatar = {
  skin: string; shirt: string; pants: string; hat: string; face: string;
  shirtDesignId?: string; shirtDesign?: Design; pantsDesignId?: string; pantsDesign?: Design;
  faceDesignId?: string; faceDesign?: FaceDesign; accessoryId?: string; accessory?: Accessory;
  /** All worn accessory ids (their parts are merged into `accessory`). */
  accessoryIds?: string[];
};
export const wornAccessories = (a: Avatar) => a.accessoryIds ?? (a.accessoryId ? [a.accessoryId] : []);

export const EYES = ['dots', 'happy', 'angry', 'sleepy', 'wide', 'shades'] as const;
export const MOUTHS = ['smile', 'grin', 'open', 'flat', 'frown', 'tongue'] as const;
export type FaceDesign = { eyes: (typeof EYES)[number]; mouth: (typeof MOUTHS)[number]; color: string; cheeks: boolean };

export const SHAPES = ['cube', 'sphere', 'cylinder', 'cone', 'torus'] as const;
export const BONES = ['head', 'torso', 'armL', 'armR', 'legL', 'legR'] as const;
export type Bone = (typeof BONES)[number];
export type AccPart = {
  id: string; name: string; shape: (typeof SHAPES)[number]; color: string; x: number; y: number; z: number; sx: number; sy: number; sz: number; rx: number; ry: number; rz: number;
  /** Body part it follows. Without one (older items) the position is relative to the head. */
  bone?: Bone; verts?: number[];
};
/** Center of each body part, measured from the torso center. */
export const BONE_CENTER: Record<Bone, [number, number, number]> = {
  head: [0, 0.7, 0], torso: [0, 0, 0], armL: [-0.6, 0, 0], armR: [0.6, 0, 0], legL: [-0.2, -0.8, 0], legR: [0.2, -0.8, 0],
};
/** A part's position measured from the torso center. */
export const bodySpace = (p: AccPart): [number, number, number] => (p.bone ? [p.x, p.y, p.z] : [p.x, p.y + 0.7, p.z]);
/** The body part closest to a torso-space point. */
export function nearestBone(x: number, y: number, z: number): Bone {
  if (y > 0.4) return 'head';
  if (y < -0.4) return x < 0 ? 'legL' : 'legR';
  if (x < -0.42) return 'armL';
  if (x > 0.42) return 'armR';
  void z;
  return 'torso';
}
/** Full-body accessory: parts positioned from the torso center (or the head, for older items). */
export type Accessory = { parts: AccPart[] };

/** Draws a custom face on a transparent square canvas. */
export function paintFace(ctx: CanvasRenderingContext2D, f: FaceDesign, s: number) {
  ctx.clearRect(0, 0, s, s);
  ctx.fillStyle = ctx.strokeStyle = f.color;
  ctx.lineWidth = s * 0.06;
  ctx.lineCap = 'round';
  const ey = s * 0.38, ex = [s * 0.32, s * 0.68];
  for (const [i, x] of ex.entries()) {
    ctx.beginPath();
    if (f.eyes === 'dots') { ctx.arc(x, ey, s * 0.06, 0, 7); ctx.fill(); }
    if (f.eyes === 'wide') { ctx.arc(x, ey, s * 0.1, 0, 7); ctx.fill(); ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x + s * 0.03, ey - s * 0.03, s * 0.035, 0, 7); ctx.fill(); ctx.fillStyle = f.color; }
    if (f.eyes === 'happy') { ctx.arc(x, ey + s * 0.03, s * 0.07, Math.PI, 0); ctx.stroke(); }
    if (f.eyes === 'sleepy') { ctx.moveTo(x - s * 0.08, ey); ctx.lineTo(x + s * 0.08, ey); ctx.stroke(); }
    if (f.eyes === 'angry') { ctx.arc(x, ey + s * 0.02, s * 0.05, 0, 7); ctx.fill(); ctx.beginPath(); const d = i ? -1 : 1; ctx.moveTo(x - s * 0.09 * d, ey - s * 0.12); ctx.lineTo(x + s * 0.07 * d, ey - s * 0.05); ctx.stroke(); }
    if (f.eyes === 'shades') { ctx.fillRect(x - s * 0.12, ey - s * 0.07, s * 0.24, s * 0.13); if (!i) ctx.fillRect(x, ey - s * 0.04, s * 0.36, s * 0.03); }
  }
  if (f.cheeks) { ctx.fillStyle = 'rgba(244,114,182,0.55)'; for (const x of ex) { ctx.beginPath(); ctx.arc(x - (x < s / 2 ? s * 0.07 : -s * 0.07), s * 0.56, s * 0.06, 0, 7); ctx.fill(); } ctx.fillStyle = f.color; }
  const my = s * 0.68;
  ctx.beginPath();
  if (f.mouth === 'smile') { ctx.arc(s / 2, my - s * 0.08, s * 0.16, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke(); }
  if (f.mouth === 'grin') { ctx.moveTo(s * 0.3, my - s * 0.04); ctx.quadraticCurveTo(s / 2, my + s * 0.2, s * 0.7, my - s * 0.04); ctx.closePath(); ctx.fill(); }
  if (f.mouth === 'open') { ctx.ellipse(s / 2, my, s * 0.08, s * 0.1, 0, 0, 7); ctx.fill(); }
  if (f.mouth === 'flat') { ctx.moveTo(s * 0.38, my); ctx.lineTo(s * 0.62, my); ctx.stroke(); }
  if (f.mouth === 'frown') { ctx.arc(s / 2, my + s * 0.12, s * 0.13, 1.2 * Math.PI, 1.8 * Math.PI); ctx.stroke(); }
  if (f.mouth === 'tongue') { ctx.arc(s / 2, my - s * 0.08, s * 0.16, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke(); ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.ellipse(s * 0.55, my + s * 0.08, s * 0.05, s * 0.07, 0, 0, 7); ctx.fill(); }
}

export const PATTERNS: Pattern[] = ['none', 'stripes', 'dots', 'checker', 'split', 'zigzag'];

/** CSS background for a clothing design (2D previews). */
export function designCss(d: Design): string {
  const base = patternCss(d);
  return d.paint ? `url("${d.paint}") center/100% 100% no-repeat, ${base}` : base;
}

function patternCss(d: Design): string {
  const p = d.patternColor;
  switch (d.pattern) {
    case 'stripes': return `repeating-linear-gradient(0deg, ${d.color} 0 6px, ${p} 6px 12px)`;
    case 'dots': return `radial-gradient(${p} 22%, transparent 24%) 0 0/10px 10px, ${d.color}`;
    case 'checker': return `conic-gradient(${p} 25%, ${d.color} 0 50%, ${p} 0 75%, ${d.color} 0) 0 0/14px 14px`;
    case 'split': return `linear-gradient(90deg, ${d.color} 50%, ${p} 50%)`;
    case 'zigzag': return `linear-gradient(135deg, ${p} 25%, transparent 25%) -6px 0/12px 12px, linear-gradient(225deg, ${p} 25%, transparent 25%) -6px 0/12px 12px, ${d.color}`;
    default: return d.color;
  }
}

/** Paints a clothing design onto a canvas (3D textures). */
export function paintDesign(ctx: CanvasRenderingContext2D, d: Design, w: number, h: number, withDecal: boolean) {
  ctx.fillStyle = d.color;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = d.patternColor;
  const u = w / 8;
  if (d.pattern === 'stripes') for (let y = 0; y < h; y += u * 2) ctx.fillRect(0, y, w, u);
  if (d.pattern === 'dots') for (let y = u / 2; y < h; y += u * 1.5) for (let x = u / 2; x < w; x += u * 1.5) { ctx.beginPath(); ctx.arc(x, y, u / 3, 0, 7); ctx.fill(); }
  if (d.pattern === 'checker') for (let y = 0; y < h; y += u) for (let x = (y / u) % 2 ? u : 0; x < w; x += u * 2) ctx.fillRect(x, y, u, u);
  if (d.pattern === 'split') ctx.fillRect(w / 2, 0, w / 2, h);
  if (d.pattern === 'zigzag') { ctx.lineWidth = u / 2; ctx.strokeStyle = d.patternColor; for (let y = u; y < h; y += u * 2) { ctx.beginPath(); for (let x = 0; x <= w; x += u) ctx.lineTo(x, y + ((x / u) % 2 ? u / 2 : -u / 2)); ctx.stroke(); } }
  if (withDecal && d.decal) { ctx.font = `${w * 0.5}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(d.decal, w / 2, h / 2); }
}

export type ShopItem = {
  id: string;
  name: string;
  slot: 'skin' | 'shirt' | 'pants' | 'hat' | 'face';
  value: string;
  price: number;
};

export const DEFAULT_AVATAR: Avatar = {
  skin: '#f5c542',
  shirt: '#2f80ed',
  pants: '#27ae60',
  hat: '',
  face: '🙂',
};

export const SHOP: ShopItem[] = [
  { id: 'skin-yellow', name: 'Classic Yellow', slot: 'skin', value: '#f5c542', price: 0 },
  { id: 'skin-tan', name: 'Tan', slot: 'skin', value: '#d9a066', price: 0 },
  { id: 'skin-brown', name: 'Brown', slot: 'skin', value: '#8d5524', price: 0 },
  { id: 'skin-alien', name: 'Alien Green', slot: 'skin', value: '#7ee081', price: 150 },
  { id: 'shirt-blue', name: 'Blue Shirt', slot: 'shirt', value: '#2f80ed', price: 0 },
  { id: 'shirt-red', name: 'Red Shirt', slot: 'shirt', value: '#eb5757', price: 30 },
  { id: 'shirt-purple', name: 'Purple Shirt', slot: 'shirt', value: '#9b51e0', price: 30 },
  { id: 'shirt-black', name: 'Shadow Shirt', slot: 'shirt', value: '#1f2937', price: 80 },
  { id: 'shirt-gold', name: 'Golden Shirt', slot: 'shirt', value: '#f2c94c', price: 300 },
  { id: 'pants-green', name: 'Green Pants', slot: 'pants', value: '#27ae60', price: 0 },
  { id: 'pants-navy', name: 'Navy Pants', slot: 'pants', value: '#1e3a8a', price: 20 },
  { id: 'pants-white', name: 'White Pants', slot: 'pants', value: '#e5e7eb', price: 60 },
  { id: 'face-smile', name: 'Smile', slot: 'face', value: '🙂', price: 0 },
  { id: 'face-cool', name: 'Cool Shades', slot: 'face', value: '😎', price: 60 },
  { id: 'face-wink', name: 'Wink', slot: 'face', value: '😉', price: 40 },
  { id: 'face-robot', name: 'Robot', slot: 'face', value: '🤖', price: 200 },
  { id: 'hat-none', name: 'No Hat', slot: 'hat', value: '', price: 0 },
  { id: 'hat-cap', name: 'Baseball Cap', slot: 'hat', value: '🧢', price: 50 },
  { id: 'hat-tophat', name: 'Top Hat', slot: 'hat', value: '🎩', price: 120 },
  { id: 'hat-wizard', name: 'Wizard Hat', slot: 'hat', value: '🧙', price: 250 },
  { id: 'hat-crown', name: 'Royal Crown', slot: 'hat', value: '👑', price: 500 },
  { id: 'skin-blue', name: 'Frost Blue', slot: 'skin', value: '#7dd3fc', price: 120 },
  { id: 'skin-pink', name: 'Bubblegum', slot: 'skin', value: '#f9a8d4', price: 120 },
  { id: 'skin-zombie', name: 'Zombie', slot: 'skin', value: '#84a98c', price: 220 },
  { id: 'skin-ghost', name: 'Ghost White', slot: 'skin', value: '#f8fafc', price: 350 },
  { id: 'skin-lava', name: 'Lava', slot: 'skin', value: '#f97316', price: 600 },
  { id: 'shirt-orange', name: 'Orange Hoodie', slot: 'shirt', value: '#fb923c', price: 40 },
  { id: 'shirt-pink', name: 'Pink Tee', slot: 'shirt', value: '#ec4899', price: 40 },
  { id: 'shirt-teal', name: 'Teal Jersey', slot: 'shirt', value: '#14b8a6', price: 60 },
  { id: 'shirt-lime', name: 'Neon Lime', slot: 'shirt', value: '#a3e635', price: 120 },
  { id: 'shirt-diamond', name: 'Diamond Armor', slot: 'shirt', value: '#67e8f9', price: 800 },
  { id: 'pants-black', name: 'Black Jeans', slot: 'pants', value: '#111827', price: 30 },
  { id: 'pants-red', name: 'Red Shorts', slot: 'pants', value: '#dc2626', price: 40 },
  { id: 'pants-purple', name: 'Purple Pants', slot: 'pants', value: '#7c3aed', price: 60 },
  { id: 'pants-gold', name: 'Golden Pants', slot: 'pants', value: '#eab308', price: 400 },
  { id: 'face-laugh', name: 'LOL', slot: 'face', value: '😂', price: 50 },
  { id: 'face-angry', name: 'Angry', slot: 'face', value: '😠', price: 50 },
  { id: 'face-nerd', name: 'Nerd', slot: 'face', value: '🤓', price: 80 },
  { id: 'face-skull', name: 'Skull', slot: 'face', value: '💀', price: 300 },
  { id: 'face-alien', name: 'Alien', slot: 'face', value: '👽', price: 400 },
  { id: 'face-clown', name: 'Clown', slot: 'face', value: '🤡', price: 150 },
  { id: 'hat-party', name: 'Party Hat', slot: 'hat', value: '🥳', price: 80 },
  { id: 'hat-helmet', name: 'Hard Hat', slot: 'hat', value: '⛑️', price: 100 },
  { id: 'hat-grad', name: 'Grad Cap', slot: 'hat', value: '🎓', price: 150 },
  { id: 'hat-cowboy', name: 'Cowboy Hat', slot: 'hat', value: '🤠', price: 180 },
  { id: 'hat-halo', name: 'Halo', slot: 'hat', value: '😇', price: 450 },
  { id: 'hat-fire', name: 'Fire Head', slot: 'hat', value: '🔥', price: 700 },
  { id: 'hat-dominus', name: 'Dark Dominus', slot: 'hat', value: '🦇', price: 1500 },
  { id: 'hat-rainbow', name: 'Rainbow Aura', slot: 'hat', value: '🌈', price: 2500 },
];

export const FREE_ITEMS = SHOP.filter(i => i.price === 0).map(i => i.id);

export function parseJson<T>(raw: string | undefined | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/** Shop item ids that make up an avatar's current outfit. */
export function outfitItemIds(a: Avatar) {
  return (['skin', 'shirt', 'pants', 'hat', 'face'] as const)
    .map(slot => SHOP.find(i => i.slot === slot && i.value === a[slot])?.id)
    .filter((x): x is string => !!x);
}
