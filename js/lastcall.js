// What happens in level 2, Last Call. The building is in vesper.js, Saint and his gang in saint.js and gang.js, the turned and Seraphine in brood.js and seraph.js.
// api is the part of game.js it needs, as in mission.js. game.js calls load, step, shot, killed, took and heard, and reads near, film, objective(), hint(), sound, scene and boss.
import * as THREE from 'three';
import { lambert, dyn } from './mood.js';
import { refs, setDoor, doors } from './level.js';
import { HALL, TRUSSES, BASIN, SUNLAMPS, HATCHES, placeOf, outside } from './vesper.js';
import { CELLS, BREAKERS, BLACKLIGHTS } from './dressbaths.js';
import { refreshGrid, groundAt, clearLine, findPath, nearestOpen, cellPos } from './physics.js';
import { say, hushed, fade, title } from './ui.js';
import { Character, J } from './character.js';
import { hasLook } from './body.js';
import { held } from './input.js';
import { rule } from './tier.js';
import { sound } from './audio.js';
import { loadClips } from './bank.js';
import { beatNow } from './score.js';
import { makeClubLights } from './clublights.js';
import { makeCrowd } from './crowd.js';
import { makeGang } from './gang.js';
import { makeSaint } from './saint.js';
import { makeBrood } from './brood.js';
import { makeSeraph } from './seraph.js';
import { makeFittings, facing, WORK } from './handwork.js';
const V = THREE.Vector3, PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => t * t * (3 - 2 * t), rand = (a, b) => a + Math.random() * (b - a);
export const CALL = {
  bpm: 124, // of the club's music. The lights, the dancers and Saint go by it
  hold: { press: 3, desk: 2, amps: 2.4, lift: 1.2, cell: 2.4, boiler: 3.5, den: 3.5, read: 1.5 }, // seconds each thing takes to do
  blend: [2.4, 3, 0.4], // among dancers: within how many metres, how many of them, and how far guards then notice Cass
  lift: [38, 46], // seconds the freight lift takes, on Normal and on Challenging
  riot: { first: [6, 9], most: [5, 8], every: [3.4, 2] }, // how many turn at once, how many are up at a time, and how often another comes, on Normal and on Challenging
  strike: [2, 3], // how many of the turned may strike at the same moment
  freed: 40, // charge for each captive let out
};
// Who works at Vesper. route: the points they walk between. One point and a facing: they stand there.
export const STAFF = [
  ['bouncer', [[-3.6, 10, -4.6]], PI], ['bouncer', [[3.6, 10, -4.6]], PI], ['tout', [[-17, 10, 0], [-10, 10, 3.6], [-18.6, 10, -3.6]]], ['tout', [[18.4, 10, -3.7], [9.4, 10, -1.6], [14.6, 10, -4.4]]], // the street
  ['tout', [[-6.4, 10, -9.2]], PI], ['bouncer', [[2.4, 10, -16.6]], PI], ['tout', [[17, 10, -10], [16.6, 10, -15.2], [19.6, 10, -14.6]]], // foyer and bar store
  ['tout', [[-15.4, 10, -24], [-15.4, 10, -48], [-13, 10, -54.6]]], ['tout', [[15.4, 10, -49], [15.4, 10, -24]]], ['bouncer', [[-11.4, 10, -56]], PI], ['bouncer', [[11.6, 10, -56]], PI], // the hall
  ['smg', [[-14, 10, -60], [15, 10, -60]]], ['tout', [[6, 10, -65.4], [4, 10, -71]]], ['smg', [[-8, 10, -76], [8, 10, -76], [10, 10, -82]]], ['shot', [[-15.6, 10, -83.4]], PI], // backstage and the loading bay
  ['tout', [[-14, 15, -9.6], [-2, 15, -15.6], [12, 15, -14.6]]], ['smg', [[13.8, 15, -24], [13.8, 15, -56]]], ['smg', [[-13.8, 15, -55], [-13.8, 15, -24]]], ['spotter', [[0, 15, -46]], PI], // the gallery and the gantry
  ['chemist', [[-6.4, 15, -68.4], [6.4, 15, -68.4], [6.4, 15, -78.6], [-6.4, 15, -78.6]]], ['chemist', [[4, 15, -83.4], [-5, 15, -83]]], ['bouncer', [[0, 15, -64.4]], PI], ['smg', [[-16, 15, -64], [-16, 15, -80]]], ['tout', [[-18, 15, -84], [-14, 15, -70]]], // the packing room and the men's quarters
  ['spotter', [[17, 20, -36], [14, 20, -50], [14, 20, -24]]], ['smg', [[-16, 20, -50], [-16, 20, -24]]], ['bouncer', [[-1.6, 20, -74.4]], PI], ['smg', [[-8, 20, -79], [14, 20, -79]]], // the top
];
// Who sleeps or walks under the club. The last value says asleep.
const BATHS = [['thrall', -20, 5, -66, 1], ['thrall', -12, 5, -68, 1], ['thrall', 12.6, 5, -77, 0], ['thrall', -6, 5, -58.6, 1], ['wisp', 14, 5, -44, 0], ['thrall', 14.2, 5, -33, 1], ['thrall', 18.2, 5, -24.4, 1], ['siren', 0, 5, -21.6, 0], ['thrall', -14, 5, -30, 1], ['thrall', -19, 5, -31.4, 1], ['gorger', 18.2, 5, -34.4, 1], ['thrall', -5, 5, -14.4, 1], ['thrall', -19, 5, -15.2, 1], ['thrall', 8, 5, -15, 1], ['wisp', 17, 5, -12, 0]];
const NESTS = [['thrall', -13.6, 0, -27, 1], ['thrall', -14, 0, -39, 1], ['thrall', 14, 0, -38.4, 1], ['thrall', 13.6, 0, -50.4, 1], ['thrall', -4.6, 0, -21, 1], ['thrall', 5, 0, -20.6, 1], ['thrall', -19, 0, -24, 1], ['thrall', 19, 0, -33.4, 1], ['siren', -13.8, 0, -52, 0], ['thrall', -17.8, 0, -9, 1], ['thrall', -12, 0, -14.6, 1], ['thrall', -6, 0, -9.6, 1], ['thrall', 7, 0, -14, 1], ['thrall', 12, 0, -9.2, 1], ['gorger', 17.6, 0, -13, 1], ['wisp', 13, 0, -23, 0]];
const DANCERS = [[-6, -28], [-3.4, -30], [-0.6, -27.6], [2.4, -29.4], [5.6, -28], [-7.2, -33], [-4.4, -34.6], [-1.4, -33], [1.6, -34.4], [4.6, -33], [7.4, -34.4], [-6.4, -38.6], [-3, -39.4], [0.4, -38], [3.4, -39.6], [6.6, -38], [-7.4, -43], [-4.6, -44], [-1.6, -43], [1.8, -44.2], [5, -43], [7.6, -44.6], [-3, -47.6], [0.4, -48], [3.8, -47.4]];
const DRINKERS = [[-15.9, -31.1, 1], [-15.9, -35.2, 1], [-15.9, -39.2, 1], [-15.9, -43.3, 1], [15.9, -31.1, -1], [15.9, -36.5, -1], [15.9, -41.9, -1], [-13.4, -21, 0], [13.6, -21, 0], [6.6, -20.4, 0]];

