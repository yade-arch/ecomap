// My World — items bought in the World Shop (World Coins), drawn in the 3D world with their own
// animations. Slot i is always the i-th copy bought, so the world looks the same after a restart.
// New copies scale up when they arrive. ItemPreview renders the same models for the shop.
/* eslint-disable react-hooks/immutability, react/no-unknown-property --
   react-three-fiber's model: three.js objects are mutated every frame inside useFrame and are
   not React state; R3F JSX props (args, geometry, material...) are three.js properties. */
import { useFrame, useThree } from '@react-three/fiber';
import { type RefObject, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';

import { fishGeometry, gullParts, pierGeometry, pineGeometry, rockGeometry, rowboatGeometry, seagrassGeometry } from './geometry';
import { type ItemId, ownedCount, type OwnedItems } from './items';
import { layout, type School } from './layout';
import { createSharedUniforms, createSkyMaterial, fishMaterial, type SharedUniforms, vegetationMaterial } from './materials';
import {
  archGeometry,
  coralGeometry,
  dolphinGeometry,
  fishingBoatGeometry,
  kelpGeometry,
  lavenderGeometry,
  oleanderGeometry,
  sailboatVariant,
  spongeGeometry,
  starfishGeometry,
  urchinGeometry,
} from './models';
import { easeOutBack, grow, PALETTES, type Placement, useDispose, type World, writeInstance } from './scene-utils';

const _p = new THREE.Vector3();
const _c = new THREE.Color();

/** Eases from the previous count to the owned count, so a new copy grows in. */
function useAppear(count: number) {
  const shown = useRef(0);
  useFrame((_, dt) => {
    const diff = count - shown.current;
    shown.current = Math.abs(diff) < 0.002 ? count : shown.current + diff * (1 - Math.exp(-Math.min(dt, 0.1) * 2.2));
  });
  return shown;
}

/** Instances grouped by slot; a slot grows in as a whole. */
function useSlots(mesh: RefObject<THREE.InstancedMesh | null>, slots: Placement[][], shown: RefObject<number>) {
  const last = useRef(-1);
  useFrame(() => {
    const m = mesh.current;
    if (!m) return;
    const s = shown.current;
    if (Math.abs(s - last.current) < 0.002) return;
    last.current = s;
    let n = 0;
    slots.forEach((slot, si) => {
      const k = grow(s, si);
      if (k <= 0) return;
      for (const p of slot) writeInstance(m, n++, p, k);
    });
    m.count = n;
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  });
}

// ---------------------------------------------------------------------------------------------
// Sea & ecosystem
// ---------------------------------------------------------------------------------------------
function Meadows({ world, count }: { world: World; count: number }) {
  const slots = layout().shop.meadows;
  const geo = useMemo(() => seagrassGeometry(), []);
  const mat = useMemo(() => vegetationMaterial(world.shared, { bend: 0.09, speed: 0.95, key: 'grass-shop' }), [world]);
  const ref = useRef<THREE.InstancedMesh>(null);
  useDispose(geo, mat);
  useSlots(ref, slots, useAppear(count));
  const total = slots.reduce((n, s) => n + s.length, 0);
  return <instancedMesh ref={ref} args={[geo, mat, total]} renderOrder={1} userData={{ thing: 'seagrass', pickRadius: 1.1 }} frustumCulled={false} />;
}

const SHOP_FISH = ['#ff7b00', '#ffd60a', '#00b4d8', '#ef476f', '#06d6a0', '#9b5de5', '#f15bb5'];

/** Animated fish school(s); also used by the preview. */
function SchoolFish({ shared, schools, perSchool, shown, maxY = -0.45 }: { shared: SharedUniforms; schools: School[]; perSchool: number; shown: RefObject<number>; maxY?: number }) {
  const geo = useMemo(() => fishGeometry(), []);
  const mat = useMemo(() => fishMaterial(shared), [shared]);
  const ref = useRef<THREE.InstancedMesh>(null);
  useDispose(geo, mat);
  const fish = useMemo(
    () =>
      schools.flatMap((school, si) =>
        Array.from({ length: perSchool }, (_, i) => ({ school, si, phase: (i / perSchool) * Math.PI * 2 + si, dr: ((i * 37) % 11) / 5 - 1, dy: ((i * 53) % 7) / 8 - 0.4 })),
      ),
    [schools, perSchool],
  );
  useFrame(() => {
    const m = ref.current;
    if (!m) return;
    const t = shared.uTime.value;
    let n = 0;
    for (const f of fish) {
      const k = grow(shown.current, f.si);
      if (k <= 0) continue;
      const s = f.school;
      const a = t * s.w + f.phase;
      const rx = s.rx + f.dr;
      const rz = s.rz + f.dr;
      const x = s.x + Math.cos(a) * rx;
      const z = s.z + (s.eight ? Math.sin(2 * a) * 0.5 : Math.sin(a)) * rz;
      const vx = -Math.sin(a) * rx * s.w;
      const vz = (s.eight ? Math.cos(2 * a) : Math.cos(a)) * rz * s.w;
      _p.set(x, Math.min(s.y + f.dy + Math.sin(t + f.phase) * 0.2, maxY), z);
      writeInstance(m, n, { pos: _p, rotY: Math.atan2(vx, vz), scale: 0.85 }, k);
      m.setColorAt(n, _c.set(SHOP_FISH[n % SHOP_FISH.length]));
      n++;
    }
    m.count = n;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[geo, mat, Math.max(1, fish.length)]} renderOrder={1} userData={{ thing: 'reef_fish', pickRadius: 1.4 }} frustumCulled={false} />;
}

function Kelp({ world, count }: { world: World; count: number }) {
  const slots = layout().shop.kelp;
  const geo = useMemo(() => kelpGeometry(), []);
  const mat = useMemo(() => vegetationMaterial(world.shared, { bend: 0.22, speed: 0.7, key: 'kelp' }), [world]);
  const ref = useRef<THREE.InstancedMesh>(null);
  useDispose(geo, mat);
  useSlots(ref, slots, useAppear(count));
  const total = slots.reduce((n, s) => n + s.length, 0);
  return <instancedMesh ref={ref} args={[geo, mat, total]} renderOrder={1} userData={{ thing: 'kelp', pickRadius: 1.4 }} frustumCulled={false} />;
}

const CORAL_COLORS = ['#ff6f91', '#ff9f43', '#a55eea'];

function Reefs({ count }: { count: number }) {
  const reefs = layout().shop.reefs;
  const corals = useMemo(() => CORAL_COLORS.map((c) => coralGeometry(c)), []);
  const sponge = useMemo(() => spongeGeometry(), []);
  const star = useMemo(() => starfishGeometry(), []);
  const urchin = useMemo(() => urchinGeometry(), []);
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true }), []);
  useDispose(mat, sponge, star, urchin, ...corals);
  const shown = useAppear(count);
  const coralRefs = [useRef<THREE.InstancedMesh>(null), useRef<THREE.InstancedMesh>(null), useRef<THREE.InstancedMesh>(null)];
  const spongeRef = useRef<THREE.InstancedMesh>(null);
  const starRef = useRef<THREE.InstancedMesh>(null);
  const urchinRef = useRef<THREE.InstancedMesh>(null);
  const coralSlots = useMemo(() => CORAL_COLORS.map((_, ci) => reefs.map((r) => r.corals.filter((__, i) => i % 3 === ci))), [reefs]);
  useSlots(coralRefs[0], coralSlots[0], shown);
  useSlots(coralRefs[1], coralSlots[1], shown);
  useSlots(coralRefs[2], coralSlots[2], shown);
  useSlots(spongeRef, reefs.map((r) => r.sponges), shown);
  useSlots(starRef, reefs.map((r) => r.starfish), shown);
  useSlots(urchinRef, reefs.map((r) => r.urchins), shown);
  useFrame(() => {
    const m = starRef.current;
    if (!m || m.instanceColor) return;
    for (let i = 0; i < 14; i++) m.setColorAt(i, _c.set(['#f26b3a', '#e63946', '#ffb703'][i % 3]));
  });
  return (
    <>
      {corals.map((g, i) => (
        <instancedMesh key={i} ref={coralRefs[i]} args={[g, mat, 10]} renderOrder={1} userData={{ thing: 'coral', pickRadius: 1.3 }} frustumCulled={false} />
      ))}
      <instancedMesh ref={spongeRef} args={[sponge, mat, 10]} renderOrder={1} userData={{ thing: 'sponge', pickRadius: 1.2 }} frustumCulled={false} />
      <instancedMesh ref={starRef} args={[star, mat, 14]} renderOrder={1} userData={{ thing: 'starfish', pickRadius: 1.2 }} frustumCulled={false} />
      <instancedMesh ref={urchinRef} args={[urchin, mat, 14]} renderOrder={1} userData={{ thing: 'urchin', pickRadius: 1.1 }} frustumCulled={false} />
    </>
  );
}

