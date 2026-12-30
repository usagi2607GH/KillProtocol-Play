// The List: Company training simulations after the prologue, before Mission 1, in the places of years.js. ward: Ivaan learns to walk with the implant. drill: he learns to control it.
// Then three evaluation scenarios: Marsh, Sorel and Hartmann. After that comes Mission 1.
import * as THREE from 'three';
import { PLACES } from './years.js';
import { doors, setDoor } from './level.js';
import { STYLES } from './crew.js';
import { ACTS } from './acts.js';
import { findPath } from './physics.js';
import { play } from './audio.js';
import { say, hushed, fade, title } from './ui.js';
const V = THREE.Vector3, PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const ORDER = ['ward', 'drill', 'marsh', 'sorel', 'hartmann'];
export const NAMES = {
  bars: 0.82, freed: 4.4, // walking speed between the bars, and once the implant is on
  wake: -15.2, // how far down the bars it switches on
  sorel: 520, breaks: [0.66, 0.33], // Sorel's health, and where the fight changes
  blink: 0.9, echoes: 11, // seconds Sorel is out of sight, and how long the copies last
  close: 1, slip: 4.5, // seconds Sorel lets Ivaan stand close before slipping away, and the wait before doing it again
  near: 4.2, // how close Hartmann has to be to speak
};
const CARDS = { ward: ['Company medical bay', 'Learn to walk'], drill: ['Training Simulation', 'Combat drill'], marsh: ['Evaluation 1 of 3', 'Marsh'], sorel: ['Evaluation 2 of 3', 'Sorel'], hartmann: ['Evaluation 3 of 3', 'Hartmann'] };
const W = -PI / 2, OPP = PI / 2; // facing east and west
const MEN = {
  ward: [{ t: 'grunt', at: [1.7, 0, -18.1], face: PI - 0.25, look: ['pell'], style: 'pell', actor: true }, { t: 'grunt', at: [-3.6, 0, -9.4], face: W, look: ['bodyguard'], style: 'boss', actor: true }],
  drill: [{ t: 'grunt', at: [0, 0, -37.8], face: PI, look: ['prisoner'], hp: 60 }, { t: 'grunt', at: [-5.2, 0, -40.4], face: PI, look: ['prisoner'], hp: 60 }, { t: 'smg', at: [5.2, 0, -40.4], face: PI, look: ['prisoner'], hp: 60 }, { t: 'grunt', at: [11.3, 0, -31.6], face: OPP, look: ['pell'], style: 'pell', actor: true, watch: true }, { t: 'grunt', at: [11.3, 0, -33.4], face: OPP, look: ['bodyguard'], style: 'boss', actor: true, watch: true }],
  marsh: [
    { t: 'grunt', route: [[-6.6, 5, -21], [6.8, 5, -21]], look: ['bodyguard'] }, { t: 'grunt', at: [9.9, 5, -18.6], face: W, look: ['bodyguard'] }, // the entrance hall, and one at the bar who faces the bottles
    { t: 'smg', route: [[0, 5, -41.6], [0, 5, -26]], look: ['bodyguard'] }, { t: 'grunt', at: [7.6, 5, -26.6], face: 0.5, look: ['bodyguard'] }, { t: 'grunt', route: [[-11.9, 5, -40.6], [-11.9, 5, -26.4]], look: ['bodyguard'] }, // the corridor, the card room, and the way the staff goes
    { t: 'grunt', route: [[-8.6, 5, -47], [-8.6, 5, -57.4]], look: ['bodyguard'] }, { t: 'smg', at: [4.4, 5, -56.8], face: PI, look: ['bodyguard'] }, { t: 'grunt', route: [[0, 5, -63.4], [-4.8, 5, -57.4], [-4.8, 5, -63.2]], who: 'Marsh', look: ['marsh'], hp: 170 }],
  sorel: [{ t: 'smg', at: [0, 0, -62.6], face: PI, who: 'Sorel', look: ['phantom', 'viper'], hp: NAMES.sorel }],
  hartmann: [
    { t: 'grunt', route: [[4.6, 10, -15.7], [10.4, 10, -15.7], [-10.6, 10, -15.7]] }, { t: 'smg', route: [[0, 10, -21], [0, 10, -37.6]] }, { t: 'grunt', route: [[8.3, 10, -18.8], [8.3, 10, -36.8]] }, // the loading bay, the corridor and the cold store
    { t: 'grunt', route: [[-9, 10, -42.4], [9, 10, -42.4]] }, { t: 'shot', route: [[-5, 10, -48], [5, 10, -48]] }, { t: 'grunt', at: [2, 10, -61.4], face: 0, who: 'Hartmann', look: ['hartmann'], hp: 40, style: 'pell', actor: true }],
};
const PERCH = [[-9.4, -45.2], [5.8, -45], [-12.4, -50], [12.6, -48.9], [0, -51.6], [-9, -56], [10.6, -56.2], [3.4, -61.2], [-6.2, -61], [10.8, -62.4]]; // where Sorel turns up again

