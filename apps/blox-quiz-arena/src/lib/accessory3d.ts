import * as THREE from 'three';
import type { AccPart } from './catalog';
import { deform, latticeBox } from './vertexEdit';

const geo = (shape: AccPart['shape']) => {
  switch (shape) {
    case 'sphere': return new THREE.SphereGeometry(0.5, 24, 16);
    case 'cylinder': return new THREE.CylinderGeometry(0.5, 0.5, 1, 24);
    case 'cone': return new THREE.ConeGeometry(0.5, 1, 24);
    case 'torus': return new THREE.TorusGeometry(0.38, 0.12, 12, 32);
    default: return latticeBox();
  }
};

/** One mesh per accessory part, its transform applied. */
export function partMesh(p: AccPart) {
  const m = new THREE.Mesh(geo(p.shape), new THREE.MeshStandardMaterial({ color: p.color, roughness: 0.6 }));
  m.name = p.id;
  m.castShadow = true;
  applyPart(m, p);
  return m;
}

export function applyPart(m: THREE.Mesh, p: AccPart) {
  m.position.set(p.x, p.y, p.z);
  m.scale.set(p.sx, p.sy, p.sz);
  m.rotation.set(p.rx, p.ry, p.rz);
  (m.material as THREE.MeshStandardMaterial).color.set(p.color);
  const key = JSON.stringify(p.verts ?? null);
  if (m.userData.verts !== key) { m.userData.verts = key; deform(m.geometry, p.verts); }
}
