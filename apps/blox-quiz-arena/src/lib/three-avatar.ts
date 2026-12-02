import * as THREE from 'three';
import { bodySpace, paintDesign, paintFace, type Avatar, type Design } from './catalog';
import { partMesh } from './accessory3d';

export type AnimState = 'idle' | 'walk' | 'run' | 'jump' | 'fall' | 'swim' | 'climb' | 'fly' | 'sit';
export type Rig = { root: THREE.Group; body: THREE.Group; armL: THREE.Group; armR: THREE.Group; legL: THREE.Group; legR: THREE.Group; head: THREE.Group };

function emojiTexture(text: string, size = 128) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.font = `${size * 0.8}px serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, size / 2, size / 2 + size * 0.05);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function faceTexture(a: Avatar) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  paintFace(c.getContext('2d')!, a.faceDesign!, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function designMaterials(d: Design, decalFront: boolean, withPaint = true) {
  const make = (decal: boolean, paint = false) => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d')!;
    paintDesign(ctx, d, 128, 128, decal);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.magFilter = THREE.NearestFilter;
    if (paint && d.paint) {
      const img = new Image();
      img.onload = () => { ctx.imageSmoothingEnabled = false; ctx.drawImage(img, 0, 0, 128, 128); t.needsUpdate = true; };
      img.src = d.paint;
    }
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 });
  };
  const plain = make(false);
  // Box faces: +x, -x, +y, -y, +z (front), -z
  return [plain, plain, plain, plain, decalFront || (withPaint && d.paint) ? make(decalFront, withPaint) : plain, plain];
}

const mat = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.75 });

/** A limb hanging from a pivot (shoulder / hip) so it can swing. */
function limb(w: number, h: number, d: number, material: THREE.Material | THREE.Material[], px: number, py: number) {
  const pivot = new THREE.Group();
  pivot.position.set(px, py, 0);
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.y = -h / 2;
  m.castShadow = true;
  pivot.add(m);
  return pivot;
}

/** Classic R6-style blocky character, feet at y=0, facing +z. */
export function makeRig(a: Avatar): Rig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = 1.2;
  root.add(body);
  const shirt = a.shirtDesign ? designMaterials(a.shirtDesign, true) : mat(a.shirt);
  const sleeve = a.shirtDesign ? designMaterials(a.shirtDesign, false, false) : mat(a.skin);
  const pants = a.pantsDesign ? designMaterials(a.pantsDesign, false) : mat(a.pants);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.4), shirt);
  torso.castShadow = true;
  body.add(torso);
  const armL = limb(0.38, 0.8, 0.38, sleeve, -0.6, 0.4);
  const armR = limb(0.38, 0.8, 0.38, sleeve, 0.6, 0.4);
  const legL = limb(0.39, 0.8, 0.39, pants, -0.2, -0.4);
  const legR = limb(0.39, 0.8, 0.39, pants, 0.2, -0.4);
  body.add(armL, armR, legL, legR);

  const head = new THREE.Group();
  head.position.y = 0.7;
  const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.6, 0.62), mat(a.skin));
  headMesh.castShadow = true;
  head.add(headMesh);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshBasicMaterial({ map: a.faceDesign ? faceTexture(a) : emojiTexture(a.face), transparent: true }));
  face.position.z = 0.32;
  head.add(face);
  if (a.hat) {
    const hat = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTexture(a.hat), transparent: true }));
    hat.scale.set(0.75, 0.75, 0.75);
    hat.position.y = 0.55;
    head.add(hat);
  }
  body.add(head);
  const holders = { head, torso: body, armL, armR, legL, legR };
  for (const p of a.accessory?.parts ?? []) {
    const holder = holders[p.bone ?? 'head'];
    const m = partMesh(p);
    const [x, y, z] = bodySpace(p);
    const o = holder === body ? new THREE.Vector3() : holder.position;
    m.position.set(x - o.x, y - o.y, z - o.z);
    holder.add(m);
  }
  return { root, body, armL, armR, legL, legR, head };
}

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** Poses the rig for this frame, blending smoothly toward the target pose. */
export function animateRig(r: Rig, state: AnimState, t: number) {
  let aL = 0, aR = 0, lL = 0, lR = 0, tilt = 0, aLz = 0, aRz = 0, bob = 0;
  const s = (f: number, o = 0) => Math.sin(t * f + o);
  switch (state) {
    case 'idle': aL = s(2) * 0.05; aR = -aL; bob = s(2) * 0.02; break;
    case 'walk': aL = s(9) * 0.7; aR = -aL; lL = -aL; lR = aL; bob = Math.abs(s(9)) * 0.05; break;
    case 'run': aL = s(13) * 1.2; aR = -aL; lL = -aL * 0.9; lR = aL * 0.9; tilt = 0.15; bob = Math.abs(s(13)) * 0.09; break;
    case 'jump': aL = aR = Math.PI; lL = 0.25; lR = -0.25; break;
    case 'fall': aL = aR = Math.PI * 0.85; aLz = -0.3; aRz = 0.3; lL = 0.4; lR = -0.1; break;
    case 'swim': tilt = 1.25; aL = Math.PI + s(5) * 1.4; aR = Math.PI - s(5) * 1.4; lL = s(10) * 0.4; lR = -lL; break;
    case 'climb': aL = Math.PI * 0.75 + s(8) * 0.5; aR = Math.PI * 0.75 - s(8) * 0.5; lL = -0.6 + s(8) * 0.5; lR = -0.6 - s(8) * 0.5; break;
    case 'sit': aL = aR = 0.5; lL = lR = Math.PI / 2; bob = -0.4; break;
    case 'fly': tilt = 0.5; aL = aR = 0.2; aLz = -1.2; aRz = 1.2; lL = 0.2; lR = 0.1; bob = s(3) * 0.05; break;
  }
  const k = 0.3;
  // Negative x rotation swings a limb forward/up (character faces +z).
  r.armL.rotation.x = lerp(r.armL.rotation.x, -aL, k);
  r.armR.rotation.x = lerp(r.armR.rotation.x, -aR, k);
  r.armL.rotation.z = lerp(r.armL.rotation.z, aLz, k);
  r.armR.rotation.z = lerp(r.armR.rotation.z, aRz, k);
  r.legL.rotation.x = lerp(r.legL.rotation.x, -lL, k);
  r.legR.rotation.x = lerp(r.legR.rotation.x, -lR, k);
  r.body.rotation.x = lerp(r.body.rotation.x, tilt, k * 0.6);
  r.body.position.y = lerp(r.body.position.y, 1.2 + bob, k);
}

/** Text sprite: a name tag or a chat bubble. */
export function makeLabel(text: string, bubble = false) {
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d')!;
  const font = `bold ${bubble ? 30 : 34}px Nunito, sans-serif`;
  ctx.font = font;
  const lines = bubble ? wrap(ctx, text, 380) : [text];
  const w = Math.max(...lines.map(l => ctx.measureText(l).width)) + 36;
  const lh = 38;
  c.width = w;
  c.height = lines.length * lh + 24 + (bubble ? 16 : 0);
  ctx.font = font;
  ctx.fillStyle = bubble ? 'rgba(255,255,255,0.95)' : 'rgba(15,23,42,0.6)';
  ctx.beginPath();
  ctx.roundRect(0, 0, w, lines.length * lh + 24, 18);
  if (bubble) { ctx.moveTo(w / 2 - 12, lines.length * lh + 24); ctx.lineTo(w / 2, c.height); ctx.lineTo(w / 2 + 12, lines.length * lh + 24); }
  ctx.fill();
  ctx.fillStyle = bubble ? '#0f172a' : '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  lines.forEach((l, i) => ctx.fillText(l, w / 2, 12 + lh / 2 + i * lh));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  const scale = 0.0085;
  s.scale.set(c.width * scale, c.height * scale, 1);
  s.renderOrder = 10;
  return s;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number) {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > max && line) { out.push(line); line = word; } else line = next;
  }
  out.push(line);
  return out.slice(0, 4);
}

export function disposeTree(o: THREE.Object3D) {
  o.traverse(n => {
    const m = n as THREE.Mesh;
    m.geometry?.dispose();
    const mats = ([] as (THREE.Material & { map?: THREE.Texture })[]).concat((m.material as never) ?? []);
    for (const x of mats) { x.map?.dispose(); x.dispose?.(); }
  });
}
