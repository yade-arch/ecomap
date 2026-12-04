// My World — the real-time 3D cove (react-three-fiber; the same code runs on web and on native
// through expo-gl). Everything is procedural and animated: terrain, a layered water shader with
// swash and foam, an Aegean village, instanced pines / seagrass / fish / sea life / litter, a
// swimming Caretta caretta, boats, gulls, a bird flock, clouds, sun rays and distant hills.
//
// The level only sets a TARGET look; every frame the current look eases towards it, so a level-up
// is a visible transformation: a ring of clean water spreads over the bay, litter shrinks away,
// new life scales up and light sparkles rise. Shop items (World Coins) are drawn by decor.tsx.
/* eslint-disable react-hooks/immutability, react/no-unknown-property --
   react-three-fiber's model: three.js objects (meshes, materials, the scene) are mutated every
   frame inside useFrame and are not React state; and R3F JSX props (args, geometry, material,
   renderOrder...) are three.js properties, not DOM attributes. */
import { useFrame, useThree } from '@react-three/fiber';
import { type RefObject, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';

import { CAMERA_SHOWCASE, type CameraRig, rigPosition } from './camera';
import { Decor, GullFlock } from './decor';
import {
  bushGeometry,
  cloudGeometry,
  fishGeometry,
  gullParts,
  lighthouseGeometry,
  pierGeometry,
  pineGeometry,
  rockGeometry,
  rowboatGeometry,
  sailboatGeometry,
  seagrassGeometry,
  turtleParts,
} from './geometry';
import type { OwnedItems, SkyTheme } from './items';
import { type LitterKind, layout } from './layout';
import {
  createSharedUniforms,
  createSkyMaterial,
  createWaterMaterial,
  fishMaterial,
  raysMaterial,
  terrainMaterial,
  vegetationMaterial,
} from './materials';
import { type Level, lookFor, type Thing } from './model';
import {
  bagGeometry,
  bottleGeometry,
  canGeometry,
  crabGeometry,
  cupGeometry,
  fishingBoatGeometry,
  bareTreeGeometry,
  FACTORY_CHIMNEYS,
  factoryGeometry,
  houseGeometry,
  islandBaseGeometry,
  solarArrayGeometry,
  turbineBladesGeometry,
  turbineTowerGeometry,
  waterfallGeometry,
  pebbleGeometry,
  starfishGeometry,
  urchinGeometry,
  wrapperGeometry,
} from './models';
import {
  createWorld,
  easeOutBack,
  grow,
  toNum,
  updatePalette,
  useDispose,
  useGrowing,
  useStaticInstances,
  type World,
  writeInstance,
} from './scene-utils';
import { BAY_CENTER, buildTerrainGeometry, heightAt, insideIsland, ISLAND, ISLAND_RADIUS, rng, samplePoints, waterDepthAt } from './terrain';

export interface WorldApi {
  pick: (nx: number, ny: number) => Thing | null;
}

const _c = new THREE.Color();
const _p = new THREE.Vector3();

// ---------------------------------------------------------------------------------------------
// Sky, light, fog, distant hills
// ---------------------------------------------------------------------------------------------
function Atmosphere({ world }: { world: World }) {
  const { scene, camera } = useThree();
  const sky = useMemo(() => createSkyMaterial(world.view.sunDir), [world]);
  const dome = useMemo(() => new THREE.SphereGeometry(900, 32, 16), []);
  const skyMesh = useRef<THREE.Mesh>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const sun = useRef<THREE.DirectionalLight>(null);
  const fog = useMemo(() => new THREE.Fog('#c9e7f6', 200, 900), []);
  useDispose(sky, dome);

  useEffect(() => {
    // transparent background: the island floats over the screen's own soft background
    scene.fog = null;
    scene.background = null;
  }, [scene, fog]);

  useFrame(() => {
    const v = world.view;
    const t = world.cur.sky;
    const u = sky.uniforms;
    (u.uTop.value as THREE.Color).copy(v.top);
    (u.uHorizon.value as THREE.Color).copy(v.horizon);
    (u.uSunDir.value as THREE.Vector3).copy(v.sunDir);
    (u.uSunColor.value as THREE.Color).copy(v.sun);
    u.uHaze.value = 1 - t;
    fog.color.copy(v.horizon);
    fog.near = 90 + 170 * t;
    fog.far = 430 + 560 * t;
    if (skyMesh.current) skyMesh.current.position.copy(camera.position);
    if (hemi.current) {
      hemi.current.color.copy(v.hemi);
      hemi.current.intensity = (1.0 + 0.25 * t) * v.light + world.flash * 0.9;
    }
    if (sun.current) {
      sun.current.color.copy(v.sun);
      sun.current.position.copy(v.sunDir).multiplyScalar(100);
      sun.current.intensity = (1.3 + 0.7 * t) * v.light + world.flash * 1.6;
    }
  });

  return (
    <>
      <hemisphereLight ref={hemi} args={['#cfe8ff', '#6b5a3a', 1.2]} />
      <directionalLight ref={sun} position={[55, 62, -56]} intensity={2} />
    </>
  );
}


// ---------------------------------------------------------------------------------------------
// Floating island: cut the world to a circle, rocky base under it, water pouring off the edge
// ---------------------------------------------------------------------------------------------
function IslandClip() {
  const { gl } = useThree();
  useEffect(() => {
    // 48 vertical planes around the island (apothem = radius): everything outside is clipped
    const n = 48;
    const planes = Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      const normal = new THREE.Vector3(-Math.sin(a), 0, -Math.cos(a));
      const point = new THREE.Vector3(BAY_CENTER.x + Math.sin(a) * ISLAND_RADIUS, 0, BAY_CENTER.z + Math.cos(a) * ISLAND_RADIUS);
      return new THREE.Plane().setFromNormalAndCoplanarPoint(normal, point);
    });
    gl.clippingPlanes = planes;
    return () => {
      gl.clippingPlanes = [];
    };
  }, [gl]);
  return null;
}

function IslandBase() {
  const geo = useMemo(() => islandBaseGeometry(ISLAND_RADIUS, BAY_CENTER, heightAt), []);
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), []);
  useDispose(geo, mat);
  return <mesh geometry={geo} material={mat} raycast={() => null} />;
}

