// Ivaan's skeleton. A pose is a flat list of joint angles in degrees, so poses can be keyed, blended and added like curves in an animation tool.
// solve() turns a pose into joint positions and rotations. reachArm() and reachLeg() then adjust a limb so a hand or foot meets a point.
//
// Signs, for either side of the body:
//   fwd bends forward, side leans to the right, turn twists to the left (right shoulder forward)
//   arms hang straight at 0: flex swings forward, abd lifts out to the side, rot turns the elbow crease inward, elb bends the elbow
//   legs hang straight at 0 and do not follow the tilt of the hips: flex swings forward, abd out, rot turns the toes in, knee bends the knee, ank lifts the toes
import * as THREE from 'three';
import { BONES, BIND } from './bodies.js';
const V = THREE.Vector3, Q = THREE.Quaternion, D2R = Math.PI / 180;

// ---- pose layout ----
export const CH = {
  hip: 3, pel: 3, sp: 3, ch: 3, nk: 3, hd: 3, // hip offset (right, up, forward) in metres, then [fwd, side, turn] of hips, waist, ribs, neck, head
  aL: 4, aR: 4, wL: 3, wR: 3, cL: 2, cR: 2, // arm [flex, abd, rot, elb], wrist [pronate, flex, tilt], collarbone [up, forward]
  lL: 7, lR: 7, // leg [flex, abd, rot, knee, ank, foot turn, foot roll]
  body: 3, // whole body about its middle: [somersault, lean right, spin about the long axis]
  cu: 2, // finger curl, left and right: -1 open, 0 relaxed, 1 fist
};
export const AT = {}; let n0 = 0; for (const g in CH) { AT[g] = n0; n0 += CH[g]; }
export const SIZE = n0, pose = () => new Float32Array(SIZE);
export const ANGLE = Array.from({ length: SIZE }, (_, i) => i >= AT.pel && i < AT.cu); // channels that wrap at 360

// ---- bind pose, from sculpt/rig.py ----
const PEL = new V(0, 1.01, 0), SPINE = new V(0, 1.08, 0.01), CHEST = new V(0, 1.24, 0.015), NECK = new V(0, 1.525, 0.0), HEAD = new V(0, 1.625, -0.012);
const side = (x, y, z) => [new V(-x, y, z), new V(x, y, z)];
const CL = side(0.03, 1.44, 0), SH = side(0.215, 1.43, 0), HI = side(0.095, 0.97, 0), KN = side(0.105, 0.5302, -0.004), FT = side(0.115, 0.0905, 0.004), TOE = side(0.118, 0.03, -0.085);
export const UARM = 0.29, FARM = 0.27, THIGH = HI[0].distanceTo(KN[0]), SHIN = KN[0].distanceTo(FT[0]), ANKLE = 0.0905;
export const BALL = { y: -0.0605, f: 0.089 }; // from the ankle to the ball of the foot
const bind = {}; BONES.forEach((b, i) => { const p = new V(), q = new Q(), s = new V(); new THREE.Matrix4().fromArray(BIND[i]).decompose(p, q, s); bind[b] = { p, q }; });
const HANG = [-40, 40].map(a => new Q().setFromAxisAngle(new V(0, 0, 1), -a * D2R)); // from the arms-out bind pose to arms hanging
const off = (a, b) => b.clone().sub(a);
const O = { spine: off(PEL, SPINE), chest: off(SPINE, CHEST), neck: off(CHEST, NECK), head: off(NECK, HEAD), cl: CL.map(p => off(CHEST, p)), sh: SH.map((p, i) => off(CL[i], p)), hi: HI.map(p => off(PEL, p)), kn: KN.map((p, i) => off(HI[i], p)), ft: FT.map((p, i) => off(KN[i], p)), toe: TOE.map((p, i) => off(FT[i], p)), headC: new V(0, 1.71, -0.03).sub(HEAD), chestC: new V(0, 1.46, 0).sub(CHEST) };

const ax = { x: new V(1, 0, 0), y: new V(0, 1, 0), z: new V(0, 0, 1) }, tq = new Q();
const rot = (q, a, deg) => deg ? q.multiply(tq.setFromAxisAngle(ax[a], deg * D2R)) : q;
const bend3 = (q, P, i) => rot(rot(rot(q, 'y', P[i + 2]), 'x', -P[i]), 'z', -P[i + 1]);

