// Plays everyone's moves. Each frame: pick the move from what the character is doing, read its keyframes, ease out of the last pose, then
// put hands and feet on the things they touch. Keyframes: clips.js (Ivaan, and the walk and run everyone shares) and crew.js (the others). Skeleton: rig.js.
import * as THREE from 'three';
import { AT, SIZE, ANGLE, pose, Rig, plant, ballOf, handAlong, lookAlong, BALL, ANKLE } from './rig.js';
import { read, flipSides, GAIT, COMBAT, IDLE, AIM_IDLE, CROUCH, CREEP, SLIDE, HIDE, LAND, JUMP, KNOCK, FLIP, CORK, ROLL, VAULT, CLIMB, WALL, STRIKES, REACH } from './clips.js';
import { STYLES, REEL, REEL_FWD, STUN, SHOCK, TOSS } from './crew.js';
import { EXEC } from './execute.js';
import { J, muzzleLen } from './character.js';
import { drape } from './coat.js';
import { footing, travel, strideOf, treadFeet, grip } from './footing.js';
const V = THREE.Vector3, Q = THREE.Quaternion, PI = Math.PI, DEG = 180 / PI, UP = new V(0, 1, 0);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ramp = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const wrap = a => { a = (a + PI) % (2 * PI); return (a < 0 ? a + 2 * PI : a) - PI; }, near = d => d - 360 * Math.round(d / 360), damp = (dt, rate) => 1 - Math.exp(-dt * rate);
const lerpPose = (A, B, t) => { if (t > 0) for (let i = 0; i < SIZE; i++) A[i] += (B[i] - A[i]) * t; return A; };
const spring = (s, to, k, d, dt) => { for (let n = Math.ceil(dt / 0.008), h = dt / n; n > 0; n--) { s[1] += ((to - s[0]) * k - s[1] * d) * h; s[0] += s[1] * h; } return s[0]; };

// seconds for half of the difference to the last pose to fade when a move starts
const EASE = { ground: 0.075, land: 0.035, jump: 0.05, knock: 0.03, flip: 0.05, cork: 0.05, roll: 0.045, vault: 0.05, climb: 0.055, wall: 0.06, strike: 0.032, reel: 0.022, stun: 0.03, slide: 0.05, cover: 0.085, exec: 0.045, victim: 0.05, pose: 0.12 };
const FLIP_T = 0.56, CORK_T = 0.54, LAND_T = 0.72;
const KICK = { pistol: 1, smg: 0.55, shotgun: 2.2 };
// Where the ball of each foot sits at touch-down, so that a planted foot moves back exactly as fast as the body moves forward.
const tmp = pose(), out = [0, 0, 0, 0];
for (const g of Object.values(GAIT)) { const z = u => { read(g.clip, u, tmp); return ballOf(tmp, 1, out)[2]; }; g.z0 = (z(0) + z(g.duty) + g.duty * g.len) / 2; }

export class Motion {
  constructor(look) {
    Object.assign(this, { style: STYLES[look], reel: null, jolt: 0, ready: 0, shot: 9, over: 0, lastAct: null, toss: 0, shock: 0, rig: new Rig(), P: pose(), last: pose(), rate: pose(), off: pose(), offV: pose(), A: pose(), B: pose(), C: pose(), D: pose(), state: '', t: 0, gait: 0, clock: Math.random() * 6, face: null, move: 0, carry: 0, reload: 0, lift: 0, draw: 0, aimYaw: 0,
      drop: [0, 0], lean: [0, 0], bank: [0, 0], kick: [0, 0], climbK: [0, 0], hitF: [0, 0], hitS: [0, 0], hitT: [0, 0], recoil: 0, vx: 0, vz: 0, vy: 0, turn: 0, hipYaw: 0, back: 1, still: 0,
      feet: [0, 1].map(() => ({ on: false, at: new V(), from: new V(), t: 1, yaw: 0, y0: 0 })), curl: [0, 0], palm: [0, 0], toe: [0, 0], out: 0, jv: null, prev: null, gaze: new V(0, 0, -1), cloth: null });
    if (this.style?.tread) this.tread = footing();
  }
}

export function hit(c, dir, pt, power = 1) {
  power *= c.a.style ? c.a.style.tough * 1.5 : 1; c.a.jolt = Math.min(1, c.a.jolt + power * 0.6); // a hit bends the body along dir, and twists it when it lands off centre
  const a = c.a, s = Math.sin(a.face ?? c.yaw), q = Math.cos(a.face ?? c.yaw), l = Math.hypot(dir.x, dir.z) || 1, f = (-dir.x * s - dir.z * q) / l, r = (dir.x * q - dir.z * s) / l, o = (pt.x - c.pos.x) * q - (pt.z - c.pos.z) * s;
  a.hitF[1] += f * 260 * power; a.hitS[1] += r * 240 * power; a.hitT[1] += clamp(o * -900, -240, 240) * power; a.drop[1] -= 0.6 * power;
}

const add = (P, g, x, y, z) => { const o = AT[g]; P[o] += x; P[o + 1] += y; P[o + 2] += z; };
const put = (P, g, v, w = 1) => { const o = AT[g]; for (let i = 0; i < v.length; i++) P[o + i] = mix(P[o + i], v[i], w); };

// The enemies' moves. The game sets c.shock while an EMP holds them, and c.flinch = { dir, kind, dur } for a melee blow.
function pickCrew(c, a) {
  if (c.pose) return 'pose';
  if (c.victim) { a.reel = null; return 'victim'; }
  if (c.shock) { a.reel = null; return 'stun'; }
  if (c.flinch) { const f = c.flinch, s = Math.sin(c.yaw), q = Math.cos(c.yaw); a.reel = { kind: f.kind, dur: f.dur || 0.55, t: 0, clip: -f.dir.x * s - f.dir.z * q > 0.3 ? REEL_FWD : REEL[f.kind] }; a.state = ''; c.flinch = null; }
  return a.reel ? 'reel' : 'ground';
}
function pick(c, a) {
  const m = c.mode || 'run'; if (c.pose) return 'pose';
  if (m === 'exec' && c.exec && c.exec.t >= 0) return 'exec'; if (m === 'slide') return 'slide'; if (m === 'cover' && c.aimW < 0.35 && (c.hide === 'tall' || c.hide === 'low' && Math.hypot(c.vel.x, c.vel.z) < 0.6)) return 'cover';
  if (m === 'strike' && c.strike) return 'strike'; if (m === 'roll') return 'roll'; if (m === 'move') return c.moveKind; if (m === 'wall') return 'wall';
  if (m === 'fall' || m === 'air') { if (c.corkNow) return 'cork'; if (c.flipNow && c.aimW < 0.5) return 'flip'; if (a.state === 'knock') return 'knock'; if (a.state === 'ground' && c.vel.x * Math.sin(a.face) + c.vel.z * Math.cos(a.face) > 5) return 'knock'; if ((a.state === 'flip' || a.state === 'cork') && a.t < 1) return a.state; return 'jump'; }
  if (a.state === 'land' && a.t < 1 && Math.hypot(c.vel.x, c.vel.z) < 1.2 && c.aimW < 0.5) return 'land';
  const fell = a.state === 'jump' || a.state === 'knock' || a.state === 'flip' || a.state === 'cork'; if (fell && a.vy < -5 && Math.hypot(c.vel.x, c.vel.z) < 1.5 && c.aimW < 0.5) return 'land';
  return 'ground';
}

