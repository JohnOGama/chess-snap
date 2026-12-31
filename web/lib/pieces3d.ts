import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Chess pieces as 3D geometry, made in code (turned profiles, plus an extruded head for the knight):
 * no model files to download or license. One unit is about a pawn's height; the base sits on y = 0.
 */
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';

const v = (r: number, y: number) => new THREE.Vector2(r, y);
const deg = Math.PI / 180;

/** Points on a circle around (0, cy), from angle `a` to `b` in degrees. */
function arc(cy: number, r: number, a: number, b: number, steps = 10) {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = (a + ((b - a) * i) / steps) * deg;
    return v(Math.max(0, r * Math.cos(t)), cy + r * Math.sin(t));
  });
}

const BASE = [v(0, 0), v(0.42, 0), v(0.43, 0.03), v(0.42, 0.07), v(0.36, 0.1), v(0.36, 0.12), v(0.39, 0.15), v(0.37, 0.19), v(0.28, 0.22)];

const PROFILES: Record<Exclude<PieceType, 'n'>, THREE.Vector2[]> = {
  p: [...BASE, v(0.2, 0.27), v(0.15, 0.42), v(0.13, 0.5), v(0.22, 0.53), v(0.23, 0.56), v(0.13, 0.59), ...arc(0.74, 0.17, -60, 90)],
  b: [
    ...BASE,
    v(0.22, 0.28),
    v(0.15, 0.5),
    v(0.13, 0.66),
    v(0.24, 0.69),
    v(0.25, 0.72),
    v(0.14, 0.75),
    v(0.16, 0.8),
    v(0.2, 0.88),
    v(0.19, 0.97),
    v(0.14, 1.05),
    v(0.07, 1.1),
    ...arc(1.16, 0.06, -60, 90, 8),
  ],
  r: [...BASE, v(0.3, 0.26), v(0.27, 0.34), v(0.25, 0.66), v(0.33, 0.7), v(0.33, 0.86), v(0.24, 0.86), v(0.24, 0.8), v(0, 0.8)],
  q: [
    ...BASE,
    v(0.24, 0.27),
    v(0.16, 0.55),
    v(0.13, 0.8),
    v(0.24, 0.84),
    v(0.24, 0.87),
    v(0.14, 0.9),
    v(0.17, 0.97),
    v(0.28, 1.12),
    v(0.25, 1.14),
    v(0.12, 1.13),
    v(0.07, 1.17),
    ...arc(1.23, 0.06, -60, 90, 8),
  ],
  k: [
    ...BASE,
    v(0.24, 0.27),
    v(0.16, 0.55),
    v(0.13, 0.82),
    v(0.25, 0.86),
    v(0.25, 0.89),
    v(0.14, 0.92),
    v(0.17, 0.99),
    v(0.26, 1.12),
    v(0.24, 1.15),
    v(0.14, 1.17),
    v(0.08, 1.2),
    v(0, 1.22),
  ],
};

/** A box `r` out from the centre line, turned `turn` radians around it, at height `y`. */
const box = (w: number, h: number, d: number, r: number, y: number, turn = 0) =>
  new THREE.BoxGeometry(w, h, d).translate(r, 0, 0).rotateY(turn).translate(0, y, 0);

/** A stylised horse head in profile, facing +x (along the trail), standing on the base. */
function knightHead() {
  const s = new THREE.Shape();
  s.moveTo(-0.24, 0.22);
  s.lineTo(-0.2, 0.5); // back of the neck
  s.quadraticCurveTo(-0.34, 0.8, -0.12, 1.0); // mane
  s.lineTo(-0.06, 1.17); // ear
  s.lineTo(0.03, 1.02);
  s.quadraticCurveTo(0.15, 1.0, 0.25, 0.86); // forehead
  s.lineTo(0.43, 0.64); // nose bridge
  s.quadraticCurveTo(0.49, 0.55, 0.41, 0.51); // muzzle
  s.lineTo(0.22, 0.54); // under the jaw
  s.quadraticCurveTo(0.11, 0.56, 0.1, 0.47);
  s.quadraticCurveTo(0.2, 0.34, 0.27, 0.22); // chest
  s.lineTo(-0.24, 0.22);
  return new THREE.ExtrudeGeometry(s, { depth: 0.32, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 2, curveSegments: 10 }).translate(0, 0, -0.16);
}

const cache = new Map<PieceType, THREE.BufferGeometry>();

/** The piece's geometry, shared: callers must not dispose it (see `disposePieces`). */
export function pieceGeometry(type: PieceType): THREE.BufferGeometry {
  const hit = cache.get(type);
  if (hit) return hit;
  const parts: THREE.BufferGeometry[] = [];
  if (type === 'n') {
    parts.push(new THREE.LatheGeometry([...BASE, v(0.3, 0.22), v(0, 0.22)], 32), knightHead());
  } else {
    parts.push(new THREE.LatheGeometry(PROFILES[type], 32));
  }
  if (type === 'r') for (let i = 0; i < 4; i++) parts.push(box(0.12, 0.12, 0.15, 0.27, 0.92, (i * Math.PI) / 2 + Math.PI / 4));
  if (type === 'q')
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      parts.push(new THREE.SphereGeometry(0.045, 10, 8).translate(0.27 * Math.cos(a), 1.16, 0.27 * Math.sin(a)));
    }
  if (type === 'k') parts.push(box(0.07, 0.24, 0.07, 0, 1.33), box(0.2, 0.07, 0.07, 0, 1.36));
  const merged = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
  parts.forEach((g) => g.dispose());
  cache.set(type, merged);
  return merged;
}

export function disposePieces() {
  cache.forEach((g) => g.dispose());
  cache.clear();
}