function Waterfall({ world }: { world: World }) {
  const geo = useMemo(() => waterfallGeometry(ISLAND_RADIUS + 0.4, BAY_CENTER, heightAt), []);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uClarity: { value: 0 } },
        vertexShader: /* glsl */ `
          attribute float aEdge;
          varying vec2 vUv;
          varying float vEdge;
          void main() {
            vUv = uv;
            vEdge = aEdge;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform float uClarity;
          varying vec2 vUv;
          varying float vEdge;
          float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float noise(vec2 p) {
            vec2 i = floor(p), f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
          }
          void main() {
            float u = vUv.x * 900.0;
            float v = vUv.y;
            float t = uTime;
            // long vertical streaks sliding down at two speeds
            float s1 = noise(vec2(u * 0.35, v * 6.0 - t * 2.4));
            float s2 = noise(vec2(u * 0.9 + 13.0, v * 14.0 - t * 4.2));
            float s3 = noise(vec2(u * 2.2 + 7.0, v * 30.0 - t * 7.0));
            float streak = s1 * 0.5 + s2 * 0.32 + s3 * 0.18;
            // white water: at the lip, in bright streaks, and spraying apart lower down
            float foam = smoothstep(0.55, 0.85, streak) + smoothstep(0.12, 0.0, v) * 0.9 + smoothstep(0.45, 0.95, v) * 0.55;
            vec3 deep = vec3(0.10, 0.46, 0.66);
            vec3 mid = vec3(0.32, 0.72, 0.86);
            vec3 white = vec3(0.96, 0.99, 1.0);
            vec3 clean = mix(mix(deep, mid, streak), white, clamp(foam, 0.0, 1.0));
            vec3 murky = mix(vec3(0.36, 0.38, 0.24), vec3(0.66, 0.64, 0.48), clamp(foam, 0.0, 1.0));
            vec3 col = mix(murky, clean, uClarity);
            // ragged bottom that breaks into mist, soft sides, thin gaps between strands
            float bottom = 1.0 - smoothstep(0.5, 0.95, v + (s2 - 0.5) * 0.35);
            float strands = mix(1.0, smoothstep(0.18, 0.5, streak), smoothstep(0.1, 0.6, v));
            float alpha = bottom * strands * smoothstep(0.0, 1.0, vEdge) * (0.78 + 0.22 * foam);
            if (alpha < 0.01) discard;
            gl_FragColor = vec4(col, alpha);
            #include <colorspace_fragment>
          }`,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [],
  );
  // spray / mist around the foot and the lip of the fall
  const dot = useDotTexture();
  const mist = useMemo(() => {
    const p = geo.attributes.position as THREE.BufferAttribute;
    const rows = 33;
    const seeds: number[] = [];
    for (let c = 0; c < p.count / rows; c += 2) {
      const top = c * rows;
      const low = c * rows + Math.round(rows * 0.62);
      seeds.push(p.getX(low), p.getY(low), p.getZ(low), p.getX(top), p.getY(top), p.getZ(top));
    }
    const n = 260;
    const base = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const pair = (i * 7) % Math.max(1, seeds.length / 6);
      const atTop = i % 4 === 0;
      const o = pair * 6 + (atTop ? 3 : 0);
      base.set([seeds[o] ?? 0, seeds[o + 1] ?? 0, seeds[o + 2] ?? 0], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(base.slice(), 3));
    return { g, base, n };
  }, [geo]);
  const mistMat = useMemo(
    () => new THREE.PointsMaterial({ color: '#f4fbff', map: dot, size: 5, transparent: true, opacity: 0.55, depthWrite: false, sizeAttenuation: true }),
    [dot],
  );
  useDispose(geo, mat, mist.g, mistMat);
  useFrame(() => {
    const t = world.shared.uTime.value;
    mat.uniforms.uTime.value = t;
    mat.uniforms.uClarity.value = world.cur.clarity;
    mistMat.opacity = 0.2 + 0.4 * world.cur.clarity;
    const pos = mist.g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < mist.n; i++) {
      const k = (t * 0.25 + i * 0.618) % 1; // life 0..1
      const sx = Math.sin(i * 12.9) * 6;
      const sz = Math.cos(i * 7.3) * 6 - 2;
      pos.setXYZ(i, mist.base[i * 3] + sx * k, mist.base[i * 3 + 1] + (i % 4 === 0 ? 1.5 : -4) * k + Math.sin(i) * 2, mist.base[i * 3 + 2] + sz * k);
    }
    pos.needsUpdate = true;
  });
  return (
    <group>
      <mesh geometry={geo} material={mat} renderOrder={6} raycast={() => null} />
      <points geometry={mist.g} material={mistMat} renderOrder={7} raycast={() => null} />
    </group>
  );
}

/** Soft round sprite for smoke / sparkles (DataTexture works on web and in expo-gl). */
function useDotTexture() {
  const tex = useMemo(() => {
    const n = 32;
    const data = new Uint8Array(n * n * 4);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const d = Math.hypot(x - n / 2 + 0.5, y - n / 2 + 0.5) / (n / 2);
        data.set([255, 255, 255, Math.round(Math.max(0, 1 - d) ** 1.6 * 255)], (y * n + x) * 4);
      }
    const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
    t.needsUpdate = true;
    return t;
  }, []);
  useDispose(tex);
  return tex;
}

/** A smoking factory on the coast: full at level 1, fading out as the bay gets clean. */
function Industry({ world }: { world: World }) {
  const spot = useMemo(() => {
    let best = { x: 30, z: 18, h: 2, score: -1 };
    for (let x = 14; x <= 60; x += 2)
      for (let z = -14; z <= 44; z += 2) {
        if (!insideIsland(x, z, 16)) continue;
        const h = heightAt(x, z);
        if (h < 1.6 || h > 9) continue;
        const slope = Math.abs(heightAt(x + 5, z) - heightAt(x - 5, z)) + Math.abs(heightAt(x, z + 4) - heightAt(x, z - 4));
        const score = 10 - slope - Math.abs(h - 3) * 0.3;
        if (score > best.score) best = { x, z, h, score };
      }
    return best;
  }, []);
  const geo = useMemo(() => factoryGeometry(), []);
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), []);
  const dot = useDotTexture();
  const count = 150;
  const smokeGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    return g;
  }, []);
  const smokeMat = useMemo(
    () => new THREE.PointsMaterial({ color: '#5b5f63', map: dot, size: 3.2, transparent: true, opacity: 0.7, depthWrite: false, sizeAttenuation: true }),
    [dot],
  );
  useDispose(geo, mat, smokeGeo, smokeMat);
  const group = useRef<THREE.Group>(null);
  useFrame(() => {
    const g = group.current;
    if (!g) return;
    const f = Math.min(1, Math.max(0, (0.72 - world.cur.clarity) / 0.5));
    g.visible = f > 0.01;
    if (!g.visible) return;
    g.scale.setScalar(easeOutBack(f));
    smokeMat.opacity = 0.75 * f;
    const t = world.shared.uTime.value;
    const pos = smokeGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < count; i++) {
      const [cx, cy, cz] = FACTORY_CHIMNEYS[i % 3];
      const p = (t * 0.16 + i * 0.137) % 1;
      pos.setXYZ(i, cx + p * 7 + Math.sin(i * 1.7 + t) * p * 1.6, cy + p * 16, cz + Math.cos(i * 2.3) * p * 2.5);
    }
    pos.needsUpdate = true;
  });
  return (
    <group ref={group} position={[spot.x, spot.h - 0.4, spot.z]} rotation={[0, Math.atan2(BAY_CENTER.x - spot.x, BAY_CENTER.z - spot.z), 0]} userData={{ thing: 'factory' }}>
      <mesh geometry={geo} material={mat} />
      <points geometry={smokeGeo} material={smokeMat} frustumCulled={false} raycast={() => null} />
    </group>
  );
}

