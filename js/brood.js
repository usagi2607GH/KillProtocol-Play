// The turned: people whose Halo woke up. They do not think like guards. Each one runs on its own brain here, through f.brain in game.js.
//   thrall   the swarm: runs on all fours, circles, lunges, and gets back up      wisp    falls apart into red mist and comes together behind Ivaan
//   siren    blind, hunts by ear, and her scream scrambles the implant            gorger  a wall of flesh that throws the dead and eats them
// Ultraviolet is what they fear: f.uv, 0 to about 1.5, is how much of it falls on each of them. See uv.js.
import * as THREE from 'three';
import { raycast, clearLine, findPath, cellAt, isOpen, cellPos, nearestOpen, pushOut, groundAt } from './physics.js';
import { J } from './character.js';
import { hasLook } from './body.js';
import { lambert } from './mood.js';
import { qual } from './qual.js';
import { SKILLS } from './skills.js';
import { spotted } from './move.js';
import { rule } from './tier.js';
import { toast } from './ui.js';
import { BROOD_STYLES, REACHING, GALLOP, POUNCE, SPRAWL, RIP, SLEEPS, STIR, RISE_UP, RISE_DOWN, SCALD, UNRAVEL, RAKE, SHRIEK, SLAM, HEAVE, FEED } from './broodclips.js';
const V = THREE.Vector3, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), rand = (a, b) => a + Math.random() * (b - a), any = l => l[Math.floor(Math.random() * l.length)];

// ---- tuning. Seconds, metres and points of health, unless it says otherwise ----
export const BROOD = {
  hard: 1.6, // how much harder they all hit on Challenging
  tokens: 3, mercy: 0.45, // how many may strike at the same time, and how long nobody else hits after one has
  burnAt: 0.3, dps: 34, // ultraviolet stronger than this burns them, and what a full lamp takes off a thrall each second
  sleep: { step: 0.62, loud: 1.7, calm: 0.09, touch: 0.95 }, // how much of a noise's reach wakes a sleeper, how much a shot counts, how fast they settle again, and how near is too near
  thrall: {
    hp: 62, run: 6.1, gallop: 9, prowl: 1.3, gallopFrom: 7.5, // health, and metres a second
    lunge: { from: 2.3, to: 5.2, tell: 0.46, air: 0.36, reach: 1.05, dmg: 13, down: 0.8 }, // how near and far it starts one, the warning, the flight, and how long it lies there after missing
    claw: { at: 1.75, dur: 0.62, reach: 1.75, dmg: 9, more: 0.5 }, rest: [0.7, 1.7], // a swing lands half way through dur
    rise: [5, 8], warn: 1.5, up: 1.55, lives: [1, 2], back: 0.7, // seconds before it gets up, how long it twitches first, how long getting up takes, how many times, and the share of its health it comes back with
    temper: [6, 10], // how long the pack waits at the edge of a lamp before one of them runs in after Ivaan
  },
  wisp: { hp: 95, walk: 2.1, near: 6.5, far: 11, tell: 0.42, gather: 0.52, wind: 0.36, dmg: 18, reach: 2, solid: 1.5, rest: [1.6, 3], held: 1.8, speed: 13 }, // tell: coming apart. gather: the shape in the mist. solid: how long she has to stay in one piece after a strike
  siren: { hp: 120, walk: 1.05, seek: 2.6, ears: 1.25, breath: 1.1, wind: 1.25, reach: 13, call: 20, lock: 5, dmg: 6, stop: 34, rest: 7, claw: 14 }, // breath: how near she hears even someone who creeps. stop: the damage that breaks off a scream. lock: seconds without skills
  gorger: { hp: 520, walk: 2.5, k: 1.26, slam: { from: 2.9, reach: 3.5, tell: 0.95, dmg: 30, rest: 1.3 }, toss: { from: 6, to: 19, dur: 1.25, dmg: 22, r: 1.7, rest: [4, 6.5] }, feedAt: 0.55, feed: 4.2, heal: 46, stop: 95, dazed: 2.6, front: 0.55, back: 1.9, exec: 250 }, // front and back: share of the damage that gets through from there. stop: damage that breaks off a meal
};

// ---- looks: the sculpts of vespercast.js if the game has them, otherwise people we already know ----
const LOOKS = { thrall: [['thrallf', 'thrallf~0.2', 'thrallf~0.55', 'thrallm', 'thrallm~0.35', 'thrallm~0.7'], ['prisoner', 'patient']], wisp: [['wisp'], ['risen']], siren: [['siren'], ['prisoner']], gorger: [['gorger'], ['risen']], seraph: [['seraph'], ['risen']] };
export const lookOf = kind => { const [want, spare] = LOOKS[kind], l = want.filter(hasLook); return any(l.length ? l : spare); };

const VOICE = { // what each of them has left of a throat
  thrall: { hurt: 'thrallhurt', die: 'thralldie', gap: 0.9 }, wisp: { hurt: 'wispvoice', die: 'wispvoice', gap: 1.6, vol: 1.1 },
  siren: { hurt: 'thrallhurt', die: 'thralldie', rate: 1.3, gap: 0.8 }, gorger: { hurt: 'gorgehurt', die: 'gorgehurt', gap: 1.8, vol: 0.8 } };

// ---- red mist, and eyes in the dark: two clouds of points, one draw each ----
const MAXP = 420, MAXE = 160;
export function makeHaze(scene) {
  const cloud = (n, add) => {
    const g = new THREE.BufferGeometry(), at = (k, s) => { const a = new THREE.BufferAttribute(new Float32Array(n * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }, pos = at('position', 3), col = at('tint', 4), size = at('size', 1);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { h: { value: 400 }, mx: { value: 420 } },
      vertexShader: 'attribute vec4 tint;attribute float size;uniform float h;uniform float mx;varying vec4 c;void main(){vec4 p=modelViewMatrix*vec4(position,1.);c=tint;c.a*=1.-smoothstep(20.,42.,-p.z);gl_PointSize=min(size*h/max(-p.z,.2),mx);gl_Position=projectionMatrix*p;}',
      fragmentShader: add ? 'varying vec4 c;void main(){float r=length(gl_PointCoord-.5)*2.;float k=max(0.,1.-r);gl_FragColor=vec4(mix(c.rgb,vec3(1.,.85,.8),pow(k,6.)),c.a*(k*k*.8+pow(k,7.)));}' : 'varying vec4 c;void main(){vec2 q=gl_PointCoord-.5;float r=length(q)*2.;gl_FragColor=vec4(c.rgb,c.a*pow(max(0.,1.-r),1.6));}' });
    const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = add ? 5 : 4; o.onBeforeRender = (r, s, cam) => { m.uniforms.h.value = r.domElement.height * cam.projectionMatrix.elements[5] / 2; }; g.setDrawRange(0, 0); scene.add(o); return { o, g, pos, col, size };
  };
  const mist = cloud(MAXP, false), eyes = cloud(MAXE, true), ps = Array.from({ length: MAXP }, () => ({ t: 0, T: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 1, a: 1, r: 1, g: 0, b: 0 })), C = new THREE.Color(), t = new V(); let next = 0, ne = 0;
  const H = {
    // a puff at p, thrown about by spread, that lives for T seconds and ends s metres wide
    puff(p, colour, { n = 1, spread = 0.3, v = 0.4, up = 0.1, T = 1, s = 0.9, a = 0.4 } = {}) { C.set(colour); for (let i = 0; i < n; i++) { const q = ps[next++ % (qual.low ? 128 : MAXP)]; q.T = q.t = T * rand(0.7, 1.3); q.x = p.x + rand(-1, 1) * spread; q.y = p.y + rand(-1, 1) * spread; q.z = p.z + rand(-1, 1) * spread; q.vx = rand(-1, 1) * v; q.vy = rand(-0.5, 1) * v + up; q.vz = rand(-1, 1) * v; q.s = s * rand(0.7, 1.3); q.a = a; const k = rand(0.7, 1.15); q.r = C.r * k; q.g = C.g * k; q.b = C.b * k; } },
    eye(p, r, g, b, a, s) { if (ne >= (qual.low ? 64 : MAXE)) return; const i = ne++; eyes.pos.setXYZ(i, p.x, p.y, p.z); eyes.col.setXYZW(i, r, g, b, a); eyes.size.setX(i, s); },
    pair(c, a, s = 0.11) { const h = c.m.head; for (const x of [-0.033, 0.033]) H.eye(t.set(x, 0.012, -0.108).multiplyScalar(c.k).applyQuaternion(h.quaternion).add(h.position), 1, 0.09, 0.06, a, s * c.k); },
    step(dt) { mist.o.material.uniforms.mx.value = qual.low ? 96 : 420; let n = 0; for (const q of ps) { if (q.t <= 0) continue; q.t -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; const d = Math.exp(-dt * 1.4); q.vx *= d; q.vy *= d; q.vz *= d; const k = 1 - Math.max(0, q.t) / q.T; mist.pos.setXYZ(n, q.x, q.y, q.z); mist.col.setXYZW(n, q.r, q.g, q.b, q.a * Math.sin(Math.PI * Math.sqrt(k))); mist.size.setX(n++, q.s * (0.45 + 0.55 * k)); } done(mist, n); },
    show() { eyes.o.material.uniforms.mx.value = qual.low ? 96 : 420; done(eyes, ne); ne = 0; }, // once a frame, after every eye has been put in
    clear() { for (const q of ps) q.t = 0; ne = 0; done(mist, 0); done(eyes, 0); },
  };
  const done = (c, n) => { c.g.setDrawRange(0, n); c.o.visible = n > 0; if (n) for (const a of [c.pos, c.col, c.size]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } };
  return H;
}