function Arches({ count }: { count: number }) {
  const arches = layout().shop.arches;
  const geo = useMemo(() => archGeometry(), []);
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), []);
  useDispose(geo, mat);
  const shown = useAppear(count);
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(() => {
    arches.forEach((a, i) => {
      const m = refs.current[i];
      if (!m) return;
      const k = grow(shown.current, i);
      m.visible = k > 0.01;
      m.scale.set(1, Math.max(0.001, k), 1);
    });
  });
  return (
    <>
      {arches.map((a, i) => (
        <mesh
          key={i}
          ref={(m) => {
            refs.current[i] = m;
          }}
          geometry={geo}
          material={mat}
          position={a.pos}
          rotation={[0, a.rotY, 0]}
          userData={{ thing: 'rock' }}
        />
      ))}
    </>
  );
}

/** A pod of dolphins swimming a loop offshore, leaping one after another. */
export function Dolphins({ shared, center, radius = 18, count = 3, scale = 1 }: { shared: SharedUniforms; center: THREE.Vector3; radius?: number; count?: number; scale?: number }) {
  const geo = useMemo(() => dolphinGeometry(), []);
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true }), []);
  useDispose(geo, mat);
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(() => {
    const t = shared.uTime.value;
    for (let i = 0; i < count; i++) {
      const m = refs.current[i];
      if (!m) continue;
      const a = t * 0.18 + i * 0.5;
      const x = center.x + Math.cos(a) * radius;
      const z = center.z + Math.sin(a) * radius * 0.6;
      const heading = Math.atan2(-Math.sin(a) * radius, Math.cos(a) * radius * 0.6);
      // every ~5 s each dolphin leaps out of the water
      const p = (t * 0.2 + i * 0.31) % 1;
      const leap = p < 0.22 ? Math.sin((p / 0.22) * Math.PI) : 0;
      const y = -0.9 + leap * 3.4;
      const pitch = p < 0.22 ? -Math.cos((p / 0.22) * Math.PI) * 0.75 : Math.sin(t * 2 + i) * 0.08;
      m.position.set(x, y + center.y, z);
      m.rotation.set(pitch, heading, 0, 'YXZ');
      m.scale.setScalar(scale);
    }
  });
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <mesh
          key={i}
          ref={(m) => {
            refs.current[i] = m;
          }}
          geometry={geo}
          material={mat}
          renderOrder={1}
          userData={{ thing: 'dolphin', pickRadius: 2.6 }}
        />
      ))}
    </>
  );
}