// The run cycle for the current speed. Returns stride length and contact time.
const gaitNow = { len: 1, duty: 0.5, z0: 0 };
function run(a, P, sp, t) {
  const { walk, run: jog, sprint } = GAIT, w = sp < jog.speed, x = w ? clamp((sp - walk.speed) / (jog.speed - walk.speed), 0, 1) : clamp((sp - jog.speed) / (sprint.speed - jog.speed), 0, 1), A = w ? walk : jog, B = w ? jog : sprint;
  for (const n of ['len', 'duty', 'z0']) gaitNow[n] = mix(A[n], B[n], x); if (sp < walk.speed) gaitNow.len *= mix(0.6, 1, sp / walk.speed);
  read(A.clip, t, P); if (x > 0) lerpPose(P, read(B.clip, t, a.D), x); return gaitNow;
}
function holdFeet(a, P, t, g, w) { // while a foot carries weight it stays where it landed
  if (w < 0.01) return; const S = a.D; S.set(P);
  for (let i = 0; i < 2; i++) {
    let u = (t + (i ? 0 : 0.5)) % 1; if (u > 0.9) u -= 1; const on = ramp(-0.045, 0.02, u) * (1 - ramp(g.duty - 0.03, g.duty + 0.05, u)) * w; if (on < 0.01) continue;
    ballOf(P, i, out); const heel = clamp(out[3], -24, 70), yaw = 5; plant(S, i, out[0], g.z0 - u * g.len - BALL.f, heel < 0 ? Math.sin(-heel / DEG) * BALL.f * 1.1 : 0, heel, yaw, 3);
    const o = i ? AT.lR : AT.lL; for (let j = 0; j < 7; j++) P[o + j] = mix(P[o + j], S[o + j], on);
  }
}
// Legs with the gun up: the feet travel along whichever way Ivaan moves, while the hips turn only part of the way.
const strideUp = (sp, a, th) => (mix(0.9, 1.7, clamp(sp / 3.3, 0, 1)) + 0.65 * clamp((sp - 3.3) / 1.2, 0, 1)) * (a.style ? 1 - 0.36 * Math.abs(Math.sin(th)) : 1); // shorter steps sideways
function combatFeet(a, P, sp, th, t) {
  const len = strideUp(sp, a, th), duty = mix(0.55, 0.42, clamp((sp - 3.3) / 1.2, 0, 1)), hy = a.hipYaw, dx = -Math.sin(th), dz = Math.cos(th);
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1, u = (t + (i ? 0 : 0.5)) % 1; let z, y = 0, heel;
    if (u < duty) { const q = u / duty; z = len * duty * (0.5 - q); heel = 34 * ramp(0.5, 1, q) - 10 * (1 - ramp(0, 0.2, q)); } else { const q = (u - duty) / (1 - duty); z = len * duty * (ramp(0, 1, q) - 0.5); y = 0.13 * Math.sin(PI * Math.pow(q, 0.85)); heel = mix(48, -10, ramp(0, 0.85, q)); }
    if (a.back < 0) heel = Math.max(0, 24 - heel * 0.5) * (u < duty ? ramp(0.35, 0, u / duty) : 1); // stepping back lands on the toes
    plant(P, i, s * 0.12 * Math.cos(hy) + dx * z, s * 0.12 * Math.sin(hy) + dz * z - 0.02, y + (heel < 0 ? Math.sin(-heel / DEG) * BALL.f * 1.1 : 0), heel, 8 - s * hy * DEG, 8);
  }
}

// Crouch walk, and the side steps along a wall: feet travel along th, measured from where the hips face.
function creepFeet(P, len, th, t, wide = 0.12, lift = 0.1) {
  const duty = 0.58, dx = -Math.sin(th), dz = Math.cos(th);
  for (let i = 0; i < 2; i++) {
    const u = (t + (i ? 0 : 0.5)) % 1; let z, y = 0, heel; if (u < duty) { const q = u / duty; z = len * duty * (0.5 - q); heel = 38 * ramp(0.55, 1, q); } else { const q = (u - duty) / (1 - duty); z = len * duty * (ramp(0, 1, q) - 0.5); y = lift * Math.sin(PI * Math.pow(q, 0.8)); heel = mix(46, 0, ramp(0, 0.85, q)); }
    plant(P, i, (i ? wide : -wide) + dx * z, dz * z, y, heel, 9, 12);
  }
}

function mood(m, P, t, w = 1) { // the shared walk, carried the way this character carries themselves
  const r = Math.cos(2 * PI * (t - 0.12)) * m.roll * w; P[AT.hip + 1] -= m.sink * w; P[AT.pel] += m.mood[0] * w; P[AT.pel + 1] -= r; P[AT.sp] += m.mood[1] * w; P[AT.ch] += m.mood[2] * w; P[AT.ch + 1] += r * 1.8; P[AT.hd] += m.mood[3] * w; P[AT.aL + 1] += m.out * w; P[AT.aR + 1] += m.out * w;
}
function lurch(a, t, sp, th, dt) { // the infected: the hips turn half way toward where they are going, the weight falls from one leg to the other, and a bad leg gives way
  const B = a.B, g = a.tread, q = Math.abs(th) > 1.75 ? wrap(th + PI) : th, slow = 1 - ramp(2.4, 5.5, sp), s = g.lame ? 1 : -1; a.hipYaw += (clamp(q, -0.9, 0.9) * 0.6 - a.hipYaw) * damp(dt, 9); const h = a.hipYaw * DEG; add(B, 'pel', 0, 0, h); add(B, 'sp', 0, 0, -h * 0.5); add(B, 'ch', 0, 0, -h * 0.5);
  const right = Math.cos(2 * PI * (a.gait - 0.3)), bad = Math.max(0, right * s) * slow; add(B, 'hip', right * t.sway * slow, -Math.abs(right) * -0.012 - (t.limp ? 0.07 * bad : 0) - (t.stamp || 0) * Math.max(0, Math.cos(4 * PI * (a.gait - 0.06))), 0); add(B, 'pel', 0, right * t.sway * 60 * slow, 0); add(B, 'ch', (t.limp ? 12 : 3) * bad, -right * t.sway * 90 * slow, 0); if (t.limp) { add(B, 'hd', -10 * bad, s * 14 * bad, 0); }
}
function ground(c, a, P, dt, sp) {
  const sty = a.style, w = c.aimW, go = a.move; const go_ = a.tread && sty.tread ? a.tread.v : c.vel; let th = sp > 0.3 ? wrap(Math.atan2(-go_.x, -go_.z) - a.face) : 0;
  const g0 = a.gait, free = w < 0.995, armed = w > 0.005;
  if (free) { read(sty ? sty.idle : IDLE, (a.clock / (sty ? sty.idleT : 6)) % 1, P); if (go > 0.005) { run(a, a.B, sp, a.gait); if (sty) mood(sty, a.B, a.gait); a.flen = gaitNow.len; if (a.tread && sty.tread) lurch(a, sty.tread, sp, th, dt); lerpPose(P, a.B, go); } }
  const cr = sty ? 0 : c.crouch, fg = { ...gaitNow };
  if (free && cr > 0.004) { read(CROUCH, 0, a.C); if (go > 0.005) { read(CREEP, a.gait, a.B); creepFeet(a.B, 1.4, 0, a.gait); lerpPose(a.C, a.B, go); a.flen = mix(a.flen || 1.4, 1.4, cr); } lerpPose(P, a.C, cr); }
  if (armed) {
    const A = a.A; read(sty ? sty.aim : AIM_IDLE, (a.clock / 3.4) % 1, A); let q = th; if (Math.abs(q) > (a.back < 0 ? 1.6 : 1.95)) { q = wrap(q + PI); a.back = -1; } else a.back = 1;
    a.hipYaw += (clamp(q, -0.85, 0.85) * go - a.hipYaw) * damp(dt, 13);
    if (cr > 0.004) lerpPose(A, read(CROUCH, 0, a.B), cr);
    if (go > 0.005) { read(COMBAT, a.gait, a.B); if (cr > 0.004) { add(a.B, 'hip', 0, -0.3 * cr, -0.02 * cr); add(a.B, 'pel', 12 * cr, 0, 0); add(a.B, 'sp', 8 * cr, 0, 0); } const h = a.hipYaw * DEG; add(a.B, 'pel', 0, 0, h); combatFeet(a, a.B, sp, th, a.gait); add(a.B, 'sp', 0, 0, -h * 0.45); add(a.B, 'ch', 0, 0, -h * 0.5); if (sty) mood(sty, a.B, a.gait, 0.6); lerpPose(A, a.B, go); }
    if (free) lerpPose(P, A, w); else P.set(A);
  }
  const len = a.tread && sty.tread ? strideOf(sty.tread, a.tread, sp, th) : mix(a.flen || 1.5, strideUp(sp, a, th), w); if (sp > 0.2) a.gait = (a.gait + sp * dt / len) % 1;
  if (go > 0.4 && Math.floor(g0 * 2) !== Math.floor(a.gait * 2)) c.footfall = true;
  // weight: lean into a start, sit back on a stop, tip into a turn
  const l = a.lean[0], b = a.bank[0], d = clamp(-a.drop[0], -0.05, 0.38); a.drop[0] = -d;
  add(P, 'hip', b * 0.0035, -d, -l * 0.004 - d * 0.12); add(P, 'pel', l * 0.55 + d * 70, b * 0.5, 0); add(P, 'sp', l * 0.4 + d * 60, b * 0.35, 0); add(P, 'ch', l * 0.2 + d * 20, b * 0.2, 0); add(P, 'hd', -d * 70 - l * 0.6, -b * 0.6, 0); add(P, 'nk', -d * 40, -b * 0.3, 0);
  P[AT.aL + 1] += d * 110; P[AT.aR + 1] += d * 90;
  if (go < 0.95 || d > 0.01) { const S = a.A; if (d > 0.004 || Math.abs(l) > 0.5) for (let i = 0; i < 2; i++) { ballOf(P, i, out); if (out[1] < 0.02) plant(P, i, out[0], out[2] - BALL.f, 0, Math.max(0, out[3]), 10, 10 + d * 40); } }
  holdFeet(a, P, a.gait, { len: fg.len, duty: fg.duty, z0: fg.z0 }, go * (1 - w) * (1 - cr));
}

