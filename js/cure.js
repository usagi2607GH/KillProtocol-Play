// What happens in Mission 3, Visiting Hours. The hospital is in hospital.js. Ivaan comes for the cure Pell is working on, and finds the
// Company already holding the building. street: the approach. hall: the wards, and the captain with the lab key. lab: Pell, and what the
// Company really wants. warden: the Company's enforcer comes down. escape: the cure, and the roof.
// api is the part of game.js it needs, as in prologue.js. game.js calls load, step, killed, took and heard, and reads near, film, objective(), hint(), sound, scene and boss.
import * as THREE from 'three';
import { setDoor, doors } from './level.js';
import { FRONT, LAB, HELIPAD, outside } from './hospital.js';
import { groundAt } from './physics.js';
import { Character } from './character.js';
import { STYLES } from './crew.js';
import { play } from './audio.js';
import { say, hushed, fade, title } from './ui.js';
import { rule } from './tier.js';
const V = THREE.Vector3, PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => t * t * (3 - 2 * t), rand = (a, b) => a + Math.random() * (b - a);

export const CURE = {
  door: 3.5, // metres from the entrance within which it opens by itself
  meet: 3.2, // metres from Pell within which he starts talking
  pad: 5, // half the width of the helipad, where the escape ends
  captain: 130, // the floor captain's health
  warden: 650, // the enforcer's health, before his shield
};
// The Company men in the building. route: the points they walk between, on any storey. One point and a facing: they stand there. cap: carries the lab key.
export const GUARDS = [
  { t: 'grunt', route: [[-6, 0, -10], [6, 0, -10]] }, { t: 'smg', route: [[9, 0, -16.6]], face: PI }, // the lobby
  { t: 'grunt', route: [[0, 0, -24], [0, 0, -42]] }, { t: 'grunt', route: [[-7, 0, -26.4]], face: -PI / 2 }, { t: 'smg', route: [[7, 0, -22], [7, 0, -30]] }, // the corridor and the wards
  { t: 'shot', route: [[-6, 0, -50]], face: PI }, { t: 'grunt', route: [[6, 0, -60]], face: PI }, // the back hall and the storage room
  { t: 'smg', route: [[-6, 5, -10], [6, 5, -10]] }, { t: 'grunt', route: [[0, 5, -24], [0, 5, -42]] }, // the offices and the corridor above
  { t: 'grunt', route: [[-7, 5, -26.4]], face: -PI / 2 }, { t: 'smg', route: [[7, 5, -38]], face: PI / 2 }, { t: 'shot', route: [[5, 5, -50]], face: PI }, // the wards and the back hall above
  { t: 'smg', cap: true, route: [[0, 5, -30], [-8, 5, -40], [8, 5, -40], [0, 5, -52]] }, // the floor captain, who carries the lab key
  { t: 'grunt', route: [[-6, 5, -60]], face: -PI / 2, lab: true }, { t: 'smg', route: [[6, 5, -62]], face: PI / 2, lab: true }, // inside the laboratory
];
const WARDEN = [[0, 5, -60], [-3.4, 5, -58.6], [3.4, 5, -58.6]]; // where the enforcer and his two men come in

