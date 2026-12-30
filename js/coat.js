// Ivaan's long coat: six strips of cloth around the hips, three links each. They swing with gravity and air, lie on the thighs and shins,
// and are sewn to their neighbours, except in front where the coat is open. The strips are laid out in sculpt/rig.py.
import * as THREE from 'three';
import { BONES, BIND } from './bodies.js';
import { groundAt } from './physics.js';
import { J } from './character.js';
const V = THREE.Vector3, PEL = new V(0, 1.01, 0), N = 3, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const STRIPS = ['cf-L', 'cs-L', 'cb-L', 'cb-R', 'cs-R', 'cf-R'].map((id, i) => {
  const names = [1, 2, 3].map(n => id.replace('-', n)), pts = [], x = [], c = new V(), y = new V(), z = new V();
  names.forEach((b, n) => {
    const m = new THREE.Matrix4().fromArray(BIND[BONES.indexOf(b)]), t = new V(); m.extractBasis(t, y, z); x.push(t.clone()); c.setFromMatrixPosition(m).sub(PEL);
    // a joint lies on the axis of the links above and below it, so the length comes from the drop between the known heights
    const top = [1.03, 0.84, 0.64][n] - PEL.y, l = 2 * (top - c.y) / y.y; if (!n) pts.push(c.clone().addScaledVector(y, l / 2)); pts.push(c.clone().addScaledVector(y, -l / 2));
  });
  return { names, pts, x, s: i < 3 ? -1 : 1, back: id[1] === 'b' };
});
const len = STRIPS.map(s => [0, 1, 2].map(n => s.pts[n].distanceTo(s.pts[n + 1]))), wide = [0, 1, 2, 3, 4].map(i => [0, 1, 2, 3].map(n => STRIPS[i].pts[n].distanceTo(STRIPS[i + 1].pts[n])));
const HOLD = [0, 26, 9, 5], LEGS = [['hiL', 'knL', 0.112, 0.09], ['hiR', 'knR', 0.112, 0.09], ['knL', 'ftL', 0.09, 0.09], ['knR', 'ftR', 0.09, 0.09]]; // how firmly each joint keeps the cut of the coat; radius of each part of the leg with its trousers
const CAP = [0, 0.55, 0.42, 0.34]; // how far each link may swing up, as the cosine from straight down
const G = 11, AIR = 1.1, FOLLOW = 3.4, STEP = 1 / 110;
const at = STRIPS.map(() => new V()), rest = STRIPS.map(() => [0, 1, 2, 3].map(() => new V())), vel = new V(), q = new V(), d = new V(), e = new V(), R = new V(), B = new V(), D = new V(), X = new V(), Y = new V(), Z = new V(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P0 = new V(), Q0 = new THREE.Quaternion(), leg0 = LEGS.map(() => [new V(), new V()]), leg = LEGS.map(() => [new V(), new V()]);

// Keeps a point off the legs. When it is deep inside, it leaves toward its own side of the body, so the coat never ends up between the legs.
function clearLegs(pt, s, back, k, m = 1) {
  for (let i = 0; i < 4; i++) {
    const [a, b] = leg[i]; d.copy(b).sub(a); const t = clamp(e.copy(pt).sub(a).dot(d) / d.lengthSq(), 0, 1), r = (LEGS[i][2] + (LEGS[i][3] - LEGS[i][2]) * t) * k * m;
    e.copy(a).addScaledVector(d, t); d.copy(pt).sub(e); const l = d.length(); if (l >= r) continue;
    const deep = 1 - l / r; d.multiplyScalar(1 / (l || 1)).addScaledVector(R, s * deep * (back ? 0.4 : 1.6)).addScaledVector(B, deep * (back ? 2 : 0.2)).normalize(); pt.copy(e).addScaledVector(d, r);
  }
}
export function drape(c, dt) {
  const { m, p, k } = c, pel = m.pel; let S = c.a.coat; if (dt <= 0 && S) dt = 0;
  if (!S || S.at.distanceToSquared(pel.position) > 4) S = c.a.coat = { at: pel.position.clone(), q: pel.quaternion.clone(), legs: LEGS.map(([a, b]) => [p[J[a]].clone(), p[J[b]].clone()]), j: STRIPS.map(s => s.pts.map(o => ({ p: o.clone().multiplyScalar(k).applyQuaternion(pel.quaternion).add(pel.position), v: new V(), o: new V() }))) };
  const n = Math.min(8, Math.max(1, Math.ceil(dt / STEP))), h = dt / n; vel.copy(pel.position).sub(S.at).divideScalar(dt || 1).clampLength(0, 14);
  P0.copy(S.at); Q0.copy(S.q); LEGS.forEach((_, i) => { leg0[i][0].copy(S.legs[i][0]); leg0[i][1].copy(S.legs[i][1]); });
  const floor = c.rag ? groundAt(pel.position.x, pel.position.z, pel.position.y + 0.1) : c.air > 0.5 ? -1e3 : c.pos.y;
  if (dt > 0) for (let u = 1; u <= n; u++) {
    const f = u / n; q.lerpVectors(P0, pel.position, f); Q.slerpQuaternions(Q0, pel.quaternion, f); R.set(1, 0, 0).applyQuaternion(Q); B.set(0, 0, 1).applyQuaternion(Q); D.set(0, -1, 0).applyQuaternion(Q);
    LEGS.forEach(([a, b], i) => { leg[i][0].lerpVectors(leg0[i][0], p[J[a]], f); leg[i][1].lerpVectors(leg0[i][1], p[J[b]], f); });
    for (let i = 0; i < 6; i++) for (let j = 0; j <= N; j++) {
      const o = S.j[i][j], w = rest[i][j].copy(STRIPS[i].pts[j]).multiplyScalar(k).applyQuaternion(Q).add(q); o.o.copy(o.p); if (!j) { o.p.copy(w); continue; }
      o.v.y -= G * h; o.v.multiplyScalar(Math.exp(-AIR * h)).lerp(vel, 1 - Math.exp(-FOLLOW * h)).addScaledVector(d.copy(w).sub(o.p), HOLD[j] * h * 3); o.p.addScaledVector(o.v, h);
    }
    for (let it = 0; it < 3; it++) {
      for (let j = 1; j <= N; j++) for (let i = 0; i < 5; i++) { // sewn side to side: free to fold together, not to spread far
        const a = S.j[i][j].p, b = S.j[i + 1][j].p, w = wide[i][j] * k; d.copy(b).sub(a); const l = d.length() || 1e-5, off = l > w * 1.15 ? l - w * 1.15 : l < w * 0.45 ? l - w * 0.45 : 0; if (off) { d.multiplyScalar(off / l * 0.4); a.add(d); b.sub(d); }
      }
      for (let i = 0; i < 6; i++) { const s = STRIPS[i]; for (let j = 1; j <= N; j++) {
        const o = S.j[i][j].p, a = S.j[i][j - 1].p, L = len[i][j - 1] * k; clearLegs(o, s.s, s.back, k);
        Y.copy(a).add(o).multiplyScalar(0.5); X.copy(Y); clearLegs(Y, s.s, s.back, k, 0.96); o.addScaledVector(X.subVectors(Y, X), 1.2);
        d.copy(o).sub(a).normalize(); const f = d.dot(D); if (f < CAP[j]) { d.addScaledVector(D, CAP[j] - f).normalize(); S.j[i][j].v.lerp(vel, 0.2); } // sewn to the belt, so it does not stand up past it
        o.copy(a).addScaledVector(d, L); if (o.y < floor + 0.02) o.y = floor + 0.02;
      } }
    }
    for (let i = 0; i < 6; i++) for (let j = 1; j <= N; j++) { const o = S.j[i][j]; o.v.copy(o.p).sub(o.o).divideScalar(h).clampLength(0, 16); }
  }
  S.at.copy(pel.position); S.q.copy(pel.quaternion); LEGS.forEach(([a, b], i) => { S.legs[i][0].copy(p[J[a]]); S.legs[i][1].copy(p[J[b]]); });
  for (let i = 0; i < 6; i++) for (let j = 0; j < N; j++) {
    const o = m[STRIPS[i].names[j]], a = S.j[i][j].p, b = S.j[i][j + 1].p; o.position.copy(a).add(b).multiplyScalar(0.5);
    Y.copy(a).sub(b).normalize(); X.copy(STRIPS[i].x[j]).applyQuaternion(pel.quaternion); X.addScaledVector(Y, -X.dot(Y)); if (X.lengthSq() < 1e-6) X.set(1, 0, 0); X.normalize(); Z.crossVectors(X, Y); o.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z));
  }
}