const CARRY = [[0.15, -0.34, 0.19], [-0.72, 0.5, 0.42]]; // Ivaan: across the body, muzzle up
const F = new V(), R = new V(), q0 = new Q(), q1 = new Q(), v0 = new V(), v1 = new V(), v2 = new V(), v3 = new V(), pole = new V(), sc = new V(), gd = new V();

const SHAKE = [['pel', 1, 1.6, 0.8], ['sp', 0, 2, 1.1], ['ch', 1, 2.2, 0.9], ['nk', 0, 3, 1.3], ['hd', 1, 4, 1], ['hd', 2, 4, 1.2], ['aL', 0, 4, 1.1], ['aL', 1, 4, 0.9], ['aR', 0, 4, 1.2], ['aR', 1, 4, 1], ['lL', 3, 2, 1], ['lR', 3, 2, 1.1]].map(([g, i, m, f]) => [AT[g] + i, m, f]);
const UPPER = ['sp', 'ch', 'nk', 'hd', 'aL', 'aR', 'cL', 'cR', 'cu'];

export function animate(c, dt) {
  const a = c.a, r = a.rig, P = a.P, k = c.k; dt = clamp(dt, 1e-4, 0.05); a.clock += dt;
  const sty = a.style; if (sty?.tread && !a.tread) a.tread = footing(); const real = a.tread ? travel(c, a.tread, dt) : 0, sp = (sty?.tread ? real : Math.hypot(c.vel.x, c.vel.z)) / k, was = a.state, state = sty ? pickCrew(c, a) : pick(c, a), i3 = state === 'strike' ? c.strike.i : -1, fresh = state !== was || (state === 'exec' && a.blow !== c.exec) || (state === 'strike' && a.blow !== c.strike) || (state === 'cork' && c.corkNow) || (state === 'flip' && c.flipNow);
  if (fresh) { a.t = 0; a.state = state; a.blow = state === 'exec' ? c.exec : c.strike; } c.corkNow = c.flipNow = false;
  const onFloor = state === 'ground' || state === 'land' || state === 'cover', fellFrom = was === 'jump' || was === 'knock' || was === 'flip' || was === 'cork';
  if (fresh && fellFrom && onFloor) { const v = clamp(-a.vy, 2, 11); a.drop[1] -= v * (state === 'land' ? 0 : sp > 2 ? 0.24 : 0.2); if (sp > 2) a.gait = a.lead ? 0.02 : 0.52; }
  if (fresh && state === 'jump') a.lead = fellFrom ? false : was === 'ground' && sp > 2 && a.gait > 0.45 && a.gait < 0.9; // the leg that is swinging forward leads the jump, and lands first
  if (fresh && state === 'ground') { if (was === 'roll') a.gait = 0.68; else if (was === 'vault') a.gait = 0.04; }
  if (c.vyAnim) a.vy = c.vyAnim; else if (onFloor) a.vy = 0;
  if (a.face === null) a.face = a.aimYaw = c.yaw;

  // ---- which way the body faces: the way it moves, or the target while the gun is up ----
  const go = sp > 0.35 && c.mode !== 'strike', head = Math.atan2(-c.vel.x, -c.vel.z); let want = a.face, rate = 11;
  if (c.aimW > 0.25 && state !== 'knock' && state !== 'wall' && state !== 'cork') { want = c.yaw; rate = 20; } else if (state === 'strike' || state === 'vault' || state === 'climb' || state === 'roll') { want = c.yaw; rate = 26; } else if (state === 'wall') { want = head; rate = 18; } else if (state === 'cork') { want = head; rate = 30; } else if (sp > 0.6 && state !== 'knock' && !(a.hold > 0)) want = head;
  if (state === 'knock') a.hold = 0.35; else if (state !== 'ground' || c.vel.x * Math.sin(a.face) + c.vel.z * Math.cos(a.face) < 1) a.hold = 0; else a.hold -= dt; // no spinning round while staggering back
  if (state === 'exec' || c.mode === 'exec') { want = c.yaw; rate = 24; } else if (state === 'slide') { want = head; rate = 24; } else if (state === 'cover') { want = Math.atan2(-c.coverN.x, -c.coverN.z) + coverTwist(c); rate = 13; }
  if (sty) { want = c.yaw; rate = 16; a.hold = 0; } // the game turns the crew itself
  const df = wrap(want - a.face); let st = df * damp(dt, rate); if (rate === 11) st = clamp(st, -dt * 13, dt * 13); a.face = wrap(a.face + st); a.turn += (st / dt - a.turn) * damp(dt, 14);
  F.set(-Math.sin(a.face), 0, -Math.cos(a.face)); R.set(-F.z, 0, F.x);

  // ---- springs ----
  const ax = clamp((c.vel.x - a.vx) / dt, -40, 40), az = clamp((c.vel.z - a.vz) / dt, -40, 40); a.vx = c.vel.x; a.vz = c.vel.z; const w0 = onFloor ? 1 : 0;
  spring(a.lean, (ax * F.x + az * F.z) * 0.62 * w0, 85, 14, dt); spring(a.bank, clamp((ax * R.x + az * R.z) * 0.35 - a.turn * sp * 0.22, -16, 16) * w0, 80, 14, dt);
  spring(a.drop, 0, 150, 17, dt); for (const [s, q, d] of [[a.kick, 420, 30], [a.climbK, 330, 25], [a.hitF, 110, 13], [a.hitS, 110, 13], [a.hitT, 120, 13]]) spring(s, 0, q, d, dt);
  if (c.recoil > a.recoil + 0.15) { const q = KICK[c.weapon] || 1; const j = sty ? 1 : 1.7; a.kick[1] += 17 * q * j; a.climbK[1] += 14 * q * j; } c.recoil = Math.max(0, c.recoil - dt * 9); a.recoil = c.recoil;
  a.move += ((state === 'ground' && go ? ramp(0.3, 1.2, sp) : 0) - a.move) * damp(dt, state === 'ground' ? 13 : 30);
  if (c.weapon !== a.gun) { if (a.gun !== undefined) a.draw = 1; a.gun = c.weapon; } a.draw = Math.max(0, a.draw - dt / 0.38);

  // ---- the move itself ----
  let gaze = 0.8, held = 0, feet = true, free = false; const s1 = c.strike ? c.strike.t / c.strike.dur : 0, mt = c.moveT || 0;
  a.jolt = Math.max(0, a.jolt - dt * 3.2);
  if (state === 'ground') ground(c, a, P, dt, sp);
  else if (state === 'reel') { const q = a.reel; q.t += dt / q.dur; a.t = q.t; read(q.clip, q.t, P); if (c.steady) for (const g of ['pel', 'sp', 'ch', 'nk', 'hd']) for (let i = 0; i < 3; i++) P[AT[g] + i] *= 0.6; gaze = 0.75 * ramp(0.45, 1, q.t); free = true; if (q.t >= 1) a.reel = null; }
  else if (state === 'stun') { a.t += dt / 0.9; read(STUN, a.t < 1 ? a.t : 0.3 + 0.7 * Math.abs(((a.t - 1) * 0.8 % 2 + 2) % 2 - 1), P); const q = a.clock * 60; for (const [o, m, f] of SHAKE) P[o] += m * (Math.sin(q * f + o) + Math.sin(q * f * 0.57 + o * 2.1)); gaze = 0; free = true; }
  else if (state === 'victim') { read(c.victim.move.foe, c.victim.t, P); gaze = 0; free = true; }
  else if (state === 'exec') { read(EXEC[c.exec.kind].cass, c.exec.t, P); gaze = 0; free = true; }
  else if (state === 'slide') { read(SLIDE, c.slideT, P); gaze = 0.35; free = true; const q = Math.sin(a.clock * 47) * 0.6 * (1 - ramp(0.7, 0.9, c.slideT)); add(P, 'ch', q, 0, 0); add(P, 'hip', 0, q * 0.004, 0); }
  else if (state === 'cover') {
    const low = c.hide === 'low', on = low ? 0 : ramp(0.2, 1.2, sp); read(low ? HIDE.low : HIDE.tall, (a.clock / 3.6) % 1, P); gaze = 0; const s = c.coverSide * coverHand(c); add(P, 'nk', 0, 0, -s * 14); add(P, 'hd', 0, 0, -s * (low ? 26 : 40)); add(P, 'ch', 0, 0, -s * 6);
    if (on > 0.005) { const th = wrap(Math.atan2(-c.vel.x, -c.vel.z) - a.face), B = a.B; read(HIDE.tall, 0, B); B[AT.hip + 1] -= 0.05 + 0.02 * Math.cos(4 * PI * a.gait); creepFeet(B, 0.95, th, a.gait, 0.15, 0.05); for (const g of ['lL', 'lR']) for (let i = AT[g]; i < AT[g] + 7; i++) P[i] = mix(P[i], B[i], on); const g0 = a.gait; a.gait = (a.gait + sp * dt / 0.95) % 1; if (Math.floor(g0 * 2) !== Math.floor(a.gait * 2)) c.footfall = true; }
  }
  else if (state === 'pose') { read(c.pose.clip, c.pose.t, P); gaze = c.pose.gaze ?? 0; feet = !!c.pose.feet; free = true; } // the whole body is posed by the level: c.pose = { clip, t }
  else if (state === 'land') { a.t += dt / LAND_T; read(LAND, a.t, P); gaze = 0.35; }
  else if (state === 'jump') { a.t += dt; const x = clamp(0.5 - c.vyAnim / 12, 0, 1); read(JUMP, x, P); if (sp < 2) { read(JUMP, Math.max(0.4, x), a.B); lerpPose(P, a.B, 0.55); } if (a.lead) flipSides(P); feet = false; free = true; }
  else if (state === 'knock') { a.t += dt / 0.6; read(KNOCK, a.t, P); gaze = 0.2; feet = false; free = true; }
  else if (state === 'flip') { a.t += dt / FLIP_T; read(FLIP, a.t, P); gaze = 0; feet = false; free = true; }
  else if (state === 'cork') { a.t += dt / CORK_T; read(CORK, a.t, P); gaze = 0; feet = false; free = true; }
  else if (state === 'roll') { a.t = clamp(c.spin / (2 * PI), 0, 1); read(ROLL, a.t, P); gaze = 0.7 * ramp(0.85, 1, a.t); free = true; }
  else if (state === 'vault') { read(VAULT, mt, P); add(P, 'hip', -0.08 * Math.sin(PI * mt), -0.3 * Math.sin(PI * clamp(mt * 1.1, 0, 1)), 0); gaze = 0.4; held = ramp(0, 0.14, mt) * (1 - ramp(0.56, 0.72, mt)); free = true; feet = mt > 0.8; }
  else if (state === 'climb') { read(CLIMB, mt, P); gaze = 0.2; held = ramp(0, 0.1, mt) * (1 - ramp(0.58, 0.76, mt)); free = true; feet = mt > 0.8; }
  else if (state === 'wall') {
    const s = c.tilt > 0 ? -1 : 1, N = s > 0 ? 'R' : 'L', O = s > 0 ? 'L' : 'R'; run(a, P, 8.8, a.gait); a.gait = (a.gait + sp * dt / 4.3) % 1; add(P, 'pel', WALL.pel[0], 0, 0); add(P, 'sp', WALL.sp[0], s * WALL.sp[1], s * WALL.sp[2]); add(P, 'ch', WALL.ch[0], s * WALL.ch[1], s * WALL.ch[2]); add(P, 'hd', WALL.hd[0], s * WALL.hd[1], 0);
    put(P, 'a' + N, WALL.near, 0.85); put(P, 'a' + O, WALL.far, 0.55); P[AT.body + 1] = -s * 20; feet = false; free = true; a.wallS = s;
  } else if (state === 'strike') { read(STRIKES[i3], s1, P); gaze = 0.45; free = true; }
  if (a.draw > 0 && c.aimW < 0.5) { const d = Math.sin(PI * a.draw); put(P, 'aR', [-16, 14, 20, 74], d); }

  if (sty) { // Holt's shock and grenade, and Lindqvist's claws: the upper body does its own thing, the legs keep going
    a.shot = c.recoil > 0.9 ? 0 : a.shot + dt; const hot = c.hot === undefined || c.hot || a.shot < 0.45 ? 1 : 0; a.ready += (hot - a.ready) * damp(dt, hot ? 18 : 5);
    if (c.burst) { a.shock = 0.6; c.burst = false; } else if (c.shove > 0) a.shock = 0.02 + 0.55 * c.shove; else if (a.shock >= 0.6) a.shock += dt * 0.8; else a.shock = 0; if (a.shock >= 1) a.shock = 0;
    if (c.toss) { a.toss = 0.5; c.toss = false; } else if (c.windup > 0) a.toss = 0.5 * c.windup; else if (a.toss >= 0.5) a.toss += dt * 1.1; else a.toss = 0; if (a.toss >= 1) a.toss = 0;
    const live = c.act ? [c.act.clip, c.act.t] : a.shock > 0 ? [SHOCK, a.shock] : a.toss > 0 ? [TOSS, a.toss] : null; if (live) a.lastAct = live; const act = live || (a.over > 0.01 ? a.lastAct : null), on = live && state === 'ground' ? c.act ? 1 : 1 - ramp(0.84, 1, act[1]) : 0; a.over += (on - a.over) * damp(dt, 26);
    if (act && a.over > 0.01) { const O = read(act[0], act[1], a.C); for (const g of UPPER) for (let i = AT[g], n = g[0] === 'a' ? 4 : g[0] === 'c' && g !== 'ch' ? 2 : 3, e = i + n; i < e; i++) P[i] = mix(P[i], O[i], a.over); if (act[0] === SHOCK) P[AT.hip + 1] -= 0.09 * a.over * ramp(0, 0.3, act[1]) * (1 - ramp(0.6, 0.68, act[1])); }
  }
  else if (c.act || a.over > 0.01) { // the level has given the arms something to do: c.act = { clip, t }
    if (c.act) a.lastAct = [c.act.clip, c.act.t]; a.over += ((c.act && (state === 'ground' || state === 'land') ? 1 : 0) - a.over) * damp(dt, (c.act || {}).slow || 14); const O = read(...a.lastAct, a.C); for (const g of UPPER) for (let i = AT[g], n = g[0] === 'a' ? 4 : g[0] === 'c' && g !== 'ch' ? 2 : 3, e = i + n; i < e; i++) P[i] = mix(P[i], O[i], a.over);
  }
  // ---- things laid over any move: aiming up and down, hits, recoil ----
  const w = c.weapon || c.aimW > 0.5 ? c.aimW * (state === 'roll' || state === 'cork' || state === 'flip' || state === 'climb' || state === 'vault' || state === 'land' || state === 'reel' || state === 'stun' || state === 'exec' || state === 'victim' || state === 'slide' || state === 'pose' ? 0 : 1) * (1 - a.over) : 0, armed = !!c.weapon, long = armed && c.weapon !== 'pistol';
  const pitch = Math.asin(clamp(c.aim.y, -1, 1)) * DEG, ay = wrap(Math.atan2(-c.aim.x, -c.aim.z) - a.face) * DEG; a.aimW = w;
  a.aimYaw = clamp(ay, -100, 100) * w; const tw = a.aimYaw - (long ? 26 * w : 0);
  add(P, 'sp', -pitch * 0.25 * w + a.hitF[0] * 0.5 - a.kick[0] * 0.8, a.hitS[0] * 0.5, tw * 0.4 + a.hitT[0] * 0.4); add(P, 'ch', -pitch * 0.4 * w + a.hitF[0] * 0.5 - a.kick[0] * 2.4, a.hitS[0] * 0.5, tw * 0.5 + a.hitT[0] * 0.6); add(P, 'hd', a.hitF[0] * 0.6, a.hitS[0] * 0.4, 0);
  if (!armed && P[AT.cu + 1] > 0.5 && state !== 'strike' && state !== 'exec') P[AT.cu + 1] = 0;

  // ---- ease out of whatever came before, keeping its speed ----
  if (fresh && was) for (let i = 0; i < SIZE; i++) { const d = a.last[i] - P[i]; a.off[i] = ANGLE[i] ? near(d) : d; a.offV[i] = clamp(a.rate[i], ANGLE[i] ? -500 : -3, ANGLE[i] ? 500 : 3) * 0.6; }
  if (fresh) a.y = 4 * Math.LN2 / (EASE[state] + (was === 'strike' && state === 'ground' ? 0.02 : 0)) / 2; const y = a.y, e = Math.exp(-y * dt);
  for (let i = 0; i < SIZE; i++) { const j = a.offV[i] + a.off[i] * y; a.off[i] = e * (a.off[i] + j * dt); a.offV[i] = e * (a.offV[i] - j * y * dt); P[i] += a.off[i]; const d = P[i] - a.last[i]; a.rate[i] = (ANGLE[i] ? near(d) : d) / dt; a.last[i] = P[i]; }

  r.solve(P, c.pos, a.face, k);

  // ---- contact: the floor ----
  { let want = 0; if (state === 'roll') { let low = Infinity; const t = (p, rad) => { low = Math.min(low, p.y - rad * k); }; t(v0.set(0, 0.08, 0).multiplyScalar(k).applyQuaternion(r.hdQ).add(r.hd), 0.12); t(r.pel, 0.14); t(r.ch, 0.13); t(v0.set(0, 0.2, 0.02).multiplyScalar(k).applyQuaternion(r.chQ).add(r.ch), 0.13); for (let i = 0; i < 2; i++) { t(r.sh[i], 0.07); t(r.kn[i], 0.06); t(r.ft[i], 0.085); t(r.el[i], 0.05); } want = c.pos.y - low; a.lift += (want - a.lift) * damp(dt, 14 + 60 * ramp(0.05, 0.25, a.t)); } else a.lift *= Math.exp(-dt * 16); if (Math.abs(a.lift) > 1e-4) r.shift(a.lift); }
  // standing still, each foot stays planted in the world and steps when the body has turned or drifted too far from it
  const trod = !!sty?.tread && treadFeet(c, a, r, dt, state); if (a.tread) grip(c, a, r, dt, state === 'pose' ? c.pose.clip.grip : null, state === 'pose' ? c.pose.t : 0);
  const stand = state === 'ground' && !trod ? 1 - ramp(0.05, 0.4, a.move) : 0;
  for (let i = 0; i < 2; i++) {
    const f = a.feet[i], ft = r.ft[i], other = a.feet[1 - i]; if (stand < 0.02) { f.on = false; continue; }
    if (!f.on || f.at.distanceToSquared(ft) > 0.8) { f.on = true; f.at.copy(ft); f.yaw = a.face; f.t = 1; }
    const far = Math.hypot(ft.x - f.at.x, ft.z - f.at.z), ty = Math.abs(wrap(a.face - f.yaw)); if (f.t >= 1 && other.t >= 1 && (far > 0.1 * k || ty > 0.5) && a.still > 0.05) { f.t = 0; f.from.copy(f.at); f.y0 = f.yaw; }
    let up = 0; if (f.t < 1) { f.t = Math.min(1, f.t + dt / 0.2); const q = ramp(0, 1, f.t); f.at.lerpVectors(f.from, ft, q); f.yaw = f.y0 + wrap(a.face - f.y0) * q; up = Math.sin(PI * f.t) * 0.07 * k; }
    v0.set(f.at.x, ft.y + up, f.at.z); q0.setFromAxisAngle(UP, wrap(f.yaw - a.face)).multiply(r.ftQ[i]); pole.copy(F).applyAxisAngle(UP, wrap(f.yaw - a.face)); r.reachLeg(i, v0, stand, pole, q0);
  }
  a.still = stand > 0.5 ? a.still + dt : 0;
  if (feet) for (let i = 0; i < 2; i++) { let low = 1e9; for (const z of [0.06, -0.1]) { v0.set(0, -ANKLE, z).multiplyScalar(k).applyQuaternion(r.ftQ[i]).add(r.ft[i]); low = Math.min(low, v0.y); } const d = c.pos.y - low; if (d > 0.001) { v0.copy(r.ft[i]); v0.y += d; r.reachLeg(i, v0, 1, F, null); } }
  for (let i = 0; i < 2; i++) { v0.set(0, 0, -1).applyQuaternion(r.ftQ[i]); const down = Math.asin(clamp(-v0.y, -1, 1)) * DEG, low = 1 - ramp(0.03, 0.12, (r.ft[i].y - c.pos.y) / k - ANKLE - Math.sin(Math.max(0, down) / DEG) * BALL.f); r.toe[i] = feet || state === 'roll' ? clamp(down, 0, 60) * low * 0.9 : -8; } // toes stay flat while the heel lifts

  // ---- head: look where the player looks, as far as a neck turns ----
  { const lim = 62, yaw = c.aimW > 0.4 ? ay : Math.abs(ay) < 95 ? clamp(ay, -lim, lim) * (state === 'ground' ? 0.75 : sty ? 1 : 0.3) : 0, g = a.face + (yaw + (sty && !c.alert ? 26 * Math.sin(a.clock * 0.7) * ramp(0.1, 0.7, Math.sin(a.clock * 0.31 + 1)) * (1 - a.move * 0.4) : 0)) / DEG, pt = c.aimW > 0.4 ? pitch : clamp(pitch, -25, 30) * 0.5; v0.set(-Math.sin(g) * Math.cos(pt / DEG), Math.sin(pt / DEG), -Math.cos(g) * Math.cos(pt / DEG)); a.gaze.lerp(v0, damp(dt, 12)).normalize(); a.gw = (a.gw ?? gaze) + (gaze - (a.gw ?? gaze)) * damp(dt, 14);
    v1.set(0, 1, 0).applyQuaternion(r.chQ).multiplyScalar(0.35).add(UP).normalize(); r.headTo(lookAlong(q0, a.gaze, v1), a.gw); }

  // ---- hands ----
  sc.copy(r.sh[0]).add(r.sh[1]).multiplyScalar(0.5); const cR = new V(1, 0, 0).applyQuaternion(r.chQ), cU = new V(0, 1, 0).applyQuaternion(r.chQ), cF = new V(0, 0, -1).applyQuaternion(r.chQ);
  const two = long && !free && state !== 'land' ? 1 : 0; a.carry += (two * (1 - w) - a.carry) * damp(dt, 12); a.carry = Math.min(a.carry, 1 - a.over);
  if (long && a.carry > 0.01) { // a long gun is carried across the body in both hands
    const s = Math.sin(2 * PI * a.gait) * a.move, [at, to] = sty?.carry || CARRY; v0.copy(sc).addScaledVector(cR, (at[0] + 0.02 * s) * k).addScaledVector(cU, (at[1] + 0.012 * s) * k).addScaledVector(cF, at[2] * k); gd.copy(cR).multiplyScalar(to[0]).addScaledVector(cU, to[1]).addScaledVector(cF, to[2]).normalize(); pole.copy(cR).multiplyScalar(0.7).addScaledVector(cU, -0.6).addScaledVector(cF, -0.5); v1.copy(cU).addScaledVector(cR, 0.5); if (sty?.oneHand) v1.copy(cU).addScaledVector(cF, 0.9); r.reachArm(1, v0, a.carry, pole, handAlong(q0, gd, v1));
    if (!sty?.oneHand) support(c, a, r, long, a.carry, cR, cU, cF);
  }
  if (armed && w > 0.005) {
    const kick = a.kick[0], up = v2.copy(UP).addScaledVector(c.aim, -c.aim.y).normalize(), rt = v3.crossVectors(c.aim, up); gd.copy(c.aim).addScaledVector(up, a.climbK[0] * 0.4).normalize(); if (a.draw > 0) gd.addScaledVector(up, -1.2 * Math.sin(PI * a.draw)).normalize();
    if (long) v0.copy(r.sh[1]).addScaledVector(c.aim, (0.25 - kick * 0.13) * k).addScaledVector(rt, -0.045 * k).addScaledVector(up, -0.05 * k); else v0.copy(sc).addScaledVector(c.aim, (0.47 - kick * 0.15) * k).addScaledVector(rt, 0.03 * k).addScaledVector(up, (0.06 + kick * 0.05) * k);
    if (sty) { const lo = 1 - a.ready; if (!long) v0.addScaledVector(c.aim, -0.1 * lo * k); v0.addScaledVector(up, (long ? -0.05 : -0.1) * lo * k); gd.addScaledVector(up, -0.3 * lo + 0.7 * a.jolt).addScaledVector(rt, 0.5 * a.jolt).normalize(); v0.addScaledVector(up, -0.06 * a.jolt * k).addScaledVector(rt, 0.06 * a.jolt * k); } // lowered between bursts, knocked off line by a hit
    if (a.draw > 0) v0.addScaledVector(up, -0.22 * Math.sin(PI * a.draw));
    pole.copy(UP).multiplyScalar(-1).addScaledVector(rt, long ? 0.75 : 0.45); r.reachArm(1, v0, w, pole, handAlong(q0, gd, up)); support(c, a, r, long, w, cR, cU, cF);
  }
  a.reload += ((c.rel > 0 && c.rel < 0.97 && armed && !free ? 1 : 0) - a.reload) * damp(dt, 16); if (a.reload > 0.01) reload(c, a, r, long, a.reload, cR, cU, cF);
  if (held > 0.01) {
    const pf = v3.copy(F), pr = R;
    if (state === 'vault') { v0.copy(c.plant).addScaledVector(pr, -0.16).addScaledVector(pf, 0.12); v0.y += 0.06; handAlong(q0, v1.copy(pf).addScaledVector(pr, -0.3), pr); r.reachArm(0, v0, held, pole.copy(pf).multiplyScalar(-1).addScaledVector(pr, -0.5), q0); r.curl[0] = mix(r.curl[0], -0.9, held); }
    else for (let i = 0; i < 2; i++) { const s = i ? 1 : -1; v0.copy(c.plant).addScaledVector(pr, s * 0.24).addScaledVector(pf, 0.04); v0.y += 0.05; const over = ramp(0.35, 0.6, mt); if (i && armed) { r.reachArm(1, v0, held, pole.copy(UP).multiplyScalar(-1 + 1.6 * over).addScaledVector(pr, 0.7).addScaledVector(pf, -over), null); continue; } handAlong(q0, v1.copy(pf).addScaledVector(UP, 0.5 * (1 - over)), v2.copy(pr).multiplyScalar(-s)); r.reachArm(i, v0, held, pole.copy(UP).multiplyScalar(-1 + 1.6 * over).addScaledVector(pr, s * 0.7).addScaledVector(pf, -over), q0); r.curl[i] = mix(r.curl[i], -0.4, held); }
  }
  const hit = state === 'strike' && REACH[i3]; if (hit) { const [i, t0, t1, t2, x, y, z] = hit, on = ramp(t0, t1 - 0.03, s1) * (1 - ramp(t1 + 0.1, t2, s1)); v0.copy(c.pos).addScaledVector(R, x * k).addScaledVector(F, z * k); v0.y += y * k; r.reachArm(i, v0, on, pole.copy(UP).multiplyScalar(-0.8).addScaledVector(R, i ? 0.6 : -0.6), handAlong(q0, F, v1.copy(R).multiplyScalar(i ? -1 : 1))); }
  { const on = c.castT > 0 || c.ready, ok = state === 'ground' || state === 'jump' || state === 'cover'; a.cast = (a.cast || 0) + ((on && ok ? 1 : 0) - (a.cast || 0)) * damp(dt, on ? 16 : 9); // a skill is held in the raised left hand, then thrown forward
    if (a.cast > 0.01) { const go = c.castT > 0 ? Math.sin(PI * clamp(1 - c.castT / 0.42, 0, 1) ** 0.6) : 0, d = v3.set(c.aim.x, 0, c.aim.z).normalize(); v0.copy(r.sh[0]).addScaledVector(d, (0.3 + 0.24 * go) * k).addScaledVector(UP, (-0.06 + 0.1 * go) * k).addScaledVector(R, 0.03 * k); r.reachArm(0, v0, a.cast, pole.copy(UP).multiplyScalar(-1).addScaledVector(R, -0.7), handAlong(q0, v1.copy(d).multiplyScalar(0.35 - go * 0.5).addScaledVector(UP, 1), v2.copy(R))); r.curl[0] = mix(r.curl[0], go ? -0.9 : -0.3, a.cast); } }
  if (state === 'exec') execHands(c, r, R);
  finish(c, a, r, dt);
}