export function makeCure(api) {
  const { G, P, scene, foes, toast, save, addItem } = api, tA = new V(), tB = new V(), noop = () => {};
  const M = { title: 'Mission 3: Visiting Hours', phase: 'street', power: true, clock: 0, lit: 0, open: [false, false, false], tan: 0.3, jam: null, full: false, lamps: [], near: null, film: null, view: null, turning: null, sealed: false, edgy: false, hot: false, edge: 0, lockdown: false, alarm: false, card: false, sound: { rain: 0, hum: 0, siren: 0, wind: 0, city: 0 } };
  let radio = [], told = {}, begun = false, met = false, labOpen = false, movie = null, pell = null, calmT = 0, ended = false, warden = null;
  const alive = () => foes().filter(f => !f.dead), here = (x, y, z, r) => Math.abs(P.ch.pos.y - y) < 1.2 && Math.hypot(P.ch.pos.x - x, P.ch.pos.z - z) < r;
  function spawnPell() { if (pell) return; const ch = new Character(scene, 'pell', null); ch.pos.set(0, 5, -64.3); ch.yaw = ch.a.face = PI; ch.crouch = M.phase === 'warden' ? 1 : 0; ch.animate(0.01); pell = { ch }; }
  const talk = (...l) => { for (const [d, who, text, t] of l) radio.push([d, who, text, t]); };
  const once = (k, ...l) => { if (told[k]) return false; told[k] = true; talk(...l); return true; };

  // ================ starting from a checkpoint ================
  // 1 inside the hall, 2 the key taken, 3 in the laboratory, 4 the Warden is here, 5 he is down and the roof is open
  M.snap = () => ({ phase: M.phase, card: M.card, labOpen, alarm: M.alarm, met, dead: foes().filter(f => f.dead && f.id !== undefined).map(f => f.id), told: { ...told } });
  M.load = (n, m = {}) => {
    M.phase = m.phase || 'street'; M.card = !!m.card; labOpen = !!m.labOpen || ['lab', 'warden', 'escape'].includes(M.phase); M.alarm = !!m.alarm; met = !!m.met; told = m.told || {};
    M.lockdown = M.phase === 'warden'; M.edgy = M.alarm ? rule.wary : false; M.near = M.film = M.view = M.turning = null; M.face = null; movie = null; ended = false; warden = null; calmT = 0; radio.length = 0; begun = false;
    hushed(); title(); fade(0);
    for (const id in doors) doors[id].box.nav = true; // nobody plans a way through a shut door
    setDoor('front', M.phase !== 'street', true); setDoor('lab', labOpen, true); setDoor('roof', M.phase === 'escape', true);
    // the Company men, minus the ones already down
    const dead = new Set(m.dead || []);
    GUARDS.forEach((g, i) => {
      if (dead.has(i) || g.cap && M.card) return;
      const r = g.route[0], f = api.spawn(g.t, r[0], r[2], 0, null, false, g.face ?? rand(0, 6.28), r[1]);
      f.ch.a.style = STYLES[g.t]; Object.assign(f, { id: i, route: g.route, ri: 1, face: g.face ?? 0, cap: !!g.cap, hold: rand(0, 2) });
      if (g.cap) f.maxHp = f.hp = CURE.captain;
    });
    if (M.phase === 'warden') WARDEN.forEach(([x, y, z], i) => { if (dead.has(100 + i)) return; const f = api.spawn(i ? 'grunt' : 'boss', x, z, 0, null, true, PI, y, i ? {} : { hp: CURE.warden }); f.ch.a.style = STYLES[i ? 'grunt' : 'boss']; Object.assign(f, { id: 100 + i, face: PI }); if (!i) { f.warden = true; warden = f; } });
    // Pell, at his desk
    if (pell) { pell.ch.remove(); pell = null; }
    if (['lab', 'warden', 'escape'].includes(M.phase)) spawnPell();
    api.refreshAll();
    if (M.phase === 'street') talk([1.6, 'Wren', 'Pell is at the city hospital. He has the cure. Get it, and get out.', 4]);
    else if (M.phase === 'hall') talk([1.2, 'Wren', 'Company men hold the hospital. The laboratory is on the first floor, behind a locked door.', 4.2]);
  };

  // ================ words ================
  function words(dt) { if (!radio.length) return; radio[0][0] -= dt; if (radio[0][0] > 0) return; const [, who, text, t] = radio.shift(); say(who, text, t); if (who === 'Wren') play('beep', 0.2); if (radio.length) radio[0][0] += t; }

  // ================ films ================
  function show(shots, done, { black = 0.5 } = {}) { api.resetMove(P); P.reload = 0; P.ready = null; P.slow = false; radio.length = 0; movie = { shots, done, i: -1, t: 0, all: 0, black }; M.film = { cam: filmCam, skip: () => { if (movie && movie.all > 0.7) end(); } }; next(); }
  function next() { const q = movie; q.i++; q.t = 0; if (q.i >= q.shots.length) { end(); return; } q.shots[q.i][6]?.(); }
  function end() { const q = movie; if (!q) return; movie = null; M.film = null; hushed(); title(); fade(0); radio.length = 0; q.done(); P.inv = Math.max(P.inv, 1.2); }
  function filmCam(cam) { const q = movie; if (!q) return; const s = q.shots[Math.min(q.i, q.shots.length - 1)], k = ease(clamp(q.t / s[0], 0, 1)); cam.position.set(...s[1]).lerp(tA.set(...s[2]), k); if (cam.fov !== s[5]) { cam.fov = s[5] || 50; cam.updateProjectionMatrix(); } cam.lookAt(tA.set(...s[3]).lerp(tB.set(...(s[4] || s[3])), k)); }
  function filmStep(rdt) { const q = movie; if (!q) return; q.t += rdt; q.all += rdt; P.inv = 1; const len = q.shots.reduce((a, s) => a + s[0], 0), b = q.black; fade(b ? Math.max(1 - q.all / b, 1 - (len - q.all) / b, 0) : 0); if (q.t >= q.shots[q.i][0]) next(); }
  const put = (x, y, z, yaw) => { const c = P.ch; api.resetMove(P); P.mode = 'run'; c.pos.set(x, y, z); c.vel.set(0, 0, 0); c.yaw = P.yaw = yaw; c.a.face = yaw; P.pitch = -0.06; };

  // ================ the phases ================
  function alarm() {
    if (M.alarm) return; M.alarm = true; G.alarms++; M.edgy = rule.wary; play('alarm'); toast('The lockdown is up');
    for (const f of alive()) if (f.state === 'calm') { f.state = 'fight'; f.react = rand(0.5, 2); f.path = null; api.know(f, P.ch.pos, true); }
  }
  function streetStep(dt, p) {
    if (doors.front.want === 0 && here(0, 0, FRONT, CURE.door)) { setDoor('front', true); play('door'); api.refreshAll(); }
    if (p.z < FRONT - 1.5) { M.phase = 'hall'; save(1); toast('Checkpoint saved'); radio.length = 0; talk([0.6, 'Wren', 'Company men hold the hospital. The laboratory is on the first floor, behind a locked door.', 4.2], [4.4, 'Wren', 'The floor captain carries the key.', 3]); }
  }
  function hallStep(dt, p) {
    // the laboratory door
    if (!labOpen && here(0, 5, LAB.z + 1.3, 2.4)) M.near = M.card ? { t: 'Unlock the laboratory', go: () => { labOpen = true; setDoor('lab', true); play('door'); api.refreshAll(); toast('The laboratory is open'); } } : { t: 'Locked. The floor captain carries the key', go: () => { play('empty'); toast('Locked'); } };
    if (M.phase === 'hall' && labOpen && p.z < LAB.z - 0.6 && Math.abs(p.y - 5) < 1) { M.phase = 'lab'; spawnPell(); save(3); toast('Checkpoint saved'); radio.length = 0; talk([0.8, 'Wren', 'Pell is in there. Find him.', 2.6]); }
    // the alarm, after long enough in sight
    const seen = alive().some(f => f.state === 'fight' && f.los);
    if (seen) { calmT += dt; if (calmT > rule.alarm) alarm(); } else calmT = Math.max(0, calmT - dt * 0.5);
  }
  function labStep(dt, p) {
    if (!pell) return; const c = pell.ch, d = Math.hypot(c.pos.x - p.x, c.pos.z - p.z);
    c.vel.set(0, 0, 0); if (d < 6) { let a = Math.atan2(c.pos.x - p.x, c.pos.z - p.z) - c.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); c.yaw += a * Math.min(1, dt * 4); }
    c.aim.set(-Math.sin(c.yaw), 0, -Math.cos(c.yaw)); c.animate(dt);
    if (!met && d < CURE.meet && !movie) meetPell();
  }
  function meetPell() {
    met = true; put(0, 5, -59.6, 0);
    show([
      [3.4, [1.8, 6.3, -58.8], [1.2, 6.2, -59.6], [0, 6, -64.3], [0, 6, -64.3], 40, () => say('Pell', 'Ivaan. They told me you were dead.', 3)],
      [2.6, [-1.6, 6.2, -60.4], [-1, 6.1, -61], [0, 6, -64.3], [0, 6, -64.3], 36, () => say('Ivaan', 'So did they.', 2)],
      [4.6, [0, 6.6, -60.8], [0, 6.4, -61.6], [0, 6, -64.3], [0, 5.9, -64.3], 44, () => say('Pell', 'The cure is close. But the Company does not want a cure. They want the implant in everyone.', 4.8)],
      [3.8, [1.4, 6.3, -61.4], [0.8, 6.2, -62], [0, 6, -64.3], [0, 6, -64.3], 38, () => say('Wren', 'Ivaan, step away from the doctor. That is an order.', 3.6)],
    ], () => {
      M.phase = 'warden'; M.lockdown = true; alarm();
      WARDEN.forEach(([x, y, z], i) => { const f = api.spawn(i ? 'grunt' : 'boss', x, z, 0, null, true, PI, y, i ? {} : { hp: CURE.warden }); f.ch.a.style = STYLES[i ? 'grunt' : 'boss']; Object.assign(f, { id: 100 + i, face: PI }); if (!i) { f.warden = true; warden = f; } });
      if (pell) pell.ch.crouch = 1;
      put(0, 5, -59.6, 0); save(4); toast('Checkpoint saved');
      talk([0.8, 'Wren', 'Whatever he told you, it ends here.', 3], [3.4, 'Pell', 'Run, Ivaan. Please.', 2.6]);
    });
  }
  function wardenStep(dt, p) {
    if (pell) { const c = pell.ch; c.crouch += (1 - c.crouch) * Math.min(1, dt * 5); c.vel.set(0, 0, 0); c.animate(dt); }
    const f = warden && !warden.dead ? warden : alive().find(q => q.warden); warden = f || null;
    M.edge = f ? 1 - f.hp / f.maxHp : 0; M.hot = true;
  }
  function wardenDown() {
    M.phase = 'escape'; M.lockdown = false; M.hot = false; M.edge = 0; warden = null;
    if (pell) pell.ch.crouch = 0;
    setDoor('roof', true); play('door'); api.refreshAll();
    radio.length = 0; talk([0.6, 'Pell', 'Take it. The case is in my desk. Finish what I started.', 3.8], [4, 'Wren', 'Ivaan. We will discuss this when you are out.', 3.4]);
    save(5); toast('Checkpoint saved');
  }
  function escapeStep(dt, p) {
    if (pell) { const c = pell.ch; c.crouch += (0 - c.crouch) * Math.min(1, dt * 5); c.vel.set(0, 0, 0); c.animate(dt); }
    if (!ended && p.y > 9.5 && p.z < HELIPAD.z + 4 && Math.abs(p.x - HELIPAD.x) < CURE.pad) {
      ended = true; put(HELIPAD.x, 10, HELIPAD.z + 3.4, 0);
      show([
        [3.2, [3.4, 11.4, -55.6], [2.6, 11.2, -56.4], [HELIPAD.x, 10.6, HELIPAD.z], [HELIPAD.x, 10.6, HELIPAD.z], 46, () => say('Wren', 'The package is on the pad. Good work, Ivaan.', 3.2)],
        [4, [-2.6, 11.2, -58.4], [-1.8, 11, -59.2], [HELIPAD.x, 10.4, HELIPAD.z], [HELIPAD.x, 10.4, HELIPAD.z], 40, () => say('Wren', 'Ivaan... the Company will want the case. Do not give it to them.', 4)],
      ], () => api.finish());
    }
  }

  // ================ every frame ================
  M.step = (dt, rdt) => {
    const p = P.ch.pos; M.near = null; M.face = null; M.clock += dt;
    if (!begun) { begun = true; if (M.phase === 'street') { title('The city hospital', 'Mission 3: Visiting Hours', 4.2); once('go', [2.2, 'Wren', 'The front doors are watched. Keep to the sides.', 3.4]); } }
    filmStep(rdt);
    if (movie) { if (pell) pell.ch.animate(rdt); for (const f of foes()) if (!f.dead) f.ch.animate(rdt); }
    else {
      words(rdt);
      if (M.phase === 'street') streetStep(dt, p);
      else if (M.phase === 'hall') hallStep(dt, p);
      else if (M.phase === 'lab') { labStep(dt, p); hallStep(dt, p); }
      else if (M.phase === 'warden') wardenStep(dt, p);
      else if (M.phase === 'escape') escapeStep(dt, p);
    }
    const out = outside(p); M.sound.rain = out ? 0.7 : 0.05; M.sound.hum = out ? 0 : 0.22; M.sound.city = out ? 0.5 : 0; M.sound.wind = out ? 0.35 : 0; M.sound.siren = 0;
  };
  M.env = e => e;

  // ================ what the game asks ================
  M.doc = { foe: noop, hurt: noop, struck: () => false, hunting: () => false, awake: () => false, clear: () => { if (pell) { pell.ch.remove(); pell = null; } M.film = null; movie = null; warden = null; hushed(); title(); fade(0); } };
  M.prey = () => null; M.riding = () => false; M.took = M.shot = M.toss = M.heard = noop; M.stop = () => { M.turning = null; };
  M.took = () => { if (M.card) return; M.card = true; toast('The captain\'s key'); play('beep'); api.sting('step'); save(2); toast('Checkpoint saved'); };
  M.killed = (f, dir) => {
    if (f.cap && !M.card) { const q = f.ch.pos; addItem('card', q.x, groundAt(q.x, q.z, q.y + 0.3), q.z, 0); f.cap = false; }
    if (f.warden) wardenDown();
  };
  Object.defineProperty(M, 'boss', { get: () => { const f = warden && !warden.dead && warden.state === 'fight' ? warden : null; return f && !M.film ? { name: 'The Warden', hp: f.hp, maxHp: f.maxHp, shield: f.shield, stun: Math.min(1, f.stun), open: false } : null; } });
  Object.defineProperty(M, 'scene', { get: () => M.phase === 'warden' ? 'boss' : M.phase === 'lab' ? 'dread' : M.phase === 'escape' || M.alarm ? 'chase' : 'mission' });

  // ================ what to do ================
  const ABOUT = {
    street: 'The city hospital. Dr. Pell is inside, working on a cure. The Company reached it first.',
    hall: 'Company men hold the hospital. The laboratory is on the first floor, behind a locked door. The floor captain carries the key.',
    lab: 'Pell is at his desk. He says the Company does not want a cure — it wants the implant in everyone.',
    warden: 'The Company\'s enforcer has come down, with men. His shield shrugs off bullets. Pulse shorts it out.',
    escape: 'The Warden is down. The cure is in Pell\'s desk. The roof door is open — the helipad is the way out.',
  };
  M.objective = () => {
    const o = (short, goal, next = short) => ({ short: M.film ? '' : short, goal, next, text: ABOUT[M.phase] || '' });
    if (M.phase === 'street') return o('Enter the hospital', 'Reach Pell in the laboratory');
    if (M.phase === 'hall') return M.card ? o('Reach the laboratory', 'Reach Pell in the laboratory') : o('Find the lab key', 'Reach Pell in the laboratory');
    if (M.phase === 'lab') return o('Find Pell', 'Reach Pell in the laboratory');
    if (M.phase === 'warden') return o('Survive the Warden', 'Survive');
    return o('Get to the roof', 'Escape with the cure');
  };
  const all = t => [t, t, t];
  M.hint = () => {
    if (M.film || P.hp <= 0) return null; const p = P.ch.pos;
    if (M.phase === 'street' && M.clock < 30) return all('The entrance doors open as you approach. The Company men inside have not seen you yet');
    if (M.phase === 'hall' && !M.card && p.y > 4) return all('The floor captain patrols the first floor. He carries the laboratory key');
    if (M.phase === 'hall' && M.card && !labOpen && p.y > 4 && p.z < -50) return ['Press E at the laboratory door to unlock it', 'Press {b} at the laboratory door to unlock it', 'Tap Use at the laboratory door to unlock it'];
    if (M.phase === 'warden' && warden && warden.shield > 0 && M.clock % 24 < 10) return ['Press 3, then click, for Pulse. It shorts out his shield', 'Hold {lb} and press {y} for Pulse, then tap {lb}. It shorts out his shield', 'Tap Pulse. It shorts out his shield'];
    if (M.phase === 'escape' && p.y < 9) return all('The stairs to the roof are at the back right of the first floor. The roof door is at the top');
    return null;
  };
  return M;
}