export function makeNames(api) {
  const { G, P, foes, spray, near, toast, save, rumble } = api, nothing = () => {}, tA = new V();
  const M = { title: 'Training', phase: 'ward', power: true, clock: 0, lit: 0, open: [false, false, false], tan: 0.3, jam: null, full: false, lamps: [], near: null, film: null, view: null, turning: null, sealed: false, edgy: false, hot: false, edge: 0, flicker: 0, sound: { rain: 0, hum: 0, siren: 0 } };
  let radio = [], radioBusy = 0, told = {}, begun = false, done = false, leaving = 0, ink = 0, gait = 0, woke = false, gone = null, stage = 0, spared = false, talk = -1, halfway = false, second = 0, crowd = 0, slip = 0;
  M.doc = { foe: nothing, hurt: nothing, struck: () => false, hunting: () => false, awake: () => false, clear: () => { P.carry = 0; P.ch.act = null; M.film = M.view = M.turning = null; fade(0); hushed(); title(); document.body.classList.remove('bare'); } };
  M.prey = () => null; M.riding = () => false; M.took = M.shot = M.toss = M.heard = M.stop = nothing;
  M.env = e => e; Object.defineProperty(M, 'scene', { get: () => M.phase === 'ward' ? 'dread' : 'mission' });
  const target = () => foes().find(f => f.who), alive = () => foes().filter(f => !f.dead && !f.watch), once = (k, ...l) => { if (told[k]) return false; told[k] = true; radio.push(...l); return true; }, cp = () => ORDER.indexOf(M.phase) + 1;
  const quiet = () => !radio.length && radioBusy <= 0, hushRadio = () => { radio.length = 0; radioBusy = 0; };
  Object.defineProperty(M, 'boss', { get: () => { const f = M.phase === 'sorel' && target(); return f && !f.dead && f.state === 'fight' ? { name: 'Sorel', hp: f.hp, maxHp: f.maxHp, shield: 0, stun: 0 } : null; } });

  // ================ starting a part, or a checkpoint inside it ================
  M.snap = () => ({ phase: M.phase, dead: MEN[M.phase]?.map((_, i) => i).filter(i => !foes().some(f => f.id === i && !f.dead)) || [], done, spared, told: { ...told }, halfway, stage });
  M.load = (n, m = {}) => {
    M.phase = m.phase || 'ward'; M.clock = 0; M.near = M.film = M.view = M.turning = null; radio = []; radioBusy = 0; told = { ...m.told }; begun = false; done = !!m.done; leaving = 0; ink = 1; gait = 0; woke = false; gone = null; stage = m.stage || 0; spared = !!m.spared; talk = -1; halfway = !!m.halfway; second = crowd = slip = 0; M.flicker = 0; M.dark = stage > 1 ? 1 : 0; M.sealed = M.phase === 'drill'; hushed(); title(); fade(1);
    P.carry = 0; P.ch.act = null; (MEN[M.phase] || []).forEach((g, i) => {
      if (m.dead?.includes(i)) return; const r = g.at || g.route[0], look = g.look?.find(l => l !== P.ch.look), sorel = g.who === 'Sorel', f = api.spawn(g.t, r[0], r[2], 0, null, false, g.face ?? PI, r[1], { ...(look ? { look } : {}), ...(g.hp ? { hp: g.hp } : {}), ...(sorel ? { speed: 5.4, noExec: true, tough: true, dmg: 8, min: 4, rest: [0.5, 1] } : {}) });
      f.ch.a.style = STYLES[g.style || g.t]; Object.assign(f, { id: i, who: g.who, watch: !!g.watch, actor: !!g.actor, face: g.face ?? 0 }); if (g.route || !g.actor && M.phase !== 'drill' && !sorel) Object.assign(f, { route: g.route || [r], ri: 1 }); if (g.actor) f.ch.setWeapon(null); if (sorel) f.hp = f.maxHp * [1, ...NAMES.breaks][stage]; if (g.who === 'Marsh') f.keep = [-10.4, 10.4, -64.8, -45];
    });
    document.body.classList.toggle('bare', M.phase === 'ward'); if (M.phase === 'ward') { P.ch.setWeapon(null); P.carry = NAMES.bars; } for (const k of ORDER) setDoor(k, false, true); if (done) setDoor(M.phase, true, true); api.refreshAll();
  };
  const START = {
    ward: () => radio.push([1, 'Wren', 'Easy. The implant responds before you do.', 2.6], [2.4, 'Ivaan', 'Then we go slowly.', 1.8], [1.8, 'Wren', 'One step. Then another.', 2.2]),
    drill: () => radio.push([1.2, 'Wren', 'Training simulation. Three armed subjects.', 3], [3.4, 'Ivaan', 'Why are we doing this now?', 2], [2, 'Wren', 'Because the streets are not a classroom. Learn the tools before we need them.', 4]),
    marsh: () => radio.push([1.6, 'Wren', 'Evaluation scenario. Marsh distributed the drug to the block in the simulation. He is the first target.', 4.2], [4, 'Ivaan', 'We find him. We keep moving.', 2.2]),
    sorel: () => radio.push([1.6, 'Wren', 'Sorel was one of Lindqvist\'s test subjects. The copies are Echo patterns, not more people.', 4.2]),
    hartmann: () => radio.push([1.6, 'Wren', 'Hartmann built your implant. He may know how to reverse the signal.', 3.8], [3.8, 'Ivaan', 'Then we find him.', 1.8], [1.8, 'Wren', 'The guards are armed. He is not.', 2.6]),
  };

  // ================ every frame ================
  function words(dt) { radioBusy = Math.max(0, radioBusy - dt); if (!radio.length) return; radio[0][0] -= dt; if (radio[0][0] > 0) return; const [, who, text, t, f] = radio.shift(); say(who, text, t); radioBusy = Math.max(radioBusy, t); if (who === 'Wren' || who === 'Wren') play('beep', 0.2); f?.(); }
  M.step = (dt, rdt) => {
    const p = P.ch.pos; M.near = null; M.clock += dt; M.flicker -= rdt;
    if (!begun) { begun = true; save(cp()); if (!halfway && !stage && !done) title(...CARDS[M.phase], 4.2); if (!told.start) { told.start = true; START[M.phase](); } M.sound.hum = M.phase === 'marsh' ? 0.1 : 0.35; M.sound.rain = M.phase === 'sorel' ? 0.3 : 0; }
    if (leaving) { leaving += rdt; ink = clamp(leaving / 0.45, 0, 1); fade(ink); if (ink >= 1) { const i = ORDER.indexOf(M.phase); leaving = 0; if (i === ORDER.length - 1) api.tower(); else api.years(ORDER[i + 1]); } return; }
    if (ink > 0) { ink = Math.max(0, ink - rdt / 0.9); fade(ink); }
    words(rdt); PLAY[M.phase](dt, rdt, p); if (done && quiet() && !doors[M.phase].want) { setDoor(M.phase, true); api.refreshAll(); play('door', 0.7); } if (done) { const o = PLACES[M.phase]; if (P.hp > 0 && quiet() && Math.abs(p.x) < 1.3 && p.z < o.out + 1.5 && Math.abs(p.y - o.y) < 2 && !alive().some(f => f.state === 'fight' && f.los)) { leaving = 0.001; M.film = { cam: nothing }; play('door', 0.6); } }
  };
  const turnTo = (c, yaw, k) => { let a = yaw - c.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); c.yaw += a * Math.min(1, k); };
  const finish = (...lines) => { if (done) return; done = true; radio.push(...lines); save(cp()); };
  const PLAY = {
    ward(dt, rdt, p) { // the player walks. The legs do what they can
      for (const f of foes()) { const c = f.ch; f.state = 'calm'; turnTo(c, Math.atan2(c.pos.x - p.x, c.pos.z - p.z), dt * 3); c.aim.set(-Math.sin(c.yaw), 0, -Math.cos(c.yaw)); c.animate(dt); }
      const v = Math.hypot(P.ch.vel.x, P.ch.vel.z); if (!woke) { P.charge = 0; gait += dt * (v > 0.05 ? 1 : 0); P.carry = NAMES.bars * (0.55 + 0.45 * Math.abs(Math.sin(gait * 2.1))); P.ch.act = { clip: ACTS.bars, t: (M.clock / 3) % 1, kind: 'carry' }; if (p.z < NAMES.wake) wake(); }
      else { P.charge = Math.min(100, P.charge + dt * 60); if (quiet() && !done) finish(); }
    },
    drill(dt) { // one man first, then two at once
      for (const f of foes()) if (f.watch) { f.state = 'calm'; f.ch.animate(dt); }
      const go = f => { if (f && !f.dead && f.state === 'calm') { f.state = 'fight'; f.react = 0.5; api.know(f, P.ch.pos); } }, [a, b, c] = [0, 1, 2].map(i => foes().find(f => f.id === i)); if (M.clock > 6.4) go(a);
      if ((!a || a.dead) && !done) { if (!second) { P.charge = 100; once('two', [0.6, 'Wren', 'Now two at once. Mark them both.', 2.4]); } second += dt; if (second > 2.8) { if (b && !b.dead && b.state === 'calm') once('deal', [0.1, 'Wren', 'Two more subjects. Use Overclock and Killchain.', 2.8]); go(b); go(c); } }
      if (!alive().length) finish([1, 'Ivaan', 'Next time, warn me before the simulation starts.', 2.8], [3, 'Wren', 'Next time, try not to enjoy it.', 2.4]);
    },
    marsh(dt, rdt, p) {
      const f = target(); if (!halfway && p.z < -30 && !alive().some(q => q.state === 'fight')) { halfway = true; save(cp()); toast('Checkpoint saved'); } if (p.z < -44 && f && !f.dead && f.state === 'fight') once('pay', [0.2, 'Marsh', 'I sell supplies, not people.', 2.4], [2.4, 'Ivaan', 'You sold the thing that changed them.', 2.4], [2.4, 'Marsh', 'Saint pays better than the city.', 2.4]);
      if (!f || f.dead) finish([1, 'Wren', 'Vesper. Every shipment goes through Saint\'s club. That is our first real lead.', 4.4]);
    },
    sorel(dt, rdt, p) {
      const f = target(); fade_(dt); if (!f || f.dead) { M.dark = 0; finish([0.8, 'Wren', 'Their locator tag points to Hartmann. He may know how to reverse the signal.', 4], [4.2, 'Ivaan', 'We find him. We keep moving.', 2.4]); return; }
      if (f.state === 'calm') { if (M.clock > 12 || p.z < -52) { f.state = 'fight'; f.react = 0.8; api.know(f, p); once('hail', [0.2, 'Sorel', 'You hear them too, do you not?', 2.4], [2.4, 'Ivaan', 'I hear you.', 1.6], [1.6, 'Sorel', 'Then make them stop.', 2]); } } else if (f.state === 'fight' && !f.los && M.clock % 5 < dt) api.know(f, p, true); // always finds Ivaan again
      fade_(dt); f.floor = gone ? f.hp : stage < 2 ? f.maxHp * NAMES.breaks[stage] : 0; slip -= dt; if (gone) { gone.t -= gone.slip ? dt : rdt; if (gone.t <= 0) { if (gone.slip) { const s = spots(p); gone = null; appear(f, s[0] || PERCH[0]); f.react = 0.3; f.rest = 0.1; } else back(f); } return; }
      if (stage < 2 && f.hp <= f.floor + 0.5) { blink(f); return; }
      if (f.state === 'fight') { const d = Math.hypot(f.ch.pos.x - p.x, f.ch.pos.z - p.z), struck = f.hitBy === 'melee' && f.hp < (f.was ?? f.hp); f.was = f.hp; crowd = d < 3 ? crowd + dt + (struck ? 0.6 : 0) : Math.max(0, crowd - dt); if (crowd > NAMES.close && slip <= 0) { crowd = 0; slip = NAMES.slip; gone = { t: 0.45, slip: true }; hide(f); once('slip', [0.3, 'Wren', 'The copies are Echo patterns. Shoot when Sorel comes back.', 3]); } }
    },
    hartmann(dt, rdt, p) {
      if (p.x < -2.8 && p.z < -21 && p.z > -39) once('beds', [0.4, 'Ivaan', 'These people are drug subjects.', 2.4], [2.6, 'Wren', 'Pell will want Hartmann\'s notes. Keep moving.', 3]); const f = target(); if (spared && !f) { finish(...LAST(true)); return; } if (!f || f.dead) { finish(...LAST(!!spared)); return; }
      const c = f.ch, d = Math.hypot(c.pos.x - p.x, c.pos.z - p.z); f.state = 'calm'; c.vel.set(0, 0, 0); c.crouch += (0 - c.crouch) * Math.min(1, dt * 5);
      if (spared) { walkOut(f, dt); return; }
      if (talk < 0 && d < NAMES.near && p.z < -56 && !alive().some(q => q.state === 'fight' && q.los)) { talk = 0; hushRadio(); if (!told.heard) { told.heard = true; radio.push([0.2, 'Hartmann', 'I built your implant. I can help you control it, or I can help Pell finish a cure.', 4.2], [4.2, 'Ivaan', 'Which one saves the people outside?', 2.4], [2.4, 'Hartmann', 'The cure. But I need to leave this room alive.', 3]); } }
      if (talk >= 0) { talk += dt; turnTo(c, Math.atan2(c.pos.x - p.x, c.pos.z - p.z), dt * 5); if (quiet() && d < 3.6) M.near = { t: 'Let Hartmann go', go: () => { spared = true; f.gone = 0; hushRadio(); hushed(); finish(...LAST(true)); } }; }
      c.aim.set(-Math.sin(c.yaw), 0, -Math.cos(c.yaw)); c.animate(dt);
    },
  };
  const LAST = let_ => [...(let_ ? [[0.4, 'Ivaan', 'Go to Pell. We will need you.', 2.4], [2.6, 'Wren', 'I will mark him as missing.', 2.2]] : [[0.6, 'Wren', 'I have his notes. It is not the same as having him.', 3], [3.2, 'Ivaan', 'Then we make the notes count.', 2.4]]), [4.4, 'Wren', 'Lindqvist\'s tower is next. He built the drug. He may know how to stop it.', 4], [4.2, 'Ivaan', 'Then we get his research.', 2.4]];

  function wake() { woke = true; P.ch.act = null; P.carry = NAMES.freed; P.plain = false; document.body.classList.remove('plain'); api.skills(); play('on'); play('pulse', 0.4); rumble(0.6, 300); G.shake = 0.25; radio.push([radio.length ? 1.6 : 0.6, 'Wren', 'Kill Protocol is running.', 2.4], [2.6, 'Ivaan', 'Why does it say kill?', 1.8], [1.8, 'Wren', 'Because the person who named it was not a medic. It is the Company\'s program for eliminating anomalies. You are the prototype.', 4.8]); }
  const vanish = (f, n) => { spray(tA.copy(f.ch.pos).setY(f.ch.pos.y + 1), { x: 0, y: 0.4, z: 0 }, n, '#9fd0ff', { speed: 5, size: 0.06, life: 0.5 }); near('pulse', f.ch.pos, 0.8); };
  const hide = f => { f.actor = true; f.burst = f.tell = f.stag = 0; f.kb = f.path = null; f.ch.group.visible = false; vanish(f, 40); };
  function blink(f) { // Sorel does what Ivaan can do: gone in a flash, and somewhere else. The second time the lights go too
    stage++; gone = { t: NAMES.blink }; hide(f); M.flicker = 1.4; G.shake = 0.3; if (stage > 1) { M.dark = 1; play('off', 1); }
    hushRadio(); radio.push(stage === 1 ? [0.3, 'Sorel', 'They said it would not hurt.', 2.6] : [0.3, 'Sorel', 'They lied.', 1.8]); save(cp());
  }
  const spots = p => PERCH.map(q => [q, Math.hypot(q[0] - p.x, q[1] - p.z)]).filter(q => q[1] > 6 && q[1] < 19).sort(() => Math.random() - 0.5).map(q => q[0]);
  function appear(f, s) { const p = P.ch.pos; f.actor = false; f.ch.pos.set(s[0], 0, s[1]); f.ch.group.visible = true; f.stag = f.stun = 0; f.state = 'fight'; f.react = 0.5; f.rest = 0.5; api.know(f, p); f.ch.yaw = Math.atan2(s[0] - p.x, s[1] - p.z); f.ch.animate(0.01); near('dive', f.ch.pos, 1); spray(tA.copy(f.ch.pos).setY(1), { x: 0, y: 0.4, z: 0 }, 24, '#9fd0ff', { speed: 3, size: 0.05, life: 0.4 }); }
  function back(f) { // and not alone: copies that fall apart at one touch, but their bullets sting a little
    const s = spots(P.ch.pos); while (s.length < 3) s.push(PERCH[(s.length * 3 + stage) % PERCH.length]); gone = null; appear(f, s[0]); once('copies', [0.4, 'Wren', 'Only one of them is real. The copies break in one hit.', 3]);
    for (let i = 1; i <= 2; i++) { const e = api.spawn('smg', s[i][0], s[i][1], 0, null, true, 0, 0, { look: f.d.look, hp: 1, dmg: 2, noExec: true, rest: [1.2, 2] }); Object.assign(e, { copy: NAMES.echoes }); ghost(e); appear(e, s[i]); }
  }
  const film = new THREE.MeshBasicMaterial({ color: '#9fd0ff', transparent: true, opacity: 0.5, depthWrite: false }), ghost = e => e.ch.group.traverse(o => { if (o.isMesh) { o.material = Array.isArray(o.material) ? o.material.map(() => film) : film; o.castShadow = false; } });
  function fade_(dt) { const f = target(), over = !f || f.dead; for (const e of foes().filter(e => e.copy)) { e.copy -= dt; if (e.dead || e.copy <= 0 || over) { vanish(e, 26); e.ch.remove(); api.setFoes(foes().filter(q => q !== e)); } } film.opacity = 0.5 + 0.14 * Math.sin(M.clock * 29); }
  function walkOut(f, dt) { // past Ivaan, through the laboratory and out of the other door
    const c = f.ch; f.gone += dt; f.think -= dt; if (f.think <= 0) { f.think = 0.6; f.path = findPath(c.pos.x, c.pos.z, 6.8, -40.8, undefined, 10, 10)?.slice(1) || null; } const n = f.path?.[0]; if (n) { const dx = n.x - c.pos.x, dz = n.z - c.pos.z, l = Math.hypot(dx, dz); if (l < 0.3) f.path.shift(); else { c.vel.set(dx / l * 2, 0, dz / l * 2); turnTo(c, Math.atan2(-dx, -dz), dt * 7); c.pos.addScaledVector(c.vel, dt); } }
    c.aim.set(-Math.sin(c.yaw), 0, -Math.cos(c.yaw)); c.animate(dt); if (c.pos.z > -45 || f.gone > 20) { c.remove(); api.setFoes(foes().filter(q => q !== f)); }
  }
  M.killed = f => { if (f.copy) { G.kills--; api.items().pop()?.m.removeFromParent(); return; } if (f.who === 'Hartmann') { M.near = null; hushRadio(); } };

  // ================ what to do ================
  const ABOUT = {
    ward: 'Ivaan broke the withdrawal order in the training simulation to bring three people out of the fire. Wren pulled him from the rubble, and Pell\'s experimental implant lets him walk again. It may also connect him to the drug.', drill: 'The implant slows time and marks targets. Learn Overclock and Killchain on three armed training subjects before Ivaan returns to live missions.',
    marsh: 'Evaluation scenario: Marsh distributed the drug in the simulation and is the first target. Take the hotel quietly or loudly. Only Marsh has to die.', sorel: 'Sorel was Lindqvist\'s test subject. The copies are Echo patterns, not more people. After every few wounds, Sorel vanishes and returns with copies that break in one hit.', hartmann: 'Hartmann built Ivaan\'s implant and may know how to reverse the signal. The guards are armed and Hartmann is not. Hear him out, then decide whether to spare him.',
  };
  M.objective = () => {
    const say_ = (short, goal, next = short) => ({ short: leaving ? '' : short, goal, next, text: ABOUT[M.phase] }), f = target(); if (done) return radio.length ? say_('', 'Leave') : say_(M.phase === 'ward' ? 'Go through the door' : M.phase === 'hartmann' ? 'Go to the tower' : 'Leave by the open door', 'Leave', 'The door at the far end is open');
    if (M.phase === 'ward') return say_(woke ? '' : 'Walk', 'Learn to walk', 'Walk to the end of the bars'); if (M.phase === 'drill') return say_('Beat the three men', 'Training'); if (M.phase === 'marsh') return say_('Kill Marsh, at the far end', 'Find Marsh', 'Marsh is in the suite at the far end. The rest of the men are optional'); if (M.phase === 'sorel') return say_(f?.state === 'calm' ? 'Find Sorel' : 'Stop Sorel', 'Make the voices stop');
    return talk >= 0 ? say_('Kill Hartmann, or let him go', 'Hartmann') : say_('Reach Hartmann, last room', 'Hartmann', 'He is in the last room. Get past the guards, or through them');
  };
  M.hint = () => {
    if (leaving || P.hp <= 0) return null;
    if (M.phase === 'ward') return woke ? null : ['Hold W to walk', 'Push the left stick forward to walk', 'Push up on the left to walk'];
    if (M.phase === 'drill' && !done) return second > 0 ? ['Press 2, then click, for Killchain. It marks the enemies near the crosshair and shoots them all', 'Hold {lb} and press {y} for Killchain, then tap {lb}. It marks the enemies near the crosshair and shoots them all', 'Tap Chain. It marks the enemies near the crosshair and shoots them all'] : ['Press 1, then click, for Overclock. It slows time while the charge lasts', 'Hold {lb} and press {x} for Overclock, then tap {lb}. It slows time while the charge lasts', 'Tap Slow. It slows time while the charge lasts'];
    if (M.phase === 'marsh' && P.ch.pos.z > -22) return ['Crouch with C. Strike or shoot a man who has not noticed you, and nobody hears it', 'Crouch with {b}. Strike or shoot a man who has not noticed you, and nobody hears it', 'Tap Crouch. Strike or shoot a man who has not noticed you, and nobody hears it'];
    return null;
  };
  return M;
}