export function makeLastCall(api) {
  const { G, P, scene, spray, play, near, toast, save, addItem, foes, rumble, uv } = api, tA = new V(), tB = new V(), tC = new V();
  const M = { title: 'Last Call', phase: 'street', power: true, open: [false, false, false], tan: 0.3, jam: null, full: false, lamps: [{ on: true }], near: null, film: null, view: null, turning: null, hot: false, edge: 0, clock: 0, beat: 0, bar: 0, blend: 1, sound: { rain: 0, hum: 0, siren: 0, wind: 0, city: 0 } };
  const lights = M.lights = makeClubLights(scene), crowd = M.crowd = makeCrowd(scene), gang = M.gang = makeGang(api, M), brood = M.brood = makeBrood(api, M), saint = M.saint = makeSaint(api, M, { HALL, TRUSSES }), seraph = M.seraph = makeSeraph(api, M, { BASIN, SUNLAMPS });
  const fit = makeFittings(scene); fit.lever('boiler', 20.5, 5, BREAKERS.boiler[2], -PI / 2); fit.lever('den', 0, 0, -7.4, PI); fit.button(2.8, 10, -79.2, 0);
  crowd.exits = [[0, 10, 6], [-10, 10, 6], [10, 10, 6]];
  let S, radio = [], work = {}, helped = {}, movie = null, turning = [], captives = [], uvs = [], waveT = 0, liftT = 0, panicT = 0, overT = 0, dripT = 3, omenT = 9, cryT = 0, beats = 0, calmT = 0, alarmT = 0, fire = [], ember = null, told = {}, lastFight = -9, songT = 0, glowK = 1;
  const talk = (...l) => { for (const [d, who, text, t] of l) radio.push([d, who, text, t]); }, once = (k, ...l) => { if (told[k]) return false; told[k] = true; talk(...l); return true; };
  const hard = () => rule.id === 'hard', alive = () => foes().filter(f => !f.dead), under = () => P.ch.pos.y < 9.4;

  // ================ starting from a checkpoint ================
  // 1 inside, 2 one job done, 3 Saint, 4 the dead have woken, 5 under the club, 6 a breaker thrown or a captive freed, 7 Seraphine, 8 she is dead
  M.snap = () => ({ phase: M.phase, S: { ...S, freed: S.freed.slice() }, dead: foes().filter(f => f.dead && f.id !== undefined).map(f => f.id), brood: under() ? brood.snap() : null, saint: M.phase === 'saint' ? saint.snap() : null, seraph: M.phase === 'seraph' ? seraph.snap() : null, helped: { ...helped }, told: { ...told } });
  let heard = false; M.freed = () => S.freed.filter(Boolean).length;
  M.load = (n, m = {}) => { fit.show(true); saint.onPhase = null; if (!heard) { heard = true; loadClips('vesper'); }
    S = { halo: false, music: true, boiler: false, den: false, freed: [false, false, false], nest: false, office: false, plan: false, ...m.S }; if (m.S?.freed) S.freed = m.S.freed.slice();
    M.phase = m.phase || 'street'; helped = m.helped || {}; told = m.told || {}; radio.length = turning.length = 0; work = {}; movie = M.film = M.turning = M.view = null; M.near = null; waveT = liftT = panicT = calmT = alarmT = 0; M.alarm = false; M.edgy = false; hushed(); title(); fade(0);
    M.noMusic = !S.music; M.noHalo = S.halo; P.lamp = ['baths', 'seraph', 'drain'].includes(M.phase); M.deep = P.lamp; M.dyn?.forEach(l => { const i = dyn.indexOf(l); if (i >= 0) dyn.splice(i, 1); }); M.dyn = [];
    gang.clear(); brood.clear(); saint.clear(); seraph.clear(); crowd.clear(); lights.clear(); for (const c of captives) c.ch.remove(); captives = []; for (const o of fire) o.m.removeFromParent(); fire = []; ember = null;
    for (const id in doors) doors[id].box.nav = true; for (const [id] of HATCHES) setDoor(id, true, true); setDoor('office', S.office, true); setDoor('front', M.phase !== 'street', true); setDoor('lift2', false, true); setDoor('lift1', P.lamp, true); setDoor('bath', P.lamp && S.boiler, true); setDoor('drain', M.phase === 'drain', true);
    refs.bars.forEach((b, i) => { b.on = i < 3 ? !S.freed[i] : false; b.g.position.y = b.on ? 5 : 7.4; b.box.off = !b.on; });
    if (['street', 'club'].includes(M.phase)) { const dead = new Set(m.dead); STAFF.forEach((s, i) => { if (!dead.has(i) && !(M.phase === 'club' && i < 4)) staff(s, i); }); party(); }
    if (M.phase === 'saint') { hatches(true, true); lights.set('saint'); if (m.saint?.phase > 1) saint.load(m.saint); else saint.start(); supplies(); }
    if (M.phase === 'riot') { lights.set('riot'); riotDoors(true); waveT = 1; for (let i = 0; i < 5; i++) rise(DANCERS[i * 4][0], 10, DANCERS[i * 4][1]); }
    if (M.phase === 'lift') { M.phase = 'riot'; lights.set('riot'); riotDoors(true); }
    if (P.lamp) { blacklights(); if (M.phase === 'baths') brood.load(m.brood || BATHS.map(([k, x, y, z, a]) => [k, x, y, z, a])); cells(); gifts(); }
    if (M.phase === 'seraph') seraph.load(m.seraph);
    if (['saint', 'seraph'].includes(M.phase) && !hard()) P.meds = Math.max(P.meds, 2); // nobody starts a boss again with empty pockets
    power(); refreshGrid(); saint.onPhase = n => { if (n > 1 && M.phase === 'saint' && !M.film) { save(3); toast('Checkpoint saved'); } };
  };
  function rigs() { refs.rigs.forEach((r, i) => { const t = saint.trusses?.[i], down = !!t?.state; r.g.position.y = t ? t.y : 18; r.g.rotation.z = down ? 0.06 * (i % 2 ? 1 : -1) * Math.min(1, (18 - t.y) / 4) : 0; r.cable.visible = !down; r.box.off = down; lights.dead[i] = down; }); }
  const staff = ([kind, route, face], i) => { const r = route[0], o = { route, yaw: face ?? rand(0, 6.28) }, f = ['smg', 'shot'].includes(kind) ? api.spawn(kind, r[0], r[2], 0, null, false, o.yaw, r[1]) : gang.spawn(kind, r[0], r[1], r[2], o); Object.assign(f, { id: i, route, ri: route.length > 1 ? 1 : 0, face: face ?? 0, hold: rand(0, 2) }); return f; };
  const party = () => { lights.set(S.music ? 'party' : 'quiet'); const l = DANCERS.map(([x, z]) => [x + rand(-0.4, 0.4), 10, z + rand(-0.4, 0.4), rand(0, 6.28), S.music ? 'dance' : 'watch']); for (const [x, z, s] of DRINKERS) l.push([x, 10, z, s ? s * PI / 2 : rand(0, 6), 'bar']); for (const s of [-1, 1]) for (const z of [-28, -40]) l.push([s * 13, 15, z, s * PI / 2, 'bar']); if (M.phase === 'street') for (let i = 0; i < 5; i++) l.push([-3 - i * 0.95, 10, -1.6 + (i % 2) * 0.3, -PI / 2, 'watch']); crowd.place(l); };
  const power = () => { M.power = !M.deep || S.boiler; if (refs.powered !== M.power) refs.powered = M.power; };
  const hatches = (shut, snap) => { for (const [id] of HATCHES) setDoor(id, !shut, snap); refreshGrid(); }, riotDoors = snap => { for (const [id, , , z] of HATCHES) setDoor(id, z < -40, snap); refreshGrid(); }; // the way out to the street stays shut
  const supplies = () => { for (const [t, x, z] of [['ammo', -20.4, -26.6], ['ammo', 20.4, -26.6], ['med', -20.4, -52.4], ['med', 20.4, -52.4], ['ammo', -13.6, -56], ['ammo', 13.6, -56]]) addItem(t, x, 10, z, 0); };
  const gifts = () => { if (!P.guns.flare?.have) addItem('gun', 1.6, 5, -76.6, 0, 'flare', 6); };
  function blacklights() { for (const [x, y, z] of BLACKLIGHTS) { const dz = z < -60 && y > 5 || z < -50 ? 1 : -1, p = new V(x, y - 2.1, z + (Math.abs(x) > 7 && Math.abs(x) < 8 ? 0 : 0)); uv.lamps.push({ p, r: 3.2, k: 1, on: true }); const l = { p: new V(x, y - 0.4, z), r: 6.5, c: new THREE.Color('#7b4dff'), k: 1.5, flat: true }; dyn.push(l); M.dyn.push(l); } }

  // ================ the turned ================
  M.uv = p => uv.at(p);
  M.turn = f => { if (!turning.some(q => q.f === f)) turning.push({ f, t: 2.6 }); }; // someone who died with Halo in them
  function rise(x, y, z, kind = 'thrall') { const n = nearestOpen(x, z, y), c = n < 0 ? null : cellPos(n); return brood.spawn(kind, c?.x ?? x, y, c?.z ?? z, { yaw: rand(0, 6.28) }); }
  function turnStep(dt) { for (let i = turning.length - 1; i >= 0; i--) { const q = turning[i]; if ((q.t -= dt) > 0) continue; turning.splice(i, 1); const p = q.f.ch.p?.[J.pel] || q.f.ch.pos; tA.set(p.x, groundAt(p.x, p.z, p.y + 0.3), p.z); q.f.ch.remove(); api.setFoes(foes().filter(f => f !== q.f)); near('thrallrise', tA, 1); rise(tA.x, tA.y, tA.z); once('turn', [0.4, 'Wren', 'That one was dead. He is getting up again.', 3], [0.6, 'Wren', 'The head, or a blade. Anything less will not hold them.', 3.4]); } }
  M.heard = (p, r) => { brood.heard?.(p, r); if (r > 30 && !under() && ['street', 'club'].includes(M.phase)) scare(p); };
  function scare(p) { if (panicT > 0 || P.ch.pos.z > -14 && P.ch.pos.y > 14) return; panicT = 1; crowd.panic(p); near('crowdscream', tA.set(0, 11, -36), 1, 80); setDoor('front', true); once('panic', [0.8, 'Wren', 'You have cleared the dance floor. So much for quiet.', 3]); }
  // The guests, and whoever is locked in the cells: anybody's bullets, blasts and blows wound them, and the wounded run
  const chest = new V();
  const voice = (d, how, at, v = 1) => near((d.look === 'clubf' ? 'guest' : 'man') + how, at, v, 46, { rate: 0.92 + (d.i * 7 % 11) * 0.018 }); // each keeps their own pitch
  function wounded(d, dmg, dir, at, mine) {
    const how = crowd.hurt(d.i, dmg, dir); if (!how) return; spray(at, dir, how === 'dead' ? 14 : 9, '#a3201c', { speed: 3, spread: 0.6 }); voice(d, how === 'dead' ? 'die' : 'hurt', at);
    if (['street', 'club'].includes(M.phase)) scare(at); if (!mine) return; if (how === 'dead') once('killed', [0.7, 'Wren', 'That was a guest, Cass. Somebody is going to be waiting up for them.', 3.6]); else once('winged', [0.7, 'Wren', 'Careful. These people only came to dance.', 2.8]);
  }
  M.guests = {
    shot(b, end, upTo) { const g = crowd.hitBy(b.p, end); if (g && g.s <= upTo) { chest.copy(g.p); wounded(crowd.list().find(d => d.i === g.i), b.dmg * (g.head ? 2.5 : 1), b.d, chest, b.mine); return chest; } for (const c of captives) { if (c.dead) continue; const h = c.ch.hitTest(b.p, end); if (h && h.s <= upTo) { chest.lerpVectors(b.p, end, h.s); hurtCaptive(c, b.dmg * (h.head ? 2 : 1), b.d, chest); return chest; } } return null; },
    blast(p, r, dmg) { for (const d of crowd.within(p, r)) { const l = Math.hypot(d.x - p.x, d.z - p.z); tC.set(d.x - p.x, 0, d.z - p.z).normalize(); wounded(d, dmg * (1 - l / r * 0.6), tC.clone(), chest.set(d.x, d.y + 1.2, d.z), false); } for (const c of captives) { const l = c.ch.pos.distanceTo(p); if (!c.dead && l < r) hurtCaptive(c, dmg * (1 - l / r * 0.6) * 0.5, tC.copy(c.ch.pos).sub(p).normalize().clone(), chest.copy(c.ch.p[J.chest])); } },
    struck(p, dir, S, any) { if (any && !S.heavy) return false; let hit = false; for (const d of crowd.within(p, 1.5)) { const x = d.x - p.x, z = d.z - p.z, l = Math.hypot(x, z) || 1; if ((x * dir.x + z * dir.z) / l < 0.45) continue; wounded(d, S.dmg, dir, chest.set(d.x, d.y + 1.2, d.z), true); hit = true; if (!S.heavy) break; } return hit; },
  };
  crowd.onDrip = d => spray(chest.set(d.x, d.y + 0.95, d.z), { x: 0, y: -0.4, z: 0 }, 1, '#8d1714', { speed: 0.6, size: 0.03, life: 0.6 });
  function hurtCaptive(c, dmg, dir, at) { // they can be wounded but not killed: Cass came to get them out
    if (c.sore > 0) return; c.sore = 1.2; spray(at, dir, 7, '#a3201c', { speed: 2.4, spread: 0.6 }); c.ch.hit?.(dir, at, 1.2); near(c.i === 1 ? 'manhurt' : 'guesthurt', at, 1, 40); if (!c.free) c.ch.crouch = 1; once('captive', [0.6, 'Wren', 'That is one of the people we came for. Watch your fire.', 3]);
  }
  M.prey = () => null; M.riding = () => false; M.took = M.toss = () => {}; M.shot = box => { if (box.truss !== undefined) saint.shotTruss(box.truss); };
  M.doc = { foe: () => {}, hurt: () => {}, struck: (b, end) => saint.struck?.(b, end) || seraph.struck?.(b, end) || gang.struck?.(b, end) || false, hunting: () => false, awake: () => false, clear: () => { fit.show(false); sound.wall = 0; M.film = null; movie = null; gang.clear(); brood.clear(); saint.clear(); seraph.clear(); crowd.clear(); lights.clear(); for (const c of captives) c.ch.remove(); captives = []; hushed(); title(); fade(0); } };
  M.killed = f => { if (M.phase === 'club' || M.phase === 'street') { if (f.kind === 'bouncer' && !P.guns.shotgun.have && !told.sg) { told.sg = true; const p = f.ch.pos; addItem('gun', p.x + 0.6, groundAt(p.x, p.z, p.y + 0.3), p.z, 0, 'shotgun', 16); } } };

  // ================ things to do with both hands ================
  M.stop = () => { if (!M.turning) return; M.turning = null; if (P.ch.gun) P.ch.gun.visible = !!P.ch.weapon; };
  // id, where to stand, which way to face, the words, and what follows. It goes on for as long as the button is held, and keeps what was done
  function station(dt, id, x, y, z, yaw, words, doing, done, kind = id, r = 1.5) {
    const p = P.ch.pos, mine = M.turning?.i === id, by = Math.abs(p.y - y) < 1 && Math.hypot(p.x - x, p.z - z) < r, k = work[id] || 0; if (!by && !mine) return; const pct = Math.round(k * 100);
    if (!mine) { if (!M.near) M.near = { t: pct ? `${words}, ${pct}% done` : words, go: () => { if (P.hp <= 0 || M.turning || !['run', 'cover'].includes(P.mode)) return; M.turning = { i: id, t: 0 }; P.crouch = false; } }; return; }
    M.near = { t: `${doing}, ${pct}%`, go: () => {} }; const c = P.ch; if (!held.use || P.hp <= 0 || P.mode !== 'run' && P.mode !== 'cover') { M.stop(); return; }
    P.mode = 'run'; P.cover = null; const near = WORK[kind].step; tA.set(x - Math.sin(yaw) * near, y, z - Math.cos(yaw) * near).sub(p).setY(0); const far = tA.length(), pace = Math.min(2.6, 0.5 + far * 6), step = Math.min(far, dt * pace); c.vel.set(0, 0, 0); if (far > 1e-3) p.addScaledVector(tA, step / far);
    M.turning.t += dt; const w = c.work = { kind, yaw, k, there: M.turning.there, go: far > 0.03 ? tA.multiplyScalar(pace / far).clone() : null }; if (!w.there) { M.turning.there = far < 0.04 && facing(c) || M.turning.t > 1.6; return; } // walk up to it and turn to face it first
    const was = work[id] = k; work[id] = Math.min(1, k + dt / CALL.hold[kind]); if (Math.floor(was * 5) !== Math.floor(work[id] * 5)) { play('ratchet', 0.5); api.noise(p, 9); } if (work[id] >= 1) { M.stop(); done(); }
  }

  // ================ films ================
  // shots: [seconds, from, to, looking at, looking at in the end, field of view, what happens when it starts]. done sets everything the film changes, so a skipped film ends the same
  function show(shots, done, { black = 0.5 } = {}) { api.resetMove(P); P.reload = 0; P.ready = null; P.slow = false; M.stop(); radio.length = 0; movie = { shots, done, i: -1, t: 0, all: 0, black }; M.film = { cam: filmCam, skip: () => { if (movie && movie.all > 0.7) end(); } }; next(); }
  function next() { const q = movie; q.i++; q.t = 0; if (q.i >= q.shots.length) { end(); return; } q.shots[q.i][6]?.(); }
  function end() { const q = movie; if (!q) return; movie = null; M.film = null; hushed(); title(); fade(0); radio.length = 0; q.done(); P.inv = Math.max(P.inv, 1.2); }
  function filmCam(cam) { const q = movie; if (!q) return; const s = q.shots[Math.min(q.i, q.shots.length - 1)], k = ease(clamp(q.t / s[0], 0, 1)); cam.position.set(...s[1]).lerp(tA.set(...s[2]), k); if (cam.fov !== s[5]) { cam.fov = s[5] || 50; cam.updateProjectionMatrix(); } cam.lookAt(tA.set(...s[3]).lerp(tB.set(...(s[4] || s[3])), k)); }
  function filmStep(rdt) { const q = movie; if (!q) return; q.t += rdt; q.all += rdt; P.inv = 1; const len = q.shots.reduce((a, s) => a + s[0], 0), b = q.black; fade(b ? Math.max(1 - q.all / b, 1 - (len - q.all) / b, 0) : 0); if (q.t >= q.shots[q.i][0]) next(); }
  const put = (x, y, z, yaw) => { const c = P.ch; api.resetMove(P); P.mode = 'run'; c.pos.set(x, y, z); c.vel.set(0, 0, 0); c.yaw = P.yaw = yaw; c.a.face = yaw; P.pitch = -0.06; };
  const look = l => hasLook(l) ? l : 'prisoner';
  const line = (who, text, t) => () => say(who, text, t);

  // ================ the club ================
  M.begin = () => { // the film before the first step
    show([
      [4.6, [-9, 11.2, 9.4], [-3, 12.6, 8.6], [0, 15, -5], [0, 16.6, -5], 48, () => { title('City of Calder, the next night', 'Last Call', 4.2); say('Wren', 'The trail of burnt blood ends here. Vesper.', 4.2); }],
      [4.6, [3.4, 11.3, 3.4], [1.6, 11.5, 0.4], [-3.4, 11.4, -4.6], [-3.4, 11.4, -4.6], 40, line('Wren', 'A gang runs it. They sell a red ampoule called Halo. It is his serum, thinned until it only feels good.', 4.4)],
      [4.4, [0, 11, 11], [0, 11.6, 9.6], [0, 11.3, 0], [0, 13.4, -6], 50, line('Cass', 'Then someone in there knows where Lindqvist is.', 4)],
    ], () => { M.phase = 'street'; talk([0.6, 'Wren', 'The man who runs the place calls himself Saint. He never comes downstairs unless he is losing money.', 4.6], [1, 'Wren', 'So cost him some.', 2.4]); });
  };
  function clubStep(dt, p) {
    if (doors.front.want === 0 && Math.hypot(p.x, p.z + 6) < 3 && Math.abs(p.y - 10) < 1) { setDoor('front', true); refreshGrid(-3, -8, 3, -4); play('door'); }
    if (M.phase === 'street' && !outside(p) && p.z < -6.6) { M.phase = 'club'; save(1); toast('Checkpoint saved'); once('in', [0.6, 'Wren', p.y > 14 ? 'In by the balcony. The gallery goes round the dance floor, and the packing room is at the back.' : 'You are in. Holster your nerves and walk like you paid.', 3.6], [0.8, 'Wren', 'Two things bring in his money: the Halo in the packing room upstairs, and the music.', 4]); }
    // among the dancers nobody looks twice
    const near3 = crowd.list().filter(c => c.state === 'dance' && Math.abs(c.y - p.y) < 1.5 && Math.hypot(c.x - p.x, c.z - p.z) < CALL.blend[0]).length; M.blend = near3 >= CALL.blend[1] && !P.ch.ads && Math.hypot(P.ch.vel.x, P.ch.vel.z) < 5.4 ? CALL.blend[2] : 1; if (M.blend < 1) helped.blend = (helped.blend || 0) + dt;
    if (!S.halo) station(dt, 'press', 0, 15, -71.3, 0, 'Hold to set fire to the Halo', 'Breaking the press open', burnHalo);
    if (S.music) { station(dt, 'desk', 0, 11, -55.6, PI, 'Hold to cut the music', 'Pulling the cables', cutMusic); station(dt, 'amps', 13.8, 15, -83.7, 0, 'Hold to cut the music', 'Pulling the cables', cutMusic); }
    if ((S.halo || !S.music) && Math.abs(p.y - 10) < 1 && Math.abs(p.x) < 6.5 && p.z < -29 && p.z > -46) { if (alarmT <= 0) meetSaint(); }
    const f = alive().some(f => f.state === 'fight' && f.los); if (f) { lastFight = M.clock; if (!M.alarm && (calmT += dt) > rule.alarm * 1.3) { M.alarm = true; G.alarms++; M.edgy = rule.wary; scare(p); toast('The whole club knows you are here'); for (const o of alive()) if (o.state === 'calm' && o.id > 6 && o.ch.pos.distanceTo(p) < 34) { o.state = 'fight'; o.react = rand(0.5, 2); api.know(o, p, true); } } } else { calmT = Math.max(0, calmT - dt * 0.5); if (M.alarm && M.clock - lastFight > 8) { M.alarm = false; toast('They have stopped looking for you'); } }
    if (!S.office && (S.halo || !S.music)) { S.office = true; setDoor('office', true); }
  }
  function jobDone(first) { api.sting('step'); if (first) { save(2); toast('Checkpoint saved'); } else { save(2); toast('Saint has lost both. Checkpoint saved'); } }
  function burnHalo() {
    const first = S.music; S.halo = M.noHalo = true; play('boom', 0.7); G.shake = 0.5; rumble(1, 300); ember = [0, 15, -73.4]; for (const [x, z] of [[0, -73.4], [-6.4, -66.6], [6.4, -66.6], [-6.4, -80.6], [6.4, -80.6], [-9.8, -64], [9.8, -70.4], [-9.8, -84.6], [9.8, -84.6]]) flame(x, 15.8, z); api.noise(P.ch.pos, 26);
    talk([0.8, 'Wren', first ? 'That was a month of his money. He will have seen the smoke.' : 'That is all of it. He has nothing left but the gun.', 3.4]); if (first) callOut(4.6); jobDone(first);
  }
  function cutMusic() { const first = !S.halo; S.music = false; M.noMusic = true; play('powerdown', 0.8); play('sparks', 1); lights.set('quiet'); for (const c of crowd.list()) if (c.mood !== 'bar') c.mood = c.dance = 'watch'; talk([0.8, 'Wren', first ? 'Listen to that. Four hundred people with nothing to dance to.' : 'No music, no Halo. It is not much of a club any more.', 3.2]); if (first) callOut(4.4); jobDone(first); }
  function callOut(d) { talk([d - 3.4, 'Saint', 'Ladies and gentlemen, a short pause. It seems we have a guest who did not pay.', 4.2], [4.6, 'Saint', 'You will find me on the dance floor. Do come. I would hate to send for you.', 4.2], [4.6, 'Wren', S.halo ? 'He uses the bass as a weapon. Cut the music first and he loses that.' : 'He takes Halo when he is losing. Burn it first and he cannot.', 4]); }
  const flame = (x, y, z) => { const m = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.5, 7), new THREE.MeshBasicMaterial({ color: '#ff8a3a', transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false })); m.position.set(x, y, z); scene.add(m); fire.push({ m, t: 0, ph: rand(0, 6), y }); if (fire.length < 4) { const l = { p: new V(x, y + 0.8, z), r: 11, c: new THREE.Color('#ff7a2a'), k: 1.1, flat: true }; dyn.push(l); M.dyn.push(l); } };

  // ================ Saint ================
  function meetSaint() {
    crowd.panic(tA.set(0, 10, -44)); lights.set('saint'); hatches(true); for (const f of foes()) if (!f.dead) f.ch.remove(); api.setFoes([]); saint.start(); api.sting('saint'); for (const f of foes()) f.actor = true;
    show([
      [3.2, [6, 13.6, -33], [4.6, 13.1, -36], [0, 12, -53], [0, 12.2, -53], 46, () => { near('crowdpanic', tA.set(0, 11, -36), 1, 80); say('Saint', 'There you are. Please, everyone, give us the floor.', 3); }],
      [3.6, [2.2, 11.5, -46], [1.2, 11.7, -47.6], [0, 12.5, -53], [0, 12.6, -53], 38, () => { play('slam2', 0.9); say('Saint', 'The doctor said someone would come for him. He was very good company. He slept all day, and he paid in advance.', 3.6); }],
      [3, [-1.6, 11.7, -36.6], [-1.2, 11.7, -37.4], [0, 11.6, -52], [0, 11.6, -52], 44, line('Cass', 'Where is he?', 1.6)],
      [2.6, [0.8, 11.9, -48.6], [0.6, 12, -49.2], [0, 12.5, -53], [0, 12.6, -53], 32, line('Saint', 'Under your feet. You will not be joining him.', 2.6)],
    ], () => { M.phase = 'saint'; put(0, 10, -33, 0); setDoor('front', false, true); hatches(true, true); crowd.clear(); for (const f of foes()) f.actor = false; supplies(); save(3); toast('Checkpoint saved'); });
    put(0, 10, -34, 0);
  }
  // ================ last call ================
  function lastCall() {
    M.phase = 'call'; const b = saint.foe?.ch.p?.[J.chest], at = b ? [clamp(b.x, -9, 9), Math.max(10.3, b.y), clamp(b.z, -54, -25)] : [0, 10.3, -42]; for (const f of foes()) if (!f.dead) f.ch.remove(); lights.set('quiet');
    const l = []; for (const s of [-1, 1]) for (let i = 0; i < 9; i++) l.push([s * (13 + i % 3 * 1.3), 10, -24 - i * 3.4, s * PI / 2, 'watch']); crowd.place(l); // they never got out
    show([
      [3.4, [at[0] + 2.6, at[1] + 1.2, at[2] + 2.6], [at[0] + 1.8, at[1] + 1, at[2] + 2], at, at, 42, () => { say('Dr. Lindqvist', 'I never worked for you, Saint. I was only hungry.', 3.2); near('pa', tA.set(0, 14, -50), 1, 60); }],
      [4.2, [0, 13.4, -30], [0, 14, -33], [0, 14.4, -51], [0, 14.8, -51], 46, () => { api.sting('call'); say('Dr. Lindqvist', 'Good evening, Vesper. You have all been so patient.', 4); }],
      [3.8, [11.6, 11.7, -38], [12.2, 11.6, -39], [16.4, 11.2, -44], [16.4, 11, -44], 40, line('Dr. Lindqvist', 'Every one of you has had a little of me. Now I would like it back.', 3.6)],
      [2.8, [0, 18.4, -24], [0, 17.4, -25.6], [0, 10, -42], [0, 10, -42], 58, () => { lights.set('riot'); play('powerdown'); G.shake = 0.6; say('Dr. Lindqvist', 'Wake up.', 2.4); near('thrallrise', tA.set(0, 11, -36), 1.2, 80); near('crowdscream', tA.set(0, 11, -36), 1, 80); }],
    ], () => { M.phase = 'riot'; lights.set('riot'); put(P.ch.pos.x, 10, clamp(P.ch.pos.z, -48, -26), 0); if (Math.abs(P.ch.pos.x) > 9) P.ch.pos.x = 0; /* not inside the stairs */ riotDoors(); waveT = 0; saint.clear(); crowd.clear(); api.setFoes(foes().filter(f => !f.dead || (f.ch.remove(), false))); if (!P.guns.drum.have) addItem('gun', at[0], groundAt(at[0], at[2], at[1]), at[2], 0, 'drum', 60); addItem('med', at[0] + 1, 10, at[2], 0); for (let i = 0; i < CALL.riot.first[hard() ? 1 : 0]; i++) { const q = l[i * 2]; rise(q[0], 10, q[2]); } P.hp = Math.max(P.hp, P.maxHp * 0.6); save(4); toast('Checkpoint saved'); talk([0.5, 'Wren', 'Cass, everyone who took Halo just turned. All of them. All at once.', 3.6], [4, 'Wren', 'The freight lift goes down to the old baths. It is behind the stage, in the loading bay. Go!', 3.8]); });
  }
  const up = () => alive().filter(f => f.turned).length;
  function riotStep(dt, p) {
    brood.tokens = CALL.strike[hard() ? 1 : 0];
    const h = hard() ? 1 : 0, most = CALL.riot.most[h] + (liftT > 0 ? 1 : 0); if ((waveT -= dt) <= 0 && up() < most) { waveT = CALL.riot.every[h] * (liftT > 0 ? 0.8 : 1.25); const back = p.z < -60, l = back ? [[-19, 10, -76], [13, 10, -72.6], [15, 10, -84], [-9.4, 10, -76], [-20, 10, -84.6], [0, 10, -72]] : [[-19, 10, -56], [19, 10, -56], [-14, 10, -60], [15, 10, -60], [13, 10, -26], [-14, 10, -26], [0, 10, -20], [-16, 15, -40], [16, 15, -40]]; const s = l.filter(q => { const d = Math.hypot(q[0] - p.x, q[2] - p.z); return d > 7 && d < 34; }).sort(() => Math.random() - 0.5)[0]; if (s) { const heavy = liftT > 0 && liftT < 22 && !told.gorger; if (heavy) told.gorger = true; rise(...s, heavy ? 'gorger' : liftT > 0 && Math.random() < 0.16 ? 'wisp' : 'thrall'); } }
    if (!liftT) station(dt, 'lift', 2.8, 10, -79.2, 0, 'Hold to call the lift', 'Calling the lift', () => { liftT = CALL.lift[h]; play('liftgo'); toast('The lift is coming up. Hold on'); talk([0.5, 'Wren', 'It is slow. Keep moving, and keep away from the corners.', 3]); });
    else if (liftT > 0) { const was = liftT; liftT -= dt; if (was > 12 && liftT <= 12) talk([0, 'Wren', 'Ten seconds. Do not get in a corner.', 2.4]); if (liftT <= 0) { liftT = -1; setDoor('lift2', true); refreshGrid(-4, -87, 4, -78); near('liftstop', tA.set(0, 11, -80), 1, 60); play('door'); toast('The lift is here'); } }
    else if (p.z < -80.7 && Math.abs(p.x) < 2.8 && Math.abs(p.y - 10) < 1) ride();
  }
  function ride() {
    for (const f of foes()) f.ch.remove(); api.setFoes([]); brood.clear(); setDoor('lift2', false, true); play('liftgo'); put(0, 10, -83.4, PI);
    show([
      [3.4, [2.2, 11.9, -85.2], [1.6, 11.8, -85.2], [0, 11.3, -83], [0, 11.3, -81], 58, () => { near('slam2', tA.set(0, 11, -80), 1, 40); G.shake = 0.4; say('Wren', 'There were four hundred people in there.', 3); }],
      [4.2, [-1.9, 11.7, -84.8], [-1.5, 11.6, -84.6], [0.2, 11.3, -83.2], [0.2, 11.3, -83.2], 40, line('Cass', 'He made this. He can be made to answer for it.', 3.2)],
      [4.6, [1.7, 11.3, -84.9], [1.4, 11.4, -84.8], [0, 11.2, -83.3], [0, 11.2, -83.3], 34, () => { play('uvon'); say('Wren', 'His own people wore black light down there. There is a lamp on the wall. It fits under your gun. He burns in the sun, so maybe they do too.', 4.4); }],
    ], arrive);
  }
  function arrive() { // under the club
    M.phase = 'baths'; for (const f of foes()) f.ch.remove(); api.setFoes([]); brood.clear(); lights.clear(); M.dyn.forEach(l => { const i = dyn.indexOf(l); if (i >= 0) dyn.splice(i, 1); }); M.dyn.length = 0; for (const o of fire) o.m.removeFromParent(); fire = []; P.lamp = true; M.deep = true; put(0, 5, -83, PI); setDoor('lift1', true, true); setDoor('bath', false, true); setDoor('drain', false, true); blacklights(); brood.load(BATHS); cells(); gifts(); power(); P.charge = 100; refreshGrid(); near('liftstop', P.ch.pos, 1); save(5); toast('Checkpoint saved');
    talk([1, 'Wren', 'The old city baths. The way out is the storm drain at the bottom, and its gate has no power.', 4.2], [4.4, 'Wren', 'Two breakers: one in the boiler room on this floor, one down in the cistern. They sleep in the dark. Walk softly.', 4.6]);
  }

  // ================ under the club ================
  function cells() { for (let i = 0; i < 3; i++) if (!S.freed[i]) { const [x, z] = CELLS[i], ch = new Character(scene, [look('clubf'), look('clubm'), look('clubf')][i], null, 1); ch.pos.set(x + 1.2, 5, z + 0.6); ch.yaw = ch.a.face = -PI / 2; ch.crouch = 1; ch.animate(0.01); captives.push({ i, ch, free: 0, path: null }); } }
  function free(i) { S.freed[i] = true; const b = refs.bars[i], c = captives.find(q => q.i === i), n = S.freed.filter(Boolean).length; b.on = false; b.box.off = true; refreshGrid(-18, -58, -14, -24); play('lock2'); play('door'); if (c) c.free = 0.01; P.charge = Math.min(100, P.charge + CALL.freed); say('Captive', ['He said it was a party upstairs. Thank you. Thank you.', 'She sings to them. When she sings, they get up again.', 'He left an hour ago, by the water. He was asking about a doctor called Pell.'][i], 4); talk([4.4, 'Wren', n === 3 ? 'That is all of them. Well done.' : 'I will bring the lift down for them.', 2.6]); if (n === 3) { P.maxHp >= 100 && (P.hp = P.maxHp); P.meds = Math.min(rule.meds, P.meds + 1); toast('All three are free. Injector and full health'); } else toast(`Freed ${n} of 3`); save(6); }
  function captiveStep(dt) { for (let j = captives.length - 1; j >= 0; j--) { const c = captives[j], h = c.ch; c.sore = Math.max(0, (c.sore || 0) - dt); h.vel.set(0, 0, 0); if (c.free) { c.free += dt; h.crouch += (0 - h.crouch) * Math.min(1, dt * 4); if (!c.path && c.free > 1.2) c.path = findPath(h.pos.x, h.pos.z, 0, -83, undefined, 5, 5) || []; const n = c.path?.[0]; if (n) { const dx = n.x - h.pos.x, dz = n.z - h.pos.z, l = Math.hypot(dx, dz); if (l < 0.4) c.path.shift(); else { h.vel.set(dx / l * 4.6, 0, dz / l * 4.6); h.pos.addScaledVector(h.vel, dt); let a = (Math.atan2(-dx, -dz) - h.yaw) % (PI * 2); if (a > PI) a -= PI * 2; if (a < -PI) a += PI * 2; h.yaw += a * Math.min(1, dt * 10); } } if (c.path && !c.path.length || c.free > 30) { h.remove(); captives.splice(j, 1); continue; } } if (h.pos.distanceTo(P.ch.pos) < 40) h.animate(dt); } }
  function bathStep(dt, p) {
    brood.tokens = CALL.strike[hard() ? 1 : 0];
    CELLS.slice(0, 3).forEach(([, z], i) => { if (!S.freed[i]) station(dt, 'cell' + i, -15.7, 5, refs.bars[i].z, PI / 2, 'Hold to open the cell', 'Forcing the lock', () => free(i), 'cell', 1.3); }); captiveStep(dt);
    if (!S.boiler) station(dt, 'boiler', 20.5, 5, BREAKERS.boiler[2], -PI / 2, 'Hold to throw the breaker', 'Throwing the breaker', () => breaker('boiler')); if (!S.den) station(dt, 'den', 0, 0, -7.4, PI, 'Hold to throw the breaker', 'Throwing the breaker', () => breaker('den'));
    if (!S.nest && (p.y < 4 || p.y < 5.6 && Math.abs(p.x) < 11.2 && p.z < -29)) { S.nest = true; brood.load(NESTS); once('nest', [0.6, 'Wren', 'So many of them. They are asleep. Leave them that way if you can.', 3.6]); }
    if (p.z > -30 && p.z < -24 && p.y > 4.5) once('hum', [0, 'Wren', 'Do you hear that? Someone is humming.', 2.8]); if (S.boiler && S.den && p.y < 4.6 && Math.abs(p.x) < 10 && p.z < -28 && p.z > -54) meetSeraph();
    if (once('cells', ...(p.x < -11 && p.z > -57 && p.z < -28 && p.y > 4.5 ? [[0, 'Wren', 'There are people in those cells. Living people.', 3]] : [])) && !(p.x < -11 && p.z > -57 && p.z < -28 && p.y > 4.5)) told.cells = false;
  }
  function breaker(id) { const both = S.boiler || S.den; S[id] = true; play('slam2', 0.8); play('uvhum', 1); G.shake = 0.35; rumble(1, 260); api.sting('step'); api.noise(P.ch.pos, 24); if (id === 'boiler') setDoor('bath', true); power(); refreshGrid(); save(6); toast(both ? 'Both breakers are on. Checkpoint saved' : 'One breaker is on. Checkpoint saved'); talk([0.8, 'Wren', both ? 'That is both. The drain gate is behind the big pool. Cross it, and get out of there.' : id === 'boiler' ? 'Some light again. The other one is right at the bottom, at the south end.' : 'One left, in the boiler room on the floor above, east side.', 3.8]); }
  function meetSeraph() {
    M.phase = 'pre'; brood.clear(); for (const f of foes()) f.ch.remove(); api.setFoes([]); seraph.pose?.();
    show([
      [4, [0, 2.2, -33], [0, 2.6, -35], [0, 2, -52], [0, 2.4, -52], 44, () => { play('song1'); api.sting('seraph'); say('Seraphine', 'He said I would sing for ever.', 3.6); }],
      [3.6, [2.4, 1.7, -47.6], [1.6, 1.8, -48.6], [0, 1.6, -52], [0, 1.7, -52], 34, line('Wren', 'The posters. That is Seraphine. She has been missing for a week.', 3.4)],
      [3.4, [-1.2, 1.9, -36.5], [-0.8, 1.9, -37.6], [0, 1.6, -52], [0, 1.6, -52], 40, line('Seraphine', 'I am so hungry. Please do not make me stop singing.', 3.2)],
    ], () => { M.phase = 'seraph'; put(0, 0, -36, 0); seraph.start(); addItem('ammo', -9.6, 0, -28, 0); addItem('ammo', 9.6, 0, -54, 0); addItem('med', -9.6, 0, -54, 0); addItem('med', 9.6, 0, -28, 0); if (P.guns.flare.have) P.guns.flare.res = Math.max(P.guns.flare.res, 3); save(7); toast('Checkpoint saved'); talk([0.6, 'Wren', 'The old sun lamps round the pool have power. Throw a switch when she is close.', 4]); });
    put(0, 0, -36, 0);
  }
  function sheIsDead() {
    M.phase = 'post'; for (const f of foes()) if (!f.dead) { f.ch.remove(); } api.setFoes(foes().filter(f => f.dead)); const a = seraph.at?.() || [0, 0.6, -46];
    show([
      [4, [a[0] + 2, 1.7, a[2] + 2.4], [a[0] + 1.4, 1.4, a[2] + 2], a, a, 36, () => { play('song2'); say('Seraphine', 'Oh. It is quiet.', 3.4); }],
      [5, [a[0] - 1.4, 1.2, a[2] + 1.8], [a[0] - 1.1, 1.1, a[2] + 1.6], a, a, 30, line('Seraphine', 'He went to find the other doctor. Where the sick people are.', 4.6)],
      [3.4, [2.4, 1.9, -56.5], [1.4, 1.8, -58], [0, 1.5, -62], [0, 1.5, -62], 44, () => { play('door'); setDoor('drain', true); say('Wren', 'Pell. She means Pell, at the city hospital. The gate is open, Cass.', 3.4); }],
    ], () => { M.phase = 'drain'; seraph.clear(); setDoor('drain', true, true); refreshGrid(); P.hp = P.maxHp; save(8); toast('Checkpoint saved'); });
  }
  function leave() { show([
    [4.4, [-1.2, 1.7, -78], [-0.6, 1.8, -79.4], [0, 1.4, -86], [0, 1.6, -86], 46, () => { P.ch.vel.set(0, 0, 0); say('Cass', 'How long until sunset?', 2.6); }],
    [5, [1.5, 1.6, -80.6], [1.2, 1.7, -80.2], [0, 1.6, -83], [0, 1.6, -83], 38, line('Wren', 'Fourteen hours. He will be at the hospital before the lights go on.', 4.6)],
    [3.6, [0, 2.1, -76], [0, 2.4, -73], [0, 1.4, -86], [0, 1.6, -86], 50, line('Cass', 'Then so will I.', 2.6)],
  ], () => { play('land', 0.6); api.finish(); }); put(0, 0, -83, 0); }

  // ================ every frame ================
  M.step = (dt, rdt) => {
    const p = P.ch.pos; M.near = null; M.clock += dt; P.ch.work = null; { const b = beatNow(); beats += dt * CALL.bpm / 60; M.beat = b ? b.beat : beats % 1; M.bar = (b ? b.bar : Math.floor(beats / 4)) % 4; } M.edge = M.phase === 'saint' ? 1 - (saint.bar()?.hp ?? 0) / (saint.bar()?.maxHp || 1) : M.phase === 'seraph' ? 1 - (seraph.bar()?.hp ?? 0) / (seraph.bar()?.maxHp || 1) : M.phase === 'baths' ? clamp(1 - Math.hypot(P.ch.pos.x, P.ch.pos.z + 46) / 34, 0, 1) : 0;
    if (!told.begin) { told.begin = true; M.begin(); return; }
    filmStep(rdt); if (movie) for (const f of foes()) if (f.actor && !f.dead) { f.ch.vel.set(0, 0, 0); f.ch.yaw = Math.atan2(f.ch.pos.x - p.x, f.ch.pos.z - p.z); f.ch.aim.set(-Math.sin(f.ch.yaw), 0, -Math.cos(f.ch.yaw)); f.ch.aimW = 0; f.ch.animate(rdt); }
    if (movie) P.ch.vel.set(0, 0, 0); else { words(rdt);
      if (M.phase === 'street' || M.phase === 'club') clubStep(dt, p); else M.blend = 1;
      if (M.phase === 'saint') { lights.set(saint.phase === 2 ? 'show' : 'saint'); if (saint.over && (overT += dt) > 3.2) lastCall(); else if (!saint.over) overT = 0; }
      if (M.phase === 'riot') riotStep(dt, p);
      if (M.phase === 'baths') bathStep(dt, p); else if (captives.length) captiveStep(dt);
      if (M.phase === 'seraph' && seraph.over) sheIsDead();
      if (M.phase === 'drain' && p.z < -82.6 && Math.abs(p.x) < 3.4 && p.y < 3 && !movie) leave();
      if (!S.plan && p.y > 19 && M.phase !== 'riot') station(dt, 'plan', -15, 20, -84.9, 0, 'Hold to look at the plan', 'Looking', () => { S.plan = true; say('Wren', 'That is the city hospital. He has circled one ward. And look at the bed, he was here all day, healing.', 4.8); }, 'read'); }
    if (!M.film || M.phase === 'call') { gang.step(dt); brood.step(dt); turnStep(dt); } saint.step(dt, rdt); seraph.step(dt, rdt); crowd.step(dt, M.beat);
    fit.step(P.ch, id => S[id] ? 1 : work[id] || 0); rigs(); refs.bars.forEach((b, i) => { if (!b.on && b.g.position.y < 7.4) b.g.position.y = Math.min(7.4, b.g.position.y + dt * 1.8); });
    for (const o of fire) { o.t += dt; const k = 0.7 + 0.3 * Math.sin(o.t * 11 + o.ph) + 0.2 * Math.sin(o.t * 23); o.m.scale.set(1, k * Math.max(0.35, 1 - o.t / 120), 1); if (Math.random() < dt * 5 && Math.abs(p.y - 15) < 4) spray(o.m.position, { x: 0, y: 1, z: 0 }, 1, '#ffb060', { speed: 1.6, size: 0.035, life: 1, g: -1 }); }
    if (under() && !M.film && (dripT -= dt) <= 0) { dripT = rand(2, 6); near('drip', tA.set(p.x + rand(-9, 9), p.y, p.z + rand(-9, 9)), rand(0.4, 0.9), 26); }
    if (under() && !M.film && (omenT -= dt) <= 0) { omenT = rand(11, 26); if (!foes().some(f => !f.dead && f.state === 'fight')) near('omen', tA.set(p.x + rand(-6, 6), p.y, p.z + rand(-6, 6)), rand(0.6, 1), 60); } // somebody, somewhere, too far off to find
    if (!under() && !M.film && (cryT -= dt) <= 0) { cryT = rand(0.35, 1.1); const r = crowd.running(); if (r) voice(r, 'hurt', tA.set(r.x, r.y + 1.5, r.z), rand(0.35, 0.65)); } // the ones that run do not run quietly
    M.hot = M.phase === 'riot' || M.phase === 'saint' || M.phase === 'seraph'; if (alive().some(f => f.state === 'fight')) lastFight = M.clock; sounds(p);
  };
  M.look = eye => { lights.step(1 / 60, M.beat, eye); }; // called for every picture that is drawn
  function words(dt) { if (!radio.length) return; radio[0][0] -= dt; if (radio[0][0] > 0) return; const [, who, text, t] = radio.shift(); say(who, text, t); if (who === 'Wren') play('beep', 0.2); if (radio.length) radio[0][0] += t; }
  function sounds(p) { const out = outside(p) && p.y > 8 ? 1 : 0, s = M.sound; s.rain = 0; s.city = out ? 0.8 : 0; s.wind = out ? 0.4 : 0; s.hum = under() ? S.boiler ? 0.5 : 0.25 : 0.1; s.under = under() ? 0.9 : 0; s.club = 0.9 * clamp(crowd.dancing() / 60, 0, 1) * (out ? 0.35 : under() ? 0 : 1); s.wall = Math.round(wall * 20) / 20;
    const hall = p.y > 9.4 && p.z < -18 && p.z > -58, to = hall ? p.y > 19 ? 0.35 : 0 : out ? doors.front.want ? 0.75 : 1 : p.z > -18 ? 0.45 : 0.7; wall += (to - wall) * 0.05; sound.wall = wall; }
  let wall = 1;
  M.env = (e, p) => { if (M.phase === 'riot' && p.y > 9.4 && !outside(p)) { e.sky = '#ffb0a8'; e.gnd = '#6a2030'; e.fog = '#1c060a'; } else if (M.deep && S.boiler) { e.hemi *= 1.12; e.far += 8; } return e; };

  // ================ words ================
  const ABOUT = {
    street: 'Dr. Lindqvist went to ground in Vesper, a nightclub built on the old city baths. Saint, who runs it, knows where he is.\n\nThere are several ways in: the front door, the open washroom window in the alley to the west, the deliveries door to the east, or a climb up the skip and the van to the balcony.',
    club: 'Saint only comes down when he is losing money. Burn the Halo in the packing room at the back of the gallery, or cut the music at the DJ desk on the stage or in the amplifier room upstairs.\n\nEither one brings him to the dance floor. Doing both first makes the fight easier: without the music he loses his bass attack, and without Halo he cannot drink it to come back stronger.\n\nGuards hardly notice you among the dancers. Gunshots send everyone running.',
    saint: 'Saint fights with a drum gun and never stops being polite. Use the bars and pillars as cover. The lighting rigs over the dance floor can be shot down on him.',
    riot: 'Everyone who took Halo has turned. They get up again unless you execute them or shoot them in the head.\n\nGet behind the stage to the loading bay, call the freight lift, and stay alive until it comes.',
    baths: 'The way out is a storm drain at the bottom of the old baths, and its gate needs both breakers: one in the boiler room on this floor, east side, one at the south end of the cistern below.\n\nAim to use the black light under your gun. It weakens the turned, holds the ones made of mist solid, and keeps the dead down. The flare gun leaves a pool of it. Black lights on the walls are safe places.\n\nSleepers wake to noise, and the blind ones only hear. People are locked in the cells on the west side.',
    seraph: 'Seraphine was the voice of Vesper. She cannot stand black light. Throw the switch of a sun lamp when she is close to it, then execute her while she is held.',
    drain: 'Go through the gate behind the pool and out by the storm drain.',
  };
  M.objective = () => {
    const p = P.ch.pos, a = ABOUT[M.phase] || '', o = (short, goal, next = short) => ({ short: M.film ? '' : short, goal, next, text: a });
    if (M.phase === 'street') return o('Get into Vesper', 'Find out where Lindqvist is', 'Get into the club');
    if (M.phase === 'club') { const g = 'Make Saint come down', done = S.halo || !S.music; if (M.turning) return o('Keep holding', g); return done ? o('Face Saint on the dance floor', g, S.halo && !S.music ? 'Go to the middle of the dance floor' : S.halo ? 'Go to the middle of the dance floor, or cut the music first' : 'Go to the middle of the dance floor, or burn the Halo first') : o('Burn the Halo or cut the music', g, 'Burn the Halo in the packing room, upstairs at the back, or cut the music at the DJ desk'); }
    if (M.phase === 'saint') return o('Defeat Saint', 'Defeat Saint');
    if (M.phase === 'riot') return liftT > 0 ? o(`Hold on until the lift comes, ${Math.ceil(liftT)}`, 'Get out of the club') : liftT < 0 ? o('Get into the lift', 'Get out of the club') : p.z > -62 ? o('Reach the loading bay, behind the stage', 'Get out of the club') : o('Call the freight lift', 'Get out of the club');
    if (M.phase === 'baths') { const n = +S.boiler + +S.den, c = S.freed.filter(Boolean).length, g = `Get out through the storm drain${c ? `. Captives freed, ${c} of 3` : ''}`; return M.turning ? o('Keep holding', g) : n > 1 ? o('Cross the big pool to the drain gate', g) : o(`Turn on the power, ${n} of 2`, g, !S.boiler && !S.den ? 'Throw the breakers: boiler room on this floor, and the south end of the cistern' : S.den ? 'Throw the breaker in the boiler room, upper floor, east side' : 'Throw the breaker at the south end of the cistern'); }
    if (M.phase === 'seraph') return o('Defeat Seraphine', 'Defeat Seraphine'); if (M.phase === 'drain') return o('Leave by the storm drain', 'Get out'); return o('', '');
  };
  const all = t => [t, t, t];
  M.hint = () => { // [keyboard, controller, touch] or nothing
    const p = P.ch.pos; if (M.film || P.hp <= 0) return null; const own = saint.hint?.() || seraph.hint?.(); if (own) return own;
    if (M.phase === 'street' && M.clock < 40) return all('Guards stand at the front door. The alley, the deliveries door and the balcony are quieter');
    if (M.phase === 'club') { if (S.music && p.y < 11 && p.z < -22 && p.z > -50 && (helped.blend || 0) < 5 && !alive().some(f => f.state === 'fight')) return all('Among the dancers, guards hardly notice you'); }
    if (M.phase === 'riot' && p.z > -58 && up() > 0 && G.time % 30 < 12) return ['The turned get back up. Aim for the head, or press F beside one that is down', 'The turned get back up. Aim for the head, or press {x} beside one that is down', 'The turned get back up. Aim for the head, or execute one that is down'];
    if (M.phase === 'baths' && p.z < -62 && p.y > 4) return ['Hold the right mouse button to shine the black light', 'Hold {l} to shine the black light', 'Hold Attack to shine the black light'];
    if (M.phase === 'baths' && P.guns.flare.have && !helped.flare && p.z > -62) { if (P.w === 'flare') helped.flare = true; return ['Turn the mouse wheel for the flare gun. A flare burns black light for some seconds', 'Press {rb} for the flare gun. A flare burns black light for some seconds', 'Tap the weapon for the flare gun. A flare burns black light for some seconds']; }
    return null;
  };
  Object.defineProperty(M, 'boss', { get: () => M.film ? null : M.phase === 'saint' ? saint.bar() : M.phase === 'seraph' ? seraph.bar() : null });
  Object.defineProperty(M, 'scene', { get: () => M.phase === 'street' || M.phase === 'club' ? S?.music === false ? null : 'club' : M.phase === 'saint' ? 'saint' : M.phase === 'riot' ? 'riot' : M.phase === 'baths' ? M.clock - lastFight < 4 ? 'hunt' : 'baths' : M.phase === 'seraph' ? 'seraph' : M.phase === 'drain' ? 'drain' : M.phase === 'call' ? null : 'baths' });
  Object.defineProperty(M, 'sealed', { get: () => M.phase === 'street' && P.ch.pos.z > -5.8 && doors.front?.want === 0 && P.ch.pos.y < 12 ? false : false });
  return M;
}
