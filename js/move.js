// Player movement: sprint, crouch, slide, cover, double jump, vault, climb, wall run, dodge roll and mid-air dodge.
import * as THREE from 'three';
import { solids, raycast, groundAt, pushOut, capHead } from './physics.js';
import { keys, mouse, held, stick, padStick } from './input.js';
import { padOn } from './pad.js';
const V = THREE.Vector3, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const MOVE = {
  run: 5.1, aim: 2.9, sprint: 8.4, crouch: 2.5, crouchAim: 1.7, gravity: 18.5, jump: 6.35, airControl: 2.4,
  start: 7, sprintUp: 3.6, stop: 9, turn: 10, // how quickly speed builds, dies and changes direction (higher is snappier)
  sprintGrace: 0.24, // how long the stick may sit in the middle, as when turning round, before a sprint ends
  hardLand: 9, landHold: 0.22, // fall speed that costs a beat on landing, and how long the beat is
  slideTime: 0.78, slideFrom: 10.2, slideTo: 6.4, slideRest: 0.25,
  coverFind: 1.35, coverMin: 0.75, coverLow: 1.32, coverGap: 0.37, coverIn: 0.28, coverRun: 2.7, coverStep: 0.72, // heights above the feet: lower than coverMin is no cover, higher than coverLow is leaned round, not over
  vaultMax: 1.4, climbMax: 2.65, grabMax: 2.1, // obstacle heights, in metres above the feet
  wallTime: 1.7, latch: 1.25, wallSpeed: 8.2, wallJumpOut: 5, wallJumpUp: 6,
  rollTime: 0.5, rollSpeed: 9, rollSafe: 0.32, rollRest: 0.22,
  jump2: 6.2, dashSpeed: 11.5, dashTime: 0.3, dashLift: 1.7, // second jump and mid-air dodge, one of each until you touch a floor or wall
};
export const airborne = P => P.mode === 'fall' || P.mode === 'wall' || P.mode === 'air';
export const busy = P => P.mode === 'roll' || P.mode === 'move' || P.mode === 'slide' || P.mode === 'exec';
export const canStrike = P => P.mode === 'run' || P.mode === 'fall' || P.mode === 'strike' || P.mode === 'cover';
export const spotted = P => (P.crouch || P.mode === 'cover' || P.mode === 'slide' ? 0.55 : 1); // how far away calm guards notice the player
export function resetMove(P) { Object.assign(P, { mode: 'run', vy: 0, sprint: false, sprintTog: false, autoT: 0, auto: false, idleT: 0, crouch: false, crBuf: 0, slide: null, slideCool: 0, cover: null, snap: null, exec: null, landT: 0, strike: null, jumpBuf: 0, rollBuf: 0, coyote: 0, wall: null, wallCool: 0, lastN: null, mv: null, roll: null, rollCool: 0, hold: 0, camRoll: 0, jumped2: false, dashed: false, dash: 0, dashDir: null }); }

