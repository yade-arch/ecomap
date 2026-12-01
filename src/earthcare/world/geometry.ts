// My World — low-poly procedural models. Every model is one BufferGeometry with vertex colours,
// so each kind can be drawn as a single InstancedMesh (one draw call for 90 pines, 60 fish, ...).
import * as THREE from 'three';

type Part = { geo: THREE.BufferGeometry; color: string; foliage?: number; tail?: number };

/** Merge parts into one non-indexed geometry with `color`, plus optional `aFoliage` / `aTail` weights. */
export function mergeParts(parts: Part[]): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const foliage: number[] = [];
  const tail: number[] = [];
  const c = new THREE.Color();
  for (const part of parts) {
    const g = part.geo.index ? part.geo.toNonIndexed() : part.geo;
    if (!g.attributes.normal) g.computeVertexNormals();
    const p = g.attributes.position as THREE.BufferAttribute;
    const n = g.attributes.normal as THREE.BufferAttribute;
    c.set(part.color);
    for (let i = 0; i < p.count; i++) {
      positions.push(p.getX(i), p.getY(i), p.getZ(i));
      normals.push(n.getX(i), n.getY(i), n.getZ(i));
      colors.push(c.r, c.g, c.b);
      foliage.push(part.foliage ?? 0);
      tail.push(part.tail ?? 0);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  out.setAttribute('aFoliage', new THREE.Float32BufferAttribute(foliage, 1));
  out.setAttribute('aTail', new THREE.Float32BufferAttribute(tail, 1));
  out.computeBoundingSphere();
  out.computeBoundingBox();
  return out;
}

const at = (geo: THREE.BufferGeometry, x: number, y: number, z: number) => geo.translate(x, y, z);

// ---------------------------------------------------------------------------------------------
export function pineGeometry(): THREE.BufferGeometry {
  return mergeParts([
    { geo: at(new THREE.CylinderGeometry(0.16, 0.26, 1.6, 6), 0, 0.8, 0), color: '#6b4a2e' },
    { geo: at(new THREE.ConeGeometry(1.5, 2.2, 8), 0, 2.2, 0), color: '#2f6b35', foliage: 1 },
    { geo: at(new THREE.ConeGeometry(1.2, 1.9, 8), 0, 3.2, 0), color: '#37793c', foliage: 1 },
    { geo: at(new THREE.ConeGeometry(0.85, 1.6, 8), 0, 4.1, 0), color: '#418a45', foliage: 1 },
    { geo: at(new THREE.ConeGeometry(0.45, 1.1, 7), 0, 4.9, 0), color: '#4c9a4e', foliage: 1 },
  ]);
}

export function bushGeometry(): THREE.BufferGeometry {
  return mergeParts([
    { geo: at(new THREE.IcosahedronGeometry(0.8, 0), 0, 0.5, 0), color: '#4f8a3a', foliage: 1 },
    { geo: at(new THREE.IcosahedronGeometry(0.6, 0), 0.6, 0.4, 0.2), color: '#5d9a43', foliage: 1 },
    { geo: at(new THREE.IcosahedronGeometry(0.55, 0), -0.5, 0.35, -0.2), color: '#46803a', foliage: 1 },
  ]);
}

export function rockGeometry(): THREE.BufferGeometry {
  const g = new THREE.DodecahedronGeometry(1, 0);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const k = 0.8 + 0.35 * Math.abs(Math.sin(p.getX(i) * 4.1 + p.getZ(i) * 2.7));
    p.setXYZ(i, p.getX(i) * k * 1.2, p.getY(i) * k * 0.7, p.getZ(i) * k);
  }
  return mergeParts([{ geo: g, color: '#a39886' }]);
}

/** One seagrass blade, 1 unit tall, bends from the root (aFoliage = height weight). */
export function seagrassGeometry(): THREE.BufferGeometry {
  const blades: Part[] = [];
  for (let b = 0; b < 4; b++) {
    const g = new THREE.PlaneGeometry(0.24, 1, 1, 4);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) + 0.5;
      p.setXYZ(i, p.getX(i) * (1 - y * 0.6), y * (0.85 + b * 0.1), 0);
    }
    g.rotateY((b / 4) * Math.PI + 0.3);
    g.translate((b - 1.5) * 0.14, 0, (b % 2) * 0.12);
    blades.push({ geo: g, color: ['#3f9a4a', '#2f8240', '#4aa857', '#367f3f'][b], foliage: 1 });
  }
  return mergeParts(blades);
}

