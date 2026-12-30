// The two short films of the prologue: the drive to the training simulation, and the recovery after the collapse. They work like the one in intro.js: they move the camera and a few bodies,
// nothing in the level runs meanwhile, and a skipped one and a watched one leave the same game behind.
import * as THREE from 'three';
import { refs, L, updateLevel } from './level.js';
import { START, TRUCK } from './flats.js';
import { ACTS } from './acts.js';
import { clip } from './clips.js';
import { Character } from './character.js';
import { setRain, updateFx, spray } from './fx.js';
import { play, sound } from './audio.js';
import { $, show, say, hushed, fade } from './ui.js';
const V = THREE.Vector3, PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ramp = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const GUARD = 0.5, FADE = 0.22; // seconds: a press in the first moments started the film and does not skip it, and how long the cut to black takes
const REACH = clip([{ t: 0, sp: [10, 0, 0], aL: [20, 6, 0, 60], aR: [10, 6, 0, 20], cu: [0.1, 0.1] }, { t: 1, sp: [16, 0, 0], aL: [96, 0, 0, 8], aR: [14, 6, 0, 20], cu: [0.05, 0.1] }]);
const NIGHT = { fog: '#16242f', near: 14, far: 90, sky: '#9db9cf', gnd: '#33424e', hemi: 1.9, sun: 1.3, sunC: '#a9c6df' };

function makeBadge(scene) { // a hospital pass, held in both hands
  const card = new THREE.Group(), m = (w, h, d, c, y = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: c })); b.position.y = y; card.add(b); }; m(0.075, 0.105, 0.004, '#e9e4d6'); m(0.075, 0.022, 0.006, '#4f8f8a', 0.041); m(0.03, 0.036, 0.006, '#8b6f5a', 0.004); m(0.05, 0.006, 0.006, '#5a5a56', -0.028); m(0.04, 0.005, 0.006, '#8a8a84', -0.04); card.visible = false; scene.add(card);
  return { card, hold(c, on = true) { card.visible = on; if (!on) return; const h = c.m; card.position.copy(h.hdL.position).add(h.hdR.position).multiplyScalar(0.5); card.position.y += 0.045; card.position.z += 0.02; card.rotation.set(-0.9, 0, 0); } };
}

function reel({ P, cam, mission, light, scene }, shots, o) { // shots: { for, set(), step(u, dt) }. o: { start(), end(cut) }
  const I = { on: false, age: 0 }, at = new V(), look = new V(); let t = 0, shot = -1, black = 0, leaving = false, said = new Set(), cast = [];
  const k = {
    once: (id, when, f) => { if (t >= when && !said.has(id)) { said.add(id); f(); } },
    line: (when, who, text, secs) => k.once(who + when, when, () => say(who, text, secs)),
    words: (small, big) => { $('introsmall').textContent = small; $('introbig').textContent = big; }, tell: on => $('introwords').classList.toggle('in', on),
    aim: (fov, a, b, roll = 0) => { at.set(...a); look.set(...b); cam.position.copy(at); cam.fov = cam.aspect < 1.5 ? fov * 1.12 : fov; cam.updateProjectionMatrix(); cam.lookAt(look); if (roll) cam.rotateZ(roll); },
    actor: (who, x, y, z, yaw, set = {}) => { const c = new Character(scene, who, null); c.pos.set(x, y, z); c.yaw = c.a.face = yaw; c.aim.set(-Math.sin(yaw), 0, -Math.cos(yaw)); Object.assign(c, set); c.animate(0.01); cast.push(c); return c; },
    drop: () => { for (const c of cast) c.remove(); cast = []; }, sounds: s => Object.assign(mission().sound, { rain: 0, wind: 0, city: 0, hum: 0, siren: 0, fire: 0 }, s), dark: v => { $('introblack').style.opacity = v; },
  };
  const next = () => { const w = $('introwords'); w.style.transition = 'none'; k.tell(false); void w.offsetWidth; w.style.transition = ''; k.drop(); shot++; t = 0; said.clear(); shots[shot].set(k); };
  I.start = () => { I.on = true; I.age = 0; shot = -1; black = 0; leaving = false; fade(0); hushed(); P.ch.setWeapon(null); P.ch.aimW = 0; P.ch.vyAnim = 0; sound.heat = 0; o.start?.(k); show('intro', true); $('intro').classList.add('in'); k.dark(1); next(); shots[0].step(0, 0.016, k); light(cam.position); };
  I.skip = () => { if (I.on && I.age > GUARD) leaving = true; };
  I.step = (dt, clock) => {
    I.age += dt; t += dt; if (t >= shots[shot].for) { const over = t - shots[shot].for; if (shot === shots.length - 1) { finish(false); return; } next(); t = over; shots[shot].step(t, dt, k); light(cam.position); } else shots[shot].step(t, dt, k);
    if (leaving) { black += dt / FADE; k.dark(black); if (black >= 1) { finish(true); return; } } else if (!shots[shot].dark) k.dark(1 - ramp(0, 0.8, I.age));
    mission().fire.step(dt, cam.position); updateLevel(dt, clock); updateFx(dt, dt, [], cam.position, false);
  };
  const finish = cut => { I.stop(); o.end(cut); };
  I.stop = () => { if (!I.on) return; I.on = false; k.drop(); hushed(); k.tell(false); mission().view = null; P.ch.pose = P.ch.act = null; $('intro').classList.remove('in'); show('intro', false); document.body.classList.remove('boot'); };
  return I;
}

