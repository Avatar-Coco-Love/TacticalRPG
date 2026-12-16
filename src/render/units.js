// § Unit figures: low-poly people built from primitives, by class `look`.
// Front is local +z (eyes, chest stripe), so facing reads at a glance.
// HP bars are HTML labels that follow the figures.

import * as THREE from 'three';
import { CLASSES } from '../data/classes.js';
import { topY } from './map.js';
import { toScreen } from './scene.js';

export const TEAM_COLOR = { hero: 0x3d8bff, foe: 0xe8463c };
const SKIN = 0xf1c9a0;
export const facingYaw = (f) => f * Math.PI / 2;

// § Parts

function mat(color, extra = {}) {
  return new THREE.MeshLambertMaterial({ color, ...extra });
}

function part(geo, material, x, y, z, parent) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  parent.add(m);
  return m;
}

function gear(kind, accent, parent) {
  const metal = mat(0xdfe3ea);
  const wood = mat(0x8a5a32);
  const g = new THREE.Group();
  if (kind === 'sword') {
    part(new THREE.BoxGeometry(0.05, 0.42, 0.02), metal, 0, 0.24, 0, g);
    part(new THREE.BoxGeometry(0.18, 0.04, 0.05), mat(accent), 0, 0.03, 0, g);
    part(new THREE.CylinderGeometry(0.025, 0.025, 0.1), wood, 0, -0.04, 0, g);
    g.position.set(-0.26, 0.32, 0.12);
    g.rotation.x = 0.5;
  } else if (kind === 'bow') {
    const arc = part(new THREE.TorusGeometry(0.26, 0.02, 5, 12, Math.PI), wood, 0, 0, 0, g);
    arc.rotation.z = -Math.PI / 2;
    part(new THREE.CylinderGeometry(0.006, 0.006, 0.52), mat(0xeeeeee), 0, 0, 0, g);
    g.position.set(0.27, 0.42, 0.1);
    g.rotation.y = Math.PI / 2;
    // quiver on the back
    part(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 6), mat(accent), 0.1, 0.5, -0.2, parent).rotation.z = 0.4;
  } else if (kind === 'staff') {
    part(new THREE.CylinderGeometry(0.025, 0.025, 0.9, 6), wood, 0, 0, 0, g);
    part(new THREE.OctahedronGeometry(0.08), mat(accent, { emissive: accent, emissiveIntensity: 0.5 }), 0, 0.5, 0, g);
    g.position.set(-0.27, 0.42, 0.08);
  } else if (kind === 'club') {
    part(new THREE.CylinderGeometry(0.09, 0.04, 0.45, 7), wood, 0, 0.18, 0, g);
    g.position.set(-0.3, 0.3, 0.14);
    g.rotation.x = 0.6;
  }
  parent.add(g);
  return g;
}

// § Figure

