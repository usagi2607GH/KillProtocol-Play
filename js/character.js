// A character is 15 joint positions. Animation and ragdoll both write joints; meshes are hung between them.
import * as THREE from 'three';
import { groundAt, solids } from './physics.js';
import { makeBody, poseEnds, armTwist } from './body.js';
import { Motion, animate, hit } from './motion.js';
import { drape } from './coat.js';
const V = THREE.Vector3;
export const J = { head: 0, chest: 1, pel: 2, shL: 3, shR: 4, elL: 5, elR: 6, haL: 7, haR: 8, hiL: 9, hiR: 10, knL: 11, knR: 12, ftL: 13, ftR: 14 };
export const UARM = 0.29, FARM = 0.27, THIGH = 0.44, SHIN = 0.44;

export function merge(parts) {
  const p = [], n = [], c = [], col = new THREE.Color();
  for (const [g0, color, m] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0.clone();
    if (m) g.applyMatrix4(m);
    p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array);
    col.set(color);
    for (let i = 0; i < g.attributes.position.count; i++) c.push(col.r, col.g, col.b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  return g;
}
export const at = (x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, rz = 0) => new THREE.Matrix4().compose(new V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)), new V(sx, sy, sz));
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const cyl = (a, b, h, s = 10) => new THREE.CylinderGeometry(a, b, h, s);

