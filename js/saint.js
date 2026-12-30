// Saint, who owns Vesper and sells the drug. BOSS 1, in the hall over the dance floor. He is polite throughout.
//   1  The host: he walks, with bouncers in front of him, and the drum gun plays the beat: three volleys and a rest. Every fourth bar he sweeps the whole room at chest height
//   2  The show: the lights go down. He runs between the gallery and the floor, his gold pin the only thing that gives him away, and a follow spot looks for Ivaan. In the spot he does not miss. The bass drop is a ring along the floor
//   3  The last dose: he drinks the drug and comes in close
// What the player did before the fight counts: with M.noMusic there is no bass drop and he loses the beat, with M.noHalo there is nothing to drink and he is an old man with a heavy gun.
// A lighting rig shot down on him floors him, once for each rig. Enough damage in a short time does too, and then the knife can reach him.
import * as THREE from 'three';
import { raycast, clearLine, findPath } from './physics.js';
import { dyn } from './mood.js';
import { J } from './character.js';
import { STYLES } from './crew.js';
import { EXEC } from './execute.js';
import { rule } from './tier.js';
import { say } from './ui.js';
import { makeLegs, haloEyes, softDot, lookOf } from './gang.js';
import { DRINK, HOOK, HAMMER, BUTT, DIVE, BOW } from './gangclips.js';
const V = THREE.Vector3, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rand = (a, b) => a + Math.random() * (b - a), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), pickOf = l => l[Math.floor(Math.random() * l.length)];

export const SAINT = {
  hp: 1400, parts: [2 / 3, 1 / 3], // his health, and the shares of it at which the next part begins. Nothing takes him past one of these in one go
  armor: [0.46, 0.5, 0.4], weak: 0.62, running: 1.5, down: 1.25, blast: 0.6, // share of the damage that gets through in each part, without Halo in the last, and what that is multiplied by while he runs in the dark and while he is on his knees
  stunAt: 300, stun: 3.4, brace: 5, fade: 26, exec: 230, // damage that got through that puts him on his knees, for how long, seconds until it can build up again, how fast it wears off, and what the knife takes
  bpm: 124, lost: 92, round: 5, volley: 4, gap: 0.05, spread: 0.045, // the tempo, his own without the music, damage of a round, rounds on a beat, and how true they fly
  sweep: { every: 4, arc: 0.85, rounds: 26, high: 1.42 }, // bars between sweeps, radians to each side, and how high it goes: anyone lower is under it
  walk: 2.3, run: 8.6, near: 7, far: 13, hold: [6.5, 9.5], hurt: 130, // his speeds, the distance he likes, seconds in one place in the dark, and the damage that moves him on
  spot: { speed: 4.5, r: 1.6, lit: 0.025, wide: 0.12 }, // the follow spot: metres a second, how wide, and the spread of his fire when Ivaan stands in it and when not
  drop: { every: 6, speed: 9.5, dmg: 16, push: 5, over: 0.5 }, // bars between bass drops, and how fast the ring runs, what it costs, and how high to be over it
  close: { speed: 6.4, slow: 4.7, blow: [13, 13, 22], reach: 2.15, rest: 0.95 },
  rush: { tell: 0.55, speed: 13, far: 10, dmg: 22, push: 7.5, rest: 0.85, cd: [3.4, 5.4], daze: 2.2 },
  truss: { y: 18, wait: 0.35, r: 2.7, dmg: 190, stun: 4.4 },
};
const LINES = {
  start: ['You are not on the guest list.', 'I can fix that. It will cost you.'],
  host: ['Mind the floor.', 'Do keep to the beat.', 'You are frightening my guests.'],
  dark: ['Lights, please.', 'Follow the light. It is the only thing here that loves you.'],
  drop: ['Everybody down. This is my favorite song.'],
  halo: ['One dose, and you will never feel alone again.'], none: ['You burned my stock. That was unkind.'],
  close: ['Pardon me.', 'Do hold still.'], tired: ['One moment. My knees.'],
  truss: ['That was imported.'], stun: ['How embarrassing.'],
  hit: ['People are staring.'], mute: ['You turned off my music. Do you know what silence costs?'],
  end: ['This is not over. They will come for me.'],
};

