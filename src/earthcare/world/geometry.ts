// My World — low-poly procedural models. Every model is one BufferGeometry with vertex colours,
// so each kind can be drawn as a single InstancedMesh (one draw call for 90 pines, 60 fish, ...).
import * as THREE from 'three';

/** color 'vertex' keeps the part's own per-vertex `color` attribute. */
type Part = { geo: THREE.BufferGeometry; color: string; foliage?: number; tail?: number };

/** Merge parts into one non-indexed geometry with `color`, plus optional `aFoliage` / `aTail` weights. */
/** Cheap smooth 3D noise in about [-1, 1] (deterministic, no tables). */
export function noise3(x: number, y: number, z: number): number {
  return (
    Math.sin(x * 1.7 + y * 3.1) * Math.cos(z * 2.3 + x * 0.7) * 0.55 +
    Math.sin(x * 4.3 - z * 3.7 + y * 2.9) * 0.3 +
    Math.sin(y * 7.1 + z * 5.3 - x * 6.2) * 0.15
  );
}

/** Indexed geometry -> displaced along normals by noise, then per-vertex colour from `paint`. */
export function sculpt(
  g: THREE.BufferGeometry,
  amp: number,
  freq: number,
  paint: (x: number, y: number, z: number, ny: number, n: number) => THREE.Color,
): THREE.BufferGeometry {
  const geo = g;
  geo.computeVertexNormals();
  const p = geo.attributes.position as THREE.BufferAttribute;
  const nn = geo.attributes.normal as THREE.BufferAttribute;
  const col: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const n = noise3(x * freq, y * freq, z * freq);
    p.setXYZ(i, x + nn.getX(i) * n * amp, y + nn.getY(i) * n * amp, z + nn.getZ(i) * n * amp);
    const c = paint(x, y, z, nn.getY(i), n);
    col.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Icosphere welded so displacement keeps it watertight. */
export function blob(radius: number, detail: number): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(radius, detail);
  return mergeVerticesSafe(g);
}

