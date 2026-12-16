// § 3D view: renderer, isometric camera (rotate in 90° steps, zoom, fit),
// lights, frame loop and picking. Reads state; never changes the rules.

import * as THREE from 'three';
import { tick, tween, ease } from './anim.js';

const ELEVATION = THREE.MathUtils.degToRad(33); // camera tilt above the ground
const ZOOM_MIN = 1;
const ZOOM_MAX = 2.6;

// § Create

export function createView(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  const hemi = new THREE.HemisphereLight(0xdfeaff, 0x5a4a3a, 1.6);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.bias = -0.0015;
  sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);

  const view = {
    renderer, scene, camera, sun,
    rot: 0, // camera step, 0..3
    yaw: Math.PI / 4,
    zoom: 1,
    focus: null, // {x, z} world point to zoom toward
    insets: { top: 0, bottom: 0, left: 0, right: 0 },
    bounds: { minX: 0, maxX: 1, minZ: 0, maxZ: 1, maxY: 1 },
    pickables: [],
    onFrame: [],
    width: 1, height: 1,
  };

  // § Resize
  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (w === view.width && h === view.height) return;
    view.width = w;
    view.height = h;
    renderer.setSize(w, h, false);
  }
  window.addEventListener('resize', resize);
  resize();

  // § Frame loop
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    resize();
    tick(dt);
    place(view);
    for (const fn of view.onFrame) fn(dt, now / 1000);
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return view;
}

// § Camera placement and fit

function place(view) {
  const { camera, bounds: b } = view;
  const cx = (b.minX + b.maxX) / 2;
  const cz = (b.minZ + b.maxZ) / 2;
  const target = new THREE.Vector3(cx, b.maxY * 0.3, cz);
  const dir = new THREE.Vector3(
    Math.sin(view.yaw) * Math.cos(ELEVATION), Math.sin(ELEVATION), Math.cos(view.yaw) * Math.cos(ELEVATION),
  );
  camera.position.copy(target).addScaledVector(dir, 50);
  camera.lookAt(target);
  camera.updateMatrixWorld();

  // Project the map's bounding box into view space and fit it.
  const inv = camera.matrixWorldInverse;
  let x0 = Infinity; let x1 = -Infinity; let y0 = Infinity; let y1 = -Infinity;
  const v = new THREE.Vector3();
  for (const x of [b.minX, b.maxX]) for (const z of [b.minZ, b.maxZ]) for (const y of [-0.3, b.maxY]) {
    v.set(x, y, z).applyMatrix4(inv);
    x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
  }
  const ins = view.insets;
  const aw = Math.max(50, view.width - ins.left - ins.right);
  const ah = Math.max(50, view.height - ins.top - ins.bottom);
  const sx0 = (x1 - x0) / aw;
  const sy0 = (y1 - y0) / ah;
  let s = Math.max(sx0, sy0) * 1.04; // world units per pixel
  const { zoom } = view;
  s /= zoom;
  let mx = (x0 + x1) / 2;
  let my = (y0 + y1) / 2;
  if (view.focus) {
    const f = view.focusCur || (view.focusCur = { ...view.focus });
    for (const k of ['x', 'y', 'z']) f[k] += (view.focus[k] - f[k]) * 0.08;
  }
  if (view.focusCur && zoom > 1) {
    v.set(view.focusCur.x, view.focusCur.y, view.focusCur.z).applyMatrix4(inv);
    const k = Math.min(0.85, (zoom - 1) / (ZOOM_MAX - 1) * 1.6);
    mx += (v.x - mx) * k;
    my += (v.y - my) * k;
  }
  // Centre of the free area, measured from the centre of the screen.
  const dx = (ins.left - ins.right) / 2;
  const dy = (ins.top - ins.bottom) / 2;
  const sx = mx - dx * s;
  const sy = my + dy * s;
  camera.left = sx - (view.width / 2) * s;
  camera.right = sx + (view.width / 2) * s;
  camera.top = sy + (view.height / 2) * s;
  camera.bottom = sy - (view.height / 2) * s;
  camera.updateProjectionMatrix();

  // The sun turns with the camera so faces always read the same way.
  const ly = view.yaw + 0.9;
  view.sun.position.set(cx + Math.sin(ly) * 12, 18, cz + Math.cos(ly) * 12);
  view.sun.target.position.set(cx, 0, cz);
  const sc = view.sun.shadow.camera;
  const r = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) * 0.8 + 1;
  if (sc.right !== r) {
    Object.assign(sc, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 60 });
    sc.updateProjectionMatrix();
  }
}