function free(x, y, z, r, h) { // is there room for a body here? Windows that break do not count, other glass does
  for (const b of solids) { if (b.off || b.pane || b.y1 <= y + 0.06 || b.y0 >= y + h) continue; const cx = clamp(x, b.x0, b.x1), cz = clamp(z, b.z0, b.z1); if ((x - cx) ** 2 + (z - cz) ** 2 < r * r) return false; }
  return true;
}
export const headroom = c => free(c.pos.x, c.pos.y, c.pos.z, 0.3, 1.6);
function topAt(x, z, y, start) { // height of whatever is stacked at this point
  let t = start, again = true;
  while (again) { again = false; for (const b of solids) if (!b.off && !b.glass && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && b.y0 < t + 0.9 && b.y1 > t + 0.01) { t = b.y1; again = true; } }
  return t;
}
// Is there room all the way from a to b for a body whose feet pass at height y?
function clearWay(ax, az, bx, bz, y, r, h) { const k = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.12)); for (let i = 0; i <= k; i++) if (!free(ax + (bx - ax) * i / k, y, az + (bz - az) * i / k, r, h)) return false; return true; }
const o = new V(), n = new V();
// Looks for something to vault or climb in direction d. Returns a scripted move or null.
function obstacle(c, d, reach, maxRise, vaultOnly, speed) {
  let h = null; for (const y of [0.55, 1.15, 1.8]) { if (y > maxRise) break; o.set(c.pos.x, c.pos.y + y, c.pos.z); const r = raycast(o, d, reach, { rail: true }); if (r && r.box && r.ax !== 1 && (!h || r.t < h.t)) h = r; if (h) break; }
  if (!h || h.box.door || h.box.wall) return null; // room walls can be run along but not climbed
  for (const y of [0.55, 1.15, 1.8]) { const g = raycast(o.set(c.pos.x, c.pos.y + y, c.pos.z), d, h.t + 0.5, { glass: true }); if (g && g.box && g.box.wall && g.box.glass) return null; } // nor is anything on the other side of a window
  n.set(h.ax === 0 ? h.s : 0, 0, h.ax === 2 ? h.s : 0); if (n.dot(d) > -0.45) return null; // must be faced, not brushed
  const hx = c.pos.x + d.x * h.t, hz = c.pos.z + d.z * h.t, top = topAt(hx - n.x * 0.1, hz - n.z * 0.1, c.pos.y, h.box.y1), rise = top - c.pos.y;
  if (rise < 0.5 || rise > maxRise) return null;
  const from = c.pos.clone(), edge = new V(hx, top, hz); if (solids.some(b => !b.off && b.y0 > from.y + 0.5 && b.y0 < top + 0.9 && from.x > b.x0 - 0.1 && from.x < b.x1 + 0.1 && from.z > b.z0 - 0.1 && from.z < b.z1 + 0.1) || !clearWay(from.x, from.z, hx, hz, top, 0.18, 0.9)) return null; // no room to rise: a ceiling, or the wall above a window
  if (rise <= MOVE.vaultMax && clearWay(hx, hz, hx + d.x * 0.45, hz + d.z * 0.45, top, 0.18, 0.9)) for (let s = 0.45; s < 2.3; s += 0.12) { // over it, if the far side is close and clear
    const x = hx + d.x * s, z = hz + d.z * s; if (!free(x, top, z, 0.2, 0.9)) break; // never vault through a wall behind it
    const g = groundAt(x, z, c.pos.y, 0.05); if (free(x, Math.max(g, c.pos.y - 0.4), z, 0.34, 1.6) && free(hx + d.x * 0.2, top, hz + d.z * 0.2, 0.2, 0.9)) return { kind: 'vault', from, to: new V(x + d.x * 0.1, Math.max(g, c.pos.y - 0.4), z + d.z * 0.1), edge, top, t: 0, dur: clamp((h.t + s) / Math.max(5, speed), 0.3, 0.52), d: d.clone(), speed: Math.max(4.5, speed) };
  }
  if (vaultOnly) return null;
  const x = hx - n.x * 0.42, z = hz - n.z * 0.42; if (!free(x, top, z, 0.28, 1.6) || !clearWay(from.x, from.z, x, z, top, 0.18, 1.2)) return null;
  return { kind: 'climb', from, to: new V(x, top, z), edge, top, t: 0, dur: 0.26 + 0.16 * rise, d: n.clone().negate(), speed: Math.min(4.5, speed) };
}
// The wall one press can latch onto: beside the player, tall and long enough, and not faced head on.
function wallLatch(c, dir, reach, headroom, last) {
  let best = null;
  for (const side of [1, -1]) {
    const w = wallNear(c, dir, side, reach); if (!w || w.box.y1 < c.pos.y + headroom || (last && last.dot(w.n) > 0.5)) continue;
    const al = dir.clone().addScaledVector(w.n, -dir.dot(w.n)); if (al.length() < 0.45) continue; al.normalize();
    if (raycast(o.set(c.pos.x, c.pos.y + 1.1, c.pos.z), al, 1.6, {})) continue; // blocked straight away
    o.set(c.pos.x + al.x * 1.6, c.pos.y + 1.1, c.pos.z + al.z * 1.6); const on = raycast(o, w.n.clone().negate(), reach + 0.5, {}); if (!on || !on.box || on.ax === 1) continue; // too short to run along
    if (!best || w.t < best.t) best = { ...w, d: al };
  }
  return best;
}
function wallNear(c, dir, side, reach = 0.85) { // solid tall wall beside the player
  o.set(c.pos.x, c.pos.y + 1.1, c.pos.z); const s = new V(-dir.z * side, 0, dir.x * side), h = raycast(o, s, reach, {}); if (!h || !h.box || h.ax === 1 || h.box.door || h.box.y1 < c.pos.y + 1.6 || h.box.y0 > c.pos.y + 0.4) return null; return { n: new V(h.ax === 0 ? h.s : 0, 0, h.ax === 2 ? h.s : 0), side, t: h.t, box: h.box };
}

