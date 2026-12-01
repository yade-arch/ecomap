// My World — shared mutable world state and instancing helpers for the scene files.
/* eslint-disable react-hooks/immutability --
   three.js objects are mutated every frame inside useFrame (react-three-fiber's model). */
import { useFrame } from '@react-three/fiber';
import { type RefObject, useEffect, useRef } from 'react';
import * as THREE from 'three';

import type { SkyTheme } from './items';
import type { SharedUniforms } from './materials';
import type { Look } from './model';

export type NumLook = { [K in keyof Look]: number };

export const toNum = (l: Look): NumLook => ({
  ...l,
  turtle: l.turtle ? 1 : 0,
  sailboat: l.sailboat ? 1 : 0,
  sunRays: l.sunRays ? 1 : 0,
});

/** Colours / light of a sky theme. */
export interface Palette {
  top: THREE.Color;
  horizon: THREE.Color;
  sun: THREE.Color;
  hemi: THREE.Color;
  deep: THREE.Color;
  shallow: THREE.Color;
  sunDir: THREE.Vector3;
  light: number;
}

const C = (hex: string) => new THREE.Color(hex);
const D = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).normalize();

export const PALETTES: Record<SkyTheme | 'dirty', Palette> = {
  day: { top: C('#2a78d2'), horizon: C('#c9e7f6'), sun: C('#fff6e0'), hemi: C('#cfe8ff'), deep: C('#0a6aa6'), shallow: C('#41e2d2'), sunDir: D(0.55, 0.62, -0.56), light: 1 },
  sunset: { top: C('#36488f'), horizon: C('#ffb27c'), sun: C('#ffb070'), hemi: C('#ffd2b8'), deep: C('#1a5584'), shallow: C('#58c8c0'), sunDir: D(0.78, 0.14, -0.62), light: 0.82 },
  morning: { top: C('#5d9ad6'), horizon: C('#ffe3ad'), sun: C('#ffe3a6'), hemi: C('#fff0d4'), deep: C('#0d6497'), shallow: C('#4fdcca'), sunDir: D(-0.62, 0.32, -0.7), light: 0.92 },
  // what pollution does to any sky: dusty haze, dull light
  dirty: { top: C('#8e9aa3'), horizon: C('#e2cfaa'), sun: C('#f3d7a2'), hemi: C('#c9c0a6'), deep: C('#0a6aa6'), shallow: C('#41e2d2'), sunDir: D(0.55, 0.62, -0.56), light: 0.85 },
};

function clonePalette(p: Palette): Palette {
  return {
    top: p.top.clone(),
    horizon: p.horizon.clone(),
    sun: p.sun.clone(),
    hemi: p.hemi.clone(),
    deep: p.deep.clone(),
    shallow: p.shallow.clone(),
    sunDir: p.sunDir.clone(),
    light: p.light,
  };
}

export interface World {
  cur: NumLook;
  target: NumLook;
  shared: SharedUniforms;
  /** 0..1 light burst on level-up */
  flash: number;
  /** 0..1 sparkle burst on level-up */
  burst: number;
  /** clean-water ring spreading over the bay on level-up */
  reveal: { from: number; to: number; start: number; active: boolean };
  /** sky theme easing towards the chosen one */
  theme: SkyTheme;
  pal: Palette;
  /** final colours after the level's haze is applied (read by water, sky, lights) */
  view: { top: THREE.Color; horizon: THREE.Color; sun: THREE.Color; hemi: THREE.Color; sunDir: THREE.Vector3; light: number };
}

export function createWorld(look: Look, theme: SkyTheme, shared: SharedUniforms): World {
  const start = toNum(look);
  const pal = clonePalette(PALETTES[theme]);
  return {
    cur: { ...start },
    target: { ...start },
    shared,
    flash: 0,
    burst: 0,
    reveal: { from: start.clarity, to: start.clarity, start: 0, active: false },
    theme,
    pal,
    view: { top: pal.top.clone(), horizon: pal.horizon.clone(), sun: pal.sun.clone(), hemi: pal.hemi.clone(), sunDir: pal.sunDir.clone(), light: 1 },
  };
}