export class Rig {
  constructor() {
    const two = f => [f(), f()], q = () => new Q(), v = () => new V();
    Object.assign(this, { root: q(), pelQ: q(), spQ: q(), chQ: q(), nkQ: q(), hdQ: q(), pel: v(), sp: v(), ch: v(), nk: v(), hd: v(), base: v(),
      clQ: two(q), uaQ: two(q), faQ: two(q), haQ: two(q), thQ: two(q), shQ: two(q), ftQ: two(q), cl: two(v), sh: two(v), el: two(v), ha: two(v), hi: two(v), kn: two(v), ft: two(v), curl: [0, 0], toe: [0, 0] });
  }
  // at: where the feet stand. yaw: which way the body faces. pivot: height of the point that somersaults and leans turn about.
  solve(P, at, yaw, k, pivot = 0.98) {
    const A = AT, B = A.body; this.k = k;
    rot(rot(rot(this.root.setFromAxisAngle(ax.y, yaw), 'z', -P[B + 1]), 'x', -P[B]), 'y', P[B + 2]);
    this.base.copy(at).y += pivot * k; const spot = (o, x, y, z) => o.set(x, y - pivot, z).multiplyScalar(k).applyQuaternion(this.root).add(this.base);
    spot(this.pel, P[A.hip], PEL.y + P[A.hip + 1], -P[A.hip + 2]);
    bend3(this.pelQ.copy(this.root), P, A.pel); this.spine(P);
    for (let i = 0; i < 2; i++) this.leg(P, i);
  }
  shift(y) { for (const o of [this.pel, this.sp, this.ch, this.nk, this.hd, ...this.cl, ...this.sh, ...this.el, ...this.ha, ...this.hi, ...this.kn, ...this.ft]) o.y += y; }
  link(o, from, q, d) { return o.copy(d).multiplyScalar(this.k).applyQuaternion(q).add(from); }
  spine(P) {
    const A = AT; this.link(this.sp, this.pel, this.pelQ, O.spine); bend3(this.spQ.copy(this.pelQ), P, A.sp);
    this.link(this.ch, this.sp, this.spQ, O.chest); bend3(this.chQ.copy(this.spQ), P, A.ch);
    this.link(this.nk, this.ch, this.chQ, O.neck); bend3(this.nkQ.copy(this.chQ), P, A.nk);
    this.link(this.hd, this.nk, this.nkQ, O.head); bend3(this.hdQ.copy(this.nkQ), P, A.hd);
    for (let i = 0; i < 2; i++) this.arm(P, i);
  }
  arm(P, i) {
    const s = i ? 1 : -1, a = i ? AT.aR : AT.aL, w = i ? AT.wR : AT.wL, c = i ? AT.cR : AT.cL, [f, ab, r, e] = [P[a], P[a + 1], P[a + 2], P[a + 3]];
    this.link(this.cl[i], this.ch, this.chQ, O.cl[i]);
    const up = Math.acos(Math.max(-1, Math.min(1, Math.cos(f * D2R) * Math.cos(ab * D2R)))) / D2R, lift = Math.max(0, up - 35) * 0.2; // the collarbone rises with the arm
    rot(rot(this.clQ[i].copy(this.chQ), 'z', s * (P[c] + lift)), 'y', s * (P[c + 1] + Math.max(-12, Math.min(14, f * 0.13))));
    this.link(this.sh[i], this.cl[i], this.clQ[i], O.sh[i]);
    rot(rot(rot(this.uaQ[i].copy(this.clQ[i]), 'x', f), 'z', s * (ab - lift)), 'y', s * r); this.el[i].set(0, -UARM * this.k, 0).applyQuaternion(this.uaQ[i]).add(this.sh[i]);
    rot(this.faQ[i].copy(this.uaQ[i]), 'x', e); this.ha[i].set(0, -FARM * this.k, 0).applyQuaternion(this.faQ[i]).add(this.el[i]);
    rot(rot(rot(this.haQ[i].copy(this.faQ[i]), 'y', s * P[w]), 'z', -s * P[w + 1]), 'x', P[w + 2]); this.curl[i] = P[AT.cu + i];
  }
  leg(P, i) {
    const s = i ? 1 : -1, l = i ? AT.lR : AT.lL; this.link(this.hi[i], this.pel, this.pelQ, O.hi[i]);
    rot(rot(rot(this.thQ[i].copy(this.root), 'x', P[l]), 'z', s * P[l + 1]), 'y', s * P[l + 2]); this.kn[i].set(0, -THIGH * this.k, 0).applyQuaternion(this.thQ[i]).add(this.hi[i]);
    rot(this.shQ[i].copy(this.thQ[i]), 'x', -P[l + 3]); this.ft[i].set(0, -SHIN * this.k, 0).applyQuaternion(this.shQ[i]).add(this.kn[i]);
    rot(rot(rot(this.ftQ[i].copy(this.shQ[i]), 'x', P[l + 4]), 'y', s * P[l + 5]), 'z', P[l + 6]);
  }
  // Moves a wrist toward to by weight w. pole: roughly where the elbow should point. hand: wanted hand rotation, or null to keep the wrist as posed.
  reachArm(i, to, w, pole, hand) {
    if (w <= 0.001) return; const S = this.sh[i], E = this.el[i], H = this.ha[i], keep = r3.copy(this.faQ[i]).invert().multiply(this.haQ[i]);
    t1.copy(S).add(H).multiplyScalar(0.5); t2.copy(E).sub(t1); if (t2.lengthSq() < 1e-6) t2.copy(pole); t2.normalize().lerp(t3.copy(pole).normalize(), w);
    H.lerp(to, w); two(S, H, UARM * this.k, FARM * this.k, t2, E); aim2(this.uaQ[i], S, E, H, 1); aim2(this.faQ[i], E, H, S, 1, this.uaQ[i]);
    if (hand) this.haQ[i].slerp(hand, w); else this.haQ[i].copy(this.faQ[i]).multiply(keep);
  }
  reachLeg(i, to, w, pole, foot) {
    if (w <= 0.001) return; const S = this.hi[i], E = this.kn[i], H = this.ft[i];
    t1.copy(S).add(H).multiplyScalar(0.5); t2.copy(E).sub(t1); if (t2.lengthSq() < 4e-4) t2.copy(pole); t2.normalize().lerp(t3.copy(pole).normalize(), w * 0.6);
    H.lerp(to, w); two(S, H, THIGH * this.k, SHIN * this.k, t2, E); aim2(this.thQ[i], S, E, H, -1); aim2(this.shQ[i], E, H, S, -1, this.thQ[i]); if (foot) this.ftQ[i].slerp(foot, w);
  }
  headTo(q, w) { // turns neck and head toward a world rotation
    r1.copy(this.nkQ).slerp(q, w * 0.45); this.nkQ.copy(r1); this.link(this.hd, this.nk, this.nkQ, O.head); this.hdQ.slerp(q, w);
  }
  // ---- write the skinned mesh bones and the 15 joints that the game reads ----
  write(m, p, J) {
    const k = this.k, put = (b, q, from, joint) => { m[b].quaternion.copy(q).multiply(bind[b].q); m[b].position.copy(bind[b].p).sub(joint).multiplyScalar(k).applyQuaternion(q).add(from); };
    put('pel', this.pelQ, this.pel, PEL); put('waist', this.spQ, this.sp, SPINE); put('torso', this.chQ, this.ch, CHEST); put('neck', this.nkQ, this.nk, NECK); put('head', this.hdQ, this.hd, HEAD);
    p[J.pel].copy(this.pel); this.link(p[J.chest], this.ch, this.chQ, O.chestC); this.link(p[J.head], this.hd, this.hdQ, O.headC);
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1, L = i ? 'R' : 'L'; put('cl' + L, this.clQ[i], this.cl[i], CL[i]);
      // rolling the wrist turns the forearm along its length, most of it near the hand
      r1.copy(this.faQ[i]).invert().multiply(this.haQ[i]); let tw = 2 * Math.atan2(r1.y, r1.w); if (tw > Math.PI) tw -= 2 * Math.PI; if (tw < -Math.PI) tw += 2 * Math.PI;
      const ua = m['ua' + L], fa = m['fa' + L], t = m['tw' + L], h = m['hd' + L], f1 = m['fi' + L], f2 = m['fj' + L];
      ua.quaternion.copy(this.uaQ[i]); ua.position.copy(this.sh[i]).add(this.el[i]).multiplyScalar(0.5);
      fa.quaternion.copy(this.faQ[i]).multiply(r2.setFromAxisAngle(ax.y, tw * 0.22)); fa.position.copy(this.el[i]).add(this.ha[i]).multiplyScalar(0.5);
      t.quaternion.copy(this.faQ[i]).multiply(r2.setFromAxisAngle(ax.y, tw * 0.68)); t.position.lerpVectors(this.el[i], this.ha[i], 0.75);
      h.quaternion.copy(this.haQ[i]); h.position.copy(this.ha[i]);
      const c = this.curl[i], c1 = c > 0 ? c * 0.96 : c * 0.36, c2 = c > 0 ? c * 1.1 : c * 0.62;
      f1.position.set(0.017 * s, -0.078, 0).multiplyScalar(k).applyQuaternion(h.quaternion).add(h.position); f1.quaternion.copy(h.quaternion).multiply(r2.setFromAxisAngle(ax.z, -c1 * s));
      f2.position.set(-0.0123 * s, -0.0338, 0).multiplyScalar(k).applyQuaternion(f1.quaternion).add(f1.position); f2.quaternion.copy(f1.quaternion).multiply(r2.setFromAxisAngle(ax.z, -c2 * s));
      put('th' + L, this.thQ[i], this.hi[i], HI[i]); m['th' + L].position.copy(this.hi[i]).add(this.kn[i]).multiplyScalar(0.5); put('sh' + L, this.shQ[i], this.kn[i], KN[i]); m['sh' + L].position.copy(this.kn[i]).add(this.ft[i]).multiplyScalar(0.5);
      put('ft' + L, this.ftQ[i], this.ft[i], FT[i]); this.link(t1, this.ft[i], this.ftQ[i], O.toe[i]); r1.copy(this.ftQ[i]); rot(r1, 'x', this.toe[i]); put('to' + L, r1, t1, TOE[i]);
      p[J['sh' + L]].copy(this.sh[i]); p[J['el' + L]].copy(this.el[i]); p[J['ha' + L]].copy(this.ha[i]); p[J['hi' + L]].copy(this.hi[i]); p[J['kn' + L]].copy(this.kn[i]); p[J['ft' + L]].copy(this.ft[i]);
    }
  }
}

