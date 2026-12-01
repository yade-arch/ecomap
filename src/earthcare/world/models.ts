// My World v2 — more procedural models: Aegean houses, seabed life, recognisable litter, shop
// decorations and the distant hills. Same conventions as geometry.ts (one geometry per model with
// vertex colours, aFoliage = sway weight).
import * as THREE from 'three';

import { mergeParts, sailboatGeometry } from './geometry';

type Part = Parameters<typeof mergeParts>[0][number];
const at = (geo: THREE.BufferGeometry, x: number, y: number, z: number) => geo.translate(x, y, z);

/** Whitewashed Aegean house with a terracotta roof (Marmaris style). */
export function houseGeometry(): THREE.BufferGeometry {
  const roof = new THREE.ConeGeometry(1.75, 1.0, 4);
  roof.rotateY(Math.PI / 4);
  roof.translate(0, 2.55, 0);
  return mergeParts([
    { geo: at(new THREE.BoxGeometry(2.4, 2.0, 2.4), 0, 1.0, 0), color: '#f7f3ea' },
    { geo: roof, color: '#c4572f' },
    { geo: at(new THREE.BoxGeometry(0.5, 0.8, 0.05), 0.5, 0.75, 1.21), color: '#2f6fa6' },
    { geo: at(new THREE.BoxGeometry(0.45, 0.45, 0.05), -0.55, 1.3, 1.21), color: '#2f6fa6' },
  ]);
}

export function pebbleGeometry(): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(0.35, 0);
  g.scale(1.3, 0.45, 1);
  return mergeParts([{ geo: g, color: '#ffffff' }]);
}

export function starfishGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 0.5 : 0.18;
    const a = (i / 10) * Math.PI * 2;
    if (i === 0) s.moveTo(Math.sin(a) * r, Math.cos(a) * r);
    else s.lineTo(Math.sin(a) * r, Math.cos(a) * r);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 1 });
  g.rotateX(-Math.PI / 2);
  return mergeParts([{ geo: g, color: '#ffffff' }]);
}

export function urchinGeometry(): THREE.BufferGeometry {
  const parts: Part[] = [{ geo: new THREE.IcosahedronGeometry(0.22, 1), color: '#3b1f47' }];
  const ico = new THREE.IcosahedronGeometry(1, 1);
  const p = ico.attributes.position as THREE.BufferAttribute;
  const seen = new Set<string>();
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < p.count; i++) {
    const v = new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)).normalize();
    const key = v
      .toArray()
      .map((x) => x.toFixed(2))
      .join();
    if (seen.has(key) || v.y < -0.3) continue;
    seen.add(key);
    const spine = new THREE.ConeGeometry(0.025, 0.42, 4);
    spine.translate(0, 0.39, 0);
    spine.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, v));
    parts.push({ geo: spine, color: '#2a1636' });
  }
  return mergeParts(parts);
}

/** Crab (walks sideways along x). */
export function crabGeometry(): THREE.BufferGeometry {
  const parts: Part[] = [
    { geo: new THREE.SphereGeometry(0.32, 8, 5).scale(1.25, 0.45, 1), color: '#d8432b' },
    { geo: at(new THREE.SphereGeometry(0.11, 6, 4).scale(1, 0.7, 1.4), 0.2, 0.05, 0.4), color: '#e0522f' },
    { geo: at(new THREE.SphereGeometry(0.11, 6, 4).scale(1, 0.7, 1.4), -0.2, 0.05, 0.4), color: '#e0522f' },
    { geo: at(new THREE.SphereGeometry(0.035, 5, 4), 0.1, 0.17, 0.26), color: '#111111' },
    { geo: at(new THREE.SphereGeometry(0.035, 5, 4), -0.1, 0.17, 0.26), color: '#111111' },
  ];
  for (let i = 0; i < 3; i++) {
    for (const side of [-1, 1]) {
      const leg = new THREE.CylinderGeometry(0.025, 0.02, 0.42, 4);
      leg.rotateZ(side * 1.0);
      leg.translate(side * 0.44, -0.06, -0.16 + i * 0.14);
      parts.push({ geo: leg, color: '#b9361f' });
    }
  }
  return mergeParts(parts);
}

// ---- litter: things people recognise at a glance ------------------------------------------
/** Labelled plastic bottle (stands along +y; tilt it to lay it down). */
export function bottleGeometry(): THREE.BufferGeometry {
  return mergeParts([
    { geo: at(new THREE.CylinderGeometry(0.15, 0.15, 0.62, 10), 0, 0.31, 0), color: '#b4e2f2' },
    { geo: at(new THREE.CylinderGeometry(0.153, 0.153, 0.2, 10), 0, 0.33, 0), color: '#e63946' },
    { geo: at(new THREE.CylinderGeometry(0.06, 0.15, 0.18, 10), 0, 0.71, 0), color: '#b4e2f2' },
    { geo: at(new THREE.CylinderGeometry(0.068, 0.068, 0.09, 10), 0, 0.84, 0), color: '#1d4ed8' },
  ]);
}