/** Leafless trees on the dry hills of a polluted world; they vanish as the forest recovers. */
function BareTrees({ world }: { world: World }) {
  const places = useMemo(() => {
    const r = rng(53);
    return samplePoints(22, 54, 2.4, 14, { radius: 76, filter: (x, z) => insideIsland(x, z, 6) }).map((pos) => ({
      pos: pos.setY(pos.y - 0.1),
      rotY: r() * 6.28,
      scale: 0.9 + r() * 0.6,
    }));
  }, []);
  const geo = useMemo(() => bareTreeGeometry(), []);
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true }), []);
  const ref = useRef<THREE.InstancedMesh>(null);
  useDispose(geo, mat);
  useGrowing(ref, places, () => places.length * Math.max(0, 1 - world.cur.greenery * 1.6));
  return <instancedMesh ref={ref} args={[geo, mat, places.length]} userData={{ thing: 'bare_tree' }} frustumCulled={false} />;
}

/** Wind turbines on the hills and solar arrays near the village (a green-energy island). */
function EcoTech({ world }: { world: World }) {
  const spots = useMemo(() => {
    let left = { x: -40, z: 0, h: -99 };
    let right = { x: 40, z: 0, h: -99 };
    const flat: { x: number; z: number; h: number }[] = [];
    for (let x = -70; x <= 70; x += 3)
      for (let z = -76; z <= 64; z += 3) {
        if (!insideIsland(x, z, 12)) continue;
        const h = heightAt(x, z);
        if (x < -18 && h > left.h) left = { x, z, h };
        if (x > 18 && z > -30 && h > right.h && Math.hypot(x - ISLAND.x, z - ISLAND.z) > 18) right = { x, z, h };
        const slope = Math.abs(heightAt(x + 1.5, z) - heightAt(x - 1.5, z)) + Math.abs(heightAt(x, z + 1.5) - heightAt(x, z - 1.5));
        if (h > 2.5 && h < 9 && slope < 0.6 && z > 10) flat.push({ x, z, h });
      }
    const solar = [flat[Math.floor(flat.length * 0.25)], flat[Math.floor(flat.length * 0.75)]].filter(Boolean);
    return { turbines: [left, right], solar };
  }, []);
  const tower = useMemo(() => turbineTowerGeometry(), []);
  const blades = useMemo(() => turbineBladesGeometry(), []);
  const solar = useMemo(() => solarArrayGeometry(), []);
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), []);
  useDispose(tower, blades, solar, mat);
  const rotors = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(() => {
    const t = world.shared.uTime.value;
    rotors.current.forEach((r, i) => {
      if (r) r.rotation.z = t * (1.1 + i * 0.2);
    });
  });
  return (
    <>
      {spots.turbines.map((p, i) => {
        const yaw = Math.atan2(BAY_CENTER.x - p.x, BAY_CENTER.z - p.z);
        return (
          <group key={`t${i}`} position={[p.x, p.h - 0.3, p.z]} rotation={[0, yaw, 0]} userData={{ thing: 'turbine' }}>
            <mesh geometry={tower} material={mat} />
            <mesh
              ref={(m) => {
                rotors.current[i] = m;
              }}
              geometry={blades}
              material={mat}
              position={[0, 16, 1.3]}
            />
          </group>
        );
      })}
      {spots.solar.map((p, i) => (
        <mesh key={`s${i}`} geometry={solar} material={mat} position={[p.x, p.h, p.z]} rotation={[0, Math.atan2(BAY_CENTER.x - p.x, BAY_CENTER.z - p.z) + Math.PI, 0]} userData={{ thing: 'solar' }} />
      ))}
    </>
  );
}

// ---------------------------------------------------------------------------------------------
// Land and water
// ---------------------------------------------------------------------------------------------
function Terrain({ world }: { world: World }) {
  const geo = useMemo(() => buildTerrainGeometry(), []);
  const mat = useMemo(() => terrainMaterial(world.shared), [world]);
  useDispose(geo, mat);
  return <mesh geometry={geo} material={mat} userData={{ thing: 'terrain' }} />;
}

const LIGHT_DEEP = new THREE.Color('#2a9fd4');
const LIGHT_SHALLOW = new THREE.Color('#86f2e6');

/** bright: the dolphin family is in the bay -> the sea turns a touch lighter. */
function Water({ world, bright = false }: { world: World; bright?: boolean }) {
  const lift = useRef(0);
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(1400, 1400, 170, 170);
    g.rotateX(-Math.PI / 2);
    // finer grid near the cove: squeeze vertices towards the centre
    const p = g.attributes.position as THREE.BufferAttribute;
    const depth = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) {
      const k = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), 2.2) * 700;
      const x = k(p.getX(i) / 700);
      const z = k(p.getZ(i) / 700);
      p.setXYZ(i, x, 0, z);
      depth[i] = waterDepthAt(x, z);
    }
    g.setAttribute('aDepth', new THREE.BufferAttribute(depth, 1));
    g.computeBoundingSphere();
    return g;
  }, []);
  const mat = useMemo(() => createWaterMaterial(world.view.sunDir), [world]);
  useDispose(geo, mat);
  useFrame(() => {
    const u = mat.uniforms;
    const time = world.shared.uTime.value;
    u.uTime.value = time;
    const rv = world.reveal;
    if (rv.active) {
      const radius = (time - rv.start) * 55;
      u.uClarityFrom.value = rv.from;
      u.uClarity.value = rv.to;
      u.uRevealR.value = radius;
      if (radius > 240) rv.active = false;
    } else {
      u.uClarityFrom.value = world.cur.clarity;
      u.uClarity.value = world.cur.clarity;
      u.uRevealR.value = 9999;
    }
    u.uCaustics.value = Math.max(0, world.cur.clarity - 0.5) * 2 * (0.4 + 0.6 * world.cur.sunRays);
    u.uSkyTop.value.copy(world.view.top);
    u.uSkyHorizon.value.copy(world.view.horizon);
    u.uSunDir.value.copy(world.view.sunDir);
    u.uSunColor.value.copy(world.view.sun);
    lift.current += ((bright ? 1 : 0) - lift.current) * 0.04;
    u.uDeep.value.copy(world.pal.deep).lerp(LIGHT_DEEP, 0.35 * lift.current);
    u.uShallow.value.copy(world.pal.shallow).lerp(LIGHT_SHALLOW, 0.3 * lift.current);
  });
  return <mesh geometry={geo} material={mat} renderOrder={5} userData={{ thing: 'sea' }} />;
}