// ---------------------------------------------------------------------------------------------
// Coast & nature
// ---------------------------------------------------------------------------------------------
function Groves({ world, count }: { world: World; count: number }) {
  const slots = layout().shop.groves;
  const geo = useMemo(() => pineGeometry(), []);
  const mat = useMemo(() => vegetationMaterial(world.shared, { bend: 0.008, speed: 1.3, key: 'pine-shop' }), [world]);
  const ref = useRef<THREE.InstancedMesh>(null);
  useDispose(geo, mat);
  useSlots(ref, slots, useAppear(count));
  const total = slots.reduce((n, s) => n + s.length, 0);
  return <instancedMesh ref={ref} args={[geo, mat, total]} userData={{ thing: 'pine' }} frustumCulled={false} />;
}

function Flowers({ world, count }: { world: World; count: number }) {
  const slots = layout().shop.flowers;
  const oleander = useMemo(() => oleanderGeometry(), []);
  const lavender = useMemo(() => lavenderGeometry(), []);
  const mat = useMemo(() => vegetationMaterial(world.shared, { bend: 0.03, speed: 1.7, key: 'flowers' }), [world]);
  useDispose(oleander, lavender, mat);
  const shown = useAppear(count);
  const a = useRef<THREE.InstancedMesh>(null);
  const b = useRef<THREE.InstancedMesh>(null);
  const oleanderSlots = useMemo(() => slots.map((s) => s.filter((_, i) => i % 2 === 0)), [slots]);
  const lavenderSlots = useMemo(() => slots.map((s) => s.filter((_, i) => i % 2 === 1).map((p) => ({ ...p, scale: p.scale * 1.6 }))), [slots]);
  useSlots(a, oleanderSlots, shown);
  useSlots(b, lavenderSlots, shown);
  return (
    <>
      <instancedMesh ref={a} args={[oleander, mat, 20]} userData={{ thing: 'flowers' }} frustumCulled={false} />
      <instancedMesh ref={b} args={[lavender, mat, 20]} userData={{ thing: 'flowers' }} frustumCulled={false} />
    </>
  );
}