// ================ the drive ================
export function makeOpening(api) {
  const { P, cam, gameCam, done } = api, pass = makeBadge(api.scene), card = pass.card, q0 = new THREE.Quaternion(), p0 = new V(); let x = 0, turn = 0;
  const drive = (to, dt) => { const d = to - x; x = to; refs.truck.position.set(x, 0.012 * Math.sin(x * 5.3) + 0.01 * Math.sin(x * 2.1), TRUCK.z); refs.truck.rotation.z = 0.005 * Math.sin(x * 3.1); turn -= d / 0.48; for (const w of refs.wheels) w.rotation.z = turn; if (Math.abs(d) > 0.02 && Math.random() < 0.7) spray({ x: x - 2.4, y: 0.1, z: TRUCK.z + (Math.random() < 0.5 ? 1 : -1) }, { x: -0.8, y: 0.7, z: 0 }, 1, '#9fb6c2', { speed: 2, size: 0.03, life: 0.4 }); };
  const sit = (clip, t, dt) => { const c = P.ch; c.group.visible = true; c.pos.set(x - 0.7, refs.truck.position.y + 0.95, TRUCK.z - 0.84); c.yaw = c.a.face = PI; c.aim.set(0, 0, 1); c.vel.set(0, 0, 0); c.pose = { clip: ACTS[clip], t }; c.animate(dt); };
  const inside = () => { api.mission().view = { ...NIGHT, near: 4, far: 30, hemi: 3.1, sky: '#e3d3b0', gnd: '#5d6862', sun: 0 }; };
  const SPEED = 7, HALT = TRUCK.x, SHOTS = [
    { for: 6.4, set(k) { x = -52; api.mission().view = NIGHT; setRain(L.rain, true); k.sounds({ rain: 1, wind: 0.6, city: 0.7 }); k.words('Company training facility, before dawn', 'The Fire'); P.ch.group.visible = false; }, step(u, dt, k) { drive(-46 + SPEED * u * 0.92, dt); k.tell(u > 1 && u < 5.8); const s = ramp(0, 6.4, u); k.aim(46, [mix(-9.5, -8.6, s), mix(1.0, 1.25, s), mix(11.6, 11, s)], [mix(-24, -12, s), mix(1.9, 2.3, s), mix(4.6, 3.6, s)]); } },
    { for: 9.6, set(k) { x = -90; inside(); setRain(null); k.sounds({ rain: 0.45, wind: 0.5, hum: 0.6 }); }, step(u, dt, k) { drive(-90 + SPEED * u, dt); sit('sit', (u / 4) % 1, dt);
      k.line(0.4, 'Wren', 'Simulation Block 40. Fire scenario. Civilian channel is silent.', 2.6); k.line(2.8, 'Ivaan', 'Then we go in.', 1.4); k.line(4.5, 'Wren', 'Ivaan, this is a training exercise. Wait for the second team.', 2.4); k.line(6.7, 'Ivaan', 'There are people inside.', 1.8);
      const s = u / 9.6; k.aim(36, [x + mix(0.55, 0.35, s), 1.62, TRUCK.z + mix(0.98, 0.9, s)], [x - 0.72, 1.5, TRUCK.z - 0.6]); /* the face stays out of the picture until the mask is on */ } },
    { for: 6, set() { inside(); }, step(u, dt, k) { drive(-22.8 + SPEED * u * 0.02, dt); sit('badge', (u / 5) % 1, dt); pass.hold(P.ch, u <= 4.2); k.once('put', 4.2, () => play('cloth', 0.7)); k.line(1.2, 'Ivaan', 'People first. Paperwork later.', 2.4); const s = u / 6, h = card.position; k.aim(28, [h.x + mix(0.42, 0.36, s), h.y + 0.34, h.z + 0.62], [h.x, h.y - 0.01, h.z]); } },
    { for: 4.4, set() { inside(); pass.hold(P.ch, false); }, step(u, dt, k) { drive(-24 + SPEED * u, dt); sit('mask', clamp(u / 2.4, 0, 1), dt); k.once('cloth', 0.7, () => play('cloth')); k.line(1.2, 'Wren', 'Simulation order: remain outside the block. This is an evaluation.', 3); k.aim(40, [x - 1.75, 2.35, TRUCK.z - mix(0.1, 0.02, u / 4.4)], [x - 0.6, 1.95, TRUCK.z - 0.75]); } },
    { for: 4.6, set(k) { x = -16; api.mission().view = NIGHT; setRain(L.rain, true); k.sounds({ rain: 1, wind: 0.6, city: 0.5 }); P.ch.group.visible = false; P.ch.pose = null; }, step(u, dt, k) {
      const e = clamp(u / 2, 0, 1); drive(mix(-15, HALT, 1 - (1 - e) * (1 - e)), dt); k.once('stop', 1.8, () => play('creak', 0.6)); const c = P.ch;
      if (u > 2.1) { const g = clamp((u - 2.1) / 2.4, 0, 1), px = mix(-10.2, -3.2, g), pz = mix(4.7, 2.4, ramp(0, 1, g)); c.group.visible = true; c.vel.set(3, 0, -1); c.pos.set(px, 0.9 * Math.max(0, 1 - g * 6), pz); c.yaw = Math.atan2(-3, 1); c.aim.set(3, 0, -1).normalize(); c.animate(dt); k.once('land', 2.5, () => play('land', 0.6)); }
      const s = ramp(0, 4.6, u); k.aim(50, [mix(2.6, 2.2, s), mix(1.5, 1.7, s), mix(-2.6, -2.2, s)], [mix(-8, -5, s), 1.4, 4.6]); } },
    { for: 2.4, set(k) { k.gone = false; }, step(u, dt) { const c = P.ch, g = ramp(0, 1.5, u); c.group.visible = true; const sp = u < 1.5 ? 2.2 * (1 - g * 0.6) : 0; c.vel.set(0, 0, -sp); c.pos.set(mix(-0.6, START.x, g), 0, mix(3, START.z, g)); c.yaw = 0; c.aim.set(0, 0, -1); if (u > 0.9 && !c.weapon) { c.setWeapon(P.w); play('mag', 0.6); $('intro').classList.remove('in'); } c.animate(dt);
      const w = ramp(0.5, 2.3, u); p0.set(c.pos.x + 1.7, 1.5, c.pos.z + 4.4); gameCam(dt); q0.copy(cam.quaternion); const gp = cam.position.clone(), f = cam.fov; cam.position.copy(p0); cam.lookAt(0, 2, -8); cam.position.lerp(gp, w); cam.quaternion.slerp(q0, w); cam.fov = mix(50, f, w); cam.updateProjectionMatrix(); c.group.visible = true; } },
  ];
  return reel(api, SHOTS, { end(cut) { // the same place and state, watched or skipped
    const c = P.ch; pass.hold(c, false); refs.truck.position.set(TRUCK.x, 0, TRUCK.z); refs.truck.rotation.z = 0; setRain(L.rain); c.pose = c.act = null; c.pos.set(START.x, 0, START.z); c.vel.set(0, 0, 0); c.mode = 'run'; c.yaw = c.a.face = P.yaw = 0; c.setWeapon(P.w); c.group.visible = true; if (cut) for (let i = 0; i < 30; i++) c.animate(1 / 60); done(cut); if (cut) lift();
  } });
}
const lift = () => { const b = $('introblack'); show('intro', true); b.style.opacity = 1; b.classList.add('off'); setTimeout(() => { if (!$('intro').classList.contains('in')) show('intro', false); b.classList.remove('off'); }, 380); };