// ---- things every one of them does, and Seraphine too ----
export const faceTo = (c, yaw, k, dt) => { c.yaw = wrap(c.yaw + wrap(yaw - c.yaw) * (1 - Math.exp(-dt * k))); };
export function pose(f, clip, t, gaze = 0) { // the whole body follows a clip. Going from one clip to another eases like any other change of move
  const c = f.ch, q = f.posed ||= { clip: null, t: 0, gaze: 0, feet: true }; if (!c.pose || q.clip !== clip) c.a.state = 'ground'; q.clip = clip; q.t = t; q.gaze = gaze; c.pose = q;
}
export function act(f, clip, t) { const q = f.acted ||= { clip: null, t: 0 }; q.clip = clip; q.t = t; f.ch.act = q; }
export const dodging = P => P.inv > 0 || P.mode === 'roll' || P.dash > 0;
export function settle(c, dt, fall = 9) { pushOut(c.pos, 0.34, 1.6); const g = groundAt(c.pos.x, c.pos.z, c.pos.y); c.pos.y = g > c.pos.y ? Math.min(g, c.pos.y + dt * 6) : Math.max(g, c.pos.y - dt * fall); }
const NOWHERE = -60;
export const hideBody = c => { c.group.visible = false; for (const q of c.p) q.y = NOWHERE; }; // nothing to see, and nothing for a bullet to hit