function SmallPier({ world, count }: { world: World; count: number }) {
  const { pier } = layout().shop;
  const deck = useMemo(() => pierGeometry(14), []);
  const boat = useMemo(() => rowboatGeometry(), []);
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), []);
  useDispose(deck, boat, mat);
  const shown = useAppear(count);
  const group = useRef<THREE.Group>(null);
  const boatRef = useRef<THREE.Mesh>(null);
  const yaw = Math.atan2(pier.dir.x, pier.dir.z);
  useFrame(() => {
    const g = group.current;
    if (!g) return;
    const k = grow(shown.current, 0);
    g.visible = k > 0.01;
    g.scale.set(1, Math.max(0.001, k), Math.max(0.001, k));
    const t = world.shared.uTime.value;
    if (boatRef.current) {
      boatRef.current.position.set(2.6, 0.05 + Math.sin(t * 1.25) * 0.08, 10);
      boatRef.current.rotation.set(Math.sin(t) * 0.04, 0.2, Math.sin(t * 1.25) * 0.05);
    }
  });
  return (
    <group ref={group} position={pier.start} rotation={[0, yaw, 0]}>
      <mesh geometry={deck} material={mat} userData={{ thing: 'pier' }} />
      <mesh ref={boatRef} geometry={boat} material={mat} userData={{ thing: 'rowboat' }} />
    </group>
  );
}

function ShoreRocks({ count }: { count: number }) {
  const slots = layout().shop.shoreRocks;
  const geo = useMemo(() => rockGeometry(), []);
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), []);
  const ref = useRef<THREE.InstancedMesh>(null);
  useDispose(geo, mat);
  useSlots(ref, slots, useAppear(count));
  return <instancedMesh ref={ref} args={[geo, mat, 16]} userData={{ thing: 'rock' }} frustumCulled={false} />;
}

interface GullPath {
  cx: number;
  cz: number;
  r: number;
  y: number;
  w: number;
}