// In cover the back is to the wall. coverHand: is the wall's plus side on the right of someone standing with their back to it?
const coverHand = c => (Math.abs(c.coverN.x) > 0.5 ? c.coverN.x : -c.coverN.z) > 0 ? -1 : 1;
const coverTwist = c => -c.coverSide * coverHand(c) * (c.hide === 'low' ? 0.6 : 0.12);
// Executions: the knife hand and the free hand are pinned to the victim, whatever their size.
const kp0 = new V(), kp1 = new V(), kd0 = new V(), kd1 = new V();
function execHands(c, r, R) {
  const E = c.exec, M = EXEC[E.kind], f = E.f.ch, t = E.t, k = f.k, F = v3.set(-R.z, 0, R.x).negate(); if (F.x * -Math.sin(c.yaw) + F.z * -Math.cos(c.yaw) < 0) F.negate();
  const spot = (o, K) => { const own = K[1] === 'self', q = own ? 1 : k; return o.copy(own ? r.pel : f.p[J[K[1]]]).addScaledVector(R, K[2] * q).addScaledVector(F, K[4] * q).addScaledVector(UP, K[3] * q); }, dir = (o, K) => o.copy(R).multiplyScalar(K[5]).addScaledVector(UP, K[6]).addScaledVector(F, K[7]).normalize();
  const track = (Ks, d) => { let j = 0; while (j < Ks.length - 2 && Ks[j + 1][0] < t) j++; const A = Ks[j], B = Ks[j + 1], q = ramp(A[0], B[0], t); spot(kp0, A).lerp(spot(kp1, B), q); if (d) dir(kd0, A).lerp(dir(kd1, B), q).normalize(); };
  track(M.knife, true); // the blade leaves the fist on the thumb side, tipped forward
  const e = v1.copy(F).addScaledVector(kd0, -F.dot(kd0)); if (e.lengthSq() < 0.05) e.copy(UP).multiplyScalar(kd0.y > 0 ? -1 : 1).addScaledVector(kd0, -kd0.y * (kd0.y > 0 ? -1 : 1)); if (Math.abs(kd0.y) < 0.8) e.copy(UP).multiplyScalar(-1).addScaledVector(kd0, kd0.y).addScaledVector(F, 0.01); e.normalize();
  v0.copy(kd0).multiplyScalar(0.45).addScaledVector(e, 0.893).normalize(); v2.copy(kd0).multiplyScalar(0.893).addScaledVector(e, -0.45).normalize();
  r.reachArm(0, kp0, ramp(0, 0.1, t) * (1 - ramp(0.9, 1, t)), pole.copy(R).multiplyScalar(-0.8).addScaledVector(UP, -0.7).addScaledVector(F, -0.4), handAlong(q0, v0, v2));
  const G = M.grab, w = ramp(G.on[0], G.on[1], t) * (1 - ramp(G.on[2], G.on[3], t)); if (w > 0.01) { track(G.at, false); const ax = (o, q) => o.copy(R).multiplyScalar(q[0]).addScaledVector(UP, q[1]).addScaledVector(F, q[2]).normalize(); r.reachArm(1, kp0, w, pole.copy(R).multiplyScalar(0.8).addScaledVector(UP, -0.5), handAlong(q0, ax(v0, G.dir), ax(v2, G.up))); }
}

