// My World — procedural cove terrain (pure math + three geometry, no React).
// A horseshoe bay that opens to the sea in -z, a rocky headland with a lighthouse on the right,
// a beach on the camera side (+z) and pine-covered hills around it. Sea level is y = 0.
import * as THREE from 'three';

// The cove is designed on a large "design" map and then squeezed into a small world: distances on the
// ground shrink by MAP while fish, animals and other objects keep a size that is easy to see.
/** world metres per design metre (smaller = smaller island) */
export const MAP = 0.275;
/** extra size factor for scenery (trees, houses, boats...), so it fits the small island */
export const PROP = 0.6;
export const DESIGN_CENTER = { x: 0, z: -6 };
export const DESIGN_ISLAND = { x: 36, z: -58 };
const DESIGN_RADIUS = 76;
const DESIGN_SIZE = 240;

export const WORLD_SIZE = DESIGN_SIZE * MAP; // terrain is WORLD_SIZE x WORLD_SIZE, centred on the origin
export const BAY_CENTER = new THREE.Vector3(DESIGN_CENTER.x * MAP, 0, DESIGN_CENTER.z * MAP);
export const ISLAND = { x: DESIGN_ISLAND.x * MAP, z: DESIGN_ISLAND.z * MAP };
/** My World is drawn as a floating island: everything outside this radius (around BAY_CENTER) is cut away. */
export const ISLAND_RADIUS = DESIGN_RADIUS * MAP;
export const insideIsland = (x: number, z: number, margin = 0) => Math.hypot(x - BAY_CENTER.x, z - BAY_CENTER.z) < ISLAND_RADIUS - margin;
export const insideDesign = (x: number, z: number, margin = 0) => Math.hypot(x - DESIGN_CENTER.x, z - DESIGN_CENTER.z) < DESIGN_RADIUS - margin;

/** Heights are squeezed too (hills a lot, the sea floor a little); the shoreline stays as designed. */
export const worldHeight = (h: number) => (h > 1.5 ? 1.5 + (h - 1.5) * 0.35 : h < -1 ? -1 + (h + 1) * 0.6 : h);
/** Moves a point from the design map into the world (in place). */
export function toWorld(p: THREE.Vector3): THREE.Vector3 {
  return p.set(p.x * MAP, worldHeight(p.y), p.z * MAP);
}

// ---------------------------------------------------------------------------------------------
// Deterministic noise
// ---------------------------------------------------------------------------------------------
function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function valueNoise(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi);
  const b = hash2(xi + 1, yi);
  const c = hash2(xi, yi + 1);
  const d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Fractal noise in 0..1 */
