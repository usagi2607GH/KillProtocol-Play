// Builds each level the first time it is played, and swaps between them: tower.js is level 1, laundry.js is the horde mode arena, flats.js is the prologue, years.js the missions between the two, vesper.js is level 2, hospital.js is level 3.
import * as THREE from 'three';
import { solids, softs, refreshGrid, setWorld } from './physics.js';
import { makeKit } from './kit.js';
import * as tower from './tower.js';
import * as laundry from './laundry.js';
import * as flats from './flats.js';
import * as years from './years.js';
import * as vesper from './vesper.js';
import * as hospital from './hospital.js';
import { moodLevel, moodUse } from './mood.js';

const LEVELS = { tower, laundry, flats, years, vesper, hospital };
export const doors = {}, cans = [], panes = [], linens = [], stations = [], pickups = [], props = [];
export let L = null, refs = null; // the level being played, and the moving parts its build() handed back
const lists = { solids, softs, cans, panes, linens, stations, pickups, props }, built = {};
export function useLevel(scene, id) {
  if (L === LEVELS[id]) return; const old = L && built[L.id]; if (old) old.group.visible = false;
  for (const k in lists) lists[k].length = 0; for (const k in doors) delete doors[k];
  L = LEVELS[id]; setWorld(L.world); const b = built[id];
  if (b) { b.group.visible = true; for (const k in lists) for (const v of b[k]) lists[k].push(v); Object.assign(doors, b.doors); refs = b.refs; }
  else {
    const group = new THREE.Group(), kit = makeKit(group, { doors, ...lists }); refs = L.build(kit) || {}; refs.parts = kit.finish(); scene.add(group); if (L.mood) moodLevel(group, solids, id, L.site);
    const n = built[id] = { group, refs, doors: { ...doors } }; for (const k in lists) n[k] = lists[k].slice();
  }
  moodUse(id); refreshGrid();
}

export function updateLevel(dt, t) {
  for (const d of Object.values(doors)) {
    if (d.open === d.want) continue;
    d.open += Math.sign(d.want - d.open) * Math.min(dt * 1.6, Math.abs(d.want - d.open));
    d.mesh.position.y = d.y + d.h / 2 + d.open * (d.h - 0.08); d.mesh.visible = d.open < 1; const was = d.box.off; d.box.off = d.open >= 1; if (d.box.nav && !was !== !d.box.off) refreshGrid(d.box.x0 - 1, d.box.z0 - 1, d.box.x1 + 1, d.box.z1 + 1); // nav: nobody plans a way through it while it is shut
  }
  for (const l of linens) {
    l.push *= Math.exp(-dt * 1.6);
    const a = l.mesh.geometry.attributes.position, b = l.base;
    for (let i = 0; i < a.count; i++) { const y = -b[i * 3 + 1] / 3.35; a.array[i * 3 + 2] = y * (Math.sin(t * 1.3 + l.ph + b[i * 3] * 2.4 + y * 2.5) * 0.09 + l.push * Math.sin(t * 5 + l.ph) * 0.35 + l.push * 0.25); }
    a.needsUpdate = true;
  }
}
export function setDoor(id, open, snap) {
  const d = doors[id]; if (!d) return; d.want = open ? 1 : 0; d.lamp.color.set(open ? '#5fe0d3' : '#e8472b');
  if (snap) { d.open = d.want; d.mesh.position.y = d.y + d.h / 2 + d.open * (d.h - 0.08); d.mesh.visible = !open; d.box.off = !!open; if (d.box.nav) refreshGrid(d.box.x0 - 1, d.box.z0 - 1, d.box.x1 + 1, d.box.z1 + 1); }
}
