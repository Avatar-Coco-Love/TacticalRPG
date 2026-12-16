// § Map view: tiles as boxes (top at h * 0.5), plus overlays on tile tops:
// highlights, the cursor frame. Built from state.map and TILE_TYPES.

import * as THREE from 'three';
import { TILE_TYPES } from '../data/tiles.js';

const STEP = 0.5; // world height per height level
const GAP = 0.94; // tile size; the rest is the dark gap
const BASE = -0.6; // bottom of every tile

export const topY = (map, x, y) => {
  const t = map.tiles[y * map.w + x];
  return t ? t.h * STEP - (t.type === 'water' ? 0.16 : 0) : 0;
};

// § Tiles

// Small deterministic shade so the grid reads (no rng: look only).
function shade(x, y) {
  const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return (n - Math.floor(n)) * 0.12 - 0.06;
}

function tileMesh(map, x, y, mat) {
  const t = map.tiles[y * map.w + x];
  const type = TILE_TYPES[t.type];
  const top = topY(map, x, y);
  const hgt = top - BASE;
  const geo = new THREE.BoxGeometry(GAP, hgt, GAP);
  const pos = geo.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  const topC = new THREE.Color(type.top).offsetHSL(0, 0, shade(x, y));
  const sideC = new THREE.Color(type.side);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const isTop = i >= 8 && i < 12; // BoxGeometry face order: +x -x +y -y +z -z
    if (isTop) c.copy(topC);
    else {
      // Sides: a lip of the top colour, then darker toward the bottom.
      const yy = pos.getY(i) + hgt / 2; // 0 at bottom
      c.copy(sideC).multiplyScalar(0.55 + 0.45 * Math.min(1, yy / Math.max(hgt, 0.01)));
    }
    cols.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const m = new THREE.Mesh(geo, t.type === 'water' ? mat.water : mat.solid);
  m.position.set(x, BASE + hgt / 2, y);
  m.castShadow = t.type !== 'water';
  m.receiveShadow = true;
  m.userData.tile = { x, y };
  return m;
}

// A grass lip on the top edge of each grass tile, and props on walls.
function decorate(group, map, x, y, mats) {
  const t = map.tiles[y * map.w + x];
  const top = topY(map, x, y);
  if (t.type === 'rock') {
    for (const [dx, dz, s] of [[-0.15, -0.1, 0.3], [0.18, 0.12, 0.22], [0.05, -0.22, 0.16]]) {
      const r = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), mats.rock);
      r.position.set(x + dx, top + s * 0.6, y + dz);
      r.rotation.set(s * 7, s * 11, 0);
      r.castShadow = true;
      r.userData.tile = { x, y };
      group.add(r);
    }
  }
  if (t.type === 'grass' && (x * 7 + y * 3) % 5 === 0) {
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.14, 4), mats.tuft);
      b.position.set(x - 0.25 + i * 0.08, top + 0.07, y + 0.2 - i * 0.04);
      group.add(b);
    }
  }
}

export function buildMap(view, map) {
  const group = new THREE.Group();
  const mats = {
    solid: new THREE.MeshLambertMaterial({ vertexColors: true }),
    water: new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.88 }),
    rock: new THREE.MeshLambertMaterial({ color: 0x8a837a, flatShading: true }),
    tuft: new THREE.MeshLambertMaterial({ color: 0x4f8a34 }),
  };
  const tiles = [];
  for (let y = 0; y < map.h; y++) {
    for (let x = 0; x < map.w; x++) {
      const m = tileMesh(map, x, y, mats);
      tiles.push(m);
      group.add(m);
      decorate(group, map, x, y, mats);
    }
  }
  // A dark plinth under the whole map.
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(map.w + 0.3, 0.3, map.h + 0.3),
    new THREE.MeshLambertMaterial({ color: 0x2a2320 }),
  );
  plinth.position.set((map.w - 1) / 2, BASE - 0.1, (map.h - 1) / 2);
  plinth.receiveShadow = true;
  group.add(plinth);
  view.scene.add(group);
  view.pickables.push(...tiles);
  const overlay = makeOverlay(view, map);
  return {
    group, tiles, overlay, map,
    // Takes this map out of the scene, so another battle's map can go in.
    dispose() {
      view.scene.remove(group);
      for (const t of tiles) view.pickables.splice(view.pickables.indexOf(t), 1);
      overlay.dispose();
    },
  };
}

// § Overlays

const COLORS = {
  move: 0x3d8bff, range: 0xff8a7a, target: 0xff2a2a,
  heal: 0x4fe08a, healTarget: 0x18c060, path: 0x9fd0ff, inspect: 0xffd35a,
  // Foe danger zones (D-020): violet, and a blue-violet for move tiles in danger.
  danger: 0xb04cff, moveDanger: 0x7a5cff,
};

function makeOverlay(view, map) {
  const group = new THREE.Group();
  view.scene.add(group);
  const quadGeo = new THREE.PlaneGeometry(0.9, 0.9).rotateX(-Math.PI / 2);
  const frameGeo = new THREE.RingGeometry(0.5, 0.62, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2);
  const pool = [];
  let used = 0;
  let shown = [];
  const cursorMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false });
  const cursor = new THREE.Mesh(frameGeo, cursorMat);
  cursor.scale.setScalar(1.05);
  cursor.renderOrder = 3;
  cursor.visible = false;
  view.scene.add(cursor);
  let pulse = 0;
  const onFrame = (dt) => {
    pulse += dt;
    cursorMat.opacity = 0.75 + Math.sin(pulse * 6) * 0.25;
    for (let i = 0; i < used; i++) {
      const m = pool[i];
      m.material.opacity = m.userData.base * (0.85 + Math.sin(pulse * 3) * 0.15);
    }
  };
  view.onFrame.push(onFrame);

  function quad() {
    if (used < pool.length) return pool[used++];
    const m = new THREE.Mesh(quadGeo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
    m.renderOrder = 2;
    pool.push(m);
    group.add(m);
    used++;
    return m;
  }

  return {
    // list: [{ x, y, kind }] where kind is a COLORS key.
    set(list) {
      used = 0;
      shown = list.map((h) => ({ x: h.x, y: h.y, kind: h.kind }));
      for (const h of list) {
        const m = quad();
        m.material.color.setHex(COLORS[h.kind] ?? 0xffffff);
        m.userData.base = { range: 0.22, heal: 0.22, move: 0.42, danger: 0.4, moveDanger: 0.48 }[h.kind] ?? 0.6;
        m.position.set(h.x, topY(map, h.x, h.y) + 0.015, h.y);
        m.visible = true;
      }
      for (let i = used; i < pool.length; i++) pool[i].visible = false;
    },
    clear() { this.set([]); },
    // What is tinted now (for tests): [{ x, y, kind }].
    shown() { return shown; },
    dispose() {
      view.scene.remove(group);
      view.scene.remove(cursor);
      view.onFrame.splice(view.onFrame.indexOf(onFrame), 1);
    },
    cursor(x, y, color = 0xffffff) {
      if (x == null) { cursor.visible = false; return; }
      cursor.visible = true;
      cursorMat.color.setHex(color);
      cursor.position.set(x, topY(map, x, y) + 0.03, y);
    },
  };
}