const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
export const GUNS = {
  pistol: merge([[box(0.032, 0.05, 0.2), '#262d33', at(0, 0.035, -0.09)], [box(0.03, 0.11, 0.05), '#14181c', at(0, -0.03, -0.01)], [box(0.012, 0.012, 0.03), '#e8472b', at(0, 0.066, -0.17)]]),
  smg: merge([[box(0.045, 0.08, 0.34), '#262d33', at(0, 0.03, -0.14)], [box(0.032, 0.2, 0.05), '#14181c', at(0, -0.09, -0.15)], [box(0.03, 0.1, 0.05), '#14181c', at(0, -0.04, 0.01)], [cyl(0.013, 0.013, 0.12), '#596670', at(0, 0.035, -0.36, 1, 1, 1, Math.PI / 2)], [box(0.03, 0.05, 0.18), '#3b454c', at(0, 0.02, 0.1)]]),
  shotgun: merge([[box(0.045, 0.07, 0.3), '#3b454c', at(0, 0.02, -0.08)], [cyl(0.02, 0.02, 0.5), '#1b2024', at(0, 0.045, -0.42, 1, 1, 1, Math.PI / 2)], [box(0.05, 0.045, 0.17), '#a5642f', at(0, 0.008, -0.38)], [box(0.04, 0.075, 0.24), '#a5642f', at(0, -0.01, 0.15)]]),
};
GUNS.silenced = merge([[GUNS.pistol, '#ffffff'], [cyl(0.021, 0.021, 0.17, 12), '#101418', at(0, 0.036, -0.275, 1, 1, 1, Math.PI / 2)], [cyl(0.0225, 0.0225, 0.02, 12), '#3b454c', at(0, 0.036, -0.2, 1, 1, 1, Math.PI / 2)]]);
GUNS.silenced.attributes.color.array.set(GUNS.pistol.attributes.color.array); // keep the pistol's own colours
GUNS.rifle = merge([[box(0.046, 0.075, 0.36), '#2e3430', at(0, 0.03, -0.12)], [box(0.05, 0.05, 0.26), '#4a4f3c', at(0, 0.035, -0.4)], [cyl(0.012, 0.012, 0.22), '#1b2024', at(0, 0.04, -0.63, 1, 1, 1, Math.PI / 2)], [box(0.034, 0.19, 0.065), '#1b2024', at(0, -0.09, -0.19, 1, 1, 1, 0.22)], [box(0.032, 0.1, 0.05), '#14181c', at(0, -0.04, 0.01)], [box(0.04, 0.08, 0.22), '#4a4f3c', at(0, 0.0, 0.17)], [box(0.02, 0.03, 0.2), '#14181c', at(0, 0.09, -0.12)]]); // what the army gave young Ivaan. It stands in for the machine pistol
GUNS.magnum = merge([[box(0.03, 0.045, 0.09), '#59636b', at(0, 0.036, 0)], [cyl(0.029, 0.029, 0.058, 12), '#39434b', at(0, 0.036, -0.062, 1, 1, 1, Math.PI / 2)], [box(0.024, 0.036, 0.2), '#8d979f', at(0, 0.046, -0.19)], [box(0.014, 0.014, 0.18), '#39434b', at(0, 0.02, -0.18)], [box(0.008, 0.016, 0.02), '#c8a05a', at(0, 0.07, -0.28)], [box(0.03, 0.115, 0.048), '#5e3024', at(0, -0.035, 0.02, 1, 1, 1, 0.16)]]);
GUNS.drum = merge([[box(0.05, 0.085, 0.36), '#c8a05a', at(0, 0.03, -0.14)], [cyl(0.085, 0.085, 0.06, 18), '#23292d', at(0, -0.075, -0.17, 1, 1, 1, 0, Math.PI / 2)], [cyl(0.02, 0.02, 0.066, 10), '#c8a05a', at(0, -0.075, -0.17, 1, 1, 1, 0, Math.PI / 2)], [cyl(0.02, 0.02, 0.24, 10), '#39434b', at(0, 0.04, -0.42, 1, 1, 1, Math.PI / 2)], [box(0.036, 0.1, 0.05), '#23292d', at(0, -0.06, -0.33, 1, 1, 1, 0.1)], [box(0.032, 0.1, 0.05), '#23292d', at(0, -0.04, 0.01)], [box(0.036, 0.07, 0.2), '#5e3024', at(0, 0.0, 0.15)]]); // Saint had it gilded
GUNS.flare = merge([[cyl(0.03, 0.026, 0.2, 12), '#7a5cff', at(0, 0.045, -0.13, 1, 1, 1, Math.PI / 2)], [cyl(0.034, 0.034, 0.03, 12), '#23292d', at(0, 0.045, -0.225, 1, 1, 1, Math.PI / 2)], [box(0.036, 0.05, 0.1), '#e3772f', at(0, 0.035, -0.01)], [box(0.03, 0.11, 0.046), '#e3772f', at(0, -0.035, 0.012, 1, 1, 1, 0.14)]]);
GUNS.marksman = merge([[box(0.044, 0.07, 0.34), '#2b3138', at(0, 0.02, -0.1)], [cyl(0.014, 0.014, 0.62), '#14181c', at(0, 0.045, -0.55, 1, 1, 1, Math.PI / 2)], [cyl(0.022, 0.022, 0.2, 12), '#14181c', at(0, 0.115, -0.08, 1, 1, 1, Math.PI / 2)], [box(0.012, 0.03, 0.02), '#ff2a3a', at(0, 0.09, -0.2)], [box(0.036, 0.1, 0.24), '#39434b', at(0, -0.01, 0.17)]]);
GUNS.dmr = merge([[box(0.046, 0.072, 0.36), '#2a3833', at(0, 0.02, -0.1)], [cyl(0.015, 0.015, 0.48), '#1a2224', at(0, 0.045, -0.48, 1, 1, 1, Math.PI / 2)], [cyl(0.024, 0.024, 0.24, 12), '#101618', at(0, 0.045, -0.82, 1, 1, 1, Math.PI / 2)], [cyl(0.022, 0.022, 0.22, 12), '#14181c', at(0, 0.115, -0.08, 1, 1, 1, Math.PI / 2)], [box(0.014, 0.026, 0.02), '#5fe0d3', at(0, 0.092, -0.2)], [box(0.036, 0.095, 0.24), '#32423c', at(0, -0.01, 0.17)]]);
const HANDLE = { magnum: 'pistol', flare: 'pistol', drum: 'smg', marksman: 'shotgun', dmr: 'shotgun' }; // which of the first three a gun is held like
export const muzzleLen = { magnum: 0.3, flare: 0.25, drum: 0.55, marksman: 0.88, dmr: 0.96, rifle: 0.74, silenced: 0.37, pistol: 0.2, smg: 0.43, shotgun: 0.67 };