function Village() {
  const { houses } = layout();
  const geo = useMemo(() => houseGeometry(), []);
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true }), []);
  const ref = useRef<THREE.InstancedMesh>(null);
  useDispose(geo, mat);
  useStaticInstances(ref, houses);
  return <instancedMesh ref={ref} args={[geo, mat, houses.length]} userData={{ thing: 'village' }} />;
}

function Pines({ world }: { world: World }) {
  const { pines } = layout();
  const geo = useMemo(() => pineGeometry(), []);
  const mat = useMemo(() => vegetationMaterial(world.shared, { bend: 0.008, speed: 1.3, key: 'pine' }), [world]);
  const ref = useRef<THREE.InstancedMesh>(null);
  useDispose(geo, mat);
  useGrowing(ref, pines, () => world.cur.pines);
  return <instancedMesh ref={ref} args={[geo, mat, pines.length]} userData={{ thing: 'pine' }} frustumCulled={false} />;
}

function Bushes({ world }: { world: World }) {
  const { bushes } = layout();
  const geo = useMemo(() => bushGeometry(), []);
  const mat = useMemo(() => vegetationMaterial(world.shared, { bend: 0.025, speed: 1.6, key: 'bush', flat: true }), [world]);
  const ref = useRef<THREE.InstancedMesh>(null);
  useDispose(geo, mat);
  useGrowing(ref, bushes, () => bushes.length * (0.4 + 0.6 * world.cur.greenery));
  return <instancedMesh ref={ref} args={[geo, mat, bushes.length]} userData={{ thing: 'pine' }} frustumCulled={false} />;
}

function Rocks() {
  const { rocks } = layout();
  const geo = useMemo(() => rockGeometry(), []);
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), []);
  const ref = useRef<THREE.InstancedMesh>(null);
  useDispose(geo, mat);
  useStaticInstances(ref, rocks);
  return <instancedMesh ref={ref} args={[geo, mat, rocks.length]} userData={{ thing: 'rock' }} />;
}

function Pebbles() {
  const { pebbles, pebbleColors } = layout();
  const geo = useMemo(() => pebbleGeometry(), []);
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), []);
  const ref = useRef<THREE.InstancedMesh>(null);
  useDispose(geo, mat);
  useStaticInstances(ref, pebbles, pebbleColors);
  return <instancedMesh ref={ref} args={[geo, mat, pebbles.length]} renderOrder={1} raycast={() => null} />;
}

function Seagrass({ world }: { world: World }) {
  const { seagrass } = layout();
  const geo = useMemo(() => seagrassGeometry(), []);
  const mat = useMemo(() => vegetationMaterial(world.shared, { bend: 0.09, speed: 0.9, key: 'grass' }), [world]);
  const ref = useRef<THREE.InstancedMesh>(null);
  useDispose(geo, mat);
  useGrowing(ref, seagrass, () => world.cur.seagrass);
  return (
    <instancedMesh ref={ref} args={[geo, mat, seagrass.length]} renderOrder={1} userData={{ thing: 'seagrass', pickRadius: 1.1 }} frustumCulled={false} />
  );
}

/** Starfish and sea urchins on the floor: more of them as the bay heals. */
function SeabedLife({ world }: { world: World }) {
  const { starfish, urchins } = layout();
  const starGeo = useMemo(() => starfishGeometry(), []);
  const urchinGeo = useMemo(() => urchinGeometry(), []);
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true }), []);
  const stars = useRef<THREE.InstancedMesh>(null);
  const urch = useRef<THREE.InstancedMesh>(null);
  useDispose(starGeo, urchinGeo, mat);
  useEffect(() => {
    const m = stars.current;
    if (!m) return;
    const palette = ['#f26b3a', '#e63946', '#f4a261', '#9b5de5'];
    starfish.forEach((_, i) => m.setColorAt(i, _c.set(palette[i % palette.length])));
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [starfish]);
  useGrowing(stars, starfish, () => starfish.length * world.cur.critters);
  useGrowing(urch, urchins, () => urchins.length * world.cur.critters);
  return (
    <>
      <instancedMesh ref={stars} args={[starGeo, mat, starfish.length]} renderOrder={1} userData={{ thing: 'starfish', pickRadius: 1.2 }} frustumCulled={false} />
      <instancedMesh ref={urch} args={[urchinGeo, mat, urchins.length]} renderOrder={1} userData={{ thing: 'urchin', pickRadius: 1.1 }} frustumCulled={false} />
    </>
  );
}

/** Crabs scuttling sideways on the wet sand (once the bay is healthy enough). */
function Crabs({ world }: { world: World }) {
  const { crabs } = layout();
  const geo = useMemo(() => crabGeometry(), []);
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true }), []);
  const ref = useRef<THREE.InstancedMesh>(null);
  useDispose(geo, mat);
  useFrame(() => {
    const m = ref.current;
    if (!m) return;
    const shown = crabs.length * Math.max(0, world.cur.critters - 0.25) * 1.35;
    const n = Math.min(crabs.length, Math.ceil(shown));
    const t = world.shared.uTime.value;
    for (let i = 0; i < n; i++) {
      const c = crabs[i];
      // walk a few steps one way, pause, walk back
      const walk = Math.sin(t * 0.5 + c.phase);
      const off = Math.sign(walk) * Math.pow(Math.abs(walk), 0.6) * 1.6;
      _p.set(c.pos.x + Math.cos(c.rotY) * off, c.pos.y + 0.08, c.pos.z - Math.sin(c.rotY) * off);
      const jitter = Math.abs(Math.cos(t * 0.5 + c.phase)) > 0.2 ? Math.sin(t * 22 + i) * 0.03 : 0;
      writeInstance(m, i, { pos: _p, rotY: c.rotY, scale: 1.1 }, grow(shown, i), jitter);
    }
    m.count = n;
    m.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[geo, mat, crabs.length]} userData={{ thing: 'crab', pickRadius: 1.2 }} frustumCulled={false} />;
}

// ---------------------------------------------------------------------------------------------
// Litter (recognisable: bottles, cans, cups, crisp packets, bags) — beach, floating, sea floor
// ---------------------------------------------------------------------------------------------
const LITTER_KINDS: LitterKind[] = ['bottle', 'can', 'cup', 'wrapper', 'bag'];

