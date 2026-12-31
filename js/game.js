import * as THREE from 'three';
import { castReady } from './body.js';
import { raycast, clearLine, groundAt, pushOut, findPath, nearestOpen, isOpen, cellAt, cellPos, refreshGrid, softs, solids, makeHash } from './physics.js';
import { soft, moodStep, moodQuality } from './mood.js';
import { qual } from './qual.js';
import { MOVE, movePlayer, keepInside, resetMove, airborne, busy, canStrike, spotted, headroom } from './move.js';
import { EXEC } from './execute.js';
import { SKILLS, SKILL, REACH } from './skills.js';
import { makeLastCall } from './lastcall.js';
import { makeMonsoon } from './monsoon.js';
import { makeUV } from './uv.js';
import { HORDE, ENTRIES, wave, attackers } from './horde.js';
import { PLACES } from './years.js';
import { useLevel, refs, updateLevel, setDoor, L, cans, panes, linens, stations, pickups, props, doors } from './level.js';
import { makeMission } from './mission.js';
import { makeIntro } from './intro.js';
import { makePrologue } from './prologue.js';
import { makeNames, ORDER } from './names.js';
import { makeOpening, makeClosing } from './scenes.js';
import { readyWork, faceWork, handwork } from './handwork.js';
import { Character, GUNS, J, merge, at, ik, UARM, FARM } from './character.js';
import { COMBO, MELEE, findTarget, makeBlade } from './melee.js';
import { initFx, setRain, spray, mark, clearMarks, muzzle, blast, ring, updateFx } from './fx.js';
import { startAudio, setMuted, setSlow, play, reloadSound, tickMusic, ambient, sting, sound } from './audio.js';
import { initInput, clearInput, keys, look, mouse, held, pressed, moveAxis, lock, touch, touchDevice, press, stick, holdUse, onDevice, pointer } from './input.js';
import { onView, view, checkView, goWide } from './view.js';
import { makeLock } from './lockon.js';
import { pollPad, padOn, padSkills, padPick, padPickT, rumble, relabel } from './pad.js';
import { NAMES } from './glyph.js';
import { $, show, hitMark, hurtFrom, toast, hud, sayStep, hushed, fade } from './ui.js';
import { PERKS, STATIONS } from './perks.js';
import { TIERS, rule, setTier, LEAST, RANKS, rate } from './tier.js';
const storey = y => Math.max(0, Math.min((L.F?.length || 3) - 1, Math.floor((y + 0.6) / 5)));
const V = THREE.Vector3, rand = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---- tuning: everything you would want to change after a playtest --------
export const TUNE = {
  diveSpeed: 8.2, diveUp: 3.3, gravity: 9.5, diveCost: 12, slowDrain: SKILL.slow.cost, chargeRegen: 1.6,
  sight: 12, // how far an unaware guard notices you, or a body falling, when you stand up straight
  shoveNear: 2.8, shoveAfter: 1.5, shoveTell: 0.55, shoveReach: 3.4, shoveDmg: 18, shoveRest: 4, // Holt throws you off if you stay close
  bulletStagger: 62, bulletBrace: 1.7, // damage in quick succession that knocks a grunt off their feet for a moment, and how long before it can happen again
  killStop: 0.055, headStop: 0.085, throwBody: 1.45, // the beat of frozen time on a gun kill, and how hard bodies are thrown
  slowWorld: 0.26, slowPlayer: 0.56, diveWorld: 0.3, pickWorld: 0.04, // pickWorld: LB held to pick a skill nearly stops the world
  enemySpread: 0.04, enemyBullet: 34, attackers: 3, heal: 45,
};
const GUN = {
  pistol: { dmg: 44, rate: 0.26, mag: 12, spread: 0.003, reload: 1.25, kick: 0.007, rec: 0.036, punch: 1.6, shake: 0.09, flash: 1.9, n: 1, max: Infinity },
  smg: { dmg: 24, rate: 0.095, mag: 30, spread: 0.014, reload: 1.65, kick: 0.004, rec: 0.014, punch: 0.7, shake: 0.06, flash: 1.5, n: 1, max: 192 },
  shotgun: { dmg: 17, rate: 0.95, mag: 6, spread: 0.05, reload: 2.1, kick: 0.018, rec: 0.095, punch: 4.5, shake: 0.26, flash: 2.8, n: 9, max: 36 },
  // from Vesper on
  magnum: { dmg: 118, rate: 0.52, mag: 6, spread: 0.002, reload: 1.9, kick: 0.02, rec: 0.12, punch: 4.2, shake: 0.24, flash: 2.8, n: 1, max: 30, through: 1 }, // goes through one body into the next
  drum: { dmg: 21, rate: 0.078, mag: 60, spread: 0.022, reload: 2.7, kick: 0.004, rec: 0.017, punch: 0.9, shake: 0.09, flash: 1.9, n: 1, max: 240 }, // Saint's own
  flare: { dmg: 30, rate: 0.7, mag: 1, spread: 0.002, reload: 1.15, kick: 0.014, rec: 0.07, punch: 2.4, shake: 0.12, flash: 1.6, n: 1, max: 10, flare: true }, // sticks where it lands and burns with ultraviolet light: see uv.js
  dmr: { dmg: 78, rate: 0.48, mag: 8, spread: 0.0012, reload: 1.8, kick: 0.014, rec: 0.08, punch: 3.0, shake: 0.16, flash: 0.9, n: 1, max: 40, hush: true, through: 1 }, // suppressed marksman rifle from Mission 3
};
const RACK = ['pistol', 'magnum', 'dmr', 'smg', 'drum', 'shotgun', 'flare'], LONG = RACK.slice(1), AMMO = { smg: 40, shotgun: 8, magnum: 8, drum: 40, flare: 3, dmr: 12 }, GIVES = { smg: 32, shotgun: 8, magnum: 9, drum: 60, flare: 4, dmr: 16 }, GOT = { smg: 'Machine pistol', shotgun: 'Shotgun', magnum: 'Magnum', drum: 'Drum gun', flare: 'Flare gun', dmr: 'Suppressed DMR' }; // the order they are switched in, what a box of ammunition holds for each, what comes with one that was dropped, and its name
const FOE = {
  grunt: { hp: 70, look: 'grunt', gun: 'pistol', speed: 3.5, dmg: 8, burst: [2, 3], gap: 0.24, rest: [0.9, 1.6], min: 6, max: 15 },
  smg: { hp: 80, look: 'smg', gun: 'smg', speed: 4.1, dmg: 6, burst: [4, 7], gap: 0.1, rest: [1.1, 1.8], min: 5, max: 13 },
  shot: { hp: 110, look: 'shot', gun: 'shotgun', speed: 4.4, dmg: 6, burst: [1, 1], gap: 0.5, rest: [1.2, 1.7], min: 2.5, max: 7, n: 6, firm: true },
  lind: { hp: 1, look: 'lind', gun: null, noExec: true }, // Dr. Lindqvist runs on lindqvist.js
  boss: { hp: 900, look: 'boss', gun: 'smg', speed: 2.5, dmg: 7, burst: [9, 14], gap: 0.1, rest: [1.1, 1.7], min: 5, max: 14, k: 1.2 },
};