// ================ Wren and the implant ================
export function makeClosing(api) {
  const { P } = api, on = n => { refs.away.visible = true; for (const id of ['rubble', 'theatre']) refs[id].visible = id === n; P.ch.group.visible = false; }; let a, b, c; // the people in the shot
  const still = (p, dt, clip, t = 0) => { p.vel.set(0, 0, 0); p.pose = { clip: ACTS[clip], t }; p.animate(dt); };
  const view = v => { api.mission().view = { sun: 0, sunC: '#ffffff', ...v }; }, SHOTS = [
    { for: 15, dark: true, set(k) { // from under the rubble, looking up. Wren reaches Ivaan, and only his arm is seen
      on(''); api.mission().fire.clear(); view({ fog: '#74503c', near: 2, far: 30, sky: '#ffc79a', gnd: '#6b4a38', hemi: 1.5 }); setRain(null); k.sounds({ rain: 0.15, fire: 0.3 }); b = k.actor('youngcass', 0.9, -0.12, -76.25, PI / 2);
      refs.roof.forEach((o, i) => { const g = i / 13 * 2 * PI; o.visible = i < 14; o.scale.setScalar(i === 13 ? 1 : 0.42); o.rotation.set(0.5 * Math.sin(i * 3), i, 0.5 * Math.cos(i * 5)); o.position.set(Math.cos(g) * 1.12, 1 + (i % 3) * 0.14, -76.38 + Math.sin(g) * 0.68); if (i === 13) o.position.set(0, 0.8, -76.4); });
    }, step(u, dt, k) {
      const off = ramp(3.6, 5.2, u), r = ramp(4.9, 6.2, u), o = refs.roof[13]; o.position.set(-1.5 * off, 0.8 + 0.25 * off, -76.4); o.rotation.set(0, 0.4 + off, 0.5 * off); k.dark(1 - ramp(1.6, 3.4, u) + ramp(14.1, 14.9, u));
      b.pos.x = 1.5 - 0.7 * r; b.act = { clip: REACH, t: r }; b.vel.set(0, 0, 0); b.animate(dt); if (u > 3.4 && u < 5 && Math.random() < dt * 40) spray({ x: Math.random() - 0.5, y: 1, z: -76.4 + Math.random() * 0.6 - 0.3 }, { x: 0, y: -0.5, z: 0 }, 1, '#c9a78c', { speed: 0.6, size: 0.02, life: 0.7 });
      k.once('move', 2.2, () => play('crash', 0.4)); k.once('move2', 3.6, () => play('creak', 0.8)); k.line(1.8, 'Wren', 'Here. On three. We lift together.', 2.2); k.line(5.6, 'Wren', 'All three got out, Ivaan. Now take my hand.', 2.8); k.line(9, 'Ivaan', 'You should have left with them.', 2); k.line(11.4, 'Wren', 'So should you. We can argue after you breathe.', 3);
      const sway = Math.sin(u * 1.7) * 0.02; k.aim(50, [sway, 0.18, -76.2], [0, 1.4, -76.45]);
    } },
    { for: 24, dark: true, set(k) { on('theatre'); view({ fog: '#0f1c20', near: 5, far: 22, sky: '#e2f4f2', gnd: '#40585b', hemi: 2.3 }); k.sounds({ hum: 0.9 }); a = k.actor('patient', 0, 0.94, -89.05, 0, { pose: { clip: ACTS.laid, t: 0 } }); c = k.actor('pell', -1.05, 0, -90.7, -PI / 2 - 0.5); play('beep', 0.4); }, step(u, dt, k) {
      k.dark(1 - ramp(0, 0.9, u) + ramp(23.1, 23.9, u)); still(a, dt, 'laid'); c.vel.set(0, 0, 0); c.animate(dt); if (Math.floor(u / 1.6) !== Math.floor((u - dt) / 1.6)) play('beep', 0.22);
      k.line(0.8, 'Dr. Pell', 'His spine is broken in three places. The implant may let him walk, but it is experimental.', 4.4); k.line(5.5, 'Wren', 'He went back for people. Do not tell me he has to die because the paperwork is not ready.', 4.6); k.line(10.5, 'Ivaan', 'Will it hurt?', 1.5); k.line(12.3, 'Dr. Pell', 'Yes. And it may connect you to the drug. We do not know what it will do.', 3.4); k.line(15.5, 'Ivaan', 'Then we find a way to disconnect it.', 2.6); k.line(18.5, 'Wren', 'First we get you walking. Then we find out what you are. Together.', 4.2);
      const s = u / 24; k.aim(42, [mix(-0.35, 0.2, s), mix(1.75, 1.6, s), mix(-86.5, -86.9, s)], [0.05, mix(1.2, 1.25, s), -90]);
    } },
  ];
  return reel(api, SHOTS, { start() { P.ch.group.visible = false; }, end(cut) { refs.away.visible = false; show('hud', false); api.over(!cut); } });
}