export function makeFigure(unit) {
  const look = CLASSES[unit.cls].look;
  const root = new THREE.Group(); // position on tile, rotation = facing
  const body = new THREE.Group(); // animated parts (lunge, tip over)
  root.add(body);
  const big = unit.cls === 'brute' ? 1.18 : 1;
  body.scale.setScalar(big);

  // Base ring in the team colour.
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.3, 0.42, 24).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: TEAM_COLOR[unit.team], transparent: true, opacity: 0.95 }),
  );
  ring.position.y = 0.02;
  ring.renderOrder = 4;
  root.add(ring);

  const bodyM = mat(look.body);
  const accM = mat(look.accent);
  const skinM = mat(SKIN);
  const dark = mat(0x22201e);
  // Legs, torso, belt, chest stripe (front), arms, head, eyes.
  part(new THREE.CylinderGeometry(0.06, 0.06, 0.22, 6), dark, -0.08, 0.11, 0, body);
  part(new THREE.CylinderGeometry(0.06, 0.06, 0.22, 6), dark, 0.08, 0.11, 0, body);
  part(new THREE.CylinderGeometry(0.16, 0.22, 0.38, 8), bodyM, 0, 0.4, 0, body);
  part(new THREE.CylinderGeometry(0.205, 0.205, 0.05, 8), accM, 0, 0.3, 0, body);
  part(new THREE.BoxGeometry(0.09, 0.26, 0.04), accM, 0, 0.44, 0.17, body).rotation.x = -0.15;
  part(new THREE.SphereGeometry(0.065, 6, 5), skinM, -0.22, 0.38, 0.05, body);
  part(new THREE.SphereGeometry(0.065, 6, 5), skinM, 0.22, 0.38, 0.05, body);
  // Team scarf: a band of the team colour at the neck.
  part(new THREE.CylinderGeometry(0.15, 0.17, 0.07, 10), mat(TEAM_COLOR[unit.team]), 0, 0.6, 0, body);
  part(new THREE.SphereGeometry(0.15, 10, 8), skinM, 0, 0.72, 0, body);
  part(new THREE.SphereGeometry(0.03, 5, 4), dark, -0.055, 0.74, 0.135, body);
  part(new THREE.SphereGeometry(0.03, 5, 4), dark, 0.055, 0.74, 0.135, body);

  // Headwear by gear: helmet, hood, hat, or a bare scruff.
  if (look.gear === 'sword') {
    part(new THREE.SphereGeometry(0.165, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xc7ccd6), 0, 0.76, -0.01, body);
    part(new THREE.BoxGeometry(0.03, 0.08, 0.04), mat(0xc7ccd6), 0, 0.92, 0, body);
  } else if (look.gear === 'bow') {
    part(new THREE.ConeGeometry(0.19, 0.3, 8), bodyM, 0, 0.9, -0.03, body).rotation.x = -0.25;
  } else if (look.gear === 'staff') {
    part(new THREE.ConeGeometry(0.2, 0.34, 8), accM, 0, 0.92, -0.02, body);
    part(new THREE.CylinderGeometry(0.26, 0.26, 0.025, 12), accM, 0, 0.8, 0, body);
  } else {
    part(new THREE.SphereGeometry(0.155, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2.4), mat(0x3a2a1e), 0, 0.74, -0.02, body);
  }
  gear(look.gear, look.accent, body);

  root.userData.getTile = () => ({ x: unit.x, y: unit.y });
  root.userData.unitId = unit.id;
  root.traverse((o) => { if (o.material) o.material = o.material.clone(); });
  return { root, body, ring, unit };
}

// § Unit layer: figures + HTML HP bars + active marker

export function buildUnits(view, map, units, labelLayer) {
  const figs = new Map();
  labelLayer.textContent = '';
  for (const u of units) {
    const f = makeFigure(u);
    f.root.position.set(u.x, topY(map, u.x, u.y), u.y);
    f.root.rotation.y = facingYaw(u.facing);
    view.scene.add(f.root);
    view.pickables.push(f.root);
    const bar = document.createElement('div');
    bar.className = `hpbar ${u.team}`;
    bar.innerHTML = '<i></i>';
    labelLayer.appendChild(bar);
    f.bar = bar;
    f.shownHp = u.hp;
    figs.set(u.id, f);
  }

  // Bobbing arrow over the active unit.
  const marker = new THREE.Mesh(
    new THREE.ConeGeometry(0.13, 0.26, 4).rotateX(Math.PI),
    new THREE.MeshLambertMaterial({ color: 0xffd84a, emissive: 0x806a10 }),
  );
  marker.visible = false;
  view.scene.add(marker);
  let markerId = null;

  const onFrame = (dt, t) => {
    for (const f of figs.values()) {
      const p = f.root.position;
      const s = toScreen(view, p.x, p.y + 1.15 * f.body.scale.y, p.z);
      const gone = f.root.userData.gone;
      f.bar.style.display = gone ? 'none' : '';
      f.bar.style.transform = `translate(${s.x}px, ${s.y}px)`;
      f.bar.firstChild.style.width = `${Math.max(0, f.shownHp / f.unit.maxHp) * 100}%`;
    }
    const f = markerId && figs.get(markerId);
    marker.visible = !!f && !f.root.userData.gone;
    if (marker.visible) {
      const p = f.root.position;
      marker.position.set(p.x, p.y + 1.45 * f.body.scale.y + Math.sin(t * 4) * 0.07, p.z);
      marker.rotation.y = t * 1.5;
    }
  };
  view.onFrame.push(onFrame);

  return {
    figs,
    get: (id) => figs.get(id),
    setActive(id) { markerId = id; },
    // Snap every figure to its unit's state (after undo, restart).
    sync() {
      for (const f of figs.values()) {
        f.root.position.set(f.unit.x, topY(map, f.unit.x, f.unit.y), f.unit.y);
        f.root.rotation.y = facingYaw(f.unit.facing);
        f.shownHp = f.unit.hp;
      }
    },
    dispose() {
      for (const f of figs.values()) {
        view.scene.remove(f.root);
        view.pickables.splice(view.pickables.indexOf(f.root), 1);
        f.bar.remove();
      }
      view.scene.remove(marker);
      view.onFrame.splice(view.onFrame.indexOf(onFrame), 1);
    },
  };
}