/** Circling gulls; `shown` (fractional) decides how many are visible. */
export function GullFlock({ shared, paths, shown }: { shared: SharedUniforms; paths: GullPath[]; shown: () => number }) {
  const parts = useMemo(() => gullParts(), []);
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), []);
  useDispose(parts.body, parts.wing, mat);
  const roots = useRef<(THREE.Group | null)[]>([]);
  const wings = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(() => {
    const t = shared.uTime.value;
    const visible = shown();
    paths.forEach((b, i) => {
      const g = roots.current[i];
      if (!g) return;
      const s = grow(visible, i);
      g.visible = s > 0.01;
      if (!g.visible) return;
      const a = t * b.w + i * 1.7;
      g.position.set(b.cx + Math.cos(a) * b.r, b.y + Math.sin(t * 0.5 + i) * 1.2, b.cz + Math.sin(a) * b.r);
      g.rotation.set(0, Math.atan2(-Math.sin(a) * b.w, Math.cos(a) * b.w), Math.sign(b.w) * -0.25);
      g.scale.setScalar(1.6 * s);
      const flap = Math.sin(t * 7 + i) * (Math.sin(t * 0.7 + i) > 0 ? 0.6 : 0.12);
      const l = wings.current[i * 2];
      const r = wings.current[i * 2 + 1];
      if (l) l.rotation.z = flap;
      if (r) r.rotation.z = -flap;
    });
  });
  return (
    <>
      {paths.map((_, i) => (
        <group
          key={i}
          ref={(g) => {
            roots.current[i] = g;
          }}
          userData={{ thing: 'gull', pickRadius: 1.8 }}>
          <mesh geometry={parts.body} material={mat} />
          <mesh
            ref={(m) => {
              wings.current[i * 2] = m;
            }}
            geometry={parts.wing}
            material={mat}
          />
          <mesh
            ref={(m) => {
              wings.current[i * 2 + 1] = m;
            }}
            geometry={parts.wing}
            material={mat}
            scale={[-1, 1, 1]}
          />
        </group>
      ))}
    </>
  );
}

// ---------------------------------------------------------------------------------------------
// Decorations: sailboats, fishing boats
// ---------------------------------------------------------------------------------------------
function Sailboats({ world, count }: { world: World; count: number }) {
  const sails = layout().shop.sails;
  const geos = useMemo(() => sails.map((s) => sailboatVariant(s.stripe)), [sails]);
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), []);
  useDispose(mat, ...geos);
  const shown = useAppear(count);
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(() => {
    const t = world.shared.uTime.value;
    sails.forEach((s, i) => {
      const m = refs.current[i];
      if (!m) return;
      const k = grow(shown.current, i);
      m.visible = k > 0.01;
      if (!m.visible) return;
      const a = t * s.w + i * 2;
      m.position.set(s.cx + Math.cos(a) * s.rx, 0.15 + Math.sin(t * 1.1 + i) * 0.12, s.cz + Math.sin(a) * s.rz);
      m.rotation.set(Math.sin(t * 0.9 + i) * 0.03, Math.atan2(-Math.sin(a) * s.rx * Math.sign(s.w), Math.cos(a) * s.rz * Math.sign(s.w)), 0.1 + Math.sin(t * 0.8 + i) * 0.05);
      m.scale.setScalar(easeOutBack(Math.min(1, k)));
    });
  });
  return (
    <>
      {geos.map((g, i) => (
        <mesh
          key={i}
          ref={(m) => {
            refs.current[i] = m;
          }}
          geometry={g}
          material={mat}
          userData={{ thing: 'sailboat' }}
        />
      ))}
    </>
  );
}

function FishingBoats({ world, count }: { world: World; count: number }) {
  const boats = layout().shop.boats;
  const geos = useMemo(() => boats.map((b) => fishingBoatGeometry(b.color)), [boats]);
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), []);
  useDispose(mat, ...geos);
  const shown = useAppear(count);
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(() => {
    const t = world.shared.uTime.value;
    boats.forEach((b, i) => {
      const m = refs.current[i];
      if (!m) return;
      const k = grow(shown.current, i);
      m.visible = k > 0.01;
      if (!m.visible) return;
      m.position.set(b.pos.x + Math.sin(t * 0.07 + i) * 1.5, 0.08 + Math.sin(t * 1.2 + i * 2) * 0.1, b.pos.z + Math.cos(t * 0.05 + i) * 1.2);
      m.rotation.set(Math.sin(t * 0.9 + i) * 0.04, b.rotY + Math.sin(t * 0.15 + i) * 0.15, Math.sin(t * 1.2 + i * 2) * 0.06);
      m.scale.setScalar(easeOutBack(Math.min(1, k)));
    });
  });
  return (
    <>
      {geos.map((g, i) => (
        <mesh
          key={i}
          ref={(m) => {
            refs.current[i] = m;
          }}
          geometry={g}
          material={mat}
          userData={{ thing: 'fishing_boat' }}
        />
      ))}
    </>
  );
}

