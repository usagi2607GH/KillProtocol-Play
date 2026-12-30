// What Ivaan's body does while a button is held at something: levers, bars, cables, a call button. lastcall.js says what and how far along it is (c.work), game.js calls handwork() after the body is posed.
// Every place is measured from where Ivaan stands: right, up from the floor, and forward. All of it follows how far the job has come, so letting go and starting again carries on from the same place.
import * as THREE from 'three';
import { J, ik, UARM, FARM } from './character.js';
import { clip } from './clips.js';
const V = THREE.Vector3, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, soft = t => { t = clamp(t); return t * t * (3 - 2 * t); }, part = (k, a, b) => soft((k - a) / (b - a));

// the back: 0 leaning away with the whole weight, 0.5 upright, 1 leaning in. l, r: how far the fingers close
const back = (l, r) => clip([
  { t: 0, sp: [-10, 0, 0], ch: [-7, 0, 0], nk: [10, 0, 0], hd: [6, 0, 0], aL: [40, 10, 14, 50], aR: [40, 10, 14, 50], cu: [l, r] },
  { t: 0.5, sp: [5, 0, 0], ch: [5, 0, 0], nk: [4, 0, 0], hd: [3, 0, 0] },
  { t: 1, sp: [17, 0, 0], ch: [13, 0, 0], nk: [-2, 0, 0], hd: [-6, 0, 0] }]);
const GRIP = back(0.95, 0.95), ONE = back(-0.1, 0.95), OPEN = back(0.2, 0.1);

// ---- the lever on a breaker: how it turns, for the hand and for the thing itself ----
const LEVER = { y: 1.24, x: 0.14, len: 0.3, up: 1.05, down: -0.95 };
export const leverAt = k => mix(LEVER.up, LEVER.down, 0.42 * part(k, 0.24, 0.5) + 0.58 * part(k, 0.66, 0.96)) + (k > 0.12 && k < 0.24 ? 0.03 * Math.sin((k - 0.12) * 105) : 0); // it gives a little, sticks half way, and goes home
const tug = (k, n) => { const u = clamp(k * n % 1), i = Math.min(n - 1, Math.floor(k * n)), a = k >= 1 ? 0 : part(u, 0.22, 0.52) * (1 - part(u, 0.68, 1)); return a * (0.75 + 0.25 * i / Math.max(1, n - 1)); }; // one long pull after another, each a little harder
const reach = (k, n, right) => { const u = k * n - Math.floor(Math.min(k, 0.999) * n), mine = Math.floor(Math.min(k, 0.999) * n) % 2 === (right ? 0 : 1); return mine ? { out: part(u, 0, 0.34) * (1 - part(u, 0.5, 0.78)), held: u > 0.36 && u < 0.86, u } : { out: 0, held: false, u: 0 }; };

// step: how much nearer to stand than the marked place. wall: how far away the thing then is. at(k): both hands, the lean, and which clip
const both = (n, y, x, wall, away, low = 0) => k => { const p = tug(k, n), z = wall - 0.05 - away * p; return { l: [-x, y - low * p, z], r: [x, y - low * p, z], lean: mix(0.78, 0.02, p), clip: GRIP }; };
const cables = (n, y, wall) => k => { const l = reach(k, n, false), r = reach(k, n, true), hand = (q, s) => [s * mix(0.27, 0.13, q.out), mix(0.98, y, q.out), mix(0.16, wall - 0.04, q.out)]; return { l: hand(l, -1), r: hand(r, 1), lean: 0.42 + 0.46 * Math.max(l.out, r.out), clip: GRIP, wire: r.held ? 1 : l.held ? 0 : -1, slack: Math.max(l.u, r.u) }; };
const breaker = wall => k => { const a = leverAt(k), z = wall - 0.03 - Math.cos(a) * LEVER.len; return { l: [-0.24, 1.2, wall - 0.03], r: [LEVER.x, LEVER.y + Math.sin(a) * LEVER.len, z], lean: mix(0.72, 0.3, part(k, 0.12, 0.45)) + 0.4 * part(k, 0.6, 0.96), clip: ONE }; };
export const WORK = {
  press: { step: 0.2, at: both(3, 1.24, 0.24, 0.57, 0.2) },
  cell: { step: 0.12, at: both(3, 1.22, 0.155, 0.58, 0.2) },
  desk: { step: 0.12, at: cables(2, 1.12, 0.5), wire: [0.12, 1.1, 0.72] },
  amps: { step: 0.16, at: cables(2, 1.22, 0.52), wire: [0.13, 1.24, 0.55] },
  boiler: { step: 0.26, at: breaker(0.54) }, den: { step: 0.12, at: breaker(0.53) },
  lift: { step: 0.12, at: k => { const p = part(k, 0.3, 0.55) * (1 - part(k, 0.72, 0.95)); return { l: null, r: [0.1, 1.28, 0.42 + 0.085 * p], lean: 0.6 + 0.14 * p, clip: OPEN }; } },
  read: { step: 0.3, at: k => ({ l: null, r: [mix(0.02, 0.2, part(k, 0.35, 0.9)), 1.52, 0.5], lean: 0.8, clip: OPEN }) },
};

