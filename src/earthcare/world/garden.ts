// Where things may stand on the island, and the list of placed objects. Pure code: positions are
// stored as fractions of the island picture, so they stay put when the island grows.
import { CATALOG_BY_ID, type ItemId, ownedCount, type OwnedItems } from './items';

/** size of assets/images/world/island.webp */
export const ISLAND_SIZE = { width: 1300, height: 734 };

export interface Spot {
  u: number;
  v: number;
}

export interface Placed extends Spot {
  key: string;
  id: ItemId;
}

// outline of the lawn in the pixels of mockup-4, the picture the island was built from
const LAWN = [
  [630, 545], [622, 520], [645, 492], [690, 462], [742, 436], [800, 420], [870, 408], [940, 406], [1030, 411], [1112, 426], [1180, 448], [1232, 475], [1268, 505], [1282, 530],
  [1240, 556], [1200, 572], [1150, 584], [1070, 594], [990, 580], [930, 568], [874, 580], [800, 593], [772, 593], [678, 574],
];

/** the lawn as fractions of the island picture (same crop as design/myworld/build-assets.html) */
export const GRASS: readonly Spot[] = LAWN.map(([x, y]) => ({ u: (x - 584) / 722, v: (y - 368) / 408 }));

export function onGrass({ u, v }: Spot): boolean {
  let inside = false;
  for (let i = 0, j = GRASS.length - 1; i < GRASS.length; j = i++) {
    const a = GRASS[i], b = GRASS[j];
    if (a.v > v !== b.v > v && u < ((b.u - a.u) * (v - a.v)) / (b.v - a.v) + a.u) inside = !inside;
  }
  return inside;
}

/** the spot itself when it is on the lawn, otherwise the closest point of the lawn's edge */
export function clampToGrass(spot: Spot): Spot {
  if (onGrass(spot)) return spot;
  let best: Spot = GRASS[0];
  let bestD = Infinity;
  for (let i = 0, j = GRASS.length - 1; i < GRASS.length; j = i++) {
    const a = GRASS[j], b = GRASS[i];
    const du = b.u - a.u, dv = b.v - a.v;
    const t = Math.max(0, Math.min(1, ((spot.u - a.u) * du + (spot.v - a.v) * dv) / (du * du + dv * dv || 1)));
    const p = { u: a.u + du * t, v: a.v + dv * t };
    const d = Math.hypot(p.u - spot.u, p.v - spot.v);
    if (d < bestD) {
      best = p;
      bestD = d;
    }
  }
  return best;
}

/** objects nearer to the viewer (lower in the picture) are drawn a little bigger */
export function depthScale(v: number): number {
  return 0.8 + Math.max(0, Math.min(1, (v - 0.1) / 0.45)) * 0.35;
}

/** a roomy place for the next object: near the middle, away from what already stands there */
export function freeSpot(placed: readonly Spot[]): Spot {
  const centre = { u: 0.5, v: 0.36 };
  let best: Spot = centre;
  let bestScore = -Infinity;
  for (let v = 0.14; v <= 0.5; v += 0.04) {
    for (let u = 0.12; u <= 0.9; u += 0.05) {
      if (!onGrass({ u, v })) continue;
      // v counts double: the lawn is seen at a slant
      const room = Math.min(0.17, ...placed.map((p) => Math.hypot(p.u - u, (p.v - v) * 2)));
      const score = room - Math.hypot(u - centre.u, (v - centre.v) * 2) * 0.2;
      if (score > bestScore) {
        bestScore = score;
        best = { u, v };
      }
    }
  }
  return { u: Math.round(best.u * 1000) / 1000, v: Math.round(best.v * 1000) / 1000 };
}

/** Reads a stored list: unknown objects are dropped, positions pulled back onto the lawn. */
export function readPlaced(raw: unknown): Placed[] {
  if (!Array.isArray(raw)) return [];
  const out: Placed[] = [];
  const keys = new Set<string>();
  for (const x of raw as Partial<Placed>[]) {
    if (!x || typeof x.id !== 'string' || !Object.hasOwn(CATALOG_BY_ID, x.id) || typeof x.u !== 'number' || typeof x.v !== 'number') continue;
    const key = typeof x.key === 'string' && !keys.has(x.key) ? x.key : `p${out.length}-${x.id}`;
    keys.add(key);
    out.push({ key, id: x.id, ...clampToGrass({ u: x.u, v: x.v }) });
  }
  return out;
}

/** Only what the user really owns is drawn (a refund or another account shrinks the list). */
export function visiblePlaced(placed: readonly Placed[], items: OwnedItems): Placed[] {
  const used: OwnedItems = {};
  return placed.filter((p) => {
    used[p.id] = (used[p.id] ?? 0) + 1;
    return used[p.id]! <= ownedCount(items, p.id);
  });
}

/** owned but not standing on the island */
export function spareCount(placed: readonly Placed[], items: OwnedItems, id: ItemId): number {
  return Math.max(0, ownedCount(items, id) - placed.filter((p) => p.id === id).length);
}