const X = new V(), Y = new V(), Z = new V(), M = new THREE.Matrix4(), T = new V(), UP = new V(0, 1, 0);
function orient(m, y, xh) { // y axis along y, x axis close to xh
  Y.copy(y).normalize(); X.copy(xh).addScaledVector(Y, -xh.dot(Y));
  if (X.lengthSq() < 1e-6) X.set(1, 0, 0).addScaledVector(Y, -Y.x);
  X.normalize(); Z.crossVectors(X, Y); M.makeBasis(X, Y, Z); m.quaternion.setFromRotationMatrix(M);
}
const D = new V(), Hn = new V();
export function ik(a, tgt, l1, l2, hint, mid) {
  D.copy(tgt).sub(a); let d = D.length() || 1e-5; D.divideScalar(d);
  if (d > (l1 + l2) * 0.998) { d = (l1 + l2) * 0.998; tgt.copy(a).addScaledVector(D, d); }
  const x = (d * d + l1 * l1 - l2 * l2) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  Hn.copy(hint).addScaledVector(D, -hint.dot(D));
  if (Hn.lengthSq() < 1e-6) Hn.set(0, 1, 0).addScaledVector(D, -D.y);
  mid.copy(a).addScaledVector(D, x).addScaledVector(Hn.normalize(), h);
}
const LINKS = [[0, 1], [0, 3], [0, 4], [1, 3], [1, 4], [3, 4], [2, 9], [2, 10], [9, 10], [1, 2], [3, 9], [4, 10], [3, 10], [4, 9], [3, 5], [5, 7], [4, 6], [6, 8], [9, 11], [11, 13], [10, 12], [12, 14]];

export class Character {
  constructor(scene, look, weapon = 'pistol', k = 1) {
    this.k = k; this.look = look; this.pos = new V(); this.vel = new V(); this.yaw = 0;
    this.aim = new V(0, 0, -1); this.aimW = 0; this.flat = 0; this.flatDir = new V(0, 0, -1);
    this.a = new Motion(look); this.recoil = 0; this.crouch = 0; this.sway = 0; this.sit = 0;
    // parkour blends, all 0..1 except tilt (wall lean) and spin (roll angle)
    this.spr = this.air = this.vault = this.climb = this.tuck = this.tilt = this.spin = this.squash = this.vyAnim = 0; this.plant = new V(); this.wallV = new V(); this.coverN = new V(0, 0, 1); this.hide = ''; this.coverSide = 1; this.slideT = 0; this.exec = this.victim = null;
    this.moveT = 0; this.rel = 0; this.ads = this.alert = this.steady = this.shock = false; // progress of a vault or climb, progress of a reload, aiming down sights, in a fight, hard to stagger, stunned by an EMP
    this.Rh = new V(1, 0, 0); this.Rc = new V(1, 0, 0); this.Fh = new V(0, 0, -1); // hip and chest axes
    this.bendP = new V(); this.bendC = new V(); this.Uc = new V(0, 1, 0); this.gaze = new V(0, 0, -1); // extra tilt of the hips and ribs, which arches the spine; where the face points
    this.p = Array.from({ length: 15 }, () => new V());
    this.U = new V(0, 1, 0); this.F = new V(0, 0, -1); this.R = new V(1, 0, 0);
    this.muzzle = new V(); this.tailP = new V(); this.tailQ = new V(); this.rag = null;
    const G = this.group = new THREE.Group(), add = geo => { const o = new THREE.Mesh(geo, mat); o.castShadow = true; o.scale.setScalar(k); G.add(o); return o; };
    const body = makeBody(look, G, k); this.m = body.m; this.body = body.mesh;
    this.gun = add(GUNS.pistol); this.setWeapon(weapon);
    if (['cass', 'noir', 'phantom', 'ronin', 'viper', 'patient'].includes(look)) this.implant = { material: body.light }; // glows with the charge meter
    scene.add(G);
  }
  setWeapon(w) { this.weapon = HANDLE[w] || w; this.gun.visible = !!w; if (w) this.gun.geometry = GUNS[this.shape = w === 'pistol' && this.silenced ? 'silenced' : w === 'smg' && this.rifle ? 'rifle' : w]; }
  remove() { this.group.removeFromParent(); this.body.skeleton.dispose(); }

