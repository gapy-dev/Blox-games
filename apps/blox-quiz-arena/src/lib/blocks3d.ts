import * as THREE from 'three';

let wedge: THREE.BufferGeometry | null = null;

/** Unit-size wedge (ramp rising toward +x), scaled per block. */
export function unitWedge() {
  if (wedge) return wedge;
  const shape = new THREE.Shape();
  shape.moveTo(-0.5, -0.5);
  shape.lineTo(0.5, -0.5);
  shape.lineTo(0.5, 0.5);
  shape.closePath();
  wedge = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false });
  wedge.translate(0, 0, -0.5);
  return wedge;
}

/** World → block-local XZ, accounting for its Y rotation. */
export function toLocal(dx: number, dz: number, angle: number): [number, number] {
  const c = Math.cos(angle), s = Math.sin(angle);
  return [dx * c - dz * s, dx * s + dz * c];
}

/** Block-local XZ → world offset. */
export function toWorld(lx: number, lz: number, angle: number): [number, number] {
  const c = Math.cos(angle), s = Math.sin(angle);
  return [lx * c + lz * s, -lx * s + lz * c];
}
