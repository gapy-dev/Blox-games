import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { Avatar } from '../lib/catalog';
import { blockRot, blockZ, JAIL, vanished, type Block, type Difficulty, type Room } from '../lib/obbies';
import { toLocal, toWorld, unitWedge } from '../lib/blocks3d';
import { deform, latticeBox } from '../lib/vertexEdit';
import { syncPresence } from '../lib/game.functions';
import { getSettings } from '../lib/settings';
import { animateRig, disposeTree, makeLabel, makeRig, type AnimState, type Rig } from '../lib/three-avatar';

export type Controls = { forward: boolean; back: boolean; left: boolean; right: boolean; jump: boolean };
export type ModStatus = { jailedUntil: number | null; bannedUntil: number | null };
type Props = {
  blocks: Block[]; room: Room; avatar: Avatar; name: string; runId: number; controls: React.MutableRefObject<Controls>;
  fly?: boolean;
  onFinish?: () => void; onDeath?: (n: number) => void; onPortal?: (d: Difficulty) => void; onStatus?: (s: ModStatus) => void;
};

const WALK = 7, RUN = 12, SWIM = 5, FLY = 18, JUMP = 9, GRAV = 24, HALF = 0.35, KILL_Y = -15, STEP = 0.45, HEIGHT = 2;
const KEYS: Record<string, keyof Controls> = { w: 'forward', arrowup: 'forward', s: 'back', arrowdown: 'back', a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right', ' ': 'jump' };
const COLORS: Record<Block['kind'], string> = { solid: '#64748b', check: '#3b82f6', finish: '#facc15', lava: '#ef4444', portal: '#a855f7', deco: '#94a3b8', water: '#38bdf8', truss: '#94a3b8',
  spinner: '#ef4444', wedge: '#94a3b8', speed: '#22d3ee', jump: '#84cc16', slow: '#a16207', vanish: '#e879f9', button: '#f43f5e', connector: '#fb923c', seat: '#78350f', pickup: '#f59e0b', pad: '#14b8a6', chaser: '#dc2626' };

type Remote = { rig: Rig; bubble: THREE.Sprite | null; chat: string | null; target: THREE.Vector3; prev: THREE.Vector3; vel: THREE.Vector3; facing: number };

function blockMesh(b: Block) {
  const color = b.color ?? COLORS[b.kind];
  const material = new THREE.MeshStandardMaterial({
    color,
    emissive: ['lava', 'chaser', 'portal', 'spinner', 'speed', 'jump', 'button', 'pad'].includes(b.kind) ? color : '#000',
    emissiveIntensity: b.kind === 'lava' || b.kind === 'spinner' ? 0.6 : 0.3,
    transparent: b.kind === 'water' || b.kind === 'connector' || b.kind === 'vanish',
    opacity: b.kind === 'water' ? 0.55 : 1,
    wireframe: b.kind === 'truss',
  });
  const geo = b.kind === 'truss' ? new THREE.BoxGeometry(b.w, b.h, b.d, 1, Math.max(1, Math.round(b.h * 1.5)), 1)
    : b.verts ? (b.kind === 'wedge' ? unitWedge().clone() : latticeBox())
    : b.kind === 'wedge' ? unitWedge().clone().scale(b.w, b.h, b.d) : new THREE.BoxGeometry(b.w, b.h, b.d);
  const m = new THREE.Mesh(geo, material);
  if (b.verts && b.kind !== 'truss') { deform(geo, b.verts); m.scale.set(b.w, b.h, b.d); }
  m.position.set(b.x, b.y, b.z);
  m.rotation.y = b.rot ?? 0;
  m.receiveShadow = b.kind !== 'water';
  m.castShadow = b.kind !== 'water' && b.kind !== 'truss';
  return m;
}

const local = (p: THREE.Vector3, b: Block, z: number, t: number) => toLocal(p.x - b.x, p.z - z, blockRot(b, t));
const inside = (p: THREE.Vector3, b: Block, z: number, pad = 0, t = 0) => {
  const [lx, lz] = local(p, b, z, t);
  return Math.abs(lx) < b.w / 2 + pad && Math.abs(lz) < b.d / 2 + pad;
};
const PASS = new Set(['deco', 'water', 'lava', 'spinner', 'wedge', 'pickup', 'chaser']);

export function World3D(props: Props) {
  const host = useRef<HTMLDivElement>(null);
  const cbs = useRef(props);
  cbs.current = props;
  const { blocks, room, avatar, name, runId, controls } = props;
  const [hint, setHint] = useState<string | null>(null);
  const [here, setHere] = useState<string[]>([]);
  const action = useRef<() => void>(() => {});

  useEffect(() => {
    const el = host.current!;
    const gfx = getSettings().graphics;
    const renderer = new THREE.WebGLRenderer({ antialias: gfx !== 'low', powerPreference: gfx === 'low' ? 'low-power' : 'high-performance' });
    renderer.setPixelRatio(gfx === 'low' ? 0.75 : gfx === 'normal' ? Math.min(devicePixelRatio, 1.5) : Math.min(devicePixelRatio, 2));
    renderer.shadowMap.enabled = gfx !== 'low';
    if (gfx === 'high') renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#7dd3fc');
    scene.fog = new THREE.Fog('#7dd3fc', gfx === 'low' ? 25 : 40, gfx === 'low' ? 70 : gfx === 'high' ? 160 : 110);
    const camera = new THREE.PerspectiveCamera(65, 1, 0.1, 300);
    scene.add(new THREE.HemisphereLight('#ffffff', '#64748b', 1.6));
    const sun = new THREE.DirectionalLight('#ffffff', 1.6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(gfx === 'high' ? 4096 : 1024, gfx === 'high' ? 4096 : 1024);
    Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40 });
    scene.add(sun, sun.target);

    const meshes = blocks.map(b => { const m = blockMesh(b); scene.add(m); return m; });
    blocks.filter(b => b.kind === 'portal' && b.name).forEach(b => {
      const l = makeLabel(b.name!);
      l.position.set(b.x, b.y + 5.4, b.z);
      scene.add(l);
    });
    // Pickups: carry with F, drop anywhere or place on a pad.
    const pickups = blocks.map((b, i) => (b.kind === 'pickup' ? i : -1)).filter(i => i >= 0);
    const pads = blocks.filter(b => b.kind === 'pad');
    const held = new Map<number, THREE.Vector3>(pickups.map(i => [i, new THREE.Vector3(blocks[i].x, blocks[i].y, blocks[i].z)]));
    let carrying: number | null = null;
    let lastHint: string | null = null;
    const near = (p: THREE.Vector3, x: number, y: number, z: number, r = 2.6) => Math.hypot(p.x - x, p.z - z) < r && Math.abs(p.y + 1 - y) < 2.5;
    const padAt = () => pads.find(pd => near(s.pos, pd.x, pd.y, pd.z, Math.max(pd.w, pd.d) / 2 + 1.2));
    const pickupAt = () => pickups.find(i => i !== carrying && near(s.pos, held.get(i)!.x, held.get(i)!.y, held.get(i)!.z));
    const padFilled = (pd: Block) => pickups.some(i => i !== carrying && Math.hypot(held.get(i)!.x - pd.x, held.get(i)!.z - pd.z) < 0.3);
    action.current = () => {
      if (carrying !== null) {
        const pd = padAt();
        const b = blocks[carrying];
        if (pd && !padFilled(pd)) held.get(carrying)!.set(pd.x, pd.y + pd.h / 2 + b.h / 2, pd.z);
        else held.get(carrying)!.set(s.pos.x + Math.sin(s.facing) * 1.2, s.pos.y + b.h / 2, s.pos.z + Math.cos(s.facing) * 1.2);
        carrying = null;
      } else {
        const i = pickupAt();
        if (i !== undefined) carrying = i;
      }
    };
    // Chasers: follow the player within their range of home, kill on touch.
    const chasers = blocks.map((b, i) => (b.kind === 'chaser' ? i : -1)).filter(i => i >= 0);
    const chasePos = new Map<number, THREE.Vector3>(chasers.map(i => [i, new THREE.Vector3(blocks[i].x, blocks[i].y, blocks[i].z)]));
    const waters = blocks.filter(b => b.kind === 'water');
    const trusses = blocks.filter(b => b.kind === 'truss');
    const solids = blocks.filter(b => !PASS.has(b.kind));
    const active: Record<string, number> = {};
    const linkOn = (b: Block, t: number) => (active[b.link ?? 'A'] ?? -1) > t;
    const gone = (b: Block, t: number) => vanished(b, t) || (b.kind === 'connector' && !linkOn(b, t));

    const me = makeRig(avatar);
    const myTag = makeLabel(name);
    myTag.position.y = 3;
    me.root.add(myTag);
    scene.add(me.root);
    let myBubble: THREE.Sprite | null = null, myChat: string | null = null;

    const spawn = blocks[0];
    const s = {
      pos: new THREE.Vector3(spawn.x, spawn.y + spawn.h / 2, spawn.z), vy: 0, ground: false, stand: null as Block | null,
      facing: 0, deaths: 0, done: false, portalCooldown: 0, anim: 'idle' as AnimState, boost: 0, slow: 0, seated: false,
    };
    let check = s.pos.clone();
    let yaw = room === 'hub' ? Math.PI / 2 : Math.PI, pitch = 0.35;
    let status: ModStatus = { jailedUntil: null, bannedUntil: null };
    const remotes = new Map<string, Remote>();

    const setBubble = (holder: THREE.Object3D, current: THREE.Sprite | null, text: string | null) => {
      if (current) { holder.remove(current); disposeTree(current); }
      if (!text) return null;
      const b = makeLabel(text, true);
      b.position.y = 3.4 + b.scale.y / 2;
      holder.add(b);
      return b;
    };

    // Camera: click to lock the mouse (Esc releases), drag on touch, Q/E to turn, wheel to zoom.
    const canvasEl = renderer.domElement;
    let drag: { x: number; y: number } | null = null;
    let dist = 9;
    const look = (dx: number, dy: number) => {
      const sens = getSettings().sensitivity;
      yaw += dx * 0.005 * sens;
      pitch = Math.max(-0.3, Math.min(1.3, pitch + dy * 0.004 * sens));
    };
    const down = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && document.pointerLockElement !== canvasEl) canvasEl.requestPointerLock?.();
      drag = { x: e.clientX, y: e.clientY };
    };
    const move = (e: PointerEvent) => {
      if (document.pointerLockElement === canvasEl) return look(e.movementX, e.movementY);
      if (!drag) return;
      look(e.clientX - drag.x, e.clientY - drag.y);
      drag = { x: e.clientX, y: e.clientY };
    };
    const up = () => { drag = null; };
    const wheel = (e: WheelEvent) => { e.preventDefault(); dist = Math.max(4, Math.min(20, dist + e.deltaY * 0.01)); };
    canvasEl.addEventListener('pointerdown', down);
    canvasEl.addEventListener('wheel', wheel, { passive: false });
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);

    const keys: Partial<Controls> & { turnL?: boolean; turnR?: boolean; run?: boolean; descend?: boolean } = {};
    const key = (v: boolean) => (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'INPUT' || (e.target as HTMLElement).tagName === 'TEXTAREA') return;
      const k = e.key.toLowerCase();
      if (k === 'q') keys.turnL = v;
      if (k === 'e') keys.turnR = v;
      if (k === 'shift') keys.run = v;
      if (k === 'c' || k === 'control') keys.descend = v;
      if (k === 'f' && v && !e.repeat) action.current();
      const c = KEYS[k];
      if (!c) return;
      e.preventDefault();
      keys[c] = v;
    };
    const kd = key(true), ku = key(false);
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = el;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    const die = () => { s.pos.copy(check); s.vy = 0; s.deaths++; cbs.current.onDeath?.(s.deaths); };
    const jailed = () => !!status.jailedUntil && status.jailedUntil > Date.now();
    const waterAt = (p: THREE.Vector3, t: number) => waters.find(w => inside(p, w, blockZ(w, t)) && p.y + 1 < w.y + w.h / 2 && p.y + 1 > w.y - w.h / 2);
    const trussAt = (p: THREE.Vector3, t: number) => trusses.find(b => inside(p, b, blockZ(b, t), HALF + 0.2) && p.y >= b.y - b.h / 2 - 0.1 && p.y < b.y + b.h / 2);

    // Presence sync.
    let alive = true;
    const sync = async () => {
      try {
        const res = await syncPresence({ data: { room, x: s.pos.x, y: s.pos.y, z: s.pos.z, facing: s.facing } });
        if (!alive) return;
        const wasJailed = jailed();
        status = res.status;
        cbs.current.onStatus?.(status);
        if (status.bannedUntil && status.bannedUntil > Date.now()) { window.location.reload(); return; }
        if (jailed() && !wasJailed) {
          if (room !== 'hub') { window.location.href = '/hub'; return; }
          s.pos.set(JAIL.x, 0.3, JAIL.z); s.vy = 0;
        }
        if (res.me !== myChat) { myChat = res.me; myBubble = setBubble(me.root, myBubble, myChat); }
        const seen = new Set<string>();
        for (const p of res.players) {
          seen.add(p.id);
          let r = remotes.get(p.id);
          if (!r) {
            const rig = makeRig(p.avatar);
            const tag = makeLabel(p.name);
            tag.position.y = 3;
            rig.root.add(tag);
            rig.root.position.set(p.x, p.y, p.z);
            scene.add(rig.root);
            r = { rig, bubble: null, chat: null, target: new THREE.Vector3(p.x, p.y, p.z), prev: new THREE.Vector3(p.x, p.y, p.z), vel: new THREE.Vector3(), facing: 0 };
            remotes.set(p.id, r);
          }
          r.prev.copy(r.target);
          r.target.set(p.x, p.y, p.z);
          r.vel.subVectors(r.target, r.prev).divideScalar(0.7);
          r.facing = p.facing;
          if (p.chat !== r.chat) { r.chat = p.chat; r.bubble = setBubble(r.rig.root, r.bubble, p.chat); }
        }
        setHere(res.players.map(p => p.name));
        for (const [id, r] of remotes) if (!seen.has(id)) { scene.remove(r.rig.root); disposeTree(r.rig.root); remotes.delete(id); }
      } catch { /* retry next tick */ }
    };
    sync();
    const syncId = setInterval(sync, 700);

    const remoteAnim = (r: Remote, t: number): AnimState => {
      const p = r.rig.root.position;
      if (waterAt(p, t)) return 'swim';
      if (trussAt(p, t) && r.vel.y > 0.5) return 'climb';
      if (r.vel.y > 1) return 'jump';
      if (r.vel.y < -2) return 'fall';
      const h = Math.hypot(r.vel.x, r.vel.z);
      return h > 9.5 ? 'run' : h > 1 ? 'walk' : 'idle';
    };

    const clock = new THREE.Clock();
    let frame = 0;
    const loop = () => {
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;
      const c = { ...controls.current };
      (Object.keys(KEYS).map(k => KEYS[k]) as (keyof Controls)[]).forEach(k => { c[k] = c[k] || !!keys[k]; });

      blocks.forEach((b, i) => {
        const m = meshes[i];
        if (b.move) m.position.z = blockZ(b, t);
        if (b.kind === 'spinner') m.rotation.y = blockRot(b, t);
        if (b.kind === 'vanish') { const mat = m.material as THREE.MeshStandardMaterial; mat.opacity = vanished(b, t) ? 0.12 : 1; }
        if (b.kind === 'connector') { const mat = m.material as THREE.MeshStandardMaterial; mat.opacity = linkOn(b, t) ? 1 : 0.2; }
        if (b.kind === 'pickup') {
          const hp = held.get(i)!;
          if (carrying === i) hp.set(s.pos.x + Math.sin(s.facing) * 0.7, s.pos.y + 1.3, s.pos.z + Math.cos(s.facing) * 0.7);
          m.position.copy(hp);
          m.rotation.y = carrying === i ? s.facing : b.rot ?? 0;
        }
        if (b.kind === 'chaser') {
          const cp = chasePos.get(i)!;
          const home = new THREE.Vector3(b.x, b.y, b.z);
          const target = new THREE.Vector3(s.pos.x, s.pos.y + b.h / 2, s.pos.z);
          const goal = !s.done && target.distanceTo(home) <= (b.chase ?? 15) ? target : home;
          const to = goal.clone().sub(cp);
          const len = to.length();
          if (len > 0.01) cp.addScaledVector(to, Math.min(1, (4.5 * dt) / len));
          m.position.copy(cp);
          m.rotation.y += dt * 2;
          if (!s.done && Math.abs(cp.x - s.pos.x) < b.w / 2 + HALF && Math.abs(cp.z - s.pos.z) < b.d / 2 + HALF && s.pos.y < cp.y + b.h / 2 && s.pos.y + HEIGHT > cp.y - b.h / 2) {
            die();
            chasers.forEach(j => chasePos.get(j)!.set(blocks[j].x, blocks[j].y, blocks[j].z));
          }
        }
        if (b.kind === 'pad') (m.material as THREE.MeshStandardMaterial).emissiveIntensity = padFilled(b) ? 1.2 : 0.3;
        if (b.kind === 'button') m.scale.y = (active[b.link ?? 'A'] ?? -1) > t ? 0.4 : 1;
      });
      if (s.stand?.move) s.pos.z += blockZ(s.stand, t) - blockZ(s.stand, t - dt);

      if (!s.done) step(c, dt, t);
      const pd = carrying !== null ? padAt() : undefined;
      const nextHint = carrying !== null ? (pd && !padFilled(pd) ? 'F · Place on pad' : 'F · Drop') : pickupAt() !== undefined ? 'F · Pick up' : null;
      if (nextHint !== lastHint) { lastHint = nextHint; setHint(nextHint); }

      me.root.position.copy(s.pos);
      me.root.rotation.y += angleDelta(me.root.rotation.y, s.facing) * 0.25;
      animateRig(me, s.anim, t);
      for (const r of remotes.values()) {
        r.rig.root.position.lerp(r.target, 0.12);
        r.rig.root.rotation.y += angleDelta(r.rig.root.rotation.y, r.facing) * 0.15;
        animateRig(r.rig, remoteAnim(r, t), t);
      }
      if (keys.turnL) yaw -= 2.2 * dt;
      if (keys.turnR) yaw += 2.2 * dt;
      camera.position.set(
        s.pos.x + Math.cos(yaw) * Math.cos(pitch) * dist,
        s.pos.y + 2 + Math.sin(pitch) * dist,
        s.pos.z + Math.sin(yaw) * Math.cos(pitch) * dist,
      );
      camera.lookAt(s.pos.x, s.pos.y + 1.6, s.pos.z);
      sun.position.set(s.pos.x + 20, s.pos.y + 40, s.pos.z + 15);
      sun.target.position.copy(s.pos);
      renderer.render(scene, camera);
      frame = requestAnimationFrame(loop);
    };

    function step(c: Controls, dt: number, t: number) {
      const fly = !!cbs.current.fly && !jailed();
      const water = !fly && waterAt(s.pos, t);
      const truss = !fly && !water && trussAt(s.pos, t);
      const f = (c.forward ? 1 : 0) - (c.back ? 1 : 0);
      const r = (c.right ? 1 : 0) - (c.left ? 1 : 0);
      const running = !!keys.run && !water;
      const speed = (fly ? FLY : water ? SWIM : running ? RUN : WALK) * (t < s.boost ? 1.8 : 1) * (t < s.slow ? 0.45 : 1);
      let moving = false;
      if (f || r) {
        const fx = -Math.cos(yaw), fz = -Math.sin(yaw);
        const dir = new THREE.Vector3(fx * f - fz * r, 0, fz * f + fx * r).normalize();
        s.pos.addScaledVector(dir, speed * dt);
        s.facing = Math.atan2(dir.x, dir.z);
        moving = true;
      }
      const climbing = !!truss && (f !== 0 || c.jump);

      // Side collisions (with automatic step-up onto low ledges).
      if (!fly && !climbing) {
        for (const b of solids) {
          if (gone(b, t)) continue;
          const bz = blockZ(b, t);
          const top = b.y + b.h / 2, bottom = b.y - b.h / 2;
          if (!inside(s.pos, b, bz, HALF, t) || s.pos.y >= top - 0.02 || s.pos.y + HEIGHT <= bottom) continue;
          if (top - s.pos.y <= STEP && s.vy <= 0.1) { s.pos.y = top; continue; }
          // Head bumped a ceiling/roof from below: stop rising instead of shoving sideways.
          if (s.pos.y < bottom && s.pos.y + HEIGHT - bottom < 1.2 && b.kind !== 'wedge') {
            s.pos.y = bottom - HEIGHT; if (s.vy > 0) s.vy = 0; continue;
          }
          const a = blockRot(b, t);
          const [dx, dz] = local(s.pos, b, bz, t);
          const px = b.w / 2 + HALF - Math.abs(dx), pz = b.d / 2 + HALF - Math.abs(dz);
          const [wx, wz] = px < pz ? toWorld(Math.sign(dx || 1) * px, 0, a) : toWorld(0, Math.sign(dz || 1) * pz, a);
          s.pos.x += wx; s.pos.z += wz;
        }
      }

      const prevY = s.pos.y;
      if (fly) {
        s.vy = (c.jump ? 1 : 0) * FLY * 0.7 - (keys.descend ? 1 : 0) * FLY * 0.7;
        s.pos.y += s.vy * dt;
        s.anim = 'fly';
      } else if (water) {
        const surface = water.y + water.h / 2;
        if (c.jump && s.pos.y + 1.4 >= surface) s.vy = JUMP * 0.8;
        else { s.vy += (c.jump ? 14 : -4) * dt; s.vy = Math.max(-3, Math.min(4, s.vy)); }
        s.pos.y += s.vy * dt;
        s.anim = 'swim';
      } else if (climbing) {
        s.vy = 5;
        s.pos.y += s.vy * dt;
        s.anim = 'climb';
      } else {
        if (c.jump && s.ground) s.vy = JUMP;
        s.vy -= GRAV * dt;
        s.pos.y += s.vy * dt;
      }

      s.ground = false; s.stand = null;
      let seat = false;
      for (const b of blocks) {
        if (b.kind === 'deco' || b.kind === 'water' || b.kind === 'pickup' || b.kind === 'chaser' || gone(b, t)) continue;
        const bz = blockZ(b, t);
        const kill = b.kind === 'lava' || b.kind === 'spinner';
        if (!inside(s.pos, b, bz, kill ? HALF * 0.6 : HALF, t)) continue;
        let top = b.y + b.h / 2;
        if (kill) { if (s.pos.y < top && s.pos.y + HEIGHT > b.y - b.h / 2) die(); continue; }
        if (b.kind === 'wedge') {
          const [lx] = local(s.pos, b, bz, t);
          top = b.y - b.h / 2 + b.h * Math.max(0, Math.min(1, (lx + b.w / 2) / b.w));
          if (s.vy <= 0 && s.pos.y <= top + 0.05 && s.pos.y >= top - 0.8) { s.pos.y = top; s.vy = 0; s.ground = true; s.stand = b; }
          continue;
        }
        if (s.vy <= 0 && prevY >= top - 0.05 && s.pos.y <= top) {
          s.pos.y = top; s.vy = 0; s.ground = true; s.stand = b;
          if (b.kind === 'jump') { s.vy = 22; s.ground = false; }
          if (b.kind === 'speed') s.boost = t + 3;
          if (b.kind === 'slow') s.slow = t + 0.25;
          if (b.kind === 'button') active[b.link ?? 'A'] = t + 12;
          if (b.kind === 'seat') seat = true;
          if (b.kind === 'check') check = new THREE.Vector3(b.x, top + 0.1, bz);
          if (b.kind === 'finish') { s.done = true; cbs.current.onFinish?.(); }
          if (b.kind === 'portal' && b.portal && t > s.portalCooldown && !jailed()) { s.portalCooldown = t + 3; cbs.current.onPortal?.(b.portal); }
        }
      }
      s.seated = seat && !moving;
      if (s.seated) { const sb = s.stand!; s.pos.x += (sb.x - s.pos.x) * 0.3; s.pos.z += (blockZ(sb, t) - s.pos.z) * 0.3; }
      if (!fly && !water && !climbing) s.anim = s.seated ? 'sit' : s.ground ? (moving ? (running ? 'run' : 'walk') : 'idle') : s.vy > 0 ? 'jump' : 'fall';
      if (jailed()) {
        const lim = JAIL.size / 2 - HALF - 0.1;
        s.pos.x = Math.max(JAIL.x - lim, Math.min(JAIL.x + lim, s.pos.x));
        s.pos.z = Math.max(JAIL.z - lim, Math.min(JAIL.z + lim, s.pos.z));
        s.pos.y = Math.min(s.pos.y, 2);
      }
      if (s.pos.y < KILL_Y) die();
    }

    frame = requestAnimationFrame(loop);

    return () => {
      alive = false;
      cancelAnimationFrame(frame);
      clearInterval(syncId);
      ro.disconnect();
      canvasEl.removeEventListener('pointerdown', down);
      canvasEl.removeEventListener('wheel', wheel);
      if (document.pointerLockElement === canvasEl) document.exitPointerLock();
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
      disposeTree(scene);
      renderer.dispose();
      el.removeChild(renderer.domElement);
      syncPresence({ data: { room: '', x: 0, y: 0, z: 0, facing: 0 } }).catch(() => {});
    };
  }, [blocks, room, avatar, name, runId, controls]);

  return (
    <div className="relative h-full w-full">
      <div ref={host} className="h-full w-full touch-none overflow-hidden rounded-2xl border-4 border-black/40" />
      {here.length > 0 && (
        <div className="pointer-events-none absolute bottom-3 left-3 max-w-[40%] rounded-lg bg-black/55 px-3 py-1.5 text-xs font-bold text-white">
          👥 {here.length + 1} here · {here.slice(0, 6).join(', ')}{here.length > 6 ? ` +${here.length - 6}` : ''}
        </div>
      )}
      {hint && (
        <button onClick={() => action.current()} className="absolute bottom-20 left-1/2 -translate-x-1/2 rounded-xl border-2 border-black/40 bg-card px-4 py-2 font-bold shadow-lg">
          ✋ {hint}
        </button>
      )}
    </div>
  );
}

function angleDelta(from: number, to: number) {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}
