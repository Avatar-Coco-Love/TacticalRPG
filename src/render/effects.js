// § Battle animations. Each returns a Promise that resolves when done.
// Timing scales with clock.speed (see anim.js).

import * as THREE from 'three';
import { tween, wait, ease, lerp } from './anim.js';
import { topY } from './map.js';
import { facingYaw } from './units.js';
import { toScreen } from './scene.js';

// Shortest turn from angle a to b.
function turnTo(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d;
}

function faceDir(dx, dy) {
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 1 : 3;
  return dy > 0 ? 0 : 2;
}

// § Walk along a path [[x, y], ...], hopping on height changes.

export async function walk(fig, map, path, onStep) {
  const r = fig.root;
  for (let i = 1; i < path.length; i++) {
    const [ax, ay] = path[i - 1];
    const [bx, by] = path[i];
    const h0 = topY(map, ax, ay);
    const h1 = topY(map, bx, by);
    const y0 = r.rotation.y;
    const y1 = turnTo(y0, facingYaw(faceDir(bx - ax, by - ay)));
    const hop = Math.abs(h1 - h0) > 0.01 ? 0.35 + Math.abs(h1 - h0) * 0.5 : 0.08;
    if (onStep) onStep(i);
    await tween(hop > 0.1 ? 0.3 : 0.2, (t) => {
      r.position.x = lerp(ax, bx, t);
      r.position.z = lerp(ay, by, t);
      r.position.y = lerp(h0, h1, t) + Math.sin(t * Math.PI) * hop;
      r.rotation.y = lerp(y0, y1, Math.min(1, t * 3));
    });
  }
}

// Turn in place toward a facing (0..3).
export function face(fig, facing) {
  const r = fig.root;
  const y0 = r.rotation.y;
  const y1 = turnTo(y0, facingYaw(facing));
  if (Math.abs(y1 - y0) < 0.01) return Promise.resolve();
  return tween(0.15, (t) => { r.rotation.y = lerp(y0, y1, t); });
}

// § Attacks

export function lunge(fig, target) {
  const b = fig.body;
  const dx = target.root.position.x - fig.root.position.x;
  const dz = target.root.position.z - fig.root.position.z;
  const len = Math.hypot(dx, dz) || 1;
  // body is a child of the rotated root, so lunge along local +z.
  return tween(0.32, (t) => {
    const k = t < 0.45 ? ease(t / 0.45) : 1 - ease((t - 0.45) / 0.55);
    b.position.z = k * 0.35 * Math.min(1, len);
    b.rotation.x = k * 0.35;
  });
}

// A projectile from one figure to another: an arrow or a glowing orb.
export function shot(view, from, to, kind = 'arrow') {
  const a = from.root.position.clone().add(new THREE.Vector3(0, 0.5, 0));
  const b = to.root.position.clone().add(new THREE.Vector3(0, 0.45, 0));
  let obj;
  if (kind === 'arrow') {
    obj = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.4, 4).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xf4e7c8 }));
  } else {
    obj = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 0),
      new THREE.MeshBasicMaterial({ color: 0xffe36a }));
  }
  view.scene.add(obj);
  const arc = 0.4 + a.distanceTo(b) * 0.12;
  const p = new THREE.Vector3();
  const prev = a.clone();
  return tween(0.2 + a.distanceTo(b) * 0.06, (t) => {
    p.lerpVectors(a, b, t);
    p.y += Math.sin(t * Math.PI) * arc;
    obj.position.copy(p);
    if (kind === 'arrow') obj.lookAt(p.clone().add(p.clone().sub(prev)));
    else obj.rotation.set(t * 9, t * 7, 0);
    prev.copy(p);
  }).finally(() => { view.scene.remove(obj); obj.geometry.dispose(); });
}

// Green sparkles rising around a figure.
export function sparkle(view, fig) {
  const g = new THREE.Group();
  const base = fig.root.position;
  const geo = new THREE.OctahedronGeometry(0.05);
  const m = new THREE.MeshBasicMaterial({ color: 0x8dffb0, transparent: true });
  const bits = [];
  for (let i = 0; i < 10; i++) {
    const s = new THREE.Mesh(geo, m);
    const a = (i / 10) * Math.PI * 2;
    s.userData = { a, r: 0.3 + (i % 3) * 0.08, d: (i % 4) * 0.08 };
    g.add(s);
    bits.push(s);
  }
  g.position.copy(base);
  view.scene.add(g);
  return tween(0.8, (t) => {
    for (const s of bits) {
      const k = Math.max(0, t - s.userData.d);
      const a = s.userData.a + k * 4;
      s.position.set(Math.cos(a) * s.userData.r, k * 1.3, Math.sin(a) * s.userData.r);
    }
    m.opacity = 1 - t * t;
  }).finally(() => view.scene.remove(g));
}

// § Hits, numbers and KO

function setEmissive(fig, c) {
  fig.body.traverse((o) => { if (o.material && o.material.emissive) o.material.emissive.setHex(c); });
}

export async function hitFlash(fig, kind) {
  const c = kind === 'heal' ? 0x2c8a4a : 0xffffff;
  const b = fig.body;
  await tween(0.3, (t) => {
    setEmissive(fig, t < 0.5 ? c : 0x000000);
    b.position.x = kind === 'heal' ? 0 : Math.sin(t * 40) * 0.05 * (1 - t);
  });
  setEmissive(fig, 0x000000);
  b.position.x = 0;
}

// Floating number in the HTML label layer.
export function floatNumber(view, layer, fig, text, cls) {
  const el = document.createElement('div');
  el.className = `float ${cls}`;
  el.textContent = text;
  layer.appendChild(el);
  const p = fig.root.position;
  return tween(1.0, (t) => {
    const s = toScreen(view, p.x, p.y + 1.1, p.z);
    el.style.transform = `translate(${s.x}px, ${s.y - t * 40}px) scale(${t < 0.15 ? 0.6 + t * 4 : 1.2 - t * 0.2})`;
    el.style.opacity = t > 0.7 ? (1 - t) / 0.3 : 1;
  }).finally(() => el.remove());
}

// HP bar slides to the new value.
export function barTo(fig, hp) {
  const from = fig.shownHp;
  return tween(0.35, (t) => { fig.shownHp = lerp(from, hp, ease(t)); });
}

export async function knockOut(fig) {
  const b = fig.body;
  const mats = [];
  fig.root.traverse((o) => {
    if (o.material) { o.material.transparent = true; mats.push(o.material); }
  });
  await tween(0.6, (t) => { b.rotation.x = -ease(t) * Math.PI / 2; b.position.y = -ease(t) * 0.1; });
  await wait(0.15);
  await tween(0.45, (t) => { for (const m of mats) m.opacity = 1 - t; });
  fig.root.visible = false;
  fig.root.userData.gone = true;
}
