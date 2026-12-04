// My World — shaders: water, sky dome, wind/current sway for plants, swimming fish, sun rays.
import * as THREE from 'three';

import { BAY_CENTER, MAP } from './terrain';

export type U<T> = { value: T };

// ---------------------------------------------------------------------------------------------
// Water v2: layered waves (vertex) + fine ripples (per pixel), sky reflection, sun glitter path,
// depth colours, swash running up the beach, foam lines travelling to the shore, caustics,
// murky silt when dirty, and a clean-water ring that spreads over the bay on level-up.
// ---------------------------------------------------------------------------------------------
const WATER_VERT = /* glsl */ `
uniform float uTime;
attribute float aDepth;
varying float vDepth;
varying vec3 vWorld;
varying vec3 vNormalW;
#include <fog_pars_vertex>
#include <clipping_planes_pars_vertex>

float wave(vec2 p, vec2 dir, float freq, float speed, float amp, inout vec2 grad) {
  float ph = dot(p, dir) * freq + uTime * speed;
  grad += dir * freq * amp * cos(ph);
  return amp * sin(ph);
}

void main() {
  vec3 p = position;
  vec2 g = vec2(0.0);
  float damp = clamp(aDepth * 0.7, 0.12, 1.0);
  float h = 0.0;
  h += wave(p.xz, normalize(vec2(1.0, 0.6)), 0.17, 1.0, 0.2, g);
  h += wave(p.xz, normalize(vec2(-0.7, 1.0)), 0.29, 1.6, 0.09, g);
  h += wave(p.xz, normalize(vec2(0.25, -1.0)), 0.55, 2.2, 0.045, g);
  h += wave(p.xz, normalize(vec2(-1.0, -0.3)), 1.1, 3.1, 0.018, g);
  p.y += h * damp;
  // swash: near the shore the water runs up the beach and draws back
  float swash = smoothstep(1.1, 0.0, aDepth) * (0.5 + 0.5 * sin(uTime * 0.85 + p.x * 0.06 + p.z * 0.04));
  p.y += swash * 0.22;
  vNormalW = normalize(vec3(-g.x * damp, 1.0, -g.y * damp));
  vDepth = aDepth;
  vec4 wp = modelMatrix * vec4(p, 1.0);
  vWorld = wp.xyz;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <clipping_planes_vertex>
  #include <fog_vertex>
}
`;

