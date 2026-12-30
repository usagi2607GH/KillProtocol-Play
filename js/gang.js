// Saint's gang: the four who are more than a guard with a gun. The senses, the routes and the search are the ordinary guard's in game.js. What is here takes over for the moments that make them different.
//   Tout      sells Halo and carries his own. Hurt him without killing him and he takes it: fast, wild, and he gets up again as something else
//   Bouncer   a riot shield that stops everything from the front. Go round him, slide into his legs, shoot his feet, let him bash the air, or break his guard: the magnum, a Pulse, a blast, or enough fire at once
//   Spotter   a laser that finds, holds and then fires one heavy round where the target is going to be. Cover, a dodge or a change of direction beats it. He moves after every shot
//   Chemist   throws red Halo. The cloud hurts, blurs, and feeds any of his friends who stand in it. The flask can be shot, in the hand or in the air
import * as THREE from 'three';
import { raycast, clearLine, findPath, cellAt, isOpen, cellPos, pushOut, groundAt } from './physics.js';
import { lambert, dyn } from './mood.js';
import * as bodies from './body.js';
import { J, merge, at } from './character.js';
import { STYLES } from './crew.js';
import { muzzle } from './fx.js';
import { rule } from './tier.js';
import { hitMark } from './ui.js';
import { GUARD, BASH, DRINK, FLASK, FLASK_OUT, BUTT } from './gangclips.js';
const V = THREE.Vector3, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), rand = (a, b) => a + Math.random() * (b - a), UP = new V(0, 1, 0);

export const GANG = {
  halo: { at: 0.62, take: 1.15, heal: 26, speed: 1.6, near: 3.6, burst: 6, gap: 0.12, rest: [0.55, 0.95], spread: 0.11 }, // share of health at which a tout reaches for the ampoule, how long it takes him, and what he is like after
  shield: { turn: 2.5, walk: 2.6, jog: 3.9, press: 250, wear: 45, broken: 1.5, foot: 0.34 }, // radians a second he can turn behind it, how fast he comes on, damage in a short time that breaks his guard and how fast that is forgotten, how long he is open then, and how high his feet show under it
  bash: { from: 2.7, tell: 0.55, speed: 8.6, time: 0.3, reach: 1.5, dmg: 20, push: 7, miss: 1.2, rest: [1.6, 2.6] },
  laser: { sweep: 0.75, lock: 1.2, hold: 0.15, dmg: 46, speed: 120, bolt: 0.5, near: 5.5, far: 42 }, // seconds the beam takes to find its target, to charge, and how long it stands still before the shot
  flask: { from: 3.5, to: 17, rest: [3.6, 5.2], wind: 1.35, cloud: 2.4, time: 6, dmg: 5, tick: 0.5, shot: 46, most: 4 },
  butt: { dmg: 12, reach: 1.7, time: 0.8 },
};
const TYPES = {
  tout: { hp: 74, look: 'tout', gun: 'pistol', speed: 3.8, dmg: 7, burst: [2, 3], gap: 0.22, rest: [1, 1.7], min: 5, max: 14 },
  bouncer: { hp: 170, look: 'bouncer', gun: null, speed: 3.4, dmg: 0, burst: [0, 0], gap: 1, rest: [9, 9], min: 1.5, max: 6, k: 1.1, firm: true, bare: true },
  spotter: { hp: 70, look: 'spotter', gun: 'marksman', speed: 4.2, dmg: 40, burst: [1, 1], gap: 1, rest: [2.6, 3.4], min: 10, max: 26, bare: true },
  chemist: { hp: 80, look: 'chemist', gun: null, speed: 3.6, dmg: 0, burst: [0, 0], gap: 1, rest: [9, 9], min: 7, max: 12, bare: true },
};
const STANDIN = { tout: 'gunman', bouncer: 'bodyguard', spotter: 'bodyguard', chemist: 'marsh', saint: 'marsh' };
export const lookOf = k => bodies.hasLook?.(k) ? k : STANDIN[k]; // the finished people, once body.js knows them

