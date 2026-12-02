import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import type { AccPart } from '../lib/catalog';
import { applyPart, partMesh } from '../lib/accessory3d';
import { makeHandles, placeHandles, vertsFromHandle, visibleHandles } from '../lib/vertexEdit';

export type BlTool = 'select' | 'translate' | 'rotate' | 'scale' | 'vertex' | 'paint';
type Props = {
  parts: AccPart[]; selectedId: string | null; tool: BlTool; skin: string;
  onSelect: (id: string | null) => void; onChange: (id: string, patch: Partial<AccPart>) => void;
};
const r2 = (v: number) => Math.round(v * 100) / 100;

/** Blender-like 3D viewport for building an accessory around the avatar's head. */
export function BlenderViewport(props: Props) {
  const host = useRef<HTMLDivElement>(null);
  const cbs = useRef(props);
  cbs.current = props;
  const api = useRef<{ sync: (p: AccPart[]) => void; select: (id: string | null, tool: BlTool) => void; skin: (c: string) => void } | null>(null);

  useEffect(() => {
    const el = host.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#3d3d3d');
    const camera = new THREE.PerspectiveCamera(50, 1, 0.01, 100);
    camera.position.set(2.6, 1.4, 3.6);
    scene.add(new THREE.HemisphereLight('#ffffff', '#555555', 2));
    const sun = new THREE.DirectionalLight('#ffffff', 1.4);
    sun.position.set(3, 5, 4);
    scene.add(sun);
    const grid = new THREE.GridHelper(10, 40, '#555555', '#4a4a4a');
    grid.position.y = -1.6;
    scene.add(grid);
    const axis = (color: string, a: THREE.Vector3) => scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([a.clone().multiplyScalar(-5).setY(-1.6), a.clone().multiplyScalar(5).setY(-1.6)]), new THREE.LineBasicMaterial({ color })));
    axis('#c0392b', new THREE.Vector3(1, 0, 0));
    axis('#6aa121', new THREE.Vector3(0, 0, 1));

    const skinMat = new THREE.MeshStandardMaterial({ color: '#f5c542', transparent: true, opacity: 0.9 });
    const clothMat = new THREE.MeshStandardMaterial({ color: '#6b7280', transparent: true, opacity: 0.55 });
    const box = (w: number, h: number, d: number, x: number, y: number, m: THREE.Material) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, 0); scene.add(b); };
    box(0.62, 0.6, 0.62, 0, 0.7, skinMat);
    box(0.8, 0.8, 0.4, 0, 0, clothMat);
    box(0.38, 0.8, 0.38, -0.6, 0, skinMat);
    box(0.38, 0.8, 0.38, 0.6, 0, skinMat);
    box(0.39, 0.8, 0.39, -0.2, -0.8, clothMat);
    box(0.39, 0.8, 0.39, 0.2, -0.8, clothMat);
    const front = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.12), new THREE.MeshBasicMaterial({ color: '#111111' }));
    front.position.set(0, 0.75, 0.311);
    scene.add(front);
    const handles = makeHandles('#ffa031');
    scene.add(handles);
    let activeHandle: THREE.Object3D | null = null;
    let partsNow: AccPart[] = [];
    let selId: string | null = null;

    const group = new THREE.Group();
    scene.add(group);
    const meshes = new Map<string, THREE.Mesh>();
    const outline = new THREE.BoxHelper(new THREE.Object3D(), '#ffa031');
    outline.visible = false;
    scene.add(outline);

    const orbit = new OrbitControls(camera, renderer.domElement);
    orbit.enableDamping = true;
    orbit.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.ROTATE, RIGHT: THREE.MOUSE.PAN };
    const tc = new TransformControls(camera, renderer.domElement);
    tc.setSize(0.8);
    scene.add(tc.getHelper());
    let dragging = false;
    tc.addEventListener('dragging-changed', e => { dragging = !!e.value; orbit.enabled = !e.value; });
    tc.addEventListener('objectChange', () => {
      if (activeHandle && tc.object === activeHandle && selId) {
        const mesh = meshes.get(selId), part = partsNow.find(p => p.id === selId);
        if (mesh && part) cbs.current.onChange(part.id, { verts: vertsFromHandle(mesh, activeHandle, part.verts) });
        return;
      }
      const m = tc.object as THREE.Mesh | undefined;
      if (!m) return;
      outline.setFromObject(m);
      cbs.current.onChange(m.name, {
        x: r2(m.position.x), y: r2(m.position.y), z: r2(m.position.z),
        sx: Math.max(0.02, r2(m.scale.x)), sy: Math.max(0.02, r2(m.scale.y)), sz: Math.max(0.02, r2(m.scale.z)),
        rx: r2(m.rotation.x), ry: r2(m.rotation.y), rz: r2(m.rotation.z),
      });
    });

    const sync = (parts: AccPart[]) => {
      partsNow = parts;
      const seen = new Set<string>();
      for (const p of parts) {
        seen.add(p.id);
        let m = meshes.get(p.id);
        if (m && (m.userData.shape !== p.shape)) { if (tc.object === m) tc.detach(); group.remove(m); meshes.delete(p.id); m = undefined; }
        if (!m) { m = partMesh(p); m.userData.shape = p.shape; group.add(m); meshes.set(p.id, m); }
        else if (!(dragging && tc.object === m)) applyPart(m, p);
      }
      for (const [id, m] of meshes) if (!seen.has(id)) { if (tc.object === m) tc.detach(); group.remove(m); m.geometry.dispose(); meshes.delete(id); }
      const sm = selId ? meshes.get(selId) : undefined;
      if (sm) outline.setFromObject(sm);
      if (handles.visible && sm) placeHandles(handles, sm, parts.find(p => p.id === selId)?.verts, 0.05, dragging ? activeHandle ?? undefined : undefined);
    };
    const select = (id: string | null, tool: BlTool) => {
      selId = id;
      const m = id ? meshes.get(id) : undefined;
      outline.visible = !!m;
      if (m) outline.setFromObject(m);
      handles.visible = tool === 'vertex' && !!m;
      activeHandle = null;
      if (tool === 'vertex') { tc.detach(); if (m) placeHandles(handles, m, partsNow.find(p => p.id === id)?.verts, 0.05); return; }
      if (m && tool !== 'select' && tool !== 'paint') { tc.setMode(tool); tc.attach(m); } else tc.detach();
    };
    api.current = { sync, select, skin: c => skinMat.color.set(c) };

    const canvas = renderer.domElement;
    const ray = new THREE.Raycaster();
    let down = { x: 0, y: 0 };
    const pd = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY }; };
    const pu = (e: PointerEvent) => {
      if (e.button !== 0 || dragging || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4) return;
      const r = canvas.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
      if (handles.visible) {
        const h = ray.intersectObjects(visibleHandles(handles))[0];
        if (h) { activeHandle = h.object; tc.setMode('translate'); tc.attach(h.object); return; }
      }
      const hit = ray.intersectObjects([...meshes.values()])[0];
      cbs.current.onSelect(hit ? hit.object.name : null);
    };
    canvas.addEventListener('pointerdown', pd);
    canvas.addEventListener('pointerup', pu);

    const resize = () => { renderer.setSize(el.clientWidth, el.clientHeight); camera.aspect = el.clientWidth / el.clientHeight; camera.updateProjectionMatrix(); };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();
    let frame = 0;
    const loop = () => { orbit.update(); renderer.render(scene, camera); frame = requestAnimationFrame(loop); };
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      tc.dispose();
      orbit.dispose();
      meshes.forEach(m => m.geometry.dispose());
      renderer.dispose();
      el.removeChild(renderer.domElement);
      api.current = null;
    };
  }, []);

  useEffect(() => { api.current?.sync(props.parts); }, [props.parts]);
  useEffect(() => { api.current?.select(props.selectedId, props.tool); }, [props.selectedId, props.tool, props.parts.length]);
  useEffect(() => { api.current?.skin(props.skin); }, [props.skin]);
  return <div ref={host} className="h-full w-full overflow-hidden" />;
}
