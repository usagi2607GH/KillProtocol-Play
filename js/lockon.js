// Touch screens only. One Attack button does it all: a tap strikes, a hold brings the gun up on whoever is fighting. With nobody to fight, a hold
// aims freely by dragging and letting go shoots. The camera turns to follow by itself while the right thumb rests.
// Tap an enemy to lock on. The view follows them, the gun comes up, and once the crosshair rests on someone who is
// fighting it fires by itself (the pause menu can turn that off). Guards who have noticed nothing are never shot without the Fire button.
// Swipe to change enemy, drag up for the head, drag well away or tap somewhere empty to let go. How much it helps depends on the tier: `touch` in tier.js.
import * as THREE from 'three';
import { solids, raycast, clearLine, groundAt } from './physics.js';
import { mouse, look, press, thumb, taps, flicks, drag, stick } from './input.js';
import { view } from './view.js';
import { rule } from './tier.js';
import { MOVE, coverAt } from './move.js';
import { J } from './character.js';
const V = THREE.Vector3, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), a = new V(), b = new V(), pt = new V();

export const LOCK = {
  tap: 58, // pixels round an enemy that still count as a tap on them
  aim: 0.3, // the Aim button locks on to someone this close to the crosshair, in radians
  breakPx: 260, // look movement past the edge of the enemy that breaks the lock
  side: 0.5, up: 0.62, down: -0.45, headAt: 0.2, // metres the aim can be dragged off the chest, and from where it counts as aiming at the head
  dark: 14, shotgun: 10, close: 2.4, // metres: locking on in the blackout, firing the shotgun by itself, and striking instead of shooting
  hold: 0.2, wide: 1.1, // seconds before a press of Attack counts as a hold, and how far off the crosshair a fighting enemy may be for it, in radians
  lean: 0.7, linger: 0.7, // seconds a tap on Fire leans out of cover for, and the gun stays up after a kill
};

// The camera that follows by itself. rest: seconds after the last look before it starts. turn: radians a second at full stick. pitch: where it settles
export const FOLLOW = { rest: 0.7, turn: 1.5, sprint: 1.9, pitch: -0.08, level: 0.9, cover: 3 };