const t1 = new V(), t2 = new V(), t3 = new V(), r1 = new Q(), r2 = new Q(), r3 = new Q(), X = new V(), Y = new V(), Z = new V(), M = new THREE.Matrix4(), d = new V(), h = new V();
function two(root, tip, l1, l2, pole, mid) { // two-bone reach: pulls tip back if it is out of range and places the middle joint
  d.copy(tip).sub(root); let l = d.length() || 1e-5; d.divideScalar(l); const max = (l1 + l2) * 0.997, min = Math.abs(l1 - l2) + 0.09; if (l > max || l < min) { l = l > max ? max : min; tip.copy(root).addScaledVector(d, l); }
  const x = (l * l + l1 * l1 - l2 * l2) / (2 * l); h.copy(pole).addScaledVector(d, -pole.dot(d)); if (h.lengthSq() < 1e-6) h.set(0, 0, 1).addScaledVector(d, -d.z);
  mid.copy(root).addScaledVector(d, x).addScaledVector(h.normalize(), Math.sqrt(Math.max(0, l1 * l1 - x * x)));
}
// Rotation of a limb segment from a to b whose hinge lies across the bend. s is 1 for elbows and -1 for knees. near: the segment above, which shares its hinge.
function aim2(q, a, b, c, s, near) {
  Y.copy(a).sub(b).normalize(); if (near) X.set(1, 0, 0).applyQuaternion(near); else { X.crossVectors(d.copy(b).sub(a), h.copy(c).sub(b)).multiplyScalar(s); if (X.lengthSq() < 1e-7) X.set(1, 0, 0).applyQuaternion(q); }
  X.addScaledVector(Y, -X.dot(Y)).normalize(); Z.crossVectors(X, Y); q.setFromRotationMatrix(M.makeBasis(X, Y, Z));
}
// The hand rotation that points the fingers (or a held gun) along dir, with the thumb side toward up.
export function handAlong(q, dir, up) { Y.copy(dir).normalize().negate(); Z.copy(up).negate(); Z.addScaledVector(Y, -Z.dot(Y)).normalize(); X.crossVectors(Y, Z); return q.setFromRotationMatrix(M.makeBasis(X, Y, Z)); }
export function lookAlong(q, dir, up) { Z.copy(dir).normalize().negate(); X.crossVectors(up, Z); if (X.lengthSq() < 1e-5) X.set(1, 0, 0); X.normalize(); Y.crossVectors(Z, X); return q.setFromRotationMatrix(M.makeBasis(X, Y, Z)); }

