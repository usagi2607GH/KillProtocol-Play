// Turns the packed sculpts in bodies.js into skinned meshes, and poses the hands, feet and implant.
// The bones are the same body parts that Character.hang() already places, so animation code does not change.
import * as THREE from 'three';
import { soft } from './mood.js';
import { BONES, BIND, BODIES as SCULPTS } from './bodies.js';
import { GUESTS } from './guests.js';
const V = THREE.Vector3, BODIES = { ...SCULPTS, ...GUESTS };
// The people of Vesper are a big file that only level 2 needs, so it loads behind the menu. castReady says when they are here
export const castReady = import('./vespercast.js').then(m => { Object.assign(BODIES, m.VESPER); return castReady.done = true; }, () => { castReady.done = true; });
// A look can end in ~ and a turn of the colour wheel, from 0 to 1: the same person in other clothes and with other hair
export const hasLook = l => l.split('~')[0] in BODIES;
const tint = new THREE.Color(), hsl = {};
const skin = soft(new THREE.MeshLambertMaterial({ vertexColors: true }));
const glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const inverses = BIND.map(m => new THREE.Matrix4().fromArray(m).invert());
const cache = {}, PLAIN = BONES.findIndex(b => /^c[fsb]\d/.test(b)); // the bones of the long coat come last

function geometry(look) {
  if (cache[look]) return cache[look];
  const [who, turn] = look.split('~'), d = BODIES[who], s = atob(d.data), b = new Uint8Array(s.length), n = d.v; for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  const pos = new Float32Array(new Int16Array(b.buffer, 0, n * 3)).map(v => v / 32767 * 2.2), col = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) col[i] = (b[n * 9 + i] / 255) ** 2.2;
  const g = new THREE.BufferGeometry(), idx = n * 20 + (n * 20) % 2, tri = new Uint16Array(b.buffer, idx, d.i);
  if (turn) { const keep = new Uint8Array(n); for (let i = d.glow; i < d.i; i++) { const v = tri[i]; if (pos[v * 3 + 1] > 1.55) keep[v] = 1; } for (let i = 0; i < n; i++) if (!keep[i]) { tint.fromArray(col, i * 3).getHSL(hsl); if (hsl.s > 0.62 && hsl.l > 0.04) tint.setHSL((hsl.h + +turn) % 1, hsl.s * 0.85, hsl.l).toArray(col, i * 3); } } // strong colours only, so skin stays skin and glowing eyes stay red
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(b.buffer, n * 6, n * 3), 3, true));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(b.slice(n * 12, n * 16), 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(b.slice(n * 16, n * 20), 4, true));
  g.setIndex(new THREE.BufferAttribute(tri, 1));
  g.addGroup(0, d.glow, 0); if (d.glow < d.i) g.addGroup(d.glow, d.i - d.glow, 1);
  return cache[look] = g;
}

// Adds the body to a group. Returns the bones by name (head, torso, pel, uaL ... tail) and the mesh.
const LEADS = new Set(['cass', 'noir', 'phantom', 'ronin', 'viper', 'youngcass', 'patient']);
const COATS = new Set(['cass', 'noir', 'ronin']);
export function makeBody(look, group, k = 1) {
  const own = LEADS.has(look) ? glow.clone() : glow; // the implant light changes with the charge meter
  const mesh = new THREE.SkinnedMesh(geometry(look), [skin, own]), m = {};
  const names = COATS.has(look) ? BONES : BONES.slice(0, PLAIN); // only Ivaan, Noir and Ronin wear the 6-strip long coat
  const bones = names.map(name => { const o = m[name] = new THREE.Bone(); o.name = name; o.scale.setScalar(k); group.add(o); return o; });
  mesh.bind(new THREE.Skeleton(bones, inverses.slice(0, bones.length)), new THREE.Matrix4());
  mesh.castShadow = true; mesh.boundingSphere = new THREE.Sphere(new V(), 1.5 * k); group.add(mesh);
  return { m, mesh, light: own };
}

