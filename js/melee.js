// Close combat: a four-hit combo. The poses are in clips.js (Ivaan) and crew.js (whoever is struck).
import * as THREE from 'three';
import { J } from './character.js';
import { clearLine } from './physics.js';
const V = THREE.Vector3, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// hit: when it lands (0..1 of dur). push: knockback in m/s. stag: how long it interrupts. stop: hit stop in seconds.
export const COMBO = [
  { name: 'straight', dur: 0.54, hit: 0.42, dmg: 27, push: 2.4, stag: 0.32, stop: 0.09, shake: 0.18 },
  { name: 'elbow', dur: 0.56, hit: 0.42, dmg: 27, push: 2.6, stag: 0.32, stop: 0.1, shake: 0.2 },
  { name: 'kick', dur: 0.72, hit: 0.44, dmg: 36, push: 6.5, stag: 0.5, stop: 0.13, shake: 0.32, heavy: true },
  { name: 'blade', dur: 0.86, hit: 0.44, dmg: 72, push: 4.5, stag: 0.55, stop: 0.16, shake: 0.36, heavy: true },
];
export const MELEE = { reach: 3.4, sprintReach: 5, touch: 1.7, stand: 0.86, chainGap: 0.45, buffer: 0.45, chainAt: 0.3, brace: 1, execAt: 0.25, runIn: 7.5, guard: 0.45, shieldMul: 2.5, boss: 0.95, bossSteady: 0.9 }; // brace: seconds after an interrupt in which light hits only make them flinch, so nobody is stun locked. execAt: share of health below which the knife can finish them. guard: damage taken while striking. bossSteady: seconds Holt can't be staggered again

const a = new V();
export function findTarget(c, foes, dir, sprinting) {
  let best = null, bs = 1e9; const reach = sprinting ? MELEE.sprintReach : MELEE.reach;
  for (const f of foes) {
    if (f.dead || Math.abs(f.ch.pos.y - c.pos.y) > 1.1) continue;
    a.copy(f.ch.pos).sub(c.pos).setY(0); const d = a.length(); if (d > reach) continue;
    const ang = d > 0.01 ? Math.acos(clamp(a.dot(dir) / d, -1, 1)) : 0; if (ang > (d < MELEE.touch ? 2.2 : 0.95)) continue;
    if (!clearLine(c.p[J.chest], f.ch.p[J.chest], { glass: true, skip: b => b.pane })) continue; // not through a glass wall. A window that breaks is no obstacle
    const s = d + ang * 1.3; if (s < bs) { bs = s; best = f; }
  }
  return best;
}

export function makeBlade(scene) {
  const g = new THREE.Group(), m = (x, y, z, c, oz, basic) => { const o = new THREE.Mesh(new THREE.BoxGeometry(x, y, z), basic ? new THREE.MeshBasicMaterial({ color: c }) : new THREE.MeshLambertMaterial({ color: c })); o.position.z = oz; g.add(o); return o; };
  m(0.028, 0.034, 0.13, '#15161a', 0); m(0.034, 0.038, 0.014, '#747984', -0.068); m(0.03, 0.074, 0.012, '#747984', 0.068); m(0.011, 0.042, 0.4, '#8f96a0', 0.274); m(0.0125, 0.01, 0.4, '#e4e9ec', 0.274, true).position.y = -0.021; // grip, guard, steel and a bright edge
  const tip = m(1, 1, 1, '#a9b0b8', 0.474); tip.geometry = new THREE.ConeGeometry(0.0297, 0.1, 4).rotateY(Math.PI / 4).rotateX(Math.PI / 2).translate(0, 0, 0.05).scale(0.262, 1, 1); g.visible = false; scene.add(g); return g;
}
