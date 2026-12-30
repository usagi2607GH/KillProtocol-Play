// Seraphine, the voice of Vesper: boss 2, in the drained basin. Lindqvist made her on purpose and she kept her mind. She is not cruel, she is starving, and she does as she is told.
//   1 the hunt   she keeps to the dark under the deck, comes out of it in one long glide, and sings thralls up from the floor
//   2 the mist   red mist fills the basin and there are many of her, going round Cass in a waltz. Only one of them sings, and only that one bleeds
//   3 the hunger the song is gone. She runs on all fours, and the light no longer frightens her
// The six old sun lamps are the answer to all three: enough ultraviolet holds her still, open to the blade. She will break a lamp that Cass hides in.
// Every attack has a warning before it and can be dodged. While M.film runs she only stands there; the films are in lastcall.js.
import * as THREE from 'three';
import { raycast, clearLine, cellAt, isOpen, cellPos, nearestOpen, groundAt, pushOut } from './physics.js';
import { J } from './character.js';
import { dyn, lambert } from './mood.js';
import { rule } from './tier.js';
import { say } from './ui.js';
import { faceTo, pose, act, dodging, settle, lookOf } from './brood.js';
import { BROOD_STYLES, SING, SWEEP, GLIDE, CURTAIN, SHRIEK, SCALD, RIP, GALLOP, POUNCE, SPRAWL, SLEEPS } from './broodclips.js';
const V = THREE.Vector3, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), rand = (a, b) => a + Math.random() * (b - a), any = l => l[Math.floor(Math.random() * l.length)];

// ---- tuning. Lists of three go by phase. Seconds, metres and points of health ----
export const SERAPH = {
  hp: 4600, k: 1.05, breaks: [0.66, 0.33], // her health, her size, and where one phase ends and the next begins
  armor: [0.6, 0.65, 0.7], lit: 1.5, held: 1.15, // the share of the damage that gets through in the dark, in ultraviolet, and while she is held
  uv: { need: [0.85, 0.85, 1.1], lamp: 2.1, hand: 0.9, fade: 0.3, hold: 3.3, brace: [5, 5.5, 4.5] }, // how much light holds her, how fast a sun lamp and a lamp in the hand or a flare fill that up, how fast it fades, how long she is held, and how long before it can happen again
  dash: { tell: [0.56, 0.52, 0.44], speed: 16, reach: 1.1, dmg: [24, 22, 26], over: 3.5, max: 13, rest: [0.6, 0.95, 0.5], again: 0.42 }, // again: the warning before a second one straight after the first
  sweep: { from: 2.7, reach: 2.25, dur: [0.7, 0.7, 0.54], dmg: [18, 18, 17], n: [2, 2, 3] }, // the nails land half way through dur
  leap: { from: 4, to: 11, tell: 0.52, air: 0.4, reach: 2.5, dmg: 24, rest: 0.65 },
  song: { every: [12, 16], dur: 3.4, stop: 220, raise: 2, most: 4 }, // stop: the damage that breaks it off. raise: how many get up, and the most there can be
  reel: 1.7, // how long she is out of breath when the song is broken, or when she has been picked out among the others
  rest: [[1, 1.9], [1.5, 2.3], [0.45, 0.9]], walk: 4.6, run: 8.3,
  mist: { n: 5, ring: 7, turn: 0.32, dmg: 16, find: 240, refill: 5.5, fresh: 17 }, // the others: how many, how far out they walk and how fast they go round, what one of them costs, the damage that singles her out, and how long until there are new ones
  scream: { every: [15, 21], tell: 1.05, stop: 200, reach: 11, lock: 4, dmg: 6 }, // the third phase: locks the skills, like a siren's
  lamp: { r: 4.7, on: 6.5, wait: [14, 13, 11], lean: 2.3, tell: 1.05, stop: 170, keep: 2 }, // on and recharging, how long Cass can stand in the light before she does something about it, the warning before a lamp breaks, the damage that saves it, and how many never break
};
const LINES = {
  one: ['I can hear your heart. It keeps time.', 'You came down alone. So did I.', 'Stay out of the light. Please.', 'He told me to sing, so I sing.'], song: ['Get up, all of you. One more song.', 'They know this one. They always get up.'],
  two: ['Which one did you pay to see?', 'I was on every wall in this city.', 'Dance with me. Nobody dances any more.'], lamp: ['No light. No more light.', 'You are hiding from me.'],
  three: ['I can\'t find the tune.', 'I\'m hungry. I\'m so hungry.', 'Why won\'t you hold still?'], held: ['It burns. It burns like the stage.', 'I remember that light.'],
};

