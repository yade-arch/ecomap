// My World — where everything stands. Seeded, so the cove looks the same on every device and
// a bought item always appears in the same spot after a restart.
import * as THREE from 'three';

import type { ItemId } from './items';
import { FISH_SLOTS, PINE_SLOTS, SEAGRASS_SLOTS } from './model';
import type { Placement } from './scene-utils';
import { DESIGN_CENTER, DESIGN_ISLAND, designHeight, insideDesign, MAP, PROP, rng, samplePoints, shorePoint, toWorld, worldHeight } from './terrain';

export type LitterKind = 'bottle' | 'can' | 'cup' | 'wrapper' | 'bag';
export type LitterPlace = 'beach' | 'floating' | 'seabed';

export interface LitterPiece extends Placement {
  kind: LitterKind;
  place: LitterPlace;
  order: number;
}

export interface School {
  x: number;
  z: number;
  rx: number;
  rz: number;
  w: number;
  y: number;
  /** figure-of-eight instead of an ellipse */
  eight: boolean;
}

const islandDist = (x: number, z: number) => Math.hypot(x - DESIGN_ISLAND.x, z - DESIGN_ISLAND.z);
const flatEnough = (x: number, z: number) => {
  const e = 0.8;
  return Math.abs(designHeight(x + e, z) - designHeight(x - e, z)) + Math.abs(designHeight(x, z + e) - designHeight(x, z - e)) < 1.6;
};
const facing = (x: number, z: number) => Math.atan2(DESIGN_CENTER.x - x, DESIGN_CENTER.z - z);

/** Random points around a centre whose ground height is within [minH, maxH]. */
function around(cx: number, cz: number, radius: number, count: number, minH: number, maxH: number, seed: number) {
  const r = rng(seed);
  const out: THREE.Vector3[] = [];
  for (let tries = 0; out.length < count && tries < count * 300; tries++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * radius;
    const x = cx + Math.sin(a) * d;
    const z = cz + Math.cos(a) * d;
    const h = designHeight(x, z);
    if (h >= minH && h <= maxH) out.push(new THREE.Vector3(x, h, z));
  }
  return out;
}

function schoolAt(x: number, z: number, rx: number, rz: number, w: number, eight = false): School {
  const floor = designHeight(x, z);
  // close to the surface (visible through the water) but always above the sea floor
  return { x, z, rx, rz, w, eight, y: Math.max(floor + 0.9, Math.min(-0.8, floor * 0.28)) };
}

let LAYOUT: ReturnType<typeof draft> | null = null;
export function layout() {
  if (!LAYOUT) LAYOUT = fitToWorld(draft());
  return LAYOUT;
}