export function setBounds(view, w, h, maxH) {
  view.bounds = { minX: -0.5, maxX: w - 0.5, minZ: -0.5, maxZ: h - 0.5, maxY: maxH * 0.5 + 1.1 };
}

export function setInsets(view, insets) {
  Object.assign(view.insets, insets);
}

// § Rotate and zoom (animated)

let rotTween = null;
export function rotate(view, step) {
  view.rot = (view.rot + step + 4) % 4;
  const from = view.yaw;
  const to = Math.round((from - Math.PI / 4) / (Math.PI / 2) + step) * (Math.PI / 2) + Math.PI / 4;
  const me = {};
  rotTween = me;
  return tween(0.35, (t) => { if (rotTween === me) view.yaw = from + (to - from) * ease(t); }, true);
}

export function zoomBy(view, factor) {
  const from = view.zoom;
  const to = THREE.MathUtils.clamp(from * factor, ZOOM_MIN, ZOOM_MAX);
  return tween(0.2, (t) => { view.zoom = from + (to - from) * ease(t); }, true);
}

export function setFocus(view, x, y, h) {
  view.focus = { x, y: h * 0.5, z: y };
}

// Grid direction (dx, dy) that points "up" and "right" on screen.
export function screenDirs(view) {
  const f = { x: -Math.sin(view.yaw), z: -Math.cos(view.yaw) }; // away from camera
  const r = { x: -f.z, z: f.x };
  const dirs = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  const best = (vx, vz) => dirs.reduce((a, d) => (d[0] * vx + d[1] * vz > a[0] * vx + a[1] * vz ? d : a));
  // Lean a little to the right so the 45° tie always breaks the same way.
  const up = best(f.x + r.x * 0.1, f.z + r.z * 0.1);
  const right = best(r.x - f.x * 0.1, r.z - f.z * 0.1);
  return { up, right };
}

// § Picking: screen point → tiles under it, nearest first ([{ x, y }]).
// A unit figure counts as its tile, so tapping a unit picks where it stands.

const ray = new THREE.Raycaster();
export function pickAll(view, clientX, clientY) {
  const ndc = new THREE.Vector2((clientX / view.width) * 2 - 1, -(clientY / view.height) * 2 + 1);
  ray.setFromCamera(ndc, view.camera);
  const out = [];
  for (const h of ray.intersectObjects(view.pickables, true)) {
    let o = h.object;
    while (o && !o.userData.tile && !o.userData.getTile) o = o.parent;
    if (!o || o.userData.gone) continue;
    const t = o.userData.getTile ? o.userData.getTile() : o.userData.tile;
    if (!out.some((q) => q.x === t.x && q.y === t.y)) out.push(t);
  }
  return out;
}

// World point → screen pixels.
const tmp = new THREE.Vector3();
export function toScreen(view, x, y, z) {
  tmp.set(x, y, z).project(view.camera);
  return { x: (tmp.x + 1) / 2 * view.width, y: (1 - tmp.y) / 2 * view.height };
}

// Reads a few pixels right after a render (for the smoke test).
export function samplePixels(view) {
  const gl = view.renderer.getContext();
  view.renderer.render(view.scene, view.camera);
  const w = gl.drawingBufferWidth;
  const h = gl.drawingBufferHeight;
  const px = new Uint8Array(4);
  const out = [];
  for (let i = 1; i < 10; i++) for (let j = 1; j < 10; j++) {
    gl.readPixels(Math.floor(w * i / 10), Math.floor(h * j / 10), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    out.push([...px]);
  }
  return out;
}