function Litter({ world }: { world: World }) {
  const { litter } = layout();
  const geos = useMemo(
    () => ({ bottle: bottleGeometry(), can: canGeometry(), cup: cupGeometry(), wrapper: wrapperGeometry(), bag: bagGeometry() }),
    [],
  );
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true }), []);
  const glassy = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.88 }), []);
  useDispose(mat, glassy, ...Object.values(geos));
  const refs = useRef<(THREE.InstancedMesh | null)[]>([]);
  const groups = useMemo(() => LITTER_KINDS.map((k) => litter.filter((l) => l.kind === k)), [litter]);

  useFrame(() => {
    const visible = world.cur.litter * litter.length;
    const t = world.shared.uTime.value;
    groups.forEach((items, gi) => {
      const m = refs.current[gi];
      if (!m) return;
      let n = 0;
      for (const l of items) {
        // pieces with a high order go first; each shrinks away over one "slot"
        const s = Math.min(1, Math.max(0, visible - l.order));
        if (s <= 0) continue;
        const floating = l.place === 'floating';
        const bob = floating ? Math.sin(t * 1.4 + l.order) * 0.07 : 0;
        const roll = floating ? Math.sin(t * 1.1 + l.order * 2) * 0.12 : 0;
        writeInstance(m, n, { ...l, rotY: l.rotY + (floating ? Math.sin(t * 0.3 + l.order) * 0.4 : 0) }, s, bob, roll);
        n++;
      }
      m.count = n;
      m.instanceMatrix.needsUpdate = true;
    });
  });

  return (
    <>
      {LITTER_KINDS.map((k, i) => (
        <instancedMesh
          key={k}
          ref={(m) => {
            refs.current[i] = m;
          }}
          args={[geos[k], k === 'bottle' ? glassy : mat, Math.max(1, groups[i].length)]}
          renderOrder={1}
          userData={{ thing: 'litter', pickRadius: 1.2 }}
          frustumCulled={false}
        />
      ))}
    </>
  );
}

// ---------------------------------------------------------------------------------------------
// Sea life
// ---------------------------------------------------------------------------------------------
const FISH_COLORS = ['#c7d3dc', '#a9bccb', '#d8dee3', '#8fa8ba'];
const REEF_COLORS = ['#ff8a2a', '#ffd23f', '#2bb3ff', '#ff5d8f', '#7bff9a', '#b38cff'];

function Fish({ world }: { world: World }) {
  const { fish } = layout();
  const geo = useMemo(() => fishGeometry(), []);
  const mat = useMemo(() => fishMaterial(world.shared), [world]);
  const ref = useRef<THREE.InstancedMesh>(null);
  useDispose(geo, mat);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    fish.forEach((_, i) => {
      const palette = i >= 32 ? REEF_COLORS : FISH_COLORS;
      m.setColorAt(i, _c.set(palette[i % palette.length]));
    });
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [fish]);

  useFrame(() => {
    const m = ref.current;
    if (!m) return;
    const shown = Math.min(fish.length, world.cur.fish);
    const n = Math.ceil(shown);
    const t = world.shared.uTime.value;
    for (let i = 0; i < n; i++) {
      const f = fish[i];
      const s = f.school;
      const a = t * s.w + f.phase;
      const rx = s.rx + f.dr;
      const rz = s.rz + f.dr;
      // ellipse or figure-of-eight; both give the swimming direction (velocity) analytically
      const x = s.x + Math.cos(a) * rx;
      const z = s.z + (s.eight ? Math.sin(2 * a) * 0.5 : Math.sin(a)) * rz;
      const vx = -Math.sin(a) * rx * s.w;
      const vz = (s.eight ? Math.cos(2 * a) : Math.cos(a)) * rz * s.w;
      const y = s.y + f.dy + Math.sin(t * 0.8 + f.phase) * 0.25;
      _p.set(x, Math.min(y, -0.45), z);
      writeInstance(m, i, { pos: _p, rotY: Math.atan2(vx, vz), scale: f.scale }, grow(shown, i));
    }
    m.count = n;
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[geo, mat, fish.length]} renderOrder={1} userData={{ thing: 'fish', pickRadius: 1.4, reefFrom: 32 }} frustumCulled={false} />
  );
}

function Turtle({ world }: { world: World }) {
  const parts = useMemo(() => turtleParts(), []);
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true }), []);
  useDispose(parts.body, parts.flipper, mat);
  const root = useRef<THREE.Group>(null);
  const flippers = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(() => {
    const g = root.current;
    if (!g) return;
    const s = Math.max(0, world.cur.turtle);
    g.visible = s > 0.01;
    if (!g.visible) return;
    const t = world.shared.uTime.value * 0.11;
    const x = 2 + Math.sin(t) * 15;
    const z = -12 + Math.sin(t * 2) * 8;
    const vx = Math.cos(t) * 15;
    const vz = Math.cos(t * 2) * 16;
    g.position.set(x, -2.1 + Math.sin(t * 5) * 0.35, z);
    g.rotation.set(Math.sin(t * 5) * 0.08, Math.atan2(vx, vz), Math.sin(t) * 0.12);
    g.scale.setScalar(1.25 * easeOutBack(Math.min(1, s)));
    const k = Math.sin(world.shared.uTime.value * 2.2);
    flippers.current.forEach((f, i) => {
      if (!f) return;
      const side = i % 2 === 0 ? 1 : -1;
      const front = i < 2;
      f.rotation.z = side * (front ? 0.55 * k : 0.25 * -k);
      f.rotation.y = side * (front ? 0.35 : -0.6);
    });
  });
  const flipperPos: [number, number, number][] = [
    [0.55, -0.05, 0.6],
    [-0.55, -0.05, 0.6],
    [0.5, -0.05, -0.75],
    [-0.5, -0.05, -0.75],
  ];
  return (
    <group ref={root} userData={{ thing: 'turtle', pickRadius: 2.4 }} renderOrder={1}>
      <mesh geometry={parts.body} material={mat} />
      {flipperPos.map((p, i) => (
        <mesh
          key={i}
          ref={(m) => {
            flippers.current[i] = m;
          }}
          geometry={parts.flipper}
          material={mat}
          position={p}
          scale={[i % 2 === 0 ? (i < 2 ? 1 : 0.6) : -(i < 2 ? 1 : 0.6), 1, i < 2 ? 1 : 0.7]}
        />
      ))}
    </group>
  );
}