/** Ease the palette towards the theme and mix in the level's haze. Called once per frame. */
export function updatePalette(w: World, dt: number) {
  const target = PALETTES[w.theme];
  const k = 1 - Math.exp(-dt * 1.2);
  const p = w.pal;
  p.top.lerp(target.top, k);
  p.horizon.lerp(target.horizon, k);
  p.sun.lerp(target.sun, k);
  p.hemi.lerp(target.hemi, k);
  p.deep.lerp(target.deep, k);
  p.shallow.lerp(target.shallow, k);
  p.sunDir.lerp(target.sunDir, k).normalize();
  p.light += (target.light - p.light) * k;
  const haze = 1 - w.cur.sky;
  const dirty = PALETTES.dirty;
  const v = w.view;
  v.top.copy(p.top).lerp(dirty.top, haze);
  v.horizon.copy(p.horizon).lerp(dirty.horizon, haze * 0.9);
  v.sun.copy(p.sun).lerp(dirty.sun, haze);
  v.hemi.copy(p.hemi).lerp(dirty.hemi, haze);
  // the sun drifts a little over time: glints and shadows on the water keep changing
  const t = w.shared.uTime.value;
  v.sunDir.copy(p.sunDir).applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.sin(t * 0.02) * 0.12).normalize();
  v.light = p.light * (0.88 + 0.12 * w.cur.sky);
}

// ---------------------------------------------------------------------------------------------
// Instancing helpers
// ---------------------------------------------------------------------------------------------
export const easeOutBack = (t: number) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

/** Scale of instance i when `shown` (fractional) instances are visible: new ones pop in. */
export const grow = (shown: number, i: number) => {
  const t = Math.min(1, Math.max(0, shown - i));
  return t <= 0 ? 0 : t >= 1 ? 1 : Math.max(0, easeOutBack(t));
};

/** Dispose GPU resources created in useMemo when the component unmounts. */
export function useDispose(...items: ({ dispose: () => void } | null | undefined)[]) {
  const ref = useRef(items);
  useEffect(() => {
    const list = ref.current;
    return () => list.forEach((x) => x?.dispose());
  }, []);
}

export interface Placement {
  pos: THREE.Vector3;
  rotY: number;
  scale: number;
  tilt?: number;
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();

export function writeInstance(mesh: THREE.InstancedMesh, i: number, p: Placement, s: number, yOffset = 0, roll = 0) {
  _e.set(p.tilt ?? 0, p.rotY, roll);
  _q.setFromEuler(_e);
  _s.setScalar(Math.max(1e-4, p.scale * s));
  _p.set(p.pos.x, p.pos.y + yOffset, p.pos.z);
  mesh.setMatrixAt(i, _m.compose(_p, _q, _s));
}

/** InstancedMesh whose visible count follows a (fractional, easing) value. */
export function useGrowing(mesh: RefObject<THREE.InstancedMesh | null>, places: Placement[], read: () => number) {
  const last = useRef(-1);
  useFrame(() => {
    const m = mesh.current;
    if (!m) return;
    const shown = Math.min(places.length, Math.max(0, read()));
    if (Math.abs(shown - last.current) < 0.002) return;
    last.current = shown;
    const n = Math.min(places.length, Math.ceil(shown));
    for (let i = 0; i < n; i++) writeInstance(m, i, places[i], grow(shown, i));
    m.count = n;
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  });
}

/** Static instances written once. */
export function useStaticInstances(mesh: RefObject<THREE.InstancedMesh | null>, places: Placement[], colors?: THREE.Color[]) {
  useEffect(() => {
    const m = mesh.current;
    if (!m) return;
    places.forEach((p, i) => writeInstance(m, i, p, 1));
    if (colors) {
      colors.forEach((c, i) => m.setColorAt(i, c));
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    m.count = places.length;
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [mesh, places, colors]);
}