function draft() {
  const r = rng(7);
  const pierStart = shorePoint(-Math.PI * 0.32, 0.35);
  const pierDir = new THREE.Vector3(DESIGN_CENTER.x - pierStart.x, 0, DESIGN_CENTER.z - pierStart.z).normalize();
  const pier2Start = shorePoint(Math.PI * 0.4, 0.35);
  const pier2Dir = new THREE.Vector3(DESIGN_CENTER.x - pier2Start.x, 0, DESIGN_CENTER.z - pier2Start.z).normalize();
  const nearPier = (x: number, z: number) =>
    [
      [pierStart, pierDir],
      [pier2Start, pier2Dir],
    ].some(([s, d]) => {
      const dx = x - s.x;
      const dz = z - s.z;
      const along = dx * d.x + dz * d.z;
      return along > -6 && along < 20 && Math.abs(dx * d.z - dz * d.x) < 4;
    });

  // village: whitewashed houses on both arms of the bay, looking at the water
  const villageSpots = [
    ...samplePoints(14, 31, 3, 12, { radius: 100, filter: (x, z) => x < -36 && z > -48 && z < 8 && flatEnough(x, z) }),
    ...samplePoints(9, 32, 3, 11, { radius: 100, filter: (x, z) => x > 38 && z > -24 && z < 22 && flatEnough(x, z) }),
  ];
  const houses: Placement[] = villageSpots.map((pos) => ({ pos: pos.setY(pos.y - 0.3), rotY: facing(pos.x, pos.z) + (r() - 0.5) * 0.4, scale: 0.8 + r() * 0.5 }));
  const nearHouse = (x: number, z: number) => houses.some((h) => Math.hypot(h.pos.x - x, h.pos.z - z) < 3.2);

  const pines: Placement[] = samplePoints(PINE_SLOTS, 11, 2.3, 17, {
    radius: 78,
    filter: (x, z) => flatEnough(x, z) && islandDist(x, z) > 7 && !nearPier(x, z) && Math.hypot(x, z - 56) > 14 && !nearHouse(x, z),
  }).map((pos) => ({ pos: pos.setY(pos.y - 0.15), rotY: r() * Math.PI * 2, scale: 0.85 + r() * 0.75 }));

  const bushes: Placement[] = samplePoints(90, 12, 1.4, 12, { radius: 100, filter: (x, z) => !nearPier(x, z) && !nearHouse(x, z) }).map((pos) => ({
    pos,
    rotY: r() * 6.28,
    scale: 0.7 + r() * 0.8,
  }));

  // rocky shores: boulders along the waterline, the headland and the hills
  const rocks: Placement[] = [
    ...samplePoints(60, 13, -1.2, 1.4, { radius: 85, filter: (x, z) => !nearPier(x, z) && (Math.abs(x) > 14 || z < 0) }),
    ...samplePoints(18, 14, -2.5, 5, { radius: 120, filter: (x, z) => islandDist(x, z) < 16 }),
    ...samplePoints(18, 15, 4, 14, { radius: 100, filter: (x, z) => !nearHouse(x, z) }),
  ].map((pos) => ({ pos: pos.setY(pos.y - 0.25), rotY: r() * 6.28, scale: 0.6 + r() * 1.8, tilt: (r() - 0.5) * 0.5 }));

  // pebbles and stones on the sea floor and the wet sand
  const pebbleColors: THREE.Color[] = [];
  const pebbles: Placement[] = samplePoints(320, 21, -7, 0.4, { radius: 70 }).map((pos) => {
    pebbleColors.push(new THREE.Color().setHSL(0.08 + r() * 0.05, 0.12 + r() * 0.1, 0.38 + r() * 0.3));
    return { pos: pos.setY(pos.y - 0.05), rotY: r() * 6.28, scale: 0.5 + r() * 1.4 };
  });

  const seagrass: Placement[] = samplePoints(SEAGRASS_SLOTS, 16, -4.6, -0.7, {
    radius: 60,
    filter: (x, z) => z > -38 && Math.sin(x * 0.21) * Math.cos(z * 0.17) + Math.sin((x + z) * 0.09) > -0.1,
  }).map((pos) => ({ pos, rotY: r() * 6.28, scale: 0.9 + r() * 0.9 }));

  // litter: on the beach, floating, and on the sea floor. The order decides what goes first.
  const beachKinds: LitterKind[] = ['bottle', 'can', 'cup', 'wrapper', 'bag'];
  const floatKinds: LitterKind[] = ['bottle', 'bag', 'cup', 'wrapper'];
  const bedKinds: LitterKind[] = ['bottle', 'can', 'bag'];
  const pieces: Omit<LitterPiece, 'order'>[] = [
    ...samplePoints(28, 17, 0.2, 1.1, { radius: 70, filter: (x, z) => z > -26 && !nearPier(x, z) }).map((pos, i) => ({
      pos,
      place: 'beach' as const,
      kind: beachKinds[i % beachKinds.length],
      rotY: r() * 6.28,
      tilt: r() > 0.4 ? Math.PI / 2 : 0,
      scale: 1.2 + r() * 0.6,
    })),
    ...samplePoints(22, 18, -9, -0.4, { radius: 45, filter: (x, z) => z > -26 && z < 30 }).map((pos, i) => ({
      pos: pos.setY(0.03),
      place: 'floating' as const,
      kind: floatKinds[i % floatKinds.length],
      rotY: r() * 6.28,
      tilt: Math.PI / 2,
      scale: 1.2 + r() * 0.6,
    })),
    ...samplePoints(18, 22, -3.5, -0.5, { radius: 45, filter: (x, z) => z > -24 }).map((pos, i) => ({
      pos: pos.setY(pos.y + 0.05),
      place: 'seabed' as const,
      kind: bedKinds[i % bedKinds.length],
      rotY: r() * 6.28,
      tilt: Math.PI / 2,
      scale: 1.1 + r() * 0.5,
    })),
  ];
  for (let i = pieces.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [pieces[i], pieces[j]] = [pieces[j], pieces[i]];
  }
  const litter: LitterPiece[] = pieces.map((p, i) => ({ ...p, order: i }));

  const schools: School[] = [
    schoolAt(-8, -6, 7, 5, 0.32),
    schoolAt(10, -2, 6, 8, -0.27, true),
    schoolAt(0, -22, 9, 6, 0.22),
    schoolAt(-16, 6, 5, 5, -0.35),
    schoolAt(14, -26, 8, 6, 0.25, true),
    schoolAt(-4, 12, 6, 4, 0.3),
  ];
  const fish = Array.from({ length: FISH_SLOTS }, (_, i) => ({
    school: schools[Math.floor(i / 10) % schools.length],
    phase: r() * Math.PI * 2,
    dr: (r() - 0.5) * 2.2,
    dy: (r() - 0.5) * 0.8,
    scale: i >= 32 ? 0.75 + r() * 0.3 : 0.95 + r() * 0.4,
  }));

  // other sea life on the floor and crabs on the sand
  const starfish: Placement[] = samplePoints(26, 23, -4, -0.6, { radius: 50, filter: (x, z) => z > -30 }).map((pos) => ({
    pos: pos.setY(pos.y + 0.02),
    rotY: r() * 6.28,
    scale: 0.9 + r() * 0.6,
  }));
  const urchins: Placement[] = samplePoints(30, 24, -4.5, -0.8, { radius: 55, filter: (x, z) => z > -32 }).map((pos) => ({
    pos,
    rotY: r() * 6.28,
    scale: 0.8 + r() * 0.6,
  }));
  const crabs = samplePoints(10, 25, 0.15, 0.9, { radius: 60, filter: (x, z) => z > -20 && !nearPier(x, z) }).map((pos) => ({
    pos,
    rotY: r() * 6.28,
    phase: r() * 6.28,
  }));

  const rays = Array.from({ length: 12 }, () => {
    const a = r() * Math.PI * 2;
    const d = 4 + r() * 24;
    return { x: Math.sin(a) * d, z: -8 + Math.cos(a) * d * 0.8, rotY: r() * Math.PI, w: 1.4 + r() * 2.4 };
  });

  const haze = (() => {
    const pts: number[] = [];
    const rr = rng(19);
    while (pts.length < 700 * 3) {
      const x = (rr() * 2 - 1) * 45;
      const z = -8 + (rr() * 2 - 1) * 40;
      const depth = Math.max(0, -designHeight(x, z));
      if (depth < 0.6) continue;
      pts.push(x, -0.15 - rr() * (depth - 0.3), z);
    }
    return new Float32Array(pts);
  })();

  // boats moored near the village shores (always there: it is a real harbour)
  const moored = [
    { pos: pierStart.clone().addScaledVector(pierDir, 15).add(new THREE.Vector3(-pierDir.z, 0, pierDir.x).multiplyScalar(3)), rotY: Math.atan2(pierDir.x, pierDir.z) - 0.3, color: '#c0392b' },
    { pos: new THREE.Vector3(-30, 0, -28), rotY: 1.2, color: '#2563eb' },
  ].map((b) => ({ ...b, pos: b.pos.setY(0) }));

  const on = (p: Placement, m = 3) => insideDesign(p.pos.x, p.pos.z, m);
  const pebbleKeep = pebbles.map((p) => on(p, 1));
  return {
    houses: houses.filter((p) => on(p, 6)),
    pines: pines.filter((p) => on(p, 4)),
    bushes: bushes.filter((p) => on(p, 3)),
    rocks: rocks.filter((p) => on(p, 3)),
    pebbles: pebbles.filter((_, i) => pebbleKeep[i]),
    pebbleColors: pebbleColors.filter((_, i) => pebbleKeep[i]),
    seagrass, litter, schools, fish,
    starfish, urchins, crabs, rays, haze, pierStart, pierDir, pier2Start, pier2Dir, moored,
    shop: buildShopSlots(pier2Start, pier2Dir, nearPier, nearHouse),
  };
}