// Fills the leg angles of a pose from a foot on the floor. x right, z forward, lift: of the ball of the foot, heel: how far the heel is raised in degrees,
// yaw: toes out, open: how far the knee points outward in degrees.
const e = new THREE.Euler(), hj = new V(), an = new V(), kn = new V(), pole = new V(), qa = new Q(), qb = new Q(), qc = new Q();
export function plant(P, i, x, z, lift, heel, yaw = 8, open = 6) {
  const s = i ? 1 : -1, l = i ? AT.lR : AT.lL, y = -s * yaw * D2R;
  bend3(qa.identity(), P, AT.pel); hj.copy(O.hi[i]).applyQuaternion(qa); hj.x += P[AT.hip]; hj.y += PEL.y + P[AT.hip + 1]; hj.z -= P[AT.hip + 2];
  const bx = x - Math.sin(y) * BALL.f, bz = -z - Math.cos(y) * BALL.f; // the ball stays put while the heel lifts
  for (let n = 0; n < 12; n++) { const a = heel * D2R, f = BALL.f * Math.cos(a) + BALL.y * Math.sin(a), u = -BALL.y * Math.cos(a) + BALL.f * Math.sin(a); an.set(bx + Math.sin(y) * f, ANKLE + BALL.y + lift + u, bz + Math.cos(y) * f); if (an.distanceTo(hj) < (THIGH + SHIN) * 0.992 || heel > 70) break; heel += 5; } // out of reach: the heel comes up first
  const o = y - s * open * D2R; pole.set(-Math.sin(o), 0.05, -Math.cos(o)); two(hj, an, THIGH, SHIN, pole, kn);
  aim2(qa.identity(), hj, kn, an, -1); aim2(qb.identity(), kn, an, hj, -1, qa); e.setFromQuaternion(qa, 'XZY'); P[l] = e.x / D2R; P[l + 1] = s * e.z / D2R; P[l + 2] = s * e.y / D2R;
  P[l + 3] = Math.acos(Math.max(-1, Math.min(1, (THIGH ** 2 + SHIN ** 2 - hj.distanceToSquared(an)) / (-2 * THIGH * SHIN)))) / D2R;
  qc.setFromAxisAngle(ax.y, y); rot(qc, 'x', -heel); e.setFromQuaternion(qb.invert().multiply(qc), 'XYZ'); P[l + 4] = e.x / D2R; P[l + 5] = s * e.y / D2R; P[l + 6] = e.z / D2R;
}
// Where the ball of the foot is for the leg angles in a pose, as [right, up, forward] from the point the body stands on.
export function ballOf(P, i, out) {
  const s = i ? 1 : -1, l = i ? AT.lR : AT.lL; bend3(qa.identity(), P, AT.pel); hj.copy(O.hi[i]).applyQuaternion(qa); hj.x += P[AT.hip]; hj.y += PEL.y + P[AT.hip + 1]; hj.z -= P[AT.hip + 2];
  rot(rot(rot(qa.identity(), 'x', P[l]), 'z', s * P[l + 1]), 'y', s * P[l + 2]); hj.add(kn.set(0, -THIGH, 0).applyQuaternion(qa)); rot(qa, 'x', -P[l + 3]); hj.add(kn.set(0, -SHIN, 0).applyQuaternion(qa)); rot(rot(qa, 'x', P[l + 4]), 'y', s * P[l + 5]);
  out[2] = -(hj.z + kn.set(0, BALL.y, -BALL.f).applyQuaternion(qa).z); out[0] = hj.x + kn.x; out[1] = hj.y + kn.y; const t = new V(0, 0, -1).applyQuaternion(qa); out[3] = -Math.asin(Math.max(-1, Math.min(1, t.y))) / D2R; return out;
}