// ---------------------------------------------------------------------------------------------
export function Decor({ world, items }: { world: World; items: OwnedItems }) {
  const shop = layout().shop;
  const n = (id: ItemId) => ownedCount(items, id);
  const fishShown = useAppear(n('fish_school'));
  const gullsShown = useAppear(n('seagulls'));
  const gullPaths = useMemo(() => shop.gulls.flat(), [shop]);
  const dolphinCenter = useMemo(() => new THREE.Vector3(0, 0, -40), []);
  return (
    <>
      <Meadows world={world} count={n('seagrass_meadow')} />
      <SchoolFish shared={world.shared} schools={shop.schools} perSchool={14} shown={fishShown} />
      <Kelp world={world} count={n('sea_plants')} />
      <Reefs count={n('reef_habitat')} />
      <Arches count={n('rock_formation')} />
      {n('dolphins') > 0 ? <Dolphins shared={world.shared} center={dolphinCenter} /> : null}
      <Groves world={world} count={n('pine_grove')} />
      <Flowers world={world} count={n('coastal_plants')} />
      <SmallPier world={world} count={n('small_pier')} />
      <ShoreRocks count={n('rocky_shore')} />
      <GullFlock shared={world.shared} paths={gullPaths} shown={() => gullsShown.current * 3} />
      <Sailboats world={world} count={n('sailboat')} />
      <FishingBoats world={world} count={n('small_boat')} />
    </>
  );
}

// ---------------------------------------------------------------------------------------------
// Shop preview: the real model on a little island, slowly turning
// ---------------------------------------------------------------------------------------------
const PREVIEW_SCHOOL: School[] = [{ x: 0, z: 0, rx: 2.2, rz: 1.6, w: 0.9, y: 1.2, eight: false }];

export function ItemPreview({ id }: { id: ItemId }) {
  const shared = useMemo(() => createSharedUniforms(), []);
  const one = useRef(1);
  const spin = useRef<THREE.Group>(null);
  const sand = useMemo(() => new THREE.CylinderGeometry(3.4, 3.8, 0.5, 32), []);
  const water = useMemo(() => new THREE.CylinderGeometry(4.6, 4.6, 0.2, 40), []);
  const sandMat = useMemo(() => new THREE.MeshLambertMaterial({ color: '#e9d3a1' }), []);
  const waterMat = useMemo(() => new THREE.MeshLambertMaterial({ color: '#38bdf8', transparent: true, opacity: 0.55 }), []);
  useDispose(sand, water, sandMat, waterMat);
  const isSky = id === 'sky_sunset' || id === 'sky_morning';
  const isSea = ['seagrass_meadow', 'fish_school', 'sea_plants', 'reef_habitat', 'dolphins'].includes(id);
  useFrame((_, dt) => {
    shared.uTime.value += Math.min(dt, 0.1);
    shared.uGreenery.value = 1;
    if (spin.current) spin.current.rotation.y += Math.min(dt, 0.1) * 0.35;
  });
  return (
    <>
      {/* sea items are shown "underwater", the rest in the open air */}
      <color attach="background" args={[isSea ? '#9fdcec' : '#d6eef8']} />
      <hemisphereLight args={['#e0f2ff', '#8a7a5a', 1.3]} />
      <directionalLight position={[4, 8, 5]} intensity={2} />
      {isSky ? (
        <SkyPreview theme={id === 'sky_sunset' ? 'sunset' : 'morning'} shared={shared} />
      ) : (
        <group ref={spin}>
          <mesh geometry={sand} material={sandMat} position={[0, -0.25, 0]} />
          {id === 'small_boat' || id === 'sailboat' || id === 'small_pier' || id === 'rock_formation' ? (
            <mesh geometry={water} material={waterMat} position={[0, 0.1, 0]} />
          ) : null}
          <PreviewModel id={id} shared={shared} one={one} />
        </group>
      )}
    </>
  );
}