const WATER_FRAG = /* glsl */ `
uniform float uTime;
uniform float uClarity;
uniform float uClarityFrom;
uniform float uRevealR;
uniform float uCaustics;
uniform vec3 uDeep;
uniform vec3 uShallow;
uniform vec3 uMurky;
uniform vec3 uSkyTop;
uniform vec3 uSkyHorizon;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
varying float vDepth;
varying vec3 vWorld;
varying vec3 vNormalW;
#include <fog_pars_fragment>
#include <clipping_planes_pars_fragment>

float caustic(vec2 p) {
  vec2 q = p;
  float c = 0.0;
  for (int i = 0; i < 3; i++) {
    q = vec2(q.x * 1.5 + sin(q.y * 1.3 + uTime * 0.7), q.y * 1.5 + cos(q.x * 1.1 - uTime * 0.6));
    c += abs(sin(q.x) * sin(q.y));
  }
  return pow(1.0 - c / 3.0, 4.0);
}

vec2 ripple(vec2 p, vec2 dir, float freq, float speed, float amp) {
  return dir * freq * amp * cos(dot(p, dir) * freq + uTime * speed);
}

void main() {
  #include <clipping_planes_fragment>
  vec3 V = normalize(cameraPosition - vWorld);
  // fine ripples per pixel: keeps the surface alive up close
  vec2 dg = vec2(0.0);
  dg += ripple(vWorld.xz, normalize(vec2(0.8, 0.6)), 1.9, 2.4, 0.035);
  dg += ripple(vWorld.xz, normalize(vec2(-0.5, 0.9)), 2.7, 3.1, 0.025);
  dg += ripple(vWorld.xz, normalize(vec2(0.9, -0.4)), 4.3, 4.0, 0.015);
  dg += ripple(vWorld.xz, normalize(vec2(-0.2, -1.0)), 6.1, 5.2, 0.009);
  vec3 N = normalize(vNormalW + vec3(-dg.x, 0.0, -dg.y));

  // level-up: clean water spreads from the middle of the bay
  float dist = length(vWorld.xz - vec2(${BAY_CENTER.x.toFixed(2)}, ${BAY_CENTER.z.toFixed(2)}));
  float inside = 1.0 - smoothstep(uRevealR - ${(14 * MAP).toFixed(2)}, uRevealR, dist);
  float clarity = mix(uClarityFrom, uClarity, inside);

  float cl = sqrt(clarity);
  float k = mix(1.4, 0.2, cl);
  float s = exp(-vDepth * k);
  vec3 clean = mix(uDeep, uShallow, s);
  clean = mix(clean, uDeep * 0.55, smoothstep(6.0, 18.0, vDepth) * 0.6);
  float silt = smoothstep(0.25, 0.75, caustic(vWorld.xz * 0.045 + vec2(uTime * 0.01, 0.0)));
  vec3 murky = mix(uMurky, uMurky * vec3(0.78, 0.74, 0.62), silt);
  murky += vec3(0.05, 0.05, 0.03) * smoothstep(0.6, 0.95, caustic(vWorld.xz * 0.12 - vec2(0.0, uTime * 0.02)));
  vec3 col = mix(murky, clean, smoothstep(0.0, 0.85, clarity));
  col += caustic(vWorld.xz * 0.32) * s * uCaustics * 0.55;

  // sky reflection (fresnel) and the sun's glitter path
  vec3 R = reflect(-V, N);
  vec3 sky = mix(uSkyHorizon, uSkyTop, pow(clamp(R.y, 0.0, 1.0), 0.5));
  float fres = 0.04 + 0.96 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
  col = mix(col, sky, clamp(fres * 0.85, 0.0, 0.85));
  float sunDot = max(dot(R, normalize(uSunDir)), 0.0);
  col += uSunColor * (pow(sunDot, 900.0) * 6.0 + pow(sunDot, 90.0) * 0.35) * mix(0.45, 1.0, clarity);

  // foam: a band on the shoreline + lines travelling towards the beach
  float edge = smoothstep(0.5, 0.0, vDepth);
  float lines = smoothstep(0.86, 1.0, sin(vDepth * 4.2 + uTime * 1.5 + sin(vWorld.x * 0.15) * 1.5)) * smoothstep(2.4, 0.4, vDepth);
  float foam = clamp(edge * (0.6 + 0.4 * sin(uTime * 1.8 + vWorld.x * 0.9 + vWorld.z * 0.6)) + lines * 0.65, 0.0, 1.0);
  col = mix(col, vec3(0.98), foam * mix(0.4, 0.75, clarity));

  float alphaShallow = mix(0.66, 0.16, cl);
  float alphaDeep = mix(1.0, 0.58, clarity * clarity);
  float alpha = mix(alphaDeep, alphaShallow, s);
  alpha = max(alpha, fres * 0.8);
  alpha = max(alpha, foam * 0.75);
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`;

export interface WaterUniforms {
  [k: string]: THREE.IUniform;
  uTime: U<number>;
  uClarity: U<number>;
  uClarityFrom: U<number>;
  uRevealR: U<number>;
  uCaustics: U<number>;
  uDeep: U<THREE.Color>;
  uShallow: U<THREE.Color>;
  uMurky: U<THREE.Color>;
  uSkyTop: U<THREE.Color>;
  uSkyHorizon: U<THREE.Color>;
  uSunDir: U<THREE.Vector3>;
  uSunColor: U<THREE.Color>;
}

export function createWaterMaterial(sunDir: THREE.Vector3): THREE.ShaderMaterial & { uniforms: WaterUniforms } {
  const uniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      uTime: { value: 0 },
      uClarity: { value: 0 },
      uClarityFrom: { value: 0 },
      uRevealR: { value: 9999 },
      uCaustics: { value: 0 },
      uDeep: { value: new THREE.Color('#0a6aa6') },
      uShallow: { value: new THREE.Color('#41e2d2') },
      uMurky: { value: new THREE.Color('#6b744b') },
      uSkyTop: { value: new THREE.Color('#2a78d2') },
      uSkyHorizon: { value: new THREE.Color('#c9e7f6') },
      uSunDir: { value: sunDir.clone() },
      uSunColor: { value: new THREE.Color('#fff4d6') },
    },
  ]) as WaterUniforms;
  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: WATER_VERT,
    fragmentShader: WATER_FRAG,
    transparent: true,
    fog: true,
    clipping: true,
    depthWrite: true,
  }) as THREE.ShaderMaterial & { uniforms: WaterUniforms };
}

