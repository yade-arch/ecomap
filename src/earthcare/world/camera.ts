// My World — orbit camera state shared by the scene (CameraDriver) and the touch controller.
import * as THREE from 'three';

import { BAY_CENTER, heightAt, ISLAND_RADIUS } from './terrain';

export interface CameraRig {
  theta: number;
  phi: number;
  radius: number;
  target: THREE.Vector3;
  goal: { theta: number; phi: number; radius: number; target: THREE.Vector3 };
  lastInput: number;
}

export const CAMERA_HOME = { theta: -0.55, phi: 0.9, radius: 46, target: new THREE.Vector3(0, -3, -1.5) };
export const CAMERA_SHOWCASE = { theta: -0.3, phi: 0.92, radius: 41, target: new THREE.Vector3(0, -2.5, -2) };
export const CAMERA_LIMITS = { phiMin: 0.3, phiMax: 1.55, rMin: 12, rMax: 100 };

export function createRig(): CameraRig {
  return {
    ...CAMERA_HOME,
    target: CAMERA_HOME.target.clone(),
    goal: { ...CAMERA_HOME, target: CAMERA_HOME.target.clone() },
    lastInput: 0,
  };
}

export function rigPosition(r: { theta: number; phi: number; radius: number; target: THREE.Vector3 }, out = new THREE.Vector3()) {
  out.set(
    r.target.x + r.radius * Math.sin(r.phi) * Math.sin(r.theta),
    r.target.y + r.radius * Math.cos(r.phi),
    r.target.z + r.radius * Math.sin(r.phi) * Math.cos(r.theta),
  );
  // above the island never under its ground or sea; around it the camera may look from below
  if (Math.hypot(out.x - BAY_CENTER.x, out.z - BAY_CENTER.z) < ISLAND_RADIUS + 4) {
    const floor = Math.max(heightAt(out.x, out.z) + 2.5, 1.4);
    if (out.y < floor) out.y = floor;
  }
  return out;
}

/** Fly the camera to look at a point (e.g. an item that was just bought). */
export function focusOn(rig: CameraRig, point: THREE.Vector3, radius = 19) {
  rig.goal.target.copy(point);
  rig.goal.radius = radius;
  rig.goal.phi = Math.min(rig.goal.phi, 1.2);
  rig.lastInput = performance.now();
}