/** Fish facing +z, ~1 unit long. aTail marks the tail fin for the swimming wiggle. */
export function fishGeometry(): THREE.BufferGeometry {
  const body = new THREE.SphereGeometry(0.5, 8, 6);
  body.scale(0.34, 0.5, 1);
  const tail = new THREE.ConeGeometry(0.26, 0.42, 4);
  tail.rotateX(Math.PI / 2);
  tail.scale(0.25, 1, 1);
  tail.translate(0, 0, -0.62);
  const eyeL = at(new THREE.SphereGeometry(0.06, 5, 4), 0.14, 0.07, 0.3);
  const eyeR = at(new THREE.SphereGeometry(0.06, 5, 4), -0.14, 0.07, 0.3);
  return mergeParts([
    { geo: body, color: '#ffffff' },
    { geo: tail, color: '#e8e8e8', tail: 1 },
    { geo: eyeL, color: '#101010' },
    { geo: eyeR, color: '#101010' },
  ]);
}

// ---------------------------------------------------------------------------------------------
// Boats, lighthouse, pier
function hullShape(len: number, beam: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, len / 2);
  s.quadraticCurveTo(beam / 2, len / 4, beam / 2, -len / 2 + 0.2);
  s.lineTo(-beam / 2, -len / 2 + 0.2);
  s.quadraticCurveTo(-beam / 2, len / 4, 0, len / 2);
  return s;
}

function hull(len: number, beam: number, depth: number): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(hullShape(len, beam), { depth, bevelEnabled: false });
  g.rotateX(-Math.PI / 2); // shape XY -> XZ, extrude along +y
  // taper the bottom so it looks like a hull
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) < depth * 0.5) p.setX(i, p.getX(i) * 0.55);
  }
  return g;
}

export function rowboatGeometry(): THREE.BufferGeometry {
  return mergeParts([
    { geo: at(hull(3.2, 1.3, 0.35), 0, -0.15, 0), color: '#1f5fa8' },
    { geo: at(hull(3.1, 1.24, 0.18), 0, 0.2, 0), color: '#f4f1ea' },
    { geo: at(new THREE.BoxGeometry(1.1, 0.06, 0.3), 0, 0.3, 0.2), color: '#8a6440' },
    { geo: at(new THREE.BoxGeometry(1.1, 0.06, 0.3), 0, 0.3, -0.7), color: '#8a6440' },
  ]);
}

export function sailboatGeometry(): THREE.BufferGeometry {
  const sail = new THREE.Shape();
  sail.moveTo(0, 0);
  sail.lineTo(0, 6);
  sail.lineTo(-2.6, 0.2);
  sail.lineTo(0, 0);
  const sailGeo = new THREE.ShapeGeometry(sail);
  sailGeo.rotateY(Math.PI / 2);
  sailGeo.translate(0, 1.2, 0.3);
  const jib = new THREE.Shape();
  jib.moveTo(0, 0);
  jib.lineTo(0, 4.6);
  jib.lineTo(1.7, 0.2);
  jib.lineTo(0, 0);
  const jibGeo = new THREE.ShapeGeometry(jib);
  jibGeo.rotateY(Math.PI / 2);
  jibGeo.translate(0, 1.2, 0.55);
  const back = (g: THREE.BufferGeometry) => {
    const b = g.clone();
    b.scale(-1, 1, 1); // mirrored copy so the sail is visible from both sides with a lit material
    return b;
  };
  return mergeParts([
    { geo: at(hull(4.6, 1.5, 0.6), 0, -0.2, 0), color: '#fbfbf7' },
    { geo: at(new THREE.BoxGeometry(0.9, 0.4, 1.4), 0, 0.55, -0.6), color: '#e9e5dc' },
    { geo: at(new THREE.CylinderGeometry(0.05, 0.06, 6.6, 6), 0, 3.9, 0.3), color: '#d8d8d8' },
    { geo: sailGeo, color: '#ffffff' },
    { geo: back(sailGeo), color: '#f4f4f4' },
    { geo: jibGeo, color: '#ffffff' },
    { geo: back(jibGeo), color: '#f4f4f4' },
  ]);
}