// ---- scene -----------------------------------------------------------------
const canvas = $('view');
// Quality: 'high' keeps everything as it was, 'low' shrinks the picture, refreshes the shadows every
// third frame at half size and feeds the shaders fewer lights, and 'auto' (the default) turns the low
// parts on when the frame time says the machine cannot keep up. Antialias is fixed at startup, so
// picking 'low' drops it from the next launch.
const savedQ = (() => { try { return JSON.parse(localStorage.getItem('killprotocol-set') || '{}').q; } catch { return null; } })();
const renderer = new THREE.WebGLRenderer({ canvas, antialias: savedQ !== 'low', powerPreference: 'high-performance' });
const small = matchMedia('(pointer: coarse)').matches;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1, 0.08, 180);
scene.fog = new THREE.Fog('#16303f', 14, 60); scene.background = new THREE.Color('#16303f');
const hemi = new THREE.HemisphereLight('#fff', '#456', 2), sun = new THREE.DirectionalLight('#fff', 2);
sun.castShadow = true; sun.shadow.mapSize.setScalar(small ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 50 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
scene.add(hemi, sun, sun.target);
initFx(scene); const blade = makeBlade(scene);
const QUAL = { low: false, autoLow: false, scale: 1, avg: 16.7, frame: 0 };
const ratioCap = () => Math.min(devicePixelRatio, QUAL.low ? 1 : small ? 1.6 : 2);
function resize() { const { w, h } = view; renderer.setPixelRatio(ratioCap() * QUAL.scale); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
onView(resize);
function applyQuality() { // on startup, on a menu pick, and when auto mode turns the low parts on or off
  const low = opts.quality === 'low' || (opts.quality === 'auto' && QUAL.autoLow);
  if (opts.quality === 'high') { QUAL.scale = 1; QUAL.autoLow = false; }
  QUAL.low = low;
  renderer.shadowMap.autoUpdate = !low;
  sun.shadow.map?.dispose(); sun.shadow.map = null; // recreated at the new size on the next render
  sun.shadow.mapSize.setScalar(low ? (small ? 512 : 1024) : (small ? 1024 : 2048));
  if (low) renderer.shadowMap.needsUpdate = true;
  moodQuality(low);
  qual.low = low;
  resize();
}
let perfT = 0, perfN = 0, perfSum = 0;
function perfStep(ms) { // the Stats overlay, refreshed four times a second from the loop's raw frame times
  if (!opts.perf) return;
  perfSum += ms; perfN++; perfT += ms;
  if (perfT < 250) return;
  const fps = perfN * 1000 / perfT, avg = perfSum / perfN, info = renderer.info.render;
  perfT = perfN = perfSum = 0;
  $('perf').textContent = `${fps.toFixed(0)} fps · ${avg.toFixed(1)} ms · ${opts.quality}${QUAL.autoLow ? '+low' : ''} · res ${(ratioCap() * QUAL.scale).toFixed(2)}x · ${info.calls} draws · ${Math.round(info.triangles / 1000)}k tris`;
}
let adaptT = 0;
function adapt(ms) { // judged once a second: step the resolution down when frames run long, back up when there is room
  if (opts.quality === 'high' || !(ms > 0)) return;
  const sample = Math.min(ms, 250);
  QUAL.avg += (sample - QUAL.avg) * 0.05;
  if ((adaptT += sample) < 1000) return;
  adaptT = 0;
  if (QUAL.avg > 24 && QUAL.scale > 0.5) { QUAL.scale = Math.max(0.5, QUAL.scale - 0.15); resize(); }
  else if (QUAL.avg < 15 && QUAL.scale < 1) { QUAL.scale = Math.min(1, QUAL.scale + 0.1); resize(); }
  if (opts.quality === 'auto') {
    if (!QUAL.autoLow && QUAL.avg > 30) { QUAL.autoLow = true; applyQuality(); }
    else if (QUAL.autoLow && QUAL.avg < 15 && QUAL.scale >= 1) { QUAL.autoLow = false; applyQuality(); }
  }
}
const lines = [];

// ---- state -----------------------------------------------------------------
export const G = { exe: null, horde: null, stop: 0, punch: 0, orbit: 0, state: 'menu', ts: 1, time: 0, room: 0, cp: 0, shake: 0, killcam: null, kills: 0, heads: 0, deaths: 0, clock: 0 };
export const P = { ch: null, hp: 100, maxHp: 100, charge: 100, meds: 1, w: 'pistol', guns: {}, perks: new Set(), skills: new Set(), yaw: 0, pitch: 0, slow: false, cool: 0, reload: 0, healing: 0, mode: 'run', vy: 0, t: 0, inv: 0, chain: null, shotAt: 0, ready: null, sel: 'slow', rec: 0, recV: 0, lock: false, turn: 0 };
const echo = { ch: null, t: 0 };
const target = f => echo.ch && f.fooled > 0 ? echo.ch : P.ch; // who this enemy thinks they are fighting
export let foes = [];
let attackBusy = 0; // how many foes are mid-attack, counted once per frame in step() instead of once per foe
const foeHash = makeHash(), nearFoes = []; // spatial hash of living foes, rebuilt each frame in step(), so separation is not O(n^2)
export const bullets = [], bombs = [];
let rooms = [], saved = null, M = null; // M: what the current level does, from mission.js. Horde mode has none

function newGuns() { return { pistol: { have: true, mag: GUN.pistol.mag, res: Infinity }, smg: { have: false, mag: 0, res: 0 }, shotgun: { have: false, mag: 0, res: 0 }, magnum: { have: false, mag: 0, res: 0 }, drum: { have: false, mag: 0, res: 0 }, flare: { have: false, mag: 0, res: 0 }, dmr: { have: false, mag: 0, res: 0 } }; }
P.ch = new Character(scene, 'cass', 'pistol'); P.ch.aimW = 1; P.guns = newGuns();

const pickMesh = {
  med: merge([[new THREE.BoxGeometry(0.34, 0.2, 0.24), '#f4f6f2'], [new THREE.BoxGeometry(0.16, 0.05, 0.02), '#e8472b', at(0, 0, 0.125)], [new THREE.BoxGeometry(0.05, 0.16, 0.02), '#e8472b', at(0, 0, 0.125)], [new THREE.BoxGeometry(0.16, 0.02, 0.05), '#e8472b', at(0, 0.105, 0)], [new THREE.BoxGeometry(0.05, 0.02, 0.16), '#e8472b', at(0, 0.105, 0)]]),
  card: merge([[new THREE.BoxGeometry(0.34, 0.03, 0.22), '#ffffff'], [new THREE.BoxGeometry(0.345, 0.034, 0.05), '#4fe0a0', at(0, 0, -0.05)], [new THREE.BoxGeometry(0.07, 0.034, 0.06), '#e3a72f', at(-0.1, 0, 0.05)]]),
  bag: merge([[new THREE.BoxGeometry(0.22, 0.34, 0.09), '#a3141d'], [new THREE.BoxGeometry(0.14, 0.14, 0.092), '#f3efe6', at(0, -0.02, 0)], [new THREE.BoxGeometry(0.05, 0.07, 0.03), '#e9dcd4', at(0, 0.2, 0)]]),
  ammo: merge([[new THREE.BoxGeometry(0.36, 0.2, 0.22), '#3b454c'], [new THREE.BoxGeometry(0.37, 0.05, 0.23), '#e3a72f', at(0, 0.03, 0)]]),
};
const pickMat = soft(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#b8b8b8' })); { const f = pickMat.onBeforeCompile; pickMat.onBeforeCompile = s => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vColor.rgb;'); }; pickMat.customProgramCacheKey = () => 'pick'; } // things to pick up glow a little in their own colours
const cardMat = new THREE.MeshBasicMaterial({ vertexColors: true }), halo = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 2.2, 20, 1, true), new THREE.MeshBasicMaterial({ color: '#4fe0a0', transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
let items = [];
const ringG = new THREE.CircleGeometry(0.42, 28).rotateX(-Math.PI / 2), ringT = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 8, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(0.5, '#777'); q.addColorStop(1, '#000'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const ringM = Object.fromEntries([['med', '#ff8a70'], ['bag', '#ff4a55'], ['ammo', '#ffc65a'], ['card', '#4fe0a0']].map(([k, c]) => [k, new THREE.MeshBasicMaterial({ map: ringT, color: c, transparent: true, opacity: 0.26, blending: THREE.AdditiveBlending, depthWrite: false })]));
function addItem(type, x, y, z, room, gun, ammo) {
  const m = new THREE.Mesh(gun ? GUNS[gun] : pickMesh[type], type === 'card' ? cardMat : pickMat); if (type === 'card') { m.scale.setScalar(1.3); const h = halo.clone(); h.position.y = 0.6; m.add(h); } m.position.set(x, y + 0.35, z); if (gun) m.scale.setScalar(1.3); m.castShadow = true; scene.add(m);
  if (L.world) { // in the tower things lie on the floor or on furniture, with a soft light round them
    const flat = !!gun || type === 'bag', g = m.geometry; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox; m.rotation.set(type === 'bag' ? -Math.PI / 2 : 0, flat && !gun ? 0 : (x * 7.3 + z * 3.1) % 6.28, gun ? Math.PI / 2 : 0, 'YXZ'); m.position.y = y + 0.015 - m.scale.y * (gun ? b.min.x : type === 'bag' ? b.min.z : b.min.y);
    const r = new THREE.Mesh(ringG, ringM[type] || ringM.ammo); r.position.set(x, y + 0.02, z); if ((y + 0.02) % 5 > 0.2) r.scale.setScalar(0.55); r.renderOrder = 2; scene.add(r); m.addEventListener('removed', () => r.removeFromParent());
  }
  items.push({ type, m, room, gun, ammo, y });
}

// ---- checkpoints -------------------------------------------------------------
function save(cp) {
  const at = P.ch.pos; G.cp = cp; const s = { level: L.id, cp, at: [at.x, at.y, at.z, P.yaw], bags: P.bags, m: M?.snap(), perks: [...P.perks], skills: [...P.skills], meds: P.meds, w: P.w, guns: JSON.parse(JSON.stringify(P.guns)), kills: G.kills, heads: G.heads, deaths: G.deaths, clock: G.clock };
  Object.assign(s, { tier: rule.id, hp: Math.min(P.maxHp, P.hp + P.healing), charge: P.charge, silent: G.silent, alarms: G.alarms, taken: G.taken, got: [...G.got] }); if (L.id === 'estate') saved3 = s; else if (L.id === 'vesper') saved2 = s; else if (inStory()) savedP = s; else saved = s; keepSave();
}
let savedP = null, saved2 = null, saved3 = null; const inStory = () => L.id === 'flats' || L.id === 'years', cur = () => L.id === 'estate' ? saved3 : L.id === 'vesper' ? saved2 : inStory() ? savedP : saved; // the prologue and The List share a save of their own, so playing them never touches a run of Mission 1
const keepSave = () => { try { localStorage.setItem(L.id === 'estate' ? 'killprotocol-l3' : L.id === 'vesper' ? 'killprotocol-l2' : inStory() ? 'killprotocol-p' : 'killprotocol-l1', JSON.stringify(cur())); } catch {} };
export function load(s) {
  setTier(s.tier); M?.doc.clear(); useLevel(scene, s.level); const CP = L.cp; P.plain = L.id === 'flats' || L.id === 'years' && (s.m?.phase || 'ward') === 'ward'; P.carry = 0; P.choke = 0; P.lamp = false; document.body.classList.toggle('plain', P.plain); hushed(); fade(0);
  for (const f of foes) f.ch.remove(); foes = []; bullets.length = 0; for (const b of bombs) b.m.removeFromParent(); bombs.length = 0;
  for (const i of items) i.m.removeFromParent(); items = []; clearMarks(); endEcho();
  const c = s.at ? { room: 0, x: s.at[0], y: s.at[1], z: s.at[2], yaw: s.at[3], stay: true } : CP[s.cp]; G.cp = s.cp; G.room = c.room; P.bags = s.bags || 0; G.kills = s.kills || 0; G.heads = s.heads || 0; G.clock = s.clock || 0; G.deaths = s.deaths || 0; G.silent = s.silent || 0; G.alarms = s.alarms || 0; G.taken = s.taken || 0; G.got = new Set(s.got); crew.at = null; crew.cool = 0; crew.told = false; G.killcam = null; G.ts = 1;
  for (const o of cans) { o.dead = false; o.mesh.visible = true; o.box.off = false; o.fuse = 0; } for (const o of panes) { o.dead = false; o.mesh.visible = true; o.box.off = false; }
  for (const d of L.shut) setDoor(d, false, true); refreshGrid(); setRain(L.rain);
  rooms = L.rooms.map((r, i) => ({ ...r, i, on: false, alert: false }));
  let meds = 0; for (const [n, p] of pickups.entries()) if (L.world) { if (p.type === 'med' && rule.sparse.includes(meds++) || rule.keepHealth && G.got.has(n)) continue; addItem(p.type, p.x, p.y, p.z, 0); items.at(-1).n = n; } else { const ri = rooms.findIndex(r => p.z <= r.z0 && p.z > r.z1); if (ri >= c.room) addItem(p.type, p.x, p.y, p.z, ri); }
  P.perks = new Set(s.perks); P.skills = new Set(s.skills); if (s.level !== 'laundry' && !P.plain) P.skills.add('chain'); // the missions are played with Overclock and Killchain
  P.maxHp = P.perks.has('scar') ? 140 : 100; P.hp = rule.keepHealth ? Math.min(P.maxHp, Math.max(LEAST, s.hp ?? P.maxHp)) : P.maxHp; P.charge = rule.keepHealth ? Math.max(rule.refill, s.charge ?? 100) : 100; P.meds = Math.min(rule.meds, Math.max(1, s.meds)); SKILL.chain.cdMax = rule.chainCd; P.w = s.w; P.guns = { ...newGuns(), ...JSON.parse(JSON.stringify(s.guns)) }; P.guns.pistol.res = Infinity;
  for (const q of SKILLS) q.cd = 0; Object.assign(P, { slow: false, cool: 0, reload: 0, healing: 0, inject: 0, mode: 'run', vy: 0, inv: 0, chain: null, lastStrike: -9, combo: 0, ready: null, rec: 0, recV: 0, lock: false, yaw: c.yaw || 0, pitch: -0.08, regen: 0, dead: 0 });
  uv.clear(); SKILL.chain.have = P.skills.has('chain'); SKILL.pulse.have = P.skills.has('pulse'); G.stop = G.punch = G.orbit = 0; G.exe = null;
  resetMove(P); P.ch.remove(); P.ch = new Character(scene, P.plain ? L.id === 'flats' ? 'youngcass' : 'patient' : opts.skin, P.w); P.ch.aimW = 1; P.ch.silenced = L.silenced; P.ch.rifle = L.id === 'flats'; P.ch.setWeapon(P.w); P.ch.pos.set(c.x, c.y || 0, c.z); P.ch.yaw = P.ch.a.face = P.yaw; if (c.y && !c.stay) P.mode = P.ch.mode = 'fall'; P.ch.animate(0.01);
  G.horde = s.horde ? { wave: 0, queue: [], rest: HORDE.first, gap: 0 } : null;
  const api = { explode, fire, noise, uv, soundAt, shoot: foeShoot, gun: GUN, G, P, FOE, TUNE, scene, foes: () => foes, items: () => items, echo: () => echo.ch, decoy: () => echo.ch, setFoes: v => { foes = v; }, spawn, raise, hear, know, foeShoot, spray, ring, play, sting, near: soundAt, toast, save, addItem, hitMark, hurtMe, hurtFoe, openStation, resetMove, rumble, finish, cam, refreshAll: () => refreshGrid(), ending: () => film(closing), years: n => { after = () => years(n); }, tower: () => { after = () => { dropStory(); newRun(true); }; }, skills: () => { SKILL.slow.have = true; } };
  M = null; if (s.level !== 'laundry') { M = s.level === 'flats' ? prologue ||= makePrologue(api) : s.level === 'years' ? names ||= makeNames(api) : s.level === 'vesper' ? lastcall ||= makeLastCall(api) : s.level === 'estate' ? monsoon ||= makeMonsoon(api) : mission ||= makeMission(api); M.load(s.cp, s.m); } else for (const r of rooms) r.on = r.alert = true;
  SKILL.echo.have = !!G.horde || P.skills.has('echo'); SKILL.slow.have = !P.plain;
   clearInput(); lockOn.reset(); lockOn.free = false; setSlow(1); sound.heat = sound.edge = 0;
}
const SKINS = { cass: 'Ivaan', noir: 'Noir', phantom: 'Phantom', ronin: 'Ronin', viper: 'Viper' };
let lastcall = null, monsoon = null, mission = null, prologue = null, names = null, after = null; // after: a jump to another part, made before the next frame
const opts = { size: 1, hints: true, dot: false, auto: true, follow: true, tier: 'normal', skin: 'cass', quality: 'auto', perf: false }; // size, hints and dot are set in the pause menu, tier and skin in the main menu
const fresh = () => ({ level: 'tower', tier: opts.tier, cp: 0, perks: [], skills: [], meds: 1, w: 'pistol', guns: newGuns() });
const freshP = () => { const g = newGuns(); g.smg = { have: true, mag: GUN.smg.mag, res: 90 }; return { level: 'flats', tier: opts.tier, cp: 0, perks: [], skills: [], meds: 1, w: 'smg', guns: g }; }; // the prologue: a rifle, which handles like the machine pistol, and a pistol

const fresh2 = () => { const g = newGuns(); g.smg = { have: true, mag: GUN.smg.mag, res: 60 }; return { ...fresh(), level: 'vesper', meds: 2, guns: g }; };
const fresh3 = () => { const g = newGuns(); g.smg = { have: true, mag: GUN.smg.mag, res: 60 }; g.shotgun = { have: true, mag: GUN.shotgun.mag, res: 18 }; return { ...fresh(), level: 'estate', meds: 2, guns: g }; };
const startOf = p => [PLACES[p].x, PLACES[p].y, PLACES[p].z, 0], freshY = phase => { const s = { ...fresh(), level: 'years', m: { phase }, at: startOf(phase) }; if (phase === 'sorel') { s.meds = 2; s.guns.smg = { have: true, mag: GUN.smg.mag, res: 60 }; } return s; }; // each part of The List begins with its own equipment

// ---- enemies -------------------------------------------------------------------
const uv = makeUV({ scene, P, foes: () => foes, mission: () => M, spray, near: soundAt, level: () => L });
function spawn(type, x, z, room, post, awake, yaw, floor = 0, extra) { // extra: what is different about this one
  const d = extra ? { ...FOE[type], ...extra } : L.cast ? { ...FOE[type], look: L.cast } : FOE[type], ch = new Character(scene, d.look, d.gun, d.k || 1); const y = groundAt(x, z, floor + (L.world ? 0.3 : 3)); ch.pos.set(x, y, z); ch.yaw = yaw ?? Math.PI * (Math.random() < 0.5 ? 0 : 1);
  const f = { type, d, ch, hp: d.hp, maxHp: d.hp, room, post, home: [x, z], state: awake ? 'fight' : 'calm', see: 0, path: null, think: rand(0, 0.3), react: awake ? rand(0.3, 0.8) : 0, rest: rand(0.4, 1.2), burst: 0, tell: 0, cool: 0, stun: 0, crowd: 0, shove: 0, shoveT: 0, steadyT: 0, shield: type === 'boss' ? 300 : 0, shT: 0, hold: 0, toPost: true, bomb: 5, dead: false, lost: 0, stuck: 0, stag: 0, braceT: 0, pain: 0, painT: 0, fooled: 0, exec: null };
  ch.steady = type === 'boss'; if (type === 'boss') { f.bubble = new THREE.Mesh(new THREE.IcosahedronGeometry(1.15, 2), new THREE.MeshBasicMaterial({ color: '#ff8a66', wireframe: true, transparent: true, opacity: 0.4 })); ch.group.add(f.bubble); ch.yaw = Math.PI; }
  ch.animate(0.01); foes.push(f); return f;
}
function spawnRoom(i) { const r = rooms[i]; if (!r || r.on) return; r.on = true; for (const e of r.enemies) spawn(e[0], e[1], e[2], i, e[3], false, e[4]); }
// Everyone near a loud noise or a friend in trouble joins the fight. In the laundry that is the whole room.
function raise(p, r, i) { if (!L.world) { alertRoom(i); return; } for (const f of foes) if (!f.dead && f.state === 'calm' && f.type !== 'lind' && Math.hypot(f.ch.pos.x - p.x, f.ch.pos.z - p.z, (f.ch.pos.y - p.y) * 1.6) < r) { f.state = 'fight'; f.path = null; f.react = rand(0.3, 0.9); know(f, p, true); } }
// In the tower a guard only knows where the player was last seen or heard. hunt: he has lost them and is searching round that place.
function know(f, p, hunt = false) { if (!L.world || f.panic) return; (f.known ||= new V()).set(p.x, p.y, p.z); f.quiet = 0; f.hunt = hunt; f.there = false; f.go = null; }
// A noise: guards near it turn to look. The nearest two go to see what it was, if it was loud or they keep hearing it.
function hear(p, r, loud, k = 2.5) {
  const by = []; for (const f of foes) { if (f.dead || f.type === 'lind' || f.panic || f.actor) continue; const d = Math.hypot(f.ch.pos.x - p.x, f.ch.pos.z - p.z, (f.ch.pos.y - p.y) * k); if (d > r) continue; if (f.state !== 'calm') { if (f.hunt && !f.los) know(f, p, true); continue; } f.heard = Math.max(f.heard || 0, 2.5); f.hx = p.x; f.hz = p.z; f.sus = (f.sus || 0) + 1; if (loud || f.sus > 5) by.push([d, f]); }
  for (const [, f] of by.sort((a, b) => a[0] - b[0]).slice(0, 2)) if (!f.go?.body) { f.go = { x: p.x, y: p.y, z: p.z, t: 0, wait: 0 }; f.path = null; f.sus = 0; }
}
// A noise the player makes. Guards nearby turn to look, and Dr. Lindqvist comes to see.
function noise(p, r) { if (!M || r <= 0) return; if (!M.sealed) hear(p, r * 0.6, r > 14); M.heard(p, r); }
const STEPS = { step: [0, 7, 14], land: [8, 8, 12], slide: [9, 9, 9], dive: [5, 5, 5] }; // how far a step carries when crouched, running and sprinting, and so on
// A sound with a place: quieter and duller far away, and from the right side.
const sA = new V(); // its own, because callers pass in the shared ones
export function soundAt(n, p, vol = 1, reach = 26, o = null) { const d = sA.copy(p).sub(P.ch.pos).length(), k = clamp(1.15 - d / reach, 0, 1); if (k <= 0) return; play(n, vol * k, { ...o, far: d > 7, pan: clamp(sA.setY(0).normalize().dot(right), -1, 1) * Math.min(1, d / 4) }); }
function alertRoom(i) {
  const r = rooms[i]; if (!r || r.alert) return; r.alert = true;
  for (const f of foes) if (f.room === i && !f.dead && f.state === 'calm') { f.state = 'fight'; f.react = rand(0.25, 0.75); }
}
const living = i => foes.filter(f => f.room === i && !f.dead);
const eye = f => f.ch.p[J.head], chest = c => c.p[J.chest];
const tA = new V(), tB = new V(), tC = new V();

function foeStep(f, dt) {
  const c = f.ch, prey = M?.prey(f), me = prey || target(f), d = f.d;
  if (f.type === 'lind') { M.doc.foe(dt); return; } if (f.actor) return; // the level moves this one
  if (f.dead) { c.stepRag(dt); return; }
  if (f.exec) { f.exec.t = Math.max(0, P.exec?.t ?? 1); c.victim = f.exec; c.aimW += (0 - c.aimW) * Math.min(1, dt * 14); c.animate(dt); return; } // held by Ivaan
  if (f.brain?.(dt)) return; // someone with a mind of their own: brood.js, gang.js, saint.js and seraph.js
  c.vel.set(0, 0, 0); f.fooled -= dt; f.pain = Math.max(0, f.pain - dt * 45);
  const dx = me.pos.x - c.pos.x, dz = me.pos.z - c.pos.z, dist = L.world ? Math.hypot(dx, dz, (me.pos.y - c.pos.y) * 0.9) : Math.hypot(dx, dz), room = rooms[f.room];
  f.think -= dt; f.stun -= dt; f.cool -= dt; f.shT -= dt; f.steadyT -= dt; f.shoveT -= dt;
  if (f.bubble) {
    if (f.shield <= 0 && f.shT <= 0) { f.shield = 300; play('on', 0.6); }
    f.bubble.visible = f.shield > 0; f.bubble.position.copy(c.pos).y += 1.15; f.bubble.rotation.y += dt; f.bubble.material.opacity = 0.16 + Math.max(0, f.flashS || 0); f.flashS = Math.max(0, (f.flashS || 0) - dt * 3);
  }
  if (f.think <= 0) { f.think = 0.18; f.los = clearLine(eye(f), chest(me), { soft: true }) && (P.hp > 0 || !!prey); if (f.los && f.hunt && !prey && dist > (rule.slips && behind(f) ? 1.8 : 3) * spotted(P) && (dist > TUNE.sight * rule.sight * 1.15 * spotted(P) || (-Math.sin(c.yaw) * dx - Math.cos(c.yaw) * dz) / dist < 0.2)) f.los = false; if (M && f.state === 'calm' && !f.go?.body && !f.panic) findBody(f); }
  if (f.type === 'boss') shoveStep(f, dt, Math.hypot(P.ch.pos.x - c.pos.x, P.ch.pos.z - c.pos.z));
  c.shock = f.stun > 0; c.alert = f.state !== 'calm'; c.hot = f.tell > 0 || f.burst > 0; c.shove = f.shove > 0 ? 1 - f.shove / TUNE.shoveTell : 0; c.windup = f.bomb < TOSS_T && f.los && dist > 4 && f.type === 'boss' ? 1 - Math.max(0, f.bomb) / TOSS_T : 0;
  if (f.stun > 0) { c.crouch += (0.75 - c.crouch) * Math.min(1, dt * 8); c.aimW += (0.1 - c.aimW) * Math.min(1, dt * 8); if (Math.random() < dt * 14) spray(chest(c), { x: 0, y: 0.5, z: 0 }, 1, '#7ff0e6', { speed: 2, life: 0.3 }); c.animate(dt); return; }
  c.crouch += (0 - c.crouch) * Math.min(1, dt * 6);
  if (f.kb) { c.pos.addScaledVector(f.kb, dt); f.kb.multiplyScalar(Math.exp(-dt * 7)); if (f.kb.lengthSq() < 0.05) f.kb = null; }
  if (f.stag > 0) { // reeling from a blow: no moving, no shooting
    f.stag -= dt; f.path = null; pushOut(c.pos, 0.33, 1.7); c.pos.y = Math.max(groundAt(c.pos.x, c.pos.z, c.pos.y), c.pos.y - dt * 6); c.aimW += (0 - c.aimW) * Math.min(1, dt * 14); c.animate(dt); return;
  }
  const walk = (tx, tz, sp) => { const ax = tx - c.pos.x, az = tz - c.pos.z, l = Math.hypot(ax, az); if (l < 0.12) return true; c.vel.set(ax / l * sp, 0, az / l * sp); return false; };
  const follow = sp => { if (!f.path || !f.path.length) return true; const n = f.path[0]; if (Math.hypot(n.x - c.pos.x, n.z - c.pos.z) < 0.35) f.path.shift(); else walk(n.x, n.z, sp); return !f.path.length; };
  const turn = (yaw, k) => { let a = (yaw - c.yaw) % (Math.PI * 2); if (a > Math.PI) a -= 2 * Math.PI; if (a < -Math.PI) a += 2 * Math.PI; c.yaw += a * Math.min(1, dt * k); };

  if (f.panic) M.panic(f, dt, follow, turn, me, dist);
  else if (f.state === 'calm') {
    c.aimW += (0 - c.aimW) * Math.min(1, dt * 5);
    f.sus = Math.max(0, (f.sus || 0) - dt * 0.8); f.wary = Math.max(0, (f.wary || 0) - dt);
    if (f.go) lookInto(f, dt, follow, turn); else if (f.route) patrol(f, dt, follow, turn);
    else if (f.post) { const t = f.toPost ? f.post : f.home; f.hold -= dt; if (f.hold <= 0 && walk(t[0], t[1], 1.2)) { f.toPost = !f.toPost; f.hold = rand(1.5, 3); } if (c.vel.lengthSq() > 0.1) turn(Math.atan2(-c.vel.x, -c.vel.z), 6); }
    if (f.heard > 0 && !(f.go && (f.go.t > 0.9 || f.go.body))) { f.heard -= dt; c.vel.set(0, 0, 0); turn(Math.atan2(c.pos.x - f.hx, c.pos.z - f.hz), 5); } // a noise: stop and look
    const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw), dot = (fx * dx + fz * dz) / (dist || 1);
    if (echo.ch && echo.ch.pos.distanceTo(c.pos) < 14 && f.see <= 0) { f.hold = Math.max(f.hold, 0.5); c.vel.set(0, 0, 0); turn(Math.atan2(c.pos.x - echo.ch.pos.x, c.pos.z - echo.ch.pos.z), 5); } // an unaware guard turns to look at the decoy
    const sp = spotted(P) * (M?.blend ?? 1); if (f.los && !M?.sealed && (L.world || P.ch.pos.z < room.z0 + 7) && (dist < TUNE.sight * rule.sight * sp && dot > 0.35 || dist < 2.2 * sp * sp)) f.see += dt * sp * (dist < 8 ? 3 : 1.5) * (f.wary > 0 || M?.edgy ? 1.5 : 1); else f.see = Math.max(0, f.see - dt);
    if (f.see > 0.7) { f.state = 'fight'; f.react = 0.35; know(f, me.pos); raise(c.pos, 9, f.room); }
  } else {
    f.react -= dt; const blind = L.world && !prey && !f.los && f.known;
    if (L.world && !prey) track(f, dt, me);
    if (!blind) turn(Math.atan2(-dx, -dz), 9); else if (c.vel.lengthSq() < 0.1 && !f.path) turn(f.there ? c.yaw + Math.sin(G.time * 1.3 + c.pos.x) * 0.8 : Math.atan2(c.pos.x - f.known.x, c.pos.z - f.known.z), f.there ? 2.5 : 7); c.aimW += (1 - c.aimW) * Math.min(1, dt * 7);
    f.hold -= dt;
    const tooClose = dist < d.min * 0.6 && f.type !== 'shot';
    if (f.pin > 0) f.pin -= dt; if (f.flank) flankStep(f, dt, dist);
    if (f.path) { if (follow(f.burst > 0 || f.tell > 0 ? d.speed * 0.45 : d.speed)) { f.path = null; f.hold = rand(0.8, 2); } }
    else if (f.pin > 0) ; // keeps the player's head down
    else if (blind && !f.keep) { if (f.hold <= 0 || !f.there && f.hold < 1) seek(f); }
    else if (f.hold <= 0 || (!f.los && f.hold < 1) || (tooClose && f.hold < 1.2)) plan(f, dist);
    // attack
    if (f.react <= 0 && (P.hp > 0 || prey)) {
      f.rest -= dt;
      const busy = attackBusy - (f.burst > 0 || f.tell > 0 ? 1 : 0); // attackBusy counts this foe too when it is already attacking
      if (f.burst <= 0 && f.tell <= 0 && f.rest <= 0 && !f.flank && (f.los || f.pin > 0) && P.mode !== 'exec' && dist < d.max * 1.5 && (busy < (G.horde ? attackers(G.horde.wave) : TUNE.attackers) || f.type === 'boss')) { f.tell = 0.34; f.burst = Math.round(rand(...d.burst)); play('tick', 0.5); }
      if (f.tell > 0) { f.tell -= dt; if (f.tell < 0.24 && Math.random() < dt * 45) spray(c.muzzle, { x: 0, y: 0, z: 0 }, 1, '#ff5a36', { speed: 0.3, size: 0.07, life: 0.12, g: 0 }); } // the muzzle glints once the gun is up
      else if (f.burst > 0 && f.cool <= 0) { if (!f.los && !(f.pin > 0) && f.burst < 3) f.burst = 0; else { foeShoot(f, dist); f.burst--; f.cool = d.gap; } if (f.burst <= 0) f.rest = rand(...d.rest); }
      if (f.type === 'boss') { f.bomb -= dt; if (f.bomb <= 0 && f.los && dist > 4) { f.bomb = rand(6, 9); throwBomb(f); } }
    }
  }
  for (const o of foeHash.near(c.pos.x, c.pos.y, c.pos.z, nearFoes)) if (o !== f && !o.dead && Math.abs(o.ch.pos.y - c.pos.y) < 1.5) { const ax = c.pos.x - o.ch.pos.x, az = c.pos.z - o.ch.pos.z, l = Math.hypot(ax, az); if (l < 0.75 && l > 0.01) { c.pos.x += ax / l * (0.75 - l) * 0.5; c.pos.z += az / l * (0.75 - l) * 0.5; } }
  if (f.state !== 'calm' && L.world && !prey && !f.los && f.known && c.vel.lengthSq() > 0.1) turn(Math.atan2(-c.vel.x, -c.vel.z), 7);
  c.pos.addScaledVector(c.vel, dt); pushOut(c.pos, 0.33, 1.7);
  const g = groundAt(c.pos.x, c.pos.z, c.pos.y); c.pos.y = g > c.pos.y ? Math.min(g, c.pos.y + dt * 5) : Math.max(g, c.pos.y - dt * 6);
  if (L.world && !prey && !f.los && f.known) tA.set(-Math.sin(c.yaw), -0.08, -Math.cos(c.yaw)).normalize(); else { tA.copy(chest(me)); if (P.ch.flat < 0.3) tA.y -= 0.12; tA.sub(c.p[J.shR]).normalize(); } if (f.state !== 'calm' || f.panic && (f.tell > 0 || f.burst > 0)) c.aim.lerp(tA, Math.min(1, dt * 12)).normalize(); else c.aim.set(-Math.sin(c.yaw), 0, -Math.cos(c.yaw));
  c.animate(dt);
}
// Guards who work together. While the player stays behind the same cover, the ones who know where keep firing at it and one goes round to the side.
// Leaving the spot unseen breaks it up, and they go back to searching.
const crew = { at: null, t: 0, cool: 0, told: false };
function tactics(dt) {
  if (!rule.flank || P.hp <= 0 || M?.film) return; const me = P.ch.pos; crew.cool -= dt; crew.think = (crew.think || 0) - dt;
  if (!crew.at || crew.at.distanceTo(me) > 2.2) { crew.at = me.clone(); crew.t = 0; for (const f of foes) { f.pin = 0; f.flank = null; } } else crew.t += dt;
  if (crew.t < (P.mode === 'cover' ? 0.6 : 1.6) || crew.think > 0) return; crew.think = 0.25;
  const men = foes.filter(f => !f.dead && f.state === 'fight' && f.d.gun && f.type !== 'boss' && !f.dug && !f.actor && !f.exec && !f.panic && f.react <= 0 && !(f.fooled > 0) && !M?.prey(f) && Math.abs(f.ch.pos.y - me.y) < 1.5 && f.ch.pos.distanceTo(me) < 24 && (f.los || (L.world ? f.known && !f.there && f.known.distanceTo(me) < 2.2 : crew.t < 12)));
  if (men.length < 2) return; let going = men.find(f => f.flank); if (!going && crew.cool > 0) return;
  if (!going) { // someone has to be held back by cover, or there is nothing to go round
    if (men.some(f => f.los && f.ch.pos.distanceTo(me) < 7)) return; const pinned = men.filter(f => !f.los && atCover(f)); if (!pinned.length) return;
    for (const f of men.filter(f => f !== pinned[0]).sort((a, b) => (a.type === 'shot') - (b.type === 'shot') || a.ch.pos.distanceTo(me) - b.ch.pos.distanceTo(me)).slice(0, 2)) { const p = wayRound(f, pinned[0]); if (!p) continue; going = f; f.path = p; f.pin = 0; f.burst = f.tell = 0; f.flank = { t: 10, step: 0 }; break; }
    crew.cool = going ? 9 : 2; if (!going) return; if (!crew.told) { crew.told = true; toast('One of them is coming round the side'); }
  }
  for (const f of men) if (f !== going && !f.los && atCover(f)) { if (!(f.pin > 0)) f.rest = Math.min(f.rest, 0.4); f.pin = 0.8; f.path = null; f.hold = 0.8; }
}
const lastSeen = f => { const p = L.world && f.known || P.ch.pos; return tB.copy(p).setY(p.y + (P.crouch || P.cover?.low ? 0.65 : 1.15)); };
function atCover(f) { const e = eye(f), to = lastSeen(f), l = to.distanceTo(e), h = raycast(e, tC.copy(to).sub(e).divideScalar(l), l, {}); return !!h && l - h.t < 3; } // is what stands between them close to the player?
function wayRound(f, other) { // a path to where the cover does not help, that keeps clear of the player on the way
  const me = P.ch.pos, a0 = Math.atan2(other.ch.pos.x - me.x, other.ch.pos.z - me.z), side = Math.random() < 0.5 ? 1 : -1, deny = i => { const q = cellPos(i); return Math.hypot(q.x - me.x, q.z - me.z) < 3.4 && Math.abs(q.y - me.y) < 1.5; }; let tries = 0;
  for (const a of [1.7, -1.7, 2.3, -2.3, 1.2, -1.2, 2.9]) for (const l of [6, 8.5, 4.5]) {
    const i = cellAt(me.x + Math.sin(a0 + a * side) * l, me.z + Math.cos(a0 + a * side) * l, me.y); if (!isOpen(i)) continue; const q = cellPos(i); if (Math.abs(q.y - me.y) > 0.8 || !clearLine(tA.set(q.x, q.y + 1.5, q.z), chest(P.ch), { soft: true })) continue;
    if (++tries > 4) return null; const c = f.ch.pos, p = findPath(c.x, c.z, q.x, q.z, deny, c.y, q.y); if (!p) continue; let n = 0; for (let j = 1; j < p.length; j++) n += Math.hypot(p[j].x - p[j - 1].x, p[j].z - p[j - 1].z); if (n < 32) return p.slice(1);
  }
  return null;
}
function flankStep(f, dt, dist) { // he can be heard coming, and shoots as soon as he has a line
  const q = f.flank; if ((q.step -= dt) < 0) { q.step = 0.34; soundAt('step', f.ch.pos, 1.4, 22); }
  if ((q.t -= dt) < 0 || !f.path || f.los && dist < f.d.max) { if (f.los) for (const o of foes) if (o.pin > 0) o.pin = 3; f.flank = null; f.path = null; f.hold = 1.5; f.rest = Math.min(f.rest, 0.35); }
}
// Someone who sees the player tells everyone near. Someone who doesn't goes to where they were, looks round there, and in the end gives up.
const SEARCH = 20, RADIO = 15; // seconds of looking, and how far a shout carries
function track(f, dt, me) {
  if (f.los) { const t = f.known; if (!t || f.hunt || t.distanceToSquared(me.pos) > 0.25) { know(f, me.pos); for (const o of foes) if (o !== f && !o.dead && o.state === 'fight' && !o.los && o.type !== 'lind' && o.ch.pos.distanceTo(f.ch.pos) < RADIO) know(o, me.pos, o.hunt); } f.quiet = 0; f.hunt = false; return; }
  if (!f.known || f.dug) return; const c = f.ch.pos, k = f.known; f.quiet += dt; if (f.quiet > 1.2) f.hunt = true; if (!f.there && Math.hypot(c.x - k.x, c.z - k.z) < 2.2 && Math.abs(c.y - k.y) < 1.5) { f.there = true; f.quiet = 1.2; f.hold = 0.8; f.path = null; }
  if (f.quiet > (f.there ? SEARCH : 45)) { f.state = 'calm'; f.see = 0; f.path = f.go = null; f.burst = f.tell = 0; f.hunt = f.there = false; f.wary = 40; f.pathT = 0; f.hold = 0; }
}
function seek(f) {
  const c = f.ch.pos, k = f.known; let q = k; if (f.there) { q = null; for (let i = 0; i < 8 && !q; i++) { const a = rand(0, 6.28), l = rand(3, 9), n = cellAt(clamp(k.x + Math.cos(a) * l, ...(L.bounds?.x || [-13.4, 13.4])), clamp(k.z + Math.sin(a) * l, ...(L.bounds?.z || [-66.4, -5.6])), k.y); if (isOpen(n) && Math.abs(cellPos(n).y - k.y) < 1) q = cellPos(n); } }
  const p = q && findPath(c.x, c.z, q.x, q.z, undefined, c.y, q.y); f.path = p ? p.slice(1, 40) : null; f.hold = rand(0.8, 1.8); if (!p && !f.there) { f.there = true; f.quiet = 1.2; }
}
// A calm guard who sees someone lying dead goes to look, then calls the others near and they search.
function findBody(f) {
  const c = f.ch; for (const o of foes) { if (!o.dead || o.found || o.type === 'lind' || o.gone) continue; const q = o.ch.p[J.pel], dx = q.x - c.pos.x, dz = q.z - c.pos.z, l = Math.hypot(dx, dz); if (l > 11 || Math.abs(q.y - c.pos.y) > 1.6 || l > 1.5 && (-Math.sin(c.yaw) * dx - Math.cos(c.yaw) * dz) / l < 0.4 || !clearLine(eye(f), tB.copy(q).setY(q.y + 0.25), {})) continue; o.found = true; f.go = { x: q.x, y: c.pos.y, z: q.z, t: 0, wait: 0, body: true }; f.path = null; soundAt('tick', c.pos, 0.8); return; }
}
function lookInto(f, dt, follow, turn) {
  const c = f.ch, g = f.go, l = Math.hypot(g.x - c.pos.x, g.z - c.pos.z); g.t += dt; c.alert = true; if (g.t < (g.body ? 0.5 : 0.9)) { turn(Math.atan2(c.pos.x - g.x, c.pos.z - g.z), 6); return; }
  if (l < 1.5 && Math.abs(g.y - c.pos.y) < 1.5 || g.wait > 0 || g.t > 30) {
    f.path = null; g.wait += dt; if (g.body) { c.crouch += (0.8 - c.crouch) * Math.min(1, dt * 14); if (g.wait > 1.3) { toast('A guard found a body'); f.state = 'fight'; f.react = 0.6; know(f, g, true); f.there = true; raise(c.pos, 13, f.room); } return; }
    turn(c.yaw + Math.sin(g.wait * 2.2) * 0.9, 3); if (g.wait > 3.5) { f.go = null; f.wary = 15; } return;
  }
  if (!f.path) { f.path = findPath(c.pos.x, c.pos.z, g.x, g.z, undefined, c.pos.y, g.y)?.slice(1) || null; if (!f.path) { f.go = null; return; } } if (follow(g.body ? 3 : 2)) f.path = null; if (c.vel.lengthSq() > 0.1) turn(Math.atan2(-c.vel.x, -c.vel.z), 7);
}
// A calm guard walks a route that can lead through several storeys. Someone who just stands there looks one way.
function patrol(f, dt, follow, turn) {
  const c = f.ch, r = f.route; if (f.heard > 0) return; if (r.length < 2) { const h = r[0]; if (Math.hypot(h[0] - c.pos.x, h[2] - c.pos.z) > 0.6) { f.path ||= findPath(c.pos.x, c.pos.z, h[0], h[2], undefined, c.pos.y, h[1])?.slice(1) || null; if (follow(1.4)) f.path = null; if (c.vel.lengthSq() > 0.1) turn(Math.atan2(-c.vel.x, -c.vel.z), 6); } else turn(f.face, 4); return; }
  f.hold -= dt; if (f.hold > 0) return; const t = r[f.ri % r.length];
  if (!f.path) { const p = findPath(c.pos.x, c.pos.z, t[0], t[2], undefined, c.pos.y, t[1]); if (!p) { f.ri++; f.hold = 1; return; } f.path = p.slice(1); f.pathT = 0; }
  if ((f.pathT += dt) > 45 || follow(f.cap ? 1.7 : 1.35)) { f.path = null; f.ri++; f.hold = rand(1.2, 2.6); } if (c.vel.lengthSq() > 0.1) turn(Math.atan2(-c.vel.x, -c.vel.z), 6);
}
function plan(f, dist) {
  const c = f.ch, d = f.d, r = rooms[f.room], who = M?.prey(f) || target(f), me = who.pos; let best = null, bs = -1e9;
  for (let i = 0; i < 14; i++) {
    const a = rand(0, 6.28), l = rand(1.5, 8), i0 = cellAt(clamp(c.pos.x + Math.cos(a) * l, -r.x + 0.6, r.x - 0.6), clamp(c.pos.z + Math.sin(a) * l, r.z1 + 0.6, r.z0 - 0.6), c.pos.y); if (!isOpen(i0)) continue;
    const q = cellPos(i0); if (f.keep && (q.x < f.keep[0] || q.x > f.keep[1] || q.z < f.keep[2] || q.z > f.keep[3])) continue; const dd = Math.hypot(q.x - me.x, q.z - me.z); let s = -Math.abs(dd - clamp(dd, d.min, d.max)) * 1.4 - l * 0.12 + Math.random();
    tA.set(q.x, q.y + 1.5, q.z); if (clearLine(tA, chest(who), { soft: true })) s += 3; tA.y = q.y + 0.6; if (!clearLine(tA, chest(who), {})) s += 1.4;
    for (const o of foes) if (o !== f && !o.dead) s -= Math.max(0, 2.5 - Math.hypot(o.ch.pos.x - q.x, o.ch.pos.z - q.z)) * 1.2;
    if (s > bs) { bs = s; best = q; }
  }
  const far = !f.keep && !f.los && (dist > d.max || ++f.lost > 2);
  if (far || !best) { const p = findPath(c.pos.x, c.pos.z, me.x, me.z, undefined, c.pos.y, me.y); f.path = p ? p.slice(1, 14) : null; f.lost = 0; } else { const p = best && findPath(c.pos.x, c.pos.z, best.x, best.z, undefined, c.pos.y, best.y); f.path = p ? p.slice(1, 30) : null; if (f.los) f.lost = 0; }
  if (!f.path) f.hold = 0.8;
}
function foeShoot(f, dist) {
  const c = f.ch, d = f.d; c.recoil = 1; const from = clearLine(c.p[J.shR], c.muzzle, {}) ? c.muzzle : c.p[J.shR];
  const moving = Math.hypot(P.ch.vel.x, P.ch.vel.z) / 5, sp = TUNE.enemySpread * (1 + moving * 0.5 + (airborne(P) ? 0.9 : P.mode === 'roll' ? 1.5 : 0)) * (d.n ? 1.5 : 1) * (f.panic ? 2.4 : 1);
  if (f.pin > 0 && !f.los) lastSeen(f); else tB.copy(chest(M?.prey(f) || target(f))); tB.y -= 0.15; tB.sub(from).normalize();
  for (let i = 0; i < (d.n || 1); i++) fire(from, tB, sp, d.dmg * (rule.dmg[f.type] ?? rule.dmg.grunt), false, TUNE.enemyBullet);
  muzzle(c.muzzle, tB, d.n ? 1.6 : 1); play(d.gun, clamp(1.1 - dist / 30, 0.2, 0.8), { far: true, pan: clamp(tC.copy(c.pos).sub(P.ch.pos).setY(0).normalize().dot(right), -1, 1) });
}
const TOSS_T = 0.5; // seconds Holt draws the arm back before a grenade leaves the hand
function throwBomb(f) {
  f.ch.toss = true;
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 1), new THREE.MeshBasicMaterial({ color: '#ff5a36' })); scene.add(m); const p = f.ch.p[J.haL].clone(), T = 1.05, t = target(f).pos;
  bombs.push({ m, p, v: new V((t.x - p.x) / T, (t.y - p.y) / T + 4.9 * T, (t.z - p.z) / T), t: 1.75 }); toast('Grenade! Move');
}
// Holt answers crowding: a warning ring, then a shock that throws the player off. A dodge avoids it.
function shoveStep(f, dt, dist) {
  const p = f.ch.pos, near = dist < TUNE.shoveNear && Math.abs(P.ch.pos.y - p.y) < 1.5 && P.hp > 0;
  if (f.stun > 0) { f.crowd = f.shove = 0; return; }
  if (f.shove > 0) {
    if ((f.shove -= dt) > 0) return;
    f.crowd = 0; f.shoveT = TUNE.shoveRest; f.ch.burst = true; ring(p, TUNE.shoveReach, '#ff5a36'); play('pulse', 0.8); G.shake = Math.max(G.shake, 0.3);
    if (dist > TUNE.shoveReach || Math.abs(P.ch.pos.y - p.y) > 1.5 || P.inv > 0 || P.hp <= 0 || P.chain) return;
    hurtMe(TUNE.shoveDmg * rule.blast, p); if (P.hp <= 0) return;
    const c = P.ch, x = c.pos.x - p.x, z = c.pos.z - p.z, l = Math.hypot(x, z) || 1;
    resetMove(P); P.mode = 'fall'; P.vy = 3; c.vel.set(x / l * 7.5, 0, z / l * 7.5);
  } else {
    f.crowd = near ? f.crowd + dt : Math.max(0, f.crowd - dt);
    if (f.crowd > TUNE.shoveAfter && f.shoveT <= 0) { f.shove = TUNE.shoveTell; f.flashS = 1.4; ring(p, 1.6, '#ff5a36'); play('on', 0.8); if (!f.warned) { f.warned = true; toast('Holt is charging a shock. Dodge!'); } }
  }
}
// A kill nobody saw stays quiet. Guards who can see the body fall raise the alarm.
const witnessed = f => living(f.room).some(o => {
  if (o === f || o.type === 'lind' || Math.abs(o.ch.pos.y - f.ch.pos.y) > 3) return false; const x = f.ch.pos.x - o.ch.pos.x, z = f.ch.pos.z - o.ch.pos.z, l = Math.hypot(x, z);
  return l < 3 || (l < TUNE.sight * rule.sight && (-Math.sin(o.ch.yaw) * x - Math.cos(o.ch.yaw) * z) / l > 0.35 && clearLine(eye(o), chest(f.ch), { soft: true }));
});
const big = f => f.type === 'boss' || !!f.d.tough; // harder to stagger and to kill in one go. floor: health that nothing takes them below for now
// Somebody with a voice of their own says so when it hurts. f.voice: { hurt, die: names of sounds, rate, gap: seconds between two cries, vol }
export function cry(f, how) { const v = f.voice, n = v?.[how]; if (!n || how === 'hurt' && f.cryT > G.time) return; f.cryT = G.time + (v.gap ?? 0.7) * (0.8 + Math.random() * 0.6); soundAt(n, f.ch.pos, v.vol ?? 1, 40, { rate: v.rate ?? 1 }); }
function hurtFoe(f, dmg, head, dir, pt, src) {
  if (f.dead) return; if (f.type === 'lind') { M.doc.hurt(dmg, head, dir, pt, src); return; } if (f.onHurt) { const r = f.onHurt(dmg, head, dir, pt, src); if (r === false) return; if (typeof r === 'number') dmg = r; } f.hitBy = src; const exec = src === 'execute', calm = f.state === 'calm' || f.slipped || lostHim(f), isQuietGun = (P.ch.silenced && P.w === 'pistol') || !!GUN[P.w]?.hush, hush = !src && calm && isQuietGun && dmg * 2.5 * (head ? (P.w === 'dmr' ? 2.8 : 2.6) : 1) >= f.hp, quiet = (exec || hush) && calm && !witnessed(f); if (hush) toast(quiet ? 'Silent kill' : 'Seen'); if (exec) { src = 'melee'; dmg = f.hp; if (calm) toast(quiet ? 'Silent kill' : 'Seen'); }
  if (M && !calm && !f.los) know(f, P.ch.pos, true); if (f.state === 'calm') { if (!quiet) { f.state = 'fight'; f.react = 0.5; know(f, P.ch.pos); } dmg *= 2.5; } else if (G.time < f.unaware || calm) dmg *= 2.5; if (!quiet) raise(f.ch.pos, 10, f.room);
  if (src !== 'melee' || f.hp > dmg) f.fooled = 0;
  if (f.shield > 0 && src !== 'chain') { f.shield -= src === 'blast' ? 300 : src === 'melee' ? dmg * MELEE.shieldMul : dmg; f.flashS = 0.5; hitMark('block'); play('block'); if (f.shield <= 0) { f.shT = 7; play('off'); toast('Shield down'); } else if (!f.told && f.shield < 200) { f.told = true; toast('A Pulse shorts out the shield'); } return; }
  if (head) dmg *= (big(f) ? 1.7 : P.w === 'dmr' ? 2.8 : 2.6) * (P.perks.has('read') ? 1.4 : 1);
  if (exec) dmg = f.hp; if (f.floor) dmg = Math.min(dmg, Math.max(0, f.hp - f.floor)); f.hp -= dmg; if (!src && f.hp > 0) bulletStagger(f, dmg, dir);
  if (!big(f) && src !== 'melee' && G.time > f.painT) { f.burst = 0; f.tell = 0; f.rest = Math.max(f.rest, 0.35); }
  f.ch.hit(dir, pt, big(f) ? 0.35 : src === 'blast' ? 1.6 : src === 'melee' ? 0.9 : head || P.w === 'shotgun' ? 1.1 : 0.7);
  spray(pt, tC.copy(dir).multiplyScalar(-0.5), head ? 20 : 12, '#a3201c', { speed: 4.2, spread: 0.6, size: 0.04, life: 0.55 }); if (!src) spray(pt, tC.copy(dir).multiplyScalar(0.8), head ? 14 : 7, '#7d1512', { speed: 5, spread: 0.35, size: 0.045, life: 0.5 }); // and out of the back
  if (f.nonlethal && f.hp <= 0) { f.hp = 1; hitMark(head ? 'head' : 'hit'); f.onDefeat?.(dir, pt, src, head); return; }
  if (f.hp > 0) { hitMark(head ? 'head' : 'hit'); play(head ? 'head' : 'hit'); cry(f, 'hurt'); return; }
  if (!src && !P.chain) { G.stop = Math.max(G.stop, head || P.w === 'shotgun' ? TUNE.headStop : TUNE.killStop); G.shake = Math.max(G.shake, 0.16); rumble(0.7, 90); }
  f.dead = true; hitMark('kill'); play('kill'); soundAt(src === 'execute' ? 'gasp' : 'foedie', f.ch.pos, f.voice ? 0.6 : 1, 34); if (!exec && src !== 'execute') cry(f, 'die'); G.kills++; if (head) G.heads++;
  const silent = quiet && !f.panic; P.charge = Math.min(100, P.charge + (silent ? rule.silent : exec || head && src !== 'chain' ? rule.skilled : rule.kill) * (head && P.perks.has('read') ? 2 : 1));
  if (silent) { G.silent++; SKILL.chain.cd = Math.max(0, SKILL.chain.cd - rule.silentCd); if (rule.medEvery && G.silent % rule.medEvery === 0) { addItem('med', f.ch.pos.x, f.ch.pos.y, f.ch.pos.z, f.room); toast('Silent kill. This one carried an injector'); } } if (P.perks.has('debt')) P.hp = Math.min(P.maxHp, P.hp + 12);
  if (P.perks.has('fall') && airborne(P)) { const w = P.guns[P.w]; w.mag = GUN[P.w].mag; P.reload = 0; }
  if (f.bubble) f.bubble.visible = false;
  const imp = tC.copy(dir).multiplyScalar(exec ? 1 : (src === 'blast' ? 7 : src === 'melee' ? 4.8 : P.w === 'shotgun' ? 6.5 : 3.8) * TUNE.throwBody).clone(); imp.y += exec ? 0.2 : src === 'blast' ? 5.5 : P.w === 'shotgun' ? 2.2 : 1.4; f.ch.ragdoll(imp, pt.y - f.ch.pos.y);
  if (!f.d.gun || f.d.bare) ; else if (f.d.gun !== 'pistol') addItem('gun', f.ch.pos.x, f.ch.pos.y, f.ch.pos.z, f.room, f.d.gun, GIVES[f.d.gun]); else if (Math.random() < 0.35) addItem('ammo', f.ch.pos.x, f.ch.pos.y, f.ch.pos.z, f.room);
  f.onDeath?.(dir, pt, src, head); M?.killed(f, dir);
  if (!M && !living(f.room).length && !wavesLeft()) G.killcam = { f, t: 1.25, a: Math.atan2(dir.x, dir.z) + 1.9 };
}
// Enough bullets in a short time break someone's stance: they reel, drop what they were doing, and are open to a rush.
function bulletStagger(f, dmg, dir) {
  const boss = big(f), need = TUNE.bulletStagger * (boss ? 5 : f.d.firm ? 1.7 : 1); f.pain += dmg; const kb = (P.w === 'shotgun' ? 0.5 : 0.7) * (boss ? 0.2 : 1); f.kb ||= new V(); f.kb.addScaledVector(tA.copy(dir).setY(0), kb).clampLength(0, 5);
  if (f.pain < need || G.time < f.painT || f.shove > 0) return; f.pain = 0; f.painT = G.time + TUNE.bulletBrace; f.stag = boss ? 0.4 : 0.75; f.burst = 0; f.tell = 0;
  const d = tA.copy(dir).setY(0).normalize().clone(); f.ch.flinch = { dir: d, kind: P.w === 'shotgun' ? 2 : 0, dur: f.stag }; f.kb = d.clone().multiplyScalar(boss ? 0.8 : P.w === 'shotgun' ? 4.5 : 2.4);
}
const wavesLeft = () => G.horde?.queue.length > 0;

// ---- bullets and blasts -----------------------------------------------------------
function fire(from, dir, spread, dmg, mine, speed, kind) { // kind: { through: how many bodies it goes on from, flare: true, onHit }
  const a = rand(0, 6.28), s = Math.sqrt(Math.random()) * spread, d = dir.clone(), x = tC.set(-dir.z, 0, dir.x).normalize().clone(), y = new V().crossVectors(x, dir);
  d.addScaledVector(x, Math.cos(a) * s).addScaledVector(y, Math.sin(a) * s).normalize(); if (bullets.length < 160) bullets.push({ p: from.clone(), d, v: speed, dmg, mine, dist: 0, near: false, ...kind });
}
function smash(o, dir) { if (o.dead) return; o.dead = true; o.mesh.visible = false; o.box.off = true; const b = o.box; for (let i = 0; i < 5; i++) spray({ x: rand(b.x0, b.x1), y: rand(b.y0 + 0.2, b.y1), z: rand(b.z0, b.z1) }, dir, 12, i % 2 ? '#dff7f4' : '#9fdcd6', { speed: 3, spread: 0.7, size: 0.075, life: 1.3 }); play('glass'); noise({ x: b.x0, y: b.y0, z: b.z0 }, 22); refreshGrid(b.x0 - 1, b.z0 - 1, b.x1 + 1, b.z1 + 1); }
export function explode(p, r, dmg, mine = true) {
  blast(p, r); play('boom'); rumble(1, 260); G.shake = Math.max(G.shake, 0.5);
  for (const f of foes) { if (f.dead) { const q = f.ch.rag, d = f.ch.p[J.pel].distanceTo(p); if (q && d < r) { q.age = 0; for (const v of q.v) v.add(tA.copy(f.ch.p[J.pel]).sub(p).setY(1.2).normalize().multiplyScalar(6 * (1 - d / r) + 1)); } continue; } const d = f.ch.p[J.pel].distanceTo(p); if (d < r && clearLine(tB.copy(p).setY(p.y + 0.9), chest(f.ch), {})) hurtFoe(f, dmg * (1 - d / r * 0.6) * (mine ? 1 : 0.4), false, tA.copy(f.ch.p[J.pel]).sub(p).normalize().clone(), chest(f.ch), 'blast'); }
  M?.guests?.blast(p, r, dmg);
  const d = P.ch.p[J.pel].distanceTo(p); if (d < r) hurtMe(46 * rule.blast * (1 - d / r * 0.75), p);
  for (const o of panes) if (!o.dead && Math.hypot(o.mesh.position.x - p.x, o.mesh.position.z - p.z) < r + 1) smash(o, tA.copy(o.mesh.position).sub(p).normalize());
  for (const o of cans) if (!o.dead && !o.fuse && Math.hypot(o.x - p.x, o.z - p.z) < r) o.fuse = rand(0.12, 0.3);
}
function popCan(o) { o.dead = true; o.fuse = 0; o.mesh.visible = false; o.box.off = true; refreshGrid(o.x - 1, o.z - 1, o.x + 1, o.z + 1); explode(new V(o.x, o.y + 0.4, o.z), 4.6, 170); }
function bulletStep(dt) {
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i], len = b.v * dt, hit = raycast(b.p, b.d, len, { glass: true }); let L = hit ? hit.t : len; const end = tA.copy(b.p).addScaledVector(b.d, L).clone(); let gone = false;
    if (b.mine) { let bf = null, bh = null; for (const f of foes) { if (f.dead || b.past?.includes(f) || Math.abs(f.ch.pos.x - b.p.x) > len + 2 || Math.abs(f.ch.pos.z - b.p.z) > len + 2) continue; const h = f.ch.hitTest(b.p, end); if (h && (!bh || h.s < bh.s)) { bh = h; bf = f; } } const g = M?.guests?.shot(b, end, bh ? bh.s : 1); if (g) { end.copy(g); gone = true; } else if (bf) { end.lerpVectors(b.p, end, bh.s); hurtFoe(bf, b.dmg, bh.head, b.d, end); if (b.flare) uv.flare(end, b.d, bf); if (b.through > 0) { b.through--; (b.past ||= []).push(bf); } else gone = true; } }
    else if (M?.doc.struck(b, end) || M?.guests?.shot(b, end, 1)) gone = true; else if (P.hp > 0) { const h = P.ch.hitTest(b.p, end); if (h) { hurtMe(b.dmg, b.p); spray(end, b.d, 4, '#a3201c', { speed: 2 }); gone = true; } else if (echo.ch && end.distanceToSquared(chest(echo.ch)) < 0.6) { spray(end, b.d, 5, '#7ff0e6', { speed: 1.5, life: 0.3, g: 0 }); } else if (!b.near && end.distanceToSquared(chest(P.ch)) < 1.4) { b.near = true; play('tick', 0.8); } }
    if (!gone) for (const s of softs) if (Math.abs(s.z0 - b.p.z) < len + 0.1 && (b.p.z - s.z0) * (end.z - s.z0) < 0) { const k = (s.z0 - b.p.z) / (end.z - b.p.z), x = b.p.x + (end.x - b.p.x) * k; if (x > s.x0 && x < s.x1) for (const l of linens) if (l.z - s.z0 < 0.1 && s.z0 - l.z < 0.1 && Math.abs(l.x - x) < 1) l.push = Math.min(1, l.push + 0.3); }
    if (!gone && hit) {
      if (hit.box?.target && b.mine) { M?.shot(hit.box, b.dmg, end); bullets.splice(i, 1); continue; }
      if (hit.box?.pane) { smash(hit.box.pane, b.d); b.p.copy(end).addScaledVector(b.d, 0.05); continue; }
      gone = true; if (b.flare) uv.flare(end, b.d, null, hit); if (hit.box?.can) { if (b.mine || Math.random() < 0.15) popCan(hit.box.can); } else { mark(end, hit.ax, hit.s, hit.box); const n = new V(hit.ax === 0 ? hit.s : 0, hit.ax === 1 ? hit.s : 0, hit.ax === 2 ? hit.s : 0); spray(end, n, 6, '#ffe2a8', { speed: 5, life: 0.25, size: 0.025 }); spray(end, n, b.mine ? 6 : 3, '#a9b8b6', { speed: 2.2, life: 0.7, size: 0.05 }); if (Math.random() < 0.3) play('tick', 0.5); }
    }
    b.p.copy(end); b.dist += L; if (gone || b.dist > 90) bullets.splice(i, 1);
  }
  for (const o of cans) if (o.fuse > 0 && (o.fuse -= dt) <= 0 && !o.dead) popCan(o);
  for (let i = bombs.length - 1; i >= 0; i--) { const b = bombs[i]; b.t -= dt; b.v.y -= 9.8 * dt; b.p.addScaledVector(b.v, dt); const g = groundAt(b.p.x, b.p.z, b.p.y + 0.2); if (b.p.y < g + 0.13) { b.p.y = g + 0.13; b.v.y *= -0.35; b.v.x *= 0.5; b.v.z *= 0.5; } pushOut(b.p, 0.13, 0.2); b.m.position.copy(b.p); b.m.scale.setScalar(Math.sin(b.t * 22) > 0 ? 1.35 : 0.9); if (b.t <= 0) { b.m.removeFromParent(); bombs.splice(i, 1); explode(b.p, 4, 120, false); } }
}
export function hurtMe(d, from) {
  if (P.hp <= 0 || P.inv > 0 || G.state !== 'play' || P.chain || P.god) return;
  if (P.strike) d *= rule.guard; M?.stop(); G.taken += Math.min(P.hp, d); P.hp -= d; if (P.inject > 0) { P.inject = 0; toast('Injector interrupted'); } P.hitAt = G.time; G.shake = Math.max(G.shake, 0.2); play('hurt'); rumble(0.7, 130); hurtFrom(Math.atan2(from.x - P.ch.pos.x, -(from.z - P.ch.pos.z)) + P.yaw);
  if (P.hp <= 0) { P.dead = 2.1; P.slow = false; P.ready = null; tA.copy(P.ch.pos).sub(from).setY(0.4).normalize().multiplyScalar(3.4); P.ch.ragdoll(tA.clone()); G.deaths++; if (!G.horde && G.cp && cur()) { cur().deaths = G.deaths; keepSave(); } sting('lost'); }
}