// Turns the left arm to char, t from 0 to 1. Only for a look that one person wears, because the geometry is shared.
const ARM = new Set(['uaL', 'faL', 'twL', 'hdL', 'fiL', 'fjL'].map(b => BONES.indexOf(b)));
export function scorch(mesh, t) {
  const g = mesh.geometry, c = g.attributes.color, J = g.attributes.skinIndex, W = g.attributes.skinWeight, u = g.userData;
  if (!u.arm) { u.base = c.array.slice(); u.arm = []; for (let i = 0; i < c.count; i++) { let w = 0; for (let j = 0; j < 4; j++) if (ARM.has(J.array[i * 4 + j])) w += W.array[i * 4 + j] / 255; if (w > 0.15) u.arm.push([i, Math.min(1, w * 1.2)]); } }
  for (const [i, w] of u.arm) { const n = 0.035 + 0.05 * ((i * 7919 % 13) / 13), k = t * w; for (let j = 0; j < 3; j++) c.array[i * 3 + j] = u.base[i * 3 + j] * (1 - k) + n * k; } c.needsUpdate = true;
}

const UP = new V(0, 1, 0), X = new V(), Y = new V(), Z = new V(), M = new THREE.Matrix4();
function face(o, at, y, xh) {
  Y.copy(y).normalize(); X.copy(xh).addScaledVector(Y, -xh.dot(Y));
  if (X.lengthSq() < 1e-6) X.set(1, 0, 0).addScaledVector(Y, -Y.x);
  X.normalize(); Z.crossVectors(X, Y); o.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z)); o.position.copy(at);
}
const a = new V(), b = new V(), Q = new THREE.Quaternion(), AXIS = new V(0, 0, 1);
const KNUCKLE = new V(0.017, -0.078, 0), FINGER = new V(-0.0123, -0.0338, 0); // from sculpt/rig.py: wrist to knuckles, knuckles to the next joint
// Which way the back of a hand (or the outside of an arm) faces, given where the arm points: outward when it hangs or reaches ahead,
// up when it is held out to the side, forward when it crosses the body. s is -1 for the left. The result suits face(), which wants the x axis.
export function armTwist(out, dir, s, R, U) {
  const q = dir.dot(R) * s / (dir.length() || 1); out.copy(R).multiplyScalar(s * (1 - Math.abs(q)));
  if (q > 0) out.addScaledVector(U, q); else out.addScaledVector(X.crossVectors(U, R), -q); return out.multiplyScalar(s);
}
// Call at the end of hang(). Hands line up with the gun when armed; feet stay level on the ground and point down when lifted.
export function poseEnds(c, J) {
  const { p, m, k, U, pos } = c, R = c.Rc, armed = c.weapon && !c.rag;
  for (const s of ['L', 'R']) {
    const el = p[J['el' + s]], ha = p[J['ha' + s]], kn = p[J['kn' + s]], ft = p[J['ft' + s]];
    const i = s === 'L' ? 0 : 1, side = i ? 1 : -1, hd = m['hd' + s], curl = c.rag ? 0 : c.a.curl[i], flat = c.rag ? 0 : c.a.palm[i];
    a.copy(el).sub(ha).normalize();
    // the left hand only holds the gun while it is close to the right one
    const grip = armed ? (s === 'R' ? 1 : Math.max(0, 1 - Math.max(0, p[J.haL].distanceTo(p[J.haR]) / k - 0.34) * 8)) : 0;
    if (grip) a.lerp(b.copy(c.gunDir).negate(), i ? 1 : grip * 0.85).normalize();
    if (flat) a.lerp(b.copy(c.Fh).multiplyScalar(-1).addScaledVector(UP, 0.12), flat).normalize(); // palm on a ledge or the floor
    armTwist(b, Y.copy(a).negate(), side, R, c.Uc); if (flat) b.lerp(Z.copy(UP).multiplyScalar(side), flat);
    if (grip && Math.abs(a.y) < 0.9) b.lerp(Z.crossVectors(UP, a).normalize(), grip * c.aimW); // the gun stays level while aiming
    face(hd, ha, a, b.clone());
    // fingers: -1 is spread open, 0 relaxed, 1 a closed fist
    const f1 = m['fi' + s], f2 = m['fj' + s], c1 = curl > 0 ? curl * 0.96 : curl * 0.36, c2 = curl > 0 ? curl * 1.1 : curl * 0.62;
    f1.position.set(KNUCKLE.x * side, KNUCKLE.y, 0).multiplyScalar(k).applyQuaternion(hd.quaternion).add(ha); f1.quaternion.copy(hd.quaternion).multiply(Q.setFromAxisAngle(AXIS, -c1 * side));
    f2.position.set(FINGER.x * side, FINGER.y, 0).multiplyScalar(k).applyQuaternion(f1.quaternion).add(f1.position); f2.quaternion.copy(f1.quaternion).multiply(Q.setFromAxisAngle(AXIS, -c2 * side));
    a.copy(kn).sub(ft).normalize();
    if (!c.rag) { const lift = c.air + c.vault + c.climb + c.tuck; a.lerp(b.set(0, 1, 0).addScaledVector(c.Fh, Math.tan(Math.min(1.1, Math.max(-0.5, c.a.toe[s === 'L' ? 0 : 1])))).normalize(), 1 - 0.75 * Math.min(1, lift)); }
    face(m['ft' + s], ft, a, c.rag ? c.Rh : b.copy(c.Rh).addScaledVector(c.Fh, (s === 'L' ? 1 : -1) * c.a.out));
  }
  // the joints between the main parts
  const { Uc } = c, chest = p[J.chest], neck = m.neck;
  Y.set(0, 1, 0).applyQuaternion(m.head.quaternion); X.set(1, 0, 0).applyQuaternion(m.head.quaternion).add(R); b.copy(X);
  a.copy(chest).addScaledVector(Uc, 0.125 * k).add(Z.copy(p[J.head]).addScaledVector(Y, -0.125 * k)).multiplyScalar(0.5); face(neck, a.clone(), Y.add(Uc).add(Z.copy(p[J.head]).sub(chest).normalize()).clone(), b);
  for (const s of ['L', 'R']) {
    const sh = p[J['sh' + s]], el = p[J['el' + s]], ha = p[J['ha' + s]], foot = m['ft' + s];
    b.copy(chest).addScaledVector(R, (s === 'L' ? -0.03 : 0.03) * k).addScaledVector(Uc, -0.02 * k); a.copy(sh).sub(b); face(m['cl' + s], b.add(sh).multiplyScalar(0.5), a, Uc);
    b.set(1, 0, 0).applyQuaternion(m['hd' + s].quaternion).add(R); a.copy(el).sub(ha); face(m['tw' + s], ha.clone().addScaledVector(a, 0.25), a, b);
    // toes stay on the floor while the heel lifts
    a.set(s === 'L' ? -0.003 : 0.003, -0.0605, -0.089).multiplyScalar(k).applyQuaternion(foot.quaternion).add(foot.position); const flat = c.rag ? 0 : Math.min(1, Math.max(0, 1.6 - (a.y - pos.y) / (0.05 * k))) * (1 - Math.min(1, c.air + c.tuck + c.vault));
    b.set(1, 0, 0).applyQuaternion(foot.quaternion); face(m['to' + s], a, Y.set(0, 1, 0).applyQuaternion(foot.quaternion).lerp(Z.set(0, 1, 0), flat * 0.85).clone(), b);
  }
  // lower half of the coat tail
  Y.set(0, -1, 0).applyQuaternion(m.tail.quaternion); a.copy(m.tail.position).addScaledVector(Y, 0.09 * k); if (c.rag || c.pose) b.copy(Y); else b.copy(c.tailQ).sub(a).normalize().addScaledVector(Y, 0.35).normalize();
  a.addScaledVector(b, 0.12 * k); face(m.tail2, a, b.negate(), c.Rh);
  c.body.boundingSphere.center.copy(p[J.pel]);
}