// ---------------------------------------------------------------------------------------------
// Harbour: pier, rowboat, moored fishing boats, the level-4 sailboat, lighthouse
// ---------------------------------------------------------------------------------------------
function Harbour({ world }: { world: World }) {
  const { pierStart, pierDir, moored } = layout();
  const pier = useMemo(() => pierGeometry(17), []);
  const row = useMemo(() => rowboatGeometry(), []);
  const sail = useMemo(() => sailboatGeometry(), []);
  const fishing = useMemo(() => moored.map((b) => fishingBoatGeometry(b.color)), [moored]);
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), []);
  useDispose(pier, row, sail, mat, ...fishing);
  const rowRef = useRef<THREE.Mesh>(null);
  const sailRef = useRef<THREE.Mesh>(null);
  const boatRefs = useRef<(THREE.Mesh | null)[]>([]);
  const yaw = Math.atan2(pierDir.x, pierDir.z);
  const start = useMemo(() => pierStart.clone().addScaledVector(pierDir, -3).setY(0), [pierStart, pierDir]);
  const rowBase = useMemo(
    () => start.clone().addScaledVector(pierDir, 12).add(new THREE.Vector3(pierDir.z, 0, -pierDir.x).multiplyScalar(2.4)),
    [start, pierDir],
  );

  useFrame(() => {
    const t = world.shared.uTime.value;
    if (rowRef.current) {
      rowRef.current.position.set(rowBase.x, 0.05 + Math.sin(t * 1.3) * 0.08, rowBase.z);
      rowRef.current.rotation.set(Math.sin(t * 1.1) * 0.04, yaw + 0.15, Math.sin(t * 1.3) * 0.05);
    }
    moored.forEach((b, i) => {
      const m = boatRefs.current[i];
      if (!m) return;
      m.position.set(b.pos.x, 0.08 + Math.sin(t * 1.15 + i * 2) * 0.1, b.pos.z);
      m.rotation.set(Math.sin(t * 0.9 + i) * 0.035, b.rotY + Math.sin(t * 0.2 + i) * 0.08, Math.sin(t * 1.15 + i * 2) * 0.05);
    });
    const s = sailRef.current;
    if (s) {
      const k = Math.max(0, world.cur.sailboat);
      s.visible = k > 0.01;
      if (s.visible) {
        const a = t * 0.035;
        s.position.set(6 + Math.cos(a) * 16, 0.15 + Math.sin(t * 1.1) * 0.12, -36 + Math.sin(a) * 9);
        s.rotation.set(Math.sin(t * 0.9) * 0.03, Math.atan2(-Math.sin(a) * 16, Math.cos(a) * 9), 0.08 + Math.sin(t * 0.8) * 0.04);
        s.scale.setScalar(easeOutBack(Math.min(1, k)));
      }
    }
  });

  return (
    <>
      <mesh geometry={pier} material={mat} position={start} rotation={[0, yaw, 0]} userData={{ thing: 'pier' }} />
      <mesh ref={rowRef} geometry={row} material={mat} userData={{ thing: 'rowboat' }} />
      {fishing.map((g, i) => (
        <mesh
          key={i}
          ref={(m) => {
            boatRefs.current[i] = m;
          }}
          geometry={g}
          material={mat}
          userData={{ thing: 'fishing_boat' }}
        />
      ))}
      <mesh ref={sailRef} geometry={sail} material={mat} userData={{ thing: 'sailboat' }} />
    </>
  );
}

function Lighthouse({ world }: { world: World }) {
  const geo = useMemo(() => lighthouseGeometry(), []);
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true }), []);
  const beamGeo = useMemo(() => new THREE.ConeGeometry(2.2, 26, 16, 1, true).rotateZ(Math.PI / 2).translate(13, 0, 0), []);
  const beamMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0.0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    [],
  );
  useDispose(geo, mat, beamGeo, beamMat);
  const beam = useRef<THREE.Mesh>(null);
  const pos = useMemo(() => {
    let best = new THREE.Vector3(ISLAND.x, heightAt(ISLAND.x, ISLAND.z), ISLAND.z);
    for (let dx = -4; dx <= 4; dx += 1)
      for (let dz = -4; dz <= 4; dz += 1) {
        const h = heightAt(ISLAND.x + dx, ISLAND.z + dz);
        if (h > best.y) best = new THREE.Vector3(ISLAND.x + dx, h, ISLAND.z + dz);
      }
    return best.setY(best.y - 0.4);
  }, []);
  useFrame(() => {
    // the lamp sweeps when the light is low (sunset theme / hazy levels)
    const low = 1 - world.view.light;
    beamMat.opacity = Math.max(0, low * 0.9 - 0.05) * 0.35;
    if (beam.current) beam.current.rotation.y = world.shared.uTime.value * 0.6;
  });
  return (
    <group position={pos} userData={{ thing: 'lighthouse' }}>
      <mesh geometry={geo} material={mat} scale={0.95} />
      <mesh ref={beam} geometry={beamGeo} material={beamMat} position={[0, 8.6, 0]} raycast={() => null} />
    </group>
  );
}

// ---------------------------------------------------------------------------------------------
// Sky life
// ---------------------------------------------------------------------------------------------
function Clouds({ world }: { world: World }) {
  const items = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => ({
        geo: cloudGeometry(i + 3),
        angle: (i / 12) * Math.PI * 2 + i * 0.4,
        dist: 100 + ((i * 37) % 120),
        y: 46 + ((i * 13) % 30),
        scale: 1 + ((i * 7) % 5) * 0.2,
        speed: 0.008 + (i % 3) * 0.003,
      })),
    [],
  );
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.35, flatShading: true }), []);
  useDispose(mat, ...items.map((c) => c.geo));
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(() => {
    const t = world.shared.uTime.value;
    _c.set('#b9b4a8').lerp(world.view.sun, 0.25 + 0.75 * world.cur.sky);
    mat.color.copy(_c);
    mat.emissive.copy(_c);
    items.forEach((c, i) => {
      const m = refs.current[i];
      if (!m) return;
      const a = c.angle + t * c.speed;
      m.position.set(Math.sin(a) * c.dist, c.y, Math.cos(a) * c.dist - 20);
      m.rotation.y = -a;
    });
  });
  return (
    <>
      {items.map((c, i) => (
        <mesh
          key={i}
          ref={(m) => {
            refs.current[i] = m;
          }}
          geometry={c.geo}
          material={mat}
          scale={c.scale}
          raycast={() => null}
        />
      ))}
    </>
  );
}

const LEVEL_GULLS = [
  { cx: -6, cz: -14, r: 16, y: 18, w: 0.16 },
  { cx: 18, cz: -40, r: 12, y: 24, w: -0.21 },
  { cx: -22, cz: 4, r: 20, y: 21, w: 0.13 },
  { cx: 30, cz: -18, r: 10, y: 27, w: 0.19 },
  { cx: 4, cz: -56, r: 14, y: 30, w: -0.15 },
];