export function makeBrood(api, M) {
  const { G, P, FOE, scene, spray, near, ring, rumble, uv } = api, tA = new V(), tB = new V(), tC = new V(), haze = makeHaze(scene), list = [], lumps = [];
  const T = BROOD.thrall, W = BROOD.wisp, S = BROOD.siren, B = BROOD.gorger;
  Object.assign(FOE, { thrall: { hp: T.hp, gun: null, speed: T.run, bare: true }, wisp: { hp: W.hp, gun: null, speed: W.walk, bare: true, k: 1.08 }, siren: { hp: S.hp, gun: null, speed: S.walk, bare: true }, gorger: { hp: B.hp, gun: null, speed: B.walk, bare: true, k: B.k, tough: true, noExec: true } });
  let now = 0, mercy = 0, paths = 0, temper = 8, growl = 0, tipped = 0;
  const K = { list, haze }, harm = () => rule.id === 'hard' ? BROOD.hard : 1;
  const tokens = () => { let n = 0; for (const f of list) if (!f.dead && f.b.tok) n++; return n; }, busyWisp = me => list.some(f => f !== me && !f.dead && f.type === 'wisp' && f.b.tok);
  const sound = (n, f, v = 1, r = 30) => near(n, f.ch.pos, v, r), set = (f, mode, t = 0) => { const b = f.b; b.mode = mode; b.t = t; b.t0 = t; b.done = false; };
  const voiced = (f, n, v = 1, r = 34) => near(n, f.ch.pos, v, r, { rate: f.voice.rate }); let screech = 0;
  const seen = f => { if (f.type !== 'thrall' || now < screech) { voiced(f, f.type === 'wisp' ? 'wispvoice' : 'thrall', 0.8); return; } screech = now + 1.1; voiced(f, 'thrallscreech', 1, 44); }; // the first of a pack screams, the rest snarl
  const free = f => { f.ch.pose = null; f.ch.act = null; }, idle = f => { f.b.tok = false; free(f); set(f, f.type === 'thrall' ? 'hunt' : f.type === 'wisp' ? 'stalk' : f.type === 'siren' ? 'listen' : 'walk'); };

  // ---- hitting Ivaan. Returns true if it landed ----
  K.strike = (from, dmg, dir, knock = 0) => {
    if (P.hp <= 0 || P.god || P.chain || P.exec || mercy > 0 || M.film || dodging(P)) return false; mercy = BROOD.mercy; api.hurtMe(dmg * harm(), from); if (P.hp <= 0) return true;
    if (knock) { api.resetMove(P); P.mode = 'fall'; P.vy = 2.6; P.ch.vel.set(dir.x * knock, 0, dir.z * knock); P.inv = 0.6; } else { P.ch.vel.x += dir.x * 2; P.ch.vel.z += dir.z * 2; }
    return true;
  };

  // ================ coming and going ================
  K.spawn = (kind, x, y, z, { asleep = false, yaw, hp, prowl = false, lives } = {}) => {
    const f = api.spawn(kind, x, z, 0, null, !asleep && !prowl && kind !== 'siren', yaw, y, { look: lookOf(kind) }), c = f.ch, one = T.lives;
    c.a.style = BROOD_STYLES[kind]; f.voice = { ...VOICE[kind], rate: (VOICE[kind]?.rate ?? 1) * rand(0.9, 1.12) }; f.turned = true; f.uv = 0; f.ours = true; if (hp) f.hp = Math.min(f.maxHp, hp);
    f.b = { kind, mode: '', t: 0, t0: 0, done: false, tok: false, think: rand(0, 0.2), see: false, lost: 0, known: new V().copy(P.ch.pos), way: null, wayT: 0, stuck: 0, cool: rand(0.3, 1.5), side: Math.random() < 0.5 ? -1 : 1, ang: rand(0, 6.28), ph: Math.random(), want: 0, go: new V(), dir: new V(), from: new V(), to: new V(), stir: 0, burn: 0, burnt: 0, lives: lives ?? (kind === 'gorger' ? 0 : kind === 'thrall' ? Math.round(rand(...one)) : 1), rise: 0, rag: null, sleep: null, gallop: 0, leapT: rand(0, 2), brave: 0, glow: 0.5, step: 0, voice: rand(1, 5), goal: null, hurt: 0, ears: 0, n: 0, hz: Math.random() * 9 };
    f.brain = dt => brain(f, dt); f.onHurt = (...a) => onHurt(f, ...a); f.onDeath = (dir, pt, src, head) => onDeath(f, dir, pt, src, head);
    list.push(f); if (asleep) toSleep(f, asleep === true ? any(['stand', 'stand', 'stand', 'kneel', 'kneel', 'lie']) : asleep); else { idle(f); if (prowl && kind !== 'siren') { f.state = 'calm'; set(f, 'prowl'); } } brain(f, 0.001); return f;
  };
  function toSleep(f, how) {
    const c = f.ch; f.state = 'calm'; f.b.sleep = how; set(f, 'sleep'); if (how !== 'hang') return;
    const h = raycast(tA.copy(c.pos).setY(c.pos.y + 1), tB.set(0, 1, 0), 9, {}); if (!h) { f.b.sleep = 'stand'; return; } f.b.floor = c.pos.y; c.pos.y += 1 + h.t - 2.02 * c.k; if (c.pos.y < f.b.floor + 0.2) { c.pos.y = f.b.floor; f.b.sleep = 'stand'; }
  }
  function remove(f) { const i = list.indexOf(f); if (i >= 0) list.splice(i, 1); f.ch.remove(); api.setFoes(api.foes().filter(o => o !== f)); }
  K.clear = () => { for (const f of [...list]) remove(f); for (const l of lumps) l.m.removeFromParent(); lumps.length = 0; haze.clear(); mercy = 0; };
  K.alive = () => { let n = 0; for (const f of list) if (!f.dead || f.b.rise > 0) n++; return n; }; // the ones that will get up again count
  K.awake = () => { let n = 0; for (const f of list) if (!f.dead && f.b.mode !== 'sleep') n++; return n; };
  K.snap = () => list.filter(f => !f.dead || f.b.rise > 0).map(f => { const p = f.dead ? f.ch.p[J.pel] : f.ch.pos, b = f.b; return [b.kind, +p.x.toFixed(2), +(b.sleep === 'hang' && b.mode === 'sleep' ? b.floor : p.y).toFixed(2), +p.z.toFixed(2), +f.ch.yaw.toFixed(2), f.dead ? Math.round(f.maxHp * T.back) : Math.round(f.hp), !f.dead && b.mode === 'sleep' ? b.sleep : !f.dead && f.state === 'calm' ? 'prowl' : 0, f.dead ? b.lives - 1 : b.lives]; });
  K.load = l => { K.clear(); for (const [kind, x, y, z, yaw, hp, how, lives] of l || []) K.spawn(kind, x, y, z, { yaw, hp, lives, asleep: how && how !== 'prowl' ? how : false, prowl: how === 'prowl' }); };

  // ================ asleep, and what wakes them ================
  function wake(f, wait = 0) { const b = f.b; if (b.mode !== 'sleep') return; f.state = 'fight'; set(f, 'wake', wait + 0.75); b.wait = wait; b.stir = 0; b.known.copy(P.ch.pos); for (const o of list) if (o !== f && !o.dead && o.b.mode === 'sleep' && o.ch.pos.distanceTo(f.ch.pos) < 3.2) o.b.stir += 0.3; }
  K.wakeAll = (p, r) => { for (const f of list) if (!f.dead) { const d = f.ch.pos.distanceTo(p); if (d > r) continue; if (f.b.mode === 'sleep') wake(f, 0.15 + d * 0.06 + rand(0, 0.5)); else if (f.type !== 'siren') { f.state = 'fight'; f.b.known.copy(P.ch.pos); f.b.lost = 0; if (f.b.mode === 'prowl') idle(f); } } };
  K.heard = (p, r) => { // every noise Ivaan makes. r is how far it carries
    if (r <= 0) return; for (const f of list) { if (f.dead) continue; const b = f.b, d = Math.hypot(f.ch.pos.x - p.x, f.ch.pos.z - p.z, (f.ch.pos.y - p.y) * 2);
      if (f.type === 'siren' && b.mode !== 'sleep') { if (d < r * S.ears) listen(f, p, d, r); continue; }
      const far = r * BROOD.sleep.step; if (d > far) continue; const k = 1 - d / far;
      if (b.mode === 'sleep') b.stir += k * (r > 30 ? BROOD.sleep.loud : r > 10 ? 0.5 : 0.3); else { b.known.set(p.x, p.y, p.z); if (b.mode === 'prowl') { b.ears += k; if (r > 14 || b.ears > 0.8) notice(f); } } }
  };
  function notice(f) { f.state = 'fight'; idle(f); f.b.lost = 0; f.b.known.copy(P.ch.pos); seen(f); }
  function sleepStep(f, dt) {
    const b = f.b, c = f.ch, d = c.pos.distanceTo(P.ch.pos); b.stir = Math.max(0, b.stir - BROOD.sleep.calm * dt);
    if (f.state === 'fight') { f.state = 'calm'; if (f.hp < f.maxHp || f.stun > 0) { wake(f); return; } b.stir += d < 9 ? 0.6 : 0.15; } // the game rouses everyone near a shot. These sleep deeper than that
    if (d < BROOD.sleep.touch || d < 1.9 && !P.crouch && P.ch.vel.lengthSq() > 4) b.stir += dt * 3; if ((f.uv || 0) > BROOD.burnAt) b.stir += dt * 1.6; if (b.stir >= 1) { wake(f, rand(0, 0.4)); return; }
    c.vel.set(0, 0, 0); c.act = null; const jerk = b.stir > 0.35 ? Math.sin(now * 31 + b.hz) * Math.max(0, Math.sin(now * 2.3 + b.hz)) * b.stir * 0.05 : 0; pose(f, SLEEPS[b.sleep] || SLEEPS.stand, (now / 5.2 + b.ph + jerk + 2) % 1); b.glow = b.stir * 0.5; // the more they stir, the more they twitch, and their eyes begin to show
    if (b.sleep !== 'hang') c.pos.y = groundAt(c.pos.x, c.pos.z, c.pos.y + 0.1);
  }
  function wakeStep(f, dt) {
    const b = f.b, c = f.ch; b.t -= dt; const up = 0.75; if (b.t > up) { pose(f, SLEEPS[b.sleep] || SLEEPS.stand, (now / 1.1 + b.ph) % 1); b.glow = 0.4; return; }
    if (!b.done) { b.done = true; seen(f); }
    if (b.sleep === 'hang') { b.vy = (b.vy || 0) - 16 * dt; c.pos.y += b.vy * dt; const g = b.floor, k = clamp(1 - b.t / up, 0, 1); pose(f, POUNCE, 0.55 + 0.25 * k); if (c.pos.y <= g) { c.pos.y = g; b.vy = 0; near('land', c.pos, 1.2, 26); idle(f); b.cool = 0.4; } else b.t = Math.max(b.t, 0.05); }
    else { const k = 1 - Math.max(0, b.t) / up; if (b.sleep === 'lie') pose(f, RISE_UP, k); else { c.pose = null; act(f, STIR, k); } if (b.t <= 0) { idle(f); b.cool = rand(0.2, 0.9); } }
    b.glow = 1; faceTo(c, Math.atan2(c.pos.x - P.ch.pos.x, c.pos.z - P.ch.pos.z), b.sleep === 'lie' ? 0 : 6, dt);
  }

  // ================ hurt, killed, and up again ================
  function onHurt(f, dmg, head, dir, pt, src) {
    const b = f.b, c = f.ch; if (b.mode === 'mist' || b.mode === 'gather') return false; b.hurt += dmg; b.lost = 0; if (f.type !== 'siren' || b.mode !== 'listen') b.known.copy(P.ch.pos); if (b.mode === 'prowl') { f.state = 'fight'; notice(f); }
    if (f.type === 'siren') { if (b.mode === 'scream' && !b.done && b.hurt >= S.stop) broken(f, 1.6); else if (b.mode === 'listen') listen(f, P.ch.pos, 1, 40); return; }
    if (f.type === 'wisp') { if (b.mode === 'tell' && b.hurt >= 40) { set(f, 'solid', W.solid); c.act = null; } return; }
    if (f.type !== 'gorger') return;
    if (src === 'execute') { f.hp -= Math.min(f.hp - 1, B.exec); f.open = false; f.noExec = true; b.daze = 0; free(f); if (f.hp < 60) { f.hp = 1; f.exec = null; return 999; } c.flinch = { dir: tC.copy(dir).setY(0).normalize().clone(), kind: 2, dur: 0.9 }; sound('roar', f, 1.2, 60); b.cool = 1; set(f, 'walk'); api.hitMark('head'); return false; }
    const facing = -Math.sin(c.yaw) * dir.x - Math.cos(c.yaw) * dir.z, k = b.mode === 'feed' || b.daze > 0 ? B.back : src === 'blast' ? 1 : facing > 0.25 ? B.back : head ? 0.8 : B.front;
    if (k < 0.7 && Math.random() < 0.4) near('squelch', pt, 0.6, 20); if (b.mode === 'feed' && b.hurt >= B.stop) { broken(f, B.dazed); toast('The gorger is open'); } return dmg * k;
  }
  function broken(f, t) { const b = f.b, c = f.ch; free(f); b.tok = false; b.daze = t; f.open = true; f.noExec = false; c.flinch = { dir: tC.copy(c.pos).sub(P.ch.pos).setY(0).normalize().clone(), kind: 2, dur: 0.8 }; sound(f.type === 'gorger' ? 'roar' : 'thrallhurt', f, 1, 40); ring(c.pos, 1.2, '#ffd27a'); set(f, f.type === 'gorger' ? 'walk' : 'listen'); b.cool = Math.max(b.cool, t + 0.5); }
  function onDeath(f, dir, pt, src, head) {
    const b = f.b, c = f.ch, exec = f.hitBy === 'execute'; free(f); c.group.visible = true; b.tok = false; f.open = false; b.daze = 0; b.mode = 'dead'; b.sleep = null; b.t = 0; b.lit = 0; f.found = true; // nobody goes to look at these
    const stays = b.lives <= 0 || head || exec || src === 'uv' || (f.uv || 0) > BROOD.burnAt; b.rise = stays ? 0 : rand(...T.rise) * (f.type === 'thrall' ? 1 : 1.25); b.age = 0; if (stays) b.lives = 0;
  }
  function die(f, dir) { // ultraviolet does what a bullet does not
    if (f.dead) return; const c = f.ch; f.hp = 0; f.dead = true; f.hitBy = 'uv'; G.kills++; near('foedie', c.pos, 0.6, 34); voiced(f, f.voice.die); near('sizzle', c.pos, 1, 30); api.hitMark('kill'); c.pose = c.act = null; c.ragdoll(tC.copy(dir).multiplyScalar(1.6).setY(1).clone(), 1.2); f.onDeath(dir, c.p[J.chest], 'uv', false); M.killed?.(f, dir);
  }
  function corpseStep(f, dt) {
    const b = f.b, c = f.ch, q = c.p[J.pel]; b.age += dt; const lit = uv.at(q); if (b.fling > 0) flung(f, dt);
    if (b.rise > 0) {
      if (lit > BROOD.burnAt || b.eaten) { b.lit += dt; if (Math.random() < dt * 24) spray(q, { x: 0, y: 1, z: 0 }, 1, '#cdb2ff', { speed: 1.4, size: 0.04, life: 0.7, g: -1 }); if (b.lit > 0.7 || b.eaten) { b.rise = 0; b.lives = 0; b.lit = 0; near('sizzle', q, 0.9, 24); burst(q, 14); } return; }
      b.lit = Math.max(0, b.lit - dt); if (M.film) return; b.rise -= dt; if (Math.random() < dt * 1.6) haze.eye(c.p[J.head], 1, 0.1, 0.06, 0.5, 0.2); // a last flicker behind the eyes: this one is not finished
      if (b.rise < T.warn) { if (!b.warned) { b.warned = true; near('thrallrise', q, 1, 26); } if (Math.random() < dt * 9 && c.rag) { c.rag.age = Math.min(c.rag.age, 4); const i = any([J.haL, J.haR, J.elL, J.elR, J.knL, J.head, J.chest]); c.rag.v[i].add(tA.set(rand(-1, 1), rand(1, 3.4), rand(-1, 1))); haze.puff(q, '#5a0710', { n: 2, s: 0.7, T: 0.9, a: 0.4 }); } haze.pair(c, 1 - b.rise / T.warn, 0.13); }
      if (b.rise <= 0) riseUp(f); return;
    }
    if (b.age > 16 || b.age > 5 && list.length > 26) { burst(q, 20); remove(f); } // the ones that are finished fall to ash
  }
  const burst = (q, n) => { for (let i = 0; i < 3; i++) spray(tA.copy(q).add(tB.set(rand(-0.4, 0.4), rand(0, 0.2), rand(-0.4, 0.4))), { x: 0, y: 0.7, z: 0 }, Math.ceil(n / 3), i ? '#3a3238' : '#ff8a4a', { speed: 1.4, spread: 0.8, size: 0.05, life: 1.1, g: -0.8 }); haze.puff(q, '#2a1c20', { n: 5, s: 1.3, T: 1.6, a: 0.4 }); };
  function riseUp(f) {
    const b = f.b, c = f.ch, q = c.p[J.pel], hang = c.F.y > -0.1; tA.copy(c.p[J.head]).sub(q).setY(0); if (tA.lengthSq() < 0.01) tA.set(0, 0, 1); tA.normalize(); if (hang) tA.negate(); // on the back the head is behind, on the belly it is in front
    b.rag = c.p.map(v => v.clone()); const i = nearestOpen(q.x, q.z, q.y), o = i >= 0 ? cellPos(i) : q, off = Math.hypot(o.x - q.x, o.z - q.z) > 1; c.pos.set(off ? o.x : q.x, 0, off ? o.z : q.z); c.pos.y = groundAt(c.pos.x, c.pos.z, (off ? o.y : q.y) + 0.35); pushOut(c.pos, 0.34, 1.6);
    c.rag = null; c.yaw = Math.atan2(-tA.x, -tA.z); c.a.face = c.yaw; c.a.state = ''; c.a.reel = null; c.a.prev = null; c.a.lift = 0; c.vel.set(0, 0, 0); for (const s of c.a.feet) s.on = false;
    f.dead = false; b.lives--; f.hp = f.maxHp * T.back; f.exec = null; f.stag = f.stun = f.pain = 0; f.kb = null; f.state = 'fight'; f.open = true; f.hitBy = null; b.warned = false; b.up = hang ? RISE_UP : RISE_DOWN; b.hurt = b.burn = 0; b.rise = 0; set(f, 'rise', T.up); sound('thrall', f, 1.1, 34);
    if (tipped < 2) { tipped++; toast('Finish them with a blade, a head shot or ultraviolet'); }
  }
  const LIMP = {}; function riseStep(f, dt) {
    const b = f.b, c = f.ch; b.t -= dt; const k = 1 - Math.max(0, b.t) / T.up; c.vel.set(0, 0, 0); pose(f, b.up, k); b.glow = 1; c.animate(dt);
    if (b.rag) { const w = clamp(k / 0.3, 0, 1), e = w * w * (3 - 2 * w); for (let i = 0; i < 15; i++) c.p[i].lerpVectors(b.rag[i], c.p[i], e); c.rag = LIMP; c.hang(); c.rag = null; if (w >= 1) b.rag = null; } // from where the body lay into the first pose
    if (b.t <= 0) { f.open = false; idle(f); b.cool = 0.3; }
  }

  // ================ senses and steps ================
  function sense(f, dt) {
    const b = f.b, c = f.ch, me = P.ch; b.dx = me.pos.x - c.pos.x; b.dy = me.pos.y - c.pos.y; b.dz = me.pos.z - c.pos.z; b.flat = Math.hypot(b.dx, b.dz) || 0.01;
    if ((b.think -= dt) <= 0) { b.think = rand(0.12, 0.2); b.see = P.hp > 0 && b.flat < 32 && Math.abs(b.dy) < 12 && clearLine(c.p[J.head], me.p[J.chest], {}); f.los = b.see && c.group.visible; b.clear = Math.abs(b.dy) < 0.7 && b.flat < 20 && open(c.pos, me.pos); }
    if (b.see) { b.known.copy(me.pos); b.lost = 0; } else { b.lost += dt; if (b.lost < 1.4) b.known.copy(me.pos); }
  }
  function open(a, p) { // nothing to climb or fall over on a straight line
    tA.set(a.x, a.y + 0.55, a.z); tB.set(p.x - a.x, p.y - a.y, p.z - a.z); const l = tB.length(); if (l < 0.3) return true; tB.divideScalar(l); if (raycast(tA, tB, l, { glass: true, rail: true })) return false; tA.y += 0.65; return !raycast(tA, tB, l, { glass: true, rail: true });
  }
  const lampAt = q => { for (const l of uv.lamps) if (l.on && Math.hypot(l.p.x - q.x, l.p.z - q.z) < l.r * 0.82 && Math.abs(l.p.y - q.y) < l.r) return l; return null; }, deny = i => !!lampAt(cellPos(i));
  function toward(f, x, y, z, sp, straight) { // heads for a place: straight on if the way is clear, otherwise along a path. True once there
    const b = f.b, c = f.ch, l = Math.hypot(x - c.pos.x, z - c.pos.z), flat = Math.abs(y - c.pos.y) < 0.9; if (l < 0.35 && flat) { b.want = 0; return true; }
    if (straight) { b.go.set((x - c.pos.x) / l, 0, (z - c.pos.z) / l); b.want = sp; b.way = null; b.lostWay = false; b.stuck = 0; return false; }
    if ((now > b.wayT || !b.way && !b.lostWay) && paths > 0) { paths--; const p = findPath(c.pos.x, c.pos.z, x, z, uv.lamps.length && b.brave <= 0 ? deny : undefined, c.pos.y, y); b.way = p ? p.slice(1) : null; b.wayT = now + rand(0.5, 0.9) + (p ? p.length * 0.008 : 0.6); b.stuck = p ? 0 : b.stuck + 1; b.lostWay = !p; }
    const w = b.way; if (!w) { b.want = 0; return false; } while (w.length && Math.hypot(w[0].x - c.pos.x, w[0].z - c.pos.z) < 0.45) w.shift(); const n = w[Math.min(1, w.length - 1)]; if (!n) { b.way = null; b.want = 0; return l < 1.2 && flat; }
    for (let i = 0; i < 2 && i < w.length; i++) if (w[i].y > c.pos.y + 0.4 && w[i].y < c.pos.y + 1 && Math.hypot(w[i].x - c.pos.x, w[i].z - c.pos.z) < 1.1) c.pos.y = w[i].y - 0.4; // up onto the side of a stair, where a guard would have to walk round to the first step
    tA.set(n.x - c.pos.x, 0, n.z - c.pos.z).normalize(); b.go.copy(tA); b.want = sp; return false;
  }
  function move(f, dt, k = 12) { // what toward() asked for, kept apart from the others
    const b = f.b, c = f.ch; c.vel.x += (b.go.x * b.want - c.vel.x) * Math.min(1, dt * k); c.vel.z += (b.go.z * b.want - c.vel.z) * Math.min(1, dt * k); c.vel.y = 0; if (b.want < 0.01 && c.vel.lengthSq() < 0.05) c.vel.set(0, 0, 0);
    if (f.uv <= BROOD.burnAt && b.brave <= 0 && uv.lamps.length && lampAt(tA.copy(c.pos).addScaledVector(c.vel, 0.12))) c.vel.multiplyScalar(0.02); // not one step into the light
    c.pos.addScaledVector(c.vel, dt); apart(f);
  }
  function apart(f) { const c = f.ch, r = f.type === 'gorger' ? 1.1 : 0.72; for (const o of api.foes()) if (o !== f && !o.dead && o.ch.group.visible) { const x = c.pos.x - o.ch.pos.x, z = c.pos.z - o.ch.pos.z; if (x > r || x < -r || z > r || z < -r || Math.abs(o.ch.pos.y - c.pos.y) > 1.5) continue; const l = Math.hypot(x, z); if (l < r && l > 0.01) { c.pos.x += x / l * (r - l) * 0.5; c.pos.z += z / l * (r - l) * 0.5; } } }
  function finish(f, dt, look = true) { // the end of every frame: stand on the floor, look at Ivaan, move the body
    const b = f.b, c = f.ch; settle(c, dt); if ((b.step -= c.vel.length() * dt) < 0) { b.step = f.type === 'gorger' ? 1.1 : 1.7; if (c.vel.lengthSq() > 2) near('step', c.pos, f.type === 'gorger' ? 3 : 1.3, f.type === 'gorger' ? 26 : 17); }
    if (look && b.see) { tA.copy(P.ch.p[J.head]).sub(c.p[J.head]).normalize(); c.aim.lerp(tA, Math.min(1, dt * 9)).normalize(); } else c.aim.set(-Math.sin(c.yaw), 0, -Math.cos(c.yaw)); show(f, dt);
  }
  function show(f, dt) { const c = f.ch, b = f.b, far = Math.abs(c.pos.y - P.ch.pos.y) > 7 || c.pos.distanceToSquared(P.ch.pos) > 2100; c.group.visible = !far; if (far && c.a.jv) { b.skip = 0; return; } if (b.mode === 'sleep' && c.pos.distanceToSquared(P.ch.pos) > 120) { b.skip = (b.skip || 0) + dt; if (b.skip < 0.07) return; dt = b.skip; b.skip = 0; } c.animate(dt); } // nobody watches the ones on another storey, and sleepers far off only move now and then

  // ================ the brain ================
  function brain(f, dt) {
    const b = f.b, c = f.ch; f.pain = Math.max(0, f.pain - dt * 45); b.cool -= dt; b.brave -= dt; b.ears = Math.max(0, b.ears - dt * 0.4); b.want = 0;
    if (M.film) { c.vel.set(0, 0, 0); if (b.mode !== 'mist' && b.mode !== 'gather') { c.pose = b.mode === 'sleep' ? c.pose : null; c.act = null; show(f, dt); } return true; }
    sense(f, dt); if (b.mode === 'rise') { riseStep(f, dt); return true; } if (b.mode === 'sleep') { sleepStep(f, dt); if (b.mode === 'sleep') { show(f, dt); return true; } }
    if (b.mode === 'mist' || b.mode === 'gather') { MODES.wisp(f, dt); return true; }
    if (f.stun > 0) { f.stun -= dt; free(f); b.tok = false; c.shock = f.stun > 0; c.vel.set(0, 0, 0); if (b.mode !== 'wake') { idle(f); b.cool = Math.max(b.cool, 0.6); } if (Math.random() < dt * 14) spray(c.p[J.chest], { x: 0, y: 0.5, z: 0 }, 1, '#7ff0e6', { speed: 2, life: 0.3 }); finish(f, dt, false); return true; } c.shock = false;
    if (f.kb) { c.pos.addScaledVector(f.kb, dt); f.kb.multiplyScalar(Math.exp(-dt * 6)); if (f.kb.lengthSq() < 0.05) f.kb = null; }
    if (f.stag > 0) { f.stag -= dt; if (f.type !== 'gorger' || b.mode === 'walk') { if (!b.reeled) { b.reeled = true; if (f.type === 'siren' && b.mode === 'scream') b.cool = 2; if (b.mode !== 'wake') idle(f); } c.vel.set(0, 0, 0); finish(f, dt); return true; } } b.reeled = false;
    if (b.daze > 0) { b.daze -= dt; f.open = b.daze > 0; f.noExec = b.daze <= 0 && f.type === 'gorger'; c.vel.set(0, 0, 0); pose(f, SLEEPS.kneel, 0.3 + 0.12 * Math.sin(now * 3)); if (b.daze <= 0) c.pose = null; b.glow = 0.3; finish(f, dt, false); return true; }
    if (f.uv > BROOD.burnAt) { if (burning(f, dt)) return true; } else { b.burn = Math.max(0, b.burn - dt); if (f.type !== 'gorger' && c.act?.clip === SCALD) c.act = null; if (b.held) { b.held = false; f.open = false; } }
    if (f.fooled > 0) { f.fooled -= dt; const e = api.echo?.(); if (e) { b.known.copy(e.pos); toward(f, e.pos.x, e.pos.y, e.pos.z, T.run, false); if (c.pos.distanceTo(e.pos) < 1.6) { b.want = 0; b.ph += dt * 1.5; act(f, RIP[Math.floor(b.ph) % 2], b.ph % 1); } } else act(f, STIR, 0.5 + 0.2 * Math.sin(now * 2 + b.hz)); if (b.mode !== 'wake') { c.pose = null; b.tok = false; b.mode = f.type === 'thrall' ? 'hunt' : b.mode; } move(f, dt); if (c.vel.lengthSq() > 0.2) faceTo(c, Math.atan2(-c.vel.x, -c.vel.z), 9, dt); if (f.fooled <= 0) c.act = null; finish(f, dt, false); return true; } // Echo: they go for the decoy
    if (b.mode === 'wake') { c.vel.set(0, 0, 0); wakeStep(f, dt); if (b.sleep !== 'hang' || b.mode !== 'wake') finish(f, dt, false); else show(f, dt); return true; }
    if (b.mode === 'prowl') prowlStep(f, dt); else MODES[f.type](f, dt);
    if ((b.voice -= dt) < 0) { b.voice = rand(4, 9); if (growl <= 0) { growl = rand(1.2, 2.2); if (f.type === 'wisp') voiced(f, 'wispvoice', 0.8, 22); else if (f.state !== 'fight' || !b.see || f.type !== 'thrall') voiced(f, 'thrallidle', 1, 20); else voiced(f, 'thrall', 0.6, 24); } } return true;
  }
  function burning(f, dt) { // true if the light has taken over
    const b = f.b, c = f.ch, big = f.type === 'gorger'; b.burn += dt; b.burnt -= dt; if (Math.random() < dt * 30) spray(c.p[any([J.chest, J.head, J.haL, J.haR, J.pel])], { x: 0, y: 1, z: 0 }, 1, Math.random() < 0.6 ? '#4a4248' : '#cdb2ff', { speed: 1.2, size: 0.055, life: 0.8, g: -1.3 }); if (b.burnt < 0) { b.burnt = 1.1; near('sizzle', c.pos, 0.8, 26); }
    f.hp -= BROOD.dps * f.uv * dt * (big ? 0.8 : f.type === 'thrall' ? 1 : 0.5); if (f.hp <= 0) { die(f, tC.set(Math.sin(c.yaw), 0, Math.cos(c.yaw)).clone()); return true; }
    if (big) { b.drag = 0.6; return false; } if (b.brave > 0 && f.type === 'thrall' && b.mode !== 'hunt') return false; // one that has thrown itself in finishes what it began
    if (f.type === 'thrall' && b.brave > 0 && b.burn < 1.1) return false;
    if (f.type !== 'thrall') { if (!b.held) { b.held = true; voiced(f, f.voice.hurt); } f.open = true; b.cool = Math.max(b.cool, f.type === 'wisp' ? W.held : 1); } // held together by the light, and helpless
    b.tok = false; c.pose = null; act(f, SCALD, (b.burn * 0.9) % 1); if (f.type === 'thrall') b.mode = 'hunt'; else if (f.type === 'wisp') b.mode = 'stalk'; else b.mode = 'listen';
    b.go.set(-b.dx / b.flat, 0, -b.dz / b.flat); const l = lampAt(c.pos); if (l) { b.go.set(c.pos.x - l.p.x, 0, c.pos.z - l.p.z); if (b.go.lengthSq() < 0.01) b.go.set(1, 0, 0); b.go.normalize(); } b.want = f.type === 'thrall' ? 3.4 : 0.9; c.vel.x += (b.go.x * b.want - c.vel.x) * Math.min(1, dt * 8); c.vel.z += (b.go.z * b.want - c.vel.z) * Math.min(1, dt * 8); c.pos.addScaledVector(c.vel, dt); faceTo(c, Math.atan2(-b.dx, -b.dz), 5, dt); finish(f, dt, false); return true;
  }
  function prowlStep(f, dt) { // awake, and nobody to eat
    const b = f.b, c = f.ch, sp = spotted(P), ahead = (-Math.sin(c.yaw) * b.dx - Math.cos(c.yaw) * b.dz) / b.flat; c.pose = c.act = null; b.glow = 0.35;
    if (b.see && !M.sealed && (b.flat < 11 * sp && ahead > 0.1 || b.flat < 2)) { b.ears += dt * (b.flat < 6 ? 2.4 : 1.2) + dt * 0.4; if (b.ears > 0.8) { notice(f); return; } } if (f.state === 'fight') { notice(f); return; }
    if (b.wait > 0) b.wait -= dt; else { if (!b.goal) for (let i = 0; i < 6 && !b.goal; i++) { const q = cellAt(c.pos.x + rand(-7, 7), c.pos.z + rand(-7, 7), c.pos.y); if (isOpen(q) && Math.abs(cellPos(q).y - c.pos.y) < 0.6) b.goal = cellPos(q); } if (!b.goal || toward(f, b.goal.x, b.goal.y, b.goal.z, T.prowl, false) || b.stuck > 2) { b.goal = null; b.stuck = 0; b.wait = rand(1.5, 5); } } move(f, dt, 6); if (c.vel.lengthSq() > 0.1) faceTo(c, Math.atan2(-c.vel.x, -c.vel.z), 5, dt); finish(f, dt, false);
  }

  const MODES = { thrall, wisp, siren, gorger };
  // ================ the thrall ================
  const lands = (x, y, z) => { const i = nearestOpen(x, z, y); if (i < 0) return null; const q = cellPos(i); return Math.abs(q.y - y) < 0.9 && !lampAt(q) ? q : null; };
  function dropDown(f) { // Ivaan is on a storey below, and there is nothing but air between them
    const b = f.b, c = f.ch, a = b.ang; for (const r of [3.2, 2.2, 4.4]) for (const s of [0, 1.3, -1.3, 2.6]) { const q = lands(P.ch.pos.x + Math.sin(a + s) * r, P.ch.pos.y, P.ch.pos.z + Math.cos(a + s) * r); if (!q || Math.hypot(q.x - c.pos.x, q.z - c.pos.z) > 12.5 || !clearLine(tA.copy(c.pos).setY(c.pos.y + 1.7), tB.set(q.x, q.y + 1, q.z), { glass: true })) continue;
      b.from.copy(c.pos); b.to.set(q.x, q.y, q.z); set(f, 'leap', 0.5 + b.from.distanceTo(b.to) * 0.045); b.leapT = rand(3, 6); sound('thrall', f, 1.1, 40); near('swing', c.pos, 1.2, 30); return true; } b.leapT = 0.7; return false;
  }
  function thrall(f, dt) {
    const b = f.b, c = f.ch, me = P.ch.pos, L = T.lunge, C = T.claw, level = b.dy < 1.3 && b.dy > -1.3, home = Math.atan2(-b.dx, -b.dz); b.leapT -= dt; b.gallop -= dt; b.glow = 0.7;
    if (b.mode === 'hunt') {
      const lamp = lampAt(me), safe = lamp && b.brave <= 0; c.pose = null; if (P.hp <= 0 || b.lost > 7) { if (b.lost > 7 && toward(f, b.known.x, b.known.y, b.known.z, T.run * 0.6, false) || b.lost > 16) { f.state = 'calm'; b.ears = 0; b.goal = null; set(f, 'prowl'); } if (P.hp <= 0) b.want = 0; act(f, REACHING, (now * 0.7 + b.ph) % 1); move(f, dt); if (c.vel.lengthSq() > 0.3) faceTo(c, Math.atan2(-c.vel.x, -c.vel.z), 9, dt); if (b.want < 0.1) c.act = null; finish(f, dt); return; }
      if (b.dy < -2.4 && b.leapT <= 0 && b.flat < 13 && dropDown(f)) return;
      const can = b.see && b.cool <= 0 && !safe && tokens() < (K.tokens ?? BROOD.tokens) && P.hp > 0 && !P.exec;
      if (can && level && b.flat < C.at) { b.tok = true; b.n = Math.random() < C.more ? 2 : 1; b.hand = Math.random() < 0.5 ? 0 : 1; c.pose = null; set(f, 'claw', C.dur); sound('thrall', f, 0.7, 22); return thrall(f, dt); }
      if (can && b.flat > L.from && b.flat < L.to && b.dy < 2.6 && b.dy > -1.3 && (b.clear || b.dy > 0.5)) { b.tok = true; set(f, 'coil', L.tell); sound('thrall', f, 1, 30); return thrall(f, dt); }
      // no opening: go round, a little further out than an arm reaches. Everyone keeps to their own side of Ivaan
      b.ang = wrap(b.ang + b.side * dt * (b.flat < 6 ? 0.75 : 0.1)); const ring_ = b.cool > 0 || tokens() >= (K.tokens ?? BROOD.tokens) || safe, r = safe ? lamp.r * 0.82 + 0.8 : ring_ ? 3.3 : 1.1, k = clamp((b.flat - r) / 7, 0, 1), cx = safe ? lamp.p.x : me.x, cz = safe ? lamp.p.z : me.z, a = Math.atan2(c.pos.x - cx, c.pos.z - cz);
      if (b.see && b.clear && (b.flat < 13 || safe)) { const w = a + clamp(wrap(b.ang - a), -0.9, 0.9) * (ring_ ? 1 : 0.35 + 0.65 * k), x = cx + Math.sin(w) * r, z = cz + Math.cos(w) * r, l = Math.hypot(x - c.pos.x, z - c.pos.z), slow = l < 1.6 && ring_ ? 0.45 : 1; if (l > 0.4) toward(f, x, me.y, z, T.run * slow, true); if (Math.random() < dt * 0.35) b.side *= -1; }
      else toward(f, b.known.x, b.known.y, b.known.z, T.run, b.clear); // paths are only looked for when a wall is in the way
      const run = b.gallop > 0 || b.flat > T.gallopFrom; if (run && b.want > 4) { if (b.gallop <= 0) b.gallop = rand(0.8, 1.6); b.want = T.gallop; } move(f, dt, 9); const v = c.vel.length();
      if (v > 6.4 && !safe) { b.ph = (b.ph + v * dt / 2.7) % 1; pose(f, GALLOP, b.ph, 0.35); c.act = null; } else { c.pose = null; if (v > 3) act(f, REACHING, (now * 1.1 + b.ph) % 1); else c.act = null; } c.aimW += ((v < 3 && b.see ? 0.75 : 0) - c.aimW) * Math.min(1, dt * 8); if (v > 3.4 && b.flat > 3) faceTo(c, Math.atan2(-c.vel.x, -c.vel.z), 11, dt); else faceTo(c, home, 10, dt); if (b.stuck > 5) { b.stuck = 0; b.brave = 1.5; } finish(f, dt); return;
    }
    if (b.mode === 'coil') { b.t -= dt; b.glow = 1.6; c.act = null; pose(f, POUNCE, 0.4 * clamp(1 - b.t / L.tell, 0, 1) ** 0.6, 0.6); c.vel.set(0, 0, 0); if (b.t > 0.1) faceTo(c, home, 14, dt); finish(f, dt); if (b.t > 0) return;
      const t = L.air + b.flat * 0.022, lead = 0.55; b.from.copy(c.pos); b.to.set(me.x + P.ch.vel.x * t * lead, me.y, me.z + P.ch.vel.z * t * lead); b.dir.copy(b.to).sub(c.pos).setY(0); const l = Math.min(b.dir.length(), L.to) + 0.9; b.dir.normalize(); b.to.copy(c.pos).addScaledVector(b.dir, l); b.top = Math.max(0, b.dy); const h = raycast(tA.copy(c.pos).setY(c.pos.y + 0.8), b.dir, l + 0.3, { glass: true, rail: true }); if (h?.box && !(b.dy > 0.5)) b.to.copy(c.pos).addScaledVector(b.dir, Math.max(0.2, h.t - 0.4)); set(f, 'lunge', t); near('swing', c.pos, 1.3, 24); return; }
    if (b.mode === 'lunge') { b.t -= dt; const k = clamp(1 - b.t / b.t0, 0, 1); c.pos.x = b.from.x + (b.to.x - b.from.x) * k; c.pos.z = b.from.z + (b.to.z - b.from.z) * k; c.pos.y = b.from.y + b.top * k + Math.sin(Math.PI * k) * 0.55; pushOut(c.pos, 0.3, 1.2); c.vel.set(0, 0, 0); pose(f, POUNCE, 0.42 + 0.4 * k, 0.3); b.glow = 1.6;
      if (!b.done && Math.hypot(me.x - c.pos.x, me.z - c.pos.z) < L.reach && Math.abs(me.y - c.pos.y) < 1.3) { b.done = true; if (K.strike(c.pos, L.dmg, b.dir)) { api.play('slash', 0.8); b.landed = true; } } show(f, dt);
      if (b.t <= 0) { b.tok = false; near('land', c.pos, 0.9, 20); const hit = b.landed; b.landed = false; c.vel.copy(b.dir).multiplyScalar(hit ? 0 : 5); set(f, hit ? 'back' : 'sprawl', hit ? 0.35 : L.down); b.cool = rand(...T.rest) + (hit ? 0.4 : 0.6); } return; }
    if (b.mode === 'sprawl' || b.mode === 'back') { b.t -= dt; const k = 1 - Math.max(0, b.t) / b.t0; c.vel.multiplyScalar(Math.exp(-dt * 6)); c.pos.addScaledVector(c.vel, dt); pose(f, SPRAWL, b.mode === 'back' ? 0.65 + 0.35 * k : k); if (k > 0.6) faceTo(c, home, 8, dt); finish(f, dt); if (b.t <= 0) idle(f); return; }
    if (b.mode === 'claw') { b.t -= dt; const k = 1 - Math.max(0, b.t) / C.dur; act(f, RIP[b.hand], k); b.glow = 1.3; if (k < 0.42) { faceTo(c, home, 12, dt); if (b.flat > 1.15) toward(f, me.x, me.y, me.z, 4.4, true); } move(f, dt, 14); if (!b.done && k >= 0.5) { b.done = true; near('swing', c.pos, 1.1, 20); if (level && b.flat < C.reach && (-Math.sin(c.yaw) * b.dx - Math.cos(c.yaw) * b.dz) / b.flat > 0.3 && K.strike(c.pos, C.dmg, tC.set(b.dx / b.flat, 0, b.dz / b.flat))) api.play('slash', 0.6); }
      finish(f, dt); if (b.t <= 0) { if (--b.n > 0 && b.flat < 2.2 && f.uv < BROOD.burnAt) { b.hand = 1 - b.hand; set(f, 'claw', C.dur); } else { b.cool = rand(...T.rest); idle(f); } } return; }
    if (b.mode === 'leap') { b.t -= dt; const k = clamp(1 - b.t / b.t0, 0, 1); c.pos.lerpVectors(b.from, b.to, k); c.pos.y = b.from.y + (b.to.y - b.from.y) * k * k + Math.sin(Math.PI * k) * 0.9; c.yaw = Math.atan2(-(b.to.x - b.from.x), -(b.to.z - b.from.z)); pose(f, POUNCE, 0.36 + 0.46 * k, 0.4); b.glow = 1.4; show(f, dt); if (b.t <= 0) { c.pos.copy(b.to); near('land', c.pos, 1.4, 30); spray(c.pos, { x: 0, y: 0.5, z: 0 }, 8, '#9a9390', { speed: 2, spread: 1, size: 0.05, life: 0.5 }); if (b.flat < 6) G.shake = Math.max(G.shake, 0.12); set(f, 'back', 0.4); b.cool = Math.max(b.cool, 0.5); } return; }
    idle(f);
  }

  // ================ the wisp ================
  function behind(out, yaw = P.yaw) { // a place at Ivaan's back where there is room to stand
    const me = P.ch.pos; for (const r of [1.9, 2.5]) for (const a of [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4]) { const x = me.x + Math.sin(yaw + a) * r, z = me.z + Math.cos(yaw + a) * r, i = cellAt(x, z, me.y); if (!isOpen(i)) continue; const q = cellPos(i); if (Math.abs(q.y - me.y) > 0.6 || !clearLine(P.ch.p[J.chest], tA.set(x, q.y + 1.2, z), { glass: true })) continue; return out.set(x, q.y, z); } return null;
  }
  K.behind = behind;
  Object.assign(K, { sense, toward, move, finish, show, lampAt }); // Seraphine walks on the same legs. K.tokens: a boss that has the floor lets fewer of them strike at once
  K.vanish = (f, colour = '#8a0f1c', n = 12) => { const c = f.ch; for (let i = 0; i < n; i++) haze.puff(c.p[Math.floor(Math.random() * 15)], colour, { spread: 0.18, s: rand(0.6, 1.2), T: 0.9, a: 0.5, v: 0.8 }); hideBody(c); f.los = false; f.mode = 'gone'; };
  K.appear = (f, colour = '#8a0f1c') => { const c = f.ch; f.mode = ''; c.group.visible = true; c.a.state = ''; c.a.prev = null; for (const s of c.a.feet) s.on = false; c.a.cloth = null; c.animate(0.01); for (let i = 0; i < 9; i++) haze.puff(c.p[Math.floor(Math.random() * 15)], colour, { spread: 0.15, s: 0.8, T: 0.7, a: 0.45, v: 1 }); };
  function wisp(f, dt) {
    const b = f.b, c = f.ch, me = P.ch.pos, home = Math.atan2(-b.dx, -b.dz); b.t -= dt; b.glow = 0.8; if (Math.random() < dt * 7 && c.group.visible) haze.puff(c.p[any([J.haL, J.haR, J.ftL, J.ftR, J.pel])], '#6a0c18', { spread: 0.12, s: 0.7, T: 1.1, a: 0.3 });
    if (b.mode === 'stalk') { // seen at a distance, never quite coming
      c.pose = null; if (b.lost > 9) { f.state = 'calm'; set(f, 'prowl'); return; } if (c.act && c.act.clip !== SCALD) c.act = null; const safe = lampAt(me); if (b.see && b.flat < W.far) { b.go.set(b.dz / b.flat * b.side, 0, -b.dx / b.flat * b.side); const k = b.flat < W.near ? -1 : 0.25; b.go.x += b.dx / b.flat * k; b.go.z += b.dz / b.flat * k; b.go.normalize(); b.want = W.walk; if (Math.random() < dt * 0.25) b.side *= -1; } else toward(f, b.known.x, b.known.y, b.known.z, W.walk * 1.6, b.clear);
      move(f, dt, 4); faceTo(c, b.see ? home : Math.atan2(-c.vel.x, -c.vel.z), 6, dt); c.aimW += ((b.see ? 0.7 : 0) - c.aimW) * Math.min(1, dt * 5); if (b.cool <= 0 && !safe && P.hp > 0 && b.lost < 4 && Math.abs(b.dy) < 6 && b.flat < 18 && tokens() < (K.tokens ?? BROOD.tokens) && !busyWisp(f) && !P.exec) { b.tok = true; b.hurt = 0; set(f, 'tell', W.tell); sound('mist', f, 1, 34); } finish(f, dt); return;
    }
    if (b.mode === 'tell') { act(f, UNRAVEL, 0.5 * clamp(1 - b.t / W.tell, 0, 1)); b.glow = 1.8; c.vel.set(0, 0, 0); if (Math.random() < dt * 40) haze.puff(c.p[Math.floor(Math.random() * 15)], '#8a0f1c', { spread: 0.1, s: 0.6, T: 0.7, a: 0.45 }); finish(f, dt); if (b.t > 0) return; if (!behind(b.to)) { b.cool = 1.5; idle(f); return; } b.from.copy(c.pos); c.act = null; K.vanish(f); set(f, 'mist', clamp(b.from.distanceTo(b.to) / W.speed, 0.45, 1.2)); return; }
    if (b.mode === 'mist') { // a red streak across the room: it can be followed with the eyes
      const k = clamp(1 - b.t / b.t0, 0, 1); if (k < 0.7) behind(b.to); c.pos.lerpVectors(b.from, b.to, k); tA.copy(c.pos).y += 1.1 + Math.sin(k * 9) * 0.25; haze.puff(tA, '#8a0f1c', { n: dt > 0.012 ? 2 : 1, spread: 0.28, s: 1, T: 0.75, a: 0.5 }); for (const s of [-0.035, 0.035]) { tB.copy(tA); tB.x += s; tB.y += 0.35; haze.eye(tB, 1, 0.1, 0.12, 0.8, 0.12); }
      if (uv.at(tA) > BROOD.burnAt) { settle(c, 1); K.appear(f, '#6a3cff'); b.held = false; b.tok = false; set(f, 'solid', W.solid + 0.8); b.cool = W.held; f.uv = 1; return; } if (b.t <= 0) { c.pos.copy(b.to); set(f, 'gather', W.gather); near('hiss2', c.pos, 1, 20); near('mist', c.pos, 0.8, 20); } return;
    }
    if (b.mode === 'gather') { // the shape in the mist: eyes first
      const k = clamp(1 - b.t / W.gather, 0, 1); c.yaw = home; for (let i = dt > 0.012 ? 2 : 1; i > 0; i--) { const a = rand(0, 6.28), r = 0.9 * (1 - k) + 0.12; tA.set(c.pos.x + Math.sin(a) * r, c.pos.y + rand(0.1, 1.75), c.pos.z + Math.cos(a) * r); haze.puff(tA, '#9a1220', { spread: 0.05, s: 0.75, T: 0.45, a: 0.5, v: 0.1 }); } const fx = b.dx / b.flat, fz = b.dz / b.flat; for (const s of [-0.035, 0.035]) { tB.set(c.pos.x + fx * 0.12 + fz * s, c.pos.y + 1.74, c.pos.z + fz * 0.12 - fx * s); haze.eye(tB, 1, 0.1, 0.1, k * 1.4, 0.14); }
      if (b.t <= 0) { K.appear(f); set(f, 'rake', W.wind * 2); b.hurt = 0; voiced(f, 'wispvoice', 1.1, 26); } return;
    }
    if (b.mode === 'rake') { const k = clamp(1 - b.t / b.t0, 0, 1); act(f, RAKE, k); b.glow = 1.8; c.vel.set(0, 0, 0); if (k < 0.4) { faceTo(c, home, 9, dt); if (b.flat > 1.3) toward(f, me.x, me.y, me.z, 3.6, true); } move(f, dt, 14); if (!b.done && k >= 0.5) { b.done = true; near('swing', c.pos, 1.3, 20); if (b.flat < W.reach && Math.abs(b.dy) < 1.3 && (-Math.sin(c.yaw) * b.dx - Math.cos(c.yaw) * b.dz) / b.flat > 0.35 && K.strike(c.pos, W.dmg, tC.set(b.dx / b.flat, 0, b.dz / b.flat), 4)) api.play('slash', 0.9); } finish(f, dt); if (b.t <= 0) { b.tok = false; c.act = null; set(f, 'solid', W.solid); } return; }
    if (b.mode === 'solid') { c.pose = c.act = null; b.glow = 0.35; b.go.set(-b.dx / b.flat, 0, -b.dz / b.flat); b.want = 1.2; move(f, dt, 5); faceTo(c, home, 5, dt); finish(f, dt); if (b.t <= 0) { b.cool = Math.max(b.cool, rand(...W.rest)); idle(f); } return; } // spent: this is when to hurt her
    idle(f);
  }

  // ================ the siren ================
  function listen(f, p, d, r) { const b = f.b; if (b.mode !== 'listen' || b.daze > 0) return; b.goal = tC.set(p.x, p.y, p.z).clone(); b.wait = 0; b.ears += r > 30 ? 2 : clamp(1.15 - d / (r * S.ears), 0, 1) * (r > 10 ? 0.55 : 0.32) * (d < 5 ? 1.7 : 1); b.look = 2.5; if (b.ears > 0.45 && !b.warned) { b.warned = true; sound('hiss2', f, 1, 24); } }
  function siren(f, dt) {
    const b = f.b, c = f.ch, near_ = b.flat < S.breath && Math.abs(b.dy) < 1.3; b.t -= dt; f.los = false; b.glow = 0.25 + b.ears * 0.6;
    if (b.mode === 'listen') {
      c.pose = c.act = null; f.state = b.ears > 0.45 ? 'fight' : 'calm'; if (b.ears < 0.1) b.warned = false; if (near_ && P.hp > 0 && !P.exec) { b.ears += dt * (P.crouch ? 0.9 : 3); b.goal = tC.copy(P.ch.pos).clone(); }
      if (b.goal && b.look > 0) { b.look -= dt; if (b.ears > 0.45) toward(f, b.goal.x, b.goal.y, b.goal.z, S.seek, false); if (b.want < 0.1 || b.ears <= 0.45) faceTo(c, Math.atan2(c.pos.x - b.goal.x, c.pos.z - b.goal.z), 4, dt); if (b.look <= 0) b.goal = null; }
      else if (b.wait > 0) b.wait -= dt; else { if (!b.goal) for (let i = 0; i < 6 && !b.goal; i++) { const q = cellAt(c.pos.x + rand(-6, 6), c.pos.z + rand(-6, 6), c.pos.y); if (isOpen(q) && Math.abs(cellPos(q).y - c.pos.y) < 0.6) b.goal = cellPos(q); } if (!b.goal || toward(f, b.goal.x, b.goal.y, b.goal.z, S.walk, false) || b.stuck > 2) { b.goal = null; b.stuck = 0; b.wait = rand(2, 5); if (Math.random() < 0.4) sound('song1', f, 0.35, 18); } }
      move(f, dt, 5); if (c.vel.lengthSq() > 0.1) faceTo(c, Math.atan2(-c.vel.x, -c.vel.z), 4, dt);
      if (near_ && b.ears > 0.7 && P.hp > 0 && b.cool < 2.4 && tokens() < (K.tokens ?? BROOD.tokens)) { b.tok = true; set(f, 'claw', 0.7); sound('thrall', f, 0.9, 22); } else if (b.ears >= 1 && b.cool <= 0 && P.hp > 0 && !list.some(o => o !== f && !o.dead && o.b.mode === 'scream')) { set(f, 'scream', S.wind / 0.5); b.hurt = 0; sound('siren', f, 1.3, 60); ring(c.pos, 1.5, '#ff5a6a'); if (!b.told) { b.told = true; toast('Stop the scream'); } } finish(f, dt, false); return;
    }
    if (b.mode === 'claw') { const k = clamp(1 - b.t / 0.7, 0, 1); act(f, RIP[0], k); if (k < 0.4) faceTo(c, Math.atan2(-b.dx, -b.dz), 8, dt); if (!b.done && k >= 0.5) { b.done = true; near('swing', c.pos, 1, 18); if (b.flat < 1.7 && Math.abs(b.dy) < 1.3 && K.strike(c.pos, S.claw, tC.set(b.dx / b.flat, 0, b.dz / b.flat))) api.play('slash', 0.7); } c.vel.set(0, 0, 0); finish(f, dt, false); if (b.t <= 0) idle(f); return; }
    if (b.mode === 'scream') { // half of it is the breath in. That is the time to stop her
      const k = clamp(1 - b.t / b.t0, 0, 1); act(f, SHRIEK, k); c.vel.set(0, 0, 0); b.glow = 1 + k; if (b.goal) faceTo(c, Math.atan2(c.pos.x - b.goal.x, c.pos.z - b.goal.z), 5, dt); f.open = false; if (k < 0.5) { const h = c.p[J.head]; if (Math.random() < dt * 30) { tA.set(rand(-1, 1), rand(-0.5, 0.5), rand(-1, 1)).normalize(); spray(tB.copy(h).addScaledVector(tA, 0.9), tA.negate(), 1, '#ff6a7a', { speed: 2.4, spread: 0.1, size: 0.03, life: 0.35, g: 0 }); } }
      if (!b.done && k >= 0.5) { b.done = true; K.scramble(c.pos, S.reach, S.lock, S.dmg); ring(c.pos, S.reach, '#ff5a6a'); ring(c.pos, S.reach * 0.6, '#ffffff'); K.wakeAll(c.pos, S.call); M.screamed?.(c.pos); } if (b.done && k < 0.86) G.shake = Math.max(G.shake, 0.2 * clamp(1.4 - b.flat / S.reach, 0, 1)); finish(f, dt, false); if (b.t <= 0) { b.ears = 0.3; b.cool = S.rest; idle(f); } return; }
    idle(f);
  }
  // Skills gone for a while, for anyone the sound reaches. Walls soften it.
  K.scramble = (p, reach, lock, dmg) => { const d = P.ch.pos.distanceTo(p), wall = !clearLine(tA.copy(p).setY(p.y + 1.6), P.ch.p[J.head], {}); if (P.hp <= 0 || P.god || d > reach * (wall ? 0.5 : 1)) return false; if (P.slow) { P.slow = false; api.play('off'); } P.ready = P.quickCast = null; for (const s of SKILLS) if (s.id !== 'blood') { if (!s.cdMax) s.cdMax = lock; s.cd = Math.max(s.cd, lock); } toast('Implant scrambled'); G.shake = Math.max(G.shake, 0.6); rumble(1, 500); if (!dodging(P) && !P.exec) api.hurtMe(dmg * harm(), p); return true; };

  // ================ the gorger ================
  const lumpG = new THREE.DodecahedronGeometry(0.34, 0), lumpM = lambert({ color: '#5f534c', flatShading: true });
  const corpse = (f, r) => { let o = null, bd = r; for (const g of list) if (g.dead && g !== f && !g.b.eaten && !(g.b.fling > 0) && g.type !== 'gorger') { const q = g.ch.p[J.pel], d = Math.hypot(q.x - f.ch.pos.x, q.z - f.ch.pos.z); if (d < bd && Math.abs(q.y - f.ch.pos.y) < 1) { bd = d; o = g; } } return o; };
  function gorger(f, dt) {
    const b = f.b, c = f.ch, me = P.ch.pos, home = Math.atan2(-b.dx, -b.dz), drag = b.drag || 1; b.drag = 0; b.t -= dt; b.glow = 0.5; b.tossT = (b.tossT ?? 2) - dt;
    if (b.mode === 'walk') {
      c.pose = c.act = null; const meal = f.hp < f.maxHp * B.feedAt && (b.fed || 0) < now ? corpse(f, 14) : null; if (meal) { const q = meal.ch.p[J.pel]; if (Math.hypot(q.x - c.pos.x, q.z - c.pos.z) < 1.5) { b.meal = meal; b.hurt = 0; set(f, 'feed', B.feed); sound('gorge', f, 1.2, 34); return; } if (b.stuck < 3) toward(f, q.x, c.pos.y, q.z, B.walk * 1.35 * drag, open(c.pos, tC.set(q.x, c.pos.y, q.z))); else { b.fed = now + 8; b.stuck = 0; } } else if (P.hp > 0 && b.flat > 1.7) toward(f, b.known.x, b.known.y, b.known.z, B.walk * (b.flat > 9 ? 1.5 : 1) * drag, b.clear);
      move(f, dt, 5); if (c.vel.lengthSq() > 0.4 && (meal || !b.see)) faceTo(c, Math.atan2(-c.vel.x, -c.vel.z), 4, dt); else faceTo(c, home, 2.6, dt); // he turns slowly: get behind him
      if (P.hp > 0 && b.cool <= 0 && !P.exec) { if (b.flat < B.slam.from && Math.abs(b.dy) < 1.4) { set(f, 'slam', B.slam.tell / 0.6); sound('roar', f, 0.9, 34); ring(c.pos, B.slam.reach, '#c0392b'); } else if (b.see && b.tossT <= 0 && b.flat > B.toss.from && b.flat < B.toss.to) { b.body = corpse(f, 2.6); set(f, 'heave', B.toss.dur); sound('roar', f, 0.7, 34); } } finish(f, dt); return;
    }
    if (b.mode === 'slam') { const k = clamp(1 - b.t / b.t0, 0, 1); pose(f, SLAM, k, k < 0.5 ? 0.5 : 0.2); c.vel.set(0, 0, 0); b.glow = 1.3; if (k < 0.45) faceTo(c, home, 3, dt); if (!b.done && k >= 0.6) { b.done = true; near('slamwet', c.pos, 1.3, 44); near('slam2', c.pos, 0.8, 40); ring(c.pos, B.slam.reach, '#ff8a66'); G.shake = Math.max(G.shake, 0.5 * clamp(1.3 - b.flat / 10, 0, 1)); rumble(0.9, 200); spray(tA.copy(c.pos).addScaledVector(tB.set(-Math.sin(c.yaw), 0, -Math.cos(c.yaw)), 0.9), { x: 0, y: 0.8, z: 0 }, 26, '#8d8078', { speed: 4, spread: 1, size: 0.07, life: 0.7 }); if (b.flat < B.slam.reach && b.dy < 0.55 && b.dy > -1.4) K.strike(c.pos, B.slam.dmg, tC.set(b.dx / b.flat, 0, b.dz / b.flat), 7); } finish(f, dt, false); if (b.t <= 0) { b.cool = B.slam.rest; idle(f); } return; } // it runs along the floor: jump, dodge, or be further away
    if (b.mode === 'heave') { const k = clamp(1 - b.t / b.t0, 0, 1); pose(f, HEAVE, k, 0.4); c.vel.set(0, 0, 0); faceTo(c, home, 5, dt); finish(f, dt); const hold = tC.copy(c.p[J.haL]).add(c.p[J.haR]).multiplyScalar(0.5), o = b.body; if (k > 0.24 && k < 0.66) { if (o) { if (o.ch.rag) { o.ch.rag.age = 0; for (let i = 0; i < 15; i++) { o.ch.rag.v[i].addScaledVector(tA.copy(hold).sub(o.ch.p[J.chest]).multiplyScalar(9), 0.4).clampLength(0, 8); } } } else { if (!b.lump) { b.lump = { m: new THREE.Mesh(lumpG, lumpM), v: new V(), t: 0 }; b.lump.m.castShadow = true; b.lump.m.scale.set(1.2, 0.8, 1); scene.add(b.lump.m); lumps.push(b.lump); near('creak', c.pos, 1, 26); } b.lump.m.position.copy(hold); } }
      if (!b.done && k >= 0.66) { b.done = true; near('swing', c.pos, 1.8, 30); const D = B.toss, t = 0.55 + b.flat * 0.03, x = me.x + P.ch.vel.x * t * 0.5, z = me.z + P.ch.vel.z * t * 0.5; tA.set(x, me.y, z); ring(tA, D.r, '#c0392b'); if (o?.dead) { const q = o.ch.p[J.pel], r = o.ch.rag; if (r) { r.age = 0; for (const v of r.v) v.set((x - q.x) / t * 1.15, (me.y + 0.9 - q.y) / t + 6.5 * t + 0.8, (z - q.z) / t * 1.15); o.b.fling = t + 0.5; } } else if (b.lump) { const q = b.lump.m.position; b.lump.v.set((x - q.x) / t, (me.y + 0.3 - q.y) / t + 7 * t, (z - q.z) / t); b.lump.t = 3; b.lump = null; } }
      if (b.t <= 0) { b.body = null; b.tossT = rand(...B.toss.rest); b.cool = 0.5; idle(f); } return; }
    if (b.mode === 'feed') { const o = b.meal; pose(f, FEED, (now * 0.9) % 1); c.vel.set(0, 0, 0); b.glow = 0.2; f.hp = Math.min(f.maxHp, f.hp + B.heal * dt); if (o?.ch.p) { faceTo(c, Math.atan2(c.pos.x - o.ch.p[J.pel].x, c.pos.z - o.ch.p[J.pel].z), 5, dt); if (Math.random() < dt * 5) spray(o.ch.p[J.chest], { x: 0, y: 0.8, z: 0 }, 3, '#7d1512', { speed: 1.8, size: 0.04, life: 0.5 }); } if (Math.random() < dt * 1.4) near('squelch', c.pos, 1, 22); finish(f, dt, false); if (b.t <= 0) { if (o?.b) o.b.eaten = true; b.fed = now + 12; b.meal = null; sound('roar', f, 1.2, 50); b.cool = 0.6; idle(f); } return; } // his back is turned and he does not listen: this is his weak spot
    idle(f);
  }
  function flung(f, dt) { const b = f.b, q = f.ch.p[J.pel]; b.fling -= dt; if (q.distanceTo(P.ch.p[J.pel]) < 1.15) { b.fling = 0; if (K.strike(q, B.toss.dmg, tC.copy(P.ch.pos).sub(q).setY(0).normalize(), 6)) near('thud', q, 1.3, 30); } }
  function lumpStep(dt) { for (let i = lumps.length - 1; i >= 0; i--) { const l = lumps[i], p = l.m.position; if (l.t <= 0) { if (!list.some(f => f.b.lump === l && !f.dead && f.b.mode === 'heave')) { l.m.removeFromParent(); lumps.splice(i, 1); } continue; } l.t -= dt; l.v.y -= 14 * dt; tA.copy(l.v).multiplyScalar(dt); const d = tA.length(), h = raycast(p, tB.copy(tA).divideScalar(d || 1), d, { glass: true }); p.add(tA); l.m.rotation.x += dt * 7; l.m.rotation.z += dt * 4;
    const floor = p.y < groundAt(p.x, p.z, p.y + 0.3) + 0.25; if (!h && !floor && l.t > 0 && p.distanceTo(P.ch.p[J.pel]) > 0.75) continue; l.m.removeFromParent(); lumps.splice(i, 1); near('slam2', p, 1, 40); spray(p, { x: 0, y: 0.8, z: 0 }, 22, '#7a6d64', { speed: 4.5, spread: 1, size: 0.08, life: 0.8 }); tC.copy(P.ch.pos).sub(p); if (Math.abs(tC.y) < 1.7 && tC.setY(0).length() < B.toss.r) K.strike(p, B.toss.dmg, tC.normalize(), 6); } }

  // ================ once a frame, from the mission ================
  K.step = dt => {
    now += dt; mercy -= dt; growl -= dt; paths = 2; for (let i = list.length - 1; i >= 0; i--) { const f = list[i]; if (!f) continue; if (f.exec) { f.ch.pose = f.ch.act = null; f.b.tok = false; if (f.b.mode !== 'sleep') f.b.mode = f.type === 'thrall' ? 'hunt' : f.type === 'wisp' ? 'solid' : f.type === 'siren' ? 'listen' : 'walk'; else f.b.sleep = 'stand'; } if (f.dead) corpseStep(f, dt); }
    const lamp = lampAt(P.ch.pos); if (lamp && P.hp > 0) { temper -= dt; if (temper <= 0) { let o = null, bd = 9; for (const f of list) if (!f.dead && f.type === 'thrall' && f.b.mode === 'hunt' && f.b.see && f.b.flat < bd) { bd = f.b.flat; o = f; } temper = rand(...T.temper); if (o) { o.b.brave = 2.6; o.b.cool = 0; sound('thrall', o, 1.3, 40); } } } else temper = Math.max(temper, T.temper[0] * 0.6);
    lumpStep(dt); K.haze_(dt);
  };
  K.haze_ = dt => { for (const f of list) if (!f.dead && f.ch.group.visible && f.b.glow > 0.05) { const k = f.type === 'siren' ? 0 : f.b.glow * (0.85 + 0.15 * Math.sin(now * 23 + f.b.hz)); if (f.type === 'siren') { if (f.b.glow > 0.3) haze.eye(tA.copy(f.ch.p[J.head]).lerp(f.ch.p[J.chest], 0.42), 1, 0.25, 0.2, f.b.glow * 0.5, 0.42); } else haze.pair(f.ch, k, 0.09 + 0.05 * Math.max(0, k - 0.8)); } haze.step(dt); haze.show(); };
  return K;
}
