// The prologue, The Fire: a Company training simulation. Ivaan runs a hostage rescue scenario in a burning building. The building itself is in flats.js.
// clear: open a route through the armed group. fire: the last gunman sets off a charge. order: the way out is open, and someone is knocking.
// back: two people to free. carry: the third has to be carried down. Then the roof falls, and scenes.js takes over.
import * as THREE from 'three';
import { refs } from './level.js';
import { FRONT, HOMES, WHOLE, HALL } from './flats.js';
import { findPath, groundAt, cellPos } from './physics.js';
import { Character, J } from './character.js';
import { STYLES } from './crew.js';
import { ACTS } from './acts.js';
import { makeFire } from './fire.js';
import { held } from './input.js';
import { play } from './audio.js';
import { say, hushed, fade } from './ui.js';
import { rule } from './tier.js';
const V = THREE.Vector3, PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ramp = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, rand = (a, b) => a + Math.random() * (b - a);

export const PROLOGUE = {
  fuse: 1.6, bluff: 2.6, // seconds from the switch to the blast, and how long the last gunman fights before he uses it
  breath: 4, choke: 5, spare: 40, mend: 14, // smoke: seconds of held breath before it hurts, health a second after that, the health it never goes below, and how fast it gives that health back in clear air
  burn: 8, // health a second in flames
  rested: 70, // the least health at a checkpoint once the building burns
  jam: 2.4, lift: 3, pickUp: 1.6, // seconds of holding the button: the wardrobe, the beam, the third person
  carry: 3.3, // walking speed with someone over the shoulder
  wave: 7.6, high: 2.45, low: 0.95, up: 0.75, // while someone is carried the smoke rises and sinks: seconds for one round, how far, and how much of it is spent high (0.5 is half)
  head: 1.55, headLow: 1.02,
};
// Who is in the building: type, where they walk or stand, and which way they face
export const GUNMEN = [
  { t: 'grunt', route: [[0, 0, -9.5], [0, 0, -26]] }, { t: 'grunt', route: [[-6.2, 0, -12.6]], face: PI },
  { t: 'smg', route: [[0, 5, -38], [0, 5, -24]] }, { t: 'grunt', route: [[-7.2, 5, -25.8]], face: PI / 2 }, { t: 'grunt', route: [[6.6, 5, -28.4], [8.4, 5, -22.4]] },
  { t: 'smg', route: [[0, 10, -11], [0, 10, -27]] }, { t: 'grunt', route: [[6.4, 10, -26]], face: -PI / 2 }, { t: 'grunt', route: [[4.3, 10, -36.9]], face: -PI / 2, last: true },
];
// Where it burns. f: on the way out, b: on the way back in, c: with someone on the shoulder. Then x, y, z, width and height
const FIRES = [
  ['fbc', 0, 10, -28.4, 1.7, 3], ['fbc', -1.15, 10, -28.6, 1.2, 2.5], ['fbc', 1.15, 10, -28.5, 1.2, 2.6], ['f', 0, 10, -30.8, 1.4, 1.9], ['f', 9.9, 10, -41.6, 1.2, 2.2], ['f', 10.5, 10, -34.4, 1.2, 2], ['f', 3, 10, -32.2, 1, 2.1], ['f', -3, 10, -33.4, 1.3, 2.3], ['f', 1.1, 10, -42, 1.1, 2.2], ['f', -1.2, 10, -41.4, 0.9, 1.7],
  ['f', 10.2, 5, -42, 1.3, 2.5], ['f', 2.8, 5, -37.8, 1.1, 2.4], ['fbc', 10.2, 5, -33.4, 1.1, 2], ['f', 3, 5, -34.4, 0.9, 1.6], ['f', 7.6, 5, -42.2, 1.1, 1.9],
  ['fbc', 10, 5, -24.4, 1.4, 2.6], ['fbc', 9.8, 5, -29.6, 1.3, 2.2], ['f', 3.2, 5, -21.6, 1, 2], ['fbc', 6.8, 5, -21.3, 1.1, 2],
  ['f', 0, 5, -23.2, 1.7, 3.1], ['f', -1.1, 5, -23.1, 1.2, 2.7], ['f', 1.1, 5, -23.1, 1.2, 2.6], ['fbc', 1.32, 5, -30.4, 0.7, 1.5], ['fbc', -1.32, 5, -34.2, 0.7, 1.4], ['f', 1.4, 5, -38, 0.9, 2], ['fbc', 0.9, 5, -42.4, 1, 1.9],
  ['fbc', -6.6, 0, -33.4, 1.3, 2.3], ['fbc', 0, 0, -41.4, 1.7, 2.8], ['fbc', 1.2, 0, -38, 1, 2], ['fbc', 1.32, 0, -30.4, 0.6, 1.3], ['fbc', -1.32, 0, -26.4, 0.7, 1.5], ['fbc', 1.32, 0, -18.4, 0.7, 1.5], ['fbc', -5.4, 0, -24.6, 1.5, 2.6], ['fbc', 5, 0, -34, 1.5, 2.4], ['fbc', 8, 0, -39, 1.5, 2.6], ['fbc', 10.3, 0, -18.2, 1, 1.8],
  ['bc', -1.32, 0, -15.4, 0.7, 1.5], ['bc', -6, 0, -9.4, 1.6, 2.6], ['c', 1.32, 0, -12.2, 0.7, 1.6], ['c', 6, 0, -8.6, 1.6, 2.6],
  ['bc', -5.8, 5, -24, 1.7, 2.8], ['bc', -2.9, 5, -20.6, 1.2, 2.2], ['bc', -1.32, 5, -27.6, 0.7, 1.5], ['bc', 1.32, 5, -22.2, 0.7, 1.4], ['bc', -10, 5, -15.8, 1.1, 2], ['bc', -2.8, 5, -6.2, 1.1, 2.2], ['bc', 8.6, 5, -14, 1.5, 2.4], ['c', -1.32, 5, -17.4, 0.7, 1.6],
  ['bc', 1.32, 10, -11.8, 0.7, 1.5], ['bc', -1.32, 10, -17.8, 0.7, 1.5], ['bc', 6.2, 10, -26, 1.6, 2.6], ['bc', -6, 10, -9.6, 1.5, 2.4], ['bc', -10.2, 10, -28.8, 1, 1.9], ['c', 1.32, 10, -21, 0.7, 1.5],
];
// Smoke: a stretch of a storey, and how low it hangs. While someone is carried, the last number says how far each stretch is behind the first
const SMOKE = {
  f: [[-HALL, HALL, -42.8, -30.6, 10, 1.5], [HALL, 10.9, -42.8, -31.2, 10, 1.9], [HALL, 10.9, -31.8, -20.7, 5, 1.22], [-HALL, HALL, -39.8, -22, 5, 1.22], [-HALL, HALL, -28.4, -17, 0, 1.3]],
  b: [[-HALL, HALL, -28.4, -16, 0, 1.25], [-HALL, HALL, -39.6, -24.4, 5, 1.2], [-HALL, HALL, -22, -10.4, 10, 1.22], [-10.9, -HALL, -16.8, -13.2, 5, 1.5]],
  c: [[-HALL, HALL, -21, -10.4, 10, 0], [-HALL, HALL, -30.4, -21.2, 5, 0.42], [-HALL, HALL, -39.6, -31.4, 5, 0.8], [-HALL, HALL, -29, -20.6, 0, 0.25], [-HALL, HALL, -18.6, -10.8, 0, 0.7]],
};
const SHOULDER = { clip: ACTS.carry, t: 0, kind: 'carry' };
const KEY = { fire: 'f', order: 'f', back: 'b', carry: 'c', end: 'c' };