/** A V of small birds crossing the sky now and then (once the air is clean enough). */
function BirdFlock({ world }: { world: World }) {
  const parts = useMemo(() => gullParts(), []);
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ color: '#3a3a3a', side: THREE.DoubleSide }), []);
  useDispose(parts.wing, parts.body, mat);
  const group = useRef<THREE.Group>(null);
  const wings = useRef<(THREE.Mesh | null)[]>([]);
  const birds = useMemo(() => Array.from({ length: 7 }, (_, i) => ({ x: (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 2.2, z: -Math.ceil(i / 2) * 2.4 })), []);
  useFrame(() => {
    const g = group.current;
    if (!g) return;
    const t = world.shared.uTime.value;
    g.visible = world.cur.sky > 0.35;
    if (!g.visible) return;
    const cycle = (t * 6) % 520; // crosses every ~90 s
    g.position.set(-260 + cycle, 42 + Math.sin(t * 0.3) * 3, -120 + cycle * 0.25);
    g.rotation.y = Math.atan2(1, 0.25);
    wings.current.forEach((w, i) => {
      if (w) w.rotation.z = (i % 2 ? -1 : 1) * Math.sin(t * 9 + Math.floor(i / 2) * 0.6) * 0.7;
    });
  });
  return (
    <group ref={group}>
      {birds.map((b, i) => (
        <group key={i} position={[b.x, 0, b.z]} scale={0.9}>
          <mesh
            ref={(m) => {
              wings.current[i * 2] = m;
            }}
            geometry={parts.wing}
            material={mat}
            raycast={() => null}
          />
          <mesh
            ref={(m) => {
              wings.current[i * 2 + 1] = m;
            }}
            geometry={parts.wing}
            material={mat}
            scale={[-1, 1, 1]}
            raycast={() => null}
          />
        </group>
      ))}
    </group>
  );
}

// ---------------------------------------------------------------------------------------------
// Water effects
// ---------------------------------------------------------------------------------------------
function Haze({ world }: { world: World }) {
  const { haze } = layout();
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(haze, 3));
    return g;
  }, [haze]);
  const mat = useMemo(
    () => new THREE.PointsMaterial({ color: '#8f8656', size: 0.22, transparent: true, opacity: 0.7, depthWrite: false, sizeAttenuation: true }),
    [],
  );
  useDispose(geo, mat);
  const ref = useRef<THREE.Points>(null);
  useFrame(() => {
    mat.opacity = 0.75 * world.cur.haze;
    if (ref.current) {
      ref.current.visible = world.cur.haze > 0.02;
      ref.current.position.x = Math.sin(world.shared.uTime.value * 0.15) * 0.6;
    }
  });
  return <points ref={ref} geometry={geo} material={mat} renderOrder={2} raycast={() => null} />;
}

function SunRays({ world }: { world: World }) {
  const { rays } = layout();
  const geo = useMemo(() => new THREE.PlaneGeometry(1, 8).translate(0, -4, 0), []);
  const mat = useMemo(() => raysMaterial(), []);
  useDispose(geo, mat);
  const group = useRef<THREE.Group>(null);
  useFrame(() => {
    mat.uniforms.uTime.value = world.shared.uTime.value;
    mat.uniforms.uOpacity.value = 0.32 * world.cur.sunRays;
    if (group.current) group.current.visible = world.cur.sunRays > 0.02;
  });
  return (
    <group ref={group}>
      {rays.map((r, i) => (
        <mesh
          key={i}
          geometry={geo}
          material={mat}
          position={[r.x, -0.1, r.z]}
          rotation={[0.18, r.rotY, 0.12]}
          scale={[r.w, 1, 1]}
          renderOrder={3}
          raycast={() => null}
        />
      ))}
    </group>
  );
}

/** Level-up: motes of light rising out of the bay. */
function Sparkles({ world }: { world: World }) {
  const count = 220;
  const seeds = useMemo(() => {
    const a = new Float32Array(count * 4);
    const rand = rng(23);
    for (let i = 0; i < count; i++) {
      const ang = rand() * Math.PI * 2;
      const d = Math.sqrt(rand()) * 38;
      a.set([Math.sin(ang) * d, -6 + Math.cos(ang) * d * 0.85, rand(), 0.5 + rand()], i * 4);
    }
    return a;
  }, []);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    return g;
  }, []);
  // soft round sprite made in code (DataTexture works on web and in expo-gl alike)
  const dot = useMemo(() => {
    const n = 32;
    const data = new Uint8Array(n * n * 4);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const d = Math.hypot(x - n / 2 + 0.5, y - n / 2 + 0.5) / (n / 2);
        const a = Math.max(0, 1 - d) ** 2;
        data.set([255, 255, 255, Math.round(a * 255)], (y * n + x) * 4);
      }
    const tex = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
    tex.needsUpdate = true;
    return tex;
  }, []);
  const mat = useMemo(
    () => new THREE.PointsMaterial({ color: '#fff7c2', map: dot, size: 0.9, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }),
    [dot],
  );
  useDispose(geo, mat, dot);
  const ref = useRef<THREE.Points>(null);
  useFrame(() => {
    const pts = ref.current;
    if (!pts) return;
    pts.visible = world.burst > 0.01;
    if (!pts.visible) return;
    const life = 1 - world.burst; // 0 -> 1 over the burst
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < count; i++) {
      const sx = seeds[i * 4];
      const sz = seeds[i * 4 + 1];
      const delay = seeds[i * 4 + 2] * 0.4;
      const speed = seeds[i * 4 + 3];
      const k = Math.max(0, life - delay);
      pos.setXYZ(i, sx + Math.sin(k * 6 + i) * 0.4, k * 14 * speed, sz + Math.cos(k * 5 + i) * 0.4);
    }
    pos.needsUpdate = true;
    mat.opacity = Math.min(1, world.burst * 1.6);
  });
  return <points ref={ref} geometry={geo} material={mat} renderOrder={6} frustumCulled={false} raycast={() => null} />;
}

// ---------------------------------------------------------------------------------------------
// Camera + picking
// ---------------------------------------------------------------------------------------------
const UNDERWATER: Thing[] = ['fish', 'reef_fish', 'turtle', 'seagrass', 'litter', 'rock', 'starfish', 'urchin', 'kelp', 'coral', 'sponge'];
const ENVIRONMENT: Thing[] = ['sea', 'shore', 'pine'];

function CameraDriver({ rig }: { rig: CameraRig }) {
  const { camera, size } = useThree();
  const pos = useMemo(() => new THREE.Vector3(), []);
  // portrait phones need a wider lens, otherwise only water fits in the narrow view
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const aspect = size.width / Math.max(1, size.height);
    cam.fov = aspect < 0.8 ? 70 : aspect < 1.2 ? 60 : 50;
    cam.updateProjectionMatrix();
  }, [camera, size.width, size.height]);
  useFrame((_, dt) => {
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * 4.5);
    // idle: drift slowly around the cove after 8 s without input
    if (performance.now() - rig.lastInput > 8000) rig.goal.theta += Math.min(dt, 0.1) * 0.025;
    rig.theta += (rig.goal.theta - rig.theta) * k;
    rig.phi += (rig.goal.phi - rig.phi) * k;
    rig.radius += (rig.goal.radius - rig.radius) * k;
    rig.target.lerp(rig.goal.target, k);
    rigPosition(rig, pos);
    camera.position.copy(pos);
    camera.lookAt(rig.target);
  });
  return null;
}