export function canGeometry(): THREE.BufferGeometry {
  return mergeParts([
    { geo: at(new THREE.CylinderGeometry(0.13, 0.13, 0.4, 12), 0, 0.2, 0), color: '#d7261e' },
    { geo: at(new THREE.CylinderGeometry(0.131, 0.131, 0.08, 12), 0, 0.22, 0), color: '#f4f4f4' },
    { geo: at(new THREE.CylinderGeometry(0.115, 0.13, 0.04, 12), 0, 0.42, 0), color: '#c9ced3' },
  ]);
}

export function cupGeometry(): THREE.BufferGeometry {
  return mergeParts([
    { geo: at(new THREE.CylinderGeometry(0.2, 0.14, 0.42, 10), 0, 0.21, 0), color: '#f4f4f0' },
    { geo: at(new THREE.CylinderGeometry(0.205, 0.205, 0.04, 10), 0, 0.42, 0), color: '#2a9d8f' },
  ]);
}

/** Crisp packet: a squashed, crinkled pillow with a bright print. */
export function wrapperGeometry(): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(0.75, 0.14, 0.5, 6, 1, 4);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    p.setY(i, p.getY(i) * (1 - Math.abs(x) * 1.1) + Math.sin(x * 14 + p.getZ(i) * 9) * 0.02 + 0.07);
  }
  return mergeParts([
    { geo: g, color: '#f2b705' },
    { geo: at(new THREE.BoxGeometry(0.32, 0.15, 0.32), 0, 0.07, 0), color: '#d62828' },
  ]);
}

/** Plastic carrier bag: crumpled, white with a blue handle edge. */
export function bagGeometry(): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(0.42, 1);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const w = 1 + 0.28 * Math.sin(p.getX(i) * 9) * Math.cos(p.getZ(i) * 7);
    p.setXYZ(i, p.getX(i) * w * 1.25, p.getY(i) * 0.22 + 0.07, p.getZ(i) * w);
  }
  return mergeParts([
    { geo: g, color: '#f3f3ee' },
    { geo: at(new THREE.TorusGeometry(0.12, 0.025, 4, 8).rotateX(Math.PI / 2), 0.35, 0.12, 0), color: '#3b82f6' },
  ]);
}

// ---- seabed & shop -------------------------------------------------------------------------
export function coralGeometry(color: string): THREE.BufferGeometry {
  const parts: Part[] = [];
  for (let i = 0; i < 7; i++) {
    const h = 0.5 + (i % 3) * 0.2;
    const tilt = 0.25 + (i % 2) * 0.3;
    const rot = i * 0.9;
    const x = Math.sin(i * 2.4) * 0.15;
    const z = Math.cos(i * 2.4) * 0.15;
    const g = new THREE.CylinderGeometry(0.06, 0.1, h, 5).translate(0, h / 2, 0).rotateZ(tilt).rotateY(rot).translate(x, 0, z);
    const tip = new THREE.SphereGeometry(0.09, 5, 4).translate(0, h, 0).rotateZ(tilt).rotateY(rot).translate(x, 0, z);
    parts.push({ geo: g, color }, { geo: tip, color });
  }
  return mergeParts(parts);
}

export function spongeGeometry(): THREE.BufferGeometry {
  return mergeParts([
    { geo: at(new THREE.CylinderGeometry(0.28, 0.22, 0.7, 9), 0, 0.35, 0), color: '#e9b627' },
    { geo: at(new THREE.CylinderGeometry(0.17, 0.17, 0.06, 9), 0, 0.7, 0), color: '#7a4e0e' },
  ]);
}

/** Tall kelp ribbon, 1 unit high (aFoliage = bend weight). */
export function kelpGeometry(): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(0.35, 1, 1, 8);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) + 0.5;
    p.setXYZ(i, p.getX(i) * (0.6 + 0.4 * Math.sin(y * 3.1)), y, Math.sin(y * 6) * 0.06);
  }
  const g2 = g.clone().rotateY(Math.PI / 2);
  return mergeParts([
    { geo: g, color: '#7a8f24', foliage: 1 },
    { geo: g2, color: '#5f7a1c', foliage: 1 },
  ]);
}