// ---- player -----------------------------------------------------------------------
const camDir = new V(), right = new V(), aimPt = new V(); let camDist = 3, side = 0.55, fov = 60, eyeY = 1.5, onFoe = null;
const inFight = () => foes.some(f => !f.dead && (f.type === 'lind' ? !!(M?.doc.hunting() || M?.doc.awake()) : f.state === 'fight'));
const thumbs = () => touch && !padOn; // on-screen controls in use
const lockOn = makeLock({ G, P, cam, foes: () => foes, mission: () => M, inFight, inReach: () => canStrike(P) && !!findTarget(P.ch, strikeable(), strikeDir(), Math.hypot(P.ch.vel.x, P.ch.vel.z) > 7) || P.mode === 'strike', onFoe: () => onFoe, aimPt });
function aimAssist(dt) { // touch and controller: ease toward an enemy already close to the crosshair
  if (!touch && !padOn || thumbs() && lockOn.held()) return; let best = null, ba = padOn ? 0.11 : 0.17; for (const f of foes) { if (f.dead || !f.los) continue; tA.copy(chest(f.ch)).sub(cam.position); const d = tA.length(); if (d > 28) continue; const a = tA.divideScalar(d).angleTo(camDir); if (a < ba) { ba = a; best = f; } }
  if (!best) return; tA.copy(chest(best.ch)).sub(cam.position).normalize(); let dy = Math.atan2(-tA.x, -tA.z) - P.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); const k = Math.min(1, dt * (padOn ? (mouse.fire || mouse.aim ? 4.5 : 1.2) : (mouse.fire ? 9 : mouse.aim ? 4 : 0.8) * (rule.touch.next ? 1 : 0.6))); P.yaw += dy * k; P.pitch += (Math.asin(tA.y) - P.pitch) * k;
}
function gunSwap(w) { if (!P.guns[w].have || P.w === w) return; P.w = w; P.reload = 0; P.cool = 0.25; P.ch.setWeapon(w); play('mag', 0.5); }
function startReload() { const w = P.guns[P.w], g = GUN[P.w]; if (P.reload > 0 || w.mag >= g.mag || w.res <= 0) return; P.reload = P.relMax = g.reload * (P.perks.has('hands') ? 0.5 : 1); }
function shoot() {
  const w = P.guns[P.w], g = GUN[P.w], c = P.ch; if (P.cool > 0 || P.reload > 0 || P.inject > 0 || busy(P) || P.mode === 'strike' || P.carry || c.aimW < 0.6) return; // bring the gun up first
  if (M?.film) return; if (w.mag <= 0) { P.cool = 0.25; play('empty'); if (w.res > 0) startReload(); else gunSwap(P.guns.smg.mag + P.guns.smg.res > 0 && P.w !== 'smg' ? 'smg' : (L.id === 'vesper' || L.id === 'estate') && LONG.find(q => q !== 'flare' && q !== P.w && P.guns[q].mag + P.guns[q].res > 0) || 'pistol'); return; }
  w.mag--; P.cool = g.rate; c.recoil = 1; const from = clearLine(c.p[J.shR], c.muzzle, {}) ? c.muzzle : c.p[J.shR]; const d = tB.copy(aimPt).sub(from).normalize().clone();
  const sp = g.spread * 0.45 * (airborne(P) ? 1.25 : 1), dm = g.dmg * (P.perks.has('drive') && G.ts < 0.6 ? 1.35 : 1); for (let i = 0; i < g.n; i++) fire(from, d, sp, dm, true, g.flare ? 46 : 150, g.through ? { through: g.through } : g.flare ? { flare: true } : undefined);
  const hush = (c.silenced && P.w === 'pistol') || !!g.hush, masked = hush || !!M?.thunder; muzzle(c.muzzle, d, hush ? 0.6 : g.flash); play(hush ? 'silenced' : P.w, 1, { last: !w.mag }); rumble(P.w === 'shotgun' ? 1 : 0.5, P.w === 'shotgun' ? 130 : 70); P.pitch += g.kick; P.yaw += rand(-0.5, 0.5) * g.kick; P.recV += g.rec * 26; G.punch = Math.max(G.punch, g.punch); G.shake = Math.max(G.shake, g.shake); c.sinceShot = 0; // the camera jumps and settles back
  spray(c.p[J.haR], { x: right.x * 0.6, y: 0.8, z: right.z * 0.6 }, 1, P.w === 'shotgun' ? '#e8472b' : '#e3b04a', { speed: 2.6, spread: 0.2, size: 0.03, life: 1.2 }); for (const f of foes) if (f.state === 'calm') f.unaware = G.time + 0.25; noise(c.pos, masked ? 10 : 45); if (!masked) raise(c.pos, 24, G.room); else for (const f of foes) if (f.state === 'calm' && !f.dead && !M?.sealed && f.type !== 'lind' && f.ch.pos.distanceTo(c.pos) < 6) { f.heard = 2.5; f.hx = c.pos.x; f.hz = c.pos.z; f.see = Math.max(f.see, 0.3); } // the first shot still counts as a surprise
  if (P.guns[P.w].mag === 0 && w.res > 0) startReload();
}
// Touch: nobody has a thumb to spare for reloading, so a lull does it. Mid-fight only when the magazine is running low.
let lull = 0; function spareTime(dt) {
  const w = P.guns[P.w], max = GUN[P.w].mag, hot = inFight(), quiet = !mouse.fire && !mouse.auto && !P.strike && !P.exec && !P.chain && !P.ready && P.inject <= 0 && !busy(P) && P.hp > 0; lull = quiet ? lull + dt : 0;
  if (w.mag < max && lull > (hot ? 1 : 1.6) && (!hot || w.mag <= max * 0.5)) startReload();
}
// Attack without aiming: close combat. With aim held: shoot.
function attack() { // one tap, one strike. A tap during a strike is kept for the next one
  if (P.ready) { castSkill(); return; }
  if (P.exec) return;
  if (mouse.aim && !(thumbs() && lockOn.close())) { if (P.strike) return; shoot(); return; }
  if (!canStrike(P) || !headroom(P.ch)) return; const s = P.strike;
  if (s) { if (s.t > s.dur * (1 - MELEE.buffer) * 0.4) s.next = true; return; }
  startStrike(G.time - (P.lastStrike || -9) < MELEE.chainGap ? (P.combo + 1) % COMBO.length : 0);
}
function strikeDir() {
  const m = moveAxis(), dir = new V().addScaledVector(right, m.x); dir.x += Math.sin(P.yaw) * m.y; dir.z += Math.cos(P.yaw) * m.y; if (dir.lengthSq() < 0.05) dir.set(-Math.sin(P.yaw), 0, -Math.cos(P.yaw)); return dir.normalize();
}
const strikeable = () => foes.filter(f => f.type !== 'lind' || f.fair || f.phase === 'back');
function startStrike(i) {
  const c = P.ch, dir = strikeDir(), f = findTarget(c, strikeable(), dir, Math.hypot(c.vel.x, c.vel.z) > 7); if (canExecute(f)) { startExec(f); return; }
  const S = COMBO[i], hitAt = S.dur * S.hit; let lunge = 2.4;
  if (f) { dir.copy(f.ch.pos).sub(c.pos).setY(0); const d = dir.length(); dir.normalize(); lunge = clamp((d - MELEE.stand * (f.d.k || 1)) / hitAt, 0, 24); }
  P.combo = i; P.reload = 0; P.cover = null; P.strike = { i, t: 0, dur: S.dur, hitAt, dir, f, lunge, done: false, next: false, blade }; P.mode = 'strike'; play(i === 3 ? 'blade' : 'swing', i === 2 ? 1.3 : 1);
}
function strikeStep(dt) {
  const s = P.strike, c = P.ch; if (!s || P.mode !== 'strike') { P.strike = null; blade.visible = false; return; }
  s.t += dt; const S = COMBO[s.i];
  if (!s.done && s.t >= s.hitAt) {
    s.done = true; let any = false;
    for (const f of strikeable()) { if (f.dead) continue; tA.copy(f.ch.pos).sub(c.pos); const dy = Math.abs(tA.y), d = tA.setY(0).length(), near = f === s.f ? 1.9 : s.i >= 2 ? 1.5 : 0; if (d > near * (f.d.k || 1) || dy > 1.2 || (f !== s.f && tA.dot(s.dir) < d * 0.35)) continue; any = true; strikeHit(f, S, s); }
    if (M?.guests?.struck(c.pos, s.dir, S, any)) any = true;
    if (any) { G.stop = S.stop; G.punch = S.heavy ? 4 : 2.2; G.shake = Math.max(G.shake, S.shake); rumble([0.6, 0.6, 1, 1][s.i], S.heavy ? 160 : 100); play(['punch', 'elbow', 'kick', 'slash'][s.i], S.heavy ? 1.2 : 1); }
    for (const o of cans) if (!o.dead && s.i === 2 && Math.hypot(o.x - c.pos.x, o.z - c.pos.z) < 1.2) o.fuse = o.fuse || 0.6;
  }
  if (s.t >= s.dur || (s.next && s.t > s.hitAt + S.dur * MELEE.chainAt)) { P.lastStrike = G.time; if (!P.guns[P.w].mag) startReload(); const again = s.next; P.strike = null; P.mode = c.pos.y > groundAt(c.pos.x, c.pos.z, c.pos.y) + 0.3 ? 'fall' : 'run'; blade.visible = false; if (again) startStrike((s.i + 1) % COMBO.length); return; }
}
function strikeHit(f, S, s) {
  const boss = big(f), pt = f.ch.p[s.i === 2 ? J.pel : J.chest].clone(), up = f.shield > 0; if (f.type === 'lind') { hurtFoe(f, S.dmg, false, s.dir, pt, 'melee'); ring(pt.setY(pt.y - 0.15), 0.5, '#ffffff'); return; }
  const firm = f.d.firm && s.i < 2 || boss && (f.steadyT > 0 || f.shove > 0); // shotgun crew stand up to punches, Holt to most blows
  // the first blow breaks whatever they were doing. Until they have had a moment, light blows only rock them, so they can answer back
  if (!up && !firm && (S.heavy || G.time > f.braceT)) { f.stag = S.stag * (boss ? 0.6 : 1); f.ch.flinch = { dir: s.dir.clone(), kind: s.i, dur: f.stag + 0.12 }; f.kb = s.dir.clone().multiplyScalar(S.push * (boss ? 0.4 : 1)); f.burst = 0; f.tell = 0; f.rest = Math.min(f.rest, 0.1); f.braceT = G.time + S.stag + MELEE.brace; if (boss) f.steadyT = MELEE.bossSteady; }
  else if (!up) { f.kb = s.dir.clone().multiplyScalar(boss ? 0.4 : 1.4); f.ch.hit(s.dir, pt, boss ? 0.6 : 1.5); }
  hurtFoe(f, S.dmg * (boss && !up ? MELEE.boss : 1), false, s.dir, pt, 'melee'); ring(pt.setY(pt.y - 0.15), 0.5, s.i === 3 ? '#3fe6f0' : '#ffffff');
}
// ---- knife executions: anyone unaware, or worn down to their last quarter ----
// On Challenging a guard who has lost the player and is searching is as good as unaware to someone behind him.
const behind = f => { const x = P.ch.pos.x - f.ch.pos.x, z = P.ch.pos.z - f.ch.pos.z; return -Math.sin(f.ch.yaw) * x - Math.cos(f.ch.yaw) * z < 0; };
const lostHim = f => rule.slips && L.world && f.state === 'fight' && f.hunt && !f.los && !(f.pin > 0) && behind(f);
const canExecute = f => !!f && !f.dead && !(f.noExec ?? f.d.noExec) && !f.exec && f.shield <= 0 && f.shove <= 0 && (f.state === 'calm' || lostHim(f) || f.open || f.hp <= f.maxHp * MELEE.execAt) && Math.abs(f.ch.pos.y - P.ch.pos.y) < 0.4;
let execN = 0;
export function startExec(f) {
  const c = P.ch, a = f.ch, dir = a.pos.clone().sub(c.pos).setY(0); const d = dir.length() || 1; dir.divideScalar(d); const behind = -Math.sin(a.yaw) * dir.x - Math.cos(a.yaw) * dir.z > 0.25, kind = f.open ? 'kneel' : behind ? 'back' : ['gut', 'kneel'][execN++ % 2], M = EXEC[kind], gap = M.dist * a.k;
  resetMove(P); P.mode = 'exec'; P.reload = 0; P.ready = null; P.lastStrike = -9; const wait = clamp((d - gap - 0.35) / MELEE.runIn, 0, 0.5);
  tA.set(-dir.z, 0, dir.x); const from = tB.copy(a.pos).setY(a.pos.y + 1.4), room = s => { const h = raycast(from, tC.copy(tA).multiplyScalar(s).addScaledVector(dir, -0.4).normalize(), 3, { glass: true }); return h ? h.t : 3; };
  f.slipped = lostHim(f); P.exec = { f, kind, M, s: -wait, t: -1, dir, gap, blade, n: 0, done: false, turn: room(1) >= room(-1) ? 1 : -1 };
  f.exec = { move: M, t: 0 }; f.burst = f.tell = f.stag = f.stun = 0; f.kb = f.path = null; f.see = -9; play('swing', 0.8);
}
function execStep(dt) {
  const x = P.exec, c = P.ch; if (!x) return; const f = x.f, a = f.ch, M = x.M; x.s += dt; x.t = x.s < 0 ? -0.01 : Math.min(1, x.s / M.dur); P.inv = Math.max(P.inv, 0.3);
  const k = 1 - Math.exp(-dt * (x.s < 0 ? 9 : 16)); tA.copy(a.pos).addScaledVector(x.dir, -x.gap).sub(c.pos); if (!f.dead) { tC.copy(tA).multiplyScalar(k); const { x: px, y: py, z: pz } = c.pos; c.pos.add(tC); pushOut(c.pos, 0.25, 1.7); keepInside(c, px, py, pz); }
  c.vel.set(0, 0, 0); if (x.s < 0) c.vel.copy(x.dir).multiplyScalar(6); c.yaw = Math.atan2(-x.dir.x, -x.dir.z); c.gun.visible = x.s < 0;
  if (!f.dead) { let y = (x.kind === 'back' ? c.yaw : c.yaw + Math.PI) - a.yaw; y = Math.atan2(Math.sin(y), Math.cos(y)); a.yaw += y * Math.min(1, dt * 16); }
  while (x.n < M.stabs.length && x.t >= M.stabs[x.n]) {
    const soft = M.soft && x.n < M.soft, pt = a.p[soft ? J.knL : x.kind === 'gut' && !x.n ? J.pel : J.chest]; x.n++; const last = x.n === M.stabs.length;
    G.stop = soft ? 0.08 : last ? 0.17 : 0.12; G.punch = soft ? 1.5 : 3.5; G.shake = Math.max(G.shake, soft ? 0.14 : 0.26); rumble(soft ? 0.6 : 1, last ? 200 : 120); play(soft ? 'kick' : 'stab', 1.1);
    if (!soft) spray(pt, tC.copy(x.dir).multiplyScalar(-0.5).setY(0.5), last ? 26 : 16, '#a3201c', { speed: 3, spread: 0.7, size: 0.04, life: 0.6 });
  }
  if (!x.done && x.t >= M.release) { x.done = true; f.exec = null; a.victim = null; play('pull'); if (!f.dead) hurtFoe(f, f.hp, false, tC.copy(x.dir).multiplyScalar(M.push).clone(), a.p[J.chest].clone(), 'execute'); }
  const go = moveAxis(); if (x.t >= 1 || x.done && x.t > 0.93 && Math.hypot(go.x, go.y) > 0.3) { P.exec = null; P.mode = 'run'; c.gun.visible = !!c.weapon; c.a.draw = 1; blade.visible = false; P.inv = 0.3; if (!P.guns[P.w].mag) startReload(); }
}
function markExec() { // is there someone a tap would execute right now?
  const c = P.ch, s = P.strike; let f = null; if (P.hp > 0 && !P.ready && (!mouse.aim || thumbs() && lockOn.close()) && !P.chain && (P.mode === 'run' || P.mode === 'cover' || s && s.done) && headroom(c)) f = findTarget(c, strikeable(), strikeDir(), Math.hypot(c.vel.x, c.vel.z) > 7); G.exe = null;
  if (!canExecute(f)) return; tA.copy(f.ch.p[J.head]); tA.y += 0.34 * f.ch.k; tA.project(cam); if (tA.z < 1 && Math.abs(tA.x) < 1 && Math.abs(tA.y) < 1) G.exe = { x: (tA.x + 1) / 2 * view.w, y: (1 - tA.y) / 2 * view.h };
}

