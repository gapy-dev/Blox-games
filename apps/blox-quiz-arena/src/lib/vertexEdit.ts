import * as THREE from 'three';

/** Lattice resolution from a verts array: 2 (8 corners, 24 numbers) or 3 (27 points, 81 numbers). */
export const latticeRes = (verts?: number[]) => (verts?.length === 81 ? 3 : 2);
export const VERT_LENGTHS = [24, 81];

/** Control point i of an n×n×n lattice, in unit space (i = x + y·n + z·n²). */
export function latticePoint(i: number, n: number): [number, number, number] {
  const f = (k: number) => k / (n - 1) - 0.5;
  return [f(i % n), f(Math.floor(i / n) % n), f(Math.floor(i / (n * n)))];
}
/** The 8 corners of a unit box, indexed by bits (x:1, y:2, z:4). */
export const CORNERS: [number, number, number][] = Array.from({ length: 8 }, (_, i) => latticePoint(i, 2));

/** Upgrades a 2×2×2 lattice to 3×3×3 (more vertices), keeping the current shape. */
export function subdivideVerts(verts?: number[]) {
  const src = verts?.length === 24 ? verts : new Array(24).fill(0);
  const out: number[] = [];
  for (let i = 0; i < 27; i++) {
    const [x, y, z] = latticePoint(i, 3).map(v => v + 0.5);
    for (let a = 0; a < 3; a++) {
      let s = 0;
      for (let c = 0; c < 8; c++) s += (c & 1 ? x : 1 - x) * (c & 2 ? y : 1 - y) * (c & 4 ? z : 1 - z) * src[c * 3 + a];
      out.push(Math.round(s * 100) / 100);
    }
  }
  return out;
}

/** Unit box with enough segments for a 3×3×3 lattice to bend it. */
export const latticeBox = () => new THREE.BoxGeometry(1, 1, 1, 4, 4, 4);

/** Lattice-deforms a unit-sized geometry: each control point offset pulls the vertices near it. */
export function deform(geo: THREE.BufferGeometry, verts?: number[]) {
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  if (!geo.userData.base) geo.userData.base = Float32Array.from(pos.array as Float32Array);
  const base = geo.userData.base as Float32Array;
  const arr = pos.array as Float32Array;
  if (!verts || !VERT_LENGTHS.includes(verts.length) || verts.every(v => v === 0)) {
    arr.set(base);
  } else {
    const n = latticeRes(verts), cells = n - 1;
    const hat = (u: number, k: number) => Math.max(0, 1 - Math.abs(u * cells - k));
    for (let i = 0; i < base.length; i += 3) {
      const u = Math.max(0, Math.min(1, base[i] + 0.5)), v = Math.max(0, Math.min(1, base[i + 1] + 0.5)), w = Math.max(0, Math.min(1, base[i + 2] + 0.5));
      let ox = 0, oy = 0, oz = 0;
      for (let c = 0; c < n * n * n; c++) {
        const k = hat(u, c % n) * hat(v, Math.floor(c / n) % n) * hat(w, Math.floor(c / (n * n)));
        if (!k) continue;
        ox += k * verts[c * 3]; oy += k * verts[c * 3 + 1]; oz += k * verts[c * 3 + 2];
      }
      arr[i] = base[i] + ox; arr[i + 1] = base[i + 1] + oy; arr[i + 2] = base[i + 2] + oz;
    }
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
}

/** Draggable vertex handles (enough for the largest lattice). */
export function makeHandles(color = '#ffffff') {
  const group = new THREE.Group();
  const geo = new THREE.BoxGeometry(1, 1, 1);
  for (let i = 0; i < 27; i++) {
    const h = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, depthTest: false }));
    h.renderOrder = 20;
    h.userData.corner = i;
    group.add(h);
  }
  group.visible = false;
  return group;
}

/** Puts handles on the mesh's (deformed) lattice points, sized for the camera distance. */
export function placeHandles(group: THREE.Group, mesh: THREE.Object3D, verts: number[] | undefined, size: number, skip?: THREE.Object3D) {
  mesh.updateMatrixWorld();
  const n = latticeRes(verts);
  group.children.forEach((h, i) => {
    h.visible = i < n * n * n;
    if (h === skip || !h.visible) return;
    const [x, y, z] = latticePoint(i, n);
    const p = new THREE.Vector3(x + (verts?.[i * 3] ?? 0), y + (verts?.[i * 3 + 1] ?? 0), z + (verts?.[i * 3 + 2] ?? 0));
    h.position.copy(mesh.localToWorld(p));
    h.scale.setScalar(size);
  });
}

/** Handles that can be picked right now. */
export const visibleHandles = (group: THREE.Group) => group.children.filter(h => h.visible);

/** New verts array after a handle moved to `world`. */
export function vertsFromHandle(mesh: THREE.Object3D, handle: THREE.Object3D, verts: number[] | undefined, round = (n: number) => Math.round(n * 100) / 100) {
  const n = latticeRes(verts);
  const next = verts && VERT_LENGTHS.includes(verts.length) ? [...verts] : new Array(24).fill(0);
  const i = handle.userData.corner as number;
  const local = mesh.worldToLocal(handle.position.clone());
  const pt = latticePoint(i, n);
  next[i * 3] = round(local.x - pt[0]);
  next[i * 3 + 1] = round(local.y - pt[1]);
  next[i * 3 + 2] = round(local.z - pt[2]);
  return next.map(v => Math.max(-3, Math.min(3, v)));
}
