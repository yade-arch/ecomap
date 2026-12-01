// My World — orbit camera controller (360° drag, pinch / wheel zoom, tap) for web and native.
// A plain class on purpose: the camera is imperative per-frame state, not React state. The 3D
// scene reads `rig` every frame (CameraDriver); the screen only forwards touches to it.
import { type GestureResponderEvent, PanResponder, type PanResponderGestureState, type PanResponderInstance } from 'react-native';

import { CAMERA_HOME, CAMERA_LIMITS, type CameraRig, createRig } from './camera';

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

type Measurable = { measureInWindow?: (cb: (x: number, y: number, w: number, h: number) => void) => void } | null;

export class OrbitController {
  readonly rig: CameraRig = createRig();
  readonly panHandlers: PanResponderInstance['panHandlers'];
  private layout = { x: 0, y: 0, w: 1, h: 1 };
  private node: Measurable = null;
  private onTap: ((nx: number, ny: number) => void) | null = null;
  private g = { moved: false, t0: 0, prevDx: 0, prevDy: 0, pinch: 0, touches: 0 };

  constructor() {
    const dist = (e: GestureResponderEvent) => {
      const t = e.nativeEvent.touches;
      if (!t || t.length < 2) return 0;
      return Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY);
    };
    this.panHandlers = PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onStartShouldSetPanResponderCapture: () => true,
      onMoveShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponderCapture: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        const g = this.g;
        g.moved = false;
        g.t0 = Date.now();
        g.prevDx = 0;
        g.prevDy = 0;
        g.pinch = dist(e);
        g.touches = e.nativeEvent.touches?.length ?? 1;
        this.touch();
        this.measure();
      },
      onPanResponderMove: (e, gs: PanResponderGestureState) => {
        const g = this.g;
        const count = e.nativeEvent.touches?.length ?? 1;
        if (count !== g.touches) {
          // finger added or lifted: restart the deltas so the view does not jump
          g.touches = count;
          g.prevDx = gs.dx;
          g.prevDy = gs.dy;
          g.pinch = dist(e);
          return;
        }
        if (count >= 2) {
          const d = dist(e);
          if (g.pinch > 0 && d > 0) this.zoom(g.pinch / d);
          g.pinch = d;
          g.moved = true;
          g.prevDx = gs.dx;
          g.prevDy = gs.dy;
          return;
        }
        const ddx = gs.dx - g.prevDx;
        const ddy = gs.dy - g.prevDy;
        g.prevDx = gs.dx;
        g.prevDy = gs.dy;
        if (Math.abs(gs.dx) + Math.abs(gs.dy) > 8) g.moved = true;
        if (g.moved) this.rotate(ddx, ddy);
      },
      onPanResponderRelease: (_e, gs) => {
        const g = this.g;
        if (g.moved || Date.now() - g.t0 > 450 || !this.onTap) return;
        const l = this.layout;
        const nx = ((gs.x0 - l.x) / l.w) * 2 - 1;
        const ny = -((gs.y0 - l.y) / l.h) * 2 + 1;
        if (Math.abs(nx) <= 1 && Math.abs(ny) <= 1) this.onTap(nx, ny);
      },
    }).panHandlers;
  }

  setTapHandler(fn: ((nx: number, ny: number) => void) | null) {
    this.onTap = fn;
  }

  /** The view that hosts the canvas (for converting touch positions). */
  setNode(node: Measurable) {
    this.node = node;
    this.measure();
  }

  measure() {
    this.node?.measureInWindow?.((x, y, w, h) => {
      this.layout = { x, y, w: w || 1, h: h || 1 };
    });
  }

  private touch() {
    this.rig.lastInput = performance.now();
  }

  rotate(dx: number, dy: number) {
    this.rig.goal.theta -= dx * 0.0065;
    this.rig.goal.phi = clamp(this.rig.goal.phi - dy * 0.005, CAMERA_LIMITS.phiMin, CAMERA_LIMITS.phiMax);
    this.touch();
  }

  zoom(factor: number) {
    this.rig.goal.radius = clamp(this.rig.goal.radius * factor, CAMERA_LIMITS.rMin, CAMERA_LIMITS.rMax);
    this.touch();
  }

  /** Back to the starting view (the shortest way round). */
  reset() {
    const turns = Math.round((this.rig.goal.theta - CAMERA_HOME.theta) / (Math.PI * 2));
    this.rig.goal.theta = CAMERA_HOME.theta + turns * Math.PI * 2;
    this.rig.goal.phi = CAMERA_HOME.phi;
    this.rig.goal.radius = CAMERA_HOME.radius;
    this.rig.goal.target.copy(CAMERA_HOME.target);
    this.touch();
  }

  /** Web: mouse-wheel zoom and no page scrolling while orbiting. Returns a cleanup function. */
  attachWeb(el: HTMLElement | null): () => void {
    if (!el || typeof el.addEventListener !== 'function') return () => {};
    el.style.touchAction = 'none';
    const onWheel = (ev: WheelEvent) => {
      ev.preventDefault();
      this.zoom(Math.exp(ev.deltaY * 0.0012));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }
}