// ---- action skills: ready one, aim, then attack to cast ----
const glow = (g, o = 0.9) => new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#7ff0e6', transparent: true, opacity: o, side: THREE.DoubleSide, depthTest: false, depthWrite: false }));
const spot = new THREE.Group(), locks = [0, 1, 2].map(() => glow(new THREE.RingGeometry(0.2, 0.235, 4, 1))), spotAt = new V(); let spotOk = false;
{ const a = glow(new THREE.RingGeometry(0.985, 1, 72)), b = glow(new THREE.CircleGeometry(1, 48), 0.12), c = glow(new THREE.RingGeometry(0.03, 0.05, 20)); for (const m of [a, b, c]) { m.rotation.x = -Math.PI / 2; m.renderOrder = 5; spot.add(m); } spot.userData.dot = c; spot.visible = false; scene.add(spot); for (const l of locks) { l.visible = false; l.renderOrder = 6; l.material.color.set('#ff5a36'); scene.add(l); } }
const usable = id => { const s = SKILL[id], no = !s.have ? id === 'blood' ? 'No blood bags' : `${s.name} is not installed yet` : s.cd > 0 ? `${s.name} is recharging` : id === 'slow' && P.charge < 8 ? 'Not enough charge' : ''; if (no) { toast(no); play('empty'); } return !no; };
// Controller: one skill stays selected, and a tap of LB casts it at the crosshair. A readied blood bag goes first.
function pick(id) { const s = SKILL[id]; if (!s.have) { usable(id); return; } P.sel = id; P.ready = null; toast(s.name); play('ui', 1.4); }
function cast() { if (P.ready) { castSkill(); return; } if (held.quick || P.exec || P.chain) return; if (!SKILL[P.sel].have) P.sel = 'slow'; if (P.sel === 'slow' && P.slow) { P.slow = false; play('off'); } else if (usable(P.sel)) P.quickCast = { id: P.sel, t: 0.5 }; }
function ready(id) {
  if (P.exec || P.chain) return; if (id === 'slow' && P.slow) { P.slow = false; P.ready = null; play('off'); return; }
  if (P.ready === id) { P.ready = null; play('off', 0.6); return; }
  if (!usable(id)) return;
  if (held.quick || thumbs() && (id === 'slow' || id === 'chain')) { P.quickCast = { id, t: 0.5 }; return; }
  P.ready = id; play('ui', 1.4);
}
function quickCast(dt) { // LB on a controller, or any skill button with the pause menu option on: the press itself casts, at the crosshair. During a dodge or vault it waits a moment
  const q = P.quickCast; if ((q.t -= dt) < 0 || P.exec || P.chain) { P.quickCast = null; return; } if (busy(P) && P.mode !== 'slide') return;
  const lock = P.lock; P.quickCast = null; P.ready = q.id; aimSkill(); castSkill(); P.ready = null; P.lock = lock; aimSkill(); // no button to let go of, and nothing stays readied if it could not be cast
}
const chainTargets = () => foes.filter(f => !f.dead && !f.actor && !f.dying && f.mode !== 'gone' && f.ch.p[J.head].distanceTo(cam.position) < (M && !M.power && M.phase !== 'dawn' ? REACH.chainDark : REACH.chain) && clearLine(chest(P.ch), chest(f.ch), { glass: !!M })).map(f => [tA.copy(chest(f.ch)).sub(cam.position).normalize().angleTo(camDir), f]).filter(a => a[0] < 0.5).sort((a, b) => a[0] - b[0]).slice(0, 3).map(a => a[1]);
function aimSkill() { // shows what the readied skill would do from here, or the selected one while LB is held
  const id = P.ready || (padSkills && !held.quick && SKILL[P.sel].have && SKILL[P.sel].cd <= 0 ? P.sel : null); spot.visible = false; for (const l of locks) l.visible = false; if (!id || P.hp <= 0) return;
  if (id === 'chain') chainTargets().forEach((f, i) => { const l = locks[i]; l.visible = true; l.position.copy(chest(f.ch)); l.quaternion.copy(cam.quaternion); l.rotateZ(G.clock * 1.5); l.scale.setScalar(clamp(cam.position.distanceTo(l.position) * 0.16, 1, 4)); });
  if (id !== 'pulse' && id !== 'echo' && id !== 'blood') return;
  const o = tB.copy(cam.position).addScaledVector(camDir, camNow * 0.9).clone(), far = REACH.range, h = raycast(o, camDir, far, { glass: true }); spotAt.copy(o).addScaledVector(camDir, h ? h.t : far); if (h && h.ax !== 1) { if (h.ax === 0) spotAt.x += h.s * 0.45; else spotAt.z += h.s * 0.45; }
  spotAt.y = groundAt(spotAt.x, spotAt.z, spotAt.y + 0.3); spotOk = Math.abs(spotAt.y - P.ch.pos.y) < 6; const R = id === 'pulse' ? REACH.pulse : 0.55; spot.visible = spotOk; spot.position.copy(spotAt); spot.position.y += 0.04; spot.children[0].scale.setScalar(R); spot.children[1].scale.setScalar(R); spot.userData.dot.scale.setScalar(2.5);
}
function castSkill() {
  const id = P.ready, c = P.ch; if (busy(P) && P.mode !== 'slide') return; let ok = true; P.lock = true; // the button has to come up before it shoots again
  if (id === 'slow') { P.slow = true; play('on'); G.punch = -5; } else if (id === 'chain') ok = killchain(); else if (id === 'pulse') pulse(spotAt.clone()); else if (id === 'echo') decoy(spotAt.clone()); else if (id === 'blood') { P.bags--; M.toss(spotAt.clone(), c.p[J.haL].clone()); }
  if (!ok) return; P.ready = null; c.castT = 0.42; G.shake = Math.max(G.shake, 0.16); rumble(0.7, 120);
}
function decoy(p) {
  endEcho(); SKILL.echo.cd = SKILL.echo.cdMax; const e = echo.ch = new Character(scene, opts.skin, P.w); echo.t = REACH.echo; e.pos.copy(p); e.yaw = P.yaw; e.aimW = 1; e.ads = true; e.aim.copy(camDir).setY(0).normalize();
  const m = new THREE.MeshBasicMaterial({ color: '#a8fff6', transparent: true, opacity: 0.62, depthWrite: false }); e.group.traverse(o => { if (o.isMesh) { o.material = Array.isArray(o.material) ? o.material.map(() => m) : m; o.castShadow = false; } }); echo.m = m; e.animate(0.01);
  play('on', 0.8); ring(p, 1.4, '#7ff0e6'); spray(chest(e), { x: 0, y: 0, z: 0 }, 24, '#7ff0e6', { speed: 2, life: 0.5, g: 0 }); for (const f of foes) if (!f.dead && f.state === 'fight' && f.ch.pos.distanceTo(p) < 24) { f.fooled = f.type === 'boss' ? REACH.echoBoss : REACH.echo; f.think = 0; f.path = null; f.hold = Math.min(f.hold, 0.2); }
}
function endEcho() { if (!echo.ch) return; spray(chest(echo.ch), { x: 0, y: 0.3, z: 0 }, 24, '#7ff0e6', { speed: 2, life: 0.5, g: 0 }); echo.ch.remove(); echo.m.dispose(); echo.ch = null; for (const f of foes) f.fooled = 0; }
function skillStep(dt) {
  SKILL.chain.have = P.skills.has('chain'); SKILL.pulse.have = P.skills.has('pulse'); SKILL.echo.have = !!G.horde || P.skills.has('echo'); SKILL.blood.have = P.bags > 0; for (const s of SKILLS) s.cd = Math.max(0, s.cd - dt); SKILL.slow.on = P.slow; SKILL.echo.on = !!echo.ch;
  const e = echo.ch; if (!e) return; if ((echo.t -= dt) <= 0) { endEcho(); return; } echo.m.opacity = 0.62 * Math.min(1, echo.t * 1.5) * (0.85 + 0.15 * Math.sin(G.clock * 31)); let b = null, bd = 99; for (const f of foes) { if (f.dead || f.state === 'calm') continue; const d = f.ch.pos.distanceTo(e.pos); if (d < bd) { bd = d; b = f; } }
  if (b) { tA.copy(chest(b.ch)).sub(chest(e)).normalize(); e.aim.lerp(tA, Math.min(1, dt * 8)).normalize(); e.yaw = Math.atan2(-e.aim.x, -e.aim.z); } e.animate(dt);
}
function dive(m) { // switched off for now; nothing is bound to it
 
  if (P.mode !== 'run') return; const c = P.ch, f = tA.set(-Math.sin(P.yaw), 0, -Math.cos(P.yaw)), d = new V().addScaledVector(right, m.x).addScaledVector(f, -m.y); if (d.lengthSq() < 0.05) d.copy(f); d.normalize();
  const free = P.perks.has('fall'); P.diveSlow = free || P.charge >= TUNE.diveCost; if (P.diveSlow && !free) P.charge -= TUNE.diveCost; P.mode = 'air'; P.vy = TUNE.diveUp; c.flatDir.copy(d); P.dv = d.clone().multiplyScalar(TUNE.diveSpeed); c.pos.y += 0.05; P.t = 0; play('dive'); if (P.diveSlow) play('on', 0.6);
}
function killchain() {
  const t = chainTargets(); if (!t.length) { toast('Killchain needs an enemy in view'); play('empty'); return false; } while (t.length < 3 && t[0].type === 'lind') t.push(t[0]); SKILL.chain.cd = SKILL.chain.cdMax; P.chain = { t, i: 0, w: 0.32 }; play('on'); return true;
}
function chainStep(dt) {
  const k = P.chain; k.w -= dt; const f = k.t[k.i]; if (!f) { P.chain = null; return; }
  const h = f.ch.p[J.head]; aimPt.copy(h); if (k.w > 0) return;
  const c = P.ch, d = tB.copy(h).sub(c.muzzle).normalize().clone(); c.recoil = 1; muzzle(c.muzzle, d, 1.5); play('pistol'); for (let i = 0; i < 12; i++) spray(tA.lerpVectors(c.muzzle, h, i / 12), d, 1, '#ffd9c0', { speed: 0.2, life: 0.25, g: 0 }); f.shield > 0 ? hurtFoe(f, 100, false, d, h.clone()) : hurtFoe(f, big(f) ? 130 : f.type === 'lind' ? 90 : 999, true, d, h.clone(), 'chain'); G.shake = 0.2; G.punch = 2.5; P.recV += 0.5; k.i++; k.w = 0.3; noise(c.pos, 40); if (k.i >= k.t.length) P.chain = null;
}
function pulse(p) {
  SKILL.pulse.cd = SKILL.pulse.cdMax; const R = REACH.pulse, h = P.ch.p[J.haL]; for (let i = 0; i < 14; i++) spray(tA.lerpVectors(h, p, i / 13), { x: 0, y: 0, z: 0 }, 1, '#7ff0e6', { speed: 0.4, life: 0.3, g: 0 }); ring(p, R, '#7ff0e6'); ring(p, R * 0.55, '#ffffff'); spray(p, { x: 0, y: 0.8, z: 0 }, 40, '#7ff0e6', { speed: 6, life: 0.5, g: 3 }); play('pulse'); G.shake = 0.35; G.punch = 3; G.stop = 0.06;
  const wet = M?.pulse?.(p);
  if (!wet) for (const f of foes) if (!f.dead && f.ch.pos.distanceTo(p) < R) { alertRoom(f.room); f.state = 'fight'; f.stun = f.type === 'boss' || f.d?.tough ? 1.6 : 2.6; f.burst = 0; f.tell = 0; if (f.shield > 0) { f.shield = 0; f.shT = 9; toast('Shield down'); } if (f.cloaked) { f.cloaked = 0; f.revealT = Math.max(f.revealT || 0, 4); } if (f.onHurt) f.onHurt(0, false, new V(0, 1, 0), f.ch.pos.clone(), 'pulse'); }
  for (const o of panes) if (!o.dead && o.mesh.position.distanceTo(p) < 6) smash(o, tA.copy(o.mesh.position).sub(p).normalize());
}
const bob = [0, 0]; // the camera sinks with a landing and comes back up
const moveFx = { bob: v => { bob[1] -= v * 0.55; }, play: (n, v = 1) => { play(n, v); const q = STEPS[n]; if (q) noise(P.ch.pos, q[v < 0.5 ? 0 : v > 1.2 ? 2 : 1]); }, smashPane: (o, d) => smash(o, d), shake: v => { G.shake = Math.max(G.shake, v); }, dust: (p, n) => spray(p, { x: 0, y: 0.5, z: 0 }, n, '#c9d6d3', { speed: 1.6, life: 0.45 }) };
function playerStep(rdt, wdt) {
  const c = P.ch; if (P.hp <= 0 || c.rag) { c.stepRag(wdt); return; } if (P.carry) P.sprintTog = P.auto = false; const film = !!M?.film; if (M?.riding()) { c.aimW = 0; c.animate(wdt); return; }
  const pdt = P.slow ? Math.max(wdt, rdt * TUNE.slowPlayer) : wdt, gdt = P.chain ? wdt : Math.max(wdt, rdt * (G.ts < 0.6 ? 0.62 : 1)), bound = !!M?.turning, m = film || bound || padPick ? { x: 0, y: 0 } : moveAxis(); if (bound) { P.jumpBuf = P.crBuf = 0; if (P.rollBuf > 0) M.stop(); } if (padPick) { P.jumpBuf = P.crBuf = 0; } // frozen for the pick: no moving, no buffered jumps or crouches // at a winch the hands stay on the wheel until the button is let go. Only a dodge breaks off
  skillStep(wdt); P.cool -= gdt; c.castT = Math.max(0, (c.castT || 0) - gdt); c.ready = !!P.ready || P.inject > 0; if (!mouse.fire) P.lock = false; P.inv -= rdt;
  if (P.reload > 0 && (P.reload -= gdt) <= 0) { const w = P.guns[P.w], n = Math.min(GUN[P.w].mag - w.mag, w.res); w.mag += n; w.res -= n; }
  if (P.inject > 0) { P.sprintTog = P.auto = false; if (busy(P) || P.dash > 0 || film || M?.turning) P.inject = 0; else if ((P.inject -= pdt) <= 0) { P.inject = 0; P.meds--; P.healing = TUNE.heal; play('heal'); } }
  if (P.healing > 0) { const h = Math.min(P.healing, 30 * pdt); P.healing -= h; P.hp = Math.min(P.maxHp, P.hp + h); } if (P.perks.has('scar') && P.hp < P.maxHp / 3) P.hp += 3.5 * wdt;
  if (P.slow) { P.charge -= TUNE.slowDrain * rdt; if (P.charge <= 0) { P.charge = 0; P.slow = false; play('off'); } } else if (P.charge < rule.refill) P.charge = Math.min(rule.refill, P.charge + TUNE.chargeRegen * wdt);
  right.set(Math.cos(P.yaw), 0, -Math.sin(P.yaw)); const fw = tA.set(-Math.sin(P.yaw), 0, -Math.cos(P.yaw)).clone();
  c.yaw = P.yaw;
  if (!film) movePlayer(P, c, pdt, m, right, fw, moveFx); else if (P.hp > 0) P.inv = 0.4;
  for (const f of foes) if (!f.dead && !f.exec && !film && !busy(P) && P.mode !== 'cover') { const ax = c.pos.x - f.ch.pos.x, az = c.pos.z - f.ch.pos.z, l = Math.hypot(ax, az); if (l < 0.7 && l > 0.01 && Math.abs(c.pos.y - f.ch.pos.y) < 1.5) { const { x, y, z } = c.pos; c.pos.x += ax / l * (0.7 - l); c.pos.z += az / l * (0.7 - l); keepInside(c, x, y, z); } } // never through a wall
  if (P.quickCast && !film) quickCast(rdt);
  if (P.chain) chainStep(rdt); else if ((mouse.fire || mouse.auto && thumbs()) && mouse.aim && !M?.turning && !P.ready && !P.lock && !P.strike && !padPick) shoot(); // holding only fires guns
  strikeStep(pdt); execStep(pdt); c.exec = P.exec;
  { const was = c.sinceShot ?? 9; c.sinceShot = was + gdt; const q = P.w === 'shotgun' && P.guns.shotgun.mag > 0 ? clamp((c.sinceShot - 0.34) / 0.4, 0, 1) : 0; c.pump = Math.sin(Math.PI * q); if (q > 0 && was < 0.34) play('pump'); }
  c.aim.copy(aimPt).sub(tB.copy(c.p[J.shL]).add(c.p[J.shR]).multiplyScalar(0.5)).normalize(); if (P.chain) c.yaw = Math.atan2(-c.aim.x, -c.aim.z);
  c.aimW += ((P.chain ? 1 : busy(P) || P.dash > 0 || P.mode === 'strike' || !mouse.aim || P.carry || c.work || P.inject > 0 ? 0 : 1) - c.aimW) * Math.min(1, gdt * (mouse.aim || P.chain ? 22 : 12)); if (P.mode === 'wall' && P.perks.has('fall')) P.charge = Math.min(100, P.charge + 25 * wdt); if (c.implant) c.implant.material.color.setScalar(0.25 + 0.75 * P.charge / 100); c.ads = mouse.aim && !P.carry || !!P.chain; c.rel = P.reload > 0 ? 1 - P.reload / P.relMax : 0; reloadSound(c.rel, P.w); c.strike = P.strike; if (c.work) { if (c.work.kind) faceWork(c, pdt); else c.yaw = c.a.face = c.work.yaw; c.aim.set(-Math.sin(c.yaw), -0.2, -Math.cos(c.yaw)); c.ads = false; } else if (M?.face != null) { c.yaw = c.a.face = M.face; c.aim.set(-Math.sin(c.yaw), 0, -Math.cos(c.yaw)); c.ads = false; } c.workW = c.work ? Math.min(1, (c.workW || 0) + pdt * 5) : 0; readyWork(c, pdt); if (c.work?.go) c.vel.copy(c.work.go); c.animate(pdt); if (c.work?.go) c.vel.set(0, 0, 0); if (c.work && !c.work.kind) atWinch(c); else if (handwork(c, pdt)) { c.gun.visible = false; c.putAway = true; } else if (c.putAway) { c.putAway = false; c.gun.visible = !!c.weapon; }
  for (let i = items.length - 1; i >= 0; i--) { const it = items[i]; if (!L.world) it.m.rotation.y += wdt * 1.6; if (Math.hypot(it.m.position.x - c.pos.x, it.m.position.z - c.pos.z) > 0.95 || Math.abs(it.y - c.pos.y) > 1.2) continue;
    if (it.type === 'card') M?.took(); else if (it.type === 'bag') { if (P.bags >= 2) continue; P.bags++; toast(P.bags > 1 ? 'Two blood bags' : 'Blood bag'); } else if (it.type === 'med') { if (P.meds >= rule.meds) continue; P.meds++; toast('Injector picked up'); } else if (it.gun) { const w = P.guns[it.gun], isNew = !w.have; if (!isNew && w.res >= GUN[it.gun].max) continue; w.have = true; if (isNew) { w.mag = GUN[it.gun].mag; w.res += Math.round(it.ammo / 2); toast((P.plain && it.gun === 'smg' ? 'Rifle' : GOT[it.gun]) + ' picked up'); gunSwap(it.gun); } else w.res = Math.min(GUN[it.gun].max, w.res + it.ammo); }
    else { let any = false; for (const g of LONG) if (P.guns[g].have && P.guns[g].res < GUN[g].max) { P.guns[g].res = Math.min(GUN[g].max, P.guns[g].res + AMMO[g]); any = true; } if (!any) continue; toast('Ammo'); } play('pick'); if (it.n !== undefined) G.got.add(it.n); it.m.removeFromParent(); items.splice(i, 1); }
}
const ARC = 1.7; // how far the wheel turns, in radians, between one grip and the next
function atWinch(c) { // hand over hand: each hand takes the rim, pulls it round, lets go and reaches back while the other one pulls
  const w = c.work, rx = Math.cos(w.yaw), rz = -Math.sin(w.yaw), fx = Math.sin(w.yaw), fz = Math.cos(w.yaw), ease = t => t * t * (3 - 2 * t); c.gun.visible = false;
  for (const [h, e, sh, q, from, shift] of [[J.haL, J.elL, J.shL, -1, Math.PI + 0.15, 0], [J.haR, J.elR, J.shR, 1, 1.05, 0.5]]) {
    const u = (w.a / ARC + shift) % 1, pull = u < 0.6, a = from - ARC * 0.6 * (pull ? u / 0.6 : 1 - ease((u - 0.6) / 0.4)), off = pull ? 0 : Math.sin(Math.PI * (u - 0.6) / 0.4) * 0.1, x = Math.cos(a) * (0.42 + off * 0.3), y = Math.sin(a) * (0.42 + off * 0.3), out = 0.46 + off;
    tB.set(w.x + rx * x + fx * out, w.y + y, w.z + rz * x + fz * out); c.p[h].lerp(tB, ease(c.workW)); ik(c.p[sh], c.p[h], UARM, FARM, tA.set(rx * q * 0.8, -1, rz * q * 0.8), c.p[e]); }
  c.hang();
}
function actions() {
  for (const a of pressed) {
    if (a === 'pause') { pause(); break; } if (M?.film?.skip && ['jump', 'use', 'cast', 'roll'].includes(a)) { M.film.skip(); pressed.clear(); break; } if (P.hp <= 0 || M?.film) continue; if (padPick && !/^(pick|k\d)/.test(a)) continue; if (a === 'quest') { quest(); break; } // frozen for the pick: only choosing a skill goes
    if (M?.turning && a !== 'roll' && a !== 'heal') continue; if (P.inject > 0 && !['roll', 'jump', 'crouch'].includes(a)) continue; // both hands are busy
    if (P.carry && a !== 'use' || P.plain && /^(pick|k\d|cast)/.test(a)) continue; // someone on the shoulder. No implant yet, so no skills
    if (a === 'jump') P.jumpBuf = 0.16; else if (a === 'roll') P.rollBuf = 0.22; else if (a === 'crouch') { P.crBuf = 0.2; P.snap = thumbs() ? lockOn.cover : null; } else if (a === 'letgo') lockOn.drop(); else if (a === 'sprint') { P.sprintTog = true; P.idleT = Math.min(P.idleT, -0.35); } // stays on until Ivaan stops
    else if (a.startsWith('pick') && SKILLS[a[4] - 1]) pick(SKILLS[a[4] - 1].id); else if (a === 'cast') cast(); else if (a[0] === 'k' && SKILLS[a[1] - 1]) ready(SKILLS[a[1] - 1].id); else if (a === 'reload') startReload();
    else if (a === 'heal') { if (P.meds > 0 && P.hp < P.maxHp && P.healing <= 0) { if (rule.inject) { if (busy(P) || P.strike || P.chain || P.exec) continue; M?.stop(); P.reload = 0; P.ready = P.quickCast = null; P.inject = rule.inject; play('cloth'); } else { P.meds--; P.healing = TUNE.heal; play('heal'); } } }
    else if (a === 'w1') gunSwap('pistol'); else if (a === 'w2') gunSwap('smg'); else if (a === 'w3') gunSwap('shotgun'); else if (a === 'next' || a === 'prev') { const h = RACK.filter(w => P.guns[w].have), i = h.indexOf(P.w); gunSwap(h[(i + (a === 'next' ? 1 : h.length - 1)) % h.length]); }
    else if (a === 'cancel') { if (P.ready) { P.ready = null; play('off', 0.6); } } else if (a === 'use') use(); else if (a === 'fire' && !P.chain) attack();
  }
  pressed.clear();
}
function camera(rdt) {
  if (thumbs() && G.state === 'play' && P.hp > 0 && !M?.film) lockOn.view(rdt) || lockOn.follow(rdt, opts.follow);
  const s = 0.0021 * mouse.sens * (mouse.aim ? 0.65 : 1); if (G.state === 'play' && P.hp > 0 && !M?.film) { P.yaw -= look.x * s; P.pitch = clamp(P.pitch - look.y * s, -1.2, 1.1); } look.x = look.y = 0;
  const c = P.ch, tall = cam.aspect < 1, k = 1 - Math.exp(-rdt * 12); camDist += ((P.exec ? 2.35 : mouse.aim ? 1.75 : P.strike ? 2.9 : P.ready ? 2.6 : P.crouch || P.mode === 'cover' ? 2.9 : P.quick || P.mode === 'wall' ? 3.9 : 3.3) - camDist) * k; const cv = P.cover; side += ((tall ? 0.36 : 0.58) * (cv && !cv.low && (cv.x ? right.z : right.x) * cv.side < 0 ? -1 : 1) - side) * k; G.punch *= Math.exp(-rdt * 11); fov += ((tall ? 76 : 60) * (mouse.aim ? 0.8 : 1) + (G.ts < 0.6 ? 5 : 0) + (P.mode === 'slide' ? 12 : P.quick || P.mode === 'wall' ? 9 : 0) - (P.exec ? 8 : 0) - fov) * k; eyeY += ((P.hp <= 0 ? 0.6 : P.mode === 'roll' || P.mode === 'slide' ? 1.0 : P.exec ? 1.4 : P.crouch && !headroom(c) ? 0.8 : P.crouch || cv && cv.low && !cv.peek ? 1.18 : 1.56) - eyeY) * (1 - Math.exp(-rdt * 7));
  for (let n = Math.ceil(rdt / 0.008), h = rdt / n; n > 0; n--) { bob[1] += (-bob[0] * 190 - bob[1] * 17) * h; bob[0] += bob[1] * h; P.recV += (-P.rec * 210 - P.recV * 21) * h; P.rec += P.recV * h; } // landing dip and recoil, both on springs
  G.orbit += ((P.exec ? P.exec.turn * 0.95 : 0) - G.orbit) * (1 - Math.exp(-rdt * (P.exec ? 5 : 9))); const yaw = P.yaw + G.orbit, pitch = clamp(P.pitch + P.rec, -1.25, 1.2);
  camDir.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)); right.set(Math.cos(yaw), 0, -Math.sin(yaw));
  const piv = tA.copy(P.hp <= 0 ? c.p[J.pel] : c.pos); piv.y += P.hp <= 0 ? 0.5 : eyeY + clamp(bob[0], -0.3, 0.1); if (P.exec) piv.addScaledVector(P.exec.dir, 0.3); const sg = Math.sign(side) || 1, h1 = raycast(piv, tC.copy(right).multiplyScalar(sg), Math.abs(side) + 0.2, { glass: true }); piv.addScaledVector(right, h1 ? sg * Math.max(0, Math.min(Math.abs(side), h1.t - 0.2)) : side);
  const back = tB.copy(camDir).negate(); const h = raycast(piv, back, camDist + 0.25, { glass: true }); const want = h ? Math.max(0.25, h.t - 0.25) : camDist; camNow = want < camNow ? want : camNow + (want - camNow) * k; cam.position.copy(piv).addScaledVector(back, camNow);
  if (M?.under && P.hp > 0) { const u = M.under(c.pos), low = P.mode === 'slide' || P.mode === 'roll' || c.crouch > 0.5; if (low && u < cam.position.y + 0.12) cam.position.y = Math.max(c.pos.y + 0.6, u - 0.12); } // the camera ducks under the smoke too
  c.group.visible = camNow > 0.55;
  if (M?.film) { c.group.visible = true; M.film.cam(cam, rdt); filmed = true; return; } if (filmed) { filmed = false; cam.fov = 0; } // the level is showing something
  const kc = G.killcam; if (kc) { const t = kc.f.ch.p[J.pel]; tC.set(Math.sin(kc.a) * 0.95, 0.42, Math.cos(kc.a) * 0.95).normalize(); const hh = raycast(tB.copy(t).setY(t.y + 0.4), tC, 3.4, {}); if (!hh || hh.t > 1.4) { cam.position.copy(tB).addScaledVector(tC, hh ? hh.t - 0.25 : 3.2); cam.lookAt(t); cam.fov = 48; cam.updateProjectionMatrix(); kc.a += rdt * 0.3; c.group.visible = true; return; } }
  G.shake *= Math.exp(-rdt * 7); cam.rotation.set(pitch + rand(-1, 1) * G.shake * 0.05, yaw + rand(-1, 1) * G.shake * 0.05, (P.camRoll || 0) + rand(-1, 1) * G.shake * 0.04, 'YXZ'); if (Math.abs(cam.fov - fov + G.punch) > 0.01) { cam.fov = fov - G.punch; cam.updateProjectionMatrix(); }
  right.set(Math.cos(P.yaw), 0, -Math.sin(P.yaw));
  // what is under the crosshair, ignoring anything between the camera and the player
  for (const l of linens) { const a = cam.position.z - l.z, b = c.pos.z - l.z, k = a / (a - b), x = cam.position.x + (c.pos.x - cam.position.x) * k, hide = a * b < 0 && Math.abs(x - l.x) < 1.7; const mm = l.mesh.material, want = hide || (Math.abs(a) < 0.5 && Math.abs(cam.position.x - l.x) < 1.6) ? 0.12 : 1; mm.opacity += (want - mm.opacity) * Math.min(1, rdt * 14); mm.depthWrite = mm.opacity > 0.9; }
  const o = tB.copy(cam.position).addScaledVector(camDir, camNow * 0.9).clone(), w = raycast(o, camDir, 80, { glass: true }); let t = w ? w.t : 80; const end = o.clone().addScaledVector(camDir, t); onFoe = null; let s2 = 1; for (const f of foes) { if (f.dead) continue; const q = f.ch.hitTest(o, end); if (q && q.s < s2) { s2 = q.s; onFoe = f; } } if (!P.chain) aimPt.lerpVectors(o, end, s2); $('cross').classList.toggle('foe', !!onFoe); aimAssist(rdt); if (thumbs()) lockOn.trigger(rdt, opts.auto); aimSkill(); markExec();
}
let camNow = 3, filmed = false;

