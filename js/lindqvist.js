// Dr. Lindqvist: the chemist behind the drug, the body that is not there, and the thing that hunts the player through the tower.
// While he hunts he cannot be hurt: bullets slow him, blood distracts him, sunlight weakens him, and he hears more than he sees.
// He only loses the player by sight or distance. In the last fight he has a health bar, keeps to the dark and is weak in the sun. See FIGHT.
import * as THREE from 'three';
import { lambert } from './mood.js';
import { refs, props } from './level.js';
import { VOID, WELL0, WELL1, PERCH, outside, storey } from './tower.js';
import { raycast, clearLine, findPath, cellAt, isOpen, pushOut, cellPos, groundAt, nearestOpen } from './physics.js';
import { Character, J } from './character.js';
import { scorch } from './body.js';
import { CLAW, LUNGE, BURN } from './crew.js';
import { EXEC } from './execute.js';
import { rule } from './tier.js';
const V = THREE.Vector3, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), rand = (a, b) => a + Math.random() * (b - a);
// Lists of three go by how many winches have been turned: he gets worse with each one.
export const DOC = {
  prowl: 3, seek: 5.6, walk: [5.8, 6.2, 6.6], // metres a second: wandering, going to a noise, and hunting
  slow: 0.4, slowT: 1, // a bullet leaves him this share of his speed, for this many seconds
  stop: 1, stopNear: 7, pellets: 5, // a shotgun blast from this near, with this many pellets on him, stops him dead
  tell: [0.6, 0.52, 0.45], charge: 10.5, chargeSlow: 0.75, chargeRest: [[3, 4.4], [2.4, 3.6], [1.8, 2.8]], chargeFrom: 4.2, chargeTo: 14, // the warning, the speed, and how far away he will start one
  down: [200, 250, 300], downT: 3.2, // damage in a short time that drops him to one knee, and for how long. It never kills him, but it is time to get out of his sight
  hit: 22, reach: 2.1, swipe: 0.72, swipeAt: 0.5, swipeFrom: 2.4, rest: [1, 0.8, 0.6], // what a hit costs, and the claw swing: length, when it lands, how near he starts it, breather after it
  stun: 3.2, // seconds dazed by running into a wall
  sight: 16, blind: 2.4, far: 26, // how far he notices someone, how far in the cold store, and how far away he loses someone he is after
  guess: 1.5, forget: 4.5, tease: 10, // seconds he still knows where someone went once out of sight, before he gives up on them, and before he leaves someone standing in the light
  calm: [[5, 8], [4, 6], [2.5, 4]], // seconds before he starts again after he has lost someone or been burned
  leapRest: 1.6, // seconds between leaps
};
// The last fight. Lists of four go by how many chains are broken: each one lets in more sun and makes him angrier, though more of the damage gets through.
export const FIGHT = {
  hp: 5000, // his health. What an execution takes is in tier.js
  speed: [7.4, 7.7, 8, 8.2], // metres a second. The player runs at 5.1 and sprints at 8.4
  hit: [22, 23, 24, 26], // health a blow costs the player
  armor: [0.45, 0.55, 0.65, 0.75], // share of the damage that gets through
  tell: [0.48, 0.44, 0.4, 0.36], swing: [0.7, 0.67, 0.64, 0.6], rest: [0.45, 0.36, 0.28, 0.2], combo: [1, 2, 2, 3], // seconds: warning before a charge, a claw swing, and the breather after it. Then how many more swings may follow the first
  chargeRest: [[3.2, 4.8], [2.6, 4], [2, 3.2], [1.5, 2.6]], pounceRest: [[3.2, 4.8], [2.8, 4], [2.2, 3.4], [1.6, 2.8]], pounceFrom: 5, // seconds between charges, and between leaps at someone at least this far off
  temper: [3, 2.4, 1.8, 1.2], // seconds he stalks the edge of the light before he comes in after someone who stands in it
  sun: { speed: 0.55, hit: 0.65, armor: 1.5, stun: 2.2, time: 1.4 }, // in sunlight all of that is multiplied: his speed, his blows, the damage that gets through, how fast it stuns him, and how long his moves and breathers take
  head: 1.5, stunAt: 400, stun: 3.6, brace: 4.5, fade: 30, // damage that stuns him, for how long, seconds before it can build up again, and how fast it wears off
  slow: 0.82, charge: 12, splash: 1.9, // what a bullet leaves of his speed, his charge, and the reach of a landing
};
const K = 1.08, DESK = new V(0, 10, -58.9), ROUND = [DESK, new V(0, 10, -51.6), new V(-6.6, 10, -51.2), new V(0, 10, -51.6)], COLD = p => p.y > 4.4 && p.y < 9 && p.x > 2 && p.z < -14 && p.z > WELL0 && !(p.x > 11 && p.z > -17.2);
const HAUNT = [[[-9, -20], [8, -20], [0, -9], [-9, -31], [8, -31], [0, -42.5], [10, -44.5]], [[-9, -20], [0, -8], [8.6, -12.4], [6.4, -22.6], [-12.4, -36], [12.4, -36], [-8, -51], [8, -51], [0, -62.4]], [[-8, -23], [6, -13], [-9, -14], [-12.4, -36], [12.4, -32], [0, -26.4], [0, -49], [-6, -60.4], [6, -60.4]]];

