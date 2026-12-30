// The opening of Mission 1: the same night, Lindqvist's tower, the ride up the cable, and the leap onto the balcony, where play begins.
// It only moves the camera, the player's body and the trolley. Nothing in the level runs meanwhile, so a skipped intro and a watched one start the same game.
import * as THREE from 'three';
import { refs, L, updateLevel } from './level.js';
import { ZIP } from './tower.js';
import { setRain, spray, updateFx } from './fx.js';
import { play, hush, sound } from './audio.js';
import { $, show, say, hushed } from './ui.js';
const V = THREE.Vector3, PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ramp = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export const INTRO = {
  roof: 4.6, target: 3.8, ride: 4.2, leap: 0.8, roll: 0.55, settle: 0.7, // seconds: each part, in order
  reach: 3.3, // when the player takes hold of the trolley on the roof
  guard: 0.5, // a press in the first moments is the one that started the level, not a skip
  fade: 0.22, // to black when it is skipped
};
const HANG = 2.28, LONG = ZIP.b.z - ZIP.a.z, END = new V(0, 0, -0.6), LAND = new V(0.2, 0, 1), GO = 0.039, FROM = 0.72; // how far the feet hang below the cable. Where play begins, where the leap lands, and where on the cable the ride ends and is first seen

export function makeIntro({ P, cam, mission, foes, light, gameCam, done }) {
  const I = { on: false, told: false }, tA = new V(), tB = new V(), at = new V(), look = new V(), q0 = new THREE.Quaternion(), hop = new V();
  let zip = null, t = 0, shot = -1, black = 0, leaving = false, doc = null, said = new Set();
  const once = (k, when, f) => { if (t >= when && !said.has(k)) { said.add(k); f(); } };
  const words = (small, big) => { $('introsmall').textContent = small; $('introbig').textContent = big; }, tell = on => $('introwords').classList.toggle('in', on);
  const aim = (fov, roll = 0) => { const f = cam.aspect < 1.5 ? fov * 1.12 : fov; cam.position.copy(at); cam.fov = f; cam.updateProjectionMatrix(); cam.lookAt(look); if (roll) cam.rotateZ(roll); };
  const trolley = k => { tA.copy(ZIP.a).lerp(ZIP.b, k); tA.y -= 0.9 * Math.sin(PI * k); refs.cable(tA); refs.trolley.position.copy(tA).y -= 0.3; };
  const hangFrom = (c, dt) => { c.mode = 'move'; c.moveKind = 'climb'; c.moveT = 0.3; c.plant.copy(refs.trolley.position); c.plant.y -= 0.06; c.yaw = 0; c.vel.set(0, 0, -0.4); c.animate(dt); };
  const place = rain => { const s = mission().sound; s.rain = rain; s.wind = rain; s.city = rain; s.hum = rain < 0.5 ? 0.15 : 0; s.siren = 0; };

  const SHOTS = [
    { for: INTRO.roof, set() { words('Mission 1', 'Before Sunrise'); setRain(L.rain, true); place(1); const c = P.ch; c.group.visible = true; c.pos.set(2.8, -7, 44.4); c.yaw = c.a.face = 0; c.mode = 'run'; trolley(0.985); }, step(u, dt) {
      const c = P.ch, h = clamp((u - INTRO.reach) / 0.35, 0, 1), go = Math.max(0, u - INTRO.reach - 0.35); tell(u > 0.9 && u < INTRO.roof - 0.5);
      once('grab', INTRO.reach, () => play('cloth')); once('pull', INTRO.reach + 0.35, () => { play('clang', 0.4); zip = play('zip', 0.7); });
      trolley(0.985 - 2.6 * go * go / LONG); if (h > 0) { tB.copy(tA); tB.y -= HANG; tB.z += 0.1; c.pos.lerpVectors(hop.set(2.8, -7, 44.4), tB, h * h * (3 - 2 * h)); hangFrom(c, dt); } else { c.vel.set(0, 0, 0); c.animate(dt); }
      once('wren', 0.7, () => say('Wren', 'Lindqvist\'s research is in the office. Get the key, find the files, and get out. This is a live mission, Ivaan. No simulation.', 4.2));
      const k = u / INTRO.roof; at.set(mix(1.1, 1.7, k), mix(-6.45, -5.9, k), mix(48.3, 47.3, k)); look.set(mix(0.6, 1.2, k), mix(-0.9, 0.2, k), 20); aim(54);
    } },
    { for: INTRO.target, set() { words('Research, floor 66', 'Dr. Lindqvist'); setRain(null); place(0.06); doc = mission().doc.f; doc.ch.yaw = doc.ch.a.face = 0; P.ch.group.visible = false; P.ch.pos.set(0, 10, -50); /* the shadows are those of the player's storey */ }, step(u, dt) {
      once('ivaan', 0.2, () => say('Ivaan', 'And if he is changed?', 1.4)); once('wren2', 1.7, () => say('Wren', 'Then do not let him touch you. His blood carries the drug.', 2.4)); tell(u > 0.7 && u < INTRO.target - 0.3); const c = doc.ch; c.vel.set(0, 0, 0); c.yaw = mix(0, PI, ramp(1.1, 2.3, u)); c.aim.set(-Math.sin(c.yaw), 0, -Math.cos(c.yaw)); c.animate(dt);
      const k = u / INTRO.target; at.set(mix(-1.5, -0.9, k), mix(11.75, 11.6, k), mix(-50.4, -52.6, k)); look.set(0.1, 11.35, -58.9); aim(36);
    } },
    { for: INTRO.ride, set() { homeDoc(); setRain(L.rain, true); place(1); P.ch.group.visible = true; P.ch.a.face = 0; zip = play('zip', 1); }, step(u, dt) {
      const k = u / INTRO.ride, c = P.ch; trolley(mix(FROM, GO, (9 * k - 2 * k * k) / 7)); c.pos.copy(tA); c.pos.y -= HANG; c.pos.z += 0.1; hangFrom(c, dt); follow(k);
    } },
    { for: INTRO.leap, set() { hop.copy(P.ch.pos); play('swing', 0.8); play('cloth'); }, step(u, dt) {
      const T = INTRO.leap, g = 13, c = P.ch, k = u / T, vy = (0.5 * g * T * T - hop.y) / T; trolley(GO * (1 - ramp(0, 0.7, u))); c.pos.lerpVectors(hop, LAND, k); c.pos.y = Math.max(0, hop.y + vy * u - 0.5 * g * u * u);
      c.mode = 'fall'; c.vel.set((LAND.x - hop.x) / T, 0, (LAND.z - hop.z) / T); c.vyAnim = vy - g * u; c.yaw = Math.atan2(-c.vel.x, -c.vel.z); c.animate(dt); follow(1, ramp(0, 0.7, u)); settle(u, dt);
    } },
    { for: INTRO.roll, set() { play('land', 1); setRain(L.rain); spray(LAND, { x: 0, y: 0.5, z: -0.4 }, 14, '#b9dce6', { speed: 2.4, size: 0.025, life: 0.4 }); }, step(u, dt) {
      const k = u / INTRO.roll, c = P.ch; c.mode = 'roll'; c.vyAnim = 0; c.spin = 2 * PI * k; c.pos.lerpVectors(LAND, END, k); c.yaw = 0; c.vel.set((END.x - LAND.x) / INTRO.roll, 0, (END.z - LAND.z) / INTRO.roll); c.animate(dt); follow(1, 1); settle(INTRO.leap + u, dt);
    } },
    { for: INTRO.settle, set() { P.ch.setWeapon(P.w); play('cloth', 0.6); $('intro').classList.remove('in'); }, step(u, dt) {
      const c = P.ch; c.mode = 'run'; c.spin = 0; c.pos.copy(END); c.vel.multiplyScalar(Math.exp(-dt * 12)); c.animate(dt); follow(1, 1); settle(INTRO.leap + INTRO.roll + u, dt);
    } },
  ];
  // the camera on the ride: behind the player, first high and then low, with the tower growing ahead
  function follow(k, up = 0) { // up: over the railing, so the landing stays in sight
    const c = P.ch.pos, e = ramp(0, 1, k); at.set(c.x + mix(1.9, 1.1, e), c.y + mix(2.5, 1.75, e), c.z + mix(4.6, 3.6, e)); at.y = mix(at.y, 2.75, up); at.z -= 0.7 * up; look.set(mix(c.x, c.x * 0.6, e), mix(c.y + mix(1.3, 1.6, e), 0.7, up), c.z - mix(9, 6, e) + 3 * up); aim(mix(64, 60, e), 0.05 * Math.sin(k * PI * 2) * (1 - e));
  }
  function settle(u, dt) { // hands over to the game's own camera without a cut
    const w = ramp(0.1, INTRO.leap + INTRO.roll + INTRO.settle - 0.05, u), p = tB.copy(cam.position), f = cam.fov; q0.copy(cam.quaternion); gameCam(dt); cam.position.lerp(p, 1 - w); cam.quaternion.slerp(q0, 1 - w); cam.fov = mix(f, cam.fov, w); cam.updateProjectionMatrix(); P.ch.group.visible = true;
  }
  function homeDoc() { if (!doc) return; doc.ch.yaw = doc.ch.a.face = PI; doc.ch.animate(0.01); doc = null; }
  function next() { if (shot === 0) hush(zip); const w = $('introwords'); w.style.transition = 'none'; tell(false); void w.offsetWidth; w.style.transition = ''; /* no words left over from the shot before */ shot++; SHOTS[shot].set(); t = 0; said.clear(); }

  I.start = () => { // the level has just been loaded
    Object.assign(I, { on: true }); shot = -1; black = 0; leaving = false; doc = null; P.ch.setWeapon(null); P.ch.aimW = 0; P.ch.aim.set(0, 0, -1); P.ch.vyAnim = 0; sound.heat = 0; sound.scene = 'mission';
    show('intro', true); $('intro').classList.add('in'); $('introblack').style.opacity = 1; next(); SHOTS[0].step(0, 0.016); light(cam.position);
  };
  I.age = 0;
  I.skip = () => { if (I.on && I.age > INTRO.guard && !leaving) leaving = true; };
  I.step = (dt, clock) => {
    I.age += dt; t += dt; if (t >= SHOTS[shot].for) { const over = t - SHOTS[shot].for; if (shot === SHOTS.length - 1) { finish(); return; } next(); t = over; SHOTS[shot].step(t, dt); light(cam.position); } else SHOTS[shot].step(t, dt);
    if (leaving) { black += dt / INTRO.fade; if (black >= 1) { finish(true); return; } } $('introblack').style.opacity = leaving ? black : 1 - ramp(0, 1, I.age);
    if (shot > 1) for (const f of foes()) if (f.type !== 'lind' && f.ch.pos.y < 2 && f.ch.pos.z > -26) f.ch.animate(dt); // seen through the glass
    updateLevel(dt, clock); updateFx(dt, dt, [], cam.position, false);
  };
  function finish(cut) { // the same place and state, watched or skipped
    const c = P.ch; I.stop(); if (cut) { c.pos.copy(END); c.setWeapon(P.w); c.a.state = ''; c.a.draw = 0; c.a.gun = c.weapon; } c.mode = 'run'; c.moveT = c.spin = c.vyAnim = 0; c.vel.set(0, 0, 0); c.yaw = c.a.face = P.yaw; if (cut) for (let i = 0; i < 30; i++) c.animate(1 / 60);
    trolley(0); c.group.visible = true; P.mode = 'run'; P.vy = 0; done(); if (cut) { gameCam(0.5); light(cam.position); const b = $('introblack'); show('intro', true); b.style.opacity = 1; b.classList.add('off'); setTimeout(() => { if (!$('intro').classList.contains('in')) show('intro', false); b.classList.remove('off'); }, 380); }
  }
  I.stop = () => { hush(zip); zip = null; homeDoc(); I.on = false; I.age = 0; hushed(); setRain(L.rain); tell(false); $('intro').classList.remove('in'); show('intro', false); };
  return I;
}