// ---- room flow ---------------------------------------------------------------------
let near = null;
function hordeFlow(dt) {
  const h = G.horde; near = null;
  if (h.queue.length) {
    if ((h.gap -= dt) <= 0 && living(G.room).length < HORDE.alive) { h.gap = HORDE.gap; hordeSpawn(h.queue.shift()); }
  } else if (!living(G.room).length) {
    if (!h.rest) { // wave cleared
      h.rest = HORDE.rest; P.meds = Math.min(rule.meds, P.meds + 1); P.charge = 100; for (const g of ['smg', 'shotgun']) P.guns[g].res = Math.min(GUN[g].max, P.guns[g].res + HORDE[g]); toast(`Wave ${h.wave} cleared. Injector and ammo added`); play('pick'); best(h.wave);
    }
    if ((h.rest = Math.max(0, h.rest - dt)) === 0) {
      foes = foes.filter(f => { if (f.dead) f.ch.remove(); return !f.dead; });
      for (const o of cans) if (o.dead && !o.fuse && Math.hypot(o.x - P.ch.pos.x, o.z - P.ch.pos.z) > 3) { o.dead = false; o.mesh.visible = true; o.box.off = false; refreshGrid(o.x - 1, o.z - 1, o.x + 1, o.z + 1); }
      h.queue = wave(++h.wave); toast(h.queue.includes('boss') ? `Wave ${h.wave}. Holt is here` : `Wave ${h.wave}`); play('on', 0.6); sting('wave');
    }
  }
  heat(foes.some(f => !f.dead), dt); sound.scene = 'mission';
}
function hordeSpawn(type) { // out of sight if possible, never on top of the player
  let to = null, bs = -1e9;
  for (const [x, z] of ENTRIES) {
    const y = groundAt(x, z, 3); tA.set(x, y + 1.3, z); const d = tA.distanceTo(P.ch.pos), ahead = tB.copy(tA).sub(cam.position).normalize().dot(camDir), seen = ahead > 0.55 && clearLine(cam.position, tA, { soft: true });
    let s = Math.random() * 6 - (seen ? 20 : 0) - (d < 9 ? 40 : 0) - Math.max(0, d - 22) * 0.3; for (const f of foes) if (!f.dead && Math.hypot(f.ch.pos.x - x, f.ch.pos.z - z) < 2) s -= 8; if (s > bs) { bs = s; to = [x, z]; }
  }
  spawn(type, to[0], to[1], G.room, null, true);
}
function best(n) { let b = 0; const k = rule.id === 'hard' ? 'killprotocol-horde-hard' : 'killprotocol-horde'; try { b = +localStorage.getItem(k) || 0; if (n > b) localStorage.setItem(k, b = n); } catch {} return b; }
// The music heats up at once and cools slowly, and says so when a quiet stretch ends.
let calm = 0; function heat(hot, dt) { if (hot) { if (calm > 5 && !G.horde && (M.phase === 'hit' || M.phase === 'clear')) sting('spotted', 20); calm = 0; } else calm += dt; sound.heat += ((hot ? 1 : 0) - sound.heat) * (1 - Math.exp(-dt * (hot ? 5 : calm > 1.5 ? 0.6 : 0))); }
function flow(wdt, rdt) {
  M.step(wdt, rdt); near = M.near;
  const hot = M.hot || foes.some(f => !f.dead && f.state === 'fight' && f.type !== 'lind'); heat(hot, rdt); sound.scene = M.scene; sound.edge = Math.max(M.edge, sound.edge - rdt * 0.05);
}
const use = () => near?.go();

