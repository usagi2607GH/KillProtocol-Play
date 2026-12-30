// Particles, tracers, bullet marks, flashes and rain. All pooled.
import * as THREE from 'three';
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), UP = new THREE.Vector3(0, 0, 1), C = new THREE.Color(), E = new THREE.Euler();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const NP = 500, NT = 160, ND = 160, NR = 640;
let pm, tm, dm, rain, flash, light, parts = [], pi = 0, di = 0, lightT = 0, rings = [];
export function initFx(scene) {
  pm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), NP);
  tm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), NT);
  dm = new THREE.InstancedMesh(new THREE.CircleGeometry(0.045, 7), new THREE.MeshBasicMaterial({ color: '#12191c', polygonOffset: true, polygonOffsetFactor: -2 }), ND);
  for (const [m, n] of [[pm, NP], [tm, NT], [dm, ND]]) { m.frustumCulled = false; for (let i = 0; i < n; i++) { m.setMatrixAt(i, ZERO); if (m !== dm) m.setColorAt(i, C.set('#fff')); } scene.add(m); }
  for (let i = 0; i < NP; i++) parts.push({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Vector3(), s: 1, g: 9, max: 1 });
  flash = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: '#fff0b8' })); flash.visible = false; scene.add(flash);
  light = new THREE.PointLight('#ffd28a', 0, 14, 1.6); scene.add(light);
  const g = new THREE.BufferGeometry(), a = new Float32Array(NR * 6); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#b9dce6', transparent: true, opacity: 0.5 })); rain.frustumCulled = false; scene.add(rain);
  rain.visible = false;
  for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 56), new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false })); r.rotation.x = -Math.PI / 2; r.visible = false; scene.add(r); rings.push({ m: r, t: 1, R: 1 }); }
}
let wet = null, along = false; // [x from, x to, z from, z to, lowest point]. along: the rain goes with the camera instead, wherever it is
export function setRain(zones, follow = false) { wet = zones; along = follow; if (wet) rain.userData.d = Array.from({ length: NR }, (_, i) => { const q = wet[i % wet.length]; return [q[0] + Math.random() * (q[1] - q[0]), Math.random() * 11, q[2] + Math.random() * (q[3] - q[2]), q[4]]; }); }
export function spray(p, dir, n, color, { speed = 4, spread = 1, size = 0.035, life = 0.6, g = 9 } = {}) {
  for (let i = 0; i < n; i++) {
    const k = pi++ % NP, q = parts[k]; q.p.copy(p); q.v.set(dir.x + (Math.random() - 0.5) * 2 * spread, dir.y + (Math.random() - 0.5) * 2 * spread, dir.z + (Math.random() - 0.5) * 2 * spread).multiplyScalar(speed * (0.4 + Math.random() * 0.8));
    q.r.set(Math.random() * 9, Math.random() * 9, Math.random() * 9); q.s = size * (0.6 + Math.random() * 0.9); q.max = q.life = life * (0.6 + Math.random() * 0.8); q.g = g; pm.setColorAt(k, C.set(color));
  }
  pm.instanceColor.needsUpdate = true;
}
const onBox = []; // what each mark is on, so it goes when that opens, slides away or breaks
export function mark(p, ax, s, box) {
  const n = new THREE.Vector3(ax === 0 ? s : 0, ax === 1 ? s : 0, ax === 2 ? s : 0);
  Q.setFromUnitVectors(UP, n); M.compose(P.copy(p).addScaledVector(n, 0.012), Q, S.setScalar(0.7 + Math.random() * 0.6)); onBox[di % ND] = box && { box, y: box.y0 }; dm.setMatrixAt(di++ % ND, M); dm.instanceMatrix.needsUpdate = true;
}
export function clearMarks() { onBox.length = 0; for (let i = 0; i < ND; i++) dm.setMatrixAt(i, ZERO); dm.instanceMatrix.needsUpdate = true; }
export function muzzle(p, d, big = 1) { flash.visible = true; flash.position.copy(p).addScaledVector(d, 0.12 * big); flash.scale.set(0.07 * big, 0.07 * big, 0.22 * big); flash.quaternion.setFromUnitVectors(UP, d); flash.rotateZ(Math.random() * 3); light.position.copy(p); light.color.set('#ffd28a'); light.intensity = 8 * big; lightT = 0.05; }
export function blast(p, r) {
  light.position.copy(p); light.position.y += 0.6; light.color.set('#ff9a4a'); light.intensity = 70; lightT = 0.16; const up = new THREE.Vector3(0, 0.7, 0);
  spray(p, up, 46, '#ffd9a0', { speed: 9, size: 0.12, life: 0.45, g: 2 }); spray(p, up, 36, '#e8472b', { speed: 7, size: 0.16, life: 0.6, g: 3 }); spray(p, up, 26, '#38474d', { speed: 5, size: 0.13, life: 1.3 }); ring(p, r, '#ffd9a0');
}
export function ring(p, R, color) { const r = rings.sort((a, b) => b.t - a.t)[0]; r.t = 0; r.R = R; r.m.position.copy(p); r.m.position.y += 0.15; r.m.material.color.set(color); r.m.visible = true; }
export function updateFx(wdt, rdt, bullets, eye, slow) {
  for (let i = 0; i < NP; i++) {
    const q = parts[i]; if (q.life <= 0) { if (q.life > -1) { pm.setMatrixAt(i, ZERO); q.life = -2; } continue; }
    q.life -= wdt; q.v.y -= q.g * wdt; q.p.addScaledVector(q.v, wdt); if (q.p.y < 0.02) { q.p.y = 0.02; q.v.y *= -0.3; q.v.x *= 0.6; q.v.z *= 0.6; }
    q.r.x += wdt * 7; q.r.y += wdt * 5; Q.setFromEuler(E.set(q.r.x, q.r.y, q.r.z)); M.compose(q.p, Q, S.setScalar(q.s * Math.min(1, q.life / q.max * 2 + 0.02))); pm.setMatrixAt(i, M);
  }
  pm.instanceMatrix.needsUpdate = true;
  onBox.forEach((q, i) => { if (q && (q.box.off || Math.abs(q.box.y0 - q.y) > 0.01)) { onBox[i] = null; dm.setMatrixAt(i, ZERO); dm.instanceMatrix.needsUpdate = true; } });
  for (let i = 0; i < NT; i++) {
    const b = bullets[i]; if (!b) { tm.setMatrixAt(i, ZERO); continue; }
    const l = Math.min(b.dist + 0.05, (b.mine ? 1.5 : 0.8) * (slow ? 1.5 : 1)); Q.setFromUnitVectors(UP, b.d); M.compose(P.copy(b.p).addScaledVector(b.d, -l / 2), Q, S.set(b.mine ? 0.02 : 0.036, b.mine ? 0.02 : 0.036, l)); tm.setMatrixAt(i, M); tm.setColorAt(i, C.set(b.mine ? '#fff6d8' : '#ff6a3d'));
  }
  tm.instanceMatrix.needsUpdate = true; tm.instanceColor.needsUpdate = true;
  lightT -= Math.max(wdt, rdt * 0.4); if (lightT <= 0) { light.intensity = 0; flash.visible = false; } 
  for (const r of rings) if (r.t < 1) { r.t += rdt * 2.4; const s = r.R * (1 - (1 - Math.min(1, r.t)) ** 3); r.m.scale.set(s, s, 1); r.m.material.opacity = Math.max(0, 1 - r.t); if (r.t >= 1) r.m.visible = false; }
  rain.visible = !!wet && (along || eye.z > wet[0][2] - 34);
  if (rain.visible) { const a = rain.geometry.attributes.position.array, len = slow ? 0.12 : 0.42, d = rain.userData.d, near = (v, e, w) => e + ((v - e) % w + w * 1.5) % w - w / 2; for (let i = 0; i < d.length; i++) { const q = d[i], o = i * 6; q[1] -= wdt * 13; if (q[1] < 0) q[1] = 11; if (along) { const x = near(q[0], eye.x, 18), y = near(q[1], eye.y, 11), z = near(q[2] * 1.2, eye.z, 20); a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = x + 0.02; a[o + 4] = y + len; a[o + 5] = z; } else { const y = q[3] + q[1]; a[o] = q[0]; a[o + 1] = y; a[o + 2] = q[2]; a[o + 3] = q[0] + 0.02; a[o + 4] = y + len; a[o + 5] = q[2]; } } rain.geometry.attributes.position.needsUpdate = true; }
}