export function makeSaint(api, M, { HALL, TRUSSES, gang = M.gang }) {
  const { G, P, scene, near, ring, spray } = api, L = makeLegs(api), tA = new V(), tB = new V(), tC = new V(), T = SAINT, S = { over: false, phase: 0, foe: null, waves: [], trusses: TRUSSES.map(([x, z]) => ({ x, z, y: T.truss.y, state: 0, t: 0 })) }; let f = null, quiet = 0, lastLine = '', fell = false, men = [];
  const bt = { t: 0, n: 0, base: 0, bar: null }, GOLD = new THREE.Color('#ffc46a'), WHITE = new THREE.Color('#fff2f8'), HOT = new THREE.Color('#ff4fb0');
  const serumCase = new THREE.Group(), caseBody = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.24, 0.12), new THREE.MeshLambertMaterial({ color: '#d8d0bd' })), caseHandle = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.015, 6, 12, Math.PI), new THREE.MeshLambertMaterial({ color: '#454b4f' }));
  caseHandle.position.y = 0.14; serumCase.add(caseBody, caseHandle); serumCase.position.set(0.38, 0.82, -0.05); serumCase.visible = false;
  api.FOE.saint = { hp: T.hp, look: lookOf('saint'), gun: 'drum', speed: 3, dmg: T.round, burst: [0, 0], gap: 1, rest: [9, 9], min: 6, max: 14, tough: true, noExec: true };
  const talk = (key, t = 3, now = false) => { if (!now && quiet > 0) return; let l = pickOf(LINES[key]); if (l === lastLine) l = LINES[key][(LINES[key].indexOf(l) + 1) % LINES[key].length]; lastLine = l; say('Saint', l, t); quiet = rand(18, 28); };

  // ---- lights that are his ----
  const pin = { p: new V(), r: 2.8, c: GOLD, k: 0 }, flash = { p: new V(0, 17.6, (HALL.z0 + HALL.z1) / 2), r: 34, c: WHITE, k: 0 }, spot = { p: new V(0, 20.4, -40), r: 24, c: WHITE, k: 0, dir: new V(0, -1, 0), cos: 0.985, at: new V(0, HALL.y, -40), on: false }, pinDot = softDot('#ffc46a', 0.5, 0.9); pinDot.visible = false; scene.add(pinDot);
  const coneG = new THREE.CylinderGeometry(0.05, 1, 1, 32, 1, true); coneG.translate(0, -0.5, 0);
  const cone = new THREE.Mesh(coneG, new THREE.ShaderMaterial({ uniforms: { k: { value: 0.1 } }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, // soft at the edges, gone near the floor and close to the camera, so it never washes over the view
    vertexShader: 'varying vec3 n, e; varying float h; void main() { vec4 v = modelViewMatrix * vec4(position, 1.0); n = normalMatrix * normal; e = -v.xyz; h = -position.y; gl_Position = projectionMatrix * v; }',
    fragmentShader: 'uniform float k; varying vec3 n, e; varying float h; void main() { float d = length(e), a = abs(dot(normalize(n), e / d)); gl_FragColor = vec4(vec3(1.0, 0.86, 0.97) * k * a * a * mix(1.3, 0.12, h) * smoothstep(1.5, 9.0, d), 1.0); }' })); cone.visible = false; cone.renderOrder = 3; scene.add(cone);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffe3f4', transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); pool.visible = false; pool.renderOrder = 3; scene.add(pool); // where it falls, so it can be seen coming and stepped out of
  const put = (l, on) => { const i = dyn.indexOf(l); if (on && i < 0) dyn.push(l); else if (!on && i >= 0) dyn.splice(i, 1); };
  function mood(kind) { // the hall in the dark, or red. null gives it back to the mission
const l = { host: { amb: 0.5, gain: 1.75, rim: { c: '#ffd9a0', k: 0.45 }, view: null }, dark: { amb: 0.36, gain: 0.85, rim: { c: '#b79cff', k: 0.6 }, view: { hemi: 1.75, sun: 0.4, sky: '#b9a4ff', gnd: '#5a4a86', fog: '#150f2a', near: 12, far: 70 } }, red: { amb: 0.4, gain: 1.05, rim: { c: '#ff8fa6', k: 0.65 }, view: { hemi: 2, sun: 0.55, sky: '#ff9fb4', gnd: '#7a3350', fog: '#260a16' } } }[kind];
    M.amb = l?.amb; M.gain = l?.gain; M.rim = l?.rim; M.view = l?.view ?? null; // dark, but never so dark that he, his men or the furniture disappear
  }

  // ---- the bass drop: rings of light that run along the floor ----
  const ringG = new THREE.CylinderGeometry(1, 1, 1, 72, 1, true); ringG.translate(0, 0.5, 0); { const n = ringG.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const q = ringG.attributes.position.getY(i) > 0.5 ? 0 : 1; c.fill(q, i * 3, i * 3 + 3); } ringG.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
  function wave(p, far) { const m = new THREE.Mesh(ringG, new THREE.MeshBasicMaterial({ color: '#ff4fb0', vertexColors: true, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.position.set(p.x, HALL.y + 0.03, p.z); m.frustumCulled = false; m.renderOrder = 4; scene.add(m); S.waves.push({ m, x: p.x, z: p.z, R: 0.5, far, hit: false }); near('subdrop', p, 1.3, 80); G.shake = Math.max(G.shake, 0.3); api.rumble(1, 240); }
  function waveStep(dt) {
    for (let i = S.waves.length - 1; i >= 0; i--) { const w = S.waves[i], me = P.ch.pos; w.R += T.drop.speed * dt; const k = 1 - w.R / w.far; if (k <= 0) { w.m.removeFromParent(); w.m.material.dispose(); S.waves.splice(i, 1); continue; } w.m.scale.set(w.R, 0.62, w.R); w.m.material.opacity = Math.min(1, k * 2.4);
      const d = Math.hypot(me.x - w.x, me.z - w.z); if (!w.hit && Math.abs(d - w.R) < 0.42 && me.y < HALL.y + T.drop.over && me.y > HALL.y - 0.6 && !M.film) { if (L.safe()) { w.hit = true; continue; } w.hit = true; tB.set(w.x, HALL.y, w.z); L.strike(tB, T.drop.dmg * rule.doc, T.drop.push, 3); } }
  }

  // ---- the beat. It runs on the time of the fight, so slowing time slows his gun too, and falls in with the music whenever that plays at its own speed ----
  function tempo(dt) {
    const was = Math.floor(bt.t); bt.t += dt * (M.noMusic ? T.lost : T.bpm) / 60; if (!M.noMusic && typeof M.beat === 'number' && G.ts > 0.95) { let d = M.beat - bt.t % 1; d -= Math.round(d); bt.t += d * Math.min(1, dt * 5); const b = Math.floor(M.bar ?? 0); if (bt.bar !== b) { if (bt.bar !== null) bt.base = Math.round(bt.t); bt.bar = b; } }
    const now = Math.floor(bt.t); if (now <= was) return false; bt.n = (((now - bt.base) % 4) + 4) % 4; if (!bt.n) bt.bars++; return true;
  }
  const beatLen = () => 60 / (M.noMusic ? T.lost : T.bpm);

  // ================ putting him there ================
  // from: where he stands when it begins. Without it, in the middle of the stage
  S.start = from => { S.over = false; arrive(from || { x: 0, y: HALL.stage.y, z: HALL.stage.z0 - 2 }, T.hp); part(1); talk(M.noMusic ? 'mute' : 'start', 4, true); };
  S.snap = () => ({ phase: S.phase, hp: f ? Math.round(f.hp) : 0, trusses: S.trusses.map(t => t.state > 0), over: S.over });
  S.load = s => { S.clear(); S.over = !!s?.over; s?.trusses?.forEach((v, i) => { if (v) Object.assign(S.trusses[i], { state: 2, y: HALL.y + 0.3 }); }); if (S.over || !s?.phase) return; arrive({ x: 0, y: HALL.y, z: -46 }, s.hp); part(s.phase, true); };
  S.clear = () => { serumCase.removeFromParent(); serumCase.visible = false; for (const w of S.waves) { w.m.removeFromParent(); w.m.material.dispose(); } S.waves.length = 0; for (const l of [pin, flash, spot]) put(l, false); pinDot.visible = cone.visible = pool.visible = spot.on = false; if (S.phase) mood(null); S.phase = 0; S.foe = f = null; men = []; bt.t = bt.base = 0; bt.bar = null; bt.bars = 0; for (const t of S.trusses) Object.assign(t, { state: 0, t: 0, y: T.truss.y }); };
  S.bar = () => !f || S.over || f.dead ? null : { name: 'Saint', hp: f.hp, maxHp: f.maxHp, shield: 0, stun: f.open ? clamp(f.mt / f.mT, 0, 1) : clamp(f.reel / T.stunAt, 0, 1), open: f.open };
  function arrive(p, hp) {
    api.FOE.saint.look = lookOf('saint'); f = S.foe = api.spawn('saint', p.x, p.z, 0, null, true, Math.atan2(p.x - P.ch.pos.x, p.z - P.ch.pos.z), p.y); f.ch.a.style = STYLES.saint; f.voice = { hurt: 'sainthurt', gap: 2.2 }; f.hp = hp; f.maxHp = T.hp; Object.assign(f, { nonlethal: true, noExec: true, open: false, reel: 0, brace: 0, painT: 1e9, mode: 'host', mt: 0, mT: 1, left: 0, cool: 0, cd: 1.5, rushT: 2, fanT: 5, slamT: 6, perch: null, took: 0, lostT: 0, state: 'fight' });
    f.brain = dt => { mind(dt); return true; }; f.onHurt = hurt; f.onDefeat = () => escape(); bt.bars = 0;
  }
  // Someone from the gang comes in by whichever door Ivaan cannot see.
  function send(kind, o = {}) {
    if (!gang) return null; let b = null, bs = -1e9; for (const [x, z] of [[0, -20], [-19, -20], [19, -20], [-18, -56.5], [18, -56.5]]) { tA.set(x, HALL.y + 1.4, z); const s = tA.distanceTo(P.ch.pos) + (clearLine(tA, P.ch.p[J.head], {}) ? -40 : 0) - men.filter(m => !m.dead && Math.hypot(m.ch.pos.x - x, m.ch.pos.z - z) < 1.5).length * 9 + Math.random() * 6; if (s > bs) { bs = s; b = [x, z]; } }
    const m = gang.spawn(kind, b[0], HALL.y, b[1], { awake: true, ...o }); men.push(m); return m;
  }

  // ================ the three parts ================
  function part(n, again) {
    S.phase = n; f.floor = n < 3 ? T.hp * T.parts[n - 1] : 1; f.reel = 0; f.took = 0; f.perch = null; f.way = null; bt.bars = 0; const c = f.ch;
    if (n === 1) { for (const s of [-1, 1]) if (gang) { const c = Math.cos(f.ch.yaw), q = Math.sin(f.ch.yaw); men.push(gang.spawn('bouncer', clamp(f.ch.pos.x - q * 2 + c * s * 1.3, -8, 8), f.ch.pos.y, f.ch.pos.z - c * 1.2 - q * s, { awake: true, escort: f, yaw: f.ch.yaw })); } f.mode = 'host'; }
    if (n === 1) mood('host');
    if (n === 2) { mood('dark'); put(pin, true); put(flash, true); put(spot, true); spot.on = true; spot.at.copy(P.ch.pos); spot.at.x += 5; for (const m of men) m.escort = null; for (let i = 0; i < 2; i++) send('tout'); // and no spotter, even on Challenging: one shot out of the dark ended nearly every try
      f.mode = 'host'; flit(); }
    if (n === 3) { spot.on = false; put(spot, false); cone.visible = pool.visible = false; mood('red'); if (!M.noHalo) { start('drink', 2.3, DRINK); talk('halo', 3, true); } else { start('bow', 1.6, BOW); talk('none', 3.5, true); } }
    if (again) near('on', c.pos, 0.6); S.onPhase?.(n);
  }
  function hurry() { // the end of a part: he takes a bow, and nothing touches him
    const c = f.ch; f.open = false; f.noExec = true; c.victim = null; f.left = 0; f.reel = 0; f.brace = 2; ring(c.pos, 2.4, '#ffd27a'); near('shieldhit', c.pos, 1, 50); f.next = S.phase + 1;
    if (Math.hypot(P.ch.pos.x - c.pos.x, P.ch.pos.z - c.pos.z) < 2.6 && L.level(c, P.ch.pos)) L.strike(c.pos, 4, 6); if (S.phase === 1) { start('bow', 1.7, BOW); talk('dark', 3, true); } else { f.next = 0; part(3); }
  }
  const start = (mode, t, act) => { f.mode = mode; f.mt = f.mT = t; f.done = false; f.ch.act = act ? { clip: act, t: 0 } : null; };

  // ================ being hurt ================
  function hurt(dmg, head, dir, pt, src) {
    const c = f.ch; f.kb = null; if (f.escaped || S.over) return false; if (src === 'execute') { const last = f.mode === 'dying' || S.phase === 3 && f.hp <= T.exec; if (last) { escape(); return false; } f.floor = Math.max(S.phase < 3 ? T.hp * T.parts[S.phase - 1] : 1, f.hp - T.exec); f.after = true; return; }
    if (f.mode === 'dying') { if (f.mT - f.mt < 0.9 || src === 'melee' && f.mT - f.mt < 1.2) return false; escape(); return false; }
    if (f.next || f.mode === 'drink' || f.mode === 'bow' || fell) { api.hitMark('block'); return false; }
    let k = (S.phase === 3 && M.noHalo ? T.weak : T.armor[S.phase - 1]) * rule.armor; if (f.mode === 'flit') k *= T.running; if (f.open) k *= T.down; if (src === 'blast') k *= T.blast; if (src === 'chain') k *= 0.8; const d = dmg * k; f.took += d; if (!f.open && f.brace <= 0) { f.reel += d * (head ? 1.6 : 1); f.calm = 1.8; if (f.reel >= T.stunAt) kneel(T.stun); } if (Math.random() < 0.05) talk(S.phase === 3 && !M.noHalo ? 'close' : 'hit'); return d;
  }
  function kneel(t, line = 'stun') { const c = f.ch; if (f.next || f.mode === 'dying') return; start('stun', t); f.reel = 0; f.left = 0; f.open = true; f.noExec = false; f.stag = 0; f.way = null; f.knee = { move: EXEC.kneel, t: 0.12 }; c.flinch = { dir: tC.copy(c.pos).sub(P.ch.pos).setY(0).normalize().clone(), kind: 2, dur: 0.5 }; near('land', c.pos, 1.1, 40); ring(c.pos, 1.5, '#ffd27a'); G.stop = Math.max(G.stop, 0.07); G.shake = Math.max(G.shake, 0.3); api.rumble(0.8, 160); talk(line, 2.6, true); P.charge = Math.min(100, P.charge + rule.knee); }
  function up(rest) { f.open = false; f.noExec = true; f.ch.victim = null; f.brace = T.brace; f.mode = S.phase === 3 ? 'stalk' : 'host'; f.cd = rest; f.rushT = Math.max(f.rushT, 1.4); f.took = 0; f.perch = null; f.way = null; if (S.phase === 2) flit(); }

  function escape() { // beaten, not killed: he runs for the service tunnel with a case
    const c = f.ch; S.over = true; f.escaped = true; f.dead = false; f.hp = Math.max(1, f.hp); f.open = false; f.noExec = true; f.exec = null; c.victim = null; c.act = null; c.vel.set(0, 0, 0); f.escapeT = 0; c.group.add(serumCase); serumCase.visible = true;
    for (const l of [pin, flash, spot]) put(l, false); pinDot.visible = cone.visible = pool.visible = spot.on = false; mood(null); haloEyes(c, false); S.phase = 0; for (const w of S.waves) w.far = Math.min(w.far, w.R + 2); S.onEnd?.(f, null);
  }
  function escapeStep(dt) {
    const c = f.ch, dx = 18 - c.pos.x, dz = -56 - c.pos.z, d = Math.hypot(dx, dz); f.escapeT += dt; c.act = null; c.victim = null;
    if (d > 0.35 && f.escapeT < 2.8) { const step = Math.min(d, 6 * dt); c.pos.x += dx / d * step; c.pos.z += dz / d * step; c.vel.set(dx / d * 6, 0, dz / d * 6); c.yaw = c.a.face = Math.atan2(-dx, -dz); } else { c.vel.set(0, 0, 0); if (f.escapeT > 2.8) c.group.visible = false; }
    c.animate(dt);
  }

  // ================ what he does ================
  function mind(dt) {
    const c = f.ch; if (f.escaped || S.over) { c.vel.set(0, 0, 0); return; } const me = P.ch, who = L.prey(f) || me, p = who.pos, dist = Math.hypot(p.x - c.pos.x, p.z - c.pos.z), lvl = L.level(c, p), beat = tempo(dt); c.vel.set(0, 0, 0); c.shock = false; c.alert = true; f.stag = Math.max(0, f.stag - dt); f.steadyT = 1; f.fooled -= dt; f.mt -= dt; f.cd -= dt; f.cool -= dt; f.brace -= dt; f.rushT -= dt; f.fanT -= dt; f.slamT -= dt; f.calm = (f.calm || 0) - dt; f.burst = f.tell = 0; f.flank = null; f.pin = 0; f.crouch0 = 0; quiet -= dt; if (f.calm <= 0 && !f.open) f.reel = Math.max(0, f.reel - T.fade * dt); c.crouch += (0 - c.crouch) * Math.min(1, dt * 7);
    if ((f.think -= dt) <= 0) { f.think = 0.12; f.los = L.sees(c, who); } f.lostT = f.los ? 0 : f.lostT + dt;
    if (f.after) { f.after = false; c.victim = null; tA.copy(c.pos).sub(P.ch.pos).setY(0).normalize(); f.kb = tA.clone().multiplyScalar(8); c.flinch = { dir: tA.clone(), kind: 2, dur: 0.8 }; up(1.6); f.mode = f.mode === 'flit' ? 'flit' : 'halt'; f.mt = f.mT = 1; f.floor = S.phase < 3 ? T.hp * T.parts[S.phase - 1] : 1; }
    if (f.stun > 0) { f.stun -= dt * 1.8; f.left = 0; if (!f.open && f.mode !== 'drink' && f.mode !== 'bow') { if (f.mode !== 'halt') start('halt', 0.2); f.mt = Math.max(f.mt, 0.1); } c.shock = f.stun > 0; } // a Pulse only holds him a moment
    if (S.phase < 3 && f.hp <= f.floor + 0.5 && !f.next && f.mode !== 'bow') hurry(); else if (S.phase === 3 && f.hp <= 1.5 && f.mode !== 'dying') { f.open = true; f.noExec = false; start('dying', 5.2); f.knee = { move: EXEC.kneel, t: 0.12 }; f.ch.act = null; haloEyes(c, false); talk('end', 4.6, true); G.stop = 0.1; near('land', c.pos, 1, 40); }
    if (P.hp <= 0 && !['stun', 'dying', 'bow', 'drink'].includes(f.mode)) { c.act = null; L.turn(c, L.toward(c, p), 3, dt); c.aimW += (0 - c.aimW) * Math.min(1, dt * 4); body(dt); return; }
    const M1 = moves[f.mode] || moves.host; M1(dt, { c, p, who, dist, lvl, beat }); if (!f.dead) body(dt);
  }
  function body(dt) { const c = f.ch; L.settle(f, dt, 0.34); if (f.left > 0) { if (f.cool <= 0) shoot(); } c.hot = f.left > 0 || f.mode === 'sweep' || f.mode === 'fan'; c.animate(dt); }
  // One round of a volley, or of a sweep, in the direction the gun is held.
  function shoot() { f.left--; f.cool = f.gap || T.gap; const c = f.ch; tA.copy(f.shotDir || c.aim); L.gunshot(f, tA, f.wide, T.round * rule.dmg.smg * (S.phase === 3 ? 1.1 : 1), 'drum'); }
  const volley = (n, wide, gap) => { f.left = n; f.wide = wide; f.gap = gap || T.gap; f.shotDir = null; f.cool = 0; };
  const aim = (dt, who, up = 1) => { const c = f.ch; c.aimW += (up - c.aimW) * Math.min(1, dt * 9); L.aimAt(c, who.p[J.chest], dt, 10); };
  const down = dt => { const c = f.ch; c.aimW += (0 - c.aimW) * Math.min(1, dt * 9); c.aim.set(-Math.sin(c.yaw), 0, -Math.cos(c.yaw)); };

  // Where he goes in the dark: along the gallery, the gantry, and now and then under the rigs on the floor.
  const PERCH = [[-13.4, 15, -29], [13.4, 15, -29], [-13.4, 15, -41], [13.4, 15, -41], [0, 15, -46], [-13.4, 15, -53], [13.4, 15, -53]], FLOOR = [[-5, 10, -31.5], [5, 10, -31.5], [-5, 10, -41.6], [5, 10, -41.6]]; let round = 0;
  function flit() {
    const c = f.ch, l = ++round % 3 === 0 ? FLOOR : PERCH; let b = null, bs = -1e9; for (const [x, y, z] of l) { const own = Math.hypot(x - c.pos.x, z - c.pos.z, y - c.pos.y), d = Math.hypot(x - P.ch.pos.x, z - P.ch.pos.z), s = (own < 4 ? -30 : -own * 0.12) - (d < 6 ? 12 : 0) - Math.abs(d - 12) * 0.3 + (clearLine(tA.set(x, y + 1.5, z), P.ch.p[J.chest], {}) ? 6 : 0) + Math.random() * 6; if (s > bs) { bs = s; b = [x, y, z]; } }
    start('flit', 9); f.perch = new V(...b); f.way = null; f.left = 0; f.took = 0; near('swing', c.pos, 0.8); talk('dark');
  }
  function blow() { // which of the three comes now
    const n = f.combo[0], C = [HOOK, BUTT, HAMMER][n]; start('blow', [0.66, 0.6, 0.92][n] * (M.noHalo ? 1.18 : 1), C); f.kind = n; near('swing', f.ch.pos, 0.9 + n * 0.15);
  }
  const moves = {
    host(dt, { c, p, who, dist, beat }) {
      L.turn(c, L.toward(c, p), 4.5, dt); aim(dt, who); const N = M.noMusic; talk('host');
      if (f.lostT > 1.2 || dist > T.far + 3) L.go(f, p, T.walk * 1.7, dt, f.los ? 2 : 0.4); else { const s = Math.sin(bt.t * 0.13) > 0 ? 1 : -1, x = (p.x - c.pos.x) / (dist || 1), z = (p.z - c.pos.z) / (dist || 1), k = dist > T.far ? 1 : dist < T.near ? -1 : 0.25 * Math.sin(bt.t * 0.21); c.vel.set(-z * s * 0.7 + x * k, 0, x * s * 0.7 + z * k).multiplyScalar(T.walk); f.way = null; }
      if (dist < 1.7 && L.level(c, p) && f.cd <= 0) { f.combo = [1]; blow(); return; }
      if (beat && f.cd <= 0) { if (bt.n === 3 && bt.bars > 0 && bt.bars % T.sweep.every === T.sweep.every - 1 && f.los && !f.swept) { f.swept = true; start('sweep', beatLen() * 4.2); f.side = Math.random() < 0.5 ? 1 : -1; near('mag', c.pos, 1, 40); return; } if (bt.n !== 3) { if (!bt.n) f.swept = f.swept && bt.bars % T.sweep.every === 0; if (f.los && !(N && bt.n === 1)) volley(T.volley, T.spread * (N ? 1.7 : 1)); } }
    },
    sweep(dt, { c, p }) { // one beat with the gun held out to the side, then across the whole room
      const t = 1 - f.mt / f.mT, a = clamp((t - 0.25) / 0.72, 0, 1); if (f.base === undefined || t < 0.24) f.base = L.toward(c, p); const y = f.base + f.side * T.sweep.arc * (1 - 2 * a); L.turn(c, y, 9, dt); c.aimW += (1 - c.aimW) * Math.min(1, dt * 10);
      const d = Math.max(4, Math.hypot(p.x - c.pos.x, p.z - c.pos.z)); tA.set(-Math.sin(y) * d, p.y + T.sweep.high - c.p[J.shR].y, -Math.cos(y) * d).normalize(); c.aim.lerp(tA, Math.min(1, dt * 16)).normalize(); if (t < 0.25 && Math.random() < dt * 60) spray(c.muzzle, { x: 0, y: 0, z: 0 }, 1, '#ffc46a', { speed: 0.4, size: 0.07, life: 0.14, g: 0 });
      if (a > 0 && !f.done) { f.done = true; volley(T.sweep.rounds, 0.012, f.mT * 0.72 / T.sweep.rounds); } if (f.mt <= 0) { f.base = undefined; f.left = 0; f.mode = 'host'; f.cd = beatLen() * 1.5; }
    },
    flit(dt, { c }) { // he runs. This is when he can be hurt most
      if (L.go(f, f.perch, T.run, dt, 0.7) || f.mt <= 0 || (f.lostWay || 0) > 2) { f.lostWay = 0; f.mode = 'show'; f.mt = f.mT = rand(...T.hold); f.took = 0; f.cd = 0.5; } else { if (c.vel.lengthSq() > 0.1) L.turn(c, Math.atan2(-c.vel.x, -c.vel.z), 12, dt); if ((f.stepT = (f.stepT || 0) - dt) < 0) { f.stepT = 0.24; near('step', c.pos, 2.4, 30); } if (Math.random() < dt * 45) spray(tA.copy(c.p[J.chest]), { x: 0, y: 0.2, z: 0 }, 1, '#ffc46a', { speed: 0.5, size: 0.03, life: 0.9, g: 1.2 }); } down(dt);
    },
    show(dt, { c, p, who, dist, lvl, beat }) {
      L.turn(c, L.toward(c, p), 6, dt); aim(dt, who); const lit = spot.on && Math.hypot(spot.at.x - P.ch.pos.x, spot.at.z - P.ch.pos.z) < T.spot.r; f.lit = lit; if (lvl && dist > 5 && c.pos.y < 11) c.vel.set(-Math.cos(c.yaw), 0, Math.sin(c.yaw)).multiplyScalar(Math.sin(bt.t * 0.4) * 1.6);
      if (dist < 1.8 && lvl && f.cd <= 0) { f.combo = [1]; blow(); return; } if (beat && f.cd <= 0 && f.los && (lit ? bt.n !== 3 : bt.n % 2 === 0) && !(M.noMusic && bt.n === 1)) volley(lit ? T.volley : T.volley - 1, lit ? T.spot.lit : T.spot.wide);
      if (f.mt <= 0 || f.took > T.hurt || f.lostT > 3) flit();
    },
    bow(dt, { c, p }) { c.act.t = 1 - Math.max(0, f.mt) / f.mT; L.turn(c, L.toward(c, p), 6, dt); down(dt); if (f.mt <= 0) { c.act = null; if (f.next) { const n = f.next; f.next = 0; part(n); } else { f.mode = 'stalk'; f.cd = 0.4; } } },
    drink(dt, { c, p }) { const t = c.act.t = 1 - Math.max(0, f.mt) / f.mT; L.turn(c, L.toward(c, p), 4, dt); down(dt); if (t > 0.5 && !f.done) { f.done = true; near('vial', c.pos, 1.2, 60); haloEyes(c, true); } if (t > 0.6 && Math.random() < dt * 50) spray(c.p[J.head], { x: 0, y: 0.6, z: 0 }, 1, '#ff3048', { speed: 1.6, size: 0.035, life: 0.7, g: -0.5 }); if (f.mt <= 0) { c.act = null; c.a.style = STYLES.saintdosed; near('growl', c.pos, 1.2, 80); near('roar', c.pos, 0.7, 80); ring(c.pos, 3, '#ff3048'); G.shake = Math.max(G.shake, 0.3); f.mode = 'stalk'; f.cd = 0.2; f.rushT = 0.4; } },
    halt(dt, { c, p }) { L.turn(c, L.toward(c, p), 3, dt); down(dt); if (f.mt <= 0) { c.act = null; f.mode = S.phase === 3 ? 'stalk' : S.phase === 2 ? 'show' : 'host'; if (f.mode === 'show') { f.mt = f.mT = 4; } } },
    stun(dt, { c }) { down(dt); f.knee.t += ((f.mt < 0.35 ? 0.1 : 0.42 + Math.sin(bt.t * 2) * 0.05) - f.knee.t) * Math.min(1, dt * 9); c.victim = f.knee; if (f.mt <= 0) up(0.7); },
    dying(dt, { c }) { down(dt); f.knee.t += (0.44 + (1 - f.mt / f.mT) * 0.12 - f.knee.t) * Math.min(1, dt * 6); c.victim = f.knee; if (f.mt <= 0 && !P.exec) escape(); },

    // ---- the last part, up close ----
    stalk(dt, { c, p, who, dist, lvl }) {
      const C = T.close, R = T.rush, tired = M.noHalo, sp = tired ? C.slow : C.speed; talk(tired ? 'tired' : 'close'); c.aimW += (0 - c.aimW) * Math.min(1, dt * 8); c.aim.set(-Math.sin(c.yaw), 0, -Math.cos(c.yaw));
      if (f.cd > 0 && dist < 5 && lvl) { L.turn(c, L.toward(c, p), 7, dt); const s = Math.sin(bt.t * 0.7) > 0 ? 1 : -1; c.vel.set(-Math.cos(c.yaw) * s, 0, Math.sin(c.yaw) * s).multiplyScalar(2.6); if (dist < 2.4) c.vel.add(tA.set(Math.sin(c.yaw), 0, Math.cos(c.yaw)).multiplyScalar(1.8)); return; }
      if (dist > 1.5 || !lvl) L.go(f, p, sp, dt, 1.2); if (dist < 4 && f.los) L.turn(c, L.toward(c, p), 10, dt); else if (c.vel.lengthSq() > 0.1) L.turn(c, Math.atan2(-c.vel.x, -c.vel.z), 10, dt); if (!f.los || f.cd > 0 || who !== P.ch && dist > 2 || L.held()) return;
      if (dist < 2.5 && lvl) { f.combo = tired ? [pickOf([0, 1]), 2] : pickOf([[0, 1, 2], [0, 2], [1, 0, 2], [0, 1, 0, 2]]); blow(); return; }
      if (!M.noMusic && f.slamT <= 0 && dist < 9 && lvl) { f.slamT = rand(8, 12); start('slam', 1.0, HAMMER); near('growl', c.pos, 1, 50); return; }
      if (f.rushT <= 0 && lvl && dist > 3.4 && dist < 12) { tA.set(c.pos.x, c.pos.y + 0.8, c.pos.z); tB.set((p.x - c.pos.x) / dist, 0, (p.z - c.pos.z) / dist); if (!raycast(tA, tB, dist - 0.4, { glass: true, rail: true })?.box) { f.rushT = rand(...R.cd) * (tired ? 1.5 : 1); start('wind', R.tell * (tired ? 1.35 : 1), DIVE); near('growl', c.pos, 1, 50); return; } }
      if (f.fanT <= 0 && dist > 4.5) { f.fanT = rand(5, 8); start('fan', 1.5); f.side = Math.random() < 0.5 ? 1 : -1; near('mag', c.pos, 1, 40); }
    },
    blow(dt, { c, p, dist, lvl }) { // each lands at 0.55 of the way. Until 0.42 he turns with Ivaan, and then he is committed
      const t = c.act.t = 1 - Math.max(0, f.mt) / f.mT, n = f.kind, C = T.close; down(dt); L.turn(c, L.toward(c, p), t < 0.42 ? 9 : 1.2, dt); if (t > 0.36 && t < 0.56) c.vel.set(-Math.sin(c.yaw), 0, -Math.cos(c.yaw)).multiplyScalar(dist > 1.1 ? 6 : 0.5);
      if (!f.done && t >= 0.55) { f.done = true; if (n === 2) { near('slam2', c.pos, 0.9, 40); G.shake = Math.max(G.shake, 0.3); ring(tA.copy(c.pos).add(tB.set(-Math.sin(c.yaw), 0, -Math.cos(c.yaw))), 1.6, '#ff4060'); } if (dist < C.reach && lvl && L.ahead(c, p) > 0.35 && L.prey(f) === P.ch && L.strike(c.pos, C.blow[n] * (M.noHalo ? 0.8 : 1) * rule.doc, S.phase < 3 ? 6 : n === 2 ? 8 : 0)) { api.play(n === 2 ? 'kick' : 'punch', 1.2); G.stop = Math.max(G.stop, 0.05); if (n === 2) f.combo.length = 1; } }
      if (f.mt <= 0) { f.combo.shift(); if (S.phase === 3 && f.combo.length && dist < 4.5 && P.hp > 0) { blow(); return; } c.act = null; f.cd = S.phase === 3 ? C.rest * (M.noHalo ? 1.6 : 1) : 1.6; f.mode = S.phase === 3 ? 'stalk' : S.phase === 2 ? 'show' : 'host'; if (S.phase === 2) f.mt = 0; }
    },
    slam(dt, { c, p }) { const t = c.act.t = 1 - Math.max(0, f.mt) / f.mT; down(dt); L.turn(c, L.toward(c, p), 4, dt); if (t < 0.5 && Math.random() < dt * 40) spray(c.p[J.haR], { x: 0, y: 0, z: 0 }, 1, '#ff4fb0', { speed: 0.6, size: 0.05, life: 0.3, g: 0 }); if (t >= 0.55 && !f.done) { f.done = true; wave(c.pos, 14); near('slam2', c.pos, 1.1, 60); if (Math.hypot(p.x - c.pos.x, p.z - c.pos.z) < 1.6) L.strike(c.pos, T.drop.dmg * rule.doc, 6); } if (f.mt <= 0) { c.act = null; f.mode = 'stalk'; f.cd = 0.9; } },
    wind(dt, { c, p }) { const R = T.rush, k = 1 - Math.max(0, f.mt) / f.mT; c.act.t = 0.45 * k; down(dt); L.turn(c, L.toward(c, p), k < 0.8 ? 8 : 1, dt); c.vel.set(Math.sin(c.yaw), 0, Math.cos(c.yaw)).multiplyScalar(1.2); if (f.mt <= 0) { f.mode = 'rush'; f.done = false; f.run = R.far; f.dir = (f.dir || new V()).set(-Math.sin(c.yaw), 0, -Math.cos(c.yaw)); near('swing', c.pos, 1.3, 40); talk(M.noHalo ? 'tired' : 'close'); } },
    rush(dt, { c, dist, lvl }) {
      const R = T.rush, sp = R.speed * (M.noHalo ? 0.75 : 1); c.act.t = 0.5 + 0.3 * (1 - f.run / R.far); f.run -= sp * dt; down(dt); c.vel.copy(f.dir).multiplyScalar(sp); if (Math.random() < dt * 40) spray(c.p[J.pel], { x: 0, y: 0.2, z: 0 }, 1, '#ff3048', { speed: 0.5, size: 0.04, life: 0.4, g: 0 });
      if (!f.done && dist < 1.35 && lvl) { f.done = true; if (L.strike(c.pos, R.dmg * (M.noHalo ? 0.8 : 1) * rule.doc, R.push)) { api.play('slam2', 0.6); G.shake = Math.max(G.shake, 0.35); f.run = 0; } else if (rule.dodge && (P.mode === 'roll' || P.dash > 0)) { P.charge = Math.min(100, P.charge + rule.dodge); api.play('ui', 1.2); } }
      const h = raycast(tA.set(c.pos.x, c.pos.y + 0.8, c.pos.z), f.dir, 0.8, { glass: true, rail: true }); if (h?.box && !h.box.walk) { c.act = null; c.vel.set(0, 0, 0); near('slam2', c.pos, 1, 50); G.shake = Math.max(G.shake, 0.3); c.flinch = { dir: f.dir.clone().negate(), kind: 0, dur: 0.8 }; start('halt', R.daze); f.brace = Math.min(f.brace, 0); return; } // into a wall: dazed, and easier to put down
      if (f.run <= 0) { start('halt', R.rest); }
    },
    fan(dt, { c, p, who, dist, lvl }) { // he skips back and empties the drum from the hip, from one side to the other
      const t = 1 - Math.max(0, f.mt) / f.mT, a = clamp((t - 0.36) / 0.6, 0, 1); if (t < 0.34) f.base = L.toward(c, p); const y = f.base + f.side * 0.5 * (1 - 2 * a); L.turn(c, y, 10, dt); c.aimW += (1 - c.aimW) * Math.min(1, dt * 12); tA.copy(who.p[J.chest]).sub(c.p[J.shR]); const up = tA.y; tA.set(-Math.sin(y) * dist, up, -Math.cos(y) * dist).normalize(); c.aim.lerp(tA, Math.min(1, dt * 16)).normalize(); if (t < 0.36) c.vel.set(Math.sin(c.yaw), 0, Math.cos(c.yaw)).multiplyScalar(4); if (a > 0 && !f.done) { f.done = true; volley(16, 0.03, f.mT * 0.6 / 16); } if (f.mt <= 0) { f.left = 0; f.base = undefined; f.mode = 'stalk'; f.cd = 0.5; }
    },
  };
  L.held = () => P.mode === 'exec' || !!P.chain;

  // ================ the rigs over the dance floor ================
  // Call it when rig i is shot. S.trusses[i].y is its height, for whoever draws it. False if it has already come down
  S.shotTruss = i => { const t = S.trusses[i]; if (!t || t.state) return false; t.state = 1; t.t = 0; tA.set(t.x, t.y, t.z); near('sparks', tA, 1.2, 60); near('creak', tA, 1.2, 60); spray(tA, { x: 0, y: -0.4, z: 0 }, 30, '#ffd9a0', { speed: 4, spread: 1, size: 0.035, life: 0.9 }); ring(tB.set(t.x, HALL.y, t.z), T.truss.r, '#ffb23a'); return true; };
  function trussStep(dt) {
    for (const t of S.trusses) { if (t.state !== 1) continue; const was = t.t; t.t += dt; if (Math.floor(was * 5) !== Math.floor(t.t * 5)) ring(tB.set(t.x, HALL.y, t.z), T.truss.r, '#ffb23a'); const q = Math.max(0, t.t - T.truss.wait); t.y = Math.max(HALL.y + 0.3, T.truss.y - 9 * q * q); if (t.y > HALL.y + 0.31) continue;
      t.state = 2; const at = new V(t.x, HALL.y + 0.2, t.z); near('truss', at, 1.4, 90); near('sparks', at, 1, 60); const hit = f && !f.dead && Math.hypot(f.ch.pos.x - t.x, f.ch.pos.z - t.z) < T.truss.r + 0.3 && Math.abs(f.ch.pos.y - HALL.y) < 1.6; fell = true; api.explode(at, T.truss.r + 0.6, 150); fell = false; spray(at, { x: 0, y: 0.8, z: 0 }, 40, '#ffd9a0', { speed: 7, spread: 1, size: 0.04, life: 0.8 }); G.shake = Math.max(G.shake, 0.6);
      if (hit && !f.next && !['drink', 'bow', 'dying'].includes(f.mode)) { f.hp = Math.max(f.floor, f.hp - T.truss.dmg); api.hitMark('head'); if (f.hp > f.floor + 0.5) kneel(T.truss.stun, 'truss'); } else if (f && !f.dead) talk('truss', 2.6, true); }
  }

  // ================ every frame, after the enemies have moved ================
  S.step = (dt, rdt = dt) => {
    if (f?.escaped) { escapeStep(rdt); return; } trussStep(dt); waveStep(dt); if (!f || S.over) return; const c = f.ch;
    if (S.phase === 2) {
      pin.p.copy(c.p[J.chest]).y += 0.1; pin.k = 0.9 + 0.2 * Math.sin(bt.t * 6.28); pinDot.visible = true; pinDot.position.copy(c.p[J.chest]).add(tA.set(-Math.sin(c.yaw) * 0.17, 0.08, -Math.cos(c.yaw) * 0.17)); const strobe = bt.t % 2; flash.k = G.ts > 0.6 ? 0.85 * Math.exp(-strobe * 5) : 0; // one flash every second beat, about one a second, and none in slow motion
      if (f.exec) pinDot.visible = false; const s = T.spot, x = P.ch.pos.x - spot.at.x, z = P.ch.pos.z - spot.at.z, l = Math.hypot(x, z), m = Math.min(l, s.speed * dt); if (l > 0.01) { spot.at.x += x / l * m; spot.at.z += z / l * m; } spot.at.y += (P.ch.pos.y - spot.at.y) * Math.min(1, dt * 3); spot.dir.copy(spot.at).sub(spot.p); const far = spot.dir.length(); spot.dir.divideScalar(far); spot.r = far * 1.7; spot.cos = Math.cos(Math.atan(s.r * 1.25 / far)); spot.k = f.lit ? 4.2 : 3; spot.c = f.lit ? HOT : WHITE; pool.visible = cone.visible = true; pool.position.set(spot.at.x, spot.at.y + 0.07, spot.at.z); pool.scale.setScalar(s.r); pool.material.opacity = f.lit ? 0.3 : 0.15; cone.position.copy(spot.p); cone.scale.set(s.r * 1.1, far, s.r * 1.1); cone.quaternion.setFromUnitVectors(tB.set(0, -1, 0), spot.dir); cone.material.uniforms.k.value = f.lit ? 0.4 : 0.24;
      if (!M.noMusic && !f.next && P.hp > 0) dropStep(dt);
    } else { pin.k = 0; flash.k = 0; pinDot.visible = false; }
  };
  // Four beats of warning from the speakers on the stage, and then the ring.
  let rise = 0; function dropStep(dt) {
    const k = bt.bars % T.drop.every, at = tC.set(0, HALL.y, HALL.stage.z0 + 1.2); if (k === 1 && rise === 0) { rise = 1; talk('drop', 2.4, true); near('laser', at, 0.7, 90); }
    if (rise === 1) { if (k !== 1) { rise = 2; wave(at, 30); if (rule.id === 'hard') f.twice = beatLen() * 2; } else if (bt.n !== f.told) { f.told = bt.n; ring(at, 2 + bt.n * 1.6, '#ff4fb0'); } } else if (rise === 2 && k !== 1 && k !== 2) rise = 0; if (f.twice > 0 && (f.twice -= dt) <= 0) wave(at, 30);
  }
  return S;
}