const HINT = 6, told = new Map(); // a hint shows for this many seconds, once
function hint(dt) {
  const h = opts.hints && (thumbs() && inFight() && foes.some(f => !f.dead && f.los) && (told.get('lock') || 0) < HINT ? ['lock', '', 'Hold Attack to aim at the nearest enemy, or tap the one you want. Swipe to change enemy'] : M?.hint()), key = h && h[0], e = $('hint'); let t = '';
  if (key && (told.get(key) || 0) < HINT) { told.set(key, (told.get(key) || 0) + dt); const K = NAMES[document.body.dataset.pad || 'xb']; t = h[padOn ? 1 : touch ? 2 : 0].replace(/{(\w+)}/g, (_, k) => K[k]); }
  if (e.textContent !== t) e.textContent = t; e.hidden = !t;
}
function objective() { const w = G.horde; return !w ? M.objective().short : w.rest ? `Wave ${w.wave + 1} in ${Math.ceil(w.rest)}` : `Wave ${w.wave}, ${living(G.room).length + w.queue.length} left`; }

// ---- main step -----------------------------------------------------------------------
export function step(rdt) {
  if (G.state !== 'play') return; if (after) { const f = after; after = null; f(); return; }
  if (thumbs()) lockOn.step(rdt); actions(); if (G.state !== 'play') return; if (thumbs()) spareTime(rdt); G.time += rdt; G.clock += rdt;
  if (G.stop > 0) { G.stop -= rdt; } // hit stop: a beat of near-frozen time when a blow lands
  let want = 1; if (P.slow) want = TUNE.slowWorld; if (padPickT && !P.plain && !M?.film) want += (TUNE.pickWorld - want) * padPickT; // holding LB to pick a skill: the world eases into its breath and out again
  if (P.mode === 'air' && P.diveSlow) want = Math.min(want, TUNE.diveWorld); if (G.killcam) { want = 0.2; G.killcam.t -= rdt; if (G.killcam.t <= 0) G.killcam = null; } if (P.chain) want = 0.03; if (P.hp <= 0) want = 0.3;
  const was = G.ts < 0.6; G.ts += (want - G.ts) * (1 - Math.exp(-rdt * 13)); if (Math.abs(G.ts - want) < 0.01) G.ts = want; if (was !== G.ts < 0.6) setSlow(G.ts);
  const hs = G.stop > 0 ? 0.03 : 1, wdt = rdt * G.ts * hs; camera(rdt); playerStep(rdt * hs, wdt); tactics(wdt); attackBusy = 0; for (const o of foes) if (!o.dead && (o.burst > 0 || o.tell > 0)) attackBusy++; foeHash.clear(); for (const o of foes) if (!o.dead) foeHash.add(o, o.ch.pos.x, o.ch.pos.y, o.ch.pos.z); for (const f of foes) foeStep(f, wdt); bulletStep(wdt); uv.step(wdt); G.horde ? hordeFlow(wdt) : flow(wdt, rdt); if (G.state !== 'play') return; updateLevel(wdt, G.clock); updateFx(wdt, rdt, bullets, cam.position, G.ts < 0.6);
  if (P.hp <= 0 && (P.dead -= rdt) <= 0) { G.state = 'dead'; document.exitPointerLock?.(); $('dtext').textContent = G.horde ? hordeResult() : ''; cardAt = performance.now(); show('dead', true); $('retry').focus(); }
  hint(rdt); const boss = M ? M.boss : foes.find(f => f.type === 'boss' && !f.dead && f.state === 'fight'); if (G.state === 'play') hud(rdt, G, P, boss, near?.t, objective(), !!M?.film, thumbs() && thumbState(rdt));
}
// What the on-screen buttons need to know, to show only what would do something now
let chainT = 0, chainNow = false;
function thumbState(dt) {
  if ((chainT -= dt) < 0) { chainT = 0.16; chainNow = SKILL.chain.have && SKILL.chain.cd <= 0 && chainTargets().length > 0; }
  return { hot: inFight(), lock: lockOn.held(), free: lockOn.free, close: lockOn.close(), cover: !!lockOn.cover, chain: chainNow, blood: P.bags > 0 && !!M && M.phase !== 'hit' };
}
const cF = new THREE.Color();
const sunDir = new V(6, 24, 7); let slide = false;
const torch = new THREE.PointLight('#bcd0ff', 0, 8, 1.2); scene.add(torch); // in the blackout the player can still make out what is close
export function light(p, k = 1) { const e = M ? M.env(L.env(p.z, M, p), p) : L.env(p.z), slid = slide; slide = !!e.slide; torch.position.copy(P.ch.pos); torch.position.y += 2.1; torch.intensity = M && !M.power && M.phase !== 'dawn' ? P.plain ? 1.8 : 3.4 : 0; torch.color.set(P.plain ? '#ffb98a' : '#bcd0ff'); scene.fog.color.lerp(cF.set(e.fog), k); scene.background.copy(scene.fog.color); scene.fog.near += ((e.near ?? 14) - scene.fog.near) * k; scene.fog.far += (e.far - scene.fog.far) * k; hemi.color.lerp(cF.set(e.sky), k); hemi.groundColor.lerp(cF.set(e.gnd), k); hemi.intensity += (e.hemi - hemi.intensity) * k; const to = tA.fromArray(e.dir || [6, 24, 7]); if (slide && slid) sunDir.copy(to); else if (to.distanceToSquared(sunDir) > 1) { sunDir.copy(to); sun.intensity = 0; } sun.intensity += (e.sun - sun.intensity) * k; sun.color.lerp(cF.set(e.sunC), k); } // the sun fades back in when it moves
// Only the storey the player is on throws shadows, or its walls would darken the storeys below. In sunlight everything does.
let shadeWas = ''; const throws = (o, on) => { const u = o.userData; if (u.throws === on) return; u.throws = on; o.traverse(m => { if (m.isMesh) { m.userData.casts ??= m.castShadow; m.castShadow = on && m.userData.casts; } }); }, boxOf = new THREE.Box3();
function shade(day) {
  const q = refs?.parts, n = storey(P.ch.pos.y + 0.3), key = L.id + day + n; if (!q) return; if (L.world) { for (const f of foes) throws(f.ch.group, day || storey(f.ch.pos.y + 0.3) <= n); for (const i of items) throws(i.m, day || storey(i.y + 0.3) <= n); } if (key === shadeWas) return; shadeWas = key; if (!L.world) return;
  const own = new Set(); for (const id in q) for (const m of q[id]) { own.add(m); m.castShadow = day ? m.userData.kind === 'cast' || m.userData.kind === 'slab' : m.userData.kind === 'cast' && (id === 'f' + n || id === 'out'); }
  for (const o of (q.f0 || q[Object.keys(q)[0]])[0].parent.children) if (!own.has(o)) { o.userData.storey ??= Math.floor((boxOf.setFromObject(o).min.y + 0.3) / 5); throws(o, day || o.userData.storey <= n); } // furniture and the roof too
}
export function draw(x, z) { const w = M && L.sunFrom?.(M, P.ch.pos), h = w ? 23 : 17; if (sun.shadow.camera.right !== h) { Object.assign(sun.shadow.camera, { left: -h, right: h, top: h, bottom: -h, far: w ? 70 : 50 }); sun.shadow.camera.updateProjectionMatrix(); } if (w) sun.target.position.fromArray(w); else sun.target.position.set(Math.round(x), L.world ? L.F[storey(P.ch.pos.y + 0.3)] : 0, Math.round(z - 4)); shade(!!w); sun.position.copy(sun.target.position).add(sunDir); uv.draw(); M?.look?.(cam.position); moodStep(M && L.mood ? L : null, M, cam.position); renderer.render(scene, cam); }

