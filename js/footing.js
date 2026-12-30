// Feet that hold the ground. Whoever has a `tread` in their style (the infected) walks with this instead of the feet of the keyframes: a foot
// is put down at a spot in the world and stays on it, whichever way the body is going, until it is that foot's turn to step again.
// The keyframes still carry the hips, the back and the arms. Posed moves can ask for the same with a grip on the clip.
import * as THREE from 'three';
import { BALL } from './rig.js';
const V = THREE.Vector3, Q = THREE.Quaternion, PI = Math.PI, UP = new V(0, 1, 0), SIDE = new V(1, 0, 0), SOLE = 0.03, LEG = 0.875; // SOLE: how high the ball of a foot sits in the shoe. LEG: how far hip and ankle can be apart
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ramp = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const ball = new V(), to = new V(), ank = new V(), arm = new V(), pole = new V(), q0 = new Q(), q1 = new Q(), want = [new V(), new V()], turnQ = [new Q(), new Q()];

export const footing = () => ({ v: { x: 0, z: 0 }, at: null, sag: 0, lame: Math.random() < 0.5 ? 0 : 1, size: 0.9 + Math.random() * 0.2, foot: [0, 1].map(() => ({ down: true, t: 1, T: 0.3, at: new V(), from: new V(), yaw: 0, yaw0: 0 })), grip: [0, 1, 2, 3].map(() => ({ on: false, at: new V(), off: new V() })) });

// How fast the body is really moving, which is not always what it wants: walls, and the others, get in the way.
export function travel(c, g, dt) {
  const p = c.pos; if (!g.at) { g.at = p.clone(); g.fresh = true; } let x = (p.x - g.at.x) / dt, z = (p.z - g.at.z) / dt; if (Math.hypot(x, z) > 20) { x = c.vel.x; z = c.vel.z; g.fresh = true; } g.at.copy(p);
  const k = 1 - Math.exp(-dt * 22); g.v.x += (x - g.v.x) * k; g.v.z += (z - g.v.z) * k; return Math.hypot(g.v.x, g.v.z);
}
// Length of a stride of two steps, and the share of it that a foot is on the ground. sp in body sizes a second, th: which way, seen from the hips.
export function strideOf(t, g, sp, th) { const s = Math.abs(Math.sin(th)); g.duty = mix(0.64, 0.36, clamp((sp - 1) / 5.5, 0, 1)) + (t.heavy || 0); return g.len = (t.len[0] + t.len[1] * sp) * g.size * (1 - 0.3 * s); }