// Something to hide behind, within reach. Prefers what the player faces or moves toward. low: can be shot over.
export function findCover(c, d, reach = MOVE.coverFind) {
  let best = null; const q = new V();
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2; q.set(d.x * Math.cos(a) - d.z * Math.sin(a), 0, d.x * Math.sin(a) + d.z * Math.cos(a)); const h = coverAt(c.pos, q, reach); if (!h || h.t > reach - 0.35 * (1 - Math.cos(a))) continue;
    const s = h.t + (1 - Math.cos(a)) * 0.35; if (!best || s < best.s) best = { ...h, s };
  }
  return best;
}
export function coverAt(at, d, reach) {
  o.set(at.x, at.y + 0.5, at.z); const h = raycast(o, d, reach, { glass: true }), b = h && h.box; if (!b || h.ax === 1 || b.glass || b.door || b.can || b.ceil) return null;
  const top = topAt(at.x + d.x * (h.t + 0.08), at.z + d.z * (h.t + 0.08), at.y, b.y1) - at.y; if (top < MOVE.coverMin || (h.ax === 0 ? b.z1 - b.z0 : b.x1 - b.x0) < 0.6) return null;
  const n = new V(h.ax === 0 ? h.s : 0, 0, h.ax === 2 ? h.s : 0), face = h.ax === 0 ? (h.s > 0 ? b.x1 : b.x0) : (h.s > 0 ? b.z1 : b.z0); return { t: h.t, n, low: top <= MOVE.coverLow, face, x: h.ax === 0 };
}

