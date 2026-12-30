// What happens in Mission 1, Before Sunrise. The building is in tower.js, Dr. Lindqvist is in lindqvist.js.
// api is the part of game.js it needs. game.js calls load, step, shot, killed, took, heard and prey, and reads near, film, objective(), hint(), sound and boss.
import * as THREE from 'three';
import { lambert } from './mood.js';
import { refs, props, setDoor } from './level.js';
import { ZIP, LAMPS, WEST, WELL0, WELL1, ROOF, LANE, sunAt, outside, storey } from './tower.js';
import { refreshGrid, groundAt, raycast, clearLine, findPath, cellAt, cellPos, isOpen } from './physics.js';
import { makeDoctor } from './lindqvist.js';
import { J } from './character.js';
import { setRain } from './fx.js';
import { held } from './input.js';
import { SKILL } from './skills.js';
import { rule } from './tier.js';
import { say } from './ui.js';
const V = THREE.Vector3, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => t * t * (3 - 2 * t), rand = (a, b) => a + Math.random() * (b - a);
export const MISSION = {
  cut: 2, // seconds to cut the lock on the balcony door
  hear: 9, // metres from the glass within which a guard comes to look when it is shot
  turn: 7.5, notch: 0.8, // seconds to turn a winch, and between the clanks that he hears
  lure: 5, // seconds a blood bag keeps him
  fall: 25, // health lost by falling off the building
  ride: 3.4, // seconds on the zip-line
  tan: [0.3, 0.42, 0.62, 0.9, 2.2], creep: 0.0008, // how steep the sunlight is with no, one, two and three thirds of the roof open and in the last fight, and how it climbs by itself each second
  chain: 600, // damage a chain takes before it breaks. He breaks one at once by charging into it
  wild: 12, nerve: [4, 8], // in the dark: how far away a panicked guard shoots, and the seconds between his bursts
  scare: 11, fed: [16, 28], // how near he is when a guard runs from him, and the seconds after one before he hunts the next
  jam: -39, // the stuck beam keeps the light off everything behind this
};
// The guards. route: the points they walk between, on any storey. One point and a facing: they stand there. cap: carries the key.
const PI = Math.PI;
export const GUARDS = [
  { t: 'grunt', route: [[-5, 0, -13], [5, 0, -13]] }, { t: 'smg', route: [[0, 0, -17.2]], face: PI }, { t: 'grunt', route: [[-6, 0, -30.4], [6.4, 0, -30.4], [6.4, 0, -42.4], [-5, 0, -42.4]] }, { t: 'shot', route: [[-6.6, 0, -34.8]], face: PI },
  { t: 'grunt', route: [[-12.4, 5, -18.4], [-1.2, 5, -20], [-1, 5, -14.8], [-9.6, 5, -9.6]] }, { t: 'smg', route: [[9.8, 5, -7.4], [0.8, 5, -8.4]] }, { t: 'grunt', route: [[-9, 5, -26.7], [6.4, 5, -26.7]] }, { t: 'smg', route: [[-8.5, 5, -45.4], [-8.5, 5, -50], [8.5, 5, -50], [8.5, 5, -45.4]] },
  { t: 'grunt', route: [[-5.6, 10, -7], [5, 10, -7.6]] }, { t: 'smg', route: [[-8.4, 10, -26.6], [9.4, 10, -26.6]] }, { t: 'shot', route: [[3.6, 10, -45.6]], face: PI },
  { t: 'smg', cap: true, route: [[0, 0, -21.8], [-7, 0, -32.6], [-9.5, 5, -45.5], [12.5, 5, -45.5], [12.5, 5, -27], [9.5, 10, -41], [12.5, 10, -40], [12.5, 10, -30], [9.5, 10, -41], [9.5, 5, -26.8], [-12.5, 5, -27], [-12.5, 5, -45.5]] },
  // off duty in the guardroom. They are the ones who answer the alarm, so nobody comes if they are dealt with first
  { t: 'grunt', route: [[-8, 0, -55.6]], face: PI }, { t: 'smg', route: [[10.4, 0, -64.6]], face: 0 }, { t: 'grunt', route: [[-9.6, 0, -64.8], [-4, 0, -63], [4, 0, -63.4]] }, { t: 'shot', route: [[8, 0, -52.2]], face: 0 },
  { t: 'grunt', route: [[11.8, 5, -64], [2.6, 5, -65], [-2.4, 5, -59], [-11.8, 5, -64]] }, { t: 'smg', route: [[6.2, 5, -19], [6.2, 5, -12.4], [2.6, 5, -12], [6.2, 5, -12.4], [6.2, 5, -19], [11.4, 5, -21.4]] }, // the gallery and the cold store
];
const HOLD = [['grunt', -3, -61], ['smg', 3.4, -62], ['shot', -6.4, -57], ['smg', 6.6, -57.6]]; // who is dug in later
const BAGS = [[5.2, 5, -21.8], [10, 5, -18.6], [12.4, 5, -20.4], [-12.6, 5, -34], [11.6, 5, -50], [-11.6, 10, -24], [9.5, 10, -40.4], [-5.2, 10, -45.4], [-5.6, 10, -60.5], [12.6, 0, -34.4], [5.6, 0, -45], [-3, 0, -22.6]]; // some on the way to each winch
const SIREN = [new THREE.Color('#ff5a5a'), new THREE.Color('#5a86ff')], DARK = new THREE.Color('#15181d'), tint = new THREE.Color();