export function makeDoctor(api, M) {
  const { G, P, scene, spray, play, near, ring, hurtMe, rumble } = api, tA = new V(), tB = new V(), D = { f: null }; const final = () => M.phase === 'final', burns = p => !final() && M.inSun(p); let f = null, slugs = [], body = null, perch = [], scare = 0, stepT = 0;
  D.pos = () => f && f.ch.pos; D.body = () => body && { x: body.x, y: body.y, z: body.z };
  D.hunting = () => !!f && f.phase === 'hunt' && ['hunt', 'windup', 'charge', 'swipe'].includes(f.mode); D.luring = () => !!f && f.mode === 'lure'; D.hot = () => D.hunting() || D.awake(); D.awake = () => !!f && f.phase === 'hunt' && final() && f.awake; D.hp = () => f ? f.hp : 0; D.worn = () => !f ? 0 : Math.max((f.weak || 0) / 3, 1 - f.hp / f.maxHp);
  D.bar = () => ({ name: 'Dr. Lindqvist', hp: f.hp, maxHp: f.maxHp, shield: 0, stun: f.open ? clamp(f.mt / FIGHT.stun, 0, 1) : clamp(f.stag / FIGHT.stunAt, 0, 1), open: f.open }); D.open = () => !!f && f.open; D.age = () => f ? f.age : 0;
  D.fighting = D.hot;

  D.load = (phase, at, hp) => {
    for (const s of slugs) s.m.removeFromParent(); slugs = []; scare = 0; body = at ? new V(at.x, at.y, at.z) : null; perch = PERCH.filter(q => { const i = cellAt(q.x, q.z, q.y); return isOpen(i) && Math.abs(cellPos(i).y - q.y) < 0.3; });
    const c = new Character(scene, 'lind', null, K), r = new Character(scene, 'risen', null, K); r.group.visible = false; scorch(r.body, 0);
    f = D.f = { type: 'lind', d: api.FOE.lind, ch: c, risen: r, hp: FIGHT.hp, maxHp: FIGHT.hp, stag: 0, brace: 0, rage: 0, lit: false, temper: 0, brave: 0, open: false, dying: false, awake: false, fair: false, half: false, pounce: 3, combo: 0, room: 9, state: 'calm', phase: 'back', noExec: false, dead: false, t: 0, slow: 0, halt: 0, mode: 'lurk', mt: 0, cd: 2.5, sp: 0, shield: 0, shove: 0, stun: 0, burst: 0, tell: 0, fooled: 0, los: false, pellets: 0, path: null, pt: 0, ri: 0, hold: 3, see: 0, last: new V(), lost: 0, calm: 0, leapT: 0, age: 0, think: 0, tease: 0 };
    c.pos.copy(DESK); c.yaw = Math.PI; c.animate(0.01); api.foes().push(f);
    if (phase === 'out') { c.pos.copy(body || DESK); c.pos.y = groundAt(c.pos.x, c.pos.z, c.pos.y + 0.3); c.animate(0.01); f.phase = 'down'; f.t = 9; f.dead = true; c.ragdoll(tA.set(0, 0, 1.4), 1.3); }
    else if (phase === 'roof' || phase === 'final') { swap(); prowl(true); if (phase === 'roof' && !M.lit) hears(P.ch.pos, true); /* no winch turned yet: he is already on his way */ if (phase === 'final') D.toWell(hp || undefined); }
  };
  D.clear = () => { f?.risen?.remove(); };
  function swap() { const a = f.ch, b = f.risen; if (!b) return; b.pos.copy(a.pos); b.yaw = b.a.face = a.yaw; b.group.visible = true; a.remove(); f.ch = b; f.risen = null; b.animate(0.01); }
  const far = (min, fl) => { let b = null, bs = -1; for (const q of perch) { if (fl !== undefined && storey(q.y + 0.1) !== fl || burns(q)) continue; const d = tA.copy(q).distanceTo(P.ch.pos), s = d < min ? d - 50 : -Math.abs(d - min - 5) + rand(0, 6); if (!b || s > bs) { bs = s; b = q; } } return b; };
  function prowl(place) { // out of sight, and quiet for a while
    f.phase = 'hunt'; f.state = 'fight'; f.dead = false; f.noExec = true; f.mode = 'lurk'; f.goal = null; f.path = null; f.calm = rand(...by(DOC.calm)); f.tease = 0; f.ch.act = null; if (place) { const q = far(18) || far(8); if (q) f.ch.pos.copy(q); f.ch.alert = true; }
  }

  const by = l => l[Math.min(l.length - 1, final() ? f.rage : M.lit)], sun = k => f.lit ? FIGHT.sun[k] : 1; // how angry he is, and what the light does to him in the last fight

  // ================ before: he walks about in his locked office, between his desk and the bookshelves ================
  D.alarm = () => { f.watch = true; };
  function backStep(dt) {
    const c = f.ch, me = P.ch, t = f.watch ? DESK : ROUND[f.ri % 4]; c.vel.set(0, 0, 0);
    if (f.exec) { f.exec.t = Math.max(0.4, P.exec?.t ?? 1); c.victim = f.exec; c.animate(dt); return; }
    const turn = (yaw, k) => { c.yaw = wrap(c.yaw + wrap(yaw - c.yaw) * (1 - Math.exp(-dt * k))); }; f.hold -= dt;
    if (f.hold <= 0) { const l = Math.hypot(t.x - c.pos.x, t.z - c.pos.z); if (l < 0.15) { if (!f.watch) { f.hold = [8, 0, 11, 0][f.ri % 4]; f.at4 = f.ri++ % 4; } } else { c.vel.set((t.x - c.pos.x) / l * 1.15, 0, (t.z - c.pos.z) / l * 1.15); turn(Math.atan2(-c.vel.x, -c.vel.z), 5); c.pos.addScaledVector(c.vel, dt); pushOut(c.pos, 0.33, 1.7); } }
    else turn(f.watch ? Math.PI : f.at4 === 2 ? Math.PI / 2 : 0, 3); // he has his back to the door, at the desk and at the shelves. Once the alarm is out he stands at his desk and watches it
    f.los = clearLine(c.p[J.head], me.p[J.chest], {}); c.aimW = 0; c.aim.set(-Math.sin(c.yaw), 0, -Math.cos(c.yaw)); c.pos.y = groundAt(c.pos.x, c.pos.z, c.pos.y + 0.2); c.animate(dt);
  }
  function drop(dir, pt) {
    const c = f.ch; f.phase = 'down'; f.t = 0; f.dead = true; f.exec = null; c.victim = null; api.hitMark('kill'); play('kill'); G.kills++; G.stop = 0.085; G.shake = Math.max(G.shake, 0.16);
    spray(pt, tB.copy(dir).multiplyScalar(0.8), 18, '#7d1512', { speed: 5, spread: 0.4, size: 0.045, life: 0.6 }); tB.copy(dir).setY(0).normalize().multiplyScalar(3.1); tB.y = 0.6; c.ragdoll(tB.clone(), pt.y - c.pos.y);
  }

  // ================ being shot ================
  D.hurt = (dmg, head, dir, pt, src) => {
    const c = f.ch; if (f.phase === 'back') { if (head) G.heads++; drop(dir, pt); return; }
    if (f.phase !== 'hunt' || f.mode === 'gone') return; if (final()) { wound(dmg, head, dir, pt, src); return; } api.hitMark('hit'); play('hit', 0.8); spray(pt, tB.copy(dir).multiplyScalar(-0.4), 7, '#3a0d14', { speed: 3, spread: 0.5, size: 0.035, life: 0.4 });
    if (f.calm > 0 && f.mode === 'lurk') { f.run = 3; } else if (['lurk', 'seek', 'lure'].includes(f.mode) && !(f.breakT > 0)) spot(); if (src === 'melee') { f.slow = Math.max(f.slow, 0.5); c.hit(dir, pt, 0.8); return; } if (f.mode === 'leap') return;
    f.slow = DOC.slowT; c.hit(dir, pt, 0.5); if (f.brace <= 0 && f.mode !== 'burn' && f.mode !== 'stun' && src !== 'guard') { f.stag += dmg * (head ? 1.5 : 1); f.calmT = 1.6; if (f.stag >= by(DOC.down)) { stunned(DOC.downT); return; } } if (f.mode === 'stun') return; if (P.w === 'shotgun' && src !== 'guard') { if (G.time - f.shellAt > 0.12 || f.shellAt === undefined) { f.pellets = 0; f.shellAt = G.time; } if (++f.pellets === DOC.pellets && c.pos.distanceTo(P.ch.pos) < DOC.stopNear) { f.halt = DOC.stop; if (f.mode !== 'burn') f.mode = 'hunt'; c.act = null; f.cd = Math.max(f.cd, 1.5); c.flinch = { dir: tB.copy(dir).setY(0).normalize().clone(), kind: 2, dur: 0.7 }; f.kb = tB.clone().multiplyScalar(3); } }
  };
  function wound(dmg, head, dir, pt, src) { // the last fight: he has health, and enough damage in a short time stuns him
    if (f.dying) return; const c = f.ch, ex = src === 'execute'; f.awake = true; if (['lurk', 'seek'].includes(f.mode)) spot(); dmg = ex ? rule.exec : dmg * by(FIGHT.armor) * (f.lit ? sun('armor') : rule.armor) * (head ? FIGHT.head : 1); f.hp -= dmg; api.hitMark(head || ex ? 'head' : 'hit'); play(head ? 'head' : 'hit', 0.9);
    spray(pt, tB.copy(dir).multiplyScalar(-0.4), ex ? 30 : head ? 16 : 9, '#4a0d14', { speed: 3.6, spread: 0.6, size: 0.04, life: 0.5 });
    if (f.hp <= 0) { f.hp = 0; f.dying = true; stunned(); return; }
    if (f.hp < f.maxHp / 2 && !f.half) { f.half = true; api.save(5); api.toast('Checkpoint saved'); }
    if (ex) { f.open = false; f.noExec = true; f.stag = 0; f.brace = FIGHT.brace; f.mode = 'hunt'; f.halt = 1.5; f.cd = Math.max(f.cd, 2.5); f.pounce = Math.max(f.pounce, 2.5); f.path = null; c.act = null; const d = tB.copy(dir).setY(0).normalize().clone(); f.kb = d.clone().multiplyScalar(7); c.flinch = { dir: d, kind: 2, dur: 0.9 }; near('shriek', c.pos, 1, 60); G.shake = Math.max(G.shake, 0.35); return; }
    if (!f.open) { c.hit(dir, pt, src === 'melee' ? 0.8 : 0.4); if (src !== 'melee') f.slow = 0.35; if (f.brace <= 0) { f.stag += dmg * sun('stun'); f.calmT = 1.6; if (f.stag >= FIGHT.stunAt) stunned(); } } else c.hit(dir, pt, 0.5);
  }
  const earn = n => { P.charge = Math.min(100, P.charge + n); };
  function stunned(T = FIGHT.stun) { // on his knees and open to the knife
    const c = f.ch; if (f.mode === 'leap') { f.due = true; return; } f.due = false; if (!f.dying) earn(rule.knee); f.mode = 'stun'; f.mt = f.dying ? 0.7 : T; f.knee = { move: EXEC.kneel, t: 0.12 }; f.stag = 0; f.open = final() && !f.dying; f.noExec = !f.open; f.path = f.kb = f.prey = null; f.halt = 0; f.combo = 0; c.act = null; c.flinch = { dir: new V(-P.ch.pos.x + c.pos.x, 0, -P.ch.pos.z + c.pos.z).normalize(), kind: 2, dur: 0.6 }; near('shriek', c.pos, 1.1, 60); play('land', 0.9); ring(c.pos, 1.4, '#ffd27a'); G.stop = Math.max(G.stop, 0.07); G.shake = Math.max(G.shake, 0.3); api.rumble(0.8, 160);
  }
  D.struck = (b, end) => { if (!f || f.phase !== 'hunt') return false; const c = f.ch; if (Math.abs(c.pos.x - b.p.x) > 4 || Math.abs(c.pos.z - b.p.z) > 4) return false; const h = c.hitTest(b.p, end); if (!h) return false; f.slow = DOC.slowT; tA.lerpVectors(b.p, end, h.s); spray(tA, b.d, 5, '#3a0d14', { speed: 3, size: 0.035, life: 0.4 }); if (f.mode !== 'charge' && Math.random() < 0.3) f.angry = 4; return true; };

  // ================ the body, and what became of it ================
  D.vanishBody = () => { const c = f.ch; body ||= c.p[J.pel].clone(); c.group.visible = false; f.phase = 'gone'; };
  function downStep(dt) {
    const c = f.ch, q = c.p[J.pel]; f.t += dt; c.stepRag(dt); if (f.t < 1.2 || body && f.t > 8) return; const still = c.rag && c.rag.v[J.pel].length() < 0.4 || f.t > 6; if (!still || body && f.settled) return;
    f.settled = true; body = new V(clamp(q.x, -13, 13), groundAt(q.x, q.z, q.y + 0.2), q.z); const flat = cellPos(nearestOpen(body.x, body.z, body.y)); if (Math.abs(flat.y - body.y) > 0.35) body.set(flat.x, flat.y, flat.z); /* not on top of a railing */ M.fell(body); if (f.t < 8) { api.save(2); api.toast('Checkpoint saved'); }
  }
  const RISE = 7.2; // he lands in front of the player, the bullets fall out of him, and he smiles
  D.reveal = () => {
    swap(); const me = P.ch, c = f.ch; let at = null; const yaw = P.yaw; for (const a of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4, 3.1]) for (const d of [2.7, 2.2]) { if (at) break; const x = me.pos.x - Math.sin(yaw + a) * d, z = me.pos.z - Math.cos(yaw + a) * d, i = cellAt(x, z, me.pos.y); if (isOpen(i) && Math.abs(cellPos(i).y - me.pos.y) < 0.4 && clearLine(tA.copy(me.pos).setY(me.pos.y + 1.2), tB.set(x, me.pos.y + 1.2, z), { rail: true })) at = new V(x, cellPos(i).y, z); }
    f.at = at || me.pos.clone().add(tA.set(0, 0, 2)); f.phase = 'show'; f.t = 0; f.dead = false; f.sgn = 1; const back = tA.copy(f.at).sub(me.pos).setY(0).normalize(), side = tB.set(back.z, 0, -back.x); const room = s => { const h = raycast(tA.copy(f.at).setY(f.at.y + 1), side.clone().multiplyScalar(s), 3.2, { glass: true, rail: true }); return h ? h.t : 3.2; }; f.sgn = room(1) >= room(-1) ? 1 : -1; f.room2 = Math.min(3, Math.max(room(1), room(-1))) - 0.35;
    c.pos.copy(f.at); c.pos.y += 4; c.yaw = c.a.face = Math.atan2(-(me.pos.x - f.at.x), -(me.pos.z - f.at.z)); c.group.visible = true; api.resetMove(P); P.reload = 0; P.ready = null; P.slow = false; P.yaw = me.a.face = me.yaw = Math.atan2(-(f.at.x - me.pos.x), -(f.at.z - me.pos.z)); P.pitch = 0; M.film = { cam: showCam }; play('dive', 0.6);
  };
  function showStep(dt) {
    const c = f.ch, t0 = f.t, t = f.t += dt, hit = a => t0 < a && t >= a, me = P.ch; c.pos.copy(f.at); c.pos.y = f.at.y + 4 * Math.max(0, 1 - (t / 0.42) ** 2); c.air = t < 0.42 ? 1 : 0; c.vel.set(0, 0, 0); c.crouch = t < 0.42 ? 0.4 : 1 - ease(1.1, 2.6, t); c.aimW = ease(4.4, 5, t); tA.copy(me.p[J.head]).sub(c.p[J.head]).normalize(); if (t < 2.2) tA.set(-Math.sin(c.yaw), -0.8, -Math.cos(c.yaw)).normalize(); c.aim.lerp(tA, Math.min(1, dt * 4)).normalize(); me.vel.set(0, 0, 0); if (c.squash !== undefined && hit(0.42)) c.squash = 1;
    if (hit(0.42)) { play('slam2', 0.8); play('land', 1.2); G.shake = 0.5; rumble(1, 200); ring(f.at, 1.5, '#8b7a7a'); spray(f.at, { x: 0, y: 0.6, z: 0 }, 24, '#9a9390', { speed: 3, spread: 1, size: 0.05, life: 0.7 }); } if (hit(1.3)) play('creak', 0.8); if (hit(2.2)) api.sting('shown'); if (hit(5.2)) play('growl', 1.1);
    c.animate(dt); for (const at of [2.7, 3, 3.25, 3.6, 3.85]) if (hit(at)) { const p = c.p[J.chest].clone().lerp(c.p[J.pel], rand(0, 0.7)).addScaledVector(tB.set(-Math.sin(c.yaw), 0, -Math.cos(c.yaw)), 0.15); p.x += rand(-0.09, 0.09); const m = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.036, 8), lambert({ color: '#d9b36a', emissive: '#4a3614' })); m.position.copy(p); scene.add(m); slugs.push({ m, y: f.at.y, v: new V(-Math.sin(c.yaw) * 0.5 + rand(-0.3, 0.3), 0.3, -Math.cos(c.yaw) * 0.5 + rand(-0.3, 0.3)) }); spray(p, { x: 0, y: 0.6, z: 0 }, 5, '#5a1016', { speed: 1, size: 0.02, life: 0.4 }); play('squelch', 0.8); }
    if (t >= RISE) { M.film = null; f.age = 0; M.start(); prowl(); f.leapT = 0; f.halt = 0; spot(); wind(); } // he comes straight at the player, with the usual warning before a charge
  }
  function showCam(cam) {
    const t = f.t, c = f.ch, y = f.at.y, fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw), rx = -fz * f.sgn, rz = fx * f.sgn, w = f.room2; let fov;
    if (t < 2.5) { fov = 50; cam.position.set(f.at.x + fx * 1.7 + rx * w * 0.6, y + 0.5 + t * 0.1, f.at.z + fz * 1.7 + rz * w * 0.6); cam.lookAt(f.at.x, y + 0.75 + 0.35 * ease(1.1, 2.6, t), f.at.z); }
    else if (t < 4.5) { const q = tA.copy(c.p[J.chest]).lerp(c.p[J.pel], 0.45); fov = 33; cam.position.set(q.x + fx * 1.05 + rx * 0.4, q.y + 0.05, q.z + fz * 1.05 + rz * 0.4); cam.lookAt(q.x, q.y - 0.05 * (t - 2.5), q.z); }
    else { const h = c.p[J.head]; fov = 27 - (t - 4.5) * 1.6; cam.position.set(h.x + fx * 1.2 + rx * 0.3, h.y - 0.08, h.z + fz * 1.2 + rz * 0.3); cam.lookAt(h.x, h.y - 0.03, h.z); }
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
  }
  function slugStep(dt) { for (const s of slugs) { if (s.still) continue; s.v.y -= 9 * dt; s.m.position.addScaledVector(s.v, dt); s.m.rotation.x += dt * 14; if (s.m.position.y < s.y + 0.04) { s.m.position.y = s.y + 0.04; if (s.v.y < -0.6) play('plink', 0.8); else s.still = true; s.v.multiplyScalar(0.4).y *= -0.7; } } }

  // ================ what he knows ================
  const on = () => !!f && f.phase === 'hunt' && !M.film && P.hp > 0;
  function spot() { if (f.mode !== 'hunt') play('hiss2', 0.8); f.mode = 'hunt'; f.after = null; f.lost = 0; f.last.copy(P.ch.pos); f.path = null; f.ch.act = null; f.calm = 0; f.cd = Math.max(f.cd, 1.2); }
  function hears(p, sure) { f.after = null; f.goal = new V(p.x, p.y, p.z); if (!sure) { f.goal.x += rand(-1, 1); f.goal.z += rand(-1, 1); } if (f.mode !== 'seek' && !scare) { near('growl', f.ch.pos, 0.8, 34); scare = 5; } f.mode = 'seek'; f.path = null; f.look = 0; }
  D.heard = (p, r) => { if (!on() || final() && !f.awake || f.calm > 0 || f.after || !['lurk', 'seek'].includes(f.mode)) return; const c = f.ch.pos; if (Math.hypot(p.x - c.x, p.z - c.z, (p.y - c.y) * 1.3) < r * 1.25) hears(p); };
  D.shots = (p, now) => { if (!on()) return; f.men = p; if (now) f.raid = p; }; // they shoot often enough and nothing turns him from it, not even the player: men behind a barricade are worth breaking in for
  D.called = (w, k) => { if (!on() || f.calm > 0 || !['lurk', 'seek'].includes(f.mode) || f.mode === 'seek' && f.goal?.w === w) return; hears({ x: w.fx, y: w.y, z: w.fz }, true); f.goal.w = w; }; // a winch: he always comes, once he has got his breath back
  D.smell = p => { if (!on() || final()) return; const c = f.ch.pos; if (['charge', 'windup', 'burn'].includes(f.mode)) { f.then = p.clone(); return; } if (p.distanceTo(c) > (f.mode === 'hunt' ? 16 : 30)) return; f.mode = 'lure'; f.goal = p.clone(); f.eat = 0; f.path = null; f.ch.act = null; near('growl', c, 0.8); };
  D.lit = n => { f.path = null; near('shriek', f.ch.pos, 0.8, 60); if (f.mode !== 'gone') { if (burns(f.ch.pos)) singe(); else if (f.mode !== 'leap') flee(); } f.calm = 4; };
  const sees = () => { const c = f.ch, me = P.ch; if (P.hp <= 0) return false; if (final() && !f.awake) return false; tA.copy(me.pos).sub(c.pos); const d = tA.length(); if (['hunt', 'windup', 'charge', 'swipe', 'leap', 'stun'].includes(f.mode)) return d < DOC.far && clearLine(c.p[J.head], me.p[J.chest], {}); /* once he is after someone, only walls and distance save them */ const ahead = (-Math.sin(c.yaw) * tA.x - Math.cos(c.yaw) * tA.z) / (d || 1); const low = P.crouch || P.mode === 'cover', r = (COLD(me.pos) || COLD(c.pos) ? DOC.blind : DOC.sight * (low ? 0.45 : 1) * (burns(me.pos) ? 1.4 : 1)) * (f.calm > 0 ? 0.45 : 1); return d < r && (ahead > -0.1 || d < 2.4 && !low) && clearLine(c.p[J.head], me.p[J.chest], {}); };

  // ================ getting about ================
  const well = p => Math.abs(p.x) < 14 && p.z < WELL0 && p.z > WELL1, deny = i => { const q = cellPos(i); return outside(q) || M.inSun(q); }, bare = { skip: b => b.prop || b.glass || b.chain };
  function toward(g, sp, dt) { // walks, climbs the stairs, or leaps when another storey is quicker. Returns true once there
    const c = f.ch, p = c.pos, up = Math.abs(g.y - p.y) > 2.2, flat = Math.hypot(g.x - p.x, g.z - p.z); f.want = 0; if (!up && flat < 0.7) return true;
    if (up && M.lit > 0 && f.leapT <= 0) { const from = nearest(p, storey(p.y + 0.2)), to = landing(g, from); if (from && to) { if (Math.hypot(from.x - p.x, from.z - p.z) < 1.4) { leap(to); return false; } walk(from, sp, dt); return false; } }
    walk(g, sp, dt); return !!f.path && !f.path.length && !up && flat < 2;
  }
  function walk(g, sp, dt) {
    const c = f.ch; f.pt -= dt; if (f.pt <= 0 || !f.path) { let p = !final() || f.brave <= 0 ? findPath(c.pos.x, c.pos.z, g.x, g.z, deny, c.pos.y, g.y) : null; if (final()) { const q = findPath(c.pos.x, c.pos.z, g.x, g.z, i => outside(cellPos(i)), c.pos.y, g.y); if (q && (!p || p.length > q.length * 1.8 + 8)) { p = q; f.brave = Math.max(f.brave, 1.5); } } /* in the last fight he crosses the light if there is no way round it, or only a long one */ f.path = p ? p.slice(1) : null; f.pt = Math.abs(g.y - c.pos.y) > 2 ? 0.9 : 0.24; f.stuck = p ? 0 : (f.stuck || 0) + 1; if (!p) f.pt = 0.4; }
    while (f.path?.length && Math.hypot(f.path[0].x - c.pos.x, f.path[0].z - c.pos.z) < 0.4) f.path.shift(); const n = f.path?.[Math.min(1, f.path.length - 1)]; if (!n) return; const x = n.x - c.pos.x, z = n.z - c.pos.z, l = Math.hypot(x, z); if (l > 0.1) { f.go.set(x / l, 0, z / l); f.want = sp; }
  }
  const nearest = (p, fl) => { let b = null, bd = 1e9; for (const q of perch) if (storey(q.y + 0.1) === fl && !burns(q)) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; b = q; } } return b; };
  function landing(g, from) { let b = null, bs = 1e9; const fl = storey(g.y + 0.1); for (const q of perch) { if (storey(q.y + 0.1) !== fl || burns(q)) continue; const me = tA.copy(q).distanceTo(P.ch.pos); let s = Math.hypot(q.x - g.x, q.z - g.z) + (me < 3.5 ? 12 : 0); if (from && Math.hypot(q.x - from.x, q.z - from.z) < 7) s += 14; if (s < bs) { bs = s; b = q; } } return b; } // not straight above: a floor is in the way
  function leap(to) { const c = f.ch; f.was = f.mode; f.mode = 'leap'; f.from = c.pos.clone(); f.to = new V(to.x, to.y, to.z); f.lt = 0; f.T = 0.5 + f.from.distanceTo(f.to) * 0.035; f.leapT = DOC.leapRest; f.path = null; c.act = null; near('swing', c.pos, 1.3, 40); near('dive', c.pos, 1, 30); }
  function leapStep(dt) {
    const c = f.ch; f.lt += dt; const k = Math.min(1, f.lt / f.T); tA.copy(c.pos); c.pos.lerpVectors(f.from, f.to, k); c.pos.y += Math.sin(Math.PI * k) * (1.4 + Math.max(0, f.to.y - f.from.y) * 0.25); c.vel.copy(c.pos).sub(tA).divideScalar(Math.max(dt, 1e-3)).setY(0); c.air = 1; c.vyAnim = k < 0.5 ? 4 : -4; c.yaw = Math.atan2(-(f.to.x - f.from.x), -(f.to.z - f.from.z));
    if (k >= 1) { c.air = 0; c.pos.copy(f.to); near('land', c.pos, 1.3, 34); near('thud', c.pos, 1, 40); if (c.pos.distanceTo(P.ch.pos) < 9) G.shake = Math.max(G.shake, 0.25); spray(c.pos, { x: 0, y: 0.5, z: 0 }, 10, '#9a9390', { speed: 2, spread: 1, size: 0.05, life: 0.5 }); if (f.slam) { f.slam = false; ring(c.pos, FIGHT.splash, '#c0392b'); G.shake = Math.max(G.shake, 0.4); tA.copy(P.ch.pos).sub(c.pos); if (Math.abs(tA.y) < 1.4 && tA.setY(0).length() < FIGHT.splash) hitPlayer(tA.normalize().clone()); f.halt = by(FIGHT.rest) * sun('time'); f.was = 'hunt'; f.wait2 = f.halt; }
      f.mode = ['windup', 'charge', 'swipe'].includes(f.was) ? 'hunt' : f.was === 'gone' ? 'lurk' : f.was; f.halt = f.wait2 || (f.was === 'hunt' ? 0.35 : 0); f.wait2 = 0; if (f.due) stunned(); }
    c.animate(dt);
  }
  function flee() { // breaks off, into the dark
    if (final()) return; const q = far(16); f.tease = 0; f.calm = rand(...by(DOC.calm)); f.ch.act = null; f.kb = null; if (q && M.lit > 0 && nearest(f.ch.pos, storey(f.ch.pos.y + 0.2)) && well(f.ch.pos)) { f.mode = 'lurk'; f.goal = null; leap(q); f.was = 'lurk'; } else { f.mode = 'lurk'; f.goal = q && new V(q.x, q.y, q.z); f.run = 4; }
  }
  function singe() { const c = f.ch; f.mode = 'burn'; f.mt = 1; c.act = { clip: BURN, t: 0 }; near('sizzle', c.pos, 1); near('shriek', c.pos, 1, 60); spray(c.p[J.chest], { x: 0, y: 1, z: 0.4 }, 26, '#4a4248', { speed: 2.4, size: 0.09, life: 1.1, g: -1 }); spray(c.p[J.chest], { x: 0, y: 0.6, z: 0.4 }, 16, '#ff9a4a', { speed: 3, size: 0.04, life: 0.5 }); f.goal = darkTo(c.pos); }
  function darkTo(p) { for (let r = 0.5; r < 16; r += 0.7) { let b = null, bd = 1e9; for (let a = 0; a < 16; a++) { const x = p.x + Math.cos(a * Math.PI / 8) * r, z = p.z + Math.sin(a * Math.PI / 8) * r, i = cellAt(x, z, p.y); if (!isOpen(i)) continue; const q = cellPos(i); if (Math.abs(q.y - p.y) > 1.5 || deny(i)) continue; const d = Math.hypot(q.x - f.ch.pos.x, q.z - f.ch.pos.z); if (d < bd) { bd = d; b = q; } } if (b) return new V(b.x, b.y, b.z); } return null; } // the nearest place out of the sun

  // ================ guards ================
  D.preyFor = g => { if (g.type === 'lind' || !f || f.phase !== 'hunt' || g.actor || M.film) return null; const d = f.ch.pos.distanceTo(g.ch.pos); return d < 12 && Math.abs(f.ch.pos.y - g.ch.pos.y) < 2.5 && d < P.ch.pos.distanceTo(g.ch.pos) * 1.4 && clearLine(g.ch.p[J.head], f.ch.p[J.chest], {}) ? f.ch : null; };
  function victim() { let b = null, bd = 9; for (const o of api.foes()) if (o !== f && !o.dead && !o.actor && !(o.panic && f.fed > 0) && Math.abs(o.ch.pos.y - f.ch.pos.y) < 1.5) { const d = o.ch.pos.distanceTo(f.ch.pos); if (d < bd && clearLine(f.ch.p[J.head], o.ch.p[J.chest], {})) { bd = d; b = o; } } return b; }

  // ================ the hunt ================
  function hitPlayer(dir) { if (P.hp <= 0 || P.inv > 0 || P.god) return false; M.stop();
    hurtMe((final() ? by(FIGHT.hit) * sun('hit') : DOC.hit) * rule.doc, f.ch.pos); play('slash', 0.8); if (P.hp <= 0) return true; api.resetMove(P); P.mode = 'fall'; P.vy = 2.8; P.ch.vel.set(dir.x * 6.5, 0, dir.z * 6.5); P.inv = 0.7; return true; }
  function huntStep(dt) {
    const c = f.ch, me = P.ch.pos, dx = me.x - c.pos.x, dy = me.y - c.pos.y, dz = me.z - c.pos.z, dist = Math.hypot(dx, dz) || 1, level = Math.abs(dy) < 1.3 || dy > 0 && dy < 2.8 && P.mode === 'run' && P.ch.p[J.pel].y - c.pos.y < 3.8, // nobody is out of his reach on top of a shelf
      safe = burns(me) || outside(me), last = final();
    if (f.exec) { f.exec.t = Math.max(0, P.exec?.t ?? 1); c.victim = f.exec; c.vel.set(0, 0, 0); c.aimW += (0 - c.aimW) * Math.min(1, dt * 14); c.animate(dt); return; } // held by the player
    f.brace -= dt; f.calmT = (f.calmT || 0) - dt; if (f.calmT <= 0 && !f.open) f.stag = Math.max(0, f.stag - FIGHT.fade * dt); if (last) { fightStep(dt); if (M.film) return; }
    f.age += dt; f.slow -= dt; f.halt -= dt; f.mt -= dt; f.cd -= dt; f.leapT -= dt; f.calm -= dt; f.fed = (f.fed || 0) - dt; f.run = (f.run || 0) - dt; f.breakT = (f.breakT || 0) - dt; scare = Math.max(0, scare - dt); c.alert = true; f.go ||= new V(); f.go.set(0, 0, 0); f.want = 0; f.sp = 0;
    if (f.mode === 'leap') { leapStep(dt); return; }
    if (f.raid && f.halt <= 0 && ['lurk', 'seek', 'hunt'].includes(f.mode)) { const q = f.raid; f.raid = f.men = null; f.calm = 0; f.breakT = 10; hears(q, true); ram(f.goal); }
    if ((f.think -= dt) <= 0) { f.think = 0.14; f.los = clearLine(c.p[J.head], P.ch.p[J.chest], {}); f.see = sees(); f.prey = final() ? null : victim(); if (f.prey?.panic && f.see && f.prey.ch.pos.distanceTo(c.pos) > dist * 0.6) f.prey = null; } // the player comes first, unless a guard is right there
    const turn = (yaw, k) => { c.yaw = wrap(c.yaw + wrap(yaw - c.yaw) * (1 - Math.exp(-dt * k))); }, at = f.prey ? f.prey.ch.pos : me, ax = at.x - c.pos.x, az = at.z - c.pos.z, face = k => turn(Math.atan2(-ax, -az), k), ahead = k => { if (f.want) turn(Math.atan2(-f.go.x, -f.go.z), k); }, drag = f.slow > 0 ? last ? FIGHT.slow : DOC.slow : 1, speed = by(last ? FIGHT.speed : DOC.walk) * drag * sun('speed'), roam = last ? speed * 0.8 : 0;
    if (c.act?.clip === BURN) c.act.t = Math.min(0.95, c.act.t + dt * 0.9); if (f.kb) { tA.copy(c.pos).addScaledVector(f.kb, dt); if (!burns(tA)) c.pos.copy(tA); f.kb.multiplyScalar(Math.exp(-dt * 4.5)); if (f.kb.lengthSq() < 0.3) f.kb = null; }
    if (!c.act && ['windup', 'charge', 'swipe'].includes(f.mode)) f.mode = 'hunt'; // something broke the move off
    if (!['burn', 'charge'].includes(f.mode) && burns(c.pos)) singe();
    if (f.mode === 'burn') { if (f.goal) { const l = Math.hypot(f.goal.x - c.pos.x, f.goal.z - c.pos.z); if (l > 0.3) { f.go.set((f.goal.x - c.pos.x) / l, 0, (f.goal.z - c.pos.z) / l); f.want = 9; } } if (f.mt <= 0 && !burns(c.pos)) { c.act = null; flee(); } else if (f.mt < -3) { const q = far(8); if (q) { c.pos.copy(q); } c.act = null; f.mode = 'lurk'; } else if (f.mt < -0.4) f.goal = darkTo(c.pos); }
    else if (f.mode === 'stun') { face(5); f.knee.t += ((f.mt < 0.35 && !f.dying ? 0.1 : 0.42 + Math.sin(f.age * 3) * 0.05) - f.knee.t) * Math.min(1, dt * 9); c.victim = f.knee; if (f.mt <= 0 && !f.dying) { f.open = false; f.noExec = true; f.mode = 'hunt'; f.brace = FIGHT.brace; f.halt = 0.3; f.cd = Math.max(f.cd, 1.5); near('growl', c.pos, 1.1, 40); } }
    else if (f.halt > 0) { if (f.mode === 'hunt') face(3); if (f.halt <= dt) f.daze = false; }
    else if (f.mode === 'windup') {
      c.act.t = 0.42 * clamp(1 - f.mt / f.tell0, 0, 1); if (f.ram) turn(Math.atan2(-(f.ram.x - c.pos.x), -(f.ram.z - c.pos.z)), 9); else if (f.mt > 0.14) face(9); if (f.mt <= 0 && f.jump) { f.jump = false; const t = 0.75, q = tA.copy(me).addScaledVector(P.ch.vel, t * 0.7).setY(0), i = nearestOpen(q.x, q.z, me.y), at = cellPos(i); leap(Math.abs(at.y - me.y) < 1.2 ? at : { x: me.x, y: groundAt(me.x, me.z, me.y + 0.2), z: me.z }); f.was = 'hunt'; f.slam = true; f.T = t; f.pounce = rand(...by(FIGHT.pounceRest)); ring(f.to, FIGHT.splash, '#c0392b'); }
      else if (f.mt <= 0) { f.mode = 'charge'; f.dir = new V(-Math.sin(c.yaw), 0, -Math.cos(c.yaw)); f.left = (f.ram ? Math.hypot(f.ram.x - c.pos.x, f.ram.z - c.pos.z) : Math.hypot(ax, az)) + 3.4; if (!f.ram && !final()) { const h = raycast(tA.set(c.pos.x, c.pos.y + 0.9, c.pos.z), f.dir, 13); if (h?.box?.prop?.barricade) f.left = Math.max(f.left, h.t + 2); } /* a barricade behind the player will not stop him */ f.ram = null; f.done = f.missed = false; near('swing', c.pos, 1.6); }
    } else if (f.mode === 'charge') charge(dt, dist, level);
    else if (f.mode === 'swipe') {
      const t = c.act.t += dt / (last ? by(FIGHT.swing) * sun('time') : DOC.swipe), l = Math.hypot(ax, az) || 1; if (t < 0.4) { face(10); f.go.set(ax / l, 0, az / l); f.want = l > 1.3 ? speed * (last ? 0.95 : 0.8) : 0; } if (t >= DOC.swipeAt && !f.done) { f.done = true; near('swing', c.pos, 1.5); if (f.prey) { if (l < DOC.reach + 0.5) { M.guardDies(f.prey, tA.set(ax / l, 0, az / l).clone()); f.prey = null; } } else if (dist < DOC.reach && !safe && level) hitPlayer(tA.set(dx / dist, 0, dz / dist)); } if (t >= 1 && last) { if (f.combo > 0 && dist < 3.4 && P.inv <= 0) { f.combo--; f.done = false; c.act = { clip: CLAW, t: 0.12 }; near('hiss2', c.pos, 0.7); } else { c.act = null; f.mode = 'hunt'; f.combo = 0; f.halt = by(FIGHT.rest) * sun('time'); } }
      else if (t >= 1) { c.act = null; f.mode = 'hunt'; f.halt = by(DOC.rest); }
    } else if (f.mode === 'lure') {
      if (f.eat > 0) { f.eat -= dt; c.crouch += (1 - c.crouch) * Math.min(1, dt * 6); if (Math.random() < dt * 1.6) near('squelch', c.pos, 0.8); if (f.eat <= 0) { f.mode = 'lurk'; f.goal = null; f.calm = 0; } }
      else if (toward(f.goal, by(DOC.walk) * drag, dt) || (f.stuck || 0) > 5) { f.eat = 5; f.stuck = 0; } else ahead(9);
    } else if (f.mode === 'hunt') {
      if (f.see) { f.lost = 0; f.last.copy(me); } else { f.lost += dt; if (f.lost < DOC.guess) f.last.copy(me); }
      if (f.prey) { if (Math.hypot(ax, az) < 1.95) { f.mode = 'swipe'; f.done = false; c.act = { clip: CLAW, t: 0 }; near('hiss2', c.pos, 0.7); } else { toward(f.prey.ch.pos, speed, dt); ahead(10); } }
      else if ((!last || f.awake) && f.lost > DOC.forget) { f.mode = 'seek'; f.gave = true; f.goal = f.last.clone(); f.look = 0; f.path = null; } // out of his sight, or too far away: he goes and looks where they were
      else if (last && f.awake && sunFight(dt, dist, level, speed, face, ahead)) ;
      else if (safe) { const q = f.edge = darkTo(me); f.tease += dt; if (q && Math.hypot(q.x - c.pos.x, q.z - c.pos.z) > 1.4) { toward(q, speed * 0.8, dt); ahead(8); } else face(8); if (f.tease > DOC.tease) flee(); }
      else {
        f.tease = 0; if (last && !f.awake) face(3);
        else if (dist > 1.35 || !level) toward(f.see || f.lost < DOC.guess ? me : f.last, speed, dt); if (f.want && (dist > 3 || !level)) ahead(10); else face(10);
        if (dist < DOC.swipeFrom && level && P.hp > 0 && f.los && (!last || f.awake)) claw();
        else if (last && f.awake && f.pounce <= 0 && level && dist > FIGHT.pounceFrom && dist < 16 && f.los && P.hp > 0) { wind(); f.jump = true; }
        else if ((!last || f.awake) && f.cd <= 0 && level && Math.abs(dy) < 0.8 && dist > DOC.chargeFrom && dist < DOC.chargeTo && f.los && P.hp > 0 && !raycast(tA.set(c.pos.x, c.pos.y + 0.9, c.pos.z), tB.set(dx / dist, 0, dz / dist), dist - 0.4, { ...bare, rail: true })?.box) wind();
      }
      if ((f.stuck || 0) > 4 && f.mode === 'hunt') { f.stuck = 0; if (last) { const q = far(6); if (q) leap(q); } else flee(); }
    } else if (f.mode === 'seek') {
      if (f.see && !(f.breakT > 0)) spot(); /* the men behind the barricade come first */ else if (f.prey) { spotPrey(); } else if (f.look > 0) { f.look -= dt; c.yaw += Math.sin(f.age * 1.7) * dt * 1.6; if (f.look <= 0) { f.mode = 'lurk'; f.goal = null; if (f.gave) { f.gave = false; if (!last) f.calm = rand(...by(DOC.calm)); } } } // lost them: a moment to breathe
      else if (toward(f.goal, roam || DOC.seek * drag, dt)) { if (f.after) wind(new V(f.goal.x, 0, WELL1 - 2)); else f.look = 2.4; } else { ahead(9); if ((f.stuck || 0) > 2) { f.stuck = 0; if (!ram(f.goal)) { f.mode = 'lurk'; f.goal = null; } } }
    } else { // lurking: never far off, seldom in sight
      if (f.men && f.calm <= 0) { const q = f.men; f.men = null; hears(q, true); return; }
      if (f.see && f.calm <= 0) spot(); else if (f.prey && f.calm <= 0) spotPrey();
      else { if (!f.goal) f.goal = last && Math.random() < 0.6 ? me.clone() : haunt(); if (last) f.wait = Math.min(f.wait || 0, 0.8); f.wait = (f.wait || 0) - dt; if (f.wait > 0) { c.yaw += Math.sin(f.age) * dt * 0.7; } else if (!f.goal || toward(f.goal, roam || (f.run > 0 ? DOC.seek : DOC.prowl) * drag, dt)) { f.goal = null; f.wait = rand(1.5, 4); if (scare <= 0 && Math.random() < 0.6) { near(['growl', 'creak', 'hiss2'][Math.floor(rand(0, 3))], c.pos, 0.7, 30); scare = 7; } } else { ahead(6); if ((f.stuck || 0) > 3) { f.goal = null; f.stuck = 0; } } }
    }
    if (f.then && ['hunt', 'lurk', 'seek'].includes(f.mode)) { const q = f.then; f.then = null; D.smell(q); }
    if (f.want) { c.vel.copy(f.go).multiplyScalar(f.want); if (f.mode !== 'burn' && !burns(c.pos)) { const q = tA.copy(c.pos).addScaledVector(c.vel, Math.max(dt, 0.05)); if (burns(q)) { const x = q.x, z = q.z; q.x = c.pos.x; if (!burns(q)) c.vel.x = 0; else { q.x = x; q.z = c.pos.z; if (!burns(q)) c.vel.z = 0; else c.vel.set(0, 0, 0); } q.z = z; } } c.pos.addScaledVector(c.vel, dt); } else c.vel.set(0, 0, 0);
    if (f.mode !== 'stun') c.victim = null;
    if (f.eat > 0 && f.mode === 'lure') ; else c.crouch += (0 - c.crouch) * Math.min(1, dt * 6);
    pushOut(c.pos, 0.34, 1.7); const g = groundAt(c.pos.x, c.pos.z, c.pos.y); c.pos.y = g > c.pos.y ? Math.min(g, c.pos.y + dt * 6) : Math.max(g, c.pos.y - dt * 9);
    if ((stepT -= c.vel.length() * dt) < 0) { stepT = 1.5; if (c.vel.length() > 1) near('step', c.pos, f.want > 4 ? 3.2 : 1.6, f.want > 4 ? 24 : 15); } // his steps can be heard
    c.aimW += ((f.mode === 'hunt' && f.see ? 0.6 : 0) - c.aimW) * Math.min(1, dt * 6); if (f.mode === 'hunt' && f.see) { tA.copy(P.ch.p[J.head]).sub(c.p[J.head]).normalize(); c.aim.lerp(tA, Math.min(1, dt * 8)).normalize(); } else c.aim.set(-Math.sin(c.yaw), 0, -Math.cos(c.yaw)); c.animate(dt);
  }
  function fightStep(dt) { // what sets the last fight apart
    const c = f.ch, lit = f.lit = M.inSun(c.pos); f.fair = true; f.rage = 3 - M.left(); f.brave -= dt; f.pounce -= dt;
    if (!f.awake && (P.ch.pos.y < 3 && P.ch.pos.z < WELL0 + 1 && f.age > 1 || f.age > 5 && (f.rage || f.hp < f.maxHp))) { f.awake = true; f.cd = 2.5; near('shriek', c.pos, 1, 60); } if (!f.awake) f.mode = 'hunt';
    else if (f.mode === 'burn') { f.mode = 'hunt'; f.path = null; }
    if (Math.random() < dt * (lit ? 26 : 5) * (lit || f.rage ? 1 : 0)) spray(c.p[[J.chest, J.head, J.haL, J.haR][Math.floor(rand(0, 4))]], { x: 0, y: 1, z: 0 }, 1, Math.random() < 0.8 ? '#4a4248' : '#ff9a4a', { speed: 1.1, size: 0.07, life: 0.9, g: -1.4 }); // he smokes where the sun has caught him
    if (f.dying && f.mode === 'stun' && f.mt <= 0.05 && !P.exec) M.defeat();
  }
  function claw() { f.mode = 'swipe'; f.done = false; f.ch.act = { clip: CLAW, t: 0 }; near('hiss2', f.ch.pos, 0.7); f.combo = 0; if (final()) while (f.combo < by(FIGHT.combo) && Math.random() < 0.65) f.combo++; }
  // Sunlight in the last fight. He gets out of it, and stalks its edge while the player stands in it, until they come too near or he loses his temper. Returns true when it has decided what he does.
  function sunFight(dt, dist, level, speed, face, ahead) {
    const c = f.ch, me = P.ch.pos, theirs = M.inSun(me); if (!theirs) f.temper = by(FIGHT.temper) * rand(0.7, 1.3);
    if (!f.lit && dist < (theirs && f.temper > 0 ? 1.7 : DOC.swipeFrom + 0.3) && level && f.los && P.hp > 0) { claw(); return true; }
    if (f.lit && f.brave <= 0) { // one attack, and back into the dark. If something is in the way he comes after the player instead
      f.shade = 0; if ((f.outFor = (f.outFor || 0) + dt) > 1.3) { f.outFor = 0; f.brave = 3; f.path = null; return false; }
      if (!f.out || (f.outT -= dt) < 0) { f.out = darkTo(c.pos); f.outT = 0.5; } if (f.out) { const x = f.out.x - c.pos.x, z = f.out.z - c.pos.z, l = Math.hypot(x, z) || 1; if (l < 9) { f.go.set(x / l, 0, z / l); f.want = speed; f.path = null; if (dist > 4) ahead(9); else face(9); return true; } } } else { f.out = null; if (!f.lit && (f.shade = (f.shade || 0) + dt) > 0.6) f.outFor = 0; }
    if (!theirs || !f.see) return false;
    f.temper -= dt; const e = f.edgeAt; if (!e || (f.edgeT -= dt) < 0) { f.edgeT = 0.35; f.edgeAt = darkTo(me); }
    if (f.temper <= 0 && P.hp > 0) { f.temper = by(FIGHT.temper) * rand(0.7, 1.3); if (level && f.los && dist > 3.4 && dist < 15) { wind(); f.jump = f.pounce <= 0 || Math.random() < 0.5; } else { f.brave = 2.5; f.path = null; } return true; } // baited
    if (f.brave > 0 || !e || !level) return false;
    const x = e.x - c.pos.x, z = e.z - c.pos.z, l = Math.hypot(x, z); if (l > 1.6) { toward(e, speed, dt); if (dist > 5) ahead(8); else face(8); }
    else { f.pace = (f.pace || 1) * (Math.random() < dt * 0.9 ? -1 : 1); const k = tA.set(me.z - c.pos.z, 0, c.pos.x - me.x).normalize(), to = tB.copy(c.pos).addScaledVector(k, f.pace * 0.8); if (M.inSun(to)) f.pace *= -1; else { f.go.copy(k).multiplyScalar(f.pace); f.want = 2.6; } face(9); if (scare <= 0) { near('growl', c.pos, 0.9, 40); scare = 3; } }
    return true;
  }
  const spotPrey = () => { f.mode = 'hunt'; f.lost = 0; f.last.copy(f.prey.ch.pos); f.path = null; near('growl', f.ch.pos, 1, 40); };
  function wind(to) { const c = f.ch; f.mode = 'windup'; f.jump = false; f.mt = f.tell0 = final() ? by(FIGHT.tell) * sun('time') : by(DOC.tell); f.ram = to || null; c.act = { clip: LUNGE, t: 0 }; near('growl', c.pos, 1.1, 40); }
  function ram(g) { // something is piled in the way: he goes through it
    let b = null, bd = 1e9; for (const o of refs.barricade) if (!o.dead) { const x = (o.box.x0 + o.box.x1) / 2, d = Math.hypot(x - f.ch.pos.x, WELL1 - f.ch.pos.z); if (d < bd && g.y < 2 && g.z < WELL1) { bd = d; b = x; } }
    if (b === null) return false; const at = new V(b, 0, WELL1 + 4.4); if (Math.hypot(at.x - f.ch.pos.x, at.z - f.ch.pos.z) > 0.9) { f.path = null; const keep = f.goal; if (f.mode === 'seek') { f.goal = at; f.after = keep; } return true; } wind(new V(b, 0, WELL1 - 2)); return true;
  }
  function charge(dt, dist, level) {
    const c = f.ch, sp = (final() ? FIGHT.charge * (1 + f.rage * 0.05) * (f.lit ? 0.8 : 1) : DOC.charge) * (f.slow > 0 && !final() ? DOC.chargeSlow : 1), end = (m, h = 0) => { f.mode = m; f.halt = h; f.cd = rand(...by(final() ? FIGHT.chargeRest : DOC.chargeRest)); c.act = null; f.path = null; }; c.act.t = 0.42 + 0.2 * clamp(1 - f.left / 6, 0, 1); f.go.copy(f.dir); f.want = sp; f.left -= sp * dt; if (rule.dodge && !f.missed && !f.done && dist < 2.6 && level && (P.mode === 'roll' || P.dash > 0)) { f.missed = true; earn(rule.dodge); play('ui', 1.2); }
    for (const o of props) if (!o.dead) { const b = o.box, x = clamp(c.pos.x, b.x0, b.x1) - c.pos.x, z = clamp(c.pos.z, b.z0, b.z1) - c.pos.z; if (x * x + z * z < 0.65 && b.y0 < c.pos.y + 1.2 && b.y1 > c.pos.y + 0.2) { M.smash(o, f.dir); f.left = Math.min(f.left, 3.5); } }
    const ch = final() ? M.chainAt(tA.copy(c.pos).addScaledVector(f.dir, 0.3), 1) : -1; if (ch >= 0) { end('hunt'); f.want = 0; stunned(); f.kb = f.dir.clone().multiplyScalar(-3); M.snapChain(ch); return; }
    if (dist < 1.25 && level && !f.done) { f.done = true; if (hitPlayer(f.dir) && !(f.breakT > 0)) { end('hunt', final() ? by(FIGHT.rest) * sun('time') : by(DOC.rest)); return; } }
    for (const o of api.foes()) if (o !== f && !o.dead && !o.actor && o.ch.pos.distanceTo(c.pos) < 1.3) M.guardDies(o, f.dir.clone());
    const n = { x: c.pos.x + f.dir.x * sp * dt * 2, y: c.pos.y, z: c.pos.z + f.dir.z * sp * dt * 2 }; if (burns(n)) { end('hunt', 0.8); f.want = 0; c.act = { clip: BURN, t: 0.1 }; near('sizzle', c.pos, 0.8); spray(c.p[J.chest], { x: 0, y: 1, z: 0 }, 12, '#4a4248', { speed: 1.6, size: 0.07, life: 0.9, g: -1 }); setTimeout(() => { if (c.act?.clip === BURN && f.mode === 'hunt') c.act = null; }, 700); return; }
    const h = raycast(tA.set(c.pos.x, c.pos.y + 0.9, c.pos.z), f.dir, 0.75, { ...bare, rail: true }); if (h && h.box) { end('hunt', final() ? 0.9 : DOC.stun); f.want = 0; f.daze = !final(); c.flinch = { dir: f.dir.clone().negate(), kind: 0, dur: 0.9 }; near('slam2', c.pos, 1); G.shake = Math.max(G.shake, 0.3); } else if (f.left <= 0) { end(f.after ? 'seek' : 'hunt', 0.35); if (f.after) { f.goal = f.after; f.after = null; f.look = 0; f.breakT = 0; } }
  }
  function haunt() { // somewhere to be, near the player but not on top of them. With the office winch left, he likes to wait in there
    const fl = storey(P.ch.pos.y + 0.2), man = !final() && !(f.fed > 0) && Math.random() < 0.75 && M.quarry(); if (man) return man;
    if (fl === 2 && !M.open[2] && Math.random() < 0.6) return new V(rand(-3, 3), 10, -56.5); const l = HAUNT[Math.random() < 0.75 ? fl : Math.floor(rand(0, 3))], y = [0, 5, 10][HAUNT.indexOf(l)]; let b = null, bs = -1e9; for (const [x, z] of l) { const d = Math.hypot(x - P.ch.pos.x, z - P.ch.pos.z), s = -Math.abs(d - 11) + rand(0, 9) - (burns({ x, y, z }) ? 50 : 0); if (s > bs) { bs = s; b = new V(x, y, z); } } return b;
  }

  // ================ the last fight and the end of it ================
  D.toWell = (hp = FIGHT.hp) => { f.eat = 0; f.then = null; f.fair = true; f.awake = false; f.age = 0; f.hp = hp; f.half = hp < f.maxHp / 2; f.stag = 0; f.mode = 'hunt'; f.goal = null; f.path = null; f.calm = 0; f.ch.act = null; f.ch.pos.set(4, 0, -43); f.halt = 0; };
  D.beam = () => { // his health is gone: the beam falls and the light finds him
    const c = f.ch; f.phase = 'end'; f.t = 0; f.kb = null; c.act = null; P.slow = false; api.resetMove(P); f.look0 = c.p[J.chest].clone(); f.home = c.pos.clone(); f.open = false; c.victim = null; if (P.ch.pos.y < 3 && P.ch.pos.z < -38.4) { P.ch.pos.z = -37.9; if (P.ch.pos.y < 0.5 && P.ch.pos.x < -7.2 && P.ch.pos.x > -11.8) P.ch.pos.x = -7.2; /* not under the stairs */ pushOut(P.ch.pos, 0.33, 1.7); } // clear of the beam, and on the side of the way out
   
    M.film = { cam: cam => { const t = f.t; if (t < 1.9) { cam.position.set(P.ch.pos.x > 0 ? -9.5 : 9.5, 1.7, -29.5); f.look0.lerp(tA.set(0, t < 1.15 ? 6 - t * 2 : 1.4, -40), 0.12); cam.fov = 58; } else { const s = f.home.x > 0 ? -1 : 1; cam.position.set(f.home.x * 0.5 + s * 3.4, 1.35, Math.min(c.pos.z + 3.6, -41.2)); f.look0.lerp(tA.copy(c.p[J.chest]), 0.15); cam.fov = 44; } cam.updateProjectionMatrix(); cam.lookAt(f.look0); } };
  };
  function endStep(dt) {
    const c = f.ch, t0 = f.t, t = f.t += dt, hit = a => t0 < a && t >= a; c.vel.set(0, 0, 0); P.ch.vel.set(0, 0, 0);
    if (hit(1.9) && (c.pos.z > -42.2 || c.pos.z < -46 || c.pos.y > 0.5)) { c.pos.set(clamp(c.pos.x, -8, 8), 0, -42.2); pushOut(c.pos, 0.34, 1.7); f.home.copy(c.pos); f.look0.copy(c.p[J.chest]).setZ(-42.2); } // the picture cuts here: he is on the dark side of the beam
    if (hit(1.15)) { api.sting('won'); play('shriek', 1.3); play('sizzle', 1.2); c.act = { clip: BURN, t: 0 }; refs.dark.want = 1; } if (t > 1.15) { scorch(c.body, ease(1.2, 3.4, t)); if (Math.random() < dt * 40) spray(c.p[J.haL], { x: 0, y: 1, z: 0 }, 1, Math.random() < 0.7 ? '#3a363c' : '#ff9a4a', { speed: 1.2, size: 0.07, life: 1, g: -1.5 }); }
    if (c.act) c.act.t = Math.min(0.9, c.act.t + dt * 0.5); if (t > 2.6) { const zE = -48.4, g = c.pos.z > -46 ? tA.set(0, 0, c.pos.z > -44.6 && Math.abs(c.pos.x) > 0.5 ? -44.4 : zE) : tA.set(0, 0, zE), x = g.x - c.pos.x, z = g.z - c.pos.z, l = Math.hypot(x, z); if (l > 0.12) { const sp = t < 3.4 ? 1.6 : 3.4; c.vel.set(x / l * sp, 0, z / l * sp); c.pos.addScaledVector(c.vel, dt); c.yaw = wrap(c.yaw + wrap(Math.atan2(-x, -z) - c.yaw) * Math.min(1, dt * 7)); } }
    c.aim.set(-Math.sin(c.yaw), 0, -Math.cos(c.yaw)); c.aimW = 0; c.animate(dt); if (!f.shut && (c.pos.z < -47.4 || t > 9)) { f.shut = true; refs.dark.want = 0; f.t2 = t; } if (f.shut && t > f.t2 + 0.9) { c.group.visible = false; f.phase = 'gone'; f.dead = true; M.film = null; M.dawn(); }
  }

  D.foe = dt => { if (f.phase === 'back') backStep(dt); else if (f.phase === 'down') downStep(dt); else if (f.phase === 'show') showStep(dt); else if (f.phase === 'hunt') { if (!M.film) huntStep(dt); } else if (f.phase === 'end') endStep(dt); };
  D.step = dt => slugStep(dt);
  return D;
}