export function lighthouseGeometry(): THREE.BufferGeometry {
  const parts: Part[] = [
    { geo: at(new THREE.CylinderGeometry(1.6, 1.9, 1, 10), 0, 0.5, 0), color: '#b8ad9c' },
  ];
  const bands = 5;
  for (let i = 0; i < bands; i++) {
    const r0 = 1.3 - i * 0.12;
    parts.push({ geo: at(new THREE.CylinderGeometry(r0 - 0.12, r0, 1.4, 12), 0, 1.7 + i * 1.4, 0), color: i % 2 ? '#d9312b' : '#f7f5ef' });
  }
  parts.push({ geo: at(new THREE.CylinderGeometry(1.0, 1.0, 0.2, 12), 0, 8.4, 0), color: '#333333' });
  parts.push({ geo: at(new THREE.CylinderGeometry(0.62, 0.62, 1.1, 10), 0, 9.05, 0), color: '#fff2b0' });
  parts.push({ geo: at(new THREE.ConeGeometry(0.95, 1.2, 12), 0, 10.2, 0), color: '#c2271f' });
  return mergeParts(parts);
}

/** Pier along +z from the origin: deck planks and posts. */
export function pierGeometry(length: number): THREE.BufferGeometry {
  const parts: Part[] = [];
  parts.push({ geo: at(new THREE.BoxGeometry(2.4, 0.18, length), 0, 1.05, length / 2), color: '#9b7148' });
  for (let i = 0; i <= length; i += 2.2) {
    parts.push({ geo: at(new THREE.BoxGeometry(2.5, 0.08, 0.12), 0, 1.16, i), color: '#7c5836' });
    for (const sx of [-1.1, 1.1]) {
      parts.push({ geo: at(new THREE.CylinderGeometry(0.13, 0.13, 4, 6), sx, -0.9, i), color: '#6a4a2c' });
    }
  }
  return mergeParts(parts);
}

// ---------------------------------------------------------------------------------------------
// Animals
export function turtleParts() {
  const shell = new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  shell.scale(1.05, 0.5, 1.3);
  const belly = new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  belly.scale(0.95, 0.18, 1.2);
  const head = at(new THREE.SphereGeometry(0.36, 8, 6).scale(0.9, 0.8, 1.2), 0, 0.05, 1.5);
  const body = mergeParts([
    { geo: shell, color: '#7a5a2a' },
    { geo: belly, color: '#e2c98f' },
    { geo: head, color: '#8e7a4e' },
    { geo: at(new THREE.SphereGeometry(0.05, 5, 4), 0.2, 0.15, 1.78), color: '#111111' },
    { geo: at(new THREE.SphereGeometry(0.05, 5, 4), -0.2, 0.15, 1.78), color: '#111111' },
  ]);
  const flipper = mergeParts([{ geo: at(new THREE.SphereGeometry(1, 8, 4).scale(0.9, 0.08, 0.32), 0.85, 0, 0), color: '#8e7a4e' }]);
  return { body, flipper };
}

/** Gull wing, pivot at the body (x = 0), pointing +x. */
export function gullParts() {
  const body = mergeParts([
    { geo: new THREE.SphereGeometry(0.25, 6, 5).scale(0.8, 0.7, 2), color: '#ffffff' },
    { geo: at(new THREE.ConeGeometry(0.06, 0.25, 4).rotateX(Math.PI / 2), 0, 0, 0.6), color: '#f0b429' },
  ]);
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0.2);
  wingShape.lineTo(1.4, 0.05);
  wingShape.lineTo(1.6, -0.15);
  wingShape.lineTo(0, -0.25);
  const wg = new THREE.ShapeGeometry(wingShape);
  wg.rotateX(-Math.PI / 2);
  const wgBack = wg.clone().rotateX(Math.PI);
  const wing = mergeParts([
    { geo: wg, color: '#f2f2f2' },
    { geo: wgBack, color: '#d9d9d9' },
  ]);
  return { body, wing };
}

export function cloudGeometry(seed: number): THREE.BufferGeometry {
  const parts: Part[] = [];
  const n = 5 + (seed % 3);
  for (let i = 0; i < n; i++) {
    const r = 3 + ((seed * 7 + i * 13) % 5);
    const g = new THREE.IcosahedronGeometry(r, 1);
    g.scale(1, 0.62, 1);
    g.translate((i - n / 2) * 4.2, ((i * 5 + seed) % 3) * 0.8, ((i * 3 + seed) % 4) - 2);
    parts.push({ geo: g, color: '#ffffff' });
  }
  return mergeParts(parts);
}