export function makeMission(api) {
  const { G, P, scene, spray, play, near, toast, save, addItem, foes, rumble } = api, tA = new V(), tB = new V();
  const M = { title: 'Mission 1: Before Sunrise', phase: 'hit', power: true, alarm: false, clock: 0, lit: 0, open: [false, false, false], tan: 0.3, jam: null, full: false, lamps: LAMPS.map(([x, y, z, nx]) => ({ x, y, z, nx, on: false })), near: null, film: null, card: false, turning: null, sound: { rain: 0, hum: 0, siren: 0 }, hot: false };
  const doc = M.doc = makeDoctor(api, M);
  let glass, cutT, open, unlocked, told, ride, sirenT, slide, turned, notchT, blackT, safe, safeT, debris = [], marks = [], bloods = [], fly = [], stage, stageT, lostOne, torchC, chains, beamT, capMark, radioT, kill, lampT, helped, shaftAt, nerveT, shotsLeft, burstT, bursts, chainHp, raised, clean, calmT = 0, radio = [], radioBusy = 0;
  M.inSun = p => sunAt(M, p);
  const tell = (key, ...lines) => { if (helped[key]) return; helped[key] = true; radio.push(...lines); };
  function words(dt) {
    if (radioBusy > 0) { radioBusy -= dt; return; }
    if (!radio.length) return;
    radio[0][0] -= dt;
    if (radio[0][0] > 0) return;
    const [, who, text, t] = radio.shift();
    say(who, text, t);
    radioBusy = t;
    if (who === 'Wren' || who === 'Wren') play('beep', 0.2);
  }

  // ================ starting from a checkpoint ================
  // 0 the balcony, 1 a way to his floor is open, 2 he is down, 3 he has risen, 4 after each winch, 5 the last fight
  M.snap = () => ({ card: M.card, unlocked, open: M.open.slice(), chains: chains.slice(), dead: foes().filter(f => f.dead && f.id !== undefined).map(f => f.id), body: doc.body(), alarm: M.alarm, edgy: M.edgy, raised, clean, key: (c => c && [c.m.position.x, c.y, c.m.position.z])(api.items().find(i => i.type === 'card')), men: M.phase === 'hit' ? [] : survivors(true).map(f => [f.type, ...f.ch.pos.toArray().map(v => +v.toFixed(2)), f.dug ? 1 : 0, f.id ?? -1]), tan: M.tan, helped: { ...helped }, hp: M.phase === 'final' ? Math.round(doc.hp()) : 0 });
  M.load = (n, m = {}) => {
    const kept = turned && M.phase === 'roof' && n >= 3 && n < 5 ? turned : null; refs.sunrise.visible = refs.glare.visible = false; M.phase = n < 2 ? 'hit' : n < 3 ? 'out' : n < 5 ? 'roof' : 'final'; M.power = n < 3; M.alarm = false; M.edgy = !!m.edgy; raised = !!m.raised; clean = !!m.clean; calmT = 0; M.card = !!m.card; M.open = m.open ? m.open.slice() : [false, false, false]; M.lit = M.open.filter(Boolean).length; M.tan = m.tan || MISSION.tan[0]; M.full = false; M.near = M.film = M.turning = null; chains = m.chains ? m.chains.slice() : [true, true, true]; helped = m.helped || {}; radio = []; radioBusy = 0;
    if (M.lit === 3 && M.phase === 'roof') M.phase = 'final'; if (M.phase === 'final') M.tan = MISSION.tan[4]; M.jam = M.lit === 3 ? chains.map(c => c ? MISSION.jam : WELL1) : null;
    glass = 'shut'; cutT = -1; open = told = sirenT = blackT = safeT = stage = stageT = beamT = lampT = 0; ride = lostOne = null; slide = M.open.map(o => o ? 1 : 0); turned = M.open.map((o, i) => o ? 1 : kept?.[i] < 1 ? kept[i] : 0); safe = null; radioT = nerveT = shotsLeft = burstT = bursts = 0; kill = null; shaftAt = -9; chainHp = [0, 1, 2].map(() => MISSION.chain);
    const g = refs.glass; g.pane.visible = g.lock.visible = true; g.mesh.position.x = 0; g.box.off = g.lockBox.off = false; if (n > 0) { glass = 'open'; open = 1; g.mesh.position.x = 2.55; g.box.off = g.lockBox.off = true; }
    unlocked = n > 1 || !!m.card && !!m.unlocked; setDoor('O', unlocked, true); readers(M.card || n > 1);
    for (const o of props) { o.dead = false; o.mesh.visible = true; o.box.off = false; } for (const b of refs.barricade) { const on = M.phase === 'roof' && !M.open[0] && (!m.men || m.men.some(q => q[4])); b.dead = !on; b.mesh.visible = on; b.box.off = !on; }
    for (const a of [debris, marks, bloods, fly]) { for (const d of a) d.m.removeFromParent(); a.length = 0; } torchC?.removeFromParent(); torchC = null; capMark?.removeFromParent(); capMark = null;
    steel(M.power, true); power(M.power); roof(0, true); for (const s of refs.sirens) s.g.visible = false; refs.dark.open = refs.dark.want = 0; refs.dark.mesh.position.y = 0; refs.trolley.position.copy(ZIP.a).setY(ZIP.a.y - 0.3); refs.cable(ZIP.a);
    M.lamps.forEach((l, i) => { l.on = !M.power && !(M.lit > 1 && i % 3 === 1); refs.lamps[i].visible = l.on; });
    refs.fallen.off = true; refs.chains.forEach((c, i) => { const on = M.phase === 'final' && chains[i]; c.mesh.visible = c.foot.visible = on; c.box.off = !on; });
    refs.winches.forEach((w, i) => { w.light.material.color.set(M.open[i] ? '#4fe0a0' : '#ff4a30'); w.wheel.rotation.z = 0; });
    refreshGrid(-16, -70, 16, 4);
    if (M.phase === 'hit') { const dead = new Set(m.dead || []); GUARDS.forEach((g, i) => { if (dead.has(i) || g.cap && M.card) return; const s = g.cap && n ? 1 : 0, r = g.route[s], f = api.spawn(g.t, r[0], r[2], 0, null, false, g.face ?? rand(0, 6.28), r[1]); Object.assign(f, { id: i, route: g.route, ri: s + 1, face: g.face ?? 0, cap: !!g.cap, hold: rand(0, 2) }); if (g.cap) { f.maxHp = f.hp = 130; capMark = key(); } }); }
    for (let [t, x, y, z, dug, id] of n > 1 && m.men || []) { const g = n === 2 && !dug && GUARDS[id]; if (g) [x, y, z] = g.route[0]; const f = api.spawn(t, x, z, 0, null, !!dug, undefined, y); if (dug) digIn(f); else if (n > 2) panicked(f); else Object.assign(f, { route: g ? g.route : [[x, y, z]], ri: 1, face: g?.face ?? f.ch.yaw }); f.id = id < 0 ? undefined : id; } // the guards who were left when it was saved. Before the blackout they are back at their posts, so they don't all wait in one place
    if (M.phase === 'roof') { bags(); if (!M.open[0] && !m.men) hold(); } if (M.phase === 'final') { P.bags = 0; supplies(); }
    if (M.phase === 'hit' && !M.card && m.dead?.some(i => GUARDS[i]?.cap)) { const c = GUARDS.find(g => g.cap).route[0]; addItem('card', ...(m.key || c), 0); } // the captain is dead and nobody has picked up the key yet
    doc.load(M.phase, m.body, m.hp);
  };
  const readers = on => { for (const r of refs.reader) r.traverse(o => { if (o.material) o.material.color.set(on ? '#4fe0a0' : '#ff4a30'); }); };
  const key = () => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.02), new THREE.MeshBasicMaterial({ color: '#4fe0a0' })); scene.add(m); return m; };
  const supplies = () => { for (const [t, x, z] of [['med', -9, -29.5], ['med', 9.4, -44.4], ['ammo', 0, -28.6], ['ammo', -10.6, -44.4], ['ammo', 10.4, -30.4]]) addItem(t, x, 0, z, 0); }; // for the last fight
  const bags = () => { for (const [x, y, z] of BAGS) addItem('bag', x, y, z, 0); };
  const digIn = f => { f.keep = [-13, 13, -65.4, -49.4]; f.hp = f.maxHp *= 1.3; f.dug = true; }, hold = () => { for (const [t, x, z] of HOLD) digIn(api.spawn(t, x, z, 0, null, true, 0, 0)); };
  const clearItems = type => { const l = api.items(); for (let i = l.length - 1; i >= 0; i--) if (l[i].type === type) { l[i].m.removeFromParent(); l.splice(i, 1); } };
  function power(on) {
    for (const id in refs.parts) for (const m of refs.parts[id]) if (m.userData.kind === 'glowPower') { m.material.color.set(on ? '#ffffff' : '#15181d'); } refs.ring.material.color.copy(on ? new THREE.Color('#ffe3b0') : DARK);
    refs.fridge.intensity = on ? 9 : 0; refs.lamp.intensity = on ? 24 : 0;
  }
  function steel(up, snap) { refs.steel.want = up ? 1 : 0; if (!snap) return; refs.steel.open = refs.steel.want; steelTo(refs.steel.open); }
  function steelTo(k) { const e = ease(clamp(k, 0, 1)); for (const [q, h] of [[refs.steel, 4.7], [refs.steel2, 2.7], [refs.steel3, 2.1]]) { q.mesh.position.y = h * e; q.mesh.visible = k < 1; q.box.off = k >= 1; } }

  // ================ the roof, the sun and the beam ================
  function roof(dt, snap) {
    let moved = snap; for (let i = 0; i < 3; i++) { const to = M.open[i] ? 1 : 0; if (slide[i] !== to || snap) { slide[i] = snap ? to : Math.min(1, slide[i] + dt / 3.2); moved = true; refs.roof[i].leaves.forEach((m, j) => { m.position.z = 23.4 * ease(slide[i]); m.visible = slide[i] < 1; }); } }
    const jam = !!M.jam; refs.jam.visible = jam && !M.full || beamT > 0; refs.jamLeaf.forEach((m, i) => { m.visible = jam && M.jam[i] > WELL1 && !M.full; });
    const fly = Math.abs(M.tan - shaftAt) > 0.004 || moved; if (!fly) return; shaftAt = M.tan;
    refs.shafts.forEach((s, i) => { // where the light comes in, and where it lands
      s.visible = M.open[i] && slide[i] > 0.2; if (!s.visible) return; const x0 = -14 + i * LANE, x1 = x0 + LANE, zE = M.jam && !M.full ? M.jam[i] : WELL1, w = (WELL0 - zE) * ease(slide[i]), zW = zE + w, T = M.tan, yW = ROOF - (WELL0 - zE) * T, pts = yW > 0 ? [[ROOF, zE], [ROOF, zW], [ROOF - (WELL0 - zW) * T, WELL0], [yW, WELL0], [yW, WELL0]] : [[ROOF, zE], [ROOF, zW], [Math.max(0, ROOF - (WELL0 - zW) * T), WELL0], [0, WELL0], [0, zE + ROOF / T]];
      const a = s.geometry.attributes.position; pts.forEach(([y, z], j) => { a.setXYZ(j, x0, y, z); a.setXYZ(j + 5, x1, y, z); }); a.needsUpdate = true; });
  }

  // ================ noise, and who hears it ================
  M.heard = (p, r) => doc.heard(p, r);
  M.prey = f => doc.preyFor(f);
  function noise(x, z, y = 0) { api.hear({ x, y, z }, MISSION.hear, true); }

  // ================ the glass door ================
  function openGlass(how) {
    if (glass !== 'shut') return; const g = refs.glass; glass = how; cutT = -1; g.box.off = g.lockBox.off = true; refreshGrid(-3, -7, 3, -3);
    if (how === 'smashed') { g.pane.visible = false; for (let i = 0; i < 7; i++) spray(tA.set(rand(-1.2, 1.2), rand(0.3, 2.4), -5), { x: 0, y: 0, z: -0.6 }, 12, i % 2 ? '#dff1f7' : '#9fc6d6', { speed: 3, spread: 0.7, size: 0.07, life: 1.3 }); play('glass'); noise(0, -5); }
    else play('glide'); if (how === 'shot') { g.lock.visible = false; spray(tA.set(1.1, 1.15, -4.9), { x: 0, y: 0.4, z: 0.6 }, 26, '#ffcf8a', { speed: 4, life: 0.4, size: 0.03 }); play('clang'); noise(0, -5); }
  }
  M.shot = (box, dmg = 0, at = P.ch.pos) => { if (box.target === 'glass') openGlass('smashed'); else if (box.target === 'lock') openGlass('shot'); else if (box.target === 'chain') { const i = refs.chains.findIndex(c => c.box === box); if (!chains[i]) return; spray(at, { x: 0, y: 0.6, z: 0 }, 9, '#ffcf8a', { speed: 4, size: 0.025, life: 0.35 }); play('chain', 0.45); if ((chainHp[i] -= dmg) <= 0) M.snapChain(i); } };
  M.smash = (o, dir) => { // furniture breaks into its boxes
    if (o.dead) return; o.dead = true; o.mesh.visible = false; o.box.off = true; const b = o.box, y = b.y0, m = lambert({ color: o.color }), c = tB.set((b.x0 + b.x1) / 2, y + 0.8, (b.z0 + b.z1) / 2); near('crash', c); const d = c.distanceTo(P.ch.pos); if (d < 12) { G.shake = Math.max(G.shake, 0.35); rumble(0.8, 160); }
    for (let i = 0; i < 12; i++) { const s = [rand(0.2, 0.75), rand(0.04, 0.1), rand(0.12, 0.35)], d = new THREE.Mesh(new THREE.BoxGeometry(...s), m); d.castShadow = true; d.position.set(rand(b.x0, b.x1), rand(y + 0.3, b.y1), rand(b.z0, b.z1)); scene.add(d); debris.push({ m: d, y, v: new V(dir.x * rand(2, 7) + rand(-2, 2), rand(1.5, 5), dir.z * rand(2, 7) + rand(-2, 2)), r: new V(rand(-9, 9), rand(-9, 9), rand(-9, 9)) }); }
    while (debris.length > 90) debris.shift().m.removeFromParent(); spray(c, { x: dir.x, y: 0.6, z: dir.z }, 30, o.color, { speed: 5, spread: 1, size: 0.07, life: 0.9 }); refreshGrid(b.x0 - 1, b.z0 - 1, b.x1 + 1, b.z1 + 1); if (P.cover && d < 4) { P.cover = null; P.mode = 'run'; }
  };

  // ================ guards ================
  M.killed = (f, dir) => {
    if (f.cap && M.phase === 'hit') { capMark?.removeFromParent(); capMark = null; const p = f.ch.pos; addItem('card', p.x, groundAt(p.x, p.z, p.y + 0.3), p.z, 0); f.cap = false; }
    if (!f.hitBy || f.hitBy === 'execute' || !dir) return; // knocked over a railing?
    const r = raycast(tA.copy(f.ch.pos).setY(f.ch.pos.y + 0.5), tB.copy(dir).setY(0).normalize(), 1.7, { rail: true, skip: b => !b.rail }); if (r) over(f, tB);
  };
  function over(f, d) { const v = f.ch.rag?.v; if (v) for (const q of v) { q.x += d.x * 4.2; q.z += d.z * 4.2; q.y += 4.6; } } M.over = over;
  M.took = () => { if (M.phase !== 'hit') return; M.card = true; toast('The captain\'s key'); play('beep'); api.sting('step'); readers(true); save(1); tell('key', [0.4, 'Wren', 'That key opens the office. Try not to wake the whole tower.', 3.4]); };
  function alarm() { tell('alarm', [0.3, 'Wren', 'Cover compromised. Security teams converging.', 3]); M.alarm = raised = true; M.edgy = rule.wary; G.alarms++; play('alarm'); const seen = foes().find(f => !f.dead && f.los && f.known && f.type !== 'lind')?.known || P.ch.pos, more = foes().some(f => !f.dead && f.id > 11 && f.id < 16); toast(more ? 'The alarm is out. The guardroom is coming' : 'The alarm is out, but the guardroom is empty'); for (const f of foes()) if (!f.dead && f.state === 'calm' && f.type !== 'lind') { f.state = 'fight'; f.react = rand(0.5, 2); f.path = null; api.know(f, seen, true); } calmT = 0; doc.alarm(); }
  M.guardDies = (o, dir) => { const c = o.ch; if (o.panic) { doc.f.fed = rand(...MISSION.fed); tell('panicGuard', [0.2, 'Guard', 'He was dead!', 1.8], [0.1, 'Dr. Lindqvist', 'So did I.', 1.8]); } o.dead = true; o.hitBy = undefined; near('slash', c.pos, 0.9); near('scream', c.pos, 0.9, 40); spray(c.p[J.chest], { x: dir.x, y: 0.6, z: dir.z }, 26, '#8d1512', { speed: 5, spread: 0.6, size: 0.045, life: 0.6 }); c.ragdoll(tB.set(dir.x * 6, 3.4, dir.z * 6).clone(), 1.2); };

  // ================ after the kill ================
  M.fell = b => { if (M.phase !== 'hit') return; M.phase = 'out'; clean = !raised; kill = { t: 0 }; unlocked = true; setDoor('O', true); readers(true); clearItems('card'); capMark?.removeFromParent(); capMark = null; for (const f of foes()) f.cap = false; radio.length = 0; radioBusy = 0; tell('research', [0.6, 'Wren', 'He is down. Get back to the balcony.', 3]); }; // his body has come to rest
  function blackout() {
    M.phase = 'dark'; blackT = 1.5; play('powerdown'); stage = 0; stageT = 0; P.slow = false; M.alarm = false;
    if (rule.clean && clean) { P.charge = 100; P.bags = 2; toast('Nobody raised the alarm. Full charge, two blood bags'); }
    if (clean && survivors().length) tell('spared', [0.6, 'Wren', 'They will remember that you let them live.', 3]);
  }
  function darkness() { tell('signal', [0.4, 'Wren', 'His signal just moved through the tower. The drug is making him hunt by sound.', 4]); // the lamps are out: the guards who are left lose their heads, and the steel comes down (see M.step)
    M.power = false; power(false); setDoor('O', true, true); for (const f of survivors()) panicked(f); doc.vanishBody(); trail(); refreshGrid(-16, -70, 16, 4);
  }
  // A pool where he lay, and smears that lead to the nearest wall and up it.
  const stain = (x0, y0, z0, x1, y1, z1, c = '#4d0a0f') => { const m = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.006, x1 - x0), Math.max(0.006, y1 - y0), Math.max(0.006, z1 - z0)), lambert({ color: c })); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.receiveShadow = true; scene.add(m); marks.push({ m }); return m; };
  const drops = (p, r) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 18), lambert({ color: '#4d0a0f' })); m.rotation.x = -PI / 2; m.position.set(p.x, p.y + 0.034 + marks.length * 0.0004, p.z); m.scale.y = rand(0.7, 1); m.rotation.z = rand(0, 6); m.receiveShadow = true; scene.add(m); marks.push({ m }); };
  function trail() {
    const b = doc.body(); drops(b, 0.62); drops({ x: b.x + 0.5, y: b.y, z: b.z + 0.3 }, 0.25); let best = null;
    for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const h = raycast(tA.set(b.x, b.y + 1, b.z), { x, y: 0, z }, 30, { glass: true, skip: q => !q.wall && !q.prop }); if (h && h.box.wall && (!best || h.t < best.t)) best = { t: h.t, x, z }; }
    if (!best) return; for (let d = 0.8; d < best.t; d += rand(0.35, 0.7)) drops({ x: b.x + best.x * d + rand(-0.12, 0.12), y: groundAt(b.x + best.x * d, b.z + best.z * d, b.y + 0.3), z: b.z + best.z * d + rand(-0.12, 0.12) }, rand(0.06, 0.2));
    const wx = b.x + best.x * (best.t - 0.012), wz = b.z + best.z * (best.t - 0.012), ax = !!best.x; for (let y = 0.1; y < 4.3; y += rand(0.35, 0.55)) for (const s of [-1, 1]) { const u = s * 0.24 + rand(-0.08, 0.08), l = rand(0.18, 0.42), w = rand(0.05, 0.09); for (const k of [-0.055, 0, 0.055]) stain(ax ? wx - 0.004 : wx + u + k - w / 5, b.y + y, ax ? wz + u + k - w / 5 : wz - 0.004, ax ? wx + 0.004 : wx + u + k + w / 5, b.y + y + l, ax ? wz + u + k + w / 5 : wz + 0.004); }
  }
  // Across the Well, one of the guards who are left on that floor is pulled up into the dark, flashlight and all.
  const BEAM = 9;
  function snatch() {
    const me = P.ch.pos, far = me.z > -36, at = new V(me.x > 0 ? -3.2 : 3.2, me.y > 7 ? 5 : me.y > 2 ? 0 : 5, far ? -45.2 : -26.8), fl = storey(at.y + 0.2), q = survivors().filter(f => storey(f.ch.pos.y + 0.2) === fl && !clearLine(P.ch.p[J.head], f.ch.p[J.chest], {}))[0]; if (!q) { stage = 2; stageT = 0; return; } // nobody is left there to be taken
    const f = q, c = f.ch; f.actor = true; f.panic = f.path = f.kb = null; c.crouch = 0; c.yaw = far ? PI : 0; c.pos.copy(at); c.setWeapon('pistol'); c.gun.visible = false; c.aimW = 1; c.alert = true; // the flashlight is held up like a pistol
    torchC = new THREE.Group(); const cone = new THREE.Mesh(new THREE.ConeGeometry(1.35, BEAM, 28, 1, true).translate(0, -BEAM / 2, 0).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#fff3d0', transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })), spot = new THREE.Mesh(new THREE.CircleGeometry(1.35, 28), new THREE.MeshBasicMaterial({ color: '#fff3d0', transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.026, 0.2, 10).rotateX(PI / 2), lambert({ color: '#20262b' })), bulb = new THREE.Mesh(new THREE.CircleGeometry(0.034, 12).translate(0, 0, 0.102), new THREE.MeshBasicMaterial({ color: '#fffbe8' })); torchC.add(cone, spot, tube, bulb); torchC.userData = { cone, spot }; scene.add(torchC);
    lostOne = { f, at, t: 0, yaw: far ? PI : 0, v: 0, roll: 0, up: 0 }; const eye = me.clone().add(tA.set(at.x > me.x ? 0.5 : -0.5, 1.75, 0)), look = at.clone(); look.y += 1.4; api.resetMove(P); P.reload = 0; P.ready = null; P.slow = false; snatchStep(0.01);
    M.film = { cam: cam => { cam.position.copy(eye); const w = 26 - Math.min(3, lostOne.t) * 1.6; look.lerp(tA.set(at.x, at.y + 1.4 + clamp(lostOne.t - 2, 0, 0.6) * 2.4, at.z), 0.06); if (cam.fov !== w) { cam.fov = w; cam.updateProjectionMatrix(); } cam.lookAt(look); } }; P.yaw = Math.atan2(-(at.x - me.x), -(at.z - me.z)); P.pitch = 0; P.ch.a.face = P.ch.yaw = P.yaw;
  }
  function shine(d, on = 1) { // points the beam along d and ends it at the first wall
    tB.copy(torchC.position).add(d); torchC.lookAt(tB); const h = raycast(torchC.position, d, BEAM, {}), k = (h ? Math.max(0.3, h.t - 0.05) : BEAM) / BEAM, { cone, spot } = torchC.userData; cone.scale.setScalar(k); spot.visible = !!h && on > 0; spot.position.z = BEAM * k; spot.scale.setScalar(k); cone.material.opacity = 0.13 * on; spot.material.opacity = 0.3 * on;
  }
  function snatchStep(dt) {
    const q = lostOne, c = q.f.ch, t0 = q.t, t = q.t += dt, hit = a => t0 < a && t >= a;
    if (!c.rag) { // sweeps the beam along the gallery, hears something, and looks up
      q.up += ((t > 1.6 ? 0.85 : -0.12) - q.up) * (1 - Math.exp(-dt * 9)); c.yaw = q.yaw + Math.sin(t * 2.2) * 0.7 * (t > 1.6 ? 0.4 : 1); c.aimW = 1; c.vel.set(0, 0, 0); c.aim.set(-Math.sin(c.yaw), q.up, -Math.cos(c.yaw)).normalize(); c.animate(dt); torchC.position.copy(c.p[J.haR]).addScaledVector(c.aim, 0.09); shine(c.aim);
    }
    if (hit(1.55)) near('creak', q.at, 1, 60); if (hit(2.15)) { near('scream', q.at, 1.2, 70); near('swing', q.at, 1.2, 60); c.ragdoll(tB.set(0, 6, 0).clone(), 1.7); spray(c.p[J.chest], { x: 0, y: 1, z: 0 }, 22, '#7d1512', { speed: 3, size: 0.045, life: 0.7 }); q.dir = c.aim.clone(); q.side = Math.random() < 0.5 ? 1 : -1; }
    if (c.rag) { // he goes up by the shoulders, the flashlight falls, rolls and dies
      for (const i of [J.head, J.chest, J.shL, J.shR]) { const v = c.rag.v[i]; v.y = 8.5; v.x *= 0.6; v.z *= 0.6; } if (c.group.visible) c.stepRag(dt); if (c.p[J.head].y > q.at.y + 4.2) c.group.visible = false;
      const T = torchC.position, floor = groundAt(q.at.x, q.at.z, q.at.y + 0.2) + 0.04; q.v -= 9.8 * dt; T.y += q.v * dt; if (T.y < floor) { T.y = floor; if (q.v < -1.5) near('plink', q.at, 1.2, 60); q.v = q.v < -1.5 ? -q.v * 0.3 : 0; } const low = T.y < floor + 0.02, age = t - 2.15; q.roll += dt * 9 * Math.exp(-age * 1.8) * q.side; T.x += dt * 0.7 * q.side * Math.exp(-age * 1.8);
      const a = q.yaw + 0.5 * q.side + q.roll * 0.35; tA.set(-Math.sin(a), low ? 0.02 : Math.sin(q.roll * 1.6) * 0.8, -Math.cos(a)).normalize(); q.dir.lerp(tA, 1 - Math.exp(-dt * 12)).normalize(); shine(q.dir, t < 3.2 ? 1 : t > 3.62 ? 0 : Math.sin(t * 90) > 0 ? 0.9 : 0.15);
    }
    if (hit(2.95)) near('thud', q.at, 1.1, 60); if (t > 3.9) { c.remove(); api.setFoes(foes().filter(f => f !== q.f)); lostOne = null; M.film = null; stage = 2; stageT = 0; }
  }

  // ================ the guards who are left ================
  const survivors = dug => foes().filter(f => f.type !== 'lind' && !f.dead && !f.actor && (dug || !f.dug));
  function panicked(f) { Object.assign(f, { panic: { hide: rand(0, 2), again: 0, yell: rand(2, 8), fast: true, ph: rand(0, 6), shot: rand(2, 6), see: 0, left: 0 }, state: 'calm', hunt: false, known: null, go: null, route: null, path: null, see: 0, heard: 0, burst: 0, tell: 0, cap: false }); }
  // In the dark they lose their nerve. They run from Lindqvist and cower where they think he won't look, and now and then one stops to fire a few wild shots at him or the player.
  // Their state stays calm, so the player can execute them from any side, also while they shoot.
  M.panic = (f, dt, follow, turn, me, dist) => {
    const q = f.panic, c = f.ch, d = M.phase === 'dark' || M.phase === 'dawn' ? null : doc.pos(), scared = !!d && Math.abs(d.y - c.pos.y) < 2 && d.distanceTo(c.pos) < MISSION.scare; f.state = 'calm'; f.see = 0; c.alert = true; q.again -= dt; q.yell -= dt; q.shot -= dt;
    const him = me !== P.ch, dx = me.pos.x - c.pos.x, dz = me.pos.z - c.pos.z, ahead = (-Math.sin(c.yaw) * dx - Math.cos(c.yaw) * dz) / (dist || 1) > 0.2, sees = f.los && !M.film && dist < MISSION.wild && (him || P.hp > 0 && P.mode !== 'exec' && (dist < 3 || ahead && dist < (P.crouch ? 6 : MISSION.wild))); q.see = sees ? q.see + dt : Math.max(0, q.see - dt);
    if (!f.tell && !f.burst && q.see > 0.5 && q.shot <= 0 && !(him && dist < 4) && foes().filter(o => o.panic && !o.dead && (o.tell > 0 || o.burst > 0)).length < 2) { f.tell = 0.8; f.burst = Math.ceil(rand(0, f.type === 'smg' ? 4 : f.type === 'shot' ? 1 : 2)); f.path = null; play('tick', 0.5); }
    if (f.tell > 0 || f.burst > 0) { // stops, brings the gun up with shaking hands, fires and runs
      c.crouch += (0 - c.crouch) * Math.min(1, dt * 10); c.aimW += (1 - c.aimW) * Math.min(1, dt * 7); turn(Math.atan2(-dx, -dz) + Math.sin(M.clock * 13 + q.ph) * 0.07, 9);
      if (f.tell > 0) f.tell = Math.max(0, f.tell - dt); else if (!f.los || him && dist < 3) f.burst = 0; else if (f.cool <= 0) { api.foeShoot(f, dist); f.burst--; f.cool = f.d.gap * 1.5; }
      if (!f.tell && !f.burst) { q.shot = rand(...MISSION.nerve); q.again = 0; q.hide = 0; q.fast = true; } return;
    }
    c.aimW += (0 - c.aimW) * Math.min(1, dt * 7);
    if (scared && q.yell <= 0) { q.yell = rand(5, 9); near('scream', c.pos, 0.5, 34); }
    if (scared && q.again <= 0 || !f.path && (q.hide -= dt) <= 0) { q.again = 1.6; q.fast = scared || Math.random() < 0.5; f.path = hideout(c.pos, scared ? d : null); q.hide = 1; }
    if (f.path) { if (follow(q.fast ? 4.7 : 2.6)) { f.path = null; q.hide = rand(7, 16); } if (c.vel.lengthSq() > 0.1) turn(Math.atan2(-c.vel.x, -c.vel.z), 9); }
    else { c.crouch += (1 - c.crouch) * Math.min(1, dt * 16); turn(c.yaw + Math.sin(M.clock * 1.7 + q.ph) * 0.9, 2); } // looking over both shoulders
  };
  function hideout(p, d) { // a way to somewhere else on this storey: away from him if he is near, and not the open floor of the Well
    let best = null, bs = -1e9; for (let i = 0; i < 12; i++) { const c = cellAt(rand(-13, 13), rand(-66, -6), p.y); if (!isOpen(c)) continue; const q = cellPos(c), l = Math.hypot(q.x - p.x, q.z - p.z); if (Math.abs(q.y - p.y) > 0.6 || l < 3 || q.y < 1 && q.z < WELL0 && q.z > WELL1) continue; const s = (d ? Math.hypot(q.x - d.x, q.z - d.z) * 1.5 : 0) - l * 0.6 + rand(0, 5); if (s > bs) { bs = s; best = q; } }
    return best && findPath(p.x, p.z, best.x, best.z, undefined, p.y, best.y)?.slice(1) || null;
  }
  M.quarry = () => { let b = null, bs = 1e9; for (const f of survivors()) { const s = Math.abs(f.ch.pos.distanceTo(P.ch.pos) - 13) + Math.abs(f.ch.pos.y - P.ch.pos.y); if (s < bs) { bs = s; b = f; } } return b && b.ch.pos.clone(); }; // the one he goes for next: near enough for the player to see or hear it

  function wayOut(p) { // a barricade can be pulled down from inside the guardroom, or by anyone once nobody is left behind it
    const inside = p.z < WELL1 - 0.5; if (p.y > 2 || Math.abs(p.z - WELL1) > 2.6 || M.turning) return; const b = refs.barricade.find(b => !b.dead && Math.abs((b.box.x0 + b.box.x1) / 2 - p.x) < 1.7);
    if (b && (inside || !foes().some(f => f.dug && !f.dead))) M.near = { t: 'Pull the barricade down', go: () => { if (P.hp > 0) { M.smash(b, { x: 0, z: inside ? 1 : -1 }); M.heard(p, 30); } } };
  }
  function nerves(dt, p) { // the four behind the barricades shoot at any sound outside, and that brings him
    nerveT -= dt; if (M.open[0] || shotsLeft < 1 && (nerveT > 0 || p.y > 3 || p.z > WELL1 + 9 || p.z < WELL1 || !refs.barricade.every(b => !b.dead))) return; const men = foes().filter(f => f.dug && !f.dead); if (!men.length) { shotsLeft = 0; return; }
    if (shotsLeft < 1) { shotsLeft = 7; nerveT = rand(9, 12); return; } if ((burstT -= dt) > 0) return; burstT = 0.11; shotsLeft--; const x = p.x < 0 ? -7.7 : 7.7, s = tA.set(x + rand(-0.9, 0.9), rand(0.6, 2.2), WELL1 + 0.35); near('smg', s, 0.8, 50); spray(s, { x: 0, y: 0.2, z: 1 }, 5, '#ffcf8a', { speed: 6, spread: 0.4, size: 0.025, life: 0.3 }); if (!shotsLeft) doc.shots({ x, y: 0, z: WELL1 - 5 }, ++bursts > 1);
  }

  // ================ the winches ================
  M.stop = () => { if (!M.turning) return; M.turning = null; if (P.ch.gun) P.ch.gun.visible = !!P.ch.weapon; };
  const SPIN = 17; // how far a wheel goes round in all, in radians
  function winchStep(dt) {
    const p = P.ch.pos; refs.winches.forEach((w, i) => { if (M.open[i] || M.phase !== 'roof') return; const by = Math.abs(p.y - w.y) < 1 && Math.hypot(p.x - w.fx, p.z - w.fz) < 1.5 && (held.use || !M.turning); if (!by) { if (turned[i] > 0 && M.turning?.i !== i) turned[i] = Math.max(0, turned[i] - dt * 0.004); return; }
      const pct = Math.round(turned[i] * 100); M.near = { t: M.turning ? `Turning the winch, ${pct}%` : pct ? `Hold to turn the winch, ${pct}% done` : 'Hold to turn the winch', go: () => { if (P.hp <= 0 || M.turning || !['run', 'cover'].includes(P.mode)) return; M.turning = { i }; notchT = 0; helped.turn = true; P.crouch = false; } }; });
    const q = M.turning; if (!q) return; const w = refs.winches[q.i], c = P.ch; if (!held.use || P.hp <= 0 || P.mode !== 'run' && P.mode !== 'cover') { M.stop(); return; } // it turns for as long as the button is held
    P.mode = 'run'; P.cover = null; tA.set(w.x + Math.sin(w.yaw) * 0.8, w.y, w.z + Math.cos(w.yaw) * 0.8).sub(p).setY(0); if (tA.length() > 0.04) p.addScaledVector(tA, Math.min(1, dt * 6)); c.vel.set(0, 0, 0); c.work = { x: w.x, y: w.y + 1.05, z: w.z, yaw: w.yaw, a: turned[q.i] * SPIN };
    turned[q.i] = Math.min(1, turned[q.i] + dt / MISSION.turn); w.wheel.rotation.z = -turned[q.i] * SPIN; if ((notchT -= dt) <= 0) { notchT = MISSION.notch; play('ratchet', 0.9); doc.called(w, turned[q.i]); G.shake = Math.max(G.shake, 0.04); }
    if (turned[q.i] >= 1) opened(q.i);
  }
  function opened(i) {
    M.stop(); M.open[i] = true; M.lit++; helped.turn = true; const w = refs.winches[i]; w.light.material.color.set('#4fe0a0'); play('shutter', 1.2); play('slam2', 0.5); api.sting('step'); G.shake = Math.max(G.shake, 0.4); rumble(1, 400); M.sunTo = MISSION.tan[M.lit]; doc.lit(M.lit);
    if (M.lit === 1) tell('winch1', [0.4, 'Wren', 'Open the roof. Sunlight weakens the drug in his blood.', 3.4]); else if (M.lit === 2) tell('winch2', [0.4, 'Wren', 'Roof machinery is not a mission objective.', 2.6], [0.1, 'Ivaan', 'It is now.', 1.4]); else tell('winch3', [0.4, 'Wren', 'Roof is open. Break the chains and put him in the light.', 3.6]);
    if (M.lit < 3) { save(4); toast(`Checkpoint saved. ${3 - M.lit} ${M.lit === 2 ? 'winch' : 'winches'} left`); return; }
    M.phase = 'final'; M.jam = [MISSION.jam, MISSION.jam, MISSION.jam]; M.sunTo = MISSION.tan[4]; refs.chains.forEach(c => { c.mesh.visible = c.foot.visible = true; c.box.off = false; }); refreshGrid(-9, -41, 9, -34); clearItems('bag'); P.bags = 0; if (P.ready === 'blood') P.ready = null; doc.toWell(); supplies(); tell('finalStart', [1, 'Dr. Lindqvist', 'You cannot save them all.', 2.4], [0.1, 'Ivaan', 'I only have to save the next one.', 2.6]); near('slam2', tA.set(0, 12, -40), 1.2, 80); save(5); toast('Checkpoint saved. The roof is stuck');
  }
  // ================ the chains ================
  M.chainAt = (p, r) => refs.chains.findIndex((c, i) => chains[i] && !c.box.off && Math.hypot(c.x - p.x, c.z - p.z) < r);
  M.chains = () => refs.chains.filter((c, i) => chains[i]); M.left = () => chains.filter(Boolean).length;
  M.snapChain = i => {
    chains[i] = false; const c = refs.chains[i]; c.box.off = true; c.foot.visible = false; fly.push({ m: c.mesh, v: 0, t: 0, keep: true }); play('chain', 1.2); play('slam2', 0.8); G.shake = Math.max(G.shake, 0.6); rumble(1, 400); spray(tA.set(c.x, 1, c.z), { x: 0, y: 1, z: 0 }, 40, '#ffb46a', { speed: 6, spread: 0.8, size: 0.035, life: 0.6 }); refreshGrid(c.x - 1.5, c.z - 1.5, c.x + 1.5, c.z + 1.5);
    M.jam[i] = WELL1; shaftAt = -9; save(5); toast('More light, and he is angrier. Checkpoint saved'); tell('chain' + i, [0.4, 'Wren', 'More light. He is weakening.', 2.6]);
  };
  M.defeat = () => { refs.chains.forEach((c, i) => { if (chains[i]) { chains[i] = false; c.box.off = true; c.foot.visible = false; fly.push({ m: c.mesh, v: 0, t: 0, keep: true }); M.jam[i] = WELL1; } }); beamT = 0.01; doc.beam(); radio.length = 0; radioBusy = 0; tell('defeat', [0.6, 'Dr. Lindqvist', 'Saint has the distribution keys. Vesper. Do not let him spread it further.', 4.4], [0.1, 'Wren', 'Pell can use this. Saint is at Vesper.', 3.4], [0.1, 'Ivaan', 'Then we go to Vesper.', 2.2]); }; // his health is gone: the beam comes down
  function beamStep(dt) { // the beam comes down and the light with it
    beamT += dt; const m = refs.jam, k = clamp(beamT / 1.15, 0, 1); m.position.y = -11.9 * k * k; m.rotation.z = 0.12 * Math.sin(k * PI); if (beamT - dt < 1.15 && beamT >= 1.15) { play('slam2', 1.4); play('boom', 0.5); G.shake = 0.9; rumble(1, 700); M.full = true; refs.fallen.off = false; refreshGrid(-14, -43, 14, -37); shaftAt = -9; for (let i = 0; i < 10; i++) spray(tA.set(rand(-13, 13), 0.3, -39.9), { x: 0, y: 0.8, z: 0 }, 10, '#c9b9a0', { speed: 4, spread: 1, size: 0.09, life: 1.6, g: 3 }); }
  }
  M.dawn = () => { M.phase = 'dawn'; openGlass('cut'); sirenT = 0; P.hp = P.maxHp; setRain(null); steel(true); play('shutter'); M.lamps.forEach((l, i) => { l.on = false; refs.lamps[i].visible = false; }); setDoor('O', true, true); }; // he is shut in the dark behind the wall

  // ================ blood bags ================
  M.toss = (to, from) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.32, 0.09), lambert({ color: '#a3141d' })); m.position.copy(from); scene.add(m); const T = clamp(from.distanceTo(to) / 11, 0.35, 1.1); fly.push({ m, t: 0, T, from: from.clone(), to }); play('swing', 0.6); helped.toss = true; };
  function burst(p) { tell('bloodDistract', [0.2, 'Dr. Lindqvist', 'There you are.', 1.8]); drops(p, 0.5); for (let i = 0; i < 5; i++) drops({ x: p.x + rand(-0.7, 0.7), y: p.y, z: p.z + rand(-0.7, 0.7) }, rand(0.06, 0.16)); spray(p, { x: 0, y: 1, z: 0 }, 26, '#8d1512', { speed: 3, spread: 1, size: 0.05, life: 0.7 }); near('squelch', p, 1.2); noise(p.x, p.z, p.y); if (!M.power) doc.smell(p); }

  // ================ every frame ================
  M.step = (dt, rdt) => {
    const p = P.ch.pos, z = p.z, out = outside(p); M.near = null; M.clock += dt; P.ch.work = null; if (!M.film) words(rdt); const day = M.lit > 0 || M.phase === 'dawn'; refs.sunrise.visible = refs.glare.visible = day; refs.sunrise.material.uniforms.day.value = clamp(0.35 + M.lit * 0.22, 0, 1); refs.glare.material.color.setRGB(1, 0.72 + M.lit * 0.05, 0.42 + M.lit * 0.1);
    // the way in
    if (glass === 'shut') {
      const by = z > -5 && Math.hypot(p.x - 0.7, z + 5) < 2 && p.y < 1; if (by && P.hp > 0) M.near = { t: cutT >= 0 ? `Cutting the lock, ${Math.round(100 * cutT / MISSION.cut)}%` : 'Cut the lock', go: () => { if (cutT < 0) cutT = 0; } };
      if (cutT >= 0) { if (!by || Math.hypot(P.ch.vel.x, P.ch.vel.z) > 1.5) cutT = -1; else { const was = cutT; cutT += dt; if (Math.floor(was * 6) !== Math.floor(cutT * 6)) { play('cutter', 0.8); spray(tA.set(1.1, 1.25, -4.86), { x: 0, y: 0.3, z: 0.5 }, 5, '#ffe2a8', { speed: 2.5, life: 0.3, size: 0.02 }); } if (cutT >= MISSION.cut) openGlass('cut'); } }
      else if (!by && z < -5 && Math.hypot(p.x, p.z + 5) < 2 && p.y < 1 && refs.steel.open >= 1) M.near = { t: 'Open the door', go: () => openGlass('cut') }; // from the inside it is not locked
    } else if (glass !== 'smashed' && open < 1) { open = Math.min(1, open + dt * 1.8); refs.glass.mesh.position.x = 2.55 * ease(open); }
    if (M.phase === 'hit') hitStep(dt, p);
    if (M.phase === 'out') { kill ||= { t: 0 }; kill.t += dt; if (z > -13.5 && kill.t > 2) blackout(); }
    if (blackT > 0) { const was = blackT; blackT -= dt; if (was > 1.1 && blackT <= 1.1) darkness(); if (blackT <= 0) { M.lamps.forEach((l, i) => { l.on = true; refs.lamps[i].visible = true; }); toast('The power is out'); } }
    if (M.phase === 'dark' && blackT <= 0) darkStep(dt, p);
    if (lostOne) snatchStep(dt);
    if (M.phase === 'roof') { winchStep(dt); wayOut(p); nerves(dt, p); }
    if (['dark', 'roof', 'final'].includes(M.phase)) { if (out) refs.steel.want = 1; else if (z < -6.4) refs.steel.want = 0; } // the steel over the west front never shuts the player out
    if (M.phase === 'final' && beamT > 0) beamStep(dt);
    if (M.sunTo && M.tan < M.sunTo) M.tan = Math.min(M.sunTo, M.tan + dt * 0.09); else { M.sunTo = 0; if (M.phase === 'roof' && M.lit) M.tan += dt * MISSION.creep; } roof(dt);
    if (M.phase === 'roof' && M.lit > 1) { const d = doc.pos(); if (d && (lampT -= dt) <= 0) { lampT = 0.4; M.lamps.forEach((l, i) => { if (l.on && Math.abs(l.y - d.y) < 1.5 && Math.hypot(l.x - d.x, l.z - d.z) < 4) { l.on = false; refs.lamps[i].visible = false; near('glass', l, 0.8, 34); spray(tA.set(l.x, l.y + 3, l.z), { x: 0, y: -0.3, z: 0 }, 20, '#ffcf8a', { speed: 4, size: 0.03, life: 0.6 }); } }); } }
    { const s = refs.steel; if (s.open !== s.want) { const was = s.open; s.open = clamp(s.open + Math.sign(s.want - s.open) * dt * (s.want ? 0.45 : 2.6), 0, 1); steelTo(s.open); if (s.open === 0 && was > 0) { play('slam2', 1.2); G.shake = Math.max(G.shake, 0.55); rumble(1, 300); if (p.z > -5.8 && p.z < -4.7) p.z = -6; refreshGrid(-16, -8, 16, 4); } if ((was >= 1) !== (s.open >= 1)) refreshGrid(-16, -8, 16, 4); } }
    if (refs.dark.open !== refs.dark.want) { const d = refs.dark, s = Math.sign(d.want - d.open); d.open = clamp(d.open + s * dt * (s < 0 ? 3.2 : 2), 0, 1); d.mesh.position.y = 2.45 * ease(d.open); if (d.open === d.want && !d.want) { play('slam2'); G.shake = Math.max(G.shake, 0.25); } }
    for (const d of debris) if (!d.done) { d.v.y -= 12 * dt; d.m.position.addScaledVector(d.v, dt); d.m.rotation.x += d.r.x * dt; d.m.rotation.y += d.r.y * dt; d.m.rotation.z += d.r.z * dt; if (d.m.position.y < d.y + 0.05) { d.m.position.y = d.y + 0.05; d.v.set(d.v.x * 0.4, -d.v.y * 0.25, d.v.z * 0.4); d.r.multiplyScalar(0.4); if (d.v.lengthSq() < 0.3) { d.done = true; d.m.rotation.x = d.m.rotation.z = 0; } } }
    for (let i = fly.length - 1; i >= 0; i--) { const q = fly[i]; q.t += dt; if (q.keep) { q.v += 12 * dt; q.m.position.y -= q.v * dt; if (q.t > 1.6) { q.m.visible = false; q.m.position.y = 0; fly.splice(i, 1); } continue; } const k = Math.min(1, q.t / q.T); q.m.position.lerpVectors(q.from, q.to, k); q.m.position.y += Math.sin(PI * k) * q.T * 1.6; q.m.rotation.x += dt * 9; if (k >= 1) { q.m.removeFromParent(); fly.splice(i, 1); burst(q.to); } }
    if (Math.random() < dt * 4 * M.lit && P.ch.pos.z < -20) { const l = Math.floor(Math.random() * 3); if (M.open[l]) { tA.set(-14 + LANE * (l + Math.random()), rand(1, 14), rand(-45, -27)); if (M.inSun(tA)) spray(tA, { x: 0, y: 0.2, z: 0 }, 1, '#ffe0b0', { speed: 0.15, size: 0.02, life: 3, g: 0 }); } }
    if (!M.power && P.bags > 0) tell('bagPicked', [0.4, 'Wren', 'His blood carries the drug. Throw it away from your route.', 3.4]);
    doc.step(dt, rdt); M.hot = doc.hot(); fallStep(rdt, p, out);
    // the way out
    if (M.phase === 'dawn') {
      sirenT += dt; const k = Math.floor(sirenT * 3.4) % 2, on = clamp(sirenT / 4, 0, 1); refs.sirens.forEach((s, i) => { s.g.visible = true; s.mat.opacity = (i === k ? 0.3 * (1 - (sirenT * 3.4 % 1) * 0.6) : 0.02) * on; });
      if (!ride && P.hp > 0 && z > -0.6 && Math.abs(p.x - ZIP.a.x) < 2.6 && p.y < 2.5) { M.near = { t: 'Jump onto the zip-line', go: grab }; if (P.jumpBuf > 0 || P.mode === 'fall') grab(); }
    }
    if (ride) rideStep(rdt); sounds(p, out);
  };
  M.env = (e, p) => { if (blackT > 0) { const k = blackT > 1.1 ? 1 : 0.25; e.hemi *= k; e.sun *= k; } if (M.phase === 'dawn' && p.z > -26) e.sky = SIREN[Math.floor(sirenT * 3.4) % 2].clone().lerp(tint.set(e.sky), 0.75); return e; };
  function sounds(p, out) {
    const deep = clamp((-p.z - 5) / 22, 0, 1), wet = M.phase === 'dawn' ? 0 : M.lit > 1 ? 0.25 : M.lit ? 0.5 : 1; M.sound.rain = wet * (out ? 1 : (1 - deep) ** 1.6 * 0.5 + 0.03);
    M.sound.wind = (out ? 1 : (1 - deep) * 0.2) * (M.phase === 'dawn' ? 0.5 : 1); M.sound.city = out ? 1 : (1 - deep) * 0.2; M.sound.hum = M.power && M.phase !== 'dawn' ? Math.exp(-p.distanceTo(refs.fridgeAt) / 5) + (M.alarm ? 0.15 : 0) : 0; M.sound.siren = M.phase === 'dawn' ? clamp(sirenT / 6, 0.08, 1) * (0.3 + 0.7 * (1 - clamp((-p.z - 5) / 40, 0, 1))) : 0;
  }
  function hitStep(dt, p) {
    tell('balcony', [0.6, 'Wren', 'The captain carries the office key. Take it quietly if you can.', 3.4]);
    if (p.y > 9.5 && p.z < -50) tell('office', [0.2, 'Dr. Lindqvist', 'You are the one from the training simulation.', 2.8], [0.1, 'Ivaan', 'You made the drug.', 1.6], [0.1, 'Dr. Lindqvist', 'I made a treatment. Saint made it a product.', 3], [0.1, 'Ivaan', 'People are changing.', 1.8], [0.1, 'Dr. Lindqvist', 'Then help me stop the signal.', 2.2], [0.1, 'Ivaan', 'Give me the research.', 1.8], [0.1, 'Dr. Lindqvist', 'Take it. Please.', 1.8]);
    const cap = foes().find(f => f.cap && !f.dead); if (cap && capMark) { capMark.position.copy(cap.ch.p[J.pel]).addScaledVector(tA.set(Math.cos(cap.ch.yaw), 0, -Math.sin(cap.ch.yaw)), 0.2); capMark.rotation.y = cap.ch.yaw + PI / 2; }
    if (!unlocked && Math.abs(p.y - 10) < 1 && Math.abs(p.x) < 2.6 && Math.abs(p.z - WELL1) < 1.9) { // the door of his office
      if (M.card) { unlocked = true; setDoor('O', true); play('beep'); play('door'); refreshGrid(-3, -49, 3, -45); tell('officeOpen', [0.4, 'Wren', 'Lindqvist is inside. Get the research first.', 3]); } else if ((told -= dt) <= 0) { told = 6; toast('Locked. The guard captain has the key'); play('empty'); }
    }
    if (p.y > 9.5 && !outside(p) && !helped.top) { helped.top = true; if (!M.card) { save(1); toast('Checkpoint saved'); } }
    if (!M.alarm && foes().some(f => !f.dead && f.state === 'fight' && f.type !== 'lind' && f.los)) { if ((radioT += dt) > rule.alarm) alarm(); } else radioT = Math.max(0, radioT - dt * 0.5);
    if (M.alarm && !foes().some(f => !f.dead && f.state === 'fight' && f.type !== 'lind')) { if ((calmT += dt) > 3) { M.alarm = false; calmT = 0; toast('They have stopped looking for you'); } } else calmT = 0;
  }
  function darkStep(dt, p) {
    stageT += dt; const b = doc.body(), d = Math.hypot(p.x - b.x, p.z - b.z), same = Math.abs(p.y - b.y) < 1.5;
    if (stage === 0 && p.z < WELL0 - 2 && p.z > WELL1 && P.mode === 'run' && stageT > 1) { stage = 1; snatch(); }
    else if ((stage === 0 || stage === 2) && same && d < 3.4 && !lostOne) { stage = 3; stageT = 0; play('creak', 0.8); toast('He is gone'); }
    else if (stage === 3 && (stageT > 2.6 || d > 5.5) && P.mode === 'run') { stage = 4; doc.reveal(); }
  }
  M.start = () => { tell('hunt', [0.5, 'Wren', 'Crouch. He hears movement before he sees it.', 3]); // he has shown himself. Up to four of the guards who are left shut themselves in the guardroom. With nobody left, it stands open
    M.phase = 'roof'; const men = survivors(), caught = men.filter(f => f.ch.pos.z < WELL1 && f.ch.pos.y < 3), late = men.filter(f => !caught.includes(f) && f.ch.pos.distanceTo(P.ch.pos) > 9 && !clearLine(P.ch.p[J.head], f.ch.p[J.chest], {})).sort((a, b) => a.ch.pos.y - b.ch.pos.y).slice(0, Math.max(0, HOLD.length - caught.length));
    const on = caught.length + late.length > 0; for (const b of refs.barricade) { b.dead = !on; b.mesh.visible = on; b.box.off = !on; } refreshGrid(-16, -70, 16, -44);
    late.forEach((f, i) => { const [, x, z] = HOLD[(caught.length + i) % HOLD.length]; f.ch.pos.set(x, 0, z); }); for (const f of [...caught, ...late]) { f.panic = f.path = null; f.state = 'fight'; f.react = 1; f.known = null; digIn(f); }
    bags(); P.bags = Math.max(P.bags, rule.clean && clean ? 2 : 1); save(3); toast('Checkpoint saved');
  };
  // off the building: back to the last ledge, a little the worse for it
  function fallStep(dt, p, out) {
    if (P.mode === 'run' && P.hp > 0 && (safeT += dt) > 0.25) { safeT = 0; const g = groundAt(p.x, p.z, p.y, 0); if (Math.abs(g - p.y) < 0.1) safe = p.clone(); }
    if (p.y > -9 || P.hp <= 0 || ride) return; P.god ? 0 : P.hp = Math.max(1, P.hp - MISSION.fall); play('hurt'); p.copy(safe || tA.set(0, 0.1, -1)); api.resetMove(P); P.ch.vel.set(0, 0, 0); P.inv = 1; G.shake = 0.4; toast('You fell');
  }

  // ================ the zip-line ================
  function grab() { if (ride) return; ride = { t: 0, from: P.ch.pos.clone() }; api.resetMove(P); P.reload = 0; P.ready = null; P.slow = false; play('dive'); M.film = { cam: rideCam }; }
  function rideStep(dt) {
    const c = P.ch, r = ride; r.t += dt; const hop = clamp(r.t / 0.35, 0, 1), s = clamp((r.t - 0.35) / MISSION.ride, 0, 1), k = s * s * (1.7 - 0.7 * s) * 0.972;
    if (r.t > 0.35 && !r.on) { r.on = true; play('zip'); } tA.copy(ZIP.a).lerp(ZIP.b, k); tA.y -= 0.9 * Math.sin(PI * k); refs.cable(tA); refs.trolley.position.copy(tA).y -= 0.3; tB.copy(tA); tB.y -= 2.28; tB.z += 0.1;
    c.pos.lerpVectors(r.from, tB, ease(hop)); c.pos.y += Math.sin(PI * hop) * 0.25; P.mode = 'zip'; c.mode = 'move'; c.moveKind = 'climb'; c.moveT = 0.3; c.yaw = P.yaw = PI; c.vel.set(0, 0, hop < 1 ? 2 : 0.4); c.plant.copy(refs.trolley.position); c.plant.y -= 0.06; if (c.gun) c.gun.visible = false;
    if (s >= 1) { c.pos.y = -7; play('land', 1); api.finish(); }
  }
  function rideCam(cam, dt) { // beside the rider at first, then it turns to look back at the tower. Only its place beside the rider is eased, so it keeps up at any speed
    const c = P.ch.pos, k = clamp(ride.t / (MISSION.ride + 0.35), 0, 1), b = ease(clamp((k - 0.42) / 0.4, 0, 1)), w = Math.min(1, cam.aspect * 0.8); tA.set(-2.6 + k * 1.2, 1.9 + k * 1.6, -3.4 - k * 2.2).lerp(tB.set(-1.4, 0.7, 4.6), b); tA.x -= 2 * Math.sin(PI * b); ride.off ||= cam.position.clone().sub(c); cam.position.copy(c).add(ride.off.lerp(tA, 1 - Math.exp(-dt * 9))); cam.fov = 62; cam.updateProjectionMatrix(); cam.lookAt(tB.set(c.x, c.y + 1.4, c.z + (3 + k * 6) * w * (1 - ease(Math.min(1, b * 2.5)))).lerp(tA.set(0, 9, -5), 0.14 * w * ease(clamp(b * 4 - 3, 0, 1)))); }
  M.riding = () => !!ride;

  // ================ words ================
  const PLACES = ['guardroom on floor 64', 'cold store on floor 65', 'office on floor 66'];
  // What to do now. short: a few words for the screen. goal, next and text: the mission details on Tab or Select.
  const ABOUT = {
    hit: 'Dr. Lindqvist is treating the drug in the Meridian tower. Get in from the balcony, reach his office on floor 66, and recover his research.\n\nHis office is locked, and the guard captain has the key. There are two ways in: the glass door on floor 64, or a climb up the front of the building.\n\nGuards who have not noticed you can be taken out quietly. If a fight goes on, one of them calls the others.\n\nYou have two skills. Overclock slows time while it uses up charge. Killchain shoots up to three enemies in view, but everyone hears it.',
    out: 'Lindqvist is down. Go back down to floor 64 and leave by the balcony.',
    dark: 'The power is out and the steel shutters are down. Lindqvist has risen. Get back to the office and recover the research.',
    roof: 'Lindqvist has risen and hunts you in the dark. Bullets only slow him down, so let the light in. Each of the three winches opens a third of the roof.\n\nHe finds you by sound. Hold still or crouch, and he cannot hear you. Turning a winch is loud and brings him to you.\n\nA blood bag thrown away from you draws him off for a few seconds. Enough bullets drop him to one knee, and so does Killchain.',
    final: 'The roof is open, but a jammed beam keeps out most of the sun. Break the chains that hold it to let more light in. If he charges into a chain, he breaks it himself.\n\nBait him into the sunlight to stun him, then execute him.',
    dawn: 'Lindqvist is down and the research is secure. Go down to floor 64, out to the balcony, and take the zip-line to Wren.',
  };
  M.objective = () => {
    const p = P.ch.pos, y = p.y, floor = q => 64 + storey(q + 0.2), say = (short, goal, next = '') => ({ short: ride || M.film ? '' : short, goal, next, text: ABOUT[M.phase] });
    if (M.phase === 'hit') {
      const goal = 'Recover Lindqvist\'s research'; if (glass === 'shut' && p.z > -5 && (y < 2 || M.clock < 3)) return say('Get inside', goal, 'Get inside through the glass door, or climb the front'); if (unlocked) return y > 9 ? say(goal, goal, 'He is in his office. Get the research') : say('Go up to floor 66', goal, 'Go up to his office on floor 66');
      if (M.card) return y > 9 ? say('Unlock his office', goal, 'Unlock his office, at the east end of this floor') : say('Go up to floor 66', goal, 'Take the key up to his office on floor 66'); const card = api.items().find(i => i.type === 'card'); if (card) return say(`Pick up the key, floor ${floor(card.y)}`, goal, `Pick up the office key on floor ${floor(card.y)}`);
      const cap = foes().find(f => f.cap && !f.dead); return cap ? say(`Get the captain's key, floor ${floor(cap.ch.pos.y)}`, goal, `Get the key from the guard captain, now on floor ${floor(cap.ch.pos.y)}`) : say('Find the office key', goal, 'Find the office key');
    }
    if (M.phase === 'out') return y > 2 ? say('Go down to floor 64', 'Get out of the tower', 'Go down to floor 64') : say('Leave by the balcony', 'Get out of the tower', 'Go back to the balcony you came in from');
    if (M.phase === 'dark') { const f = floor(doc.body().y); return stage < 3 ? say(blackT > 0 ? '' : `Go back to the office, floor ${f}`, 'Lindqvist has risen', `Go back to the office on floor ${f}`) : say('He is gone', 'Find Lindqvist'); }
    if (M.phase === 'roof') {
      const goal = `Open the roof, ${M.lit} of 3 done`; if (M.turning) return say('Keep holding', goal, 'Keep holding until this part opens'); const todo = [0, 1, 2].filter(i => !M.open[i]);
      if (todo.length === 1 && !todo[0] && refs.barricade.every(b => !b.dead)) return say('Break into the guardroom, floor 64', goal, foes().some(f => f.dug && !f.dead) ? 'The guardroom on floor 64 is blocked. Make him charge through a barricade' : 'The guardroom on floor 64 is blocked. Pull a barricade down');
      return say(todo.length > 1 ? `Turn the winches, ${M.lit} of 3` : `Turn the last winch, floor ${64 + todo[0]}`, goal, `Turn the ${todo.length > 1 ? 'winches' : 'winch'}: ${todo.map(i => PLACES[i]).join(', ')}`);
    }
    if (M.phase === 'final') {
      const goal = 'Put Lindqvist down', n = M.left(); if (beamT) return say('', goal); if (!doc.awake()) return say('Go down the Well, floor 64', goal, 'Go down to the bottom of the Well on floor 64'); if (!doc.hp()) return say(goal, goal); if (doc.open()) return say('Execute him', goal, 'He is stunned. Execute him');
      return n ? say(`Break the chains, ${3 - n} of 3`, goal, `Break the chains to let in more light, ${3 - n} of 3 done`) : say('Bait him into the light', goal, 'Bait him into the light and stun him');
    }
    return p.z > -5 ? say('Take the zip-line', 'Reach Wren', 'Jump onto the zip-line') : y > 2 ? say('Go down to floor 64', 'Reach Wren', 'Go down to floor 64') : say('Reach the balcony', 'Reach Wren', 'Go out to the balcony');
  };
  const all = t => [t, t, t];
  M.hint = () => { // [keyboard, controller, touch] or nothing
    const p = P.ch.pos, z = p.z; if (ride || M.film || P.hp <= 0) return null;
    if (M.phase === 'hit') {
      if (glass === 'shut' && p.y < 1.5) return p.x < -3.6 ? ['Jump up the air conditioner and the ledges to climb the front', 'Jump up the air conditioner and the ledges to climb the front', 'Jump up the air conditioner and the ledges to climb the front'] : z > -3.2 && G.time < 12 ? ['Hold the right mouse button to aim, then click to shoot', 'Hold {l} to aim, then press {r} to shoot', 'Hold Attack to aim, drag to move the crosshair and let go to shoot'] : ['Shoot the lock, or press E beside it to cut it without a sound', 'Shoot the lock, or press {x} beside it to cut it without a sound', 'Shoot the lock, or tap Cut the lock to open it without a sound'];
      if (z > -4.9 && p.y > 1.5 && p.y < 9.4 && M.clock > 3) return ['Press Space beside a wall while moving to run along it. Space again near a ledge to climb', 'Press {a} beside a wall while moving to run along it. {a} again near a ledge to climb', 'Tap Jump beside a wall while moving to run along it. Tap again near a ledge to climb'];
      if (z < -5 && z > -11 && p.y < 2 && G.kills < 1) return all('Strike a guard who has not noticed you to take them out quietly');
      const f = foes().find(f => !f.dead && f.state === 'fight'); if (f && !helped.cover && G.time % 40 < 9) return ['Press C beside a pillar or desk to take cover. Press 1, then click, to slow time', 'Press {b} beside a pillar or desk to take cover. Tap {lb} to use the selected skill. Hold {lb} and press {y} to select Killchain, or {x} for Overclock', 'Tap Cover to run behind something, and hold Attack there to lean out. Tap Slow to slow time'];
      if (f && P.skills.has('chain') && SKILL.chain.cd <= 0 && foes().filter(f => !f.dead && f.los && f.state === 'fight').length > 1) return ['Press 2, then click, to shoot up to three marked enemies at once', 'Hold {lb} and press {y}, then tap {lb} to shoot up to three marked enemies at once', 'Tap Chain to shoot up to three enemies in view at once'];
      return null;
    }
    if (M.phase === 'roof') {
      const knee = all('Enough bullets drop him to one knee. Get out of his sight to lose him'); if (!M.lit && doc.hunting() && doc.age() > 1 && doc.age() < 10) return knee;
      if (M.turning || doc.hunting() || doc.luring()) return null; const by = refs.winches.findIndex((w, i) => !M.open[i] && Math.abs(w.y - p.y) < 1 && Math.hypot(w.x - p.x, w.z - p.z) < 7); // no words while he is after the player
      if (by >= 0 && P.bags > 0 && !helped.toss) return ['Press G, aim away from here and click to throw a blood bag. He goes to it first', 'Press {down}, aim away from here and press {r} to throw a blood bag. He goes to it first', 'Tap Blood, aim away from here and tap Throw. He goes to it first'];
      if (!M.lit && doc.age() < 90) return ['Hold still or press C to crouch, and he cannot hear you', 'Hold still or press {b} to crouch, and he cannot hear you', 'Hold still or tap Crouch, and he cannot hear you']; return null;
    }
    if (M.phase === 'dawn') return z > -3 ? ['Press Space at the railing to catch the zip-line', 'Press {a} at the railing to catch the zip-line', 'Tap Jump at the railing to catch the zip-line'] : sirenT < 9 ? ['Press Shift to sprint', 'Click {ls} to sprint', 'Push the stick past its ring to sprint'] : null;
    return null;
  };
  Object.defineProperty(M, 'boss', { get: () => !M.film && !beamT && doc.awake() ? doc.bar() : null });
  let lastHunt = -9; // the chase music holds on a little after Lindqvist loses Ivaan
  Object.defineProperty(M, 'scene', { get: () => { if (M.phase === 'hit') return 'mission'; if (M.phase === 'dawn') return 'dawn'; if (beamT) return null; if (M.phase === 'final') return doc.awake() ? 'boss' : 'dread'; if (M.phase !== 'roof') return 'dread'; if (doc.hunting()) lastHunt = M.clock; return M.clock - lastHunt < 3.5 && M.clock >= lastHunt ? 'chase' : 'dread'; } });
  Object.defineProperty(M, 'edge', { get: () => M.phase === 'final' ? doc.worn() : 0 });
  Object.defineProperty(M, 'sealed', { get: () => glass === 'shut' && P.ch.pos.z > WEST && P.ch.pos.y < 2 }); // nobody inside sees out through the wet glass
  return M;
}