// ---------------------------------------------------------------------------------------------
// Sky dome: horizon -> zenith gradient, sun disc and glow; uHaze brightens the horizon (dusty).
// ---------------------------------------------------------------------------------------------
const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}
`;
const SKY_FRAG = /* glsl */ `
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uHaze;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float h = max(d.y, 0.0);
  vec3 col = mix(uHorizon, uTop, pow(h, mix(0.5, 0.9, uHaze)));
  float sd = max(dot(d, normalize(uSunDir)), 0.0);
  col += uSunColor * (pow(sd, 700.0) * 1.6 + pow(sd, 10.0) * (0.18 + uHaze * 0.25));
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

export function createSkyMaterial(sunDir: THREE.Vector3) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTop: { value: new THREE.Color('#2f7fd6') },
      uHorizon: { value: new THREE.Color('#cfe8f5') },
      uSunDir: { value: sunDir.clone() },
      uSunColor: { value: new THREE.Color('#fff1cc') },
      uHaze: { value: 0 },
    },
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: true,
    fog: false,
  });
}

// ---------------------------------------------------------------------------------------------
// Vegetation: wind (pines, bushes) or current (seagrass) sway + dry/lush colour by uGreenery.
// ---------------------------------------------------------------------------------------------
export interface SharedUniforms {
  uTime: U<number>;
  uGreenery: U<number>;
}

export function createSharedUniforms(): SharedUniforms {
  return { uTime: { value: 0 }, uGreenery: { value: 0 } };
}

export function vegetationMaterial(shared: SharedUniforms, opts: { bend: number; speed: number; key: string; flat?: boolean }) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: opts.flat ?? false, side: THREE.DoubleSide });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = shared.uTime;
    shader.uniforms.uGreenery = shared.uGreenery;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform float uGreenery;\nattribute float aFoliage;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
#ifdef USE_INSTANCING
  vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
#else
  vec3 ip = vec3(0.0);
#endif
  float ph = uTime * ${opts.speed.toFixed(3)} + ip.x * 0.35 + ip.z * 0.27;
  float hy = max(position.y, 0.0);
  float bend = ${opts.bend.toFixed(4)} * hy * hy;
  transformed.x += sin(ph) * bend;
  transformed.z += cos(ph * 0.83) * bend * 0.6;`,
      )
      .replace(
        '#include <color_vertex>',
        `#include <color_vertex>
  vColor.rgb = mix(vColor.rgb, vec3(dot(vColor.rgb, vec3(0.3, 0.5, 0.2))) * vec3(1.45, 1.2, 0.6), aFoliage * (1.0 - uGreenery) * 0.85);`,
      );
  };
  mat.customProgramCacheKey = () => `veg-${opts.key}`;
  return mat;
}

/** Terrain: blends the dry and the lush colour sets on the GPU. */
export function terrainMaterial(shared: SharedUniforms) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uGreenery = shared.uGreenery;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uGreenery;\nattribute vec3 colorLush;')
      .replace('#include <color_vertex>', '#include <color_vertex>\n  vColor.rgb = mix(vColor.rgb, colorLush, uGreenery);');
  };
  mat.customProgramCacheKey = () => 'terrain';
  return mat;
}

/** Fish: the tail (aTail) wiggles, the body follows a little. */
export function fishMaterial(shared: SharedUniforms) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = shared.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nattribute float aTail;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
#ifdef USE_INSTANCING
  float seed = instanceMatrix[3][0] * 1.7 + instanceMatrix[3][2] * 2.3;
#else
  float seed = 0.0;
#endif
  float sw = sin(uTime * 11.0 + seed);
  transformed.x += sw * (0.22 * aTail + 0.05 * max(-position.z, 0.0));`,
      );
  };
  mat.customProgramCacheKey = () => 'fish';
  return mat;
}

// ---------------------------------------------------------------------------------------------
// Underwater sun rays (level 4): soft additive vertical light shafts.
// ---------------------------------------------------------------------------------------------
export function raysMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying float vSeed;
      void main() {
        vUv = uv;
        vSeed = modelMatrix[3][0] * 0.37 + modelMatrix[3][2] * 0.21;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;
      varying float vSeed;
      void main() {
        float edge = smoothstep(0.0, 0.35, vUv.x) * smoothstep(1.0, 0.65, vUv.x);
        float fall = pow(vUv.y, 1.6);
        float flick = 0.65 + 0.35 * sin(uTime * 0.9 + vSeed * 6.0);
        gl_FragColor = vec4(vec3(1.0, 0.98, 0.85), edge * fall * flick * uOpacity);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}