export function oleanderGeometry(): THREE.BufferGeometry {
  const parts: Part[] = [
    { geo: at(new THREE.IcosahedronGeometry(0.75, 0), 0, 0.6, 0), color: '#3f7d3a', foliage: 1 },
    { geo: at(new THREE.IcosahedronGeometry(0.55, 0), 0.5, 0.5, 0.2), color: '#4a8a40', foliage: 1 },
  ];
  for (let i = 0; i < 10; i++) {
    const a = i * 2.1;
    parts.push({
      geo: at(new THREE.IcosahedronGeometry(0.14, 0), Math.sin(a) * 0.62, 0.65 + (i % 3) * 0.25, Math.cos(a) * 0.55),
      color: i % 3 === 0 ? '#ffffff' : '#ec4899',
    });
  }
  return mergeParts(parts);
}

export function lavenderGeometry(): THREE.BufferGeometry {
  const parts: Part[] = [];
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9;
    const x = Math.sin(a) * 0.18;
    const z = Math.cos(a) * 0.18;
    parts.push({ geo: at(new THREE.CylinderGeometry(0.015, 0.02, 0.6, 3), x, 0.3, z), color: '#6b8e3a', foliage: 1 });
    parts.push({ geo: at(new THREE.CylinderGeometry(0.05, 0.04, 0.22, 5), x, 0.68, z), color: '#8b5cf6', foliage: 1 });
  }
  return mergeParts(parts);
}

/** Bottlenose dolphin facing +z, ~2.4 units long. */
export function dolphinGeometry(): THREE.BufferGeometry {
  const body = new THREE.SphereGeometry(0.5, 12, 8).scale(0.55, 0.6, 2.3);
  const belly = new THREE.SphereGeometry(0.5, 10, 6).scale(0.45, 0.4, 1.9).translate(0, -0.1, 0.05);
  const beak = new THREE.CylinderGeometry(0.07, 0.12, 0.4, 6).rotateX(Math.PI / 2).translate(0, -0.05, 1.3);
  const fin = new THREE.ConeGeometry(0.18, 0.5, 4).scale(0.3, 1, 1).rotateX(-0.5).translate(0, 0.42, -0.1);
  const fluke = new THREE.ConeGeometry(0.45, 0.25, 3).scale(1.4, 0.25, 1).rotateX(Math.PI / 2).translate(0, 0, -1.25);
  return mergeParts([
    { geo: body, color: '#6f8796' },
    { geo: belly, color: '#d9e2e7' },
    { geo: beak, color: '#7f95a3' },
    { geo: fin, color: '#5e7685' },
    { geo: fluke, color: '#5e7685' },
    { geo: at(new THREE.SphereGeometry(0.04, 5, 4), 0.2, 0.08, 0.85), color: '#111111' },
    { geo: at(new THREE.SphereGeometry(0.04, 5, 4), -0.2, 0.08, 0.85), color: '#111111' },
  ]);
}

function hull(len: number, beam: number, depth: number) {
  const s = new THREE.Shape();
  s.moveTo(0, len / 2);
  s.quadraticCurveTo(beam / 2, len / 4, beam / 2, -len / 2 + 0.25);
  s.lineTo(-beam / 2, -len / 2 + 0.25);
  s.quadraticCurveTo(-beam / 2, len / 4, 0, len / 2);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) if (p.getY(i) < depth * 0.5) p.setX(i, p.getX(i) * 0.55);
  return g;
}

/** Small Turkish fishing boat (kayık) with a cabin, facing +z. */
export function fishingBoatGeometry(hullColor = '#c0392b'): THREE.BufferGeometry {
  return mergeParts([
    { geo: at(hull(4.2, 1.6, 0.55), 0, -0.25, 0), color: hullColor },
    { geo: at(hull(4.1, 1.54, 0.22), 0, 0.28, 0), color: '#f7f4ec' },
    { geo: at(new THREE.BoxGeometry(1.0, 0.9, 1.1), 0, 0.95, -0.6), color: '#f7f4ec' },
    { geo: at(new THREE.BoxGeometry(1.15, 0.1, 1.25), 0, 1.45, -0.6), color: '#2f6fa6' },
    { geo: at(new THREE.BoxGeometry(0.8, 0.3, 0.05), 0, 1.1, -0.04), color: '#9fd3f2' },
    { geo: at(new THREE.CylinderGeometry(0.04, 0.04, 1.6, 5), 0, 1.6, 0.9), color: '#d8d8d8' },
  ]);
}