/**
 * Everything above is laid out on the design map. This moves it into the small world and sizes it:
 * scenery gets smaller and sparser so the sea stays open, fish keep their size so they are easy to see.
 */
function fitToWorld(d: ReturnType<typeof draft>) {
  const move = (list: Placement[], size = 1) =>
    list.forEach((p) => {
      toWorld(p.pos);
      p.scale = (p.scale ?? 1) * size * PROP;
    });
  const shrink = (s: School) => {
    s.x *= MAP;
    s.z *= MAP;
    s.rx *= MAP;
    s.rz *= MAP;
    s.y = worldHeight(s.y);
  };
  /** keeps `part` of the list, spread evenly */
  const thin = <V,>(list: V[], part: number) => list.filter((_, i) => Math.floor((i + 1) * part) > Math.floor(i * part));

  d.houses = thin(d.houses, 0.45);
  d.pines = thin(d.pines, 0.4);
  d.bushes = thin(d.bushes, 0.3);
  d.rocks = thin(d.rocks, 0.4);
  d.pebbleColors = thin(d.pebbleColors, 0.3);
  d.pebbles = thin(d.pebbles, 0.3);
  d.seagrass = thin(d.seagrass, 0.5);
  d.starfish = thin(d.starfish, 0.6);
  d.urchins = thin(d.urchins, 0.5);
  move(d.houses, 0.65);
  move(d.pines, 0.6);
  move(d.bushes, 0.65);
  move(d.rocks, 0.6);
  move(d.pebbles, 0.65);
  move(d.seagrass, 0.65);
  move(d.litter, 0.9);
  move(d.starfish);
  move(d.urchins, 0.85);
  d.crabs.forEach((c) => toWorld(c.pos));
  d.schools.forEach(shrink);
  d.fish.forEach((f) => {
    f.dr *= MAP;
  });
  d.rays.forEach((r) => {
    r.x *= MAP;
    r.z *= MAP;
  });
  for (let i = 0; i < d.haze.length; i += 3) {
    d.haze[i] *= MAP;
    d.haze[i + 1] = worldHeight(d.haze[i + 1]);
    d.haze[i + 2] *= MAP;
  }
  toWorld(d.pierStart);
  toWorld(d.pier2Start);
  d.moored.forEach((b) => toWorld(b.pos));

  const s = d.shop;
  s.meadows = s.meadows.map((m) => thin(m, 0.25));
  s.kelp = s.kelp.map((k) => thin(k, 0.45));
  s.meadows.forEach((m) => move(m, 0.65));
  s.kelp.forEach((k) => move(k, 0.8));
  s.reefs.forEach((reef) => {
    toWorld(reef.center);
    [reef.corals, reef.sponges, reef.starfish, reef.urchins].forEach((list) => move(list, 0.85));
  });
  s.arches.forEach((a) => toWorld(a.pos));
  s.groves = s.groves.map((g) => thin(g, 0.65));
  s.groves.forEach((g) => move(g, 0.6));
  s.flowers.forEach((f) => move(f, 0.7));
  s.shoreRocks.forEach((g) => move(g, 0.6));
  s.schools.forEach(shrink);
  s.gulls.flat().forEach((g) => {
    g.cx *= MAP;
    g.cz *= MAP;
    g.r *= MAP;
    g.y *= 0.4;
  });
  s.sails.forEach((b) => {
    b.cx *= MAP;
    b.cz *= MAP;
    b.rx *= MAP;
    b.rz *= MAP;
  });
  s.boats.forEach((b) => toWorld(b.pos));
  toWorld(s.pier.start);
  Object.values(s.focus).forEach((list) => list.forEach(toWorld));
  return d;
}