function mergeVerticesSafe(g: THREE.BufferGeometry): THREE.BufferGeometry {
  // weld duplicated positions (IcosahedronGeometry is non-indexed)
  const p = g.attributes.position as THREE.BufferAttribute;
  const map = new Map<string, number>();
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const k = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
    let j = map.get(k);
    if (j === undefined) {
      j = pos.length / 3;
      map.set(k, j);
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
    }
    idx.push(j);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setIndex(idx);
  return out;
}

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
    const own = part.color === 'vertex' ? (g.attributes.color as THREE.BufferAttribute | undefined) : undefined;
    if (!own) c.set(part.color);
    for (let i = 0; i < p.count; i++) {
      positions.push(p.getX(i), p.getY(i), p.getZ(i));
      normals.push(n.getX(i), n.getY(i), n.getZ(i));
      if (own) colors.push(own.getX(i), own.getY(i), own.getZ(i));
      else colors.push(c.r, c.g, c.b);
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
  // Turkish red pine: tall reddish trunk with a slight lean, a few bare branches and an irregular,
  // layered umbrella crown made of soft needle clumps (dark underneath, sunlit on top)
  const trunk = new THREE.CylinderGeometry(0.11, 0.28, 3.6, 9, 6);
  const tp = trunk.attributes.position as THREE.BufferAttribute;
  const tc: number[] = [];
  const bark = new THREE.Color();
  for (let i = 0; i < tp.count; i++) {
    const y = tp.getY(i) + 1.8;
    tp.setX(i, tp.getX(i) + Math.sin(y * 0.9) * 0.12 + y * 0.03);
    tp.setY(i, y);
    bark.set('#5a3622').lerp(new THREE.Color('#a8603a'), Math.min(1, y / 3.6) * 0.8);
    const k = 0.9 + 0.1 * Math.sin(tp.getX(i) * 40 + y * 13);
    tc.push(bark.r * k, bark.g * k, bark.b * k);
  }
  trunk.setAttribute('color', new THREE.Float32BufferAttribute(tc, 3));
  trunk.computeVertexNormals();
  const branch = (a: number, y: number, len: number) => {
    const b = new THREE.CylinderGeometry(0.035, 0.07, len, 5);
    b.translate(0, len / 2, 0);
    b.rotateZ(-1.05);
    b.rotateY(a);
    b.translate(0.1, y, 0);
    return b;
  };
  const dark = new THREE.Color('#1f4d24');
  const mid = new THREE.Color('#2f6f31');
  const lit = new THREE.Color('#6aa84a');
  const c = new THREE.Color();
  const clump = (x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
    const g = blob(1, 2).scale(sx, sy, sz);
    sculpt(g, 0.16, 3.2, (_x, yy, _z, ny, n) => {
      c.copy(dark).lerp(mid, Math.min(1, Math.max(0, (yy / sy + 0.6) * 0.8)));
      if (ny > 0.25) c.lerp(lit, Math.min(1, (ny - 0.25) * 0.9 + n * 0.2));
      return c.clone();
    });
    return g.translate(x, y, z);
  };
  return mergeParts([
    { geo: trunk, color: 'vertex' },
    { geo: branch(0.4, 2.7, 1.0), color: '#6e432a' },
    { geo: branch(2.6, 3.0, 0.9), color: '#6e432a' },
    { geo: branch(4.4, 3.3, 0.8), color: '#6e432a' },
    { geo: clump(0.25, 3.75, 0, 1.55, 0.62, 1.4), color: 'vertex', foliage: 1 },
    { geo: clump(-0.55, 3.45, 0.45, 1.0, 0.48, 0.95), color: 'vertex', foliage: 1 },
    { geo: clump(0.9, 3.35, -0.5, 0.95, 0.45, 0.9), color: 'vertex', foliage: 1 },
    { geo: clump(0.1, 4.45, -0.1, 1.05, 0.5, 1.0), color: 'vertex', foliage: 1 },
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
  const g = blob(1, 2).scale(1.25, 0.72, 1.05);
  const base = new THREE.Color('#7f776c');
  const top = new THREE.Color('#c9c0b1');
  const moss = new THREE.Color('#6f8f45');
  const c = new THREE.Color();
  sculpt(g, 0.22, 1.9, (_x, y, _z, ny, n) => {
    c.copy(base).lerp(top, Math.min(1, Math.max(0, y * 0.9 + 0.45)));
    const k = 0.9 + n * 0.12; // weathering
    c.multiplyScalar(k);
    if (ny > 0.75 && n > 0.15) c.lerp(moss, Math.min(0.85, (n - 0.15) * 2.2));
    return c.clone();
  });
  // flatten the bottom so it sits on the ground
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) if (p.getY(i) < -0.35) p.setY(i, -0.35 + (p.getY(i) + 0.35) * 0.25);
  g.computeVertexNormals();
  return mergeParts([{ geo: g, color: 'vertex' }]);
}

/** A seagrass clump, ~1 unit tall: 6 curved, tapering ribbons (Posidonia-like), dark at the root
 *  and fresh green to sun-bleached at the tip, smooth-shaded. */
export function seagrassGeometry(): THREE.BufferGeometry {
  const SEG = 7;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const base = new THREE.Color('#1c5a2b');
  const mid = new THREE.Color();
  const tip = new THREE.Color();
  const c = new THREE.Color();
  const blades = [
    { a: 0.2, h: 1.0, w: 0.15, curve: 0.34, ox: -0.05, oz: 0.02, m: '#3f9c4a', t: '#a9d66b' },
    { a: 1.3, h: 0.82, w: 0.14, curve: 0.42, ox: 0.07, oz: -0.03, m: '#358f43', t: '#8fcb5c' },
    { a: 2.4, h: 0.95, w: 0.13, curve: 0.28, ox: 0.02, oz: 0.07, m: '#46a552', t: '#c4d97a' },
    { a: 3.5, h: 0.7, w: 0.13, curve: 0.5, ox: -0.08, oz: -0.05, m: '#2f8540', t: '#86c25a' },
    { a: 4.6, h: 0.88, w: 0.14, curve: 0.36, ox: 0.1, oz: 0.05, m: '#3c9848', t: '#b7d872' },
    { a: 5.5, h: 0.62, w: 0.12, curve: 0.55, ox: -0.02, oz: -0.09, m: '#338b45', t: '#99cf63' },
  ];
  for (const bl of blades) {
    mid.set(bl.m);
    tip.set(bl.t);
    const dx = Math.cos(bl.a);
    const dz = Math.sin(bl.a);
    // ribbon width runs across the bend direction
    const sx = -dz;
    const sz = dx;
    const first = pos.length / 3;
    for (let i = 0; i <= SEG; i++) {
      const t = i / SEG;
      const half = (bl.w / 2) * (1 - Math.pow(t, 1.6)) + 0.004; // pointed tip
      const out = bl.curve * t * t; // arcs outward as it rises
      const twist = Math.sin(t * 2.2 + bl.a) * 0.35;
      const wx = sx * Math.cos(twist) - dx * Math.sin(twist) * 0.3;
      const wz = sz * Math.cos(twist) - dz * Math.sin(twist) * 0.3;
      const cx = bl.ox + dx * out;
      const cz = bl.oz + dz * out;
      const y = bl.h * (t - 0.12 * t * t);
      pos.push(cx - wx * half, y, cz - wz * half, cx + wx * half, y, cz + wz * half);
      if (t < 0.5) c.copy(base).lerp(mid, t / 0.5);
      else c.copy(mid).lerp(tip, (t - 0.5) / 0.5);
      col.push(c.r, c.g, c.b, c.r * 0.92, c.g * 0.92, c.b * 0.92);
      if (i > 0) {
        const a0 = first + (i - 1) * 2;
        idx.push(a0, a0 + 1, a0 + 2, a0 + 1, a0 + 3, a0 + 2);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aFoliage', new THREE.Float32BufferAttribute(new Array(pos.length / 3).fill(1), 1));
  g.setAttribute('aTail', new THREE.Float32BufferAttribute(new Array(pos.length / 3).fill(0), 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}

/** Fish facing +z, ~1 unit long. aTail marks the tail fin for the swimming wiggle. */
export function fishGeometry(): THREE.BufferGeometry {
  // smooth tapered body; vertex shade = darker back + a band (multiplied by each fish's colour)
  const body = new THREE.SphereGeometry(0.5, 18, 12);
  body.scale(0.3, 0.46, 1);
  const bp = body.attributes.position as THREE.BufferAttribute;
  const col: number[] = [];
  for (let i = 0; i < bp.count; i++) {
    const z = bp.getZ(i);
    const k = z < 0 ? 1 + z * 0.5 : 1 - z * z * 0.25;
    bp.setXYZ(i, bp.getX(i) * k, bp.getY(i) * k, z);
    const y = bp.getY(i);
    let v = y > 0.12 ? 0.82 : y > -0.05 ? 0.95 : 1;
    if (z > 0.02 && z < 0.14) v *= 0.72; // stripe
    if (z < -0.2 && z > -0.3) v *= 0.8;
    col.push(v, v, v);
  }
  body.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  body.computeVertexNormals();
  const fin = (shape: THREE.Shape, depth: number) => {
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 6 });
    g.translate(0, 0, -depth / 2);
    g.rotateY(Math.PI / 2); // shape x -> -z (backwards)
    return g;
  };
  const tailShape = new THREE.Shape();
  tailShape.moveTo(0, 0);
  tailShape.quadraticCurveTo(0.2, 0.08, 0.36, 0.3);
  tailShape.quadraticCurveTo(0.26, 0.02, 0.36, -0.3);
  tailShape.quadraticCurveTo(0.2, -0.08, 0, 0);
  const tail = fin(tailShape, 0.035).translate(0, 0, -0.4);
  const dorsalShape = new THREE.Shape();
  dorsalShape.moveTo(-0.18, 0);
  dorsalShape.quadraticCurveTo(-0.05, 0.2, 0.2, 0.16);
  dorsalShape.lineTo(0.2, 0);
  dorsalShape.lineTo(-0.18, 0);
  const dorsal = fin(dorsalShape, 0.03).translate(0, 0.19, 0.02);
  const pec = (side: number) => new THREE.SphereGeometry(0.5, 8, 4).scale(0.02, 0.07, 0.14).rotateZ(side * 0.9).translate(side * 0.13, -0.08, 0.12);
  const eye = (side: number) => at(new THREE.SphereGeometry(0.055, 10, 8), side * 0.12, 0.07, 0.3);
  const iris = (side: number) => at(new THREE.SphereGeometry(0.03, 8, 6), side * 0.155, 0.075, 0.32);
  return mergeParts([
    { geo: body, color: 'vertex' },
    { geo: tail, color: '#e2e2e2', tail: 1 },
    { geo: dorsal, color: '#cfcfcf' },
    { geo: pec(1), color: '#e8e8e8' },
    { geo: pec(-1), color: '#e8e8e8' },
    { geo: eye(1), color: '#f4f4f4' },
    { geo: eye(-1), color: '#f4f4f4' },
    { geo: iris(1), color: '#0b0b0b' },
    { geo: iris(-1), color: '#0b0b0b' },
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
  const oar = (side: number) =>
    mergeParts([
      { geo: new THREE.CylinderGeometry(0.03, 0.03, 2.1, 6).rotateZ(Math.PI / 2), color: '#c79a62' },
      { geo: at(new THREE.BoxGeometry(0.5, 0.03, 0.16), 1.05, 0, 0), color: '#b5864f' },
    ])
      .rotateY(side * 0.35)
      .translate(side * 0.85, 0.42, -0.2);
  return mergeParts([
    { geo: at(hull(3.2, 1.3, 0.35), 0, -0.15, 0), color: '#1f5fa8' },
    { geo: at(hull(3.22, 1.32, 0.06), 0, 0.02, 0), color: '#f2f2f2' }, // white waterline stripe
    { geo: at(hull(3.1, 1.24, 0.18), 0, 0.2, 0), color: '#f4f1ea' },
    { geo: at(hull(3.0, 1.12, 0.05), 0, 0.4, 0), color: '#8a5a32' }, // wooden gunwale rim
    { geo: at(hull(2.7, 0.98, 0.04), 0, 0.18, 0), color: '#b88a58' }, // floorboards
    { geo: at(new THREE.BoxGeometry(1.1, 0.07, 0.32), 0, 0.33, 0.25), color: '#8a6440' },
    { geo: at(new THREE.BoxGeometry(1.0, 0.07, 0.32), 0, 0.33, -0.75), color: '#8a6440' },
    { geo: oar(1), color: 'vertex' },
    { geo: oar(-1), color: 'vertex' },
    { geo: at(new THREE.TorusGeometry(0.16, 0.035, 6, 14).rotateX(Math.PI / 2), 0, 0.3, 1.0), color: '#d9c7a0' }, // coiled rope
  ]);
}

/** Curved triangular sail in the y-z plane (luff on the mast at z = 0, foot toward -z or +z),
 *  bellied out along x; double-sided; optional coloured band. */
function sailMesh(height: number, foot: number, dir: number, belly: number, band?: string): THREE.BufferGeometry {
  const ROWS = 10;
  const COLS = 6;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const white = new THREE.Color('#fbfbf8');
  const shade = new THREE.Color('#e9ebee');
  const stripe = band ? new THREE.Color(band) : null;
  const c = new THREE.Color();
  for (let r = 0; r <= ROWS; r++) {
    const v = r / ROWS;
    const w = foot * (1 - v) + 0.02;
    for (let k = 0; k <= COLS; k++) {
      const u = k / COLS;
      pos.push(Math.sin(u * Math.PI) * belly * (1 - v * 0.6), v * height, dir * u * w);
      c.copy(white).lerp(shade, u * 0.6);
      if (stripe && v > 0.2 && v < 0.3) c.copy(stripe);
      col.push(c.r, c.g, c.b);
    }
  }
  for (let r = 0; r < ROWS; r++)
    for (let k = 0; k < COLS; k++) {
      const a = r * (COLS + 1) + k;
      const b = a + COLS + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  const front = new THREE.BufferGeometry();
  front.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  front.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  front.setIndex(idx);
  front.computeVertexNormals();
  const back = front.clone();
  const bi: number[] = [];
  for (let i = 0; i < idx.length; i += 3) bi.push(idx[i], idx[i + 2], idx[i + 1]);
  back.setIndex(bi);
  back.computeVertexNormals();
  return mergeParts([
    { geo: front, color: 'vertex' },
    { geo: back, color: 'vertex' },
  ]);
}

/** Sloop facing +z: white hull with a navy boot stripe and red antifouling, teak deck, cabin
 *  with portholes, mast, boom, curved mainsail and jib, stays. */
export function sailboatGeometry(stripe?: string): THREE.BufferGeometry {
  const stay = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => {
    const a = new THREE.Vector3(x0, y0, z0);
    const b = new THREE.Vector3(x1, y1, z1);
    const len = a.distanceTo(b);
    const g = new THREE.CylinderGeometry(0.012, 0.012, len, 4);
    g.translate(0, len / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
    return g.translate(x0, y0, z0);
  };
  const port = (x: number, z: number) => at(new THREE.CylinderGeometry(0.07, 0.07, 0.04, 10).rotateZ(Math.PI / 2), x, 0.62, z);
  const main = sailMesh(5.6, 2.5, -1, 0.35, stripe).translate(0, 1.25, 0.28);
  const jib = sailMesh(4.4, 1.7, 1, 0.25, stripe).translate(0, 1.2, 0.36);
  return mergeParts([
    { geo: at(hull(4.6, 1.5, 0.3), 0, -0.35, 0), color: '#b8322b' }, // antifouling
    { geo: at(hull(4.62, 1.52, 0.12), 0, -0.06, 0), color: '#1d3557' }, // boot stripe
    { geo: at(hull(4.6, 1.5, 0.42), 0, 0.05, 0), color: '#fbfbf7' },
    { geo: at(hull(4.4, 1.36, 0.04), 0, 0.47, 0), color: '#b98a5a' }, // teak deck
    { geo: at(new THREE.BoxGeometry(0.95, 0.38, 1.5), 0, 0.66, -0.55), color: '#eeebe4' },
    { geo: at(new THREE.BoxGeometry(0.85, 0.05, 1.4), 0, 0.87, -0.55), color: '#d9d4c8' },
    { geo: port(0.48, -0.2), color: '#2b3a4a' },
    { geo: port(-0.48, -0.2), color: '#2b3a4a' },
    { geo: port(0.48, -0.75), color: '#2b3a4a' },
    { geo: port(-0.48, -0.75), color: '#2b3a4a' },
    { geo: at(new THREE.CylinderGeometry(0.05, 0.065, 6.8, 8), 0, 3.85, 0.3), color: '#d4d6d9' },
    { geo: at(new THREE.CylinderGeometry(0.04, 0.04, 2.6, 6).rotateX(Math.PI / 2), 0, 1.25, -0.95), color: '#c9ccd0' }, // boom
    { geo: stay(0, 6.9, 0.3, 0, 0.5, 2.2), color: '#9aa1a8' },
    { geo: stay(0, 6.9, 0.3, 0, 0.5, -2.15), color: '#9aa1a8' },
    { geo: main, color: 'vertex' },
    { geo: jib, color: 'vertex' },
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

/** Pier along +z from the origin: individual weathered planks on stringers, thick posts with
 *  dark wet feet, end bollards. */
export function pierGeometry(length: number): THREE.BufferGeometry {
  const parts: Part[] = [];
  const shades = ['#a87b4f', '#9b7148', '#b58658', '#8f673f', '#a27650'];
  for (const sx of [-0.9, 0.9]) parts.push({ geo: at(new THREE.BoxGeometry(0.16, 0.18, length), sx, 0.9, length / 2), color: '#6f4e2f' });
  let k = 0;
  for (let z = 0.15; z < length; z += 0.34) {
    const w = 2.4 + ((k * 7) % 3) * 0.04;
    const plank = new THREE.BoxGeometry(w, 0.09, 0.3);
    plank.rotateY(((k * 13) % 5 - 2) * 0.006);
    parts.push({ geo: at(plank, 0, 1.06, z), color: shades[k % shades.length] });
    k++;
  }
  for (let z = 0; z <= length; z += 2.2) {
    for (const sx of [-1.15, 1.15]) {
      parts.push({ geo: at(new THREE.CylinderGeometry(0.17, 0.19, 3.2, 10), sx, -0.45, z), color: '#6a4a2c' });
      parts.push({ geo: at(new THREE.CylinderGeometry(0.2, 0.2, 0.9, 10), sx, -1.7, z), color: '#3b2f22' }); // wet foot
      parts.push({ geo: at(new THREE.CylinderGeometry(0.15, 0.17, 0.08, 10), sx, 1.16, z), color: '#4e3824' });
    }
  }
  for (const sx of [-1.0, 1.0]) {
    parts.push({ geo: at(new THREE.CylinderGeometry(0.13, 0.15, 0.45, 10), sx, 1.32, length - 0.2), color: '#3d3d3d' });
    parts.push({ geo: at(new THREE.SphereGeometry(0.15, 10, 6), sx, 1.55, length - 0.2), color: '#3d3d3d' });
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

/** Yellow-legged gull: smooth white body with grey mantle, head, yellow beak with red spot;
 *  wing pivots at the body (x = 0) and points +x: grey top, white underside, black tip. */
export function gullParts() {
  const body = new THREE.SphereGeometry(0.25, 14, 10).scale(0.78, 0.72, 2);
  const bp = body.attributes.position as THREE.BufferAttribute;
  const bc: number[] = [];
  const grey = new THREE.Color('#aab4bd');
  const white = new THREE.Color('#ffffff');
  const c = new THREE.Color();
  for (let i = 0; i < bp.count; i++) {
    c.copy(white).lerp(grey, bp.getY(i) > 0.05 && bp.getZ(i) < 0.25 ? 0.85 : 0);
    bc.push(c.r, c.g, c.b);
  }
  body.setAttribute('color', new THREE.Float32BufferAttribute(bc, 3));
  const head = at(new THREE.SphereGeometry(0.16, 12, 8), 0, 0.08, 0.5);
  const beak = at(new THREE.ConeGeometry(0.045, 0.24, 8).rotateX(Math.PI / 2), 0, 0.06, 0.74);
  const spot = at(new THREE.SphereGeometry(0.022, 6, 4), 0, 0.035, 0.7);
  const tail = at(new THREE.ConeGeometry(0.14, 0.3, 4).scale(1, 0.25, 1).rotateX(-Math.PI / 2), 0, 0.02, -0.6);
  const eye = (s: number) => at(new THREE.SphereGeometry(0.022, 6, 4), s * 0.12, 0.13, 0.56);
  const bodyGeo = mergeParts([
    { geo: body, color: 'vertex' },
    { geo: head, color: '#ffffff' },
    { geo: beak, color: '#f2b51d' },
    { geo: spot, color: '#d9342b' },
    { geo: tail, color: '#1f1f1f' },
    { geo: eye(1), color: '#151515' },
    { geo: eye(-1), color: '#151515' },
  ]);
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0.22);
  wingShape.quadraticCurveTo(0.7, 0.24, 1.25, 0.08);
  wingShape.lineTo(1.7, -0.12);
  wingShape.quadraticCurveTo(1.1, -0.14, 0.6, -0.26);
  wingShape.lineTo(0, -0.24);
  const tipShape = new THREE.Shape();
  tipShape.moveTo(1.22, 0.085);
  tipShape.lineTo(1.7, -0.12);
  tipShape.lineTo(1.25, -0.14);
  const top = new THREE.ShapeGeometry(wingShape, 10).rotateX(-Math.PI / 2);
  const under = top.clone().rotateX(Math.PI);
  const tipTop = new THREE.ShapeGeometry(tipShape).rotateX(-Math.PI / 2).translate(0, 0.004, 0);
  const tipUnder = tipTop.clone().rotateX(Math.PI).translate(0, -0.008, 0);
  const wing = mergeParts([
    { geo: top, color: '#9fabb6' },
    { geo: under, color: '#f4f6f8' },
    { geo: tipTop, color: '#1c1c1c' },
    { geo: tipUnder, color: '#2a2a2a' },
  ]);
  return { body: bodyGeo, wing };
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