// ---- menus ---------------------------------------------------------------------------------
function resume() { if (thumbs()) goWide(); for (const e of ['menu', 'pause', 'quest', 'dead', 'station', 'end']) show(e, false); show('hud', true); show('touch', true); clearInput(); near = null; G.state = 'play'; P.inv = 0.6; lock(canvas); canvas.focus?.(); }
function pause() { if (G.state !== 'play') return; G.state = 'pause'; document.exitPointerLock?.(); pauseText(); show('pause', true); $('go').focus(); }
// The whole mission: the goal, the next step and how it works. The game waits meanwhile, as in the pause menu.
function quest() {
  const o = G.horde ? { goal: 'Survive', next: objective(), text: 'Waves of guards come from all sides, and each is bigger than the last. Between waves you get a medkit, ammunition and full charge.' } : M.objective(); G.state = 'pause'; document.exitPointerLock?.(); show('pause', false);
  $('qphase').textContent = (G.horde ? 'Horde mode' : M.title || 'Mission 1: Before Sunrise') + (rule.rated ? ', Challenging' : ''); if (rule.rated && !P.plain) o.text += '\n\n' + (G.horde ? HARD.horde : HARD.level); for (const k of ['goal', 'next', 'text']) { $('q' + k).textContent = o[k] || ''; $('q' + k).hidden = !o[k]; } $('quest').classList.toggle('long', rule.rated); show('quest', true); $('quest').scrollTop = 0; $('qgo').focus({ preventScroll: true });
}
addEventListener('keydown', e => { if (!$('quest').hidden && ['Tab', 'Escape'].includes(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) resume(); } }, { capture: true });
const HARD = {
  level: 'On Challenging, charge only comes back by itself to about a third. Silent kills earn the most, then headshots and executions. Every fourth silent kill leaves you an injector.\n\nA guard who has lost you can be executed from behind. If you stay behind one cover, one of them comes round the side. A hit interrupts an injector.',
  horde: 'On Challenging, charge only comes back by itself to about a third. Headshots and executions earn the most. If you stay behind one cover, one of them comes round the side. A hit interrupts an injector.',
};
let cardAt = 0; const tooSoon = () => performance.now() - cardAt < 450; // a button still being mashed from the fight must not also press what has just appeared
function card(id) { cardAt = performance.now(); G.state = 'card'; document.exitPointerLock?.(); show(id, true); $(id).querySelector('button')?.focus(); play('ui'); }
export function openStation(i) { $('stitle').textContent = 'Choose one perk'; $('sskill').textContent = STATIONS[i].skillText; $('perks').replaceChildren(...STATIONS[i].perks.map(k => { const b = document.createElement('button'), h = document.createElement('b'), t = document.createElement('span'); h.textContent = PERKS[k][0]; t.textContent = PERKS[k][1]; b.append(h, t); b.onclick = () => { if (performance.now() - cardAt > 450) takePerk(i, k); }; // the tap or key that opened the card must not also pick a perk
  return b; })); card('station'); }
