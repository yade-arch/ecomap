// My World v2 — more procedural models: Aegean houses, seabed life, recognisable litter, shop
// decorations and the distant hills. Same conventions as geometry.ts (one geometry per model with
// vertex colours, aFoliage = sway weight).
import * as THREE from 'three';

import { blob, mergeParts, sailboatGeometry, sculpt } from './geometry';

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
  // 5 ruffled fronds on a short stipe, olive-brown at the holdfast to golden at the tips,
  // with small gas bladders; smooth-shaded
  const SEG = 12;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const base = new THREE.Color('#3d3510');
  const mid = new THREE.Color('#6f7f1e');
  const tip = new THREE.Color('#c9b843');
  const c = new THREE.Color();
  const fronds = [
    { a: 0.3, h: 1.0, w: 0.2, ph: 0 },
    { a: 1.6, h: 0.85, w: 0.18, ph: 1.3 },
    { a: 2.9, h: 0.95, w: 0.19, ph: 2.1 },
    { a: 4.1, h: 0.75, w: 0.17, ph: 3.4 },
    { a: 5.3, h: 0.9, w: 0.18, ph: 4.2 },
  ];
  const bladders: Part[] = [];
  for (const f of fronds) {
    const dx = Math.cos(f.a);
    const dz = Math.sin(f.a);
    const first = pos.length / 3;
    for (let i = 0; i <= SEG; i++) {
      const t = i / SEG;
      const half = f.w * (0.25 + 0.75 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.92)) * (1 - t * 0.35) + 0.01;
      const lean = 0.18 * t * t;
      const sway = Math.sin(t * 5 + f.ph) * 0.05;
      const cx = dx * (0.04 + lean) + -dz * sway;
      const cz = dz * (0.04 + lean) + dx * sway;
      const y = f.h * t;
      const ruffle = Math.sin(t * 22 + f.ph) * 0.035 * t; // wavy edges
      // ribbon spans across (-dz, dx); edges ruffle along the lean direction
      pos.push(cx - -dz * half + dx * ruffle, y, cz - dx * half + dz * ruffle, cx + -dz * half - dx * ruffle, y, cz + dx * half - dz * ruffle);
      if (t < 0.45) c.copy(base).lerp(mid, t / 0.45);
      else c.copy(mid).lerp(tip, (t - 0.45) / 0.55);
      col.push(c.r, c.g, c.b, c.r * 0.88, c.g * 0.88, c.b * 0.88);
      if (i > 0) {
        const a0 = first + (i - 1) * 2;
        idx.push(a0, a0 + 1, a0 + 2, a0 + 1, a0 + 3, a0 + 2);
      }
      if (i === 3 || i === 7) bladders.push({ geo: at(new THREE.SphereGeometry(0.035, 7, 5), cx, y, cz), color: '#a2922e', foliage: 1 });
    }
  }
  const fr = new THREE.BufferGeometry();
  fr.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  fr.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  fr.setIndex(idx);
  fr.computeVertexNormals();
  const holdfast = at(new THREE.SphereGeometry(0.09, 8, 5).scale(1, 0.5, 1), 0, 0.01, 0);
  return mergeParts([{ geo: fr, color: 'vertex', foliage: 1 }, { geo: holdfast, color: '#3a3112' }, ...bladders]);
}

