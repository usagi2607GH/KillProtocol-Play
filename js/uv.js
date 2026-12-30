// Ultraviolet light: the lamp under Ivaan's gun, the flares, and the lamps that stand in the old baths. The turned burn in it, and cannot use what makes them more than human.
// at(p) says how strong it is at a point, from 0 to about 1.5. Every enemy with `turned` set gets that number in f.uv each frame; what it does to them is in brood.js and seraph.js.
import * as THREE from 'three';
import { raycast, clearLine } from './physics.js';
import { dyn } from './mood.js';
import { qual } from './qual.js';
import { J } from './character.js';
import { mouse } from './input.js';
import { play } from './audio.js';
const V = THREE.Vector3, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const UVS = {
  torch: 13, cos: 0.94, torchK: 0.55, // the lamp under the gun: metres, how narrow, and how strong
  flare: 4.2, burn: 7, // a flare: metres, and seconds
};
const VIOLET = new THREE.Color('#7b4dff'), HOT = new THREE.Color('#c9a8ff');
export function makeUV({ scene, P, foes, mission, spray, near, level }) {
  const U = { lamps: [], flares: [] }, tA = new V(), tB = new V(); // lamps: { p, r, k, on } that a level puts up
  const flareG = new THREE.SphereGeometry(0.06, 8, 6), flareM = new THREE.MeshBasicMaterial({ color: '#efe4ff' }), glowT = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.25, 'rgba(170,120,255,.6)'); q.addColorStop(1, 'rgba(90,40,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const beamG = new THREE.CylinderGeometry(0.03, 1.9, 9, 20, 1, true); beamG.translate(0, -4.5, 0); beamG.rotateX(Math.PI / 2); // points along -z
  { const n = beamG.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const k = clamp(1 + beamG.attributes.position.getZ(i) / 9, 0, 1) ** 1.6; c.set([0.42 * k, 0.26 * k, k], i * 3); } beamG.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
  const beam = new THREE.Mesh(beamG, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); beam.visible = false; beam.renderOrder = 3; scene.add(beam);
  const torch = { p: new V(), r: UVS.torch * 1.25, c: VIOLET, k: 0, dir: new V(0, 0, -1), cos: UVS.cos - 0.03 }; let lit = 0;
  U.on = () => lit > 0.5;
  U.clear = () => { for (const f of U.flares) drop(f); U.flares.length = 0; U.lamps.length = 0; lit = 0; beam.visible = false; dyn.length = 0; };
  const drop = f => { f.m.removeFromParent(); const i = dyn.indexOf(f.l); if (i >= 0) dyn.splice(i, 1); };
  U.flare = (p, d, foe, hit) => { // where the round of a flare gun ends up
    const m = new THREE.Mesh(flareG, flareM), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); s.scale.setScalar(1.5); m.add(s); scene.add(m); const at = p.clone().addScaledVector(d, -0.08), l = { p: at, r: UVS.flare * 1.9, c: HOT, k: 1.6 };
    dyn.push(l); U.flares.push({ m, s, p: at, l, t: UVS.burn, foe, v: hit || foe ? null : new V(), off: foe ? at.clone().sub(foe.ch.p[J.chest]).clampLength(0, 0.25) : null }); near('sizzle', at, 1, 40);
    if (U.flares.length > 5) drop(U.flares.shift());
  };
  U.at = p => { // the strongest wins, and two together are a little stronger
    let s = 0; const add = v => { s = Math.max(s, v) + Math.min(s, v) * 0.3; };
    for (const f of U.flares) { const d = f.p.distanceTo(p); if (d < UVS.flare) add(1.2 * (1 - (d / UVS.flare) ** 3)); }
    for (const l of U.lamps) if (l.on) { const d = tB.copy(l.p).sub(p); d.y *= 0.6; const q = d.length(); if (q < l.r) add((l.k ?? 1) * (1 - (q / l.r) ** 4)); }
    if (lit > 0.5) { const d = tB.copy(p).sub(torch.p), l = d.length(); if (l < UVS.torch && d.dot(torch.dir) > l * UVS.cos && clearLine(torch.p, p, {})) add(UVS.torchK * (1 - 0.5 * l / UVS.torch)); }
    return s;
  };
  U.step = dt => {
    const M = mission(), c = P.ch, want = !!P.lamp && mouse.aim && c.aimW > 0.5 && P.hp > 0 && !M?.film; if (want && lit < 0.05) play('tick', 0.6); lit += ((want ? 1 : 0) - lit) * Math.min(1, dt * 16);
    for (let i = U.flares.length - 1; i >= 0; i--) { const f = U.flares[i]; f.t -= dt; if (f.foe) { if (f.foe.ch.group.parent) f.p.copy(f.foe.ch.p[J.chest]).add(f.off); else f.foe = null; } f.m.position.copy(f.p); const k = Math.min(1, f.t * 1.2) * (0.86 + 0.14 * Math.sin(f.t * 37)); f.l.k = 1.6 * k; f.s.visible = !qual.low; f.s.scale.setScalar(1.2 + 0.5 * k + Math.random() * 0.12); if (Math.random() < dt * 22) spray(f.p, { x: 0, y: 1, z: 0 }, 1, Math.random() < 0.5 ? '#cdb2ff' : '#ffffff', { speed: 2.2, spread: 1, size: 0.022, life: 0.5 }); if (f.t <= 0) { drop(f); U.flares.splice(i, 1); } }
    for (const f of foes()) if (f.turned) { if ((f.uvT = (f.uvT || 0) - dt) <= 0) { f.uvT = 0.1; f.uv = f.gone ? 0 : U.at(f.ch.p[J.chest]); } }
  };
  U.draw = () => { // where the beam is this frame
    const c = P.ch, i = dyn.indexOf(torch); if (lit < 0.03) { if (i >= 0) dyn.splice(i, 1); beam.visible = false; return; }
    if (i < 0) dyn.unshift(torch); torch.k = 1.5 * lit; torch.p.copy(c.muzzle); torch.dir.copy(c.aim).normalize(); beam.visible = !qual.low && c.group.visible; beam.position.copy(c.muzzle); beam.lookAt(tA.copy(c.muzzle).sub(torch.dir)); beam.material.opacity = 0.1 * lit; const h = raycast(torch.p, torch.dir, 9, {}); beam.scale.set(1, 1, 1).multiplyScalar(h ? Math.max(0.1, h.t / 9) : 1);
  };
  return U;
}