/** Concatenate merged geometries (same attribute layout as mergeParts). */
export function concat(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color', 'aFoliage', 'aTail']) {
    const attrs = list.map((g) => g.attributes[name] as THREE.BufferAttribute);
    const merged = new Float32Array(attrs.reduce((n, a) => n + a.array.length, 0));
    let off = 0;
    for (const a of attrs) {
      merged.set(a.array as Float32Array, off);
      off += a.array.length;
    }
    out.setAttribute(name, new THREE.BufferAttribute(merged, attrs[0].itemSize));
  }
  out.computeBoundingSphere();
  return out;
}

/** Sailboat with a coloured sail stripe (shop variants). */
export function sailboatVariant(stripe: string): THREE.BufferGeometry {
  const band = new THREE.Shape();
  band.moveTo(0, 0.6);
  band.lineTo(0, 1.5);
  band.lineTo(-2.25, 0.62);
  band.lineTo(-2.4, 0.3);
  band.lineTo(0, 0.6);
  const g = new THREE.ShapeGeometry(band).rotateY(Math.PI / 2).translate(0.02, 1.2, 0.3);
  const g2 = g.clone().scale(-1, 1, 1);
  return concat([
    sailboatGeometry(),
    mergeParts([
      { geo: g, color: stripe },
      { geo: g2, color: stripe },
    ]),
  ]);
}

function rockLump(r: number) {
  const g = new THREE.DodecahedronGeometry(r, 0);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const k = 0.8 + 0.35 * Math.abs(Math.sin(p.getX(i) * 3.1 + p.getZ(i) * 2.3));
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 1.1, p.getZ(i) * k);
  }
  return g;
}

/** Natural sea arch rising from the water. */
export function archGeometry(): THREE.BufferGeometry {
  const g = new THREE.TorusGeometry(3, 1.3, 7, 12, Math.PI);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const k = 0.85 + 0.3 * Math.abs(Math.sin(p.getX(i) * 2.1 + p.getY(i) * 1.7));
    p.setXYZ(i, p.getX(i) * (0.95 + 0.1 * k), p.getY(i) * k, p.getZ(i) * k);
  }
  return mergeParts([
    { geo: g, color: '#a09484' },
    { geo: at(rockLump(2.2), -3, -0.8, 0), color: '#8a7f70' },
    { geo: at(rockLump(1.8), 3.2, -0.6, 0.4), color: '#958a7b' },
  ]);
}