export function makeLock({ G, P, cam, foes, mission, inFight, inReach: strikeAt, onFoe, aimPt }) {
  const L = { f: null, spot: null, ox: 0, oy: 0, pull: 0, gone: 0, on: 0, lean: 0, linger: 0, free: false, cover: null, press: '', pressT: 0, tail: 0, mag: 0, err: 9 }; let idle = 0;
  let coverT = 0;
  const dark = () => { const M = mission(); return !!M && !M.power && M.phase !== 'dawn'; };
  const chest = f => f.ch.p[J.chest], head = f => f.ch.p[J.head];
  const seen = (p, box) => { const l = b.copy(p).sub(cam.position).length(); if (l < 0.3) return true; const h = raycast(cam.position, b.divideScalar(l), l - 0.05, { soft: true }); return !h || h.box === box && !!box; };
  const fair = f => !f.dead && !f.actor && !f.dying && !f.exec && f.mode !== 'gone' && f.ch.group.visible;
  const inReach = f => chest(f).distanceTo(cam.position) < (dark() ? LOCK.dark : rule.touch.range);
  const can = f => fair(f) && inReach(f) && (seen(chest(f)) || seen(head(f)));
  const angles = p => { a.copy(p).sub(cam.position).normalize(); return [wrap(Math.atan2(-a.x, -a.z) - P.yaw), Math.asin(a.y) - P.pitch]; };
  const screen = p => { a.copy(p).project(cam); return a.z > 1 ? null : { x: (a.x + 1) / 2 * view.w, y: (1 - a.y) / 2 * view.h }; };
  const mid = q => pt.set((q.x0 + q.x1) / 2, Math.min((q.y0 + q.y1) / 2, q.y0 + 1.3), (q.z0 + q.z1) / 2);

  function take(f, spot = null) { Object.assign(L, { f, spot, want: null, wy: 0, wp: 0, low: 0, lowT: 0, ox: 0, oy: 0, pull: 0, gone: 0, on: 0, linger: 0, free: false }); }
  L.drop = () => { take(null); L.lean = 0; mouse.auto = false; };
  L.held = () => !!(L.f || L.spot);
  L.reset = () => { L.drop(); L.cover = null; L.free = false; L.press = ''; L.tail = L.linger = 0; };

  function tapped(t) {
    let best = null, bs = LOCK.tap;
    for (const f of foes()) {
      if (!can(f)) continue; const h = screen(head(f)), hx = h?.x, hy = h?.y, c = screen(f.ch.pos); if (!h || !c) continue;
      const k = clamp(((t.x - hx) * (c.x - hx) + (t.y - hy) * (c.y - hy)) / ((c.x - hx) ** 2 + (c.y - hy) ** 2 || 1), 0, 1), d = Math.hypot(t.x - hx - (c.x - hx) * k, t.y - hy - (c.y - hy) * k); if (d < bs) { bs = d; best = f; } // from the finger to the line from head to feet
    }
    let spot = null; bs = Math.min(bs, LOCK.tap * 0.7); for (const q of solids) { // chains, the lock on the door and gas cans can be locked on to as well
      if (q.off || !(q.target === 'chain' || q.target === 'lock' || q.can)) continue; const p = screen(mid(q)), d = p ? Math.hypot(p.x - t.x, p.y - t.y) : 1e9; if (d < bs && mid(q).distanceTo(cam.position) < rule.touch.range && seen(mid(q), q)) { bs = d; spot = q; } }
    if (best && !spot) { take(best === L.f ? null : best); return; } // whichever is nearer to the finger
    if (spot) take(null, spot === L.spot ? null : spot); else if (L.held()) L.drop();
  }
  function near(max, test = () => true) { let best = null, bs = max; for (const f of foes()) { if (f === L.f || !test(f) || !can(f)) continue; const [y, p] = angles(chest(f)), d = Math.hypot(y, p); if (d < bs) { bs = d; best = f; } } return best; }
  function flick(s) { // the next enemy on that side. With nobody there, it lets go
    let best = null, bs = 1.5; for (const f of foes()) { if (f === L.f || !can(f)) continue; const y = -angles(chest(f))[0] * s; if (y > 0.01 && y < bs) { bs = y; best = f; } } if (best) take(best); else L.drop();
  }
  function attack(dt) { // the Attack button
    const gun = P.guns[P.w];
    if (thumb.hit) { thumb.hit = false; L.pressT = 0; if (P.ready || L.held() || strikeAt()) { L.press = 'now'; press('fire'); mouse.fire = true; } else L.press = 'wait'; } // with someone in reach there is no waiting to see if it is a hold
    if (L.press === 'wait' && thumb.down && (L.pressT += dt) > LOCK.hold) { const f = near(LOCK.wide, fighting); if (f) { take(f); L.press = 'now'; mouse.fire = true; } else { L.press = 'aim'; L.free = true; } }
    if (thumb.down || !L.press) return; const how = L.press; L.press = ''; mouse.fire = false; if (thumb.up && how === 'wait') press('fire'); if (how === 'aim') { L.free = false; if (thumb.up) { L.tail = 0.6; L.mag = gun.mag; } } thumb.up = false;
  }

  const fighting = f => f.type === 'lind' ? !f.open && !!(mission()?.doc.hunting() || mission()?.doc.awake()) : f.state === 'fight' && !f.panic;
  // Close enough to use the knife: the big button strikes, though the gun is up
  L.close = () => { const f = L.f; return !!f && Math.hypot(f.ch.pos.x - P.ch.pos.x, f.ch.pos.z - P.ch.pos.z) < LOCK.close * (f.d.k || 1) && Math.abs(f.ch.pos.y - P.ch.pos.y) < 1; };

  // Before the buttons are read: follows taps and swipes, and says whether the gun is up.
  L.step = dt => {
    const T = rule.touch, steer = !!P.ready || !!P.chain || P.mode === 'exec';
    if (P.hp <= 0 || mission()?.film || mission()?.turning) { L.reset(); taps.length = flicks.length = 0; thumb.hit = thumb.up = false; mouse.aim = mouse.fire = false; return; }
    for (const t of taps) if (!steer) tapped(t); for (const s of flicks) if (L.held() && !steer) flick(s); taps.length = flicks.length = 0;
    attack(dt);
    if (L.f && !fair(L.f) && !L.f.exec) { const n = T.next && L.f.dead ? near(0.75, f => fighting(f)) : null; take(n); if (!n) L.linger = LOCK.linger; }
    if (L.spot?.off) { take(null); L.linger = LOCK.linger; }
    if (L.held()) { const ok = L.f ? can(L.f) : seen(mid(L.spot), L.spot); L.gone = ok ? 0 : L.gone + dt; if (L.gone > T.lose) L.drop(); }
    if (mouse.fire && L.held()) L.lean = LOCK.lean; else L.lean -= dt; L.linger -= dt;
    const hid = P.mode === 'cover'; if (hid && L.linger > 0) L.linger = 0; // behind cover the gun only comes up while Fire is used
    mouse.aim = L.held() ? !hid || L.lean > 0 : L.free || L.linger > 0 || L.tail > 0;
    if (L.tail > 0) { L.tail -= dt; const shot = P.guns[P.w].mag < L.mag; mouse.fire = !shot && L.tail > 0; if (shot) { L.tail = 0; L.linger = 0.35; } } // the shot on letting go, as soon as the gun is up
    // cover within a short run, on the side away from whoever is shooting
    if ((coverT -= dt) < 0) { coverT = 0.15; L.cover = inFight() && P.mode === 'run' && !P.sprint ? shelter(T.cover) : null; }
  };

  // In place of the player's look, while locked on. Returns false when the view is free.
  L.view = dt => {
    if (!L.held() || P.ready || P.chain || P.mode === 'exec' || P.mode === 'strike' && !L.f) return false; const T = rule.touch, p = L.f ? pt.copy(chest(L.f)) : mid(L.spot); if (L.f) { // with the chest behind something, aim at the head that shows over it
      if ((L.lowT -= dt) < 0) { L.lowT = 0.1; L.low = seen(chest(L.f)) ? 0 : 1; } if (L.low) p.copy(head(L.f)); }
    const d = Math.max(1, p.distanceTo(cam.position)), s = 0.0021 * mouse.sens * 0.65 * d;
    if (drag.on || look.x || look.y) {
      const x = L.ox + look.x * s, y = L.oy - look.y * s, R = LOCK.side; L.ox = clamp(x, -R, R); L.oy = clamp(y, LOCK.down, LOCK.up); L.pull += Math.abs(x - L.ox) / s;
      if (L.pull > LOCK.breakPx && performance.now() / 1000 - drag.t > 0.28) { L.drop(); return false; } // long enough not to be a swipe
    } else { L.pull = 0; const k = 1 - Math.exp(-dt * 7), up = L.f && T.head && !L.low && L.oy > LOCK.headAt ? head(L.f).y - p.y : 0; L.ox -= L.ox * k; L.oy += (up - L.oy) * k; }
    look.x = look.y = 0; p.x += Math.cos(P.yaw) * L.ox; p.z -= Math.sin(P.yaw) * L.ox; p.y += L.oy;
    const [y, q] = angles(p), k = 1 - Math.exp(-dt * T.track), Y = P.yaw + y, Q = P.pitch + q; // part of how fast they cross the view is made up for, so a runner is not always just ahead of the crosshair
    if (L.want && dt > 0) { const e = 1 - Math.exp(-dt * 10); L.wy += (clamp(wrap(Y - L.want[0]) / dt, -2, 2) - L.wy) * e; L.wp += (clamp((Q - L.want[1]) / dt, -1, 1) - L.wp) * e; } L.want = [Y, Q]; L.err = Math.hypot(y, q);
    P.yaw += y * k + L.wy * dt * T.lead; P.pitch = clamp(P.pitch + q * k + L.wp * dt * T.lead, -1.2, 1.1); return true;
  };

  // The camera follows by itself: round to where she is running, level again, and over the cover to the enemy.
  L.follow = (dt, on) => {
    if (drag.on || look.x || look.y || thumb.down || L.held() || mouse.aim) idle = 0; else idle += dt;
    if (!on || idle < FOLLOW.rest || P.ready || P.chain || !['run', 'slide', 'wall', 'cover'].includes(P.mode)) return;
    const ease = Math.min(1, (idle - FOLLOW.rest) * 2), c = P.ch, F = FOLLOW; let turn = 0;
    if (P.mode === 'cover') { let best = null, bs = 30; for (const f of foes()) if (!f.dead && fair(f) && fighting(f)) { const d = f.ch.pos.distanceTo(c.pos); if (d < bs) { bs = d; best = f; } } if (!best) return; turn = clamp(wrap(Math.atan2(c.pos.x - best.ch.pos.x, c.pos.z - best.ch.pos.z) - P.yaw) * F.cover, -2.2, 2.2); }
    else if (P.mode === 'wall') turn = clamp(wrap(Math.atan2(-c.vel.x, -c.vel.z) - P.yaw) * 3, -2.5, 2.5);
    else { const l = Math.hypot(stick.x, stick.y); if (l < 0.25) return; turn = -stick.x * (P.sprint ? F.sprint : F.turn) * (stick.y > 0.5 ? 0.6 : 1); if (Math.abs(stick.x) < 0.12) turn = 0; } // straight back leaves the view alone
    P.yaw += turn * dt * ease; P.pitch += (F.pitch - P.pitch) * (1 - Math.exp(-dt * F.level)) * ease;
  };

  // After the crosshair has moved: is it on them, and is there a clear shot?
  L.trigger = (dt, auto) => {
    const f = L.f || (L.free ? onFoe() : null), M = mission(); if (!L.f) L.err = 9; let ok = auto && mouse.aim && !P.ready && !P.chain && P.mode !== 'cover' && P.inject <= 0;
    if (ok && f) ok = (onFoe() === f || L.err < 0.03 && !L.gone) && fighting(f) && fair(f) && !(P.w === 'shotgun' && chest(f).distanceTo(P.ch.pos) > LOCK.shotgun); else if (ok) ok = L.spot?.target === 'chain' && M?.phase === 'final' && Math.hypot(...angles(mid(L.spot))) < 0.05;
    if (ok) ok = f ? clearLine(P.ch.p[J.shR], onFoe() === f ? aimPt : L.low ? head(f) : chest(f), {}) : true; L.on = clamp(L.on + (ok ? dt : -dt), 0, rule.touch.settle + 0.1); mouse.auto = ok && L.on > rule.touch.settle; // it takes a moment to settle, and a slip off the target costs only as long as it lasts
  };

  // Cover for the Cover button. Where the ordinary search only feels round Ivaan, this one looks further, and minds where the enemies are.
  function shelter(reach) {
    const c = P.ch.pos, from = foes().filter(f => !f.dead && f.state === 'fight' && f.ch.pos.distanceTo(c) < 30).sort((p, q) => p.ch.pos.distanceTo(c) - q.ch.pos.distanceTo(c)).slice(0, 3); if (!from.length) return null;
    const l = Math.hypot(stick.x, stick.y), ux = l > 0.3 ? (Math.cos(P.yaw) * stick.x + Math.sin(P.yaw) * stick.y) / l : 0, uz = l > 0.3 ? (-Math.sin(P.yaw) * stick.x + Math.cos(P.yaw) * stick.y) / l : 0; let best = null, bs = 1e9;
    for (let i = 0; i < 20; i++) {
      const an = i / 20 * Math.PI * 2, dx = Math.sin(an), dz = Math.cos(an), h = coverAt(c, a.set(dx, 0, dz), reach); if (!h) continue;
      const x = c.x + dx * h.t + h.n.x * MOVE.coverGap, z = c.z + dz * h.t + h.n.z * MOVE.coverGap; let s = h.t - (dx * ux + dz * uz) * 1.6, bad = 0;
      for (const f of from) { const ex = f.ch.pos.x - x, ez = f.ch.pos.z - z, e = Math.hypot(ex, ez) || 1, k = -(ex * h.n.x + ez * h.n.z) / e; if (k < 0.25) bad++; s -= k * 0.6; } if (bad * 2 > from.length || bad && from.length < 3) continue;
      if ([0.3, 0.6, 0.95].some(k => Math.abs(groundAt(c.x + (x - c.x) * k, c.z + (z - c.z) * k, c.y) - c.y) > 0.25)) continue; // not over an edge or a step
      if (s < bs) { bs = s; best = { ...h, at: new V(x, c.y, z) }; }
    }
    return best;
  }
  return L;
}