export function oleanderGeometry(): THREE.BufferGeometry {
  // leafy shrub (sculpted, two-tone) dotted with pink and white blossom clusters
  const dark = new THREE.Color('#2f6a2e');
  const lit = new THREE.Color('#5c9b45');
  const c = new THREE.Color();
  const shrub = (x: number, y: number, z: number, r: number) =>
    sculpt(blob(r, 2), r * 0.18, 4.5, (_x, yy, _z, ny, n) => c.copy(dark).lerp(lit, Math.min(1, Math.max(0, ny * 0.6 + n * 0.3 + yy * 0.3))).clone()).translate(x, y, z);
  const parts: Part[] = [
    { geo: shrub(0, 0.62, 0, 0.72), color: 'vertex', foliage: 1 },
    { geo: shrub(0.5, 0.5, 0.25, 0.5), color: 'vertex', foliage: 1 },
    { geo: shrub(-0.45, 0.45, -0.2, 0.48), color: 'vertex', foliage: 1 },
    { geo: at(new THREE.CylinderGeometry(0.05, 0.08, 0.4, 6), 0, 0.2, 0), color: '#5b4326' },
  ];
  for (let i = 0; i < 14; i++) {
    const a = i * 2.39996;
    const h = 0.55 + (i % 4) * 0.17;
    const r = 0.5 + ((i * 7) % 5) * 0.06;
    const x = Math.sin(a) * r;
    const z = Math.cos(a) * r * 0.85;
    const col = i % 4 === 0 ? '#fdf2f8' : i % 4 === 1 ? '#f472b6' : '#ec4899';
    for (let k = 0; k < 3; k++) {
      const b = k * 2.1;
      parts.push({ geo: at(new THREE.SphereGeometry(0.075, 7, 5).scale(1, 0.6, 1), x + Math.sin(b) * 0.07, h + 0.02 * k, z + Math.cos(b) * 0.07), color: col });
    }
    parts.push({ geo: at(new THREE.SphereGeometry(0.03, 5, 4), x, h + 0.05, z), color: '#fde68a' });
  }
  return mergeParts(parts);
}

export function lavenderGeometry(): THREE.BufferGeometry {
  // silver-green leaf tuft with slender stems, each topped by a spike of tiny florets
  const parts: Part[] = [
    { geo: at(new THREE.SphereGeometry(0.22, 10, 6).scale(1, 0.45, 1), 0, 0.08, 0), color: '#7f9a6a', foliage: 1 },
  ];
  const spike = new THREE.Color();
  for (let i = 0; i < 9; i++) {
    const a = i * 2.39996;
    const lean = 0.12 + (i % 3) * 0.05;
    const h = 0.55 + (i % 4) * 0.07;
    const tx = Math.sin(a) * lean;
    const tz = Math.cos(a) * lean;
    const stem = new THREE.CylinderGeometry(0.008, 0.012, h, 4);
    stem.translate(0, h / 2, 0);
    stem.rotateX(Math.atan2(tz, h) * 0.9);
    stem.rotateZ(-Math.atan2(tx, h) * 0.9);
    parts.push({ geo: stem, color: '#6f8f45', foliage: 1 });
    for (let k = 0; k < 6; k++) {
      const t = k / 5;
      spike.set('#5b3fa8').lerp(new THREE.Color('#b8a1ff'), t);
      parts.push({
        geo: at(new THREE.SphereGeometry(0.032 - t * 0.012, 6, 4).scale(1, 1.3, 1), tx * (1 + t * 0.25), h + t * 0.2, tz * (1 + t * 0.25)),
        color: `#${spike.getHexString()}`,
        foliage: 1,
      });
    }
  }
  return mergeParts(parts);
}

/** Bottlenose dolphin facing +z, ~2.6 units long: a smooth lofted body (rostrum, melon, tail
 *  stock) with countershading (dark back, grey flanks, pale belly), a swept dorsal fin, pectoral
 *  flippers and crescent flukes. */