/** Ring of distant hills around the world, seen through the haze. */
export function mountainRingGeometry(inner: number, outer: number, seed: number): THREE.BufferGeometry {
  const seg = 120;
  const rows = 6;
  const pos: number[] = [];
  const col: number[] = [];
  const low = new THREE.Color('#58784f');
  const high = new THREE.Color('#7f9184');
  const c = new THREE.Color();
  const vtx = (a: number, t: number) => {
    const r = inner + (outer - inner) * t;
    const n = Math.sin(a * 5 + seed) * 0.5 + Math.sin(a * 11 + seed * 2.3) * 0.3 + Math.sin(a * 23 + seed * 0.7) * 0.2;
    const h = Math.max(0, (30 + n * 28) * Math.sin(t * Math.PI)) + 2;
    pos.push(Math.sin(a) * r, h - 5, Math.cos(a) * r);
    c.copy(low).lerp(high, Math.min(1, h / 60));
    col.push(c.r, c.g, c.b);
  };
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2;
    const a1 = ((i + 1) / seg) * Math.PI * 2;
    for (let j = 0; j < rows; j++) {
      const t0 = j / rows;
      const t1 = (j + 1) / rows;
      vtx(a0, t0);
      vtx(a0, t1);
      vtx(a1, t1);
      vtx(a0, t0);
      vtx(a1, t1);
      vtx(a1, t0);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}


// ---------------------------------------------------------------------------------------------
// Floating island
// ---------------------------------------------------------------------------------------------
type HeightFn = (x: number, z: number) => number;

/** Rocky underside of the floating island, its top edge following the terrain / sea level. */
export function islandBaseGeometry(radius: number, center: THREE.Vector3, h: HeightFn): THREE.BufferGeometry {
  const seg = 128;
  const ys = [0, -1.6, -7, -15, -26, -38, -52, -64];
  const rf = [1, 1, 0.99, 0.93, 0.8, 0.6, 0.38, 0.16];
  const ring = (a: number, row: number) => {
    const rx = Math.sin(a);
    const rz = Math.cos(a);
    const top = Math.max(h(center.x + rx * radius, center.z + rz * radius), 0) + 0.05;
    const jag = row >= 2 ? 1 + 0.07 * Math.sin(a * 7 + row * 1.7) + 0.05 * Math.sin(a * 17 + row) : 1;
    const r = radius * rf[row] * jag * 0.997;
    const y = row === 0 ? top : row === 1 ? Math.min(top - 1.6, -1.2) : ys[row] + Math.sin(a * 5 + row) * 1.5;
    return { p: new THREE.Vector3(center.x + rx * r, y, center.z + rz * r), water: top < 0.2 };
  };
  const colors = (row: number, water: boolean) =>
    row === 0 ? (water ? '#3aa7c9' : '#5d9a3e') : row === 1 ? (water ? '#2f8fb0' : '#7a5b3a') : row <= 3 ? '#8b6b46' : row <= 5 ? '#7d746a' : '#625b54';
  const pos: number[] = [];
  const col: number[] = [];
  const c = new THREE.Color();
  const push = (v: THREE.Vector3, hex: string) => {
    pos.push(v.x, v.y, v.z);
    c.set(hex);
    col.push(c.r, c.g, c.b);
  };
  const apex = new THREE.Vector3(center.x, -74, center.z);
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2;
    const a1 = ((i + 1) / seg) * Math.PI * 2;
    for (let row = 0; row < ys.length - 1; row++) {
      const p00 = ring(a0, row);
      const p01 = ring(a1, row);
      const p10 = ring(a0, row + 1);
      const p11 = ring(a1, row + 1);
      const hex = colors(row, p00.water);
      push(p00.p, hex); push(p10.p, hex); push(p11.p, hex);
      push(p00.p, hex); push(p11.p, hex); push(p01.p, hex);
    }
    const last = ys.length - 1;
    const b0 = ring(a0, last);
    const b1 = ring(a1, last);
    push(b0.p, '#58524c'); push(apex, '#4d4843'); push(b1.p, '#58524c');
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** Curtain of water pouring off the island wherever the rim is sea. uv.y = 0 at the top. */
export function waterfallGeometry(radius: number, center: THREE.Vector3, h: HeightFn): THREE.BufferGeometry {
  const seg = 256;
  const rows = 14;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let col = 0;
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    const x = center.x + Math.sin(a) * radius;
    const z = center.z + Math.cos(a) * radius;
    const water = h(x, z) < -0.3;
    if (!water) {
      col = 0;
      continue;
    }
    for (let r = 0; r <= rows; r++) {
      const t = r / rows;
      const out = 1.8 * Math.sin(t * Math.PI * 0.5) + t * 2;
      pos.push(x + Math.sin(a) * out, 0.02 - t * 56, z + Math.cos(a) * out);
      uv.push(i / seg, t);
    }
    if (col > 0) {
      const base = pos.length / 3 - (rows + 1);
      const prev = base - (rows + 1);
      for (let r = 0; r < rows; r++) idx.push(prev + r, base + r, base + r + 1, prev + r, base + r + 1, prev + r + 1);
    }
    col++;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

export function turbineTowerGeometry(): THREE.BufferGeometry {
  return mergeParts([
    { geo: at(new THREE.CylinderGeometry(0.32, 0.6, 16, 10), 0, 8, 0), color: '#f4f6f7' },
    { geo: at(new THREE.BoxGeometry(1.1, 1.0, 2.6), 0, 16, 0.2), color: '#e9edf0' },
    { geo: at(new THREE.SphereGeometry(0.5, 8, 6), 0, 16, 1.4), color: '#dfe5e9' },
  ]);
}

/** Three blades around the hub (rotate the mesh around z). */
export function turbineBladesGeometry(): THREE.BufferGeometry {
  const parts: Part[] = [];
  for (let i = 0; i < 3; i++) {
    const b = new THREE.BoxGeometry(0.55, 7.5, 0.12).translate(0.1, 3.9, 0).rotateZ((i / 3) * Math.PI * 2);
    parts.push({ geo: b, color: '#ffffff' });
  }
  return mergeParts(parts);
}

/** 2 x 3 solar panels on a frame, tilted to the sun. */
export function solarArrayGeometry(): THREE.BufferGeometry {
  const parts: Part[] = [];
  for (let r = 0; r < 2; r++)
    for (let c = 0; c < 3; c++) {
      const x = (c - 1) * 2.4;
      const z = r * 2.6;
      parts.push({ geo: new THREE.BoxGeometry(2.2, 0.1, 1.6).rotateX(-0.45).translate(x, 1.1, z), color: '#1f3f8f' });
      parts.push({ geo: new THREE.BoxGeometry(2.24, 0.04, 0.06).rotateX(-0.45).translate(x, 1.16, z), color: '#c9d6e3' });
      parts.push({ geo: at(new THREE.CylinderGeometry(0.06, 0.06, 1.1, 5), x, 0.55, z), color: '#8a96a3' });
    }
  return mergeParts(parts);
}