export function makePrologue(api) {
  const { G, P, scene, foes, spray, near, toast, save, rumble } = api, tA = new V(), tB = new V(), fire = makeFire(scene), hurtNo = () => {};
  const M = { plain: true, title: 'Training Sim: The Fire', phase: 'clear', power: true, clock: 0, lit: 0, open: [false, false, false], tan: 0.3, jam: null, full: false, lamps: FIRES.filter(f => f[4] >= 1.2).map(([k, x, y, z, w]) => ({ k, x, z, n: Math.round(y / 5), on: false, p: 3 + w * 2.4 })), near: null, film: null, view: null, turning: null, sealed: false, edgy: false, hot: false, boss: null, edge: 0, sound: { rain: 0, hum: 0, siren: 0 }, fire };
  let people = [], fuse, bluff, blast, end, prog, knockT, choke, burnt, chokeT, air, owed, helped, key, outT, told, exitT, beepT, floor, cam0 = new V(), cam1 = new V(), radio, quiet = 0;
  // Mission 1 has Dr. Lindqvist. Nobody like him is in this simulation
  M.doc = { foe: hurtNo, hurt: hurtNo, struck: () => false, hunting: () => false, awake: () => false, clear: () => { for (const r of people) r.ch.remove(); people = []; fire.clear(); P.carry = 0; P.ch.act = P.ch.pose = null; M.film = M.view = M.turning = null; fade(0); hushed(); document.body.classList.remove('choke', 'carry'); } };
  M.prey = () => null; M.riding = () => false; M.took = M.killed = M.shot = M.toss = hurtNo; M.heard = hurtNo; M.stop = () => { M.turning = null; };
  const person = i => people[i], here = (x, y, z, r) => Math.abs(P.ch.pos.y - y) < 1.2 && Math.hypot(P.ch.pos.x - x, P.ch.pos.z - z) < r;

  // ================ starting from a checkpoint ================
  // 0 the street, 0.5 a new floor, 1 the fire, 2 the knocking, 3 the first is out, 4 the second is free, 5 the third is on the shoulder
  M.snap = () => ({ phase: M.phase, free: people.map(r => r.state !== 'wait'), key, helped: { ...helped }, dead: GUNMEN.map((g, i) => i).filter(i => !foes().some(f => f.id === i && !f.dead)), floor, told: { ...told } });
  M.load = (n, m = {}) => {
    M.phase = m.phase || 'clear'; M.clock = 0; M.near = M.film = M.view = M.turning = null; fuse = -1; bluff = 0; blast = end = null; prog = {}; knockT = 1; air = PROLOGUE.breath; owed = choke = burnt = chokeT = outT = exitT = beepT = 0; key = !!m.key; floor = m.floor || 0; helped = m.helped || {}; told = { ...m.told }; radio = []; hushed(); fade(0);
    M.power = M.phase === 'clear'; const free = m.free || [];
    for (const s in refs.sets) refs.put(s, WHOLE.includes(s)); if (!M.power) burned(); if (M.phase === 'back' || M.phase === 'carry') { refs.put('door0', false); refs.put('jam0', false); refs.put('fall1', false); refs.put('beam1', false); } if (M.phase === 'carry') refs.put('door2', false);
    refs.away.visible = false; for (const o of refs.roof) { o.visible = false; o.scale.setScalar(1); } refs.truck.position.x = -6.6; refs.truck.visible = true; lights();
    const beam = refs.beam; beam.visible = !M.power; beam.position.set(HOMES[1].x + 0.35, 5.62, HOMES[1].z + 0.25); beam.rotation.set(0, 0.35, 0.13); if (free[1]) dropBeam(1);
    P.carry = 0; P.ch.rifle = true; P.ch.act = P.ch.pose = null; P.ch.setWeapon(P.w);
    if (M.phase === 'clear') GUNMEN.forEach((g, i) => { if (m.dead?.includes(i)) return; const r = g.route[0], f = api.spawn(g.t, r[0], r[2], 0, null, false, g.face ?? PI, r[1]); f.ch.a.style = STYLES[g.t]; Object.assign(f, { id: i, route: g.route, ri: 1, face: g.face ?? 0, last: !!g.last }); if (g.last) f.keep = [2.4, 10.4, -42.4, -31.6]; });
    else { crowd(); people.forEach((r, i) => { if (!free[i]) return; if (i < 2) out(r, i); else lifted(); }); }
    place(); api.refreshAll(); if (M.phase === 'order') radio.push([1.4, 'Wren', 'Ivaan, get out. That area is unstable. Simulation parameters are shifting.', 3.2]);
  };
  const crowd = () => { for (const r of people) r.ch.remove(); people = ['resident1', 'resident2', 'resident3'].map((look, i) => { const h = HOMES[i], ch = new Character(scene, look, null); ch.pos.set(h.x, h.y, h.z); ch.yaw = ch.a.face = [PI / 2, PI * 0.42, 0][i]; const r = { ch, i, state: 'wait', path: null, think: 0, clip: ['floor', 'pinned', 'lying'][i], t: Math.random(), still: 0 }; ch.pose = { clip: ACTS[r.clip], t: 0 }; ch.animate(0.01); return r; }); };
  const burned = () => { for (const s of ['wall1', 'ceil1', 'floor2']) refs.put(s, false); for (const s of ['jam0', 'rubble1', 'kdoor', 'beam1', 'fall1', 'fall2', 'edge2']) refs.put(s, true); };
  const lights = () => { const k = KEY[M.phase]; M.lamps.forEach(l => { l.on = !!k && l.k.includes(k); }); for (const id in refs.parts) for (const m of refs.parts[id]) if (m.userData.kind === 'glowPower') m.visible = M.power; };
  function place() { // the fires and the smoke of this phase
    const k = KEY[M.phase]; if (!k) { fire.clear(); return; } const now = new Map(fire.list.map(f => [`${f.x},${f.y},${f.z}`, f.now])); fire.fires(FIRES.filter(f => f[0].includes(k)).map(f => f.slice(1))); for (const f of fire.list) f.now = now.get(`${f.x},${f.y},${f.z}`) ?? 0;
    fire.fill(SMOKE[k].map(([x0, x1, z0, z1, y, low]) => ({ x0, x1, z0, z1, y, low: k === 'c' ? 2.4 : low, ph: low, thick: 1 }))); lights();
  }
  M.under = p => fire.under(p);

  const rest = n => { P.hp = Math.max(P.hp, PROLOGUE.rested); save(n); };

  // ================ words ================
  function talk(dt) { if (!radio.length) return; radio[0][0] -= dt; if (radio[0][0] > 0) return; const [, who, text, t, f] = radio.shift(); say(who, text, t); if (who === 'Wren') play('beep', 0.25); f?.(); }
  const once = (k, ...lines) => { if (told[k]) return false; told[k] = true; radio.push(...lines); return true; };

  // ================ things done by holding the button ================
  function hold(id, words, busyWords, secs, at, act, done) { // at: [x, y, z, reach, x to face, z to face]
    const p = P.ch.pos, by = here(at[0], at[1], at[2], at[3]) && P.hp > 0 && ['run', 'cover'].includes(P.mode) && !P.carry; if (!by) { if (M.turning?.id === id) M.turning = null; return; }
    const on = M.turning?.id === id, pct = Math.round((prog[id] || 0) / secs * 100); M.near = { t: on ? `${busyWords}, ${pct}%` : words, go: () => { if (P.hp > 0 && !M.turning) { api.resetMove(P); P.reload = 0; P.ready = null; M.turning = { id }; } } };
    if (!on) return; if (!held.use) { M.turning = null; return; }
    const was = prog[id] || 0, now = prog[id] = was + quiet; P.ch.vel.set(0, 0, 0); M.face = Math.atan2(p.x - at[4], p.z - at[5]); act(now / secs, was / secs); if (now >= secs) { M.turning = null; done(); }
  }

  // ================ every frame ================
  M.step = (dt, rdt) => {
    const p = P.ch.pos; M.near = M.face = null; document.body.classList.toggle('carry', !!P.carry); if (P.carry) P.ch.act = SHOULDER; M.clock += dt; quiet = dt; if (!M.film) talk(rdt); if (!M.turning && P.ch.act && P.ch.act.kind !== 'carry') P.ch.act = null;
    if (M.phase === 'clear') clearStep(dt, p); if (blast) blastStep(rdt);
    if (M.phase === 'fire') { if (!M.film && p.y < 1.2) { if (once('stairs')) { play('creak'); near('crash', tA.set(0, 5, -40), 0.6); G.shake = 0.3; } if (p.z > -28.8) ordered(); } if (p.y < 9 && p.y > 4.5) once('down', [0.6, 'Wren', 'Back stairs. Keep moving.', 2.6]); }
    if (M.phase === 'order') orderStep(dt, p);
    if (M.phase === 'back' || M.phase === 'carry') rescueStep(dt, p);
    for (const r of people) step(r, dt, p);
    if (!M.film && P.hp > 0) hazards(dt, p); else P.choke = 0;
    if (M.phase === 'carry') { const w = PROLOGUE; for (const q of fire.zones) { const s = Math.sin((M.clock / w.wave + q.ph) * 2 * PI); q.low = mix(w.low, w.high, clamp(s * 0.85 + w.up, 0, 1)); } }
    fire.step(dt, api.cam.position); embers(dt);
    if (end) endStep(rdt);
    const out = p.z > FRONT, deep = clamp((FRONT - p.z) / 20, 0, 1); M.sound.rain = out ? 1 : 0.4 * (1 - deep) + 0.05; M.sound.wind = out ? 0.6 : 0.05; M.sound.city = out ? 0.5 : 0; M.sound.hum = M.power ? 0.12 : 0; M.sound.siren = 0; M.sound.fire = M.power ? 0 : out ? 0.45 : 1;
  };
  M.env = (e, p) => { if (!M.power && !M.view) { const y = fire.under(p); if (p.y > y - 0.05) return { ...e, fog: '#2b2019', near: 0.2, far: 8.5, hemi: e.hemi * 0.8 }; } return e; };
  let emberT = 0; function embers(dt) { if (M.power || (emberT -= dt) > 0) return; emberT = 0.09; const l = fire.list.filter(f => Math.hypot(f.x - api.cam.position.x, f.z - api.cam.position.z) < 14 && Math.abs(f.y - api.cam.position.y) < 4); if (l.length) { const f = l[Math.floor(Math.random() * l.length)]; spray({ x: f.x + rand(-0.4, 0.4), y: f.y + f.h * rand(0.2, 0.8), z: f.z + rand(-0.2, 0.2) }, { x: 0, y: 1.6, z: 0 }, 1, Math.random() < 0.5 ? '#ff9a3c' : '#ffcf6a', { speed: 1, size: 0.02, life: 1.4, g: -0.6 }); } }
  function hazards(dt, p) {
    const low = P.mode === 'slide' || P.mode === 'roll' ? 0.8 : P.ch.crouch > 0.5 ? PROLOGUE.headLow : PROLOGUE.head, inIt = p.y + low > fire.under(p); P.choke = clamp((P.choke || 0) + (inIt ? dt * 3 : -dt * 4), 0, 1); document.body.classList.toggle('choke', P.choke > 0.3);
    const hot = P.inv > 0 ? null : fire.burns(p); // smoke wears the player down but never kills, and clear air gives back all it took
    if (inIt) { if ((air -= dt) <= 0) { choke = Math.min(dt * PROLOGUE.choke * rule.blast, Math.max(0, P.hp - PROLOGUE.spare)); if (choke && !P.god) { P.hp -= choke; owed += choke; } if ((chokeT -= dt) <= 0) { chokeT = 1.8; play('gasp', 0.8); } } }
    else { air = Math.min(PROLOGUE.breath, air + dt * 2.5); const back = Math.min(owed, dt * PROLOGUE.mend, P.maxHp - P.hp); if (owed > 0) { P.hp += back; owed = back > 0 ? owed - back : 0; } }
    if (hot) burnt += dt * PROLOGUE.burn * rule.blast; if (burnt >= 5) { api.hurtMe(burnt, hot || p); burnt = 0; play('sizzle', 0.4); }
  }
  const knock = i => { const h = HOMES[i]; for (let k = 0; k < 3; k++) setTimeout(() => { if (['fire', 'order', 'back'].includes(M.phase) && G.state === 'play') near('thud', tB.set(Math.sign(h.x) * HALL, h.y + 1, h.door), 0.9, 34); }, k * 260); };

  // ---- the building, and the last man in it ----
  function clearStep(dt, p) {
    once('go', [1.6, 'Wren', 'Training simulation. Eight simulated hostiles, three floors. Clear a route to the civilians. This is an evaluation, Ivaan.', 4.8]);
    if (p.y < 1 && p.x < -2.2 && p.z > -17 && p.z < -5) once('supper', [0.5, 'Ivaan', 'There is still food on the table. Someone lives here.', 3.2]);
    if (p.y > 4.5) once('cot', [0.8, 'Wren', 'Ivaan, I am reading movement upstairs. Be careful.', 3.2]);
    const n = Math.round(p.y / 5); if (n > floor && Math.abs(p.y - n * 5) < 0.2 && ['run', 'cover'].includes(P.mode) && fuse < 0 && !foes().some(f => !f.dead && f.state === 'fight' && Math.abs(f.ch.pos.y - p.y) < 2)) { floor = n; save(0.5); toast('Checkpoint saved'); }
    const last = foes().find(f => f.last); if (!last || blast) return; const up = p.y > 9 && p.z < -30.6; if (fuse < 0) {
      if (last.state === 'fight' && last.los) bluff += dt; if (up && (last.dead || bluff > PROLOGUE.bluff || last.hp < last.maxHp * 0.6 && bluff > 0.6)) { fuse = PROLOGUE.fuse; radio.length = 0; if (last.dead) radio.push([0.2, 'Ivaan', 'He was holding the switch down.', 1.8], [2, 'Ivaan', 'He is going to blow it!', 1.8]); else radio.push([0.2, 'Gunman', 'Nobody leaves this building!', 1.8], [2, 'Ivaan', 'He is going to blow it!', 1.8]); }
    } else { if ((beepT -= dt) <= 0) { beepT = 0.12 + fuse * 0.14; near('tick', tA.set(7, 10.8, -37), 1.6, 40); } if ((fuse -= dt) <= 0 && P.hp > 0) { blast = { t: 0 }; M.film = { cam: blastCam }; cam0.copy(api.cam.position); near('boom', tA.set(7, 10.5, -37), 1.2); G.shake = 1.2; rumble(1, 500); spray(tA, { x: -0.6, y: 0.5, z: 0 }, 60, '#ffb35a', { speed: 9, size: 0.12, life: 0.7, g: 3 }); fade(0.85, '#fff3d8'); } }
  }
  function blastStep(dt) {
    const b = blast, was = b.t; b.t += dt; const t = b.t, hit = a => was < a && t >= a; if (t < 0.25) fade(0.85 * (1 - t / 0.25) + 0.15, '#fff3d8'); else if (t < 0.5) fade(ramp(0.25, 0.45, t)); 
    if (hit(0.5)) { // in the dark: the ones who are left run, and the building is another place
      const c = P.ch; M.phase = 'fire'; M.power = false; burned(); refs.beam.visible = true; crowd(); place(); for (const f of fire.list) f.now = f.k; for (const f of foes()) f.ch.remove(); api.setFoes([]); api.resetMove(P); P.reload = 0; P.ready = null; P.meds = Math.max(1, P.meds); P.hp = Math.max(P.hp, 60);
      c.pos.set(-0.2, 10, -34.2); P.yaw = c.yaw = c.a.face = -2.25; P.pitch = -0.12; c.vel.set(0, 0, 0); c.setWeapon(null); c.pose = { clip: ACTS.rise, t: 0 }; api.refreshAll(); c.animate(0.01); play('thud', 0.7);
    }
    if (t > 0.5) { const c = P.ch, u = ramp(2.6, 5, t); c.pose = { clip: ACTS.rise, t: u }; fade(1 - ramp(1.7, 2.8, t)); }
    if (hit(1.1)) say('Wren', 'Structural collapse imminent. Simulation integrity failing. Withdraw now.', 3); if (hit(3.1)) { play('gasp'); say('Wren', 'The top floor is gone. Everyone out, now. This is no longer a drill.', 3.4); }
    if (t >= 5) { blast = null; M.film = null; P.ch.pose = null; P.ch.setWeapon(P.w); P.ch.animate(0.01); save(1); toast('Checkpoint saved'); radio.push([1, 'Wren', 'Your stairs are blocked. Find another way down.', 3.2]); }
  }
  function blastCam(cam) { const t = blast?.t ?? 9; if (t < 0.5) { cam.position.copy(cam0); return; } const k = ramp(1.7, 5, t); cam.position.set(mix(-1.2, -1.35, k), mix(10.35, 11.3, k), mix(-31.9, -31.6, k)); cam.fov = 58; cam.updateProjectionMatrix(); cam.lookAt(mix(0.2, 2.6, k), mix(10.35, 10.9, k), mix(-34.6, -36, k)); }

  // ---- the rescue order ----
  function ordered() { M.phase = 'order'; knock(0); knockT = 3.2; rest(2); toast('Checkpoint saved'); radio.length = 0; radio.push([1.2, 'Ivaan', 'Someone is knocking. Behind that door.', 2.6], [2.8, 'Wren', 'That area is unstable. Withdraw now. Those are simulated civilians, Ivaan.', 3.4]); }
  function orderStep(dt, p) {
    if ((knockT -= dt) <= 0) { knock(0); knockT = p.z > -8 ? 2.1 : 3.4; }
    if (p.z > -10.5) once('exit', [0.2, 'Wren', 'Ivaan, get out.', 1.8], [2, 'Ivaan', 'Not without them.', 1.8]);
    if (p.z > FRONT + 0.6) { outT += dt; once('out', [0.5, 'Wren', 'Ivaan, get out.', 1.8], [2.4, 'Ivaan', 'Not without them.', 1.8], [2.2, 'Ivaan', 'I am going back.', 1.8]); }
    if (!here(HALL, 0, HOMES[0].door, 4)) return;
    hold('jam', 'Hold to pull the wardrobe away', 'Pulling', PROLOGUE.jam, [HALL - 1, 0, HOMES[0].door, 1.5, HALL + 1, HOMES[0].door], (k, was) => { P.ch.act = { clip: ACTS.heave, t: (k * 2) % 1 }; if (Math.floor(k * 4) !== Math.floor(was * 4)) { play('creak', 0.8); G.shake = 0.12; } }, () => {
      refs.put('jam0', false); refs.put('door0', false); refs.put('fall1', false); refs.put('beam1', false); play('crash', 0.8); spray(tA.set(HALL - 0.4, 0.6, HOMES[0].door), { x: -0.6, y: 0.6, z: 0 }, 26, '#5d3f2c', { speed: 3, size: 0.07, life: 0.8 }); G.shake = 0.3; M.phase = 'back'; place(); api.refreshAll(); radio.length = 0; free(0);
      radio.push([0.4, 'Resident', 'We were shouting. Nobody came.', 2.6], [2.8, 'Ivaan', 'I am here now. Stay behind me.', 2.6]);
    });
  }

  // ---- the three ----
  function free(i) { const r = person(i); r.state = 'up'; r.up = 0; r.path = null; }
  function out(r, i) { r.state = 'out'; r.ch.pose = null; r.ch.pos.set([2.9, 4.1][i], 0, [0.6, -0.6][i]); r.ch.yaw = r.ch.a.face = [0.4, 0.6][i]; r.ch.vel.set(0, 0, 0); }
  const hot = i => { const q = cellPos(i); return fire.list.some(f => Math.abs(f.y - q.y) < 1 && Math.hypot(f.x - q.x, f.z - q.z) < 0.35 + f.w * 0.4); }; // nobody walks through a fire if there is a way round
  function go(r, x, y, z, sp, dt) { // walks there. True once there
    const c = r.ch; if (Math.abs(c.pos.y - y) < 1 && Math.hypot(c.pos.x - x, c.pos.z - z) < 0.5) { r.path = null; return true; }
    if ((r.think -= dt) <= 0) { r.think = 0.6; const q = findPath(c.pos.x, c.pos.z, x, z, hot, c.pos.y, y) || findPath(c.pos.x, c.pos.z, x, z, undefined, c.pos.y, y); if (q) r.path = q.slice(1, 90); }
    const n = r.path?.[0]; if (!n) return false; const dx = n.x - c.pos.x, dz = n.z - c.pos.z, l = Math.hypot(dx, dz); if (l < 0.3) { r.path.shift(); return false; }
    c.vel.set(dx / l * sp, 0, dz / l * sp); let a = Math.atan2(-dx, -dz) - c.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); c.yaw += a * Math.min(1, dt * 7); c.pos.addScaledVector(c.vel, dt); const g = groundAt(c.pos.x, c.pos.z, c.pos.y); c.pos.y = g > c.pos.y ? Math.min(g, c.pos.y + dt * 5) : Math.max(g, c.pos.y - dt * 6); return false;
  }
  function step(r, dt, p) {
    const c = r.ch; r.t = (r.t + dt / 2.6) % 1; c.vel.set(0, 0, 0); if (c.rag) { c.stepRag(dt); return; }
    if (r.state === 'wait') c.pose = { clip: ACTS[r.clip], t: r.t };
    else if (r.state === 'up') { r.up += dt; c.pose = { clip: ACTS.rise, t: clamp(0.55 + r.up * 0.5, 0, 1), feet: true }; if (r.up > 0.9) { c.pose = null; r.state = r.i ? 'leave' : 'follow'; } }
    else if (r.state === 'follow') { // close behind, and never into the open without the player
      const d = Math.hypot(p.x - c.pos.x, p.z - c.pos.z), same = Math.abs(p.y - c.pos.y) < 2; if (!same || P.hp <= 0 && d > 9 || c.pos.z > -11 && p.z > -16 || p.z > FRONT) r.state = 'leave'; else if (d > 1.9) go(r, p.x, p.y, p.z, clamp(d * 1.2, 1.6, 4.4), dt);
    } else if (r.state === 'leave') { if (go(r, [2.9, 4.1][r.i], 0, [0.6, -0.6][r.i], 2.5, dt)) { r.state = 'out'; c.yaw = [0.4, 0.6][r.i]; if (!r.i && M.phase === 'back' && !told.one) firstOut(); } else if (!r.i && c.pos.z > FRONT + 0.3 && M.phase === 'back' && !told.one) firstOut(); }
    else if (r.state === 'carried') { const s = P.ch.p[J.shL], a = P.ch.a.face, fx = -Math.sin(a), fz = -Math.cos(a), rx = Math.cos(a), rz = -Math.sin(a); c.pos.set(s.x + fx * 0.2 + rx * 0.02, s.y - 0.955, s.z + fz * 0.2 + rz * 0.02); c.yaw = c.a.face = a + PI; c.pose = { clip: ACTS.draped, t: P.ch.a.gait }; }
    if (r.state !== 'wait' && r.state !== 'carried' && !c.pose) c.act = { clip: ACTS.cough, t: r.t }; else c.act = null; c.aim.set(-Math.sin(c.yaw), 0, -Math.cos(c.yaw)); if (r.state === 'thrown') return; c.animate(dt);
  }
  function firstOut() { told.one = true; if (person(1).state === 'wait') { rest(3); toast('Checkpoint saved'); } radio.push([0.3, 'Resident', 'My neighbour is still upstairs.', 2.4], [2.5, 'Ivaan', 'Then we go back.', 1.8]); }
  function dropBeam(k) { const b = refs.beam, h = HOMES[1]; b.position.set(h.x + 0.35, mix(5.62, 5.2, k), h.z + mix(0.25, 1.35, k)); b.rotation.set(0, 0.35, mix(0.13, 0.02, k)); }
  function rescueStep(dt, p) {
    const two = person(1), three = person(2), h = HOMES[1], g = HOMES[2];
    if ((knockT -= dt) <= 0) { knockT = 4.2; if (two.state === 'wait' ? 0 : three.state === 'wait' && p.y > 8 && refs.sets.door2.on) knock(2); }
    if (two.state === 'wait') { if (here(h.x, 5, h.z, 6)) once('see2', [0.1, 'Resident', 'I cannot feel my leg.', 2.2], [2.2, 'Ivaan', 'I have you. Do not try to stand.', 2.4]);
      hold('beam', 'Hold to lift the beam', 'Lifting', PROLOGUE.lift, [h.x + 0.6, 5, h.z + 0.2, 1.75, h.x + 0.3, h.z], (k, was) => { P.ch.act = { clip: ACTS.heave, t: k * 0.5 }; refs.beam.position.y = 5.62 + 0.42 * ramp(0, 1, k); refs.beam.rotation.z = 0.13 + 0.1 * k; if (Math.floor(k * 4) !== Math.floor(was * 4)) { play('creak', 0.9); G.shake = 0.1; } }, () => {
        dropBeam(1); play('thud'); G.shake = 0.35; two.ch.pos.x -= 0.2; free(1); key = true; play('pick'); rest(4); toast('Checkpoint saved'); radio.length = 0; radio.push([0.6, 'Resident', 'There is one more on the top floor.', 2.8], [3.2, 'Ivaan', 'We are not leaving anyone.', 2.2], [2.4, 'Resident', 'Take my key. Go, I can walk.', 2.6]); }); if (M.turning?.id !== 'beam' && two.state === 'wait') { refs.beam.position.y += (5.62 - refs.beam.position.y) * Math.min(1, dt * 8); if (prog.beam) prog.beam = Math.max(0, prog.beam - dt * 1.5); } }
    if (refs.sets.door2.on && here(-HALL, 10, g.door, 2)) M.near = key ? { t: 'Unlock the door', go: () => { refs.put('door2', false); play('door'); api.refreshAll(); once('see3', [0.6, 'Ivaan', 'Medic. I am coming through.', 2.2]); } } : { t: 'Locked', go: () => { play('empty'); toast('Locked. Someone is breathing behind it'); } };
    if (three.state === 'wait' && !refs.sets.door2.on) hold('third', 'Hold to pick them up', 'Lifting', PROLOGUE.pickUp, [g.x, 10, g.z, 1.7, g.x, g.z], k => { P.ch.crouch = Math.sin(PI * clamp(k, 0, 1)) * 0.9; P.ch.act = { clip: ACTS.heave, t: k * 0.5 }; }, () => { M.phase = 'carry'; M.clock = 0; lifted(); place(); rest(5); toast('Checkpoint saved'); radio.length = 0; radio.push([0.5, 'Ivaan', 'Hold on to me. We are almost out.', 2.4]); });
    if (M.phase === 'carry' && p.y < 1 && p.z > -9.6 && Math.abs(p.x) < 2) finale();
    if (M.phase === 'carry' && p.y < 6 && p.y > 4) once('half', [0.3, 'Wren', 'The roof is going. Ivaan, leave the pack and move!', 3]);
  }
  function lifted() { const r = person(2); r.state = 'carried'; r.ch.pose = { clip: ACTS.draped, t: 0 }; api.resetMove(P); P.carry = PROLOGUE.carry; P.reload = 0; P.ready = null; P.ch.crouch = 0; P.ch.setWeapon(null); }

  // ================ the roof ================
  function finale() { M.phase = 'end'; radio.length = 0; hushed(); end = { t: 0, from: P.ch.pos.clone(), fall: false }; M.film = { cam: endCam }; for (const i of [0, 1]) if (person(i).state !== 'out') out(person(i), i); const r = person(0).ch; r.pos.set(-0.95, 0, -2.5); r.yaw = r.a.face = -0.4; api.resetMove(P); play('creak'); }
  function endStep(dt) {
    const e = end, was = e.t; e.t += dt; const t = e.t, c = P.ch, r = person(2), hit = a => was < a && t >= a; P.inv = 1; P.hp = Math.max(P.hp, 5);
    if (t < 3.3) { const k = Math.min(1, t / 1.9), z = mix(e.from.z, -5.9, k); c.vel.set(0, 0, t < 1.9 ? (-5.9 - e.from.z) / 1.9 : 0); c.pos.set(mix(e.from.x, 0, ramp(0, 1, k)), 0, z); M.face = PI; }
    if (hit(1.7)) { play('creak', 1.2); near('crash', c.pos, 0.8); G.shake = 0.5; } if (t > 1.7 && Math.random() < dt * 30) spray(tA.set(rand(-1.5, 1.5), 3.3, rand(-9, -5.4)), { x: 0, y: -0.4, z: 0 }, 1, '#8d8478', { speed: 2, size: 0.05, life: 1 });
    if (hit(2.2)) say('Ivaan', 'Get them clear!', 1.6);
    if (t >= 2.5) { const k = ramp(2.5, 3.1, t); if (r.state === 'carried') { r.state = 'thrown'; r.from = r.ch.pos.clone(); c.act = { clip: ACTS.heave, t: 0.5, kind: 'carry' }; P.carry = 0; play('cloth'); } r.ch.pos.set(mix(r.from.x, -0.45, k), mix(r.from.y, 0.02, k * k), mix(r.from.z, -3.1, k)); r.ch.yaw = r.ch.a.face = mix(0, PI / 2, k); r.ch.pose = { clip: ACTS.lying, t: 0 }; r.ch.animate(dt); }
    if (t > 2.9) { const q = person(0).ch; q.crouch += (0.9 - q.crouch) * Math.min(1, dt * 6); }
    if (hit(3.3)) { play('slam2', 1.3); play('boom', 0.8); rumble(1, 700); G.shake = 1; refs.roof.forEach((o, i) => { o.visible = true; o.position.set(((i * 53) % 30 - 15) / 11, 3.5 + (i % 5) * 0.35, -5.6 - (i * 31 % 40) / 10); o.userData.v = 1.5 + (i % 4); o.userData.r = (i % 7 - 3) * 0.8; o.userData.y = 0.12 + (i % 6) * 0.14; }); spray(tA.set(0, 2, -6.5), { x: 0, y: -0.2, z: 0.5 }, 60, '#8d8478', { speed: 5, size: 0.1, life: 1.3 }); }
    if (t > 3.3) for (const o of refs.roof) { const u = o.userData; if (o.position.y > u.y) { u.v += 14 * dt; o.position.y = Math.max(u.y, o.position.y - u.v * dt); o.rotation.x += u.r * dt; o.rotation.z += u.r * 0.7 * dt; } }
    if (hit(3.42)) { c.act = null; c.ragdoll(tA.set(0.3, -2, -2.4).clone()); }
    fade(ramp(4.3, 4.75, t)); if (hit(4.6)) say('Wren', 'I have them. Now come back to me!', 2.6); if (t > 7.6) { end = null; fade(1); api.ending(); }
  }
  function endCam(cam) { const t = end?.t ?? 9, k = ramp(0, 4, t); cam.position.set(mix(0.9, 0.7, k), mix(1.5, 1.15, k), mix(-0.7, -0.9, k)); cam.fov = 46; cam.updateProjectionMatrix(); cam.lookAt(0, mix(1.35, 0.9, k), -6.4); const s = G.shake * 0.05; cam.rotation.x += rand(-s, s); cam.rotation.y += rand(-s, s); }

  // ================ what to do ================
  const ABOUT = {
    clear: 'Training simulation: an armed group has sealed a residential block. Clear all three floors and open a route to the simulated civilians. Strike or execute from behind to stay quiet, or use the rifle.\n\\nIvaan has no implant active in this simulation, so there are no skills and no double jump.',
    fire: 'Smoke hangs from the ceiling. Crouch or slide under it. You can hold your breath for a few seconds, and clear air brings you back. Flames burn.', order: 'Wren has ordered Ivaan to withdraw. Someone is knocking behind a door, and Ivaan can answer it. The simulation is testing whether he follows orders or goes back.',
    back: 'Smoke hangs from the ceiling. Crouch or slide under it, or hold your breath and cross it quickly.', carry: 'With someone on your shoulder you cannot run, climb or crouch. Walk while the smoke is high. If it sinks, hold your breath and keep going, or wait where the air is clear.',
  };
  M.objective = () => {
    const y = P.ch.pos.y, say = (short, goal, next = short) => ({ short: M.film ? '' : short, goal, next, text: ABOUT[M.phase] || '' });
    if (M.phase === 'clear') { const n = foes().filter(f => !f.dead).length, last = foes().find(f => f.last); if (n === 1 && last && !last.dead || last?.dead) return say('Find the last gunman, top floor', 'Clear the building', 'The last one is at the back of the top floor'); return say(`Clear the building, ${8 - n} of 8`, 'Clear the building', y > 9 ? 'Clear the top floor' : y > 4 ? 'Clear the first floor. The front stairs lead up' : 'Clear the ground floor. The back stairs lead up'); }
    if (M.phase === 'fire') return say(y > 9 ? 'Drop through the hole' : y > 4 ? 'Get to the back stairs' : 'Get out', 'Get out of the building', y > 9 ? 'Drop through the hole in the floor' : y > 4 ? 'Climb through the broken wall, then take the back stairs' : 'Follow the corridor to the front door');
    if (M.phase === 'order') return say('Walk out, or answer the knocking', 'Answer the knocking', 'The exit is open. The knocking comes from the ground floor, halfway along the corridor');
    if (M.phase === 'back') { const two = person(1)?.state === 'wait'; return two ? say(person(0)?.state === 'follow' ? 'Lead them to the front door' : 'Find the neighbour, first floor', 'Go back for them', person(0)?.state === 'follow' ? 'Lead them to the front door' : 'First floor, at the front. The back stairs lead up') : say('Find the last one, top floor', 'Go back for them', 'Top floor, on the left. The front stairs lead up from the first floor'); }
    return say('Carry them out', 'Carry them out', 'Down the front stairs, along the first floor, down the back stairs and out');
  };
  const all = t => [t, t, t];
  M.hint = () => {
    if (M.film || P.hp <= 0) return null; const p = P.ch.pos;
    if (M.phase === 'clear') {
      if (p.z > FRONT) return ['Move with WASD and look with the mouse', 'Move with the left stick and look with the right', 'Left thumb moves, right thumb looks'];
      const f = foes().find(f => !f.dead && f.state === 'fight'); if (f) return ['Press C beside a wall or furniture to take cover. Hold the right mouse button to aim, and click to shoot', 'Press {b} beside a wall or furniture to take cover. Hold {l} to aim, and press {r} to shoot', 'Tap Cover to run behind something, and hold Attack there to lean out and shoot'];
      if (p.y < 1 && G.kills < 1) return ['Press C to crouch. Strike a gunman who has not noticed you to take them out quietly', 'Press {b} to crouch. Strike a gunman who has not noticed you to take them out quietly', 'Tap Crouch. Strike a gunman who has not noticed you to take them out quietly'];
      return null;
    }
    if (P.choke > 0.2 && M.phase !== 'carry') return ['Smoke. Press C to crouch under it', 'Smoke. Press {b} to crouch under it', 'Smoke. Tap Crouch to get under it'];
    if (M.phase === 'fire' && p.y > 4 && p.y < 7) return p.z < -36.6 ? ['Press Space to vault or climb', 'Press {a} to vault or climb', 'Tap Jump to vault or climb'] : p.x > 2.4 && p.z > -31 ? ['Press C to crouch under the beam, or slide from a sprint', 'Press {b} to crouch under the beam, or slide from a sprint', 'Tap Crouch to get under the beam, or slide from a sprint'] : null;
    if (M.phase === 'carry') return all('Walk while the smoke is high. Wait where the air is clear'); return null;
  };
  Object.defineProperty(M, 'scene', { get: () => M.phase === 'clear' ? 'mission' : blast || M.phase === 'end' ? null : M.phase === 'fire' ? 'chase' : 'dread' });
  M.people = () => people; M.blow = () => { fuse = 0; };
  return M;
}