export function dolphinGeometry(): THREE.BufferGeometry {
  // body profile along z: [z, half-width, half-height, centre y]
  const prof: [number, number, number, number][] = [
    [-1.32, 0.05, 0.07, 0.02],
    [-1.15, 0.07, 0.12, 0.03],
    [-0.9, 0.12, 0.2, 0.04],
    [-0.6, 0.2, 0.28, 0.04],
    [-0.3, 0.27, 0.34, 0.03],
    [0.0, 0.31, 0.37, 0.02],
    [0.3, 0.31, 0.35, 0.0],
    [0.55, 0.28, 0.31, -0.01],
    [0.75, 0.23, 0.26, 0.0],
    [0.9, 0.18, 0.21, 0.01], // melon
    [1.0, 0.12, 0.13, -0.04],
    [1.05, 0.075, 0.07, -0.07], // rostrum (beak)
    [1.22, 0.06, 0.05, -0.08],
    [1.3, 0.03, 0.03, -0.08],
  ];
  const SEG = 20;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const back = new THREE.Color('#3f5f78');
  const flank = new THREE.Color('#8aa3b6');
  const belly = new THREE.Color('#eef3f6');
  const c = new THREE.Color();
  prof.forEach(([z, w, h, cy]) => {
    for (let j = 0; j <= SEG; j++) {
      const a = (j / SEG) * Math.PI * 2;
      const sy = Math.cos(a); // 1 = top, -1 = belly
      const sx = Math.sin(a);
      pos.push(sx * w, cy + sy * h, z);
      // countershading with a soft, slightly wavy flank line
      const line = -0.15 + 0.12 * Math.sin(z * 3.2);
      if (sy > line + 0.25) c.copy(flank).lerp(back, Math.min(1, (sy - line - 0.25) / 0.55));
      else c.copy(belly).lerp(flank, Math.max(0, Math.min(1, (sy - line + 0.15) / 0.4)));
      col.push(c.r, c.g, c.b);
    }
  });
  for (let r = 0; r < prof.length - 1; r++)
    for (let j = 0; j < SEG; j++) {
      const a0 = r * (SEG + 1) + j;
      const b0 = a0 + SEG + 1;
      idx.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1);
    }
  const body = new THREE.BufferGeometry();
  body.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  body.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  body.setIndex(idx);
  body.computeVertexNormals();

  const finShape = (len: number, hgt: number) => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.quadraticCurveTo(len * 0.15, hgt * 0.9, -len * 0.45, hgt);
    s.quadraticCurveTo(-len * 0.35, hgt * 0.45, -len, 0);
    s.lineTo(0, 0);
    return s;
  };
  const thin = (shape: THREE.Shape, depth: number) => {
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: depth * 0.4, bevelSize: depth * 0.4, bevelSegments: 1, curveSegments: 8 });
    g.translate(0, 0, -depth / 2);
    return g;
  };
  // dorsal fin: in the y-z plane, swept back
  const dorsal = thin(finShape(0.42, 0.34), 0.035);
  dorsal.rotateY(Math.PI / 2);
  dorsal.translate(0, 0.33, 0.12);
  // pectoral flippers
  const pec = () => thin(finShape(0.32, 0.12), 0.03);
  const pecL = pec().rotateY(Math.PI / 2).rotateZ(-0.9).translate(0.24, -0.14, 0.5);
  const pecR = pec().rotateY(Math.PI / 2).rotateZ(0.9).translate(-0.24, -0.14, 0.5);
  // flukes: crescent, horizontal
  const fl = new THREE.Shape();
  fl.moveTo(0, 0.06);
  fl.quadraticCurveTo(0.22, 0.02, 0.42, -0.22);
  fl.quadraticCurveTo(0.2, -0.16, 0.04, -0.2);
  fl.lineTo(0, -0.14);
  fl.lineTo(-0.04, -0.2);
  fl.quadraticCurveTo(-0.2, -0.16, -0.42, -0.22);
  fl.quadraticCurveTo(-0.22, 0.02, 0, 0.06);
  const flukes = thin(fl, 0.03);
  flukes.rotateX(-Math.PI / 2);
  flukes.translate(0, 0.02, -1.26);

  const eye = (x: number) => at(new THREE.SphereGeometry(0.028, 8, 6), x, 0.01, 0.86);
  return mergeParts([
    { geo: body, color: 'vertex', tail: 0 },
    { geo: dorsal, color: '#3a5a72' },
    { geo: pecL, color: '#4d6c84' },
    { geo: pecR, color: '#4d6c84' },
    { geo: flukes, color: '#3a5a72', tail: 1 },
    { geo: eye(0.165), color: '#0c1820' },
    { geo: eye(-0.165), color: '#0c1820' },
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
  // Aegean fishing kayık: coloured hull with white sheer stripe and wooden rub rail, white
  // bulwark, wheelhouse with windows and a blue roof, mast with crosstree and lamp, tyre fenders,
  // a net pile and a life ring
  const tyre = (x: number, z: number) => at(new THREE.TorusGeometry(0.16, 0.06, 6, 12).rotateY(Math.PI / 2), x, 0.12, z);
  const win = (x: number, z: number, w: number, side: boolean) =>
    at(side ? new THREE.BoxGeometry(0.03, 0.26, w) : new THREE.BoxGeometry(w, 0.26, 0.03), x, 1.12, z);
  return mergeParts([
    { geo: at(hull(4.2, 1.6, 0.42), 0, -0.3, 0), color: hullColor },
    { geo: at(hull(4.22, 1.62, 0.08), 0, 0.1, 0), color: '#f7f4ec' }, // sheer stripe
    { geo: at(hull(4.16, 1.58, 0.1), 0, 0.17, 0), color: hullColor },
    { geo: at(hull(4.24, 1.64, 0.06), 0, 0.27, 0), color: '#7a5230' }, // rub rail
    { geo: at(hull(4.1, 1.54, 0.16), 0, 0.33, 0), color: '#f7f4ec' }, // bulwark
    { geo: at(hull(3.9, 1.4, 0.03), 0, 0.3, 0), color: '#b48a5c' }, // deck
    // wheelhouse
    { geo: at(new THREE.BoxGeometry(1.05, 0.85, 1.15), 0, 0.88, -0.6), color: '#f7f4ec' },
    { geo: win(0, -0.02, 0.8, false), color: '#8fd0f0' },
    { geo: win(0.53, -0.6, 0.7, true), color: '#8fd0f0' },
    { geo: win(-0.53, -0.6, 0.7, true), color: '#8fd0f0' },
    { geo: at(new THREE.BoxGeometry(1.25, 0.09, 1.38), 0, 1.35, -0.6), color: '#2f6fa6' },
    { geo: at(new THREE.BoxGeometry(1.0, 0.05, 0.05), 0, 1.0, -0.01), color: '#2f6fa6' },
    // mast, crosstree and lamp
    { geo: at(new THREE.CylinderGeometry(0.04, 0.05, 2.0, 6), 0, 1.65, 0.85), color: '#d8d8d8' },
    { geo: at(new THREE.CylinderGeometry(0.025, 0.025, 0.7, 5).rotateZ(Math.PI / 2), 0, 2.25, 0.85), color: '#d8d8d8' },
    { geo: at(new THREE.SphereGeometry(0.07, 8, 6), 0, 2.68, 0.85), color: '#ffe38a' },
    // fenders, nets, life ring, bollard
    { geo: tyre(0.8, 0.6), color: '#222222' },
    { geo: tyre(-0.8, 0.6), color: '#222222' },
    { geo: tyre(0.78, -0.5), color: '#222222' },
    { geo: tyre(-0.78, -0.5), color: '#222222' },
    { geo: at(new THREE.SphereGeometry(0.42, 10, 6).scale(1, 0.4, 0.8), 0.1, 0.45, 1.1), color: '#4a7a6a' },
    { geo: at(new THREE.SphereGeometry(0.18, 8, 5).scale(1, 0.4, 1), -0.25, 0.48, 1.35), color: '#e07a2e' }, // float
    { geo: at(new THREE.TorusGeometry(0.17, 0.05, 6, 14), 0, 0.92, -1.19), color: '#f2622a' },
    { geo: at(new THREE.CylinderGeometry(0.07, 0.08, 0.2, 8), 0, 0.42, 1.75), color: '#3a3a3a' },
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
  return sailboatGeometry(stripe);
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
  const rf = [1, 1, 1, 0.96, 0.86, 0.68, 0.46, 0.22];
  const ring = (a: number, row: number) => {
    const rx = Math.sin(a);
    const rz = Math.cos(a);
    const top = Math.max(h(center.x + rx * radius, center.z + rz * radius), 0) + 0.05;
    // roughness only inwards: anything beyond the radius would be cut away by the clipping planes (holes)
    const jag = row >= 2 ? 1 - 0.05 * (0.5 + 0.5 * Math.sin(a * 7 + row * 1.7)) - 0.04 * (0.5 + 0.5 * Math.sin(a * 17 + row)) : 1;
    const r = radius * rf[row] * jag * 0.995;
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
  const rows = 32;
  const pos: number[] = [];
  const uv: number[] = [];
  const edge: number[] = [];
  const idx: number[] = [];
  let run: number[] = []; // first vertex of each column in the current run
  // 0 at the ends of a run (sides of the fall), 1 in the middle -> soft side edges
  const closeRun = () => {
    const n = run.length;
    run.forEach((first, k) => {
      const e = n > 1 ? Math.min(1, (Math.min(k, n - 1 - k) / (n - 1)) * 6) : 0;
      for (let r = 0; r <= rows; r++) edge[first + r] = e;
    });
    run = [];
  };
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    const x = center.x + Math.sin(a) * radius;
    const z = center.z + Math.cos(a) * radius;
    // only the mouth of the bay (the open-sea side) pours over the edge
    const water = h(x, z) < -0.3 && z - center.z < -radius * 0.6;
    if (!water) {
      closeRun();
      continue;
    }
    const first = pos.length / 3;
    for (let r = 0; r <= rows; r++) {
      const t = r / rows;
      // water shoots out over the lip, then falls in a ballistic curve
      const out = 2.6 * Math.sin(Math.min(1, t * 3) * Math.PI * 0.5) + t * 3.5;
      pos.push(x + Math.sin(a) * out, 0.05 - t * t * 30 - t * 26, z + Math.cos(a) * out);
      uv.push(i / seg, t);
      edge.push(0);
    }
    if (run.length > 0) {
      const prev = run[run.length - 1];
      for (let r = 0; r < rows; r++) idx.push(prev + r, first + r, first + r + 1, prev + r, first + r + 1, prev + r + 1);
    }
    run.push(first);
  }
  closeRun();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aEdge', new THREE.Float32BufferAttribute(edge, 1));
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


// ---------------------------------------------------------------------------------------------
// Pollution: a smoking factory and bare trees (they disappear as the world gets cleaner)
// ---------------------------------------------------------------------------------------------
/** Chimney tops (local coordinates) for the smoke. */
export const FACTORY_CHIMNEYS: [number, number, number][] = [
  [-3.4, 12.2, -2],
  [0, 14.2, -2],
  [3.4, 11.2, -2],
];

export function factoryGeometry(): THREE.BufferGeometry {
  const parts: Part[] = [
    { geo: at(new THREE.BoxGeometry(11, 4.2, 6.5), 0, 2.1, 0), color: '#8e9398' },
    { geo: at(new THREE.BoxGeometry(6.5, 3, 5), -7.5, 1.5, 1), color: '#7b8085' },
    { geo: at(new THREE.BoxGeometry(11.2, 0.4, 6.7), 0, 4.4, 0), color: '#5f6469' },
    { geo: at(new THREE.CylinderGeometry(1.6, 1.6, 3.4, 12), 7.6, 1.7, 1.5), color: '#a7acb1' },
    { geo: at(new THREE.CylinderGeometry(1.3, 1.3, 2.6, 12), 7.4, 1.3, -2.2), color: '#9aa0a5' },
    { geo: at(new THREE.BoxGeometry(3.4, 0.3, 0.3), 5.6, 3.4, -0.6), color: '#6b7075' },
  ];
  for (const [x, top, z] of FACTORY_CHIMNEYS) {
    parts.push({ geo: at(new THREE.CylinderGeometry(0.55, 0.8, top, 10), x, top / 2, z), color: '#9b9fa3' });
    parts.push({ geo: at(new THREE.CylinderGeometry(0.58, 0.58, 0.9, 10), x, top - 1.4, z), color: '#b8452f' });
    parts.push({ geo: at(new THREE.CylinderGeometry(0.62, 0.62, 0.9, 10), x, top - 3.4, z), color: '#b8452f' });
  }
  for (let i = 0; i < 4; i++) parts.push({ geo: at(new THREE.BoxGeometry(1.2, 1, 0.1), -3.6 + i * 2.4, 2.4, 3.27), color: '#4b5d6b' });
  return mergeParts(parts);
}

/** Leafless tree: trunk and bare branches. */
export function bareTreeGeometry(): THREE.BufferGeometry {
  const parts: Part[] = [{ geo: at(new THREE.CylinderGeometry(0.14, 0.28, 3.2, 6), 0, 1.6, 0), color: '#5b4636' }];
  const branch = (y: number, len: number, tilt: number, rot: number) =>
    new THREE.CylinderGeometry(0.05, 0.1, len, 5).translate(0, len / 2, 0).rotateZ(tilt).rotateY(rot).translate(0, y, 0);
  parts.push({ geo: branch(2.2, 1.8, 0.7, 0.3), color: '#4d3b2e' });
  parts.push({ geo: branch(2.6, 1.6, -0.8, 1.9), color: '#4d3b2e' });
  parts.push({ geo: branch(2.9, 1.4, 0.6, 3.6), color: '#4d3b2e' });
  parts.push({ geo: branch(3.1, 1.2, -0.5, 5.0), color: '#4d3b2e' });
  parts.push({ geo: branch(1.6, 1.3, 0.9, 4.4), color: '#4d3b2e' });
  return mergeParts(parts);
}