function PreviewModel({ id, shared, one }: { id: ItemId; shared: SharedUniforms; one: RefObject<number> }) {
  const r = (seed: number, n: number, radius: number) =>
    Array.from({ length: n }, (_, i) => {
      const a = i * 2.39996 + seed;
      const d = Math.sqrt((i + 0.5) / n) * radius;
      return { pos: new THREE.Vector3(Math.sin(a) * d, 0, Math.cos(a) * d), rotY: a * 3, scale: 0.9 + ((i * 7) % 5) * 0.1 };
    });
  const places = useMemo(
    () => ({
      grass: r(1, 40, 2.6).map((p) => ({ ...p, scale: p.scale * 1.4 })),
      kelp: r(2, 9, 2.2).map((p) => ({ ...p, scale: 2.2 + p.scale })),
      pines: r(3, 6, 2).map((p) => ({ ...p, scale: p.scale * 0.8 })),
      rocks: r(4, 6, 2.2),
      oleander: r(5, 3, 1.6),
      lavender: r(6, 5, 2.4).map((p) => ({ ...p, scale: 1.5 })),
      corals: r(7, 6, 2),
      sponges: r(8, 2, 1.2),
      stars: r(9, 3, 2.5),
      urchins: r(10, 3, 2.3),
    }),
    [],
  );
  switch (id) {
    case 'seagrass_meadow':
      return <PreviewInstances geo={seagrassGeometry} shared={shared} places={places.grass} bend={0.09} />;
    case 'sea_plants':
      return <PreviewInstances geo={kelpGeometry} shared={shared} places={places.kelp} bend={0.22} />;
    case 'pine_grove':
      return <PreviewInstances geo={pineGeometry} shared={shared} places={places.pines} bend={0.008} />;
    case 'rocky_shore':
      return <PreviewInstances geo={rockGeometry} shared={shared} places={places.rocks} bend={0} />;
    case 'coastal_plants':
      return (
        <>
          <PreviewInstances geo={oleanderGeometry} shared={shared} places={places.oleander} bend={0.03} />
          <PreviewInstances geo={lavenderGeometry} shared={shared} places={places.lavender} bend={0.03} />
        </>
      );
    case 'reef_habitat':
      return (
        <>
          <PreviewInstances geo={() => coralGeometry('#ff6f91')} shared={shared} places={places.corals.filter((_, i) => i % 2 === 0)} bend={0} />
          <PreviewInstances geo={() => coralGeometry('#ff9f43')} shared={shared} places={places.corals.filter((_, i) => i % 2 === 1)} bend={0} />
          <PreviewInstances geo={spongeGeometry} shared={shared} places={places.sponges} bend={0} />
          <PreviewInstances geo={starfishGeometry} shared={shared} places={places.stars} bend={0} tint="#f26b3a" />
          <PreviewInstances geo={urchinGeometry} shared={shared} places={places.urchins} bend={0} />
        </>
      );
    case 'fish_school':
      return <SchoolFish shared={shared} schools={PREVIEW_SCHOOL} perSchool={10} shown={one} maxY={10} />;
    case 'dolphins':
      return <Dolphins shared={shared} center={new THREE.Vector3(0, 1.6, 0)} radius={1.4} count={1} scale={0.9} />;
    case 'rock_formation':
      return <PreviewMesh geo={archGeometry} scale={0.55} y={0.4} />;
    case 'small_pier':
      return (
        <>
          <PreviewMesh geo={() => pierGeometry(5)} scale={0.7} y={-0.5} z={-1.8} />
          <PreviewBob geo={rowboatGeometry} shared={shared} x={1.5} scale={0.8} />
        </>
      );
    case 'sailboat':
      return <PreviewBob geo={() => sailboatVariant('#e11d48')} shared={shared} scale={0.62} />;
    case 'small_boat':
      return <PreviewBob geo={() => fishingBoatGeometry('#0e7490')} shared={shared} scale={0.9} />;
    case 'seagulls':
      return (
        <GullFlock
          shared={shared}
          paths={[
            { cx: 0, cz: 0, r: 1.8, y: 2.4, w: 0.8 },
            { cx: 0.5, cz: -0.4, r: 1.2, y: 3.2, w: -0.9 },
          ]}
          shown={() => 2}
        />
      );
    default:
      return null;
  }
}