// ---- what every one of them needs: turning, walking, seeing and hitting. saint.js uses it too ----
export function makeLegs(api) {
  const { P } = api, a = new V(), b = new V(), eye = new V();
  const L = { a, b };
  L.prey = f => f.fooled > 0 ? api.decoy?.() || null : P.ch; // who they think they are fighting: Ivaan, or his decoy
  L.turn = (c, yaw, rate, dt) => { c.yaw = wrap(c.yaw + clamp(wrap(yaw - c.yaw), -rate * dt, rate * dt)); };
  L.toward = (c, p) => Math.atan2(c.pos.x - p.x, c.pos.z - p.z);
  L.ahead = (c, p) => { const x = p.x - c.pos.x, z = p.z - c.pos.z; return (-Math.sin(c.yaw) * x - Math.cos(c.yaw) * z) / (Math.hypot(x, z) || 1); };
  L.level = (c, p) => Math.abs(p.y - c.pos.y) < 1.3;
  L.sees = (c, who) => clearLine(c.p[J.head], who.p[J.chest], {});
  // Sets the walking speed toward a point, by a path that is looked up again now and then. True once there.
  L.go = (f, g, sp, dt, near = 0.6) => {
    const c = f.ch, p = c.pos; c.vel.set(0, 0, 0); if (Math.hypot(g.x - p.x, g.z - p.z) < near && Math.abs(g.y - p.y) < 1.4) return true;
    f.wayT = (f.wayT || 0) - dt; if (f.wayT <= 0 || !f.way) { f.wayT = 0.45 + Math.random() * 0.25; const q = findPath(p.x, p.z, g.x, g.z, undefined, p.y, g.y); f.way = q ? q.slice(1) : null; // under a staircase the map only knows the steps above, so he goes back the way he came in first
      if (q && Math.abs(q[0].y - p.y) < 0.8) (f.stood ||= new V()).copy(p); else if (q && f.stood && Math.hypot(f.stood.x - p.x, f.stood.z - p.z) > 0.15) f.way = [{ x: f.stood.x, y: f.stood.y, z: f.stood.z }]; f.lostWay = q ? 0 : (f.lostWay || 0) + 1; if (!q) f.wayT = 0.9; }
    while (f.way?.length && Math.hypot(f.way[0].x - p.x, f.way[0].z - p.z) < 0.4) f.way.shift(); const n = f.way?.[Math.min(1, f.way.length - 1)]; if (!n) return !!f.way;
    const x = n.x - p.x, z = n.z - p.z, l = Math.hypot(x, z) || 1; c.vel.set(x / l * sp, 0, z / l * sp); return false;
  };
  // Moves the body, keeps it out of walls and out of the others, and puts it on the floor.
  L.settle = (f, dt, r = 0.33) => {
    const c = f.ch; c.pos.addScaledVector(c.vel, dt); if (f.kb) { c.pos.addScaledVector(f.kb, dt); f.kb.multiplyScalar(Math.exp(-dt * 7)); if (f.kb.lengthSq() < 0.05) f.kb = null; }
    for (const o of api.foes()) if (o !== f && !o.dead && Math.abs(o.ch.pos.y - c.pos.y) < 1.5) { const x = c.pos.x - o.ch.pos.x, z = c.pos.z - o.ch.pos.z, l = Math.hypot(x, z); if (l < 0.8 && l > 0.01) { c.pos.x += x / l * (0.8 - l) * 0.5; c.pos.z += z / l * (0.8 - l) * 0.5; } }
    pushOut(c.pos, r, 1.7); const g = groundAt(c.pos.x, c.pos.z, c.pos.y); c.pos.y = g > c.pos.y ? Math.min(g, c.pos.y + dt * 6) : Math.max(g, c.pos.y - dt * 9);
  };
  L.safe = () => P.hp <= 0 || P.inv > 0 || P.god || P.mode === 'roll' || P.dash > 0 || !!P.chain || !!P.exec;
  // A blow that lands on Ivaan. push throws him back, unless it is 0. True if it landed.
  L.strike = (from, dmg, push = 0, up = 2.6) => {
    if (L.safe()) return false; api.hurtMe(dmg, from); if (P.hp <= 0 || !push) return true;
    b.copy(P.ch.pos).sub(from).setY(0); if (b.lengthSq() < 1e-4) b.set(0, 0, 1); b.normalize(); api.resetMove(P); P.mode = 'fall'; P.vy = up; P.ch.vel.set(b.x * push, 0, b.z * push); P.inv = 0.6; return true;
  };
  L.gunshot = (f, dir, spread, dmg, sound, speed = api.TUNE.enemyBullet) => {
    const c = f.ch, from = clearLine(c.p[J.shR], c.muzzle, {}) ? c.muzzle : c.p[J.shR]; c.recoil = 1; api.fire(from, dir, spread, dmg, false, speed); muzzle(c.muzzle, dir, 1.1); api.near(sound, c.pos, 0.8, 40);
  };
  L.aimAt = (c, p, dt, rate = 12) => { a.copy(p).sub(c.p[J.shR]).normalize(); c.aim.lerp(a, Math.min(1, dt * rate)).normalize(); };
  // A place on the same floor that sees Ivaan, between two distances from him and not where he already is.
  L.vantage = (c, near, far, from = 4, out = eye) => {
    const me = P.ch.pos; let best = -1e9; for (let i = 0; i < 18; i++) {
      const r = rand(from, from + 11), q = rand(0, 6.283), n = cellAt(c.pos.x + Math.cos(q) * r, c.pos.z + Math.sin(q) * r, c.pos.y); if (!isOpen(n)) continue; const p = cellPos(n), d = Math.hypot(p.x - me.x, p.z - me.z); if (Math.abs(p.y - c.pos.y) > 1 || d < near || d > far) continue;
      a.set(p.x, p.y + 1.5, p.z); let s = Math.random() * 2 - Math.abs(d - (near + far) / 2) * 0.1 + (clearLine(a, P.ch.p[J.chest], {}) ? 5 : 0); a.y = p.y + 0.6; if (!clearLine(a, P.ch.p[J.chest], {})) s += 1.5; if (s > best) { best = s; out.set(p.x, p.y, p.z); }
    }
    return best > -1e9 ? out : null;
  };
  return L;
}

// ---- things they carry ----
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z), glowM = c => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
let kit = null;
function makeKit() { // built once, on the first use
  if (kit) return kit; const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,.9)'); q.addColorStop(0.45, 'rgba(255,255,255,.42)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64);
  const beam = new THREE.BoxGeometry(1, 1, 1); beam.translate(0, 0, -0.5);
  return kit = { soft: new THREE.CanvasTexture(cv), beam,
    shield: merge([[box(0.44, 1.06, 0.03), '#1d1922', at(0, 0, 0)], [box(0.12, 1.02, 0.03), '#27212e', at(-0.265, 0, 0.022, 1, 1, 1)], [box(0.12, 1.02, 0.03), '#27212e', at(0.265, 0, 0.022, 1, 1, 1)], [box(0.42, 0.15, 0.012), '#6f8f99', at(0, 0.32, -0.017)], [box(0.62, 0.03, 0.05), '#c8a05a', at(0, 0.53, 0.004)], [box(0.62, 0.03, 0.05), '#c8a05a', at(0, -0.53, 0.004)], [box(0.05, 0.3, 0.05), '#3b3344', at(0, 0, 0.035)]]),
    neon: merge([[box(0.025, 0.34, 0.012), '#ff3fa4', at(-0.07, -0.12, -0.02, 1, 1, 1, 0, 0.36)], [box(0.025, 0.34, 0.012), '#ff3fa4', at(0.07, -0.12, -0.02, 1, 1, 1, 0, -0.36)]]), // the club's V
    flask: new THREE.IcosahedronGeometry(0.085, 1), eye: new THREE.SphereGeometry(0.014, 6, 5) };
}
export const softDot = (color, size, o = 1) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeKit().soft, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: o, fog: false })); s.scale.setScalar(size); return s; };
export const beamMesh = color => { const m = new THREE.Mesh(makeKit().beam, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); m.frustumCulled = false; m.renderOrder = 4; m.visible = false; return m; };
// Red eyes for whoever has taken Halo.
export function haloEyes(c, on) { const h = c.m.head; if (!h) return; if (!h.userData.halo) { if (!on) return; const g = h.userData.halo = new THREE.Group(), m = glowM('#ff2338'); for (const s of [-1, 1]) { const e = new THREE.Mesh(makeKit().eye, m); e.position.set(s * 0.032, 0.012, -0.088); g.add(e); } const d = softDot('#ff1a30', 0.3, 0.55); d.position.set(0, 0.01, -0.11); g.add(d); h.add(g); } h.userData.halo.visible = on; }