export function takePerk(i, k) { P.perks.add(k); P.skills.add(STATIONS[i].skill); if (k === 'scar') { P.maxHp = 140; } P.hp = P.maxHp; P.charge = 100; P.meds = Math.max(P.meds, 2); if (stations[i]) stations[i].used = true; M?.onPerk?.(i, k); resume(); }
const hordeStart = () => { const g = newGuns(); for (const w of ['smg', 'shotgun']) g[w] = { have: true, mag: GUN[w].mag, res: GUN[w].max / 2 }; return { level: 'laundry', tier: opts.tier, cp: 0, horde: true, perks: [], skills: ['chain', 'pulse'], meds: 2, w: 'pistol', guns: g }; };
function hordeResult() { const w = G.horde.wave, b = best(0); return `You fell in wave ${w} with ${G.kills} ${G.kills === 1 ? 'kill' : 'kills'}. ${b ? `Most waves cleared${rule.rated ? ' on Challenging' : ''}: ${b}.` : ''}`; }
const restart = () => begin(G.horde ? hordeStart() : G.cp && cur() ? cur() : { ...(L.id === 'years' ? freshY(M.phase) : inStory() ? freshP() : L.id === 'vesper' ? fresh2() : L.id === 'estate' ? fresh3() : fresh()), tier: rule.id });
function toMenu() { load(fresh()); for (const e of ['pause', 'quest', 'dead', 'hud', 'touch', 'prompt', 'end']) show(e, false); document.body.classList.remove('low', 'slowed', 'aiming', 'skilling', 'picking'); G.state = 'menu'; showTier(); showSkin(); show('menu', true); document.querySelector('#modes .main').focus(); }
// Two options belong to touch and two to a controller, and each pair takes the other's place, so nothing moves under a finger.
const deviceOpts = () => { $('autofire').hidden = $('follow').hidden = !thumbs(); $('autorun').hidden = $('icons').hidden = thumbs(); };
// A change of device: nothing of the touch controls stays on, and the menus show what the new one can do.
onDevice(kind => { lockOn.reset(); deviceOpts(); if (kind === 'touch') { if (document.pointerLockElement) document.exitPointerLock(); } else if (kind === 'keys' && G.state === 'play' && !touchDevice) lock(canvas); });
function pauseText() { deviceOpts(); $('skipp').hidden = !inStory() || !!G.horde; $('skipp').textContent = L.id === 'flats' ? 'Skip prologue' : 'Skip this mission'; $('ease').hidden = !rule.rated || !!G.horde; easing = false; $('ease').textContent = 'Switch to Normal'; $('restart').textContent = G.horde ? 'Restart from wave 1' : 'Restart from checkpoint'; }
function begin(s) { if (!s.cp) told.clear(); startAudio(); load(s); resume(); light(P.ch.pos); }
// A new run of level 1 opens with the intro. Continue, a restart and Try again go straight to play.
const intro = makeIntro({ P, cam, mission: () => M, foes: () => foes, light, gameCam: camera, done: () => resume() });
const stage = { P, cam, mission: () => M, light, scene, gameCam: camera };
const opening = makeOpening({ ...stage, done: cut => { resume(); if (cut) { camera(0.5); light(cam.position); } } });
const closing = makeClosing({ ...stage, over: () => years('ward') });
let cut = intro; // the film that is playing
function film(f) { if (thumbs()) goWide(); for (const e of ['menu', 'end', 'hud', 'touch', 'prompt']) show(e, false); clearInput(); cut = f; G.state = 'intro'; lock(canvas); canvas.focus?.(); f.start(); }
function newRun(seen) { intro.told = seen === true; told.clear(); startAudio(); load(fresh()); film(intro); } // seen: the end of the prologue has just said who the target is
const whenHere = (go, btnId = 'start2') => { if (castReady.done) go(); else { const b = $(btnId), t = b.textContent; b.textContent = 'Loading'; castReady.then(() => { b.textContent = t; go(); }); } }; // levels 2 and 3 wait for castReady if not loaded yet
function level2() { if (!castReady.done) { whenHere(level2, 'start2'); return; } told.clear(); startAudio(); load(fresh2()); resume(); light(P.ch.pos); }
function level3() { if (!castReady.done) { whenHere(level3, 'start3'); return; } told.clear(); startAudio(); load(fresh3()); resume(); light(P.ch.pos); }
function newPrologue() { told.clear(); startAudio(); load(freshP()); film(opening); }
function years(phase) { told.clear(); startAudio(); const s = freshY(phase); if (L.id === 'years') s.tier = rule.id; load(s); resume(); light(P.ch.pos); }
function skipPart() { if (L.id === 'flats') { years('ward'); return; } const n = ORDER[ORDER.indexOf(M.phase) + 1]; if (n) years(n); else { dropStory(); newRun(); } }
function dropStory() { savedP = null; try { localStorage.removeItem('killprotocol-p'); } catch {} }
addEventListener('keydown', e => { if (G.state !== 'intro') return; if (['Space', 'Enter', 'NumpadEnter', 'Escape'].includes(e.code)) { e.preventDefault(); if (!e.repeat) cut.skip(); } else if (e.code === 'Tab') e.preventDefault(); });
addEventListener('mousedown', e => { if (G.state === 'intro' && pointer.type === 'mouse' && !touch && !e.button) cut.skip(); });
$('skip').onclick = () => cut.skip();
document.addEventListener('pointerlockchange', () => { if (G.state === 'intro' && !document.pointerLockElement && !touch && document.hasFocus()) cut.skip(); if (document.pointerLockElement && !['play', 'intro'].includes(G.state)) document.exitPointerLock(); }); // Escape lets go of the mouse, and some browsers send no key press with it
const rankKey = () => L.id === 'estate' ? 'killprotocol-rank3' : L.id === 'vesper' ? 'killprotocol-rank2' : 'killprotocol-rank', bestRank = () => { let b = -1; try { b = +(localStorage.getItem(rankKey()) ?? -1); } catch {} return b; };
function rating() { // only for a whole run on Challenging
  $('rank').hidden = !rule.rated; $('rankwhy').textContent = ''; if (!rule.rated) return; const n = rate(G), b = bestRank(); $('rank').textContent = `Rating: ${RANKS[n]}${n > b ? '. Your best yet' : `. Best: ${RANKS[b]}`}`; $('rankwhy').textContent = `Silent kills ${G.silent}   Alarms ${G.alarms}   Damage taken ${Math.round(G.taken)}`; if (n > b) try { localStorage.setItem(rankKey(), n); } catch {}
}
function finish() { if (G.state !== 'play') return; document.exitPointerLock?.(); for (const e of ['hud', 'touch']) show(e, false); G.state = 'end'; const t = Math.round(G.clock); rating(); cardAt = performance.now(); const two = L.id === 'vesper', three = L.id === 'estate', n = two ? M.freed?.() : 0, extra = two ? `   Captives freed ${n} of 3` : three ? `   Maya rescued: ${M.savedAssistant?.() ? 'yes' : 'no'}` : ''; $('endt').textContent = three ? 'Mission 3: Monsoon complete' : two ? 'Mission 2: Last Call complete' : 'Mission 1: Before Sunrise complete'; $('onward').hidden = three; $('onward').textContent = two ? 'Next: Mission 3: Monsoon' : 'Next: Mission 2: Last Call'; $('stats').textContent = `Time ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}   Kills ${G.kills}   Headshots ${G.heads}   Deaths ${G.deaths}${extra}`; show('end', true); $(three ? 'again' : 'onward').focus(); if (three) saved3 = null; else if (two) saved2 = null; else saved = null; try { localStorage.removeItem(three ? 'killprotocol-l3' : two ? 'killprotocol-l2' : 'killprotocol-l1'); } catch {} }
try { saved = JSON.parse(localStorage.getItem('killprotocol-l1')); if (!saved || saved.level !== 'tower' || !(saved.cp < 6) || !saved.guns) saved = null; } catch { saved = null; }
try { saved2 = JSON.parse(localStorage.getItem('killprotocol-l2')); if (!saved2 || saved2.level !== 'vesper' || !(saved2.cp > 0 && saved2.cp < 9) || !saved2.guns) saved2 = null; } catch { saved2 = null; }
try { saved3 = JSON.parse(localStorage.getItem('killprotocol-l3')); if (!saved3 || saved3.level !== 'estate' || !(saved3.cp > 0 && saved3.cp < 9) || !saved3.guns) saved3 = null; } catch { saved3 = null; }
try { savedP = JSON.parse(localStorage.getItem('killprotocol-p')); if (!savedP || !['flats', 'years'].includes(savedP.level) || !(savedP.cp > 0 && savedP.cp < 6) || !savedP.guns) savedP = null; } catch { savedP = null; }
try { const m = JSON.parse(localStorage.getItem('killprotocol-set') || '{}'); if (m.s) mouse.sens = m.s; held.auto = !!m.a; held.quick = !!m.q; held.icons = ['xb', 'ps', 'sw'].includes(m.i) ? m.i : ''; opts.hints = !m.h; if (m.z >= 0.7 && m.z <= 1.5) opts.size = m.z; opts.dot = !!m.d; opts.auto = !m.f; opts.follow = !m.c; if (TIERS[m.t]) opts.tier = m.t; if (SKINS[m.k]) opts.skin = m.k; if (['auto', 'high', 'low'].includes(m.q)) opts.quality = m.q; opts.perf = !!m.p; if (m.m) { setMuted(true); $('mute').textContent = 'Sound: off'; $('mute').dataset.off = 1; } } catch {}
$('sens').value = mouse.sens; $('cont').hidden = !(saved && saved.cp > 0);
const keep = () => { try { localStorage.setItem('killprotocol-set', JSON.stringify({ s: mouse.sens, m: !!$('mute').dataset.off, a: held.auto, q: held.quick, i: held.icons, h: !opts.hints, f: !opts.auto, c: !opts.follow, d: opts.dot, z: opts.size, t: opts.tier, k: opts.skin, q: opts.quality, p: opts.perf })); } catch {} };
const showSize = () => { $('hudpct').textContent = Math.round(opts.size * 100) + '%'; document.documentElement.style.setProperty('--hud', opts.size); }; $('hudsize').value = opts.size; showSize(); $('hudsize').oninput = e => { opts.size = +e.target.value; showSize(); keep(); };
$('sens').oninput = e => { mouse.sens = +e.target.value; keep(); };
// With the page turned, browsers do not follow a finger along a slider, so it is worked out here
for (const i of ['sens', 'hudsize']) { const e = $(i), drag = q => { if (!view.turned || !q.isPrimary) return; const r = e.getBoundingClientRect(), k = clamp((q.clientY - r.top) / r.height, 0, 1); e.value = +e.min + (e.max - e.min) * k; e.dispatchEvent(new Event('input')); }; e.addEventListener('pointerdown', q => { if (!view.turned) return; q.preventDefault(); e.setPointerCapture(q.pointerId); drag(q); }); e.addEventListener('pointermove', q => { if (e.hasPointerCapture(q.pointerId)) drag(q); }); }
// The tier is picked in the main menu and stays with the run. It can be lowered from the pause menu, never raised.
function showTier() {
  for (const b of $('tier').children) b.setAttribute('aria-checked', b.dataset.tier === opts.tier); const b = bestRank(); $('tiertext').textContent = TIERS[opts.tier].text + (opts.tier === 'hard' && b >= 0 ? ` Best rating: ${RANKS[b]}.` : '');
  const kept = [['contp', 'sub-p', savedP, savedP?.level === 'years' ? 'Saved in The List' : 'Saved'], ['cont', 'sub-m', saved?.cp > 0 && saved, 'Mission 1, saved'], ['cont2', 'sub-n', saved2, 'Mission 2, saved'], ['cont3', 'sub-n3', saved3, 'Mission 3, saved']], last = kept.findLast(k => k[2]); // the furthest save is the red button, or else the prologue
  for (const [id, sub, q, text] of kept) { $(id).hidden = !q; $(id).classList.toggle('main', last?.[0] === id); $(sub).dataset.t ||= $(sub).textContent; $(sub).textContent = q ? text + (q.tier === 'hard' ? ' on Challenging' : '') : $(sub).dataset.t; }
  $('prolog').classList.toggle('main', !last);
}
for (const b of $('tier').children) b.onclick = () => { opts.tier = b.dataset.tier; keep(); showTier(); play('ui'); }; showTier();
function showSkin() {
  for (const b of $('skin').children) b.setAttribute('aria-checked', b.dataset.skin === opts.skin);
}
function setSkin(id) {
  if (!SKINS[id]) return;
  opts.skin = id; keep(); showSkin();
  if (P.ch && P.ch.look !== id) {
    const { pos, yaw, aim, aimW, silenced } = P.ch, weapon = P.w;
    P.ch.remove();
    P.ch = new Character(scene, id, weapon);
    P.ch.aimW = aimW; P.ch.silenced = silenced; P.ch.setWeapon(weapon);
    P.ch.pos.copy(pos); P.ch.yaw = P.ch.a.face = yaw; P.ch.aim.copy(aim);
    P.ch.animate(0.016);
  }
}
for (const b of $('skin').children) b.onclick = () => { setSkin(b.dataset.skin); play('ui'); };
showSkin();
const help = on => { show('help', on); $(on ? 'helpok' : 'helpbtn').focus(); }; $('helpbtn').onclick = () => help(true); $('helpok').onclick = () => help(false); addEventListener('keydown', e => { if (e.code === 'Escape' && !$('help').hidden) help(false); });
let easing = false; $('ease').onclick = () => { if (!easing) { easing = true; $('ease').textContent = 'Sure? No rating, and no way back'; return; } setTier('normal'); P.inject = 0; SKILL.chain.cdMax = rule.chainCd; for (const f of foes) { f.pin = 0; f.flank = null; } if (G.cp && cur()) { cur().tier = 'normal'; keepSave(); } $('ease').hidden = true; $('go').focus(); toast('Now playing on Normal'); };
const showAuto = () => { $('autorun').textContent = 'Controller auto sprint: ' + (held.auto ? 'on' : 'off'); }; showAuto(); $('autorun').onclick = () => { held.auto = !held.auto; showAuto(); keep(); };
const showQuick = () => { $('quick').textContent = 'Quick skill cast: ' + (held.quick ? 'on' : 'off'); }; showQuick(); $('quick').onclick = () => { held.quick = !held.quick; P.ready = P.quickCast = null; showQuick(); keep(); };
const ICONS = { '': 'auto', xb: 'Xbox', ps: 'PlayStation', sw: 'Switch' }, showIcons = () => { $('icons').textContent = 'Controller icons: ' + ICONS[held.icons]; relabel(); }; showIcons(); $('icons').onclick = () => { const l = Object.keys(ICONS); held.icons = l[(l.indexOf(held.icons) + 1) % 4]; showIcons(); keep(); };
const showHints = () => { $('hints').textContent = 'Hints: ' + (opts.hints ? 'on' : 'off'); }; showHints(); $('hints').onclick = () => { opts.hints = !opts.hints; showHints(); keep(); };
const showFire = () => { $('autofire').textContent = 'Auto-fire: ' + (opts.auto ? 'on' : 'off'); }; showFire(); $('autofire').onclick = () => { opts.auto = !opts.auto; showFire(); keep(); };
const showFollow = () => { $('follow').textContent = 'Camera follow: ' + (opts.follow ? 'on' : 'off'); }; showFollow(); $('follow').onclick = () => { opts.follow = !opts.follow; showFollow(); keep(); };
const showDot = () => { $('aimdot').textContent = 'Crosshair: ' + (opts.dot ? 'dot' : 'full'); document.body.classList.toggle('dotonly', opts.dot); }; showDot(); $('aimdot').onclick = () => { opts.dot = !opts.dot; showDot(); keep(); };
$('mute').onclick = () => { const off = !$('mute').dataset.off; off ? $('mute').dataset.off = 1 : delete $('mute').dataset.off; $('mute').textContent = off ? 'Sound: off' : 'Sound: on'; setMuted(off); keep(); };
const showQuality = () => { $('quality').textContent = 'Quality: ' + opts.quality; };
showQuality();
$('quality').onclick = () => { const l = ['auto', 'high', 'low']; opts.quality = l[(l.indexOf(opts.quality) + 1) % 3]; showQuality(); keep(); applyQuality(); };
applyQuality(); // the saved tier, now that opts is loaded
const showPerf = () => { $('perfbtn').textContent = 'Stats: ' + (opts.perf ? 'on' : 'off'); $('perf').hidden = !opts.perf; };
showPerf();
$('perfbtn').onclick = () => { opts.perf = !opts.perf; showPerf(); keep(); };
$('start').onclick = newRun; $('prolog').onclick = newPrologue; $('contp').onclick = () => begin(savedP); $('skipp').onclick = skipPart; $('cont').onclick = () => begin(saved); $('go').onclick = $('qgo').onclick = resume; $('details').onclick = quest; $('horde').onclick = () => begin(hordeStart()); $('restart').onclick = restart; $('retry').onclick = () => { if (tooSoon()) return; const d = G.deaths; restart(); G.deaths = d; }; $('quit').onclick = $('dquit').onclick = toMenu; $('again').onclick = () => { if (!tooSoon()) L.id === 'vesper' ? level2() : L.id === 'estate' ? level3() : newRun(); }; $('start2').onclick = level2; $('cont2').onclick = () => whenHere(() => begin(saved2), 'start2'); $('start3').onclick = level3; $('cont3').onclick = () => whenHere(() => begin(saved3), 'start3'); $('onward').onclick = () => { if (!tooSoon()) L.id === 'vesper' ? level3() : level2(); }; $('equit').onclick = () => { if (!tooSoon()) toMenu(); };
// pointerdown, not click: phones send no click while the other thumb is on the stick
let useBy = null; for (const [id, a] of [['pausebtn', 'pause'], ['prompt', 'use']]) $(id).onpointerdown = e => { e.preventDefault(); e.stopPropagation(); if (G.state === 'play') { press(a); if (a === 'use') { holdUse('touch', true); useBy = e.pointerId; } } };
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (e.pointerId === useBy) { useBy = null; holdUse('touch', false); } }); // only the finger that holds it lets go
initInput(canvas, () => G.state === 'play', () => { if (G.state === 'play') pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

// ---- loop ------------------------------------------------------------------------------------
load(fresh()); G.state = 'menu'; P.ch.group.visible = true; light(P.ch.pos);
let last = 0; const debug = location.hash === '#debug';
function menuShot(t) { const c = P.ch, tall = cam.aspect < 1; c.mode = 'ground'; c.pos.set(-1.1, 0, 0.7); c.yaw = -0.5; c.aim.set(0.48, 0, -0.88); c.aimW = 0; c.animate(0.016); cam.position.set(tall ? -1.6 : -3.2, 1.35, tall ? 4.6 : 3.4); cam.fov = tall ? 62 : 50; cam.updateProjectionMatrix(); cam.lookAt(tall ? -1 : -2.2, tall ? 1.1 : 1.6, -6); updateFx(0.016, 0.016, [], cam.position, false); updateLevel(0.016, t); }
addEventListener('pointerdown', startAudio); addEventListener('keydown', startAudio); // browsers allow sound only after the first press
const QUIET = { rain: 0, hum: 0, siren: 0 }, WET = { rain: 0.7, hum: 0, siren: 0 };
export function frame(dt, t = 0) { pollPad(dt, G.state, !!near, !!P.ready); if (G.state === 'intro') { if (pressed.has('skip')) cut.skip(); pressed.clear(); cut.step(dt, t); } else if (G.state === 'play') step(dt); else if (G.state === 'menu') menuShot(t); if (G.state === 'play' || G.state === 'intro') sayStep(dt); light(cam.position, Math.min(1, dt * 4)); ambient(!M || G.state === 'end' ? QUIET : G.state === 'menu' ? WET : M.sound); if (G.state === 'menu' || G.state === 'end') sound.scene = 'menu'; else if (P.hp <= 0) sound.scene = null; tickMusic(dt, G.ts, G.state === 'play' ? P.hp / P.maxHp : 1); document.body.classList.toggle('playing', G.state === 'play'); }
function loop(now) { requestAnimationFrame(loop); const raw = now - last; const dt = Math.min(0.05, raw / 1000 || 0.016); last = now; checkView(); adapt(raw); if (QUAL.low && ++QUAL.frame % 3 === 0) renderer.shadowMap.needsUpdate = true; frame(dt, now / 1000); draw(G.state === 'play' ? P.ch.pos.x : cam.position.x, G.state === 'play' ? P.ch.pos.z : cam.position.z - 3); perfStep(raw); }
$('load').remove();
if (debug) window.__kp = { solids, grid: { cellAt, cellPos, isOpen }, keys, MOVE, G, P, noise, light, refs: () => refs, scene, foes: () => foes, rooms: () => rooms, step, frame, perfStep, draw: () => draw(cam.position.x, cam.position.z - 3), held, SKILL, SKILLS, startExec, hurtMe, finish, ready, cast: id => { P.ready = id; castSkill(); }, echo, load, fresh, hordeStart, toMenu, resume, findPath, spawn, alertRoom, raycast, mission: () => M, hurtFoe, items: () => items, props, setDoor, mouse, stick, press, cam, doors, stations, clearLine, chest, J, opts, SKINS, setSkin, lockOn, view, checkView, rule: () => rule, qual, TIERS, setTier, canExecute, crew, rate, THREE, renderer, explode, bullets, TUNE, begin, newRun, intro, fresh2, fresh3, level3, openStation, takePerk, uv, GUN, newPrologue, freshP, freshY, years, skipPart, opening, closing, film, saves: () => ({ saved, savedP, saved2, saved3 }) }; else requestAnimationFrame(loop);