  animate(dt) { if (!this.rag) animate(this, dt); } // see motion.js
  hit(dir, pt, power) { if (!this.rag) hit(this, dir, pt, power); } // flinch from a bullet or blast

  hang() {
    const { p, m, k, R, U, F, Rh, Rc } = this;
    if (this.rag) {
      R.copy(p[J.shR]).sub(p[J.shL]).normalize(); U.copy(p[J.chest]).sub(p[J.pel]).normalize(); F.crossVectors(U, R).normalize(); Rh.copy(R); Rc.copy(R); this.Fh.copy(F); this.bendP.set(0, 0, 0); this.bendC.set(0, 0, 0);
    }
    const seg = (o, a, b, x) => { o.position.copy(a).add(b).multiplyScalar(0.5); orient(o, T.copy(a).sub(b), x); };
    const Uc = this.Uc.copy(p[J.chest]).sub(p[J.pel]).normalize().add(this.bendC).normalize(); m.torso.position.copy(p[J.chest]).addScaledVector(Uc, -0.18 * k); orient(m.torso, Uc, Rc);
    m.pel.position.copy(p[J.pel]); const hR = new V().copy(p[J.hiR]).sub(p[J.hiL]), Up = new V().copy(U).add(this.bendP).normalize(); orient(m.pel, Up, hR.lengthSq() > 1e-6 ? hR : R);
    m.waist.position.copy(p[J.pel]).addScaledVector(Up, 0.125 * k).add(T.copy(p[J.chest]).addScaledVector(Uc, -0.325 * k)).multiplyScalar(0.5); orient(m.waist, Up.add(Uc), hR.normalize().add(Rc));
    m.head.position.copy(p[J.head]);
    if (this.rag) orient(m.head, T.copy(p[J.head]).sub(p[J.chest]), R);
    else { // look along the aim, body tilt or not
      Z.copy(this.gaze).normalize().negate(); X.crossVectors(this.flat > 0.5 ? T.copy(UP) : T.copy(U).add(Uc), Z);
      if (X.lengthSq() < 1e-4) X.copy(R); X.normalize(); Y.crossVectors(Z, X); M.makeBasis(X, Y, Z); m.head.quaternion.setFromRotationMatrix(M);
    }
    for (const [o, i, j, s] of [[m.uaL, J.shL, J.elL, -1], [m.uaR, J.shR, J.elR, 1], [m.faL, J.elL, J.haL, -1], [m.faR, J.elR, J.haR, 1]]) seg(o, p[i], p[j], armTwist(D, T.copy(p[j]).sub(p[i]), s, Rc, Uc));
    seg(m.thL, p[J.hiL], p[J.knL], Rh); seg(m.thR, p[J.hiR], p[J.knR], Rh); seg(m.shL, p[J.knL], p[J.ftL], Rh); seg(m.shR, p[J.knR], p[J.ftR], Rh);
    if (m.tail) {
      if (this.rag || this.pose) this.tailP.copy(p[J.knL]).add(p[J.knR]).multiplyScalar(0.5);
      T.copy(p[J.pel]).addScaledVector(U, 0.07 * k); Y.copy(this.tailP).sub(T).normalize();
      m.tail.position.copy(T).addScaledVector(Y, 0.27 * k); orient(m.tail, Y.clone().negate(), Rh);
    }
    poseEnds(this, J);
    if (this.weapon) { // the handle sits in the palm, with the fingers around it
      const g = this.gun, h = m.hdR; X.set(1, 0, 0).applyQuaternion(h.quaternion); Y.set(0, 0, -1).applyQuaternion(h.quaternion); Z.set(0, 1, 0).applyQuaternion(h.quaternion); g.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z));
      g.position.set(-0.022, -0.043, -0.031).multiplyScalar(k).applyQuaternion(h.quaternion).add(p[J.haR]);
      this.muzzle.copy(g.position).addScaledVector(Z, -muzzleLen[this.shape] * k).addScaledVector(Y, 0.035);
    }
  }

  // Joint spheres used for bullet hits: [position, radius, isHead]
  hitTest(a, b) {
    const { p, k } = this; let best = null;
    const t = (c, r, head) => {
      const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l2 = dx * dx + dy * dy + dz * dz || 1e-9;
      const s = Math.max(0, Math.min(1, ((c.x - a.x) * dx + (c.y - a.y) * dy + (c.z - a.z) * dz) / l2));
      const ex = a.x + dx * s - c.x, ey = a.y + dy * s - c.y, ez = a.z + dz * s - c.z;
      if (ex * ex + ey * ey + ez * ez < r * r * k * k && (!best || s < best.s || head)) best = { s, head };
    };
    t(p[J.chest], 0.23); T.copy(p[J.chest]).lerp(p[J.pel], 0.5); t(T, 0.21); t(p[J.pel], 0.2);
    t(p[J.knL], 0.12); t(p[J.knR], 0.12); t(p[J.ftL], 0.1); t(p[J.ftR], 0.1); t(p[J.head], 0.155, true);
    return best;
  }

  ragdoll(impulse, hitY = 1.3) {
    const jv = this.a.jv, v = this.p.map((q, i) => new V().copy(jv ? jv[i] : this.vel).multiplyScalar(0.8).addScaledVector(impulse, 0.4 + 1.05 * Math.max(0, 1 - 1.4 * Math.abs(q.y - this.pos.y - hitY))));
    this.rag = { v, rest: LINKS.map(([a, b]) => this.p[a].distanceTo(this.p[b])), age: 0, near: null, old: this.p.map(q => q.clone()) };
    this.implant && (this.implant.material.color.setScalar(0.2));
  }
  stepRag(dt) {
    const g = this.rag; if (!g || dt <= 0 || g.age > 5) return;
    g.age += dt;
    const { p } = this, c = p[J.pel];
    if (!g.near || (g.nt -= dt) < 0) { g.nt = 0.25; g.near = solids.filter(b => !b.off && !b.glass && b.x0 < c.x + 2.5 && b.x1 > c.x - 2.5 && b.z0 < c.z + 2.5 && b.z1 > c.z - 2.5 && b.y0 < c.y + 2); }
    for (let i = 0; i < 15; i++) { g.v[i].y -= 13 * dt; g.old[i].copy(p[i]); p[i].addScaledVector(g.v[i], dt); }
    for (let n = 0; n < 7; n++) {
      LINKS.forEach(([a, b], i) => { D.copy(p[b]).sub(p[a]); const d = D.length() || 1e-5; D.multiplyScalar((d - g.rest[i]) / d * 0.5); p[a].add(D); p[b].sub(D); });
      const s = (a, b, min) => { D.copy(p[b]).sub(p[a]); const d = D.length() || 1e-5; if (d < min) { D.multiplyScalar((d - min) / d * 0.5); p[a].add(D); p[b].sub(D); } };
      s(0, 2, 0.6 * this.k); s(9, 13, 0.5); s(10, 14, 0.5); s(11, 12, 0.16); s(13, 14, 0.18); s(1, 11, 0.42); s(1, 12, 0.42);
      for (let i = 0; i < 15; i++) {
        const q = p[i], r = i === 0 ? 0.11 : i < 3 ? 0.13 : 0.07;
        for (const b of g.near) if (q.x > b.x0 - r && q.x < b.x1 + r && q.z > b.z0 - r && q.z < b.z1 + r && q.y > b.y0 - r && q.y < b.y1 + r) {
          const a = [q.x - b.x0 + r, b.x1 + r - q.x, q.z - b.z0 + r, b.z1 + r - q.z, b.y1 + r - q.y], m = Math.min(...a);
          if (m === a[4]) q.y = b.y1 + r; else if (m === a[0]) q.x = b.x0 - r; else if (m === a[1]) q.x = b.x1 + r; else if (m === a[2]) q.z = b.z0 - r; else q.z = b.z1 + r;
        }
        if (q.y < r) q.y = r;
      }
    }
    for (let i = 0; i < 15; i++) {
      const low = p[i].y < 0.16 || g.old[i].y - p[i].y < 1e-5;
      g.v[i].copy(p[i]).sub(g.old[i]).divideScalar(dt).multiplyScalar(Math.exp(-dt * (low ? 5 : 0.6))).clampLength(0, 14);
    }
    this.hang(); if (this.m.cf1L) drape(this, dt);
  }
}