function Picker({ apiRef }: { apiRef: RefObject<WorldApi | null> }) {
  const { camera, scene } = useThree();
  useEffect(() => {
    const ray = new THREE.Raycaster();
    const v = new THREE.Vector2();
    const mm = new THREE.Matrix4();
    const pp = new THREE.Vector3();
    const thingOf = (o: THREE.Object3D | null): string | null => {
      for (let x = o; x; x = x.parent) if (typeof x.userData?.thing === 'string') return x.userData.thing as string;
      return null;
    };
    // Small things are hard to hit exactly with a finger: anything within its pickRadius of the
    // tap ray counts, the nearest to the camera wins.
    const nearest = (): { thing: Thing; along: number } | null => {
      let best: { thing: Thing; along: number } | null = null;
      const consider = (thing: Thing, pos: THREE.Vector3, radius: number) => {
        if (ray.ray.distanceToPoint(pos) > radius) return;
        const along = pos.distanceTo(ray.ray.origin);
        if (!best || along < best.along) best = { thing, along };
      };
      scene.traverse((o) => {
        const radius = o.userData?.pickRadius as number | undefined;
        if (!radius || !o.visible) return;
        const mesh = o as THREE.InstancedMesh;
        if (mesh.isInstancedMesh) {
          for (let i = 0; i < mesh.count; i++) {
            mesh.getMatrixAt(i, mm);
            const scale = mm.getMaxScaleOnAxis();
            if (scale < 0.25) continue;
            pp.setFromMatrixPosition(mm).applyMatrix4(mesh.matrixWorld);
            const reefFrom = mesh.userData.reefFrom as number | undefined;
            consider((reefFrom !== undefined && i >= reefFrom ? 'reef_fish' : mesh.userData.thing) as Thing, pp, radius * Math.max(1, scale));
          }
        } else if (o.scale.x > 0.25) {
          o.getWorldPosition(pp);
          consider(o.userData.thing as Thing, pp, radius * o.scale.x);
        }
      });
      return best;
    };

    apiRef.current = {
      pick(nx, ny) {
        v.set(nx, ny);
        ray.setFromCamera(v, camera);
        const near = nearest();
        const hits = ray.intersectObjects(scene.children, true);
        let sawSea = false;
        let exact: { thing: Thing; distance: number } | null = null;
        for (const h of hits) {
          const thing = thingOf(h.object);
          if (!thing) continue;
          if (thing === 'sea') {
            sawSea = true;
            continue;
          }
          if (thing === 'terrain') {
            exact = { thing: sawSea ? 'sea' : h.point.y < 1.4 ? 'shore' : 'pine', distance: h.distance };
            break;
          }
          if (sawSea && !UNDERWATER.includes(thing as Thing)) continue;
          exact = { thing: thing as Thing, distance: h.distance };
          break;
        }
        if (near && (!exact || ENVIRONMENT.includes(exact.thing) || near.along < exact.distance + 1)) return near.thing;
        return exact?.thing ?? (sawSea ? 'sea' : null);
      },
    };
    return () => {
      apiRef.current = null;
    };
  }, [apiRef, camera, scene]);
  return null;
}

// ---------------------------------------------------------------------------------------------
// Root
// ---------------------------------------------------------------------------------------------
export function WorldScene({
  level,
  theme,
  items,
  rig,
  apiRef,
  levelUpAt,
}: {
  level: Level;
  theme: SkyTheme;
  items: OwnedItems;
  rig: CameraRig;
  apiRef: RefObject<WorldApi | null>;
  /** changes whenever a level-up should be celebrated (flash, camera focus, clean-water ring) */
  levelUpAt: number;
}) {
  const world = useMemo<World>(
    () => createWorld(lookFor(level), theme, createSharedUniforms()),
    // the initial look only; later changes animate via the effects below
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const shownLevel = useRef(level);

  useEffect(() => {
    const next = toNum(lookFor(level));
    if (level !== shownLevel.current) {
      // clean water spreads from the middle of the bay (or murk, if a contribution was reversed)
      world.reveal = { from: world.cur.clarity, to: next.clarity, start: world.shared.uTime.value, active: true };
      shownLevel.current = level;
    }
    world.target = next;
  }, [level, world]);

  useEffect(() => {
    world.theme = theme;
  }, [theme, world]);

  useEffect(() => {
    if (!levelUpAt) return;
    world.flash = 1;
    world.burst = 1;
    rig.goal.theta = CAMERA_SHOWCASE.theta;
    rig.goal.phi = CAMERA_SHOWCASE.phi;
    rig.goal.radius = CAMERA_SHOWCASE.radius;
    rig.goal.target.copy(CAMERA_SHOWCASE.target);
    rig.lastInput = performance.now();
  }, [levelUpAt, rig, world]);

  useFrame((_, dt) => {
    const d = Math.min(dt, 0.1);
    world.shared.uTime.value += d;
    const k = 1 - Math.exp(-d * 0.9); // ~3 s transformation
    const cur = world.cur;
    const target = world.target;
    (Object.keys(cur) as (keyof typeof cur)[]).forEach((key) => {
      const diff = target[key] - cur[key];
      cur[key] = Math.abs(diff) < 0.0005 ? target[key] : cur[key] + diff * k;
    });
    world.shared.uGreenery.value = cur.greenery;
    world.flash = Math.max(0, world.flash - d * 0.6);
    world.burst = Math.max(0, world.burst - d * 0.28);
    updatePalette(world, d);
  });

  return (
    <>
      <Atmosphere world={world} />
      <CameraDriver rig={rig} />
      <Picker apiRef={apiRef} />
      <IslandClip />
      <IslandBase />
      <Waterfall world={world} />
      <EcoTech world={world} />
      <Industry world={world} />
      <BareTrees world={world} />
      <Terrain world={world} />
      <Village />
      <Rocks />
      <Pebbles />
      <Pines world={world} />
      <Bushes world={world} />
      <Seagrass world={world} />
      <SeabedLife world={world} />
      <Crabs world={world} />
      <Haze world={world} />
      <SunRays world={world} />
      <Fish world={world} />
      <Turtle world={world} />
      <Litter world={world} />
      <Harbour world={world} />
      <Lighthouse world={world} />
      <Decor world={world} items={items} />
      <Water world={world} bright={(items.dolphins ?? 0) > 0} />
      <Clouds world={world} />
      <GullFlock shared={world.shared} paths={LEVEL_GULLS} shown={() => world.cur.gulls} />
      <BirdFlock world={world} />
      <Sparkles world={world} />
    </>
  );
}