export function treadFeet(c, a, r, dt, state) {
  const g = a.tread, t = a.style.tread, k = c.k, F = g.foot, face = a.face; if (state !== 'ground') { g.fresh = true; g.sag *= Math.exp(-dt * 12); return false; }
  const sp = Math.hypot(g.v.x, g.v.z), go = ramp(0.2, 0.7, sp / k), T = g.len * k / Math.max(sp, 0.3), fx = -Math.sin(face), fz = -Math.cos(face), dir = sp > 0.2 ? wrap(Math.atan2(-g.v.x, -g.v.z) - face) : 0, back = Math.abs(dir) > 1.75, toe = clamp(back ? wrap(dir + PI) : dir, -0.8, 0.8) * go * 0.8, run = ramp(2.4, 5.5, sp / k);
  let drop = 0;
  for (let i = 0; i < 2; i++) {
    const f = F[i], s = i ? 1 : -1, lame = t.limp && g.lame === i ? 1 - run : 0, u = ((a.gait + (i ? 0 : 0.5) + lame * 0.07) % 1 + 1) % 1; ball.set(0, BALL.y, -BALL.f).multiplyScalar(k).applyQuaternion(r.ftQ[i]).add(r.ft[i]);
    if (g.fresh) { f.down = true; f.t = 1; f.at.copy(ball); f.yaw = face; f.u = u; }
    // where this foot would like to be, if the body stood still here
    to.set(c.pos.x - fz * s * t.wide * k, 0, c.pos.z + fx * s * t.wide * k).lerp(ball, 1 - go);
    const far = Math.hypot(to.x - f.at.x, to.z - f.at.z), other = F[1 - i];
    if (f.down) { // time to go: the stride says so, the leg is stretched, or it has been left standing in the wrong place
      const due = go > 0.05 && u >= g.duty && (f.u < g.duty || far > 0.3 * k), lost = far > (go > 0.3 ? 0.66 : 0.12) * k || go < 0.3 && Math.abs(wrap(face - f.yaw)) > 0.5;
      if (due || lost && (other.down || far > 0.6 * k)) { f.down = false; f.t = 0; f.from.copy(f.at); f.yaw0 = f.yaw; f.T = clamp((1 - g.duty) * T, 0.13, lame ? 0.5 : 0.42); if (go < 0.3) f.T = 0.22; }
    }
    f.u = u; let up = 0, tip;
    if (!f.down) { // through the air, to where it will be under the body half way through its time on the ground
      f.t = Math.min(1, f.t + dt / f.T); const left = (1 - f.t) * f.T, lead = go * Math.min(left + g.duty * T / 2, left + 0.5 * k / Math.max(sp, 0.3)), q = f.t, e = q * q * (3 - 2 * q); to.x += g.v.x * lead; to.z += g.v.z * lead;
      f.at.x = mix(f.from.x, to.x, e); f.at.z = mix(f.from.z, to.z, e); f.yaw = f.yaw0 + wrap(face + toe - s * t.out - f.yaw0) * e; const high = mix(t.lift * (1 - 0.4 * lame), 0.34, run) * go + 0.06 * (1 - go); up = Math.sin(PI * Math.pow(q, mix(0.9, 0.7, run))) * high;
      tip = mix(mix(34, 62, run) * (back ? 0.4 : 1), back ? 22 : lame ? 24 : -8, ramp(0.05, 0.85, q)); if (f.t >= 1) { f.down = true; c.footfall = true; f.t0 = 0; }
    } else { const q = clamp(u / g.duty, 0, 1); tip = back ? 22 * (1 - ramp(0, 0.4, q)) : mix(-8, 0, ramp(0, 0.2, q)) + 34 * ramp(0.55, 1, q); if (u >= g.duty) tip = 0; }
    f.tip = (f.tip ?? 0) + (tip * go - (f.tip ?? 0)) * (1 - Math.exp(-dt * 30));
    q0.setFromAxisAngle(UP, f.yaw).multiply(q1.setFromAxisAngle(SIDE, -f.tip * PI / 180)); turnQ[i].setFromAxisAngle(UP, wrap(f.yaw - face)).multiply(r.ftQ[i]).slerp(q0, go);
    const floor = c.pos.y + SOLE * k + (f.tip < 0 ? Math.sin(-f.tip * PI / 180) * BALL.f * 1.1 * k : 0); ank.set(0, BALL.y, -BALL.f).multiplyScalar(k).applyQuaternion(turnQ[i]); want[i].set(f.at.x - ank.x, mix(Math.max(ball.y, floor), floor, go) + up * k - ank.y, f.at.z - ank.z);
    const h = r.hi[i], d = Math.hypot(h.x - want[i].x, h.z - want[i].z), l = LEG * k; if (f.down) drop = Math.max(drop, h.y - want[i].y - Math.sqrt(Math.max(0.12 * l * l, l * l - d * d))); // the hips come down as far as the legs need
  }
  g.fresh = false; drop = clamp(drop, 0, 0.3 * k); g.sag += (drop - g.sag) * (1 - Math.exp(-dt * (drop > g.sag ? 40 : 12))); if (g.sag > 1e-4) r.shift(-g.sag);
  for (let i = 0; i < 2; i++) { const y = F[i].yaw; pole.set(-Math.sin(y), 0.05, -Math.cos(y)); r.reachLeg(i, want[i], 1, pole, null); r.ftQ[i].copy(turnQ[i]); }
  return true;
}

// For a posed move that loops: { ft: [[from, to], [from, to]], ha: [...] }, the parts of the loop in which each foot and hand bears weight. It stays where it came down.
export function grip(c, a, r, dt, spec, t) {
  const g = a.tread, k = c.k; for (let i = 0; i < 4; i++) {
    const hand = i > 1, m = i % 2, w = spec && (hand ? spec.ha : spec.ft)?.[m], f = g.grip[i], p = hand ? r.ha[m] : r.ft[m], on = !!w && (t - w[0] + 1) % 1 < w[1] - w[0], low = c.pos.y + (hand ? 0.07 : 0.12) * k;
    if (on && !f.on) { f.at.copy(p).add(f.off); f.at.y = low; } f.on = on;
    if (on) { arm.copy(f.at).sub(p); f.off.lerp(arm, 1 - Math.exp(-dt * 90)); f.off.x = arm.x; f.off.z = arm.z; } else { f.off.multiplyScalar(Math.exp(-dt * 16)); if (w) { const q = ((t - w[1] + 1) % 1) / (1 - w[1] + w[0]); f.off.y = Math.max(f.off.y, low + Math.sin(PI * q) * (hand ? 0.12 : 0.24) * k - p.y); } } // picked up clear of the floor
    if (f.off.lengthSq() < 1e-5) continue; ank.copy(p).add(f.off); if (hand) { pole.set(m ? 0.6 : -0.6, 0.2, 0.8).applyAxisAngle(UP, a.face); r.reachArm(m, ank, 1, pole, null); } else { pole.set(-Math.sin(a.face), 0, -Math.cos(a.face)); r.reachLeg(m, ank, 1, pole, null); }
  }
}