// P.plain: Ivaan before the implant, who cannot double jump, run along walls or dodge in the air. P.carry: walking speed with someone over the shoulder.
// fx: { play, dust, smashPane, shake }. m is the move stick, right and fw are camera axes.
export function movePlayer(P, c, dt, m, right, fw, fx) {
  const n = Math.max(1, Math.ceil(dt / 0.012)); // short steps, so a slow frame never carries the player through a wall
  for (let i = 0; i < n; i++) {
    const x = c.pos.x, y = c.pos.y, z = c.pos.z; stepPlayer(P, c, dt / n, m, right, fw, fx); if ((P.mode === 'fall' || P.mode === 'wall') && capHead(c.pos, 1.65)) P.vy = Math.min(P.vy, 0);
    if (P.mode === 'exec') continue;
    if (P.mode === 'move') { const mv = P.mv; for (const b of solids) if (b.pane && !b.off && touches(b, c.pos, 0.3, 1.2)) fx.smashPane(b.pane, mv.d); if (keepInside(c, x, y, z, b => b.y1 <= mv.top + 0.02)) { P.mode = 'fall'; P.mv = null; P.vy = 0; c.vel.set(0, 0, 0); } } // something shut in front of her on the way
    else if (keepInside(c, x, y, z) && P.mode === 'cover') { if ((P.cover.jam = (P.cover.jam || 0) + dt / n) > 0.2) { P.mode = 'run'; P.cover = null; P.crouch = true; } } // cover she cannot get to
  }
}
const dir = new V(), V1 = new V(), V2 = new V(), touches = (b, p, r, h) => p.x > b.x0 - r && p.x < b.x1 + r && p.z > b.z0 - r && p.z < b.z1 + r && p.y < b.y1 && p.y + h > b.y0;
// Undoes a step that went through something. Measured at the height the step began, because outside a wall the ground can be far below. Returns true if it did.
export function keepInside(c, x, y, z, skip) {
  dir.set(c.pos.x - x, 0, c.pos.z - z); const l = dir.length(); if (l < 1e-4) return false; dir.divideScalar(l);
  for (const [h, but] of [[0.75, skip], [0.5, b => b.walk || b.step || (skip && skip(b))]]) { // the ray starts a little behind her, in case she is right against the wall
    o.set(x - dir.x * 0.02, y + h, z - dir.z * 0.02); const hit = raycast(o, dir, l + 0.02, { glass: true, rail: true, skip: but }), inside = (px, pz) => solids.some(b => !b.off && !(but && but(b)) && px > b.x0 && px < b.x1 && pz > b.z0 && pz < b.z1 && o.y > b.y0 && o.y < b.y1);
    if ((hit && hit.box) || (inside(c.pos.x, c.pos.z) && !inside(x, z))) { c.pos.set(x, y, z); return true; }
  }
  return false;
}
function stepPlayer(P, c, dt, m, right, fw, fx) {
  const M = MOVE, len = Math.hypot(m.x, m.y), wish = new V().addScaledVector(right, m.x).addScaledVector(fw, -m.y); if (len > 0.05) wish.divideScalar(Math.hypot(wish.x, wish.z) || 1);
  P.jumpBuf -= dt; P.rollBuf -= dt; P.crBuf -= dt; P.slideCool -= dt; P.landT -= dt; P.coyote -= dt; P.wallCool -= dt; P.rollCool -= dt; P.hold -= dt; if (mouse.fire && mouse.aim) P.hold = 0.35;
  const flat = () => Math.hypot(c.vel.x, c.vel.z);
  // sprint: one press keeps it on until the player stops. Aiming only pauses it.
  if (P.idleT > 0 && len > 0.3 && (keys.ShiftLeft || keys.ShiftRight)) P.sprintTog = true;
  P.idleT = len < 0.2 ? P.idleT + dt : 0; if (P.idleT > M.sprintGrace) P.sprintTog = P.auto = false;
  if (held.auto && padOn) { // controller option: push the stick all the way out, and once Ivaan is up to speed the sprint starts by itself
    const push = Math.hypot(padStick.x, padStick.y); P.autoT = push > 0.95 && P.mode === 'run' && !P.crouch && !mouse.aim && flat() > M.run * 0.8 ? Math.min(0.2, P.autoT + dt) : Math.max(0, P.autoT - dt * 2);
    if (P.autoT > 0.12 && !P.sprintTog) P.sprintTog = P.auto = true;
    P.easeT = P.auto && push < 0.55 ? (P.easeT || 0) + dt : 0; if (P.easeT > 0.25) { P.sprintTog = P.auto = false; P.autoT = 0; } // eased back on purpose, not a wobble
  }
  if (P.sprintTog && P.crouch && P.mode === 'run' && len > 0.3 && free(c.pos.x, c.pos.y, c.pos.z, 0.3, 1.6)) P.crouch = false;
  P.sprint = P.sprintTog && !P.crouch && len > 0.3 && !mouse.aim && P.hold <= 0 && P.mode === 'run';
  P.quick = P.sprint || (P.sprintTog && len > 0.3 && !mouse.aim && P.hold <= 0 && (P.mode === 'move' || P.mode === 'fall' || P.mode === 'roll')); // still sprinting as far as the camera goes
  const breakGlass = b => { if (b.pane && flat() > 5) { fx.smashPane(b.pane, wish); return true; } return false; };
  const begin = mv => { P.mv = mv; P.mode = 'move'; P.jumpBuf = 0; P.vy = 0; c.plant.copy(mv.edge); fx.play('dive', 0.7); };
  const slide = () => { P.crBuf = 0; P.mode = 'slide'; P.slide = { d: heading(), t: 0, sp: Math.max(M.slideFrom, flat() + 1) }; fx.play('slide'); fx.dust(c.pos, 6); };
  const hide = q => { const fresh = P.mode !== 'cover'; P.crBuf = 0; P.crouch = false; P.sprintTog = P.auto = false; P.mode = 'cover'; P.cover = { ...q, t: 0, from: c.pos.clone(), base: q.at?.clone(), in: M.coverIn + (q.at ? c.pos.distanceTo(q.at) * 0.07 : 0), out: 0, side: P.cover?.side || 1, peek: false, step: 0 }; P.vy = 0; if (fresh) fx.play('cloth'); };
  const hop = () => { P.crouch = false; P.jumpBuf = 0; P.coyote = 0; P.vy = M.jump; P.mode = 'fall'; c.pos.y += 0.03; fx.play('step'); };

  const latch = (w, up) => { P.jumpBuf = 0; P.wall = { ...w, t: 0, sp: clamp(flat(), M.wallSpeed, 9.4) }; P.mode = 'wall'; P.vy = up; P.lastN = null; fx.play('land', 0.4); };
  const heading = () => flat() > 1.5 ? new V(c.vel.x, 0, c.vel.z).normalize() : len > 0.1 ? wish.clone() : fw.clone();
  if (P.mode !== 'fall' && P.mode !== 'strike') { P.jumped2 = P.dashed = false; P.dash = 0; }
  if (P.mode === 'strike' && !P.strike) P.mode = groundAt(c.pos.x, c.pos.z, c.pos.y) < c.pos.y - 0.3 ? 'fall' : 'run';
  if (P.mode === 'strike' && P.strike.t > P.strike.hitAt && P.rollBuf > 0) { P.strike = null; P.mode = 'run'; } // roll out once the blow has landed
  if (P.mode === 'run') {
    const low = P.crouch, sp = (P.carry ? P.carry : low ? (mouse.aim ? M.crouchAim : M.crouch) : mouse.aim ? M.aim : P.sprint ? M.sprint : M.run) * (m.y > 0.3 && !P.sprint ? 0.82 : 1) * (P.landT > 0 ? (P.sprint ? 0.75 : 0.3) : 1); o.copy(wish).multiplyScalar(len > 0.05 ? sp * (P.sprint ? 1 : Math.min(1, len)) : 0); const v0 = flat(), v1 = o.length(); c.vel.lerp(o.clone().setY(0), 1 - Math.exp(-dt * (v1 < 0.1 ? M.stop : v0 > 1 && c.vel.dot(o) < v0 * v1 * 0.7 ? M.turn : v1 > v0 ? (P.sprint && v0 > 3.5 ? M.sprintUp : M.start) : M.stop)));
    if (P.crBuf > 0) {
      if (P.sprint && flat() > 4.6) { if (P.slideCool <= 0) { slide(); return; } }
      else { const q = P.snap || findCover(c, len > 0.1 ? wish : fw); P.snap = null; if (q) { hide(q); return; } P.crBuf = 0; if (!P.crouch || free(c.pos.x, c.pos.y, c.pos.z, 0.3, 1.6)) { P.crouch = !P.crouch; if (P.crouch) P.sprintTog = P.auto = false; fx.play('cloth', 0.6); } }
    }
    if (P.rollBuf > 0 && P.rollCool <= 0) { P.rollBuf = 0; P.roll = { d: len > 0.1 ? wish.clone() : fw.clone(), t: 0 }; P.mode = 'roll'; P.crouch = false; P.inv = Math.max(P.inv, M.rollSafe); fx.play('dive'); }
    else if (P.jumpBuf > 0 && !(P.crouch && !free(c.pos.x, c.pos.y, c.pos.z, 0.3, 1.6))) { const d = len > 0.1 ? wish : fw, mv = obstacle(c, d, 1.15 + flat() * 0.06, M.climbMax, false, flat()), w = mv || P.plain ? null : wallLatch(c, heading(), M.latch, 2.6, null); if (mv) begin(mv); else if (w && (len > 0.1 || flat() > 1.5)) { c.pos.y += 0.35; latch(w, 3.4); } else hop(); }
    else if (P.sprint) { const mv = obstacle(c, wish, 0.55 + flat() * 0.07, M.vaultMax, true, flat()); if (mv) begin(mv); }
    if (P.mode === 'run') {
      c.pos.addScaledVector(c.vel, dt); pushOut(c.pos, 0.32, P.crouch ? 0.95 : 1.7, P.sprint ? breakGlass : null); const g = groundAt(c.pos.x, c.pos.z, c.pos.y);
      if (c.pos.y > g + 0.5) { P.mode = 'fall'; P.vy = 0; P.coyote = 0.13; } else c.pos.y = g > c.pos.y ? Math.min(g, c.pos.y + dt * 6) : Math.max(g, c.pos.y - dt * 6);
      if (c.footfall) { c.footfall = false; fx.play('step', P.crouch ? 0.3 : P.sprint ? 1.6 : 1); if (P.sprint) { fx.dust(c.pos, 1); fx.bob(0.5); } }
    }
  } else if (P.mode === 'fall') {
    if (P.jumpBuf > 0 && P.coyote > 0) hop();
    const press = P.jumpBuf > 0 && !P.plain ? wallLatch(c, heading(), M.latch, 1.6, P.lastN) : null; if (press) { latch(press, clamp(P.vy, 2, 3.2)); return; } // one press in the air grabs the wall
    const low = P.vy < 0 && c.pos.y - groundAt(c.pos.x, c.pos.z, c.pos.y) < 0.35; // about to land: keep the press for the ground
    if (P.rollBuf > 0 && !P.dashed && !low && !P.plain) { P.rollBuf = 0; P.dashed = true; P.dash = M.dashTime; P.dashDir = len > 0.1 ? wish.clone() : fw.clone(); P.vy = Math.max(P.vy * 0.4, M.dashLift); P.inv = Math.max(P.inv, M.rollSafe); c.corkNow = true; fx.play('dive'); }
    if (P.dash > 0) { P.dash -= dt; c.vel.copy(P.dashDir).multiplyScalar(P.dash > 0 ? M.dashSpeed : M.sprint * 0.85); P.vy += M.gravity * 0.7 * dt; }
    const s0 = Math.max(4, flat()); if (len > 0.1 && P.dash <= 0) { c.vel.x += (wish.x * s0 - c.vel.x) * Math.min(1, dt * M.airControl); c.vel.z += (wish.z * s0 - c.vel.z) * Math.min(1, dt * M.airControl); }
    P.vy -= M.gravity * dt; if (P.vy > 0) { o.set(c.pos.x, c.pos.y + 1.5, c.pos.z); if (raycast(o, { x: 0, y: 1, z: 0 }, 0.3 + P.vy * dt, {})) P.vy = 0; }
    const speed = flat(); c.pos.addScaledVector(c.vel, dt); c.pos.y += P.vy * dt; pushOut(c.pos, 0.32, 1.65, breakGlass); const g = groundAt(c.pos.x, c.pos.z, c.pos.y + 0.02 - Math.min(0.35, 0.45), 0.12), hi = groundAt(c.pos.x, c.pos.z, c.pos.y, 0.1);
    const mv = len > 0.3 && P.vy < 3.5 ? obstacle(c, wish, 0.62, P.jumpBuf > 0 ? M.climbMax : M.grabMax, false, speed) : null; // grab a ledge
    if (mv && mv.kind === 'climb') begin(mv);
    else if (P.jumpBuf > 0 && !P.jumped2 && !low && !P.plain) { P.jumpBuf = 0; P.jumped2 = true; P.dash = 0; P.vy = M.jump2; if (len > 0.1) { const v = Math.max(M.run, flat()); c.vel.copy(wish).multiplyScalar(v); } c.flipNow = true; fx.play('dive', 0.8); fx.dust(c.pos, 4); }
    else if (P.vy <= 0 && c.pos.y <= Math.max(g, hi)) { c.pos.y = Math.max(g, hi); const hard = P.vy < -M.hardLand; P.vy = 0; P.mode = 'run'; P.lastN = null; P.wallCool = 0; fx.play('land', hard ? 1.1 : 0.55); fx.bob(hard ? 3 : 1.2); if (hard) { P.landT = M.landHold; c.vel.multiplyScalar(P.sprintTog && len > 0.3 ? 0.82 : 0.55); fx.shake(0.16); fx.dust(c.pos, 10); c.squash = 1; } }
    else if (speed > 4.2 && !P.plain && c.pos.y - Math.max(g, 0) > 0.3 && P.wallCool <= 0) {
      const dir = new V(c.vel.x, 0, c.vel.z).normalize(); let w = null; for (const s of [1, -1]) { const q = wallNear(c, dir, s); if (q && (!P.lastN || P.lastN.dot(q.n) < 0.5)) { const al = dir.clone().addScaledVector(q.n, -dir.dot(q.n)); if (al.length() > 0.62 && dir.dot(q.n) < 0.25) { w = q; w.d = al.normalize(); break; } } }
      if (w) { P.wall = { ...w, t: 0, sp: Math.max(M.wallSpeed, Math.min(9, speed)) }; P.mode = 'wall'; P.vy = clamp(P.vy, 1.2, 2.6); fx.play('land', 0.4); }
    }
  } else if (P.mode === 'wall') {
    const w = P.wall; w.t += dt; P.vy -= (w.t < 0.3 ? 5 : w.t < 0.9 ? 1.6 : 4.2) * dt; c.vel.copy(w.d).multiplyScalar(w.sp); c.pos.addScaledVector(c.vel, dt).addScaledVector(w.n, -dt * (w.t < 0.25 ? 6 : 1.5)); // pulled in to the wall, then held there
    c.pos.y += P.vy * dt; pushOut(c.pos, 0.36, 1.6);
    P.stepT = (P.stepT || 0) + w.sp * dt; if (P.stepT > 1.7) { P.stepT = 0; fx.play('step', 1.6); fx.dust(o.copy(c.pos).addScaledVector(w.n, -0.3), 2); }
    const g = groundAt(c.pos.x, c.pos.z, c.pos.y), on = wallNear(c, w.d, w.side, w.t < 0.25 ? 1.5 : 0.85), leave = () => { P.lastN = w.n.clone(); P.wallCool = 0.12; P.wall = null; P.mode = 'fall'; }, mv = obstacle(c, w.d, 0.6, M.grabMax, false, w.sp);
    if (P.jumpBuf > 0) { leave(); P.jumpBuf = 0; c.vel.copy(w.d).multiplyScalar(w.sp * 0.85).addScaledVector(w.n, M.wallJumpOut); P.vy = M.wallJumpUp; fx.play('dive', 0.8); }
    else if (mv) { P.wall = null; P.lastN = null; begin(mv); }
    else if (c.pos.y <= g + 0.02) { c.pos.y = g; P.vy = 0; P.wall = null; P.lastN = null; P.mode = 'run'; fx.play('land', 0.4); }
    else if (P.rollBuf > 0) { P.rollBuf = 0; leave(); } // drop off
    else if (!on || w.t > M.wallTime || (len > 0.5 && wish.dot(w.d) < -0.6)) leave(); // no input needed; pulling back lets go
  } else if (P.mode === 'slide') { // low and fast, steered a little. Holding crouch ends it crouched, letting go ends it running
    const q = P.slide; q.t += dt; const s = q.t / M.slideTime; if (len > 0.2) { q.d.addScaledVector(wish, dt * 1.6).setY(0).normalize(); }
    c.vel.copy(q.d).multiplyScalar(q.sp + (M.slideTo - q.sp) * Math.min(1, s) ** 1.5); c.pos.addScaledVector(c.vel, dt); const x = c.pos.x, z = c.pos.z; pushOut(c.pos, 0.32, 0.85, b => { if (b.pane) { fx.smashPane(b.pane, q.d); return true; } return false; }); const stuck = Math.hypot(c.pos.x - x, c.pos.z - z) > flat() * dt * 0.75;
    const g = groundAt(c.pos.x, c.pos.z, c.pos.y); if ((q.dust = (q.dust || 0) - dt) < 0) { q.dust = 0.05; fx.dust(c.pos, 1); }
    const room = free(c.pos.x, g, c.pos.z, 0.3, 1.6), end = low => { P.slide = null; P.mode = 'run'; P.slideCool = M.slideRest; P.crouch = low; P.crBuf = 0; P.sprintTog = !low && len > 0.2; if (low && held.crouch) { const q = findCover(c, q0, 0.95); if (q) hide(q); } }, q0 = q.d;
    if (c.pos.y > g + 0.5) { P.slide = null; P.mode = 'fall'; P.vy = 0; P.coyote = 0.1; }
    else { c.pos.y = g; if (P.jumpBuf > 0 && room) { P.slide = null; hop(); } else if (P.rollBuf > 0 && room) { end(false); } else if (s >= 1 || stuck) end(held.crouch || !room); }
  } else if (P.mode === 'cover') { // back to the wall. Moving slides along it, aiming leans out over or round it
    const q = P.cover, tx = q.x ? 0 : 1, tz = q.x ? 1 : 0, along = wish.x * tx + wish.z * tz, off = wish.x * q.n.x + wish.z * q.n.z; q.t += dt;
    const leave = low => { P.mode = 'run'; P.cover = null; P.crBuf = 0; P.crouch = low && !P.sprintTog || !headroom(c); };
    if (P.crBuf > 0) return leave(false); if (P.sprintTog && len > 0.3) return leave(false);
    if (P.rollBuf > 0) { P.cover = null; P.mode = 'run'; return; }
    if (P.jumpBuf > 0) { const mv = q.low ? obstacle(c, q.n.clone().negate(), 1.2, M.vaultMax, false, 4.5) : null; P.cover = null; if (mv) { P.mode = 'run'; begin(mv); } else if (headroom(c)) hop(); else { P.mode = 'run'; P.crouch = true; P.jumpBuf = 0; } return; }
    q.pull = len > 0.4 && off > 0.75 && !mouse.aim ? (q.pull || 0) + dt : 0; if (q.pull > 0.16) return leave(q.low); // pushing away lets go
    const probe = (x, z) => { V1.set(x, c.pos.y, z).addScaledVector(q.n, 0.1); const h = coverAt(V1, V2.copy(q.n).negate(), 0.95); return h && h.x === q.x && Math.abs(h.face - q.face) < 0.3 ? h : null; };
    const base = q.base ||= c.pos.clone(); let go = 0;
    if (!mouse.aim && len > 0.25 && Math.abs(along) > 0.35) { // slide along, stopping at the end
      const s = Math.sign(along), st = s * M.coverRun * dt, h = probe(base.x + tx * (st + s * 0.2), base.z + tz * (st + s * 0.2)); q.side = s;
      if (h) { base.x += tx * st; base.z += tz * st; q.low = h.low; q.face = h.face; go = s * M.coverRun; }
    }
    if (q.x) base.x = q.face + q.n.x * M.coverGap; else base.z = q.face + q.n.z * M.coverGap;
    // lean: over low cover, or a step past the nearer end of tall cover
    const into = -(fw.x * q.n.x + fw.z * q.n.z); let out = 0; q.peek = false;
    if (mouse.aim && into > -0.2) {
      if (q.low) q.peek = true;
      else { const pref = Math.sign(fw.x * tx + fw.z * tz) || q.side; for (const s of [pref, -pref]) { let end = 0; for (let k = 0.1; k <= 1.05; k += 0.1) if (!probe(base.x + tx * s * k, base.z + tz * s * k)) { end = k; break; } if (end && free(base.x + tx * s * (end + 0.4), c.pos.y, base.z + tz * s * (end + 0.4), 0.3, 1.6)) { q.peek = true; q.side = s; q.step = end + 0.32; break; } } out = q.peek ? 1 : 0; }
    }
    q.out += (out - q.out) * (1 - Math.exp(-dt * 11)); const e = Math.min(1, q.t / q.in), k = e * e * (3 - 2 * e); V1.copy(base); V1.x += tx * q.side * q.step * q.out; V1.z += tz * q.side * q.step * q.out;
    const px = c.pos.x, pz = c.pos.z; c.pos.x = q.from.x + (V1.x - q.from.x) * k; c.pos.z = q.from.z + (V1.z - q.from.z) * k; if (e < 1) { q.from.x += tx * go * dt; q.from.z += tz * go * dt; } pushOut(c.pos, 0.3, 0.95);
    const g = groundAt(c.pos.x, c.pos.z, c.pos.y); if (c.pos.y > g + 0.5) { P.mode = 'fall'; P.cover = null; P.vy = 0; return; } c.pos.y = g; // over an edge
    c.vel.set((c.pos.x - px) / dt, 0, (c.pos.z - pz) / dt).clampLength(0, e < 1 ? 7 : 4.5); c.coverN.copy(q.n);
    if (c.footfall) { c.footfall = false; fx.play('step', 0.3); }
    if (e >= 1 && base.distanceTo(c.pos) > 1.9 + q.step * q.out) leave(true); // shoved away
  } else if (P.mode === 'strike') { // step into the target, then plant
    const s = P.strike, go = s.t < s.hitAt ? s.lunge : 0; c.vel.set(s.dir.x * go, 0, s.dir.z * go); c.pos.addScaledVector(c.vel, dt); pushOut(c.pos, 0.32, 1.7, b => { if (b.pane && go > 1) { fx.smashPane(b.pane, s.dir); return true; } return false; });
    const g = groundAt(c.pos.x, c.pos.z, c.pos.y); if (c.pos.y > g + 0.02) { P.vy -= M.gravity * (s.t < s.hitAt ? 0.35 : 1) * dt; c.pos.y = Math.max(g, c.pos.y + P.vy * dt); } else { c.pos.y = Math.min(g, c.pos.y + dt * 6); P.vy = 0; } c.yaw = Math.atan2(-s.dir.x, -s.dir.z);
  } else if (P.mode === 'move') {
    const v = P.mv; v.t += dt; const s = Math.min(1, v.t / v.dur);
    if (v.kind === 'vault') { c.pos.lerpVectors(v.from, v.to, s); const base = c.pos.y; c.pos.y = base + Math.max(0, v.top - 0.12 - base) * Math.sin(Math.PI * Math.min(1, s * 1.02)) ** 0.7; }
    else { const u = Math.min(1, s / 0.66), f = clamp((s - 0.5) / 0.5, 0, 1), e = 1 - (1 - u) ** 2; c.pos.set(v.from.x + (v.to.x - v.from.x) * f, v.from.y + (v.top - v.from.y) * e, v.from.z + (v.to.z - v.from.z) * f); }
    c.vel.copy(v.d).multiplyScalar(v.kind === 'vault' ? v.speed : 1);
    if (s >= 1) { c.pos.copy(v.to); P.mode = 'run'; P.mv = null; P.vy = 0; P.lastN = null; if (len > 0.1) c.vel.copy(v.d).multiplyScalar(v.speed); else c.vel.set(0, 0, 0); if (v.kind === 'vault') fx.play('land', 0.4); }
  } else if (P.mode === 'roll') {
    const r = P.roll; r.t += dt; const s = r.t / M.rollTime; c.vel.copy(r.d).multiplyScalar(M.rollSpeed * (s < 0.6 ? 1 : 0.7)); c.pos.addScaledVector(c.vel, dt); pushOut(c.pos, 0.32, 0.85, b => { if (b.pane) { fx.smashPane(b.pane, r.d); return true; } return false; });
    const g = groundAt(c.pos.x, c.pos.z, c.pos.y); if (c.pos.y > g + 0.5) { P.mode = 'fall'; P.vy = 0; P.roll = null; } else { c.pos.y = g; if (s >= 1) { if (free(c.pos.x, g, c.pos.z, 0.3, 1.6)) { P.mode = 'run'; P.roll = null; P.rollCool = M.rollRest; } else r.t -= M.rollTime * 0.999; } } // still under something: keep rolling
  }

  // ---- hand the state to the animation ----
  c.mode = P.mode; c.moveKind = P.mv?.kind; c.slideT = P.slide ? Math.min(1, P.slide.t / M.slideTime) : 0; const cv = P.cover; c.hide = cv ? (cv.peek ? 'peek' : cv.low ? 'low' : 'tall') : ''; c.coverSide = cv ? cv.side : 1;
  { const to = P.mode !== 'strike' && P.mode !== 'exec' && P.crouch || (cv && cv.low && !cv.peek) ? 1 : 0; c.crouch += (to - c.crouch) * (1 - Math.exp(-dt * (to ? 10 : 9))); if (Math.abs(to - c.crouch) < 0.004) c.crouch = to; }
  const ease = (k, to, rate) => { c[k] += (to - c[k]) * Math.min(1, dt * rate); }, w = P.wall, v = P.mv;
  ease('spr', P.sprint || P.mode === 'wall' && P.hold <= 0 && !mouse.aim ? 1 : 0, 11); ease('air', P.mode === 'fall' ? 1 : 0, 10); ease('squash', 0, 7); c.vyAnim = P.vy;
  ease('tilt', w ? w.side * -0.42 : 0, 10); if (w) c.wallV.copy(w.n).multiplyScalar(-1);
  c.vault += ((v?.kind === 'vault' ? 1 : 0) - c.vault) * Math.min(1, dt * 16); c.climb += ((v?.kind === 'climb' ? 1 - clamp((v.t / v.dur - 0.7) / 0.3, 0, 1) : 0) - c.climb) * Math.min(1, dt * 18);
  c.moveT = v ? Math.min(1, v.t / v.dur) : c.moveT;
  c.tuck += ((P.mode === 'roll' ? 1 : 0) - c.tuck) * Math.min(1, dt * 18); if (P.mode === 'roll') { c.spin = Math.max(0.001, P.roll.t / M.rollTime) * Math.PI * 2; c.yaw = Math.atan2(-P.roll.d.x, -P.roll.d.z); } else c.spin = 0;
  if (v) c.yaw = Math.atan2(-v.d.x, -v.d.z);
  P.camRoll += ((w ? w.side * 0.13 : 0) - P.camRoll) * Math.min(1, dt * 8);
}