export function makeGang(api, M) {
  const { G, P, scene, spray, near, ring, toast } = api, L = makeLegs(api), S = { men: [], clouds: [], legs: L }, tA = new V(), tB = new V(), tC = new V(), tD = new V(), K = makeKit(); let flying = [], loose = [], shotAt = 9, haze = 0, told = new Set();
  for (const k in TYPES) api.FOE[k] = { ...TYPES[k], look: lookOf(k) };
  const once = (k, t) => { if (!told.has(k)) { told.add(k); toast(t); } }, shieldM = lambert({ vertexColors: true }), neonM = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const flaskM = glowM('#ff2a3c'), cloudM = [0.3, 0.2].map(o => new THREE.SpriteMaterial({ map: K.soft, color: '#a80f28', transparent: true, opacity: o, depthWrite: false })), RED = new THREE.Color('#ff2038');

  // kind: tout, bouncer, spotter, chemist. opts: { awake, yaw, route, face, posts, dosed, keep, escort, extra }
  // posts: [[x, y, z], ...] places a spotter moves between. escort: another enemy a bouncer walks in front of
  S.spawn = (kind, x, y, z, o = {}) => {
    api.FOE[kind].look = lookOf(kind); const f = api.spawn(kind, x, z, o.room ?? 0, null, !!o.awake, o.yaw ?? o.face ?? 0, y, o.extra); f.ch.a.style = STYLES[kind]; f.gang = kind; f.voice = { hurt: 'manhurt', die: 'mandie', rate: (kind === 'bouncer' ? 0.86 : kind === 'chemist' ? 1.1 : 1) * rand(0.93, 1.1) }; f.act = null;
    if (o.route || o.face !== undefined) Object.assign(f, { route: o.route || [[x, y, z]], face: o.face ?? o.yaw ?? 0, ri: 0 }); if (o.keep) f.keep = o.keep; if (o.awake) api.know(f, P.ch.pos);
    f.brain = dt => minds[kind](f, dt); f.cd = rand(0.4, 1.4); f.lostT = 0;
    if (kind === 'bouncer') { const g = f.shieldM = new THREE.Group(), m = new THREE.Mesh(K.shield, shieldM), n = new THREE.Mesh(K.neon, neonM); m.castShadow = true; g.add(m, n); g.scale.setScalar(f.d.k || 1); scene.add(g); f.press = 0; f.escort = o.escort || null; f.side = S.men.filter(q => q.escort === o.escort && !q.dead).length % 2 ? 1 : -1; f.onHurt = (...q) => guarded(f, ...q); f.ch.animate(0.01); }
    if (kind === 'spotter') { f.beam = beamMesh('#ff2030'); f.dot = softDot('#ff3040', 0.16); f.dot.visible = false; scene.add(f.beam, f.dot); f.posts = o.posts || null; f.postN = 0; f.dir = new V(0, 0, -1); f.onHurt = () => { if (f.mode === 'lock' && f.mt > 0.3) f.mt = Math.min(GANG.laser.lock, f.mt + 0.18); }; }
    if (kind === 'chemist') { f.flask = new THREE.Mesh(K.flask, flaskM); f.flask.add(softDot('#ff2a3c', 0.5, 0.7)); f.flask.visible = false; scene.add(f.flask); f.onHurt = (dmg, head, dir, pt, src) => { if (!src && f.flask.visible && offLine(f.flask.position, pt, dir) < 0.3) shatter(f); }; }
    f.onDeath = (dir, pt, src, head) => { gone(f, dir); o.onDeath?.(dir, pt, src, head); if (f.dosed) M.turn?.(f); };
    S.men.push(f); if (o.dosed) dose(f); return f;
  };
  S.alive = kind => S.men.reduce((n, f) => n + (!f.dead && (!kind || f.gang === kind)), 0);
  S.clear = () => { for (const f of S.men) { f.shieldM?.removeFromParent(); f.beam?.removeFromParent(); f.beam?.material.dispose(); f.dot?.removeFromParent(); f.dot?.material.dispose(); f.flask?.removeFromParent(); } for (const l of loose) l.m.removeFromParent(); for (const q of flying) q.m.removeFromParent(); for (const c of S.clouds) endCloud(c); S.men = []; S.clouds.length = 0; loose = []; flying = []; haze = 0; fog(0); };

  function gone(f, dir) { // what falls out of their hands
    f.act = f.ch.act = null; if (f.beam) f.beam.visible = f.dot.visible = false; if (f.flask) { if (f.flask.visible) cloud(f.flask.position); f.flask.visible = false; }
    if (f.shieldM) { loose.push({ m: f.shieldM, v: new V(dir.x * 1.6 + rand(-0.4, 0.4), 1.8, dir.z * 1.6 + rand(-0.4, 0.4)), t: 0, flat: rand(-0.4, 0.4) }); f.shieldM = null; }
    if (f.gang === 'spotter') api.addItem('ammo', f.ch.pos.x, f.ch.pos.y, f.ch.pos.z, f.room);
  }
  // The ordinary guard does the rest: calm, stunned, reeling, searching. True when this frame is his.
  function ordinary(f, dt) {
    const c = f.ch; if (f.state === 'calm' || f.stun > 0 || f.stag > 0 || f.panic || f.actor || P.hp <= 0) { if (f.mode) reset(f); if (f.state === 'calm') c.act = null; return true; }
    f.flank = null; f.pin = 0; const who = L.prey(f); if (!who) { if (f.mode) reset(f); f.rest = Math.max(f.rest, 1); return true; }
    if ((f.think -= dt) <= 0) { f.think = 0.15 + Math.random() * 0.05; f.los = L.sees(c, who); if (f.los && who === P.ch) { api.know(f, P.ch.pos); if ((f.callT = (f.callT || 0) - 0.18) <= 0) { f.callT = 0.8; for (const o of api.foes()) if (o !== f && !o.dead && o.state === 'fight' && !o.los && o.type !== 'lind' && o.ch.pos.distanceTo(c.pos) < 15) api.know(o, P.ch.pos, o.hunt); } } }
    f.lostT = f.los ? 0 : f.lostT + dt; f.pain = Math.max(0, f.pain - dt * 45); f.cool -= dt; f.shT -= dt; f.steadyT -= dt; f.fooled -= dt; f.react -= dt; f.cd -= dt; c.shock = false; c.alert = true; f.path = null; f.burst = f.tell = 0; f.quiet = 0; return false;
  }
  function reset(f) { f.mode = null; f.ch.act = null; f.ch.crouch = 0; if (f.beam) f.beam.visible = f.dot.visible = false; if (f.flask) f.flask.visible = false; }
  const start = (f, mode, t, act) => { f.mode = mode; f.mt = t; f.mT = t; f.hit = false; f.ch.act = act ? { clip: act, t: 0 } : null; };
  const crouch = (c, to, dt) => { c.crouch += (to - c.crouch) * Math.min(1, dt * 6); };

  // ================ Halo ================
  function dose(f) { // taken, or breathed in
    if (f.dosed || f.dead) return; f.dosed = true; f.hp = Math.min(f.maxHp, f.hp + GANG.halo.heal); f.d = { ...f.d, speed: f.d.speed * (f.gang === 'tout' ? GANG.halo.speed : 1.3), rest: f.d.rest.map(v => v * 0.6) }; haloEyes(f.ch, true); near('hiss2', f.ch.pos, 0.8, 30); spray(f.ch.p[J.head], { x: 0, y: 0.6, z: 0 }, 14, '#ff3048', { speed: 1.4, size: 0.03, life: 0.7, g: -0.6 });
  }
  S.dose = dose;
  const seep = (f, dt) => { if (f.dosed && Math.random() < dt * 9) spray(f.ch.p[J.head], { x: 0, y: 0.7, z: 0 }, 1, '#ff3048', { speed: 0.5, size: 0.025, life: 0.6, g: -0.8 }); };

  const minds = {
    tout(f, dt) {
      const H = GANG.halo, c = f.ch; if (f.mode === 'take' && (f.stag > 0 || f.stun > 0)) f.tries = (f.tries || 0) + 1;
      if (!f.dosed && !(f.mode === 'take') && !(f.state === 'fight' && f.hp < f.maxHp * H.at && (f.tries || 0) < 2)) return false; // until then he is an ordinary bad shot
      if (ordinary(f, dt)) return false; const who = L.prey(f), p = who.pos; c.vel.set(0, 0, 0);
      if (!f.dosed) {
        if (f.mode !== 'take') { start(f, 'take', H.take, DRINK); near('gasp', c.pos, 0.7, 24); once('halo', 'He is taking Halo. Finish him first'); }
        f.mt -= dt; const t = c.act.t = 1 - f.mt / f.mT; if (t > 0.45 && !f.hit) { f.hit = true; near('vial', c.pos, 0.9, 30); } if (t > 0.6 && Math.random() < dt * 30) spray(c.p[J.head], { x: 0, y: 0.5, z: 0 }, 1, '#ff3048', { speed: 1, size: 0.03, life: 0.5 });
        c.vel.set(Math.sin(c.yaw), 0, Math.cos(c.yaw)).multiplyScalar(1.1); L.turn(c, L.toward(c, p), 6, dt); c.aimW += (0 - c.aimW) * Math.min(1, dt * 12); if (f.mt <= 0) { dose(f); reset(f); f.cd = 0.25; }
        L.settle(f, dt); c.animate(dt); return true;
      }
      // dosed: he runs in, circles, and empties the gun at everything
      if (!f.los && f.lostT > 0.5) { const k = f.known; if (!k || f.there) { reset(f); return false; } } const dist = Math.hypot(p.x - c.pos.x, p.z - c.pos.z), lvl = L.level(c, p); seep(f, dt);
      if (f.mode === 'butt') return club(f, dt, p, dist, lvl);
      f.weave = (f.weave ?? rand(0, 6)) + dt * 2.3; if (dist > H.near + 1.5 || !f.los) L.go(f, f.los ? p : f.known, f.d.speed, dt, 1.2); else { const s = Math.sin(f.weave) > 0 ? 1 : -1, x = (p.x - c.pos.x) / (dist || 1), z = (p.z - c.pos.z) / (dist || 1), k = clamp((dist - H.near) * 0.8, -1, 1); c.vel.set(-z * s + x * k, 0, x * s + z * k).normalize().multiplyScalar(f.d.speed * 0.75); f.way = null; }
      L.turn(c, f.los ? L.toward(c, p) : Math.atan2(-c.vel.x, -c.vel.z), 9, dt); c.aimW += (1 - c.aimW) * Math.min(1, dt * 10); if (f.los) L.aimAt(c, who.p[J.chest], dt); else c.aim.set(-Math.sin(c.yaw), 0, -Math.cos(c.yaw));
      if (dist < 1.5 && lvl && f.cd <= 0.5 && f.los) { start(f, 'butt', GANG.butt.time, BUTT); near('swing', c.pos, 0.8); }
      else if (f.los && f.cd <= 0 && f.react <= 0) { f.left ??= H.burst; if (f.cool <= 0) { f.cool = H.gap * rand(0.8, 1.4); tC.copy(who.p[J.chest]).sub(c.muzzle).normalize(); L.gunshot(f, tC, H.spread, f.d.dmg * rule.dmg.grunt, 'pistol'); if (--f.left <= 0) { f.left = H.burst + Math.floor(rand(-2, 3)); f.cd = rand(...H.rest); } } }
      c.hot = f.cd < 0.25; L.settle(f, dt); c.animate(dt); return true;
    },

    bouncer(f, dt) {
      const B = GANG.shield, C = GANG.bash, c = f.ch; f.press = Math.max(0, f.press - B.wear * dt); if (f.stag <= 0 && f.stun <= 0 && f.open) f.open = false;
      const mine = !ordinary(f, dt); if (!mine || !f.los && f.lostT > 1 && !f.escort) { f.shield = 0; if (mine) reset(f); if (f.state !== 'calm' && !(f.stag > 0) && !(f.stun > 0)) { hold(f, dt); f.shield = covers(f) ? 1 : 0; } f.rest = 9; return false; }
      const who = L.prey(f), p = who.pos, dist = Math.hypot(p.x - c.pos.x, p.z - c.pos.z), lvl = L.level(c, p), face = L.toward(c, p); c.vel.set(0, 0, 0); c.aimW += (0.4 - c.aimW) * Math.min(1, dt * 8); c.aim.set(-Math.sin(c.yaw), 0, -Math.cos(c.yaw)); f.mt = (f.mt || 0) - dt; seep(f, dt);
      if (who === P.ch && P.mode === 'slide' && dist < 1.3 && lvl && f.mode !== 'down') { once('slide', 'Legs from under him'); breakGuard(f, B.broken, tA.copy(c.pos).sub(p).setY(0).normalize()); c.animate(dt); return true; } // under the shield
      if (f.mode === 'wind') { c.act.t = 0.5 * (1 - f.mt / C.tell); L.turn(c, face, B.turn * 0.75, dt); if (f.mt <= 0) { f.mode = 'bash'; f.mt = C.time; near('shieldbash', c.pos, 1, 34); near('swing', c.pos, 1); } }
      else if (f.mode === 'bash') { c.act.t = 0.5 + 0.22 * (1 - Math.max(0, f.mt) / C.time); c.vel.set(-Math.sin(c.yaw), 0, -Math.cos(c.yaw)).multiplyScalar(C.speed); if (!f.hit && dist < C.reach && lvl && L.ahead(c, p) > 0.3 && who === P.ch) { if (L.strike(c.pos, C.dmg * rule.doc, C.push)) { f.hit = true; api.play('slam2', 0.5); G.shake = Math.max(G.shake, 0.35); api.rumble(1, 180); c.vel.set(0, 0, 0); f.mt = 0; } } if (dist < 0.9) c.vel.multiplyScalar(0.2); if (f.mt <= 0) { f.mode = f.hit ? 'back' : 'open'; f.mt = f.mT = f.hit ? 0.45 : C.miss; if (!f.hit && !f.tip) { f.tip = true; once('bash', 'He overreached. Now'); } } }
      else if (f.mode === 'open' || f.mode === 'back') { c.act.t = 0.72 + 0.28 * Math.min(1, (f.mT - f.mt) / 0.35); if (f.mt <= 0) { f.mode = 'come'; f.cd = rand(...C.rest); hold(f, dt); } }
      else {
        f.mode = 'come'; hold(f, dt); L.turn(c, face, B.turn * (f.dosed ? 1.4 : 1), dt); const boss = f.escort && !f.escort.dead ? f.escort.ch.pos : null;
        if (boss && dist > 3.4) { const l = Math.hypot(p.x - boss.x, p.z - boss.z) || 1, x = (p.x - boss.x) / l, z = (p.z - boss.z) / l, r = Math.min(2.3, l * 0.5); tD.set(boss.x + x * r - z * f.side * 0.75, boss.y, boss.z + z * r + x * f.side * 0.75); L.go(f, tD, B.jog, dt, 0.35); } // between his man and the gun
        else if (dist > 1.7 || !lvl) L.go(f, f.los || !f.known ? p : f.known, (dist > 8 ? B.jog : B.walk) * (f.dosed ? 1.35 : 1), dt, 1.2);
        if (dist < C.from && lvl && f.los && f.cd <= 0 && f.react <= 0 && L.ahead(c, p) > 0.8 && !L.held() && S.men.filter(o => o !== f && !o.dead && (o.mode === 'wind' || o.mode === 'bash')).length < 2) { start(f, 'wind', C.tell, BASH); near('growl', c.pos, 0.6, 20); }
      }
      f.shield = covers(f) ? 1 : 0; L.settle(f, dt, 0.36); c.animate(dt); return true;
    },

    spotter(f, dt) {
      const Z = GANG.laser, c = f.ch; if (ordinary(f, dt)) return false; const who = L.prey(f), p = who.pos, dist = c.pos.distanceTo(p);
      if (f.mode !== 'move' && f.lostT > 1.1 || dist > Z.far) { if (f.mode && f.known && !f.there && f.posts) { shift(f, true); } else { reset(f); f.rest = Math.max(f.rest, 1.2); return false; } } // he has lost them: search like the others
      f.mt = (f.mt || 0) - dt; c.vel.set(0, 0, 0); if (!f.mode) { start(f, 'sweep', Z.sweep * rand(1, 1.5)); f.off = (Math.random() < 0.5 ? -1 : 1) * rand(0.25, 0.45); }
      const chest = tC.copy(who.p[J.chest]), lock = Z.lock * (dist < Z.near ? 0.7 : 1); let show = 0, wide = 0.008;
      if (f.mode === 'move') { if (L.go(f, f.goal, f.d.speed, dt) || f.mt <= 0 || (f.lostWay || 0) > 1) { f.lostWay = 0; start(f, 'sweep', Z.sweep); f.off = (Math.random() < 0.5 ? -1 : 1) * 0.3; } else { L.turn(c, Math.atan2(-c.vel.x, -c.vel.z), 8, dt); c.aimW += (0 - c.aimW) * Math.min(1, dt * 9); c.aim.set(-Math.sin(c.yaw), 0, -Math.cos(c.yaw)); } }
      else if (f.mode === 'butt') return club(f, dt, p, Math.hypot(p.x - c.pos.x, p.z - c.pos.z), L.level(c, p));
      else {
        L.turn(c, L.toward(c, p), 7, dt); c.aimW += (1 - c.aimW) * Math.min(1, dt * 9); c.hot = true; const from = c.p[J.shR];
        if (dist < 1.6 && L.level(c, p) && f.mode !== 'bolt') { start(f, 'butt', GANG.butt.time, BUTT); f.beam.visible = f.dot.visible = false; near('swing', c.pos, 0.8); L.settle(f, dt); c.animate(dt); return true; }
        if (f.mode === 'sweep') { const k = Math.max(0, f.mt / f.mT); tA.copy(chest).sub(from).normalize().applyAxisAngle(UP, f.off * k); tA.y -= 0.12 * k; f.dir.lerp(tA.normalize(), Math.min(1, dt * 10)).normalize(); show = 0.16; if (f.mt <= 0 && f.los && !(f.react > 0)) { start(f, 'lock', lock); near('laser', c.pos, 1, 60); once('laser', 'Laser. Get behind something, or move when it brightens'); } }
        else if (f.mode === 'lock') {
          if (f.mt > Z.hold) { tA.copy(chest); const v = who.vel, k = clamp((1 - f.mt / lock) * 1.5, 0, 1), lead = (Z.hold + dist / Z.speed + 1 / 14) * k; /* the last part makes up for how slowly the beam follows */ tA.x += v.x * lead; tA.z += v.z * lead; f.dir.lerp(tA.sub(c.aimW > 0.9 ? c.muzzle : from).normalize(), 1 - Math.exp(-dt * 14)).normalize(); } // he aims at where they will be, so running straight on does not help
          const k = 1 - Math.max(0, f.mt) / lock; show = 0.22 + 0.6 * k * k + (f.mt < Z.hold ? 0.4 : 0); wide = 0.008 + 0.016 * k; if (f.lostT > 0.55) { start(f, 'sweep', 0.5); f.off = 0.12; }
          else if (f.mt <= 0) { L.gunshot(f, f.dir, 0.001, Z.dmg * rule.doc, 'marksman', Z.speed); muzzle(c.muzzle, f.dir, 2.4); f.flash = 0.13; start(f, 'bolt', Z.bolt); }
        } else if (f.mode === 'bolt') { if (f.mt <= 0) shift(f); }
        c.aim.lerp(f.dir, Math.min(1, dt * 20)).normalize();
      }
      L.settle(f, dt); c.animate(dt); f.flash = Math.max(0, (f.flash || 0) - dt); const on = show > 0 || f.flash > 0; f.beam.visible = f.dot.visible = on; if (on) laser(f, f.flash > 0 ? 1 : show, f.flash > 0 ? 0.05 * f.flash / 0.13 : wide); return true;
    },

    chemist(f, dt) {
      const Q = GANG.flask, c = f.ch; if (f.mode !== 'throw') { f.cd -= f.state === 'fight' ? dt : 0; f.rest = 9; const who = f.fooled > 0 ? L.prey(f) : P.ch; if (f.state !== 'fight' || f.stun > 0 || f.stag > 0 || f.react > 0 || f.panic || !who || f.cd > 0 || P.hp <= 0) return false;
        const k = f.los ? who.pos : f.known, d = k ? Math.hypot(k.x - c.pos.x, k.z - c.pos.z) : 99; if (d < Q.from || d > Q.to || Math.abs(k.y - c.pos.y) > 6 || !f.los && (f.quiet || 0) > 5 || S.clouds.length + flying.length >= Q.most || S.men.some(o => o !== f && o.mode === 'throw')) { f.cd = 0.5; return false; }
        start(f, 'throw', Q.wind, FLASK); near('vial', c.pos, 0.5, 20); }
      if (ordinary(f, dt)) return false; const who = L.prey(f), p = f.los ? who.pos : f.known || who.pos; f.mt -= dt; const t = c.act.t = 1 - Math.max(0, f.mt) / f.mT; c.vel.set(0, 0, 0); L.turn(c, L.toward(c, p), 6, dt); c.aimW += (0.3 - c.aimW) * Math.min(1, dt * 8); c.aim.set(-Math.sin(c.yaw), 0, -Math.cos(c.yaw)); L.settle(f, dt); c.animate(dt); seep(f, dt);
      if (!f.hit) { f.flask.visible = t > 0.1; f.flask.position.copy(c.p[J.haR]).addScaledVector(tA.copy(c.p[J.haR]).sub(c.p[J.elR]).normalize(), 0.11); if (t >= FLASK_OUT) { f.hit = true; f.flask.visible = false; lob(f.flask.position, p, f.los ? who.vel : null); near('swing', c.pos, 0.8); once('flask', 'The flask can be shot'); } }
      if (f.mt <= 0) { reset(f); f.cd = rand(...Q.rest) * (f.dosed ? 0.7 : 1); } return true;
    },
  };
  L.held = () => P.mode === 'exec' || !!P.chain;
  function club(f, dt, p, dist, lvl) { // up close: the gun itself
    const C = GANG.butt, c = f.ch; f.mt -= dt; const t = c.act.t = 1 - Math.max(0, f.mt) / f.mT; c.vel.set(0, 0, 0); L.turn(c, L.toward(c, p), t < 0.45 ? 7 : 1.5, dt); if (t > 0.45 && t < 0.6) c.vel.set(-Math.sin(c.yaw), 0, -Math.cos(c.yaw)).multiplyScalar(dist > 1 ? 3 : 0);
    if (!f.hit && t > 0.56) { f.hit = true; if (dist < C.reach && lvl && L.ahead(c, p) > 0.4 && L.prey(f) === P.ch && L.strike(c.pos, C.dmg * rule.doc, f.gang === 'spotter' ? 6 : 0)) api.play('elbow', 1); } c.aimW += (0 - c.aimW) * Math.min(1, dt * 10); if (f.mt <= 0) { reset(f); f.cd = 0.9; if (f.gang === 'spotter') shift(f); } L.settle(f, dt); c.animate(dt); return true;
  }

  // ================ the shield ================
  function hold(f, dt) { const c = f.ch; if (c.act?.clip !== GUARD) c.act = { clip: GUARD, t: 0 }; c.act.t = (c.act.t + dt * 0.45) % 1; crouch(c, 0, dt); }
  const up = f => f.stag <= 0 && f.stun <= 0 && f.state !== 'calm' && f.mode !== 'open' && !f.exec, covers = f => up(f) && L.ahead(f.ch, P.ch.pos) > 0.25;
  function guarded(f, dmg, head, dir, pt, src) {
    const c = f.ch, front = dir.x * Math.sin(c.yaw) + dir.z * Math.cos(c.yaw) > 0.3; f.shield = 0; if (src === 'execute') return; // the game sees no shield, and does what it does to anyone
    if (!up(f) || !front) return; const clean = tA.copy(pt).addScaledVector(dir, -0.4);
    if (!src && pt.y - c.pos.y < GANG.shield.foot && !(f.footT > G.time)) { f.footT = G.time + 4; f.mode = 'open'; f.mt = f.mT = 1; f.ch.act = { clip: BASH, t: 0.86 }; once('feet', 'His feet show under the shield'); return; }
    f.press += src === 'melee' ? dmg * 1.2 : dmg; hitMark('block'); spray(clean, tB.copy(dir).multiplyScalar(-0.7), src === 'melee' ? 5 : 7, '#ffd9a0', { speed: 4.5, spread: 0.6, size: 0.022, life: 0.28 }); if (G.time - (f.rang || -1) > 0.05) { f.rang = G.time; near('shieldhit', c.pos, 0.9, 40); } (f.kb ||= new V()).addScaledVector(tB.copy(dir).setY(0), src === 'melee' ? 1.2 : 0.35).clampLength(0, 3);
    once('shield', 'His shield stops everything from the front');
    if (src === 'blast' || !src && dmg >= 95 || f.press > GANG.shield.press) { breakGuard(f, GANG.shield.broken, tB.copy(dir).setY(0).normalize()); if (src === 'blast') return dmg * 0.5; }
    return false;
  }
  function breakGuard(f, T, dir) { // open to anything for a moment, the knife too
    const c = f.ch, d = dir.clone(); f.press = 0; f.shield = 0; f.open = true; reset(f); f.mode = 'down'; f.stag = T; f.cd = 1.2; c.flinch = { dir: d, kind: 2, dur: T }; f.kb = d.clone().multiplyScalar(3.4); near('shieldhit', c.pos, 1.3, 40); near('land', c.pos, 1.1, 30); ring(c.pos, 1.3, '#ffd27a'); G.stop = Math.max(G.stop, 0.06); G.shake = Math.max(G.shake, 0.22); once('guard', 'Guard broken');
  }
  function hang(f) { // the shield sits on the left hand, facing the way the arm pushes it
    const c = f.ch, h = c.p[J.haL], m = f.shieldM; tA.set(-Math.sin(c.yaw), 0, -Math.cos(c.yaw)); if (c.act) tB.copy(tA); else tB.copy(h).sub(c.p[J.chest]).setY(0).normalize().lerp(tA, 0.5).normalize(); m.position.copy(h).addScaledVector(tB, c.act ? 0.07 : 0.13); if (c.act?.clip === GUARD) m.position.addScaledVector(tC.set(Math.cos(c.yaw), 0, -Math.sin(c.yaw)), 0.13); /* square in front of him */ m.position.y += f.mode === 'open' ? -0.14 : -0.12; m.rotation.set(c.act?.clip === GUARD ? 0.05 : 0.14, Math.atan2(-tB.x, -tB.z), 0, 'YXZ'); m.position.y = Math.max(m.position.y, c.pos.y + 0.56 * f.shieldM.scale.y);
  }

  // ================ the laser ================
  function laser(f, k, w) {
    const c = f.ch, from = c.muzzle, h = raycast(from, f.dir, 60, { glass: true }); let l = h ? h.t : 60; const e = P.ch.hitTest(from, tA.copy(from).addScaledVector(f.dir, l)); if (e) l *= e.s; f.beam.position.copy(from); f.beam.lookAt(tA.copy(from).sub(f.dir)); f.beam.scale.set(w, w, l); f.beam.material.opacity = Math.min(1, k); f.beam.material.color.set(f.flash > 0 ? '#ffd0c8' : '#ff2030'); f.dot.position.copy(from).addScaledVector(f.dir, l - 0.03); f.dot.scale.setScalar(0.1 + 0.3 * k); f.dot.material.opacity = Math.min(1, 0.4 + k);
  }
  function shift(f, hunt) { // never the same place twice
    let g = null; if (f.posts) { for (let i = 0; i < f.posts.length; i++) { const q = f.posts[++f.postN % f.posts.length]; if (Math.hypot(q[0] - f.ch.pos.x, q[2] - f.ch.pos.z, q[1] - f.ch.pos.y) < 1.5) continue; tA.set(q[0], q[1] + 1.5, q[2]); if (!g || clearLine(tA, P.ch.p[J.chest], {})) { g = (g || new V()).set(q[0], q[1], q[2]); if (clearLine(tA, P.ch.p[J.chest], {})) break; } } } else { const q = L.vantage(f.ch, 9, 30); if (q) g = q.clone(); }
    if (!g) { start(f, 'sweep', 0.9); f.off = 0.3; return; } start(f, 'move', hunt ? 7 : 5); f.goal = g; f.way = null; f.beam.visible = f.dot.visible = false;
  }

  // ================ flasks and clouds ================
  function offLine(q, p, d) { const t = Math.max(-2, Math.min(2, tB.copy(q).sub(p).dot(d))); return tB.addScaledVector(d, -t).length(); }
  function lob(from, to, vel) { const T = clamp(from.distanceTo(to) / 11, 0.6, 1.25), g = new V(to.x, to.y + 0.1, to.z); if (vel) g.addScaledVector(vel, T * 0.55); const m = new THREE.Mesh(K.flask, flaskM); m.position.copy(from); m.add(softDot('#ff2a3c', 0.5, 0.7)); scene.add(m); flying.push({ m, p: m.position, v: new V((g.x - from.x) / T, (g.y - from.y) / T + 4.9 * T, (g.z - from.z) / T), t: 0 }); }
  function shatter(f) { // in his own hand
    const p = f.flask.position.clone(); f.flask.visible = false; f.hit = true; reset(f); f.mode = null; f.cd = 3; cloud(p); f.stag = 1.3; f.ch.flinch = { dir: tC.copy(f.ch.pos).sub(P.ch.pos).setY(0).normalize().clone(), kind: 0, dur: 1.2 }; f.burn = GANG.flask.shot; hitMark('head');
  }
  function cloud(p) {
    near('vial', p, 1.2, 40); near('sizzle', p, 0.6, 24); const y = groundAt(p.x, p.z, p.y + 0.2), at = new V(p.x, y > -5 ? y : p.y, p.z), g = new THREE.Group(); spray(p, UP, 22, '#ff3048', { speed: 4, spread: 0.9, size: 0.035, life: 0.5 }); spray(p, UP, 10, '#ffd9dd', { speed: 4.5, spread: 0.9, size: 0.02, life: 0.4 }); ring(at, GANG.flask.cloud, '#ff3048');
    const puffs = []; for (let i = 0; i < 11; i++) { const s = new THREE.Sprite(cloudM[i % 2]), a = i * 2.4, r = GANG.flask.cloud * 0.72 * Math.sqrt(i / 11); s.userData = { x: Math.cos(a) * r, y: 0.35 + (i * 0.37) % 1.3, z: Math.sin(a) * r, s: rand(1.7, 2.7), a }; s.renderOrder = 3; puffs.push(s); g.add(s); } g.position.copy(at); scene.add(g);
    const l = { p: at.clone().setY(at.y + 0.9), r: 5, c: RED, k: 0 }; dyn.push(l); S.clouds.push({ g, puffs, p: at, l, t: 0, tick: 0.25, tickG: 0.6 });
  }
  function endCloud(c) { c.g.removeFromParent(); const i = dyn.indexOf(c.l); if (i >= 0) dyn.splice(i, 1); }
  const within = (c, p) => Math.hypot(p.x - c.p.x, p.z - c.p.z) < GANG.flask.cloud * 0.95 && p.y > c.p.y - 0.6 && p.y < c.p.y + 1.7;
  let sheet = null; function fog(k) { // the edge of the picture goes red and soft
    if (!sheet) { if (k <= 0) return; sheet = document.createElement('div'); sheet.style.cssText = 'position:fixed;inset:0;pointer-events:none;background:radial-gradient(ellipse at center,rgba(150,8,32,0) 22%,rgba(130,4,26,.5) 100%);backdrop-filter:blur(2px)'; document.getElementById('view').after(sheet); } sheet.style.opacity = k.toFixed(2); sheet.hidden = k <= 0.01;
  }

  // ================ every frame, after the enemies have moved ================
  S.step = dt => {
    for (const f of S.men) {
      if (f.dead) continue; const c = f.ch; if (f.exec) { if (f.beam) f.beam.visible = f.dot.visible = false; if (f.flask) f.flask.visible = false; f.mode = f.mode === 'throw' ? null : f.mode; c.act = null; } if (f.shieldM) { if (f.exec || f.stun > 0) f.shield = 0; hang(f); }
      if (f.burn) { const d = f.burn; f.burn = 0; f.hp = Math.max(1, f.hp - d); }
      if (f.beam?.visible && (f.stag > 0 || f.stun > 0 || f.state === 'calm')) f.beam.visible = f.dot.visible = false; if (f.flask?.visible && f.mode !== 'throw') f.flask.visible = false;
    }
    { // did that shot go through a flask? By the line of the crosshair, since a flask is too small to be solid
      const s = P.ch.sinceShot ?? 9, fired = s < shotAt; shotAt = s; if (fired) { api.cam.getWorldDirection(tC); const o = api.cam.position; for (const f of S.men) if (!f.dead && f.flask?.visible && tB.copy(f.flask.position).sub(o).dot(tC) > 0 && offLineFar(f.flask.position, o, tC) < 0.2 && clearLine(P.ch.muzzle, f.flask.position, {})) shatter(f); for (const q of flying) if (offLineFar(q.p, o, tC) < 0.3 && clearLine(P.ch.muzzle, q.p, {})) q.pop = true; } }
    for (let i = flying.length - 1; i >= 0; i--) { const q = flying[i]; q.t += dt; q.v.y -= 9.8 * dt; const l = q.v.length() * dt, h = l > 0 && raycast(q.p, tA.copy(q.v).normalize(), l + 0.05, { glass: true }); if (h) q.p.addScaledVector(tA, Math.max(0, h.t - 0.08)); else q.p.addScaledVector(q.v, dt); q.m.rotation.x += dt * 9; if (Math.random() < dt * 40) spray(q.p, { x: 0, y: 0, z: 0 }, 1, '#ff3048', { speed: 0.4, size: 0.03, life: 0.4, g: 1 }); if (h || q.pop || q.t > 4 || q.p.y < -2) { q.m.removeFromParent(); flying.splice(i, 1); if (q.pop) { hitMark('head'); near('vial', q.p, 1.2, 40); spray(q.p, UP, 26, '#ff3048', { speed: 4, spread: 1, size: 0.035, life: 0.6 }); } else cloud(q.p); } }
    let inside = false; for (let i = S.clouds.length - 1; i >= 0; i--) {
      const c = S.clouds[i], T = GANG.flask.time; c.t += dt; const k = Math.min(1, c.t * 3) * Math.min(1, (T - c.t) / 1.2); if (c.t >= T) { endCloud(c); S.clouds.splice(i, 1); continue; }
      for (const s of c.puffs) { const u = s.userData, q = c.t * 0.5 + u.a; s.position.set(u.x + Math.sin(q) * 0.25, u.y + Math.sin(q * 1.7) * 0.15, u.z + Math.cos(q) * 0.25); s.scale.setScalar(Math.max(0.01, u.s * k)); } c.l.k = 0.8 * k;
      if (c.t > 0.35 && within(c, P.ch.pos) && P.hp > 0) { inside = true; if ((c.tick -= dt) <= 0) { c.tick = GANG.flask.tick; if (!P.exec) api.hurtMe(GANG.flask.dmg * rule.blast, c.p); } }
      if ((c.tickG -= dt) <= 0) { c.tickG = 0.5; for (const f of S.men) if (!f.dead && !f.dosed && f.gang !== 'chemist' && f.state !== 'calm' && within(c, f.ch.pos)) dose(f); }
    }
    haze += ((inside ? 1 : 0) - haze) * Math.min(1, dt * (inside ? 6 : 1.6)); fog(haze < 0.02 ? 0 : haze);
    for (const l of loose) if (l.t < 3) { l.t += dt; l.v.y -= 12 * dt; l.m.position.addScaledVector(l.v, dt); const g = groundAt(l.m.position.x, l.m.position.z, l.m.position.y + 0.4), k = Math.min(1, l.t * 1.8); l.m.rotation.x = 0.1 + (Math.PI / 2 - 0.1) * k * k; const low = g + 0.05 + 0.5 * Math.cos(l.m.rotation.x); if (l.m.position.y < low) { l.m.position.y = low; if (l.v.y < -2) near('plink', l.m.position, 1); l.v.set(l.v.x * 0.5, 0, l.v.z * 0.5); } }
  };
  const offLineFar = (q, o, d) => { const t = tB.copy(q).sub(o).dot(d); return t < 0 ? 9 : tB.addScaledVector(d, -t).length(); };
  return S;
}