// The free hand wraps the grip of a pistol, or holds the front of a long gun.
function support(c, a, r, long, w, cR, cU) {
  const k = c.k;
  const h = r.haQ[1], f = v0.set(0, -1, 0).applyQuaternion(h).clone(), up = v1.set(0, 0, -1).applyQuaternion(h).clone(), rt = new V(1, 0, 0).applyQuaternion(h), at = new V().copy(r.ha[1]);
  if (long) at.addScaledVector(f, (c.weapon === 'smg' ? 0.2 : 0.27 - 0.11 * (c.pump || 0)) * k).addScaledVector(up, -0.03 * k).addScaledVector(rt, -0.045 * k); else at.addScaledVector(f, -0.005 * k).addScaledVector(rt, -0.075 * k).addScaledVector(up, -0.035 * k);
  handAlong(q1, v2.copy(f).multiplyScalar(long ? 0.65 : 0.8).addScaledVector(rt, long ? 0.6 : 0.42).addScaledVector(up, long ? 0.35 : -0.12), v3.copy(up).addScaledVector(rt, long ? -0.6 : -0.1));
  r.reachArm(0, at, w, pole.copy(cU).multiplyScalar(-1).addScaledVector(cR, -0.5), q1); r.curl[0] = mix(r.curl[0], 0.7, w);
}
// c.rel runs from 0 to 1. The gun comes in close and tips over, the free hand drops the magazine, fetches one from the belt, seats it and racks the slide.
function reload(c, a, r, long, w, cR, cU, cF) {
  const t = c.rel, k = c.k, jolt = Math.exp(-(((t - 0.6) / 0.025) ** 2)) * 0.035; v0.copy(sc).addScaledVector(cF, long ? 0.23 : 0.3).addScaledVector(cR, 0.1).addScaledVector(cU, (long ? -0.17 : -0.09) + jolt); gd.copy(cF).multiplyScalar(0.8).addScaledVector(cU, 0.42).addScaledVector(cR, -0.3).normalize();
  r.reachArm(1, v0, w, pole.copy(cU).multiplyScalar(-1).addScaledVector(cR, 0.6), handAlong(q0, gd, v1.copy(cU).addScaledVector(cR, -0.55)));
  const h = r.haQ[1], f = new V(0, -1, 0).applyQuaternion(h), up = new V(0, 0, -1).applyQuaternion(h), W = r.ha[1], well = (o, d) => o.copy(W).addScaledVector(f, long ? 0.16 : 0.05).addScaledVector(up, -0.1 - d), belt = new V(-0.2, 0.03, -0.06).applyQuaternion(r.pelQ).add(r.pel), p = new V();
  const K = [[0, well(new V(), 0)], [0.14, well(new V(), 0)], [0.24, well(new V(), 0.12)], [0.4, belt], [0.46, belt], [0.56, well(new V(), 0.12)], [0.61, well(new V(), 0)], [0.67, well(new V(), 0)], [0.75, new V().copy(W).addScaledVector(f, long ? 0.2 : 0.11).addScaledVector(up, 0.075)], [0.8, new V().copy(W).addScaledVector(f, long ? 0.2 : 0.11).addScaledVector(up, 0.075)], [0.88, new V().copy(W).addScaledVector(f, -0.03).addScaledVector(up, 0.09)], [1, new V().copy(W).addScaledVector(f, 0).addScaledVector(up, -0.03).addScaledVector(cR, -0.07)]];
  let j = 0; while (j < K.length - 2 && K[j + 1][0] < t) j++; p.copy(K[j][1]).lerp(K[j + 1][1], ramp(K[j][0], K[j + 1][0], t)); const low = ramp(0.24, 0.38, t) * (1 - ramp(0.46, 0.56, t));
  handAlong(q1, v1.copy(up).multiplyScalar(t < 0.7 ? 0.7 : -0.1).addScaledVector(cR, 0.8).addScaledVector(cF, 0.35).addScaledVector(cU, -1.4 * low), v2.copy(cF).addScaledVector(up, 0.4)); r.reachArm(0, p, w, pole.copy(cU).multiplyScalar(-1).addScaledVector(cR, -0.8), q1); r.curl[0] = mix(r.curl[0], 0.55, w);
}