export function makeSeraph(api, M, { BASIN, SUNLAMPS }) {
  const { G, P, scene, uv, near, ring, spray, play, rumble } = api, B = () => M.brood, D = SERAPH, tA = new V(), tB = new V(), tC = new V(), mid = (BASIN.z0 + BASIN.z1) / 2;
  api.FOE.seraph = { hp: D.hp, gun: null, speed: D.walk, bare: true, k: D.k, tough: true, noExec: true }; api.FOE.shade = { hp: 1, gun: null, speed: D.walk, bare: true, k: D.k, noExec: true };
  let f = null, shades = [], ph = 0, now = 0, beat = 0, angle = 0, fresh = 0, refill = 0, songT = 0, screamT = 0, leapT = 0, lean = 0, leanN = 0, talkT = 0, usedLamp = false, ended = 0, began = 0, note = 0;
  const S = { over: false, lamps: [] }, by = l => l[ph], live = () => !!f && !f.dead, home = (c, p = P.ch.pos) => Math.atan2(c.pos.x - p.x, c.pos.z - p.z), sound = (n, c, v = 1, r = 50) => near(n, c.pos, v, r);
  const talk = (kind, sure = false) => { if (!sure && talkT > 0 || M.film) return; talkT = rand(11, 17); say('Seraphine', any(LINES[kind]), 3); };
  const prey = () => { const e = f.fooled > 0 && api.echo?.(); return e ? e.pos : P.ch.pos; }; // the decoy fools her too, for a moment
  const go = (o, mode, t = 0) => { const b = o.b; b.mode = mode; b.t = b.t0 = t; b.done = false; b.hurt = 0; }, bare = o => { o.ch.pose = null; o.ch.act = null; }, prog = b => clamp(1 - b.t / (b.t0 || 1), 0, 1);

  // ================ the lamps ================
  const postG = new THREE.CylinderGeometry(0.05, 0.07, 2.5, 8), baseG = new THREE.CylinderGeometry(0.36, 0.42, 0.16, 12), hoodG = new THREE.CylinderGeometry(0.2, 0.5, 0.3, 12, 1, true), tubeG = new THREE.TorusGeometry(0.3, 0.045, 6, 18), boxG = new THREE.BoxGeometry(0.22, 0.32, 0.14), bulbG = new THREE.BoxGeometry(0.08, 0.08, 0.05), discG = new THREE.CircleGeometry(1, 40), coneG = new THREE.CylinderGeometry(0.4, D.lamp.r * 0.82, 2.3, 28, 1, true);
  tubeG.rotateX(Math.PI / 2); discG.rotateX(-Math.PI / 2); const steel = lambert({ color: '#8d9a97' }), dark = lambert({ color: '#2c3634', side: THREE.DoubleSide }), VIOLET = new THREE.Color('#7b4dff');
  function putLamps(broken = []) {
    dropLamps(); S.lamps = SUNLAMPS.map(([x, z], i) => {
      const g = new THREE.Group(), tube = new THREE.Mesh(tubeG, new THREE.MeshBasicMaterial({ color: '#241d33' })), bulb = new THREE.Mesh(bulbG, new THREE.MeshBasicMaterial({ color: '#ffb347' })), add = (q, m, y, px = 0, pz = 0) => { const o = m.isMesh ? m : new THREE.Mesh(q, m); o.position.set(px, y, pz); o.castShadow = !m.isMesh; g.add(o); return o; }, side = x < 0 ? 1 : -1;
      add(baseG, steel, 0.08); add(postG, steel, 1.35); const hood = add(hoodG, dark, 2.62); add(null, tube, 2.52); add(boxG, dark, 1.05, side * 0.1); add(null, bulb, 1.13, side * 0.22);
      const glow = o => new THREE.MeshBasicMaterial({ color: '#6a3cff', transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), disc = new THREE.Mesh(discG, glow(0.2)), cone = new THREE.Mesh(coneG, glow(0.05)); disc.scale.setScalar(D.lamp.r * 0.82); disc.position.y = 0.035; cone.position.y = 1.35; disc.visible = cone.visible = false; disc.renderOrder = cone.renderOrder = 3; g.add(disc, cone); g.position.set(x, BASIN.y, z); scene.add(g);
      const l = { i, x, z, g, tube, bulb, disc, cone, hood, on: 0, wait: 0, broken: !!broken[i], uv: { p: new V(x, BASIN.y + 2.2, z), r: D.lamp.r, k: 1.3, on: false }, dyn: { p: new V(x, BASIN.y + 2.4, z), r: 8.5, c: VIOLET, k: 0 } }; uv.lamps.push(l.uv); if (l.broken) wreck(l); return l;
    });
  }
  const halo = { p: new V(), r: 5, c: new THREE.Color('#ff3b4a'), k: 0 }; // a little red round her, so that she can be read in the dark. Not in the mist: there it would give her away
  function dropLamps() { const h = dyn.indexOf(halo); if (h >= 0) dyn.splice(h, 1); for (const l of S.lamps) { l.g.removeFromParent(); for (const m of [l.tube, l.bulb, l.disc, l.cone]) m.material.dispose(); let i = uv.lamps.indexOf(l.uv); if (i >= 0) uv.lamps.splice(i, 1); i = dyn.indexOf(l.dyn); if (i >= 0) dyn.splice(i, 1); } S.lamps = []; }
  const wreck = l => { l.broken = true; l.on = 0; l.hood.rotation.z = 0.5; l.hood.position.set(0.16, 2.5, 0); l.tube.visible = false; l.bulb.material.color.set('#1a1512'); };
  S.throwLamp = i => { const l = S.lamps[i]; if (!l || l.broken || l.on > 0 || l.wait > 0) return false; l.on = D.lamp.on; lean = 0; usedLamp = true; near('uvon', l.uv.p, 1.2, 60); near('uvhum', l.uv.p, 0.8, 40); spray(l.uv.p, { x: 0, y: -1, z: 0 }, 14, '#d9c6ff', { speed: 2.4, spread: 0.8, size: 0.03, life: 0.5 }); G.shake = Math.max(G.shake, 0.08); rumble(0.4, 120); return true; };
  function lampStep(dt) {
    const me = P.ch.pos; for (const l of S.lamps) {
      if (l.on > 0) { l.on -= dt; if (l.on <= 0) { l.on = 0; l.wait = by(D.lamp.wait); near('off', l.uv.p, 0.8, 30); } } else if (l.wait > 0 && (l.wait -= dt) <= 0 && !l.broken) near('tick', l.uv.p, 0.8, 24);
      const on = l.on > 0, dim = on && l.on < 1.2 ? 0.45 + 0.55 * +(Math.sin(l.on * 41) > 0) : on ? 1 : 0; l.uv.on = on; l.uv.k = 1.3 * (dim ? Math.max(dim, 0.7) : 0); l.dyn.k = 2 * dim; const at = dyn.indexOf(l.dyn); if (on && at < 0) dyn.push(l.dyn); else if (!on && at >= 0) dyn.splice(at, 1);
      l.disc.visible = l.cone.visible = on; l.disc.material.opacity = 0.17 * dim; l.cone.material.opacity = 0.06 * dim; if (!l.broken) { l.tube.material.color.set(on ? dim > 0.6 ? '#e6d8ff' : '#6a4bd0' : '#241d33'); l.bulb.material.color.set(on ? '#b48cff' : l.wait > 0 ? now % 1 < 0.5 ? '#5a1a14' : '#2a0f0c' : '#ffc45a'); } // amber: ready
      for (const c of [P.ch, f?.ch]) if (c && Math.abs(c.pos.y - BASIN.y) < 1.5) { const x = c.pos.x - l.x, z = c.pos.z - l.z, d = Math.hypot(x, z); if (d < 0.42 && d > 0.001) { c.pos.x = l.x + x / d * 0.42; c.pos.z = l.z + z / d * 0.42; } }
      if (!M.near && P.hp > 0 && !on && !l.broken && l.wait <= 0 && live() && Math.hypot(me.x - l.x, me.z - l.z) < 2.2 && Math.abs(me.y - BASIN.y) < 1.2) { const i = l.i; M.near = { t: 'Turn on the sun lamp', go: () => S.throwLamp(i) }; }
    }
  }
  const lampOver = p => S.lamps.find(l => l.on > 0 && Math.hypot(l.x - p.x, l.z - p.z) < D.lamp.r * 0.82 && Math.abs(p.y - BASIN.y) < 2);

  // ================ coming and going ================
  function make(type, x, z, y, yaw) {
    const o = api.spawn(type, x, z, 0, null, true, yaw, y, { look: lookOf('seraph') }), c = o.ch; c.a.style = BROOD_STYLES.seraph; o.voice = { hurt: 'seraphcry', rate: 1.12, gap: 4, vol: 0.6 }; o.turned = true; o.uv = 0; o.noExec = true; c.steady = true;
    o.b = { kind: type, mode: 'stalk', t: 0, t0: 0, done: false, hurt: 0, think: 0, see: false, clear: false, lost: 0, known: new V().copy(P.ch.pos), way: null, wayT: 0, stuck: 0, want: 0, go: new V(), dir: new V(), from: new V(), to: new V(), goal: null, goalT: 0, brave: 0, step: 0, skip: 0, cool: 1.5, n: 0, hand: 0, burn: 0, brace: 0, glow: 0.8, gait: Math.random(), slot: 0, flat: 9, dx: 0, dy: 0, dz: 0 }; return o;
  }
  function body(x, z, y, yaw) { f = make('seraph', x, z, y, yaw); f.floor = Math.max(1, D.hp * D.breaks[0]); f.brain = dt => brain(dt); f.onHurt = onHurt; f.b.sleep = null; return f; }
  // The basin is dark, but she, the thralls and the edge of the pool can always be made out: 0 the hunt, 1 the mist, 2 the hunger
  const MOOD = [{ amb: 0.42, gain: 2.2, rim: { c: '#9fd8d0', k: 0.55 }, view: { fog: '#0f1a1c', near: 9, far: 56, sky: '#d5e6e2', gnd: '#5f6a70', hemi: 1.95, sun: 0.6 } }, { amb: 0.44, gain: 2, rim: { c: '#ff9aa6', k: 0.8 }, view: { fog: '#4a1019', near: 2.5, far: 24, sky: '#d0707a', gnd: '#5a2028', hemi: 1.9 } }, { amb: 0.46, gain: 2.1, rim: { c: '#ff8f8f', k: 0.9 }, view: { fog: '#2a0d13', near: 9, far: 50, sky: '#e09a9c', gnd: '#5c2c32', hemi: 2.1, sun: 0.6 } }];
  const mood = n => { const l = MOOD[n]; M.amb = l?.amb; M.gain = l?.gain; M.rim = l?.rim; M.view = l?.view ?? null; };
  S.pose = () => { S.clear(); putLamps(); body(0, -52, BASIN.y, Math.PI); f.b.mode = 'stage'; };
  S.start = (from, snap) => {
    if (!f || f.dead || snap) { S.clear(); putLamps(snap?.lamps); body(from?.[0] ?? 0, from?.[2] ?? -52, from?.[1] ?? BASIN.y, Math.PI); }
    ph = snap?.phase || 0; f.hp = snap ? Math.min(f.maxHp, snap.hp) : f.maxHp; f.floor = ph < 2 ? f.maxHp * D.breaks[ph] : 1; S.over = false; ended = 0; began = 0; talkT = 5; songT = rand(7, 10); screamT = 9; leapT = 2; lean = leanN = 0; usedLamp = false; f.state = 'fight'; f.b.cool = 1.4; B().tokens = 1; bare(f);
    if (ph === 1) waltz(); else if (ph === 2) hunger(); else { mood(0); go(f, 'stalk'); f.b.goal = null; }
  };
  S.load = snap => S.start(null, snap && snap.hp > 1 ? snap : { phase: 0, hp: D.hp, lamps: [] });
  S.snap = () => live() ? { phase: ph, hp: Math.round(f.hp), lamps: S.lamps.map(l => +l.broken) } : null;
  S.clear = () => { for (const o of [f, ...shades]) if (o) { o.ch.remove(); } const mine = new Set([f, ...shades]); if (f) api.setFoes(api.foes().filter(o => !mine.has(o))); f = null; shades = []; ph = 0; dropLamps(); mood(-1); S.over = false; if (B()) B().tokens = null; };
  S.bar = () => !f ? null : { name: 'Seraphine', hp: f.hp <= 1 ? 0 : f.hp, maxHp: f.maxHp, shield: 0, stun: f.open ? clamp(f.b.t / D.uv.hold, 0, 1) : clamp(f.b.burn / by(D.uv.need), 0, 1), open: !!f.open };
  S.at = () => f ? [f.ch.pos.x, f.ch.pos.y + 0.95, f.ch.pos.z] : [0, 0.95, mid]; S.phase = () => ph; S.foe = () => f; S.shades = () => shades;

  // ================ being hurt ================
  function onHurt(dmg, head, dir, pt, src) {
    const b = f.b, c = f.ch; if (f.dead || M.film || ['mist', 'gather', 'turn', 'dying', 'stage'].includes(b.mode)) { if (b.mode === 'turn') api.hitMark('block'); return false; }
    b.lost = 0; if (src === 'execute') { f.hp = Math.max(f.floor, f.hp - rule.exec); api.hitMark('head'); play('kill'); G.shake = Math.max(G.shake, 0.35); f.open = false; f.exec = null; c.victim = null; c.flinch = { dir: tC.copy(dir).setY(0).normalize().clone(), kind: 2, dur: 0.9 }; b.brace = by(D.uv.brace); b.burn = 0; b.slain = true; sound('seraphcry', c, 1.2, 60); go(f, 'reel', 0.55); return false; }
    b.hurt += dmg; f.fooled = 0; const k = f.open ? D.held : f.uv > 0.3 ? D.lit : by(D.armor) * rule.armor;
    if (b.mode === 'sing' && b.hurt >= D.song.stop) { spent('She lost the song'); talk('held'); } else if (b.mode === 'spite' && !b.done && b.hurt >= D.lamp.stop) { spent(''); lean = 0; } else if (b.mode === 'scream' && !b.done && b.hurt >= D.scream.stop) spent('');
    else if (ph === 1 && shades.some(up) && (b.found = (b.found || 0) + dmg) >= D.mist.find && !f.open && b.mode !== 'dash') { b.found = 0; spent('That was her'); } return dmg * k;
  }
  function spent(text) { bare(f); scatter(); if (text) api.toast(text); const c = f.ch; c.flinch = { dir: tC.copy(c.pos).sub(P.ch.pos).setY(0).normalize().clone(), kind: 2, dur: 0.8 }; sound('seraphcry', c, 0.9); ring(c.pos, 1.2, '#ffd27a'); go(f, 'reel', D.reel); }
  function hold() { // enough light: she cannot go to mist and cannot strike. This is the time for the blade
    const b = f.b, c = f.ch; bare(f); scatter(); b.burn = 0; f.open = true; f.noExec = false; settle(c, 1); go(f, 'held', D.uv.hold); P.charge = Math.min(100, P.charge + rule.knee); sound('seraphcry', c, 1.2, 60); near('sizzle', c.pos, 1.2, 40); ring(c.pos, 1.6, '#c9a8ff'); G.stop = Math.max(G.stop, 0.07); G.shake = Math.max(G.shake, 0.28); rumble(0.8, 160); talk('held');
  }
  function light(dt) { // how much of it she has had
    const b = f.b, L = D.uv, c = f.ch; b.brace -= dt; if (f.uv > 0.3) { if (Math.random() < dt * 26) spray(c.p[any([J.chest, J.head, J.haL, J.haR, J.pel])], { x: 0, y: 1, z: 0 }, 1, Math.random() < 0.6 ? '#4a4248' : '#cdb2ff', { speed: 1.2, size: 0.055, life: 0.8, g: -1.3 }); if ((b.hiss = (b.hiss || 0) - dt) < 0) { b.hiss = 1; near('sizzle', c.pos, 0.7, 26); } if (b.brace <= 0) b.burn += dt * f.uv * (lampOver(c.pos) ? L.lamp : L.hand); } else b.burn = Math.max(0, b.burn - dt * L.fade);
    if (b.burn >= by(L.need) && !['held', 'mist', 'gather', 'turn', 'dying'].includes(b.mode)) { hold(); return true; } return false;
  }

  // ================ places ================
  const DARK = []; for (const s of [-1, 1]) for (let z = BASIN.z0 - 3; z > BASIN.z1; z -= 4) DARK.push([s * (BASIN.x + 2.7), z]);
  function spot(min, max, out = new V(), sight = true) { // somewhere to stand round Cass, on the floor Cass is on
    const me = P.ch.pos; for (let i = 0; i < 26; i++) { const a = rand(0, 6.283), r = rand(min, max) * (i > 16 ? 0.6 : 1), x = me.x + Math.sin(a) * r, z = me.z + Math.cos(a) * r, n = cellAt(x, z, me.y); if (!isOpen(n)) continue; const q = cellPos(n); if (Math.abs(q.y - me.y) > 0.7 || lampOver(q) || sight && !clearLine(P.ch.p[J.chest], tA.set(q.x, q.y + 1.2, q.z), { glass: true })) continue; return out.set(q.x, q.y, q.z); }
    const n = nearestOpen(me.x, me.z, me.y); if (n >= 0) { const q = cellPos(n); return out.set(q.x, q.y, q.z); } return out.copy(f.ch.pos);
  }
  function shadow(out) { // under the deck, where the lamps do not reach
    const me = P.ch.pos; if (Math.abs(me.x) > 16.4 || me.z > BASIN.z0 + 4 || me.z < BASIN.z1 - 4 || Math.abs(me.y - BASIN.y) > 1.5) return spot(6, 9, out); let best = null, bs = 1e9; for (const [x, z] of DARK) { const n = cellAt(x, z, BASIN.y); if (!isOpen(n)) continue; const q = cellPos(n), d = Math.hypot(x - me.x, z - me.z), own = Math.hypot(x - f.ch.pos.x, z - f.ch.pos.z), s = Math.abs(d - 9) + rand(0, 7) + (own < 2.5 ? 8 : 0) + (lampOver(q) ? 30 : 0) + (clearLine(P.ch.p[J.chest], tA.set(q.x, q.y + 1.2, q.z), { glass: true }) ? 0 : 3); if (s < bs) { bs = s; best = q; } } return best ? out.set(best.x, best.y, best.z) : spot(6, 9, out);
  }
  function travel(o, to, next) { const b = o.b; b.from.copy(o.ch.pos); b.to.copy(to); b.next = next; bare(o); o.open = false; o.noExec = true; B().vanish(o, '#a01022', o === f ? 14 : 8); if (o === f) sound('mist', o.ch, 1.1, 50); go(o, 'mist', clamp(b.from.distanceTo(b.to) / 14, 0.35, 1.5)); }
  function wisps(o, dt) { // gone to mist, and together again: both can be followed with the eyes
    const b = o.b, c = o.ch, k = prog(b); b.t -= dt; if (b.mode === 'mist') { c.pos.lerpVectors(b.from, b.to, k); tA.copy(c.pos).y += 1.1 + Math.sin(k * 8) * 0.3; B().haze.puff(tA, '#a01022', { n: dt > 0.012 ? 2 : 1, spread: 0.3, s: 1.1, T: 0.7, a: 0.5 }); if (b.t <= 0) { c.pos.copy(b.to); go(o, 'gather', o === f ? 0.45 : 0.6); } return; }
    c.yaw = home(c); for (let i = dt > 0.012 ? 2 : 1; i > 0; i--) { const a = rand(0, 6.28), r = 0.9 * (1 - k) + 0.12; tA.set(c.pos.x + Math.sin(a) * r, c.pos.y + rand(0.1, 1.8), c.pos.z + Math.cos(a) * r); B().haze.puff(tA, '#b01428', { spread: 0.05, s: 0.75, T: 0.45, a: 0.5, v: 0.1 }); } if (b.t <= 0) { B().appear(o, '#a01022'); go(o, b.next || 'stalk'); b.goal = null; }
  }

  // ================ the glide, and what else she does with her hands ================
  function dash(o, tell, n = 0) { const b = o.b; bare(o); go(o, 'dash', tell); b.n = n; b.fly = false; b.passed = false; b.dir.set(-Math.sin(o.ch.yaw), 0, -Math.cos(o.ch.yaw)); sound(o === f ? 'song2' : 'mist', o.ch, 0.8, 40); }
  function dashStep(o, dt) {
    const b = o.b, c = o.ch, E = D.dash, me = prey(); b.t -= dt; if (!b.fly) {
      const k = prog(b); pose(o, GLIDE, 0.4 * Math.min(1, k * 1.25), 0.6); b.glow = 1.2 + k; c.vel.set(0, 0, 0); if (b.t > 0.13) faceTo(c, home(c, me), 15, dt); if (Math.random() < dt * 30) { tA.copy(c.p[J.pel]); B().haze.puff(tA, '#7a0c1a', { spread: 0.35, s: 0.7, T: 0.6, a: 0.35 }); } B().finish(o, dt); if (b.t > 0) return;
      b.dir.set(-Math.sin(c.yaw), 0, -Math.cos(c.yaw)); let l = clamp(Math.hypot(me.x - c.pos.x, me.z - c.pos.z) + E.over, 6, E.max); for (const y of [0.6, 1.3]) { const h = raycast(tA.copy(c.pos).setY(c.pos.y + y), b.dir, l + 0.5, { glass: true, rail: true }); if (h) l = Math.max(0.3, Math.min(l, h.t - 0.5)); } b.fly = true; b.t = b.t0 = l / E.speed; sound('swing', c, 1.6, 40); if (o === f) sound('mist', c, 0.7, 40); return;
    }
    const k = prog(b); pose(o, GLIDE, 0.42 + 0.43 * k, 0.5); b.glow = 1.8; c.vel.set(0, 0, 0); c.pos.addScaledVector(b.dir, Math.min(dt, Math.max(0, b.t + dt)) * E.speed); settle(c, dt, 5); tA.copy(c.p[J.pel]); B().haze.puff(tA, '#a01022', { spread: 0.25, s: 0.8, T: 0.55, a: 0.4 });
    const x = P.ch.pos.x - c.pos.x, z = P.ch.pos.z - c.pos.z, near_ = Math.hypot(x, z) < E.reach && Math.abs(P.ch.pos.y - c.pos.y) < 1.2; if (near_ && !b.done) { if (dodging(P)) { if (!b.passed) { b.passed = true; P.charge = Math.min(100, P.charge + rule.dodge); } } else if (B().strike(c.pos, o === f ? by(E.dmg) : D.mist.dmg, b.dir, o === f ? 6.5 : 0)) { b.done = true; play('slash', 0.9); } else b.done = true; }
    B().show(o, dt); if (b.t > 0) return; if (o !== f) { gone(o); return; } sound('land', c, 0.7, 24); go(f, 'after', by(E.rest) * (b.n > 0 ? 0.45 : 1));
  }
  function claws(n) { const b = f.b; bare(f); b.n = n; b.hand = Math.random() < 0.5 ? 0 : 1; go(f, 'sweep', by(D.sweep.dur)); sound(ph === 2 ? 'thrall' : 'song1', f.ch, 0.5, 26); }
  function sweepStep(dt) {
    const b = f.b, c = f.ch, E = D.sweep; b.t -= dt; const k = prog(b); act(f, (ph === 2 ? RIP : SWEEP)[b.hand], k); b.glow = 1.5; b.want = 0; if (k < 0.42) { faceTo(c, home(c), 12, dt); if (b.flat > 1.4) { b.brave = Math.max(b.brave, 0.2); B().toward(f, P.ch.pos.x, P.ch.pos.y, P.ch.pos.z, ph === 2 ? 6.4 : 5, true); } } B().move(f, dt, 14);
    if (!b.done && k >= 0.5) { b.done = true; sound('swing', c, 1.3, 24); if (b.flat < E.reach && Math.abs(b.dy) < 1.4 && (-Math.sin(c.yaw) * b.dx - Math.cos(c.yaw) * b.dz) / b.flat > 0.3 && B().strike(c.pos, by(E.dmg), tC.set(b.dx / b.flat, 0, b.dz / b.flat), b.n <= 1 ? 4.5 : 0)) play('slash', 0.8); }
    B().finish(f, dt); if (b.t > 0) return; if (--b.n > 0 && b.flat < 4) { const n = b.n; b.hand = 1 - b.hand; go(f, 'sweep', by(E.dur)); b.n = n; } else { c.act = null; go(f, 'after', ph === 2 ? 0.55 : 0.5); b.n = 0; }
  }
  function leapStep(dt) { // up, and down on the place where Cass was going to be
    const b = f.b, c = f.ch, E = D.leap; b.t -= dt; if (!b.fly) { pose(f, POUNCE, 0.4 * Math.min(1, prog(b) * 1.3), 0.6); b.glow = 2; c.vel.set(0, 0, 0); faceTo(c, home(c), 14, dt); B().finish(f, dt); if (b.t > 0) return; const me = P.ch.pos, d = Math.hypot(me.x - c.pos.x, me.z - c.pos.z), t = E.air + d * 0.02; tA.set(me.x + P.ch.vel.x * t * 0.5, me.y, me.z + P.ch.vel.z * t * 0.5); const h = raycast(tC.copy(me).setY(me.y + 0.8), tB.copy(tA).sub(me).setY(0).normalize(), tA.distanceTo(me) + 0.4, { glass: true, rail: true }); if (h) tA.copy(me); b.from.copy(c.pos); b.to.set(tA.x, groundAt(tA.x, tA.z, me.y + 0.3), tA.z); b.fly = true; b.t = b.t0 = t; ring(b.to, E.reach, '#c0392b'); sound('swing', c, 1.6, 40); sound('thrall', c, 1.1, 40); return; }
    const k = prog(b); c.pos.lerpVectors(b.from, b.to, k); c.pos.y += Math.sin(Math.PI * k) * (1.5 + Math.max(0, b.to.y - b.from.y) * 0.4); c.yaw = Math.atan2(b.from.x - b.to.x, b.from.z - b.to.z); c.vel.set(0, 0, 0); pose(f, POUNCE, 0.4 + 0.42 * k, 0.4); B().show(f, dt); if (b.t > 0) return;
    c.pos.copy(b.to); pushOut(c.pos, 0.34, 1.6); sound('slam2', c, 1, 44); ring(c.pos, E.reach, '#ff8a66'); spray(c.pos, { x: 0, y: 0.7, z: 0 }, 20, '#8d8078', { speed: 3.6, spread: 1, size: 0.06, life: 0.6 }); G.shake = Math.max(G.shake, 0.35); rumble(0.7, 160); tC.copy(P.ch.pos).sub(c.pos); if (Math.abs(tC.y) < 0.6 && tC.setY(0).length() < E.reach) B().strike(c.pos, E.dmg, tC.normalize(), 6.5); go(f, 'after', E.rest); leapT = rand(2.6, 4.2);
  }
  function afterStep(dt) { // a breath. In the mist this is what tells her from the others: they are gone after a glide, and she is still there
    const b = f.b, c = f.ch, k = prog(b); b.t -= dt; b.glow = 0.5; c.vel.set(0, 0, 0); if (c.pose) pose(f, c.pose.clip === POUNCE || c.pose.clip === SPRAWL ? SPRAWL : GLIDE, c.pose.clip === GLIDE ? 0.85 + 0.15 * k : 0.6 + 0.4 * k); if (k > 0.5) faceTo(c, home(c), 7, dt); B().finish(f, dt); if (b.t > 0) return; c.pose = null;
    if (b.n > 0 && P.hp > 0 && b.flat < 13 && b.see) { dash(f, D.dash.again, b.n - 1); return; } b.cool = rand(...by(D.rest)); go(f, 'stalk'); b.goal = null;
  }
  function songStep(dt) {
    const b = f.b, c = f.ch, k = prog(b), E = D.song; b.t -= dt; c.pose = null; act(f, SING, (now * 0.5) % 1); b.glow = 1.2; c.vel.set(0, 0, 0); faceTo(c, home(c), 3, dt); B().finish(f, dt); if ((note -= dt) <= 0) { note = 0.62; ring(c.pos, 2.2 + 3 * k, '#ff6a8a'); B().haze.puff(c.p[J.head], '#c02a44', { n: 3, spread: 0.2, s: 0.5, T: 1.2, a: 0.35, up: 0.7 }); }
    if (b.t > 0) return; let n = E.raise + (rule.id === 'hard' ? 1 : 0); for (const p of [0, 1, 2]) { if (n-- <= 0 || B().alive() >= E.most) break; spot(5.5, 10, tC, false); const t = B().spawn('thrall', tC.x, tC.y, tC.z, { asleep: 'lie', lives: 0 }); t.b.stir = 1; B().haze.puff(t.ch.pos, '#5a0710', { n: 6, spread: 0.6, s: 1, T: 1.2 }); } B().wakeAll(c.pos, 40); G.shake = Math.max(G.shake, 0.2); songT = rand(...E.every); b.cool = 1; c.act = null; go(f, 'stalk'); b.goal = null;
  }
  function spiteStep(dt) { // Cass has stood in the light too long: she screams at the lamp until the glass gives
    const b = f.b, c = f.ch, l = b.lamp, k = prog(b); b.t -= dt; if (!l || l.on <= 0 || l.broken) { c.act = null; b.cool = 0.5; go(f, 'stalk'); return; } act(f, SHRIEK, Math.min(1, k * 1.0)); b.glow = 1.6; c.vel.set(0, 0, 0); faceTo(c, home(c, l.uv.p), 9, dt); if (k < 0.5 && Math.random() < dt * 30) spray(l.uv.p, { x: 0, y: -1, z: 0 }, 1, '#d9c6ff', { speed: 2, size: 0.03, life: 0.4 }); B().finish(f, dt, false);
    if (!b.done && k >= 0.5) { b.done = true; sound('siren', c, 1, 60); ring(c.pos, 3, '#ff6a8a'); near('sparks', l.uv.p, 1.2, 50); near('glass', l.uv.p, 1.1, 50); spray(l.uv.p, { x: 0, y: -0.6, z: 0 }, 34, '#e6d8ff', { speed: 4.5, spread: 1, size: 0.035, life: 0.8 }); G.shake = Math.max(G.shake, 0.25); if (S.lamps.filter(q => !q.broken).length > D.lamp.keep) { wreck(l); api.toast('She broke the lamp'); } else { l.on = 0; l.wait = by(D.lamp.wait) * 0.7; api.toast('The lamp has tripped'); } talk('lamp'); lean = 0; }
    if (b.t <= 0) { c.act = null; b.cool = rand(0.5, 1); go(f, 'stalk'); b.goal = null; }
  }
  function screamStep(dt) { const b = f.b, c = f.ch, k = prog(b), E = D.scream; b.t -= dt; act(f, SHRIEK, k); b.glow = 1 + k; c.vel.set(0, 0, 0); faceTo(c, home(c), 6, dt); B().finish(f, dt); if (!b.done && k >= 0.5) { b.done = true; sound('siren', c, 1.2, 60); ring(c.pos, E.reach, '#ff5a6a'); ring(c.pos, E.reach * 0.6, '#ffffff'); B().scramble(c.pos, E.reach, E.lock, E.dmg); } if (b.t <= 0) { c.act = null; screamT = rand(...E.every); b.cool = 0.5; go(f, 'stalk'); } }

  // ================ the others ================
  const up = o => o.b.mode !== 'gone' && !o.dead;
  function gone(o) { if (!up(o)) return; bare(o); B().vanish(o, '#a01022', 9); o.b.mode = 'gone'; near('mist', o.b.from.copy(o.ch.pos), 0.6, 26); }
  const scatter = () => { for (const o of shades) gone(o); refill = D.mist.refill; };
  function shade() { const o = make('shade', 0, mid, BASIN.y, 0); o.brain = dt => shadeBrain(o, dt); o.onHurt = () => { if (up(o) && !['mist', 'gather'].includes(o.b.mode)) { api.hitMark('block'); gone(o); } return false; }; B().vanish(o, '#a01022', 0); o.b.mode = 'gone'; shades.push(o); }
  function waltz() { // new ones, and nobody can say any more which of them is her
    if (!shades.length) for (let i = 0; i < D.mist.n; i++) shade(); mood(1); const l = [f, ...shades].sort(() => Math.random() - 0.5); angle = rand(0, 6.28); l.forEach((o, i) => { o.b.slot = i / l.length * Math.PI * 2; o.uv = 0; slot(o, tC); if (o === f) travel(f, tC, 'stalk'); else { o.ch.pos.copy(f.ch.pos); travel(o, tC, 'stalk'); } o.b.brave = 0; }); beat = 1.9; fresh = D.mist.fresh; f.b.found = 0; refill = D.mist.refill;
  }
  function slot(o, out) { // the place in the ring, pulled in where a wall is in the way
    const me = P.ch.pos, a = angle + o.b.slot; tB.set(Math.sin(a), 0, Math.cos(a)); const h = raycast(tA.copy(me).setY(me.y + 0.9), tB, D.mist.ring + 0.6, { glass: true, rail: true }); let r = h ? Math.max(1.8, h.t - 0.7) : D.mist.ring; for (; r > 1.8; r -= 0.8) { const n = cellAt(me.x + tB.x * r, me.z + tB.z * r, me.y); if (isOpen(n) && Math.abs(cellPos(n).y - me.y) < 0.8) break; } return out.set(me.x + tB.x * r, me.y, me.z + tB.z * r);
  }
  function step2(o, dt) { // one, two, three
    const b = o.b, c = o.ch; slot(o, tC); const l = Math.hypot(tC.x - c.pos.x, tC.z - c.pos.z); b.want = 0; if (l > 0.3) { b.go.set((tC.x - c.pos.x) / l, 0, (tC.z - c.pos.z) / l); b.want = Math.min(D.walk + 1.4, l * 2); } B().move(o, dt, 5); faceTo(c, home(c), 8, dt); b.glow = 0.9; act(o, SING, (now * 0.4 + b.slot) % 1); B().finish(o, dt);
  }
  function shadeBrain(o, dt) {
    const b = o.b, c = o.ch; b.skipT = 0; if (b.mode === 'gone') { c.group.visible = false; return true; } if (M.film) { c.vel.set(0, 0, 0); return true; } if (b.mode === 'mist' || b.mode === 'gather') { wisps(o, dt); return true; } if (o.stun > 0 || o.uv > 0.3 || S.over) { o.stun = 0; gone(o); return true; } o.stag = 0; o.kb = null; B().sense(o, dt); if (b.mode === 'dash') dashStep(o, dt); else step2(o, dt); if (up(o)) B().haze.pair(c, b.glow * 0.9, 0.1); return true;
  }

  // ================ her mind ================
  function brain(dt) {
    const b = f.b, c = f.ch; f.kb = null; f.stag = 0; f.pain = 0; f.state = 'fight'; b.want = 0; b.cool -= dt; b.brave = ph === 2 ? 9 : b.brave - dt; f.fooled = Math.max(0, (f.fooled || 0) - dt);
    if (b.mode === 'stage' || M.film) { c.vel.set(0, 0, 0); c.pose = null; if (c.group.visible) { act(f, SING, (now * 0.4) % 1); c.aim.set(-Math.sin(c.yaw), 0, -Math.cos(c.yaw)); c.animate(dt); B().haze.pair(c, 0.7); } return true; }
    if (b.mode === 'mist' || b.mode === 'gather') { wisps(f, dt); return true; } B().sense(f, dt); if (f.hp <= f.floor + 0.5 && !['turn', 'dying'].includes(b.mode)) broken(); else if (light(dt)) { /* held from here on */ }
    if (f.stun > 0) { f.stun = 0; if (!['held', 'turn', 'dying', 'reel'].includes(b.mode)) { spent(''); b.t = b.t0 = 0.9; } } if (f.exec) return true;
    if (P.hp <= 0 && !['turn', 'dying', 'dash', 'leap'].includes(b.mode)) { bare(f); f.open = false; c.vel.set(0, 0, 0); faceTo(c, home(c), 3, dt); act(f, SING, (now * 0.3) % 1); B().finish(f, dt); B().haze.pair(c, 0.8); return true; } // she sings over whoever is left
    MODE[b.mode](dt); if (c.group.visible && !f.dead) B().haze.pair(c, b.glow * (0.9 + 0.1 * Math.sin(now * 21)), 0.1 + 0.04 * Math.max(0, b.glow - 1)); return true;
  }
  const MODE = {
    dash: dt => dashStep(f, dt), sweep: sweepStep, leap: leapStep, after: afterStep, sing: songStep, spite: spiteStep, scream: screamStep, stalk: dt => [hunt, dance, feral][ph](dt),
    held: dt => { const b = f.b, c = f.ch; b.t -= dt; c.vel.set(0, 0, 0); b.glow = 0.3; if (prog(b) < 0.12) { c.pose = null; act(f, SCALD, prog(b) * 4 % 1); } else { c.act = null; pose(f, SLEEPS.kneel, 0.3 + 0.12 * Math.sin(now * 3)); } if (Math.random() < dt * 18) spray(c.p[J.chest], { x: 0, y: 1, z: 0 }, 1, '#cdb2ff', { speed: 1.4, size: 0.04, life: 0.7, g: -1 }); B().finish(f, dt, false); if (b.t <= 0) free(); },
    reel: dt => { const b = f.b, c = f.ch; b.t -= dt; c.vel.set(0, 0, 0); b.glow = 0.3; pose(f, SLEEPS.kneel, 0.3 + 0.1 * Math.sin(now * 4)); B().finish(f, dt, false); if (b.t <= 0) free(); },
    turn: turnStep, dying: dyingStep,
  };
  function free() { const b = f.b; bare(f); f.open = false; f.noExec = true; b.brace = Math.max(b.brace, by(D.uv.brace)); b.burn = 0; b.cool = b.slain ? 1.6 : 0.9; b.slain = false; if (f.hp <= f.floor + 0.5) { go(f, 'stalk'); return; } if (ph === 1) waltz(); else travel(f, ph === 2 ? spot(6, 9, tC) : shadow(tC), 'stalk'); }
  const far = b => b.lost > 2.4 || b.flat > 21 || Math.abs(b.dy) > 1.6 && Math.abs(b.dy) < 30 && b.lost > 0.8 || b.stuck > 3;
  function angered(dt) { // Cass stays in the light of a lamp
    const l = lampOver(P.ch.pos), b = f.b; if (!l) { lean = Math.max(0, lean - dt * 0.4); return false; } lean += dt; if (lean < D.lamp.lean || b.cool > 0 || f.b.flat > 16 || !b.see) return false; lean = D.lamp.lean - 1.6; if (++leanN % 2) { b.brave = 2.5; dash(f, by(D.dash.tell)); return true; } b.lamp = l; bare(f); go(f, 'spite', D.lamp.tell / 0.5); sound('seraphcry', f.ch, 0.8); return true; // first she comes in after them, the next time she breaks the glass
  }
  function hunt(dt) {
    const b = f.b, c = f.ch, level = Math.abs(b.dy) < 1.2, safe = lampOver(P.ch.pos); bare(f); b.glow = 0.9; talk('one'); if (angered(dt)) return; if (far(b)) { travel(f, shadow(tC), 'stalk'); b.stuck = 0; b.lost = 0; b.cool = Math.max(b.cool, 0.4); return; }
    if (b.cool <= 0.5 && level && b.flat < D.sweep.from && b.see && !safe) { claws(D.sweep.n[0]); return; }
    if (b.cool <= 0 && b.see && !safe) { if (songT <= 0 && b.flat > 5 && B().alive() < 2) { go(f, 'sing', D.song.dur); note = 0; sound('song1', c, 1.4, 70); talk('song', true); return; } if (level && b.flat < 14 && b.clear) { dash(f, D.dash.tell[0], f.hp < f.maxHp * 0.83 && Math.random() < 0.55 ? 1 : 0); return; } if (b.dy > 1.1 && b.dy < 3.4 && b.flat < 9) { leap(); return; } }
    if (!b.goal || (b.goalT -= dt) <= 0) { b.goal = shadow(b.goal || new V()); b.goalT = rand(1.6, 3); } if (B().toward(f, b.goal.x, b.goal.y, b.goal.z, D.walk, false)) b.goalT = Math.min(b.goalT, 0.3); B().move(f, dt, 6); faceTo(c, b.see ? home(c) : Math.atan2(-c.vel.x, -c.vel.z), 7, dt); B().finish(f, dt);
  }
  const leap = () => { bare(f); go(f, 'leap', D.leap.tell); f.b.fly = false; };
  function dance(dt) {
    const b = f.b; talk('two'); if (far(b) || fresh <= 0 || !shades.some(up) && refill <= 0) { waltz(); return; } if (angered(dt)) return; if (b.cool <= 0 && b.flat < 2.2 && Math.abs(b.dy) < 1.2 && b.see) { claws(1); return; } f.ch.pose = null; step2(f, dt); if ((note -= dt) <= 0) { note = 1.6; sound(Math.random() < 0.5 ? 'song1' : 'song2', f.ch, 0.75, 34); } if (Math.random() < dt * 5) B().haze.puff(f.ch.p[J.head], '#ff6a8a', { spread: 0.08, s: 0.3, T: 1, a: 0.5, up: 0.9, v: 0.15 }); // a thread of breath over the one who sings
  }
  function leadDance(dt) { // whose turn it is to cut in
    if (ph !== 1 || M.film || P.hp <= 0 || !live() || ['turn', 'dying', 'held', 'reel'].includes(f.b.mode)) return; angle += D.mist.turn * dt; fresh -= dt; if (!shades.some(up)) refill -= dt; if (f.b.mode !== 'stalk' && f.b.mode !== 'dash') return; if ((beat -= dt) > 0) return; const l = shades.filter(o => o.b.mode === 'stalk' && o.b.flat < 13 && o.b.clear), her = f.b.mode === 'stalk' && f.b.see && f.b.clear && !lampOver(P.ch.pos); if (!l.length && !her) { beat = 0.4; return; } const o = her && (!l.length || Math.random() < 0.36) ? f : any(l); if (!o) { beat = 0.4; return; } dash(o, D.dash.tell[1]);
    const late = f.hp < f.maxHp * (D.breaks[0] + D.breaks[1]) / 2; beat = late && Math.random() < 0.45 ? 0.5 : rand(...D.rest[1]);
  }
  function feral(dt) {
    const b = f.b, c = f.ch, me = P.ch.pos, level = Math.abs(b.dy) < 1.2; leapT -= dt; screamT -= dt; talk('three'); b.glow = 1.2; const l = lampOver(me); if (l && (lean += dt) > D.lamp.lean * 1.4 && b.cool <= 0 && b.see) { lean = 0; b.lamp = l; bare(f); go(f, 'spite', D.lamp.tell / 0.5); return; }
    if (far(b)) { travel(f, spot(5, 8, tC), 'stalk'); b.lost = 0; b.stuck = 0; b.cool = Math.max(b.cool, 0.35); return; }
    if (b.cool <= 0 && b.see) { if (screamT <= 0 && b.flat < 10) { bare(f); go(f, 'scream', D.scream.tell / 0.5); sound('seraphcry', c, 1); return; } if (level && b.flat < D.sweep.from) { claws(D.sweep.n[2]); return; } if (leapT <= 0 && b.flat > (level ? D.leap.from : 0) && b.flat < D.leap.to && b.dy < 3.6) { leap(); return; } if (level && b.clear && b.flat > 5 && b.flat < 13 && Math.random() < dt * 2.2) { dash(f, D.dash.tell[2], Math.random() < 0.5 ? 1 : 0); return; } }
    const rest = b.cool > 0 && b.flat < 5; if (rest) { b.go.set(b.dz / b.flat * (b.hand ? 1 : -1), 0, -b.dx / b.flat * (b.hand ? 1 : -1)); b.want = 2.6; c.pose = null; } else B().toward(f, b.known.x, b.known.y, b.known.z, D.run, b.clear); B().move(f, dt, 9); const v = c.vel.length(); c.act = null; if (v > 5) { b.gait = (b.gait + v * dt / 2.7) % 1; pose(f, GALLOP, b.gait, 0.35); faceTo(c, Math.atan2(-c.vel.x, -c.vel.z), 11, dt); } else { c.pose = null; faceTo(c, home(c), 10, dt); } B().finish(f, dt);
  }

  // ================ from one phase to the next, and the end ================
  function broken() { const b = f.b, c = f.ch; bare(f); f.open = false; f.noExec = true; f.exec = null; c.victim = null; scatter(); G.stop = Math.max(G.stop, 0.09); G.shake = Math.max(G.shake, 0.5); rumble(1, 260); ring(c.pos, 3, '#ff6a8a'); sound('seraphcry', c, 1.4, 80); if (ph >= 2) { ending(); return; } settle(c, 1); go(f, 'turn', 2.7); talkT = 9; say('Seraphine', ph ? 'It\'s gone. The song is gone.' : 'You are not listening. Then look at me. Look at all of me.', 3.4); }
  function turnStep(dt) {
    const b = f.b, c = f.ch, k = prog(b); b.t -= dt; c.vel.set(0, 0, 0); act(f, SHRIEK, clamp(k * 1.05, 0, 1)); b.glow = 1 + k; faceTo(c, home(c), 4, dt); B().finish(f, dt); if (Math.random() < dt * 40) B().haze.puff(tA.copy(c.pos).add(tB.set(rand(-2, 2) * k * 2, 0.4, rand(-2, 2) * k * 2)), ph ? '#4a0a12' : '#a01022', { spread: 0.4, s: 2, T: 1.6, a: 0.45, v: 0.8 });
    if (!b.done && k >= 0.5) { b.done = true; sound('siren', c, 0.9, 60); G.shake = Math.max(G.shake, 0.4); ring(c.pos, 5, '#ff5a6a'); if (b.flat < 4 && Math.abs(b.dy) < 1.5 && P.mode === 'run') { P.ch.vel.x += b.dx / b.flat * 7; P.ch.vel.z += b.dz / b.flat * 7; } } if (b.t > 0) return;
    c.act = null; ph++; f.floor = ph < 2 ? f.maxHp * D.breaks[ph] : 1; b.burn = 0; b.brace = 1.5; began = now; for (const [t, s] of ph === 1 ? [['ammo', -1]] : [['ammo', -1], ['med', 1]]) api.addItem(t, s * 9.6, BASIN.y, mid + s * 3, 0); if (ph === 1) waltz(); else hunger(); api.save?.(7); api.toast('Checkpoint saved');
  }
  function hunger() { const c = f.ch; for (const o of shades) { o.ch.remove(); } const mine = new Set(shades); api.setFoes(api.foes().filter(o => !mine.has(o))); shades = []; mood(2); c.a.style = BROOD_STYLES.starved; c.a.state = ''; go(f, 'stalk'); f.b.cool = 0.8; f.b.goal = null; }
  function ending() { const c = f.ch; go(f, 'dying', 1.7); f.b.home = false; for (const o of B().list) if (!o.dead) B().haze.puff(o.ch.p[J.chest], '#3a1c22', { n: 8, spread: 0.4, s: 1.2, T: 1.4 }); B().clear(); mood(-1); hushTalk(); c.act = null; }
  const hushTalk = () => { talkT = 99; };
  function dyingStep(dt) { // out of the way of the pillars and the stairs, down on her knees, facing the drain she never went through
    const b = f.b, c = f.ch; b.t -= dt; c.vel.set(0, 0, 0); b.glow = 0.3 * Math.max(0, b.t); const x = clamp(c.pos.x, -5.5, 5.5), z = clamp(c.pos.z, BASIN.z1 + 5, BASIN.z0 - 5); if (!b.home) { b.home = true; if (Math.hypot(x - c.pos.x, z - c.pos.z) > 0.3 || Math.abs(c.pos.y - BASIN.y) > 0.3) { travel(f, tC.set(x, BASIN.y, z), 'dying'); return; } b.t = b.t0 = 1.7; } if (b.t0 < 1) b.t = b.t0 = 1.7;
    faceTo(c, Math.PI, 3, dt); pose(f, CURTAIN, (now / 6) % 1); B().finish(f, dt, false); if (b.t > 0) return; f.dead = true; f.found = true; f.hp = 0; G.kills++; S.over = true; ended = 0; f.b.mode = 'gone'; api.hitMark('kill'); c.aimW = 0;
  }
  function lastStep(dt) { // on her knees through the film, and then there is only mist
    const c = f.ch; ended += dt; if (ended > 9 && ended < 10.6) for (let i = 0; i < 3; i++) B().haze.puff(c.p[Math.floor(Math.random() * 15)], Math.random() < 0.5 ? '#7a1424' : '#cdb2ff', { spread: 0.12, s: 0.6, T: 1.6, a: 0.4, up: 0.9 }); if (ended > 10.2) { c.group.visible = false; return; } c.vel.set(0, 0, 0); c.act = null; pose(f, CURTAIN, (now / 6) % 1); c.aim.set(-Math.sin(c.yaw), 0, -Math.cos(c.yaw)); c.animate(dt); if (ended < 9) B().haze.pair(c, 0.25);
  }

  // ================ once a frame ================
  S.step = dt => { if (!f) return; now += dt; { const on = f.ch.group.visible && ph !== 1 && !S.over, i = dyn.indexOf(halo); halo.p.copy(f.ch.pos).y += 1.6; halo.k = 0.3 + 0.22 * f.b.glow; if (on && i < 0) dyn.push(halo); else if (!on && i >= 0) dyn.splice(i, 1); } talkT -= dt; songT -= dt; note = Math.min(note, 2); lampStep(dt); if (S.over) lastStep(dt); else if (!M.film) { began ||= now; if (f.exec) { bare(f); f.b.t = Math.max(f.b.t, 0.6); } leadDance(dt); } if (M.film) B().haze_(dt); };
  const all = t => [t, t, t]; S.hint = () => !live() || M.film ? null : ph === 0 && !usedLamp && now - began > 6 ? all('Black light holds her. Turn on a sun lamp and let her come through it') : ph === 1 && now - began < 9 ? all('Only one of them is singing. Black light bursts the others') : ph === 2 && now - began < 7 ? all('She no longer fears the light, but it still holds her') : null;
  return S;
}