const T = new V(), H = new V(), ARMS = [[J.haL, J.elL, J.shL, -1, 'l'], [J.haR, J.elR, J.shR, 1, 'r']];
const ease = (v, to, dt, k) => v + (to - v) * (1 - Math.exp(-dt * k));
// Before the body is posed: turn to face it, and lean.
export function readyWork(c, dt) {
  const w = c.work, h = c.hands ||= { on: 0, lean: 0.5, was: null, l: new V(), r: new V(), wl: 0, wr: 0, act: { clip: GRIP, t: 0.5, slow: 7 } };
  if (w?.kind && w.there) { const q = WORK[w.kind].at(w.k); if (!h.was) { h.lean = 0.5; h.act.slow = 0.5; } h.was = q; h.act.slow = Math.min(9, h.act.slow + dt * 28); h.lean = ease(h.lean, q.lean, dt, 9); h.act.clip = q.clip; h.act.t = h.lean; c.act = h.act; } else if (c.act === h.act) c.act = null;
}
const off = c => Math.atan2(Math.sin(c.work.yaw - c.a.face), Math.cos(c.work.yaw - c.a.face));
export const facing = c => Math.abs(off(c)) < 0.2;
export function faceWork(c, dt) { const d = off(c); c.yaw = c.a.face = c.a.face + Math.sign(d) * Math.min(Math.abs(d), dt * 7); }
// After it: the hands go where they are needed, and come away again when the button is let go. Returns false once there is nothing left to do
export function handwork(c, dt) {
  const h = c.hands; if (!h?.was) return false; const on = !!(c.work?.kind && c.work.there), q = h.was, s = Math.sin(c.a.face), o = Math.cos(c.a.face); h.on = on ? 1 : h.on - dt / 0.3; if (h.on <= 0) { h.was = null; h.wl = h.wr = 0; return false; }
  for (const [ha, el, sh, side, n] of ARMS) {
    const to = q[n], key = 'w' + n, p = h[n]; if (h[key] <= 0.001 && to) { T.copy(c.p[ha]).sub(c.pos); p.set(T.x * o - T.z * s, T.y, -T.x * s - T.z * o); } // it starts from wherever the hand is
    h[key] = clamp(h[key] + dt * (on && to ? 4 : -3.4)); if (h[key] <= 0) continue; if (on && to) for (const [a, i] of [['x', 0], ['y', 1], ['z', 2]]) p[a] = ease(p[a], to[i], dt, 15);
    H.set(c.pos.x + p.x * o - p.z * s, c.pos.y + p.y, c.pos.z - p.x * s - p.z * o); T.copy(H); c.p[ha].lerp(T, soft(h[key])); ik(c.p[sh], c.p[ha], UARM, FARM, T.set(o * side * 0.7, -1, -s * side * 0.7), c.p[el]);
  }
  c.hang(); return true;
}

// ---- the things themselves: two levers, a call button, and the cable in Ivaan's hand ----
export function makeFittings(scene) {
  const g = new THREE.Group(), steel = new THREE.MeshLambertMaterial({ color: '#7d878c' }), red = new THREE.MeshLambertMaterial({ color: '#c4342a' }), black = new THREE.MeshLambertMaterial({ color: '#16161c' }), amber = new THREE.MeshBasicMaterial({ color: '#ffb84a' }); scene.add(g);
  const box = (p, x, y, z, w, h, d, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); p.add(b); return b; }, levers = {};
  const wires = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 1, 6), black); m.visible = false; m.frustumCulled = false; g.add(m); return m; }), A = new V(), B = new V(), mid = new V(), up = new V(0, 1, 0);
  const span = (m, a, b) => { T.copy(b).sub(a); const l = T.length() || 1e-4; m.scale.set(1, l, 1); m.position.copy(a).addScaledVector(T, 0.5); m.quaternion.setFromUnitVectors(up, T.divideScalar(l)); m.visible = true; };
  const place = (x, y, z, yaw) => { const q = new THREE.Group(); q.position.set(x, y, z); q.rotation.y = yaw; g.add(q); return q; }; // forward is -z, as for a person
  return {
    lever(id, x, y, z, yaw) { const r = WORK[id], wall = 0.54, q = place(x - Math.sin(yaw) * r.step, y, z - Math.cos(yaw) * r.step, yaw), arm = new THREE.Group(); box(q, LEVER.x, LEVER.y, -wall + 0.005, 0.13, 0.5, 0.03, steel); box(q, LEVER.x, LEVER.y, -wall + 0.03, 0.07, 0.09, 0.05, black); arm.position.set(LEVER.x, LEVER.y, -wall + 0.03); box(arm, 0, 0, LEVER.len / 2, 0.028, 0.028, LEVER.len, steel); box(arm, 0, 0, LEVER.len, 0.13, 0.04, 0.04, red); q.add(arm); levers[id] = arm; arm.rotation.x = -LEVER.up; },
    button(x, y, z, yaw) { const r = WORK.lift, q = place(x - Math.sin(yaw) * r.step, y, z - Math.cos(yaw) * r.step, yaw); box(q, 0.1, 1.28, -0.525, 0.13, 0.22, 0.03, steel); box(q, 0.1, 1.28, -0.505, 0.06, 0.06, 0.03, amber); },
    // k: how far each lever has come, 0 to 1
    step(c, k) {
      for (const id in levers) levers[id].rotation.x = -leverAt(k(id)); const w = c.work, q = c.hands?.was, r = w?.kind && w.there && WORK[w.kind].wire;
      if (!r || !q || q.wire < 0) { wires[0].visible = wires[1].visible = false; return; }
      const s = Math.sin(c.a.face), o = Math.cos(c.a.face), side = q.wire ? 1 : -1, out = part(q.slack, 0.5, 0.62), x = r[0] * side; A.set(x, r[1] - 0.55 * out * out, mix(r[2], 0.3, out)); T.copy(A); A.set(c.pos.x + T.x * o - T.z * s, c.pos.y + T.y, c.pos.z - T.x * s - T.z * o);
      B.copy(c.p[q.wire ? J.haR : J.haL]); mid.copy(A).add(B).multiplyScalar(0.5); mid.y -= 0.05; span(wires[0], A, mid); span(wires[1], mid, B); // it comes out of its socket, and hangs from the hand
    },
    show(on) { g.visible = on; },
  };
}