const X = new V(), Y = new V(), Z = new V(), M = new THREE.Matrix4(), T = new V();
function basis(o, y, x) { Y.copy(y).normalize(); X.copy(x).addScaledVector(Y, -x.dot(Y)).normalize(); Z.crossVectors(X, Y); o.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z)); }
function finish(c, a, r, dt) {
  const { m, p, k } = c; clearArms(r, k); r.write(m, p, J);
  // body axes, for the ragdoll and the game
  c.U.set(0, 1, 0).applyQuaternion(r.pelQ); c.F.set(0, 0, -1).applyQuaternion(r.pelQ); c.R.set(1, 0, 0).applyQuaternion(r.pelQ); c.Rh.copy(c.R); c.Fh.copy(c.F); c.Rc.set(1, 0, 0).applyQuaternion(r.chQ); c.Uc.set(0, 1, 0).applyQuaternion(r.chQ); (c.gunDir ||= new V()).set(0, -1, 0).applyQuaternion(r.haQ[1]);
  if (m.cf1L) drape(c, dt); else coat(c, a, r, dt);
  if (c.weapon) { const g = c.gun, h = m.hdR.quaternion; X.set(1, 0, 0).applyQuaternion(h); Y.set(0, 0, -1).applyQuaternion(h); Z.set(0, 1, 0).applyQuaternion(h); g.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z)); g.position.set(-0.022, -0.043, -0.031).multiplyScalar(k).applyQuaternion(h).add(p[J.haR]); c.muzzle.copy(g.position).addScaledVector(Z, -muzzleLen[c.weapon] * k).addScaledVector(Y, 0.035); }
  const s = c.strike, b = s?.blade; if (b) { b.visible = a.state === 'strike' && s.i === 3 && s.t > s.dur * 0.06 && s.t < s.dur * 0.92; if (b.visible) { const h = m.hdL.quaternion; T.set(0, -0.45, -0.9).applyQuaternion(h).normalize(); b.quaternion.setFromUnitVectors(Z.set(0, 0, 1), T); b.position.set(0.02, -0.07, 0).applyQuaternion(h).add(p[J.haL]).addScaledVector(T, 0.03); } }
  const x = c.exec, kn = x?.blade; if (kn) { kn.visible = a.state === 'exec' && x.t > 0.06 && x.t < 0.97; kn.scale.set(1, 1, 0.66); if (kn.visible) { const h = m.hdL.quaternion; T.set(0, -0.45, -0.9).applyQuaternion(h).normalize(); kn.quaternion.setFromUnitVectors(Z.set(0, 0, 1), T); kn.position.set(0.02, -0.07, 0).applyQuaternion(h).add(p[J.haL]).addScaledVector(T, 0.03); } } else if (b) b.scale.set(1, 1, 1);
  // how fast each joint moves, so a killed Ivaan keeps the momentum
  if (a.prev) for (let i = 0; i < 15; i++) a.jv[i].copy(p[i]).sub(a.prev[i]).divideScalar(dt).clampLength(0, 9); else { a.prev = p.map(q => q.clone()); a.jv = p.map(() => new V()); } for (let i = 0; i < 15; i++) a.prev[i].copy(p[i]);
  c.body.boundingSphere.center.copy(r.pel);
}
// Forearms and hands never pass through the legs: whatever would overlap is moved out along the shortest way.
const n0 = new V(), n1 = new V(), n2 = new V(), s0 = new V(), s1 = new V(), cl01 = t => clamp(t, 0, 1);
function clearArms(r, k) {
  for (let i = 0; i < 2; i++) for (let pass = 0; pass < 3; pass++) {
    let deep = 0.004;
    for (let j = 0; j < 4; j++) { // each thigh, then each shin
      const l = j & 1, shin = j > 1, A = shin ? r.kn[l] : r.hi[l], B = shin ? r.ft[l] : r.kn[l], rad = shin ? 0.058 : 0.082;
      for (const [u, q] of [[0.55, 0.05], [1, 0.045], [1.3, 0.035]]) { // points down the forearm, the wrist, the knuckles
        n0.lerpVectors(r.el[i], r.ha[i], Math.min(u, 1)); if (u > 1) n0.add(n1.set(0, -0.085 * k, 0).applyQuaternion(r.haQ[i])); s0.copy(B).sub(A); const t = Math.max(shin ? 0 : 0.3, cl01(n1.copy(n0).sub(A).dot(s0) / s0.lengthSq())); s1.copy(A).addScaledVector(s0, t); n1.copy(n0).sub(s1); const d = (rad + q) * k - n1.length(); if (d > deep) { deep = d; n2.copy(n1).normalize().multiplyScalar(d / Math.min(u, 1)); }
      }
    }
    if (deep <= 0.004) break;
    v0.copy(r.ha[i]).add(n2); pole.lerpVectors(r.sh[i], r.ha[i], 0.5).negate().add(r.el[i]); r.reachArm(i, v0, 1, pole, q0.copy(r.haQ[i]));
  }
}
// The coat tail is a two-part cloth strip hanging from the belt. It swings with gravity and air, and rests against the backs of the legs.
// SEWN and CLOAK: how far each part may swing up, as the cosine from straight down. Viper's cloak starts at the shoulders and tears if it folds at the belt.
const L1 = 0.36, L2 = 0.3, SEWN = [0.22, -0.1], CLOAK = [0.8, 0.62], top = new V(), g1 = new V(), hipB = new V(), g2 = new V();
function coat(c, a, r, dt) {
  const onFloor = a.state === 'roll' || a.state === 'land' || a.state === 'ground' || a.state === 'strike' || a.state === 'slide' || a.state === 'cover' || a.state === 'exec';
  const { m, k } = c, cloak = c.look === 'viper', caps = cloak ? CLOAK : SEWN; top.set(0, 0.07, 0.0).multiplyScalar(k).applyQuaternion(r.pelQ).add(r.pel); hipB.set(0, 0, 1).applyQuaternion(r.pelQ);
  let q = a.cloth; if (!q || q.p[0].distanceToSquared(top) > 2) q = a.cloth = { p: [top.clone().addScaledVector(UP, -L1 * k), top.clone().addScaledVector(UP, -(L1 + L2) * k)], v: [new V(), new V()] };
  // the legs push the cloth: find how far back the rear thigh reaches
  const U = v0.set(0, 1, 0).applyQuaternion(r.pelQ); let back = 0.12; for (let i = 0; i < 2; i++) { g1.copy(r.kn[i]).sub(r.hi[i]).normalize(); back = Math.max(back, Math.min(1.5, Math.atan2(g1.dot(hipB), Math.max(0.05, -g1.dot(U)))) * 0.8 + 0.1); }
  const N = Math.ceil(dt / 0.006), h = dt / N; q.v0 ||= new V(); if (q.top) q.v0.copy(top).sub(q.top).divideScalar(dt).clampLength(0, 14); (q.top ||= new V()).copy(top);
  for (let n = 0; n < N; n++) for (let i = 0; i < 2; i++) {
    const pt = q.p[i], v = q.v[i], from = i ? q.p[0] : top, L = (i ? L2 : L1) * k; v.y -= 11 * h; v.multiplyScalar(Math.exp(-1.7 * h)).lerp(i ? q.v[0] : q.v0, 1 - Math.exp(-(i ? 4 : 3) * h)); // air drag, then stiffness of the cloth
    pt.addScaledVector(v, h); g1.copy(pt).sub(from).normalize(); pt.copy(from).addScaledVector(g1, L); v.addScaledVector(g1, -v.dot(g1) + (i ? q.v[0] : q.v0).dot(g1)); // stays at its length
    g2.set(0, -1, 0).applyQuaternion(r.pelQ); const dn = g1.dot(g2), cap = caps[i]; if (dn < cap) { g1.addScaledVector(g2, cap - dn).normalize(); pt.copy(from).addScaledVector(g1, L); v.lerp(i ? q.v[0] : q.v0, 0.3); } // sewn to the belt, so it never stands up past it
    const f = g1.dot(hipB), lim = Math.sin(Math.min(cloak ? 0.65 : 1.5, i ? back * 0.75 : back)); if (f < lim) { g1.addScaledVector(hipB, lim - f).normalize(); pt.copy(from).addScaledVector(g1, L); const s = v.dot(hipB) - (i ? q.v[0] : q.v0).dot(hipB); if (s < 0) v.addScaledVector(hipB, -s); } // rests on the legs
    if (onFloor && pt.y < c.pos.y + 0.03) { pt.y = c.pos.y + 0.03; v.y = Math.max(0, v.y); }
  }
  g1.copy(q.p[0]).sub(top).normalize(); m.tail.position.copy(top).addScaledVector(g1, 0.27 * k); basis(m.tail, T.copy(g1).negate(), c.Rh);
  g1.copy(q.p[1]).sub(q.p[0]).normalize(); m.tail2.position.copy(q.p[0]).addScaledVector(g1, 0.12 * k); basis(m.tail2, T.copy(g1).negate(), c.Rh); c.tailP.copy(q.p[0]); c.tailQ.copy(q.p[1]);
}
