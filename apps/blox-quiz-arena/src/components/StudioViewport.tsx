import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import type { Part } from '../lib/studio';
import { unitWedge } from '../lib/blocks3d';
import { deform, latticeBox, makeHandles, placeHandles, vertsFromHandle, visibleHandles } from '../lib/vertexEdit';

export type StudioTool = 'select' | 'move' | 'scale' | 'rotate' | 'vertex';
type Props = {
  parts: Part[]; selectedId: string | null; tool: StudioTool; snap: number; paused?: boolean;
  onSelect: (id: string | null) => void; onChange: (id: string, patch: Partial<Part>) => void;
};

const round = (v: number, s: number) => (s ? Math.round(v / s) * s : Math.round(v * 100) / 100);

/** Roblox Studio-style viewport: right-drag to look, WASD/QE to fly, click to select, gizmos to move/scale. */
export function StudioViewport(props: Props) {
  const host = useRef<HTMLDivElement>(null);
  const cbs = useRef(props);
  cbs.current = props;
  const keysRef = useRef<Record<string, boolean>>({});
  const api = useRef<{ sync: (parts: Part[]) => void; select: (id: string | null) => void; setTool: (t: StudioTool, snap: number) => void } | null>(null);

  useEffect(() => {
    const el = host.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#9fd8ff');
    const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 1000);
    camera.position.set(-14, 14, 18);
    camera.rotation.order = 'YXZ';
    let yaw = -0.65, pitch = -0.5;
    scene.add(new THREE.HemisphereLight('#ffffff', '#64748b', 1.5));
    const sun = new THREE.DirectionalLight('#ffffff', 1.5);
    sun.position.set(30, 60, 20);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -80, right: 80, top: 80, bottom: -80 });
    scene.add(sun);
    const grid = new THREE.GridHelper(400, 200, '#1e293b', '#64748b');
    (grid.material as THREE.Material).opacity = 0.25;
    (grid.material as THREE.Material).transparent = true;
    scene.add(grid);

    const meshes = new Map<string, THREE.Mesh>();
    const handles = makeHandles('#ffb020');
    scene.add(handles);
    let activeHandle: THREE.Object3D | null = null;
    let partsNow: Part[] = [];
    const outline = new THREE.BoxHelper(new THREE.Object3D(), '#00a2ff');
    outline.visible = false;
    scene.add(outline);

    const tc = new TransformControls(camera, renderer.domElement);
    tc.setSize(0.9);
    scene.add(tc.getHelper());
    let dragging = false;
    tc.addEventListener('dragging-changed', e => { dragging = !!e.value; });
    tc.addEventListener('objectChange', () => {
      if (activeHandle && tc.object === activeHandle && selected) {
        const mesh = meshes.get(selected);
        const part = partsNow.find(p => p.id === selected);
        if (mesh && part) cbs.current.onChange(part.id, { verts: vertsFromHandle(mesh, activeHandle, part.verts) });
        return;
      }
      const m = tc.object as THREE.Mesh | undefined;
      if (!m) return;
      const snap = currentSnap;
      if (tc.getMode() === 'rotate') {
        cbs.current.onChange(m.name, { rot: Math.round(m.rotation.y * 100) / 100 });
      } else if (tc.getMode() === 'scale') {
        m.scale.set(Math.max(0.2, round(m.scale.x, snap)), Math.max(0.2, round(m.scale.y, snap)), Math.max(0.2, round(m.scale.z, snap)));
        cbs.current.onChange(m.name, { w: m.scale.x, h: m.scale.y, d: m.scale.z });
      } else {
        cbs.current.onChange(m.name, { x: round(m.position.x, snap), y: round(m.position.y, snap), z: round(m.position.z, snap) });
      }
      outline.setFromObject(m);
    });
    let currentSnap = 0.5;

    const sync = (parts: Part[]) => {
      partsNow = parts;
      const seen = new Set<string>();
      for (const p of parts) {
        seen.add(p.id);
        let m = meshes.get(p.id);
        const wedge = p.kind === 'wedge';
        if (m && m.userData.wedge !== wedge) { if (tc.object === m) tc.detach(); scene.remove(m); m.geometry.dispose(); meshes.delete(p.id); m = undefined; }
        if (!m) {
          m = new THREE.Mesh(wedge ? unitWedge().clone() : latticeBox(), new THREE.MeshStandardMaterial());
          m.userData.wedge = wedge;
          m.name = p.id;
          m.castShadow = m.receiveShadow = true;
          scene.add(m);
          meshes.set(p.id, m);
        }
        if (!(dragging && tc.object === m)) { m.position.set(p.x, p.y, p.z); m.scale.set(p.w, p.h, p.d); m.rotation.y = p.rot ?? 0; }
        if (m.userData.verts !== JSON.stringify(p.verts ?? null)) { m.userData.verts = JSON.stringify(p.verts ?? null); deform(m.geometry, p.verts); }
        const mat = m.material as THREE.MeshStandardMaterial;
        mat.color.set(p.color);
        mat.transparent = p.kind === 'water' || p.kind === 'connector' || p.kind === 'vanish';
        mat.opacity = p.kind === 'water' ? 0.55 : p.kind === 'connector' || p.kind === 'vanish' ? 0.7 : 1;
        mat.wireframe = p.kind === 'truss';
        mat.emissive.set(['lava', 'chaser', 'spinner', 'speed', 'jump', 'button'].includes(p.kind) ? p.color : '#000000');
        mat.emissiveIntensity = 0.5;
      }
      for (const [id, m] of meshes) if (!seen.has(id)) { if (tc.object === m) tc.detach(); scene.remove(m); m.geometry.dispose(); (m.material as THREE.Material).dispose(); meshes.delete(id); }
      const sm = selected ? meshes.get(selected) : undefined;
      if (sm) outline.setFromObject(sm);
      if (tool === 'vertex' && sm) placeHandles(handles, sm, partsNow.find(p => p.id === selected)?.verts, 0.35, dragging ? activeHandle ?? undefined : undefined);
    };
    let tool: StudioTool = 'select';
    let selected: string | null = null;
    const select = (id: string | null) => {
      selected = id;
      const m = id ? meshes.get(id) : undefined;
      if (m) { outline.setFromObject(m); outline.visible = true; } else outline.visible = false;
      handles.visible = tool === 'vertex' && !!m;
      activeHandle = null;
      if (tool === 'vertex') { tc.detach(); if (m) placeHandles(handles, m, partsNow.find(p => p.id === id)?.verts, 0.35); return; }
      if (m && tool !== 'select') tc.attach(m); else tc.detach();
    };
    const setTool = (t: StudioTool, snap: number) => {
      tool = t;
      currentSnap = snap;
      tc.setTranslationSnap(snap || null);
      tc.setScaleSnap(snap || null);
      if (t === 'move' || t === 'vertex') tc.setMode('translate');
      if (t === 'scale') tc.setMode('scale');
      if (t === 'rotate') tc.setMode('rotate');
      tc.showX = tc.showZ = t !== 'rotate';
      tc.setRotationSnap(snap ? Math.PI / 12 : null);
      select(selected);
    };
    api.current = { sync, select, setTool };

    // Camera controls.
    const ray = new THREE.Raycaster();
    let look = false, pan = false, downAt = { x: 0, y: 0 }, last = { x: 0, y: 0 };
    const keys = keysRef.current;
    const canvas = renderer.domElement;
    canvas.style.touchAction = 'none';
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    const pd = (e: PointerEvent) => {
      downAt = last = { x: e.clientX, y: e.clientY };
      if (e.button === 1) { pan = true; e.preventDefault(); }
      else if (e.button === 2 || (e.button === 0 && !tc.axis)) look = true;
    };
    const pm = (e: PointerEvent) => {
      const dx = e.clientX - last.x, dy = e.clientY - last.y;
      last = { x: e.clientX, y: e.clientY };
      if (dragging) return;
      if (look) {
        yaw -= dx * 0.006;
        pitch = Math.max(-1.5, Math.min(1.5, pitch - dy * 0.006));
      } else if (pan) {
        const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
        const up = new THREE.Vector3(0, 1, 0).applyEuler(camera.rotation);
        camera.position.addScaledVector(right, -dx * 0.04).addScaledVector(up, dy * 0.04);
      }
    };
    const pu = (e: PointerEvent) => {
      const wasLook = look;
      look = pan = false;
      if (e.button !== 0 || dragging || Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 4 || e.target !== canvas) return;
      void wasLook;
      const r = canvas.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
      if (tool === 'vertex' && handles.visible) {
        const h = ray.intersectObjects(visibleHandles(handles))[0];
        if (h) { activeHandle = h.object; tc.setMode('translate'); tc.attach(h.object); return; }
      }
      const hit = ray.intersectObjects([...meshes.values()])[0];
      cbs.current.onSelect(hit ? hit.object.name : null);
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const dir = new THREE.Vector3();
      camera.getWorldDirection(dir);
      camera.position.addScaledVector(dir, -e.deltaY * 0.03);
    };
    const kd = (e: KeyboardEvent) => { keys[e.key.toLowerCase()] = true; };
    const ku = (e: KeyboardEvent) => { keys[e.key.toLowerCase()] = false; };
    const blur = () => { for (const k in keys) keys[k] = false; };
    window.addEventListener('blur', blur);
    canvas.addEventListener('pointerdown', pd);
    window.addEventListener('pointermove', pm);
    window.addEventListener('pointerup', pu);
    canvas.addEventListener('wheel', wheel, { passive: false });
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);

    const resize = () => {
      renderer.setSize(el.clientWidth, el.clientHeight);
      camera.aspect = el.clientWidth / el.clientHeight;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    const clock = new THREE.Clock();
    let frame = 0;
    const loop = () => {
      const dt = Math.min(clock.getDelta(), 0.05);
      camera.rotation.set(pitch, yaw, 0);
      const speed = (keys.shift ? 40 : 16) * dt;
      const fwd = new THREE.Vector3(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
      const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
      const typing = ['INPUT', 'TEXTAREA'].includes((document.activeElement as HTMLElement)?.tagName);
      if (cbs.current.paused) for (const k in keys) keys[k] = false;
      if (!typing && !keys.control && !keys.meta && !cbs.current.paused) {
        if (keys.w) camera.position.addScaledVector(fwd, speed);
        if (keys.s) camera.position.addScaledVector(fwd, -speed);
        if (keys.d) camera.position.addScaledVector(right, speed);
        if (keys.a) camera.position.addScaledVector(right, -speed);
        if (keys.e) camera.position.y += speed;
        if (keys.q) camera.position.y -= speed;
      }
      renderer.render(scene, camera);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      window.removeEventListener('pointermove', pm);
      window.removeEventListener('pointerup', pu);
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
      window.removeEventListener('blur', blur);
      tc.dispose();
      meshes.forEach(m => m.geometry.dispose());
      meshes.forEach(m => (m.material as THREE.Material).dispose());
      renderer.dispose();
      el.removeChild(renderer.domElement);
      api.current = null;
    };
  }, []);

  useEffect(() => { api.current?.sync(props.parts); }, [props.parts]);
  useEffect(() => { api.current?.setTool(props.tool, props.snap); }, [props.tool, props.snap]);
  useEffect(() => { api.current?.select(props.selectedId); }, [props.selectedId, props.parts.length]);

  const hold = (k: string) => ({
    onPointerDown: (e: { preventDefault: () => void }) => { e.preventDefault(); keysRef.current[k] = true; },
    onPointerUp: () => { keysRef.current[k] = false; },
    onPointerLeave: () => { keysRef.current[k] = false; },
  });
  const btn = 'grid h-9 w-9 select-none place-items-center rounded-md bg-black/50 text-sm font-bold text-white active:bg-primary';
  return (
    <div className="relative h-full w-full overflow-hidden">
      <div ref={host} className="h-full w-full" />
      <div className="pointer-events-none absolute bottom-3 left-3 rounded-md bg-black/40 px-2 py-1 text-[11px] text-white/80">Drag to look · Middle-drag to pan · Scroll to zoom · WASD move · Q/E down/up · Shift fast</div>
      <div className="absolute bottom-3 right-3 grid grid-cols-3 gap-1">
        <button className={btn} {...hold('q')}>↓</button><button className={btn} {...hold('w')}>▲</button><button className={btn} {...hold('e')}>↑</button>
        <button className={btn} {...hold('a')}>◀</button><button className={btn} {...hold('s')}>▼</button><button className={btn} {...hold('d')}>▶</button>
      </div>
    </div>
  );
}