function PreviewInstances({ geo, shared, places, bend, tint }: { geo: () => THREE.BufferGeometry; shared: SharedUniforms; places: Placement[]; bend: number; tint?: string }) {
  const g = useMemo(() => geo(), [geo]);
  const mat = useMemo(
    () => (bend > 0 ? vegetationMaterial(shared, { bend, speed: 1.2, key: `preview-${bend}` }) : new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })),
    [bend, shared],
  );
  useDispose(g, mat);
  const ref = useRef<THREE.InstancedMesh>(null);
  const done = useRef(false);
  useFrame(() => {
    const m = ref.current;
    if (!m || done.current) return;
    places.forEach((p, i) => {
      writeInstance(m, i, p, 1);
      if (tint) m.setColorAt(i, _c.set(tint));
    });
    m.instanceMatrix.needsUpdate = true;
    done.current = true;
  });
  return <instancedMesh ref={ref} args={[g, mat, places.length]} />;
}

function PreviewMesh({ geo, scale = 1, y = 0, z = 0 }: { geo: () => THREE.BufferGeometry; scale?: number; y?: number; z?: number }) {
  const g = useMemo(() => geo(), [geo]);
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }), []);
  useDispose(g, mat);
  return <mesh geometry={g} material={mat} scale={scale} position={[0, y, z]} />;
}

function PreviewBob({ geo, shared, scale = 1, x = 0 }: { geo: () => THREE.BufferGeometry; shared: SharedUniforms; scale?: number; x?: number }) {
  const g = useMemo(() => geo(), [geo]);
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), []);
  useDispose(g, mat);
  const ref = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const t = shared.uTime.value;
    if (ref.current) {
      ref.current.position.set(x, 0.25 + Math.sin(t * 1.4) * 0.08, 0);
      ref.current.rotation.set(Math.sin(t * 1.1) * 0.05, 0, Math.sin(t * 1.4) * 0.07);
    }
  });
  return <mesh ref={ref} geometry={g} material={mat} scale={scale} />;
}

function SkyPreview({ theme, shared }: { theme: 'sunset' | 'morning'; shared: SharedUniforms }) {
  const pal = PALETTES[theme];
  const sky = useMemo(() => {
    const m = createSkyMaterial(pal.sunDir);
    (m.uniforms.uTop.value as THREE.Color).copy(pal.top);
    (m.uniforms.uHorizon.value as THREE.Color).copy(pal.horizon);
    (m.uniforms.uSunColor.value as THREE.Color).copy(pal.sun);
    return m;
  }, [pal]);
  const dome = useMemo(() => new THREE.SphereGeometry(60, 32, 16), []);
  const sea = useMemo(() => new THREE.CircleGeometry(60, 48).rotateX(-Math.PI / 2), []);
  const seaMat = useMemo(() => new THREE.MeshBasicMaterial({ color: pal.deep.clone().lerp(pal.horizon, 0.5) }), [pal]);
  const { camera } = useThree();
  useEffect(() => {
    // look at the horizon, towards the sun
    camera.position.set(0, 1.6, 10);
    camera.lookAt(pal.sunDir.x * 40, 3, pal.sunDir.z * 40 - 10);
  }, [camera, pal]);
  const hill = useMemo(() => new THREE.ConeGeometry(6, 3.5, 7).translate(0, 1.2, -18), []);
  const hillMat = useMemo(() => new THREE.MeshLambertMaterial({ color: '#3f6b3a', flatShading: true }), []);
  useDispose(sky, dome, sea, seaMat, hill, hillMat);
  const sun = useRef<THREE.DirectionalLight>(null);
  useFrame(() => {
    if (sun.current) sun.current.intensity = 1.6 + Math.sin(shared.uTime.value * 0.8) * 0.1;
  });
  return (
    <>
      <mesh geometry={dome} material={sky} />
      <mesh geometry={sea} material={seaMat} position={[0, -0.6, 0]} />
      <mesh geometry={hill} material={hillMat} position={[-6, -0.6, 0]} />
      <mesh geometry={hill} material={hillMat} position={[8, -0.6, 4]} scale={0.7} />
      <directionalLight ref={sun} position={pal.sunDir.clone().multiplyScalar(20)} color={pal.sun} />
    </>
  );
}