// ---------------------------------------------------------------------------------------------
// Where the shop items go (slot i = the i-th one bought)
// ---------------------------------------------------------------------------------------------
function buildShopSlots(
  pier2Start: THREE.Vector3,
  pier2Dir: THREE.Vector3,
  nearPier: (x: number, z: number) => boolean,
  nearHouse: (x: number, z: number) => boolean,
) {
  const r = rng(77);
  const place = (pos: THREE.Vector3, s0: number, s1: number): Placement => ({ pos, rotY: r() * 6.28, scale: s0 + r() * (s1 - s0) });

  const meadows = [
    [-24, 6],
    [12, 8],
    [-4, -26],
  ].map(([x, z], i) => around(x, z, 6, 90, -4.2, -0.6, 100 + i).map((p) => place(p, 1, 1.9)));

  const schools: School[] = [schoolAt(-18, -14, 6, 4, 0.4, true), schoolAt(18, -12, 5, 7, -0.33), schoolAt(-2, 4, 8, 5, 0.28, true)];

  const kelp = [
    [-24, -16],
    [24, -30],
  ].map(([x, z], i) => around(x, z, 6, 18, -5.5, -1.2, 200 + i).map((p) => ({ pos: p, rotY: r() * 6.28, scale: Math.min(4.5, -p.y * 0.85 + 0.6) })));

  const reefs = [
    [8, -16],
    [-12, -20],
  ].map(([x, z], i) => {
    const pts = around(x, z, 4.5, 28, -5, -0.8, 300 + i);
    return {
      center: new THREE.Vector3(x, designHeight(x, z), z),
      corals: pts.slice(0, 9).map((p) => place(p, 0.9, 1.7)),
      sponges: pts.slice(9, 14).map((p) => place(p, 0.8, 1.4)),
      starfish: pts.slice(14, 21).map((p) => place(p.setY(p.y + 0.03), 0.8, 1.3)),
      urchins: pts.slice(21, 28).map((p) => place(p, 0.8, 1.2)),
    };
  });

  const arches = [
    { pos: new THREE.Vector3(-22, -1.2, -38), rotY: 0.6 },
    { pos: new THREE.Vector3(14, -1.2, -44), rotY: -0.4 },
  ];

  const groves = [31, 32, 33].map((seed, i) =>
    samplePoints(14, 400 + seed, 2.5, 15, {
      radius: 80,
      filter: (x, z) => flatEnough(x, z) && !nearHouse(x, z) && (i === 0 ? x < -20 : i === 1 ? x > 20 : z > 34),
    }).map((p) => place(p.setY(p.y - 0.15), 0.9, 1.6)),
  );

  const flowers = [41, 42, 43].map((seed) =>
    samplePoints(12, 500 + seed, 1.1, 3.2, { radius: 70, filter: (x, z) => !nearPier(x, z) && !nearHouse(x, z) }).map((p) => place(p, 0.8, 1.3)),
  );

  const shoreRocks = [
    [-26, 22],
    [26, 18],
  ].map(([x, z], i) => around(x, z, 5, 8, -0.8, 2, 600 + i).map((p) => ({ ...place(p.setY(p.y - 0.2), 0.7, 2.2), tilt: (r() - 0.5) * 0.6 })));

  const gulls = [
    [
      { cx: 10, cz: 0, r: 12, y: 16, w: 0.2 },
      { cx: -10, cz: -20, r: 15, y: 22, w: -0.17 },
      { cx: 0, cz: 18, r: 9, y: 14, w: 0.24 },
    ],
    [
      { cx: 30, cz: -40, r: 14, y: 26, w: -0.19 },
      { cx: -30, cz: 0, r: 11, y: 20, w: 0.21 },
      { cx: 6, cz: -50, r: 16, y: 28, w: 0.15 },
    ],
  ];

  const sails = [
    { cx: -6, cz: -40, rx: 18, rz: 9, w: 0.03, stripe: '#e11d48' },
    { cx: 12, cz: -14, rx: 12, rz: 10, w: -0.04, stripe: '#2563eb' },
    { cx: 0, cz: -62, rx: 26, rz: 10, w: 0.025, stripe: '#f59e0b' },
  ];

  const boats = [
    { pos: new THREE.Vector3(-18, 0, 20), rotY: 0.9, color: '#0e7490' },
    { pos: new THREE.Vector3(20, 0, -2), rotY: -1.4, color: '#7c3aed' },
    { pos: new THREE.Vector3(4, 0, -30), rotY: 2.4, color: '#ea580c' },
  ];

  const pier = { start: pier2Start.clone().addScaledVector(pier2Dir, -3).setY(0), dir: pier2Dir.clone() };

  const focus: Record<ItemId, THREE.Vector3[]> = {
    seagrass_meadow: meadows.map((m) => m[0]?.pos.clone() ?? new THREE.Vector3()),
    fish_school: schools.map((s) => new THREE.Vector3(s.x, s.y, s.z)),
    sea_plants: kelp.map((k) => k[0]?.pos.clone() ?? new THREE.Vector3()),
    reef_habitat: reefs.map((rf) => rf.center.clone()),
    rock_formation: arches.map((a) => a.pos.clone().setY(1)),
    dolphins: [new THREE.Vector3(0, 0, -40)],
    pine_grove: groves.map((g) => g[0]?.pos.clone() ?? new THREE.Vector3()),
    coastal_plants: flowers.map((f) => f[0]?.pos.clone() ?? new THREE.Vector3()),
    small_pier: [pier.start.clone().addScaledVector(pier.dir, 8)],
    rocky_shore: shoreRocks.map((s) => s[0]?.pos.clone() ?? new THREE.Vector3()),
    seagulls: gulls.map((g) => new THREE.Vector3(g[0].cx, g[0].y - 6, g[0].cz)),
    sailboat: sails.map((s) => new THREE.Vector3(s.cx, 0, s.cz)),
    small_boat: boats.map((b) => b.pos.clone()),
    sky_sunset: [new THREE.Vector3(0, 0, -20)],
    sky_morning: [new THREE.Vector3(0, 0, -20)],
  };

  const keep = (list: Placement[][]) => list.map((g) => g.filter((p) => insideDesign(p.pos.x, p.pos.z, 4)));
  return { meadows, schools, kelp, reefs, arches, groves: keep(groves), flowers: keep(flowers), shoreRocks: keep(shoreRocks), gulls, sails, boats, pier, focus };
}

/** Where the camera should look after buying the n-th (1-based) copy of an item. */
export function focusPoint(id: ItemId, n: number): THREE.Vector3 {
  const list = layout().shop.focus[id];
  return (list[Math.max(0, Math.min(list.length - 1, n - 1))] ?? new THREE.Vector3(0, 0, -10)).clone();
}