export function fbm(x: number, y: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise(x * freq, y * freq) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return sum / norm;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
/** smoothstep that also works with edge0 > edge1 */
export function smooth(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/** Seeded random generator (mulberry32) so the world looks the same on every device. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------------------------
// Height field
// ---------------------------------------------------------------------------------------------
/** "distance" from open water: < 1 is sea, > 1 is land */
function seaDistance(x: number, z: number): number {
  const dx = (x - DESIGN_CENTER.x) / 40;
  const dz = (z - DESIGN_CENTER.z) / 36;
  const bay = Math.sqrt(dx * dx + dz * dz);
  // the channel to the open sea behind the bay, widening with distance
  const width = 22 + 0.55 * Math.max(0, -z - 18);
  const channelOn = smooth(-8, -30, z);
  const channel = Math.abs(x + 4 * Math.sin(z * 0.04)) / width + (1 - channelOn) * 6;
  return Math.min(bay, channel);
}

export function designHeight(x: number, z: number): number {
  const d = seaDistance(x, z);
  const n = fbm(x * 0.03 + 3.1, z * 0.03 - 7.7);
  const n2 = fbm(x * 0.11 + 17, z * 0.11 - 9);

  // land: a beach ring, then hills (lower on the camera side so the view stays open)
  const front = smooth(12, 60, z);
  const far = smooth(-40, -115, z);
  const hills = (1 - front * 0.6) * (1 - far * 0.55) * (15 * smooth(1.2, 2.35, d) + 7 * n * smooth(1.08, 1.8, d));
  const land = 0.45 + 2.4 * smooth(1.06, 1.38, d) + hills + (n2 - 0.5) * 0.7 * smooth(1.1, 1.4, d);

  // sea floor: shallow near the shore, deeper in the middle and towards the open sea
  const inner = clamp01(1 - d);
  const sea = -0.35 - 7.5 * Math.pow(inner, 0.85) - 7 * smooth(-28, -85, z) - (n2 - 0.5) * 0.9;

  const shore = smooth(0.93, 1.1 + n * 0.08, d);
  let h = sea + (land - sea) * shore;

  // rocky headland / islet with the lighthouse
  const ix = x - DESIGN_ISLAND.x;
  const iz = z - DESIGN_ISLAND.z;
  const r2 = ix * ix + iz * iz;
  const island = -16 + 30 * Math.exp(-r2 / (2 * 11 * 11)) + (n2 - 0.5) * 3;
  h = Math.max(h, island);
  return h;
}

/** Ground height at a world position. */
export function heightAt(x: number, z: number): number {
  return worldHeight(designHeight(x / MAP, z / MAP));
}

/** Walk from the bay centre in a direction until the ground reaches `level` (design map). */
export function shorePoint(angle: number, level = 0.3): THREE.Vector3 {
  const dir = new THREE.Vector2(Math.sin(angle), Math.cos(angle));
  for (let s = 0; s < 120; s += 0.25) {
    const x = DESIGN_CENTER.x + dir.x * s;
    const z = DESIGN_CENTER.z + dir.y * s;
    if (designHeight(x, z) >= level) return new THREE.Vector3(x, designHeight(x, z), z);
  }
  return new THREE.Vector3(DESIGN_CENTER.x + dir.x * 40, 0, DESIGN_CENTER.z + dir.y * 40);
}

/** Random design-map points whose ground height is within [minH, maxH] (and pass an optional filter). */
export function samplePoints(
  count: number,
  seed: number,
  minH: number,
  maxH: number,
  opts: { radius?: number; filter?: (x: number, z: number, h: number) => boolean } = {},
): THREE.Vector3[] {
  const rand = rng(seed);
  const radius = opts.radius ?? DESIGN_SIZE / 2 - 4;
  const out: THREE.Vector3[] = [];
  for (let tries = 0; out.length < count && tries < count * 400; tries++) {
    const x = (rand() * 2 - 1) * radius;
    const z = (rand() * 2 - 1) * radius;
    const h = designHeight(x, z);
    if (h < minH || h > maxH) continue;
    if (opts.filter && !opts.filter(x, z, h)) continue;
    out.push(new THREE.Vector3(x, h, z));
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Terrain mesh: two colour sets (dry / lush) blended on the GPU by the level's greenery.
// ---------------------------------------------------------------------------------------------
const C = (hex: string) => new THREE.Color(hex);
const SAND_WET = C('#b9a274');
const SAND = C('#ead6a6');
const SAND_DIRTY = C('#bda97f');
const SEABED_DEEP = C('#6e6a52');
const SEABED = C('#d3bf8f');
const MUD = C('#5d5a3e');
const GRASS_DRY = C('#a59c62');
const GRASS = C('#5b9a3c');
const GRASS_DARK = C('#3f7a33');
const ROCK = C('#9c9180');
const ROCK_DARK = C('#6f665a');

export function buildTerrainGeometry(segments = 136): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, segments, segments);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const n = pos.count;
  // heights first, then the mesh's own normals give the slope (one height lookup per vertex)
  for (let i = 0; i < n; i++) pos.setY(i, heightAt(pos.getX(i), pos.getZ(i)));
  geo.computeVertexNormals();
  const normals = geo.attributes.normal as THREE.BufferAttribute;
  const dry = new Float32Array(n * 3);
  const lush = new Float32Array(n * 3);
  const a = new THREE.Color();
  const b = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = pos.getY(i);
    const slope = 1 - normals.getY(i); // 0 flat .. 1 vertical
    const dX = x / MAP;
    const dZ = z / MAP;
    const v = fbm(dX * 0.2, dZ * 0.2);
    if (h < -0.25) {
      // sea floor: muddy when dirty, pale sand when clean
      const depth = smooth(0, 9, -h);
      a.copy(MUD).lerp(SEABED_DEEP, depth * 0.5);
      b.copy(SEABED).lerp(SEABED_DEEP, depth);
      // sand ripples and darker gravel / rock patches on the sea floor
      const ripple = 0.5 + 0.5 * Math.sin(dX * 0.7 + Math.sin(dZ * 0.2) * 2.2 + dZ * 0.25);
      const gravel = smooth(0.55, 0.75, fbm(dX * 0.09 + 40, dZ * 0.09 - 12));
      b.multiplyScalar(0.9 + 0.14 * ripple).lerp(ROCK_DARK, gravel * 0.45);
      a.lerp(ROCK_DARK, gravel * 0.3);
    } else if (h < 1.25) {
      const wet = smooth(0.35, -0.25, h);
      a.copy(SAND_DIRTY).lerp(SAND_WET, wet);
      b.copy(SAND).lerp(SAND_WET, wet);
    } else {
      const grassMix = smooth(1.25, 2.2, h);
      a.copy(SAND_DIRTY).lerp(GRASS_DRY, grassMix);
      b.copy(SAND).lerp(v > 0.5 ? GRASS : GRASS_DARK, grassMix).lerp(GRASS_DARK, v * 0.3);
      const rock = smooth(0.38, 0.64, slope) + smooth(5.5, 7.3, h) * 0.6;
      if (rock > 0) {
        const rc = ROCK.clone().lerp(ROCK_DARK, v);
        a.lerp(rc, Math.min(1, rock));
        b.lerp(rc, Math.min(1, rock));
      }
    }
    // a touch of variation so large areas do not look flat
    const jitter = 0.92 + v * 0.16;
    dry.set([a.r * jitter, a.g * jitter, a.b * jitter], i * 3);
    lush.set([b.r * jitter, b.g * jitter, b.b * jitter], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(dry, 3));
  geo.setAttribute('colorLush', new THREE.BufferAttribute(lush, 3));
  return geo;
}

/** Water depth for the water shader: positive below sea level, 0 on land. */
export function waterDepthAt(x: number, z: number): number {
  if (Math.abs(x) > WORLD_SIZE / 2 || Math.abs(z) > WORLD_SIZE / 2) return 22;
  return Math.max(0, -heightAt(x, z));
}
