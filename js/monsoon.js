// What happens in Mission 3, Monsoon (Villa Solis jungle mansion).
// Architecture is in estate.js & dressjungle.js, weather in storm.js, mercs & jungle anomalies in mercs.js, bosses in canopy.js & vance.js.
import * as THREE from 'three';
import { refs, setDoor, doors, stations, panes } from './level.js';
import { FOLIAGE, CONSERVATORY, HELIPAD, UV_SWITCHES, SKYLIGHTS, outside } from './estate.js';
import { groundAt, refreshGrid } from './physics.js';
import { say, hushed, fade, title } from './ui.js';
import { Character } from './character.js';
import { hasLook } from './body.js';
import { held } from './input.js';
import { rule } from './tier.js';
import { makeStorm } from './storm.js';
import { makeMercs } from './mercs.js';
import { makeCanopy } from './canopy.js';
import { makeVance } from './vance.js';

const V = THREE.Vector3, PI = Math.PI, rand = (a, b) => a + Math.random() * (b - a);

export const MONSOON = {
  foliageBlend: 0.45, // crouch in ferns -> cuts guard sightline to 45%
  uvDur: 14,          // seconds a Conservatory UV floodlight stays active
  fall: 25,
  hold: { uv: 0.8, dossier: 1.4, cure: 1.2, assistant: 1.4, extract: 1.2 },
};

// Act 1 Estate Mercenaries: [kind, route, face, extra]
export const GUARD_ROSTER = [
  // Ravine & Creek Approach (y = 0)
  ['patrolman', [[-10, 0, 14], [-4, 0, 14], [-10, 0, 8]]],
  ['patrolman', [[11, 0, 14], [4, 0, 14], [11, 0, 8]]],
  // Terraced Gardens & Pool (y = 5)
  ['patrolman', [[-12, 5, -5], [-12, 5, -24], [-4, 5, -24]]],
  ['patrolman', [[12, 5, -5], [12, 5, -24], [4, 5, -24]]],
  ['heavy', [[0, 5, -25], [-8, 5, -25], [8, 5, -25]]],
  ['tech', [[8, 5, -29]], 0],
  // East Watchtower Canopy Sniper (y = 10)
  ['sniper', [[22.5, 10, -17.5]], 0, { dropDmr: true }],
  // Mansion Ground Floor (y = 5)
  ['patrolman', [[8, 5, -39], [8, 5, -52], [3, 5, -52]]],
  ['tech', [[20, 5, -39]], PI],
  ['heavy', [[21, 5, -54]], PI],
  // Mansion Upper Wing & War Room (y = 10)
  ['patrolman', [[6, 10, -35], [6, 10, -54]]],
  ['sniper', [[18, 10, -30]], 0, { dropDmr: true }],
  ['tech', [[18, 10, -53]], PI / 2],
  // Conservatory Guard (y = 5)
  ['patrolman', [[-14, 5, -38], [-14, 5, -54]]],
  ['sniper', [[-14, 10, -34]], 0, { dropDmr: true }],
];

// Act 2 Escaped Jungle Anomalies spawned during Monsoon Escape
const ESCAPE_ANOMALIES = [
  ['stalker', 8, 5, -40],
  ['feral', 5, 5, -52],
  ['spitter', 12, 5, -24],
  ['stalker', -10, 5, -22],
  ['feral', 20, 5, -40],
  ['stalker', 6, 10, -48],
  ['spitter', 8, 10, -36],
  ['feral', 22, 10, -30],
];

// Act 2 Reinforcing Mercenaries fighting anomalies in the storm
const ESCAPE_MERCS = [
  ['tech', 8, 5, -28],
  ['patrolman', -4, 5, -26],
  ['heavy', 10, 10, -56],
];

export function makeMonsoon(api) {
  const { G, P, scene, spray, play, near, toast, save, addItem, foes, rumble, uv } = api;
  const tA = new V();

  const M = {
    title: 'Mission 3: Monsoon',
    phase: 'ravine',
    power: true,
    open: [false, false, false],
    tan: 0.3,
    jam: null,
    full: false,
    lamps: [{ on: true }],
    near: null,
    film: null,
    view: null,
    turning: null,
    hot: false,
    edge: 0,
    clock: 0,
    blend: 1,
    storm: false,
    flash: 0,
    thunder: false,
    sound: { rain: 0, hum: 0, siren: 0, wind: 0, city: 0 },
  };

  const storm = M.stormSys = makeStorm(api, M);
  const mercs = M.mercs = makeMercs(api, M);
  const canopy = M.canopy = makeCanopy(api, M, { mercs });
  const vance = M.vance = makeVance(api, M, { storm });

  let S, radio = [], told = {}, work = {}, movie = null, pell = null, assistant = null, uvLights = [], lastFight = -9, safe, safeT = 0;
  const talk = (...lines) => { for (const [d, who, text, t] of lines) radio.push([d, who, text, t]); };
  const once = (k, ...lines) => { if (told[k]) return false; told[k] = true; talk(...lines); return true; };

  // Check if a position is inside tall jungle foliage (stealth cover)
  function inFoliage(p) {
    for (const [x, y, z, rx, rz] of FOLIAGE) {
      if (Math.abs(p.y - y) < 1.3 && Math.abs(p.x - x) <= rx && Math.abs(p.z - z) <= rz) return true;
    }
    return false;
  }

  // Check if a position is exposed to storm lightning (outdoors or under a broken conservatory skylight)
  M.exposedToStorm = pos => {
    if (outside(pos)) return true;
    if (pos.x >= CONSERVATORY.x0 && pos.x <= CONSERVATORY.x1 && pos.z <= CONSERVATORY.z0 && pos.z >= CONSERVATORY.z1) {
      for (const p of panes) {
        if (p.dead && Math.hypot(p.mesh.position.x - pos.x, p.mesh.position.z - pos.z) < 4.5) return true;
      }
    }
    return false;
  };

  M.pulse = pos => storm.pulse(pos);
  M.savedAssistant = () => !!S?.assistant;

  // ---- NPCs: Dr. Pell (Cenote Sub-Lab) & Maya (Library Assistant in Act 2) ----
  function spawnPell() {
    if (pell) { pell.remove(); pell = null; }
    const look = hasLook('pell') ? 'pell' : 'hartmann';
    pell = new Character(scene, look, null, 1);
    pell.pos.set(-10, 0, -74.2);
    pell.yaw = pell.a.face = 0;
    pell.animate(0.01);
  }
  function spawnAssistant() {
    if (assistant) { assistant.remove(); assistant = null; }
    if (S.assistant) return;
    const look = hasLook('resident2') ? 'resident2' : 'hartmann';
    assistant = new Character(scene, look, null, 1);
    assistant.pos.set(22.6, 5, -40);
    assistant.yaw = assistant.a.face = PI / 2;
    assistant.crouch = 1;
    assistant.animate(0.01);
  }

  // ---- Mission-specific pickups ----
  function placeSpecialPickups() {
    // War Room Suppressed DMR (y = 10, x = 21, z = -52.5)
    if (!P.guns.dmr?.have) addItem('gun', 21, 10, -52.5, 0, 'dmr', 24);
    // Cenote Lab UV Flare Gun (guaranteed before Subject 0!)
    if (!P.guns.flare?.have) addItem('gun', -11.8, 0, -74.2, 0, 'flare', 6);
  }

  // ---- Conservatory UV Floodlight switches ----
  function clearUVSwitches() {
    for (const l of uvLights) { const i = uv.lamps.indexOf(l); if (i >= 0) uv.lamps.splice(i, 1); }
    uvLights = [];
    if (refs.uvLamps) for (const u of refs.uvLamps) { u.on = false; u.t = 0; u.beam.visible = false; u.indicator.material.color.set('#ff5a3c'); }
  }
  function toggleUVSwitch(idx) {
    const u = refs.uvLamps?.[idx]; if (!u || u.on) return;
    u.on = true; u.t = MONSOON.uvDur;
    u.beam.visible = true;
    u.indicator.material.color.set('#8f62ff');
    const lamp = { p: new V(u.lx, u.y + 1.5, u.lz), r: 5.5, k: 1.35, on: true };
    u.lamp = lamp;
    uv.lamps.push(lamp);
    uvLights.push(lamp);
    play('uvhum', 0.9);
    toast('UV floodlight activated');
  }

  // ---- Snapshots & Checkpoints (1-8) ----
  M.snap = () => ({
    phase: M.phase,
    S: { ...S },
    dead: foes().filter(f => f.dead && f.id !== undefined).map(f => f.id),
    canopy: M.phase === 'canopy' ? canopy.snap() : null,
    vance: M.phase === 'helipad' ? vance.snap() : null,
    told: { ...told },
  });

  M.load = (n, m = {}) => {
    S = { dossier: false, cure: false, station: false, assistant: false, canopyStarted: false, vanceStarted: false, escapeSpawned: false, ...m.S };
    M.phase = m.phase || 'ravine';
    told = { ...(m.told || {}) };
    radio.length = 0; work = {}; movie = M.film = M.turning = M.view = null; M.near = null;
    M.hot = false; M.edge = 0; M.clock = 0; M.blend = 1; lastFight = -9;
    safe = P.ch.pos.clone(); safeT = 0;
    hushed(); title(); fade(0);

    mercs.clear(); canopy.clear(); vance.clear(); storm.clear(); clearUVSwitches();
    if (pell) { pell.remove(); pell = null; }
    if (assistant) { assistant.remove(); assistant = null; }
    if (stations[0]) stations[0].used = !!S.station;
    if (refs.floodlights) for (const fl of refs.floodlights) { fl.dead = false; fl.head.visible = true; fl.box.off = false; }

    for (const id in doors) doors[id].box.nav = true;
    const isAct2 = ['canopy', 'monsoon', 'helipad', 'extract'].includes(M.phase);
    storm.set(isAct2);
    P.lamp = ['greenhouse', 'lab', 'canopy', 'monsoon'].includes(M.phase);

    // Door states by phase
    const inCanopyFight = M.phase === 'canopy' && S.canopyStarted;
    setDoor('consFront', !inCanopyFight, true);
    setDoor('consBack', !inCanopyFight, true);
    setDoor('consTop', !inCanopyFight, true);
    setDoor('lab', true, true);
    setDoor('viaduct', ['monsoon', 'helipad', 'extract'].includes(M.phase), true);
    setDoor('helipad', M.phase === 'monsoon' || M.phase === 'extract' || (M.phase === 'helipad' && !S.vanceStarted), true);

    // Spawn entities for the phase
    const dead = new Set(m.dead || []);
    if (['ravine', 'grounds', 'greenhouse', 'lab'].includes(M.phase)) {
      GUARD_ROSTER.forEach(([kind, route, face, extra], i) => {
        if (dead.has(i)) return;
        const r = route[0];
        const f = mercs.spawn(kind, r[0], r[1], r[2], { route, face, ...(extra || {}) });
        f.id = i;
      });
      spawnPell();
      placeSpecialPickups();
    } else if (M.phase === 'canopy') {
      spawnPell();
      if (m.canopy?.phase) { S.canopyStarted = true; setDoor('consFront', false, true); setDoor('consBack', false, true); setDoor('consTop', false, true); canopy.load(m.canopy); }
      else if (S.canopyStarted) canopy.start();
    } else if (M.phase === 'monsoon') {
      spawnEscapeEntities(dead);
      spawnAssistant();
    } else if (M.phase === 'helipad') {
      if (m.vance?.phase) { S.vanceStarted = true; setDoor('helipad', false, true); vance.load(m.vance); }
      else if (S.vanceStarted) vance.start();
    }

    if (['canopy', 'helipad'].includes(M.phase) && rule.id !== 'hard') P.meds = Math.max(P.meds, 2);
    canopy.onPhase = p => { if (p > 1 && M.phase === 'canopy') { save(4); toast('Checkpoint saved'); } };
    vance.onPhase = p => { if (p > 1 && M.phase === 'helipad') { save(7); toast('Checkpoint saved'); } };
    refreshGrid();

    if (n > 0 || M.phase !== 'ravine') told.begin = true;
  };

  function spawnEscapeEntities(deadSet = new Set()) {
    // Surviving mercs from Act 1 remain in the gardens & mansion to battle the escaped anomalies
    GUARD_ROSTER.slice(2, 11).forEach(([kind, route, face], idx) => {
      const id = idx + 2;
      if (deadSet.has(id)) return;
      const r = route[0];
      const f = mercs.spawn(kind, r[0], r[1], r[2], { route, face, awake: true });
      f.id = id;
    });
    for (const [kind, x, y, z] of ESCAPE_MERCS) mercs.spawn(kind, x, y, z, { awake: true });
    for (const [kind, x, y, z] of ESCAPE_ANOMALIES) mercs.spawn(kind, x, y, z, { awake: true });
    S.escapeSpawned = true;
  }

  // ---- Hold-to-use station helper ----
  M.stop = () => { M.turning = null; };
  function holdPrompt(dt, id, x, y, z, label, doing, dur, onDone, r = 1.8) {
    const p = P.ch.pos;
    if (Math.abs(p.y - y) > 1.3 || Math.hypot(p.x - x, p.z - z) > r) return;
    const cur = work[id] || 0;
    const pct = Math.round(cur * 100);
    M.near = {
      t: cur > 0 ? `${doing} (${pct}%)` : label,
      go: () => { if (dur <= 0.1) onDone(); },
    };
    if (held.use) {
      work[id] = Math.min(1, cur + dt / Math.max(0.1, dur));
      M.turning = { i: id };
      if (work[id] >= 1) {
        work[id] = 0; M.turning = null; onDone();
      }
    } else if (M.turning?.i === id) {
      M.turning = null;
    }
  }

  // ---- Eased in-engine cutscene runner (matching lastcall.js polish) ----
  const ease = t => t * t * (3 - 2 * t);
  function runFilm(shots, done, { black = 0.5 } = {}) {
    api.resetMove?.(P);
    P.reload = 0; P.ready = null; P.slow = false;
    M.stop();
    radio.length = 0;
    const total = shots.reduce((sum, s) => sum + s.dur, 0);
    movie = { shots, i: 0, t: 0, all: 0, total, black, done };
    const finishFilm = () => {
      const q = movie; if (!q) return;
      movie = M.film = null;
      hushed(); title(); fade(0); radio.length = 0;
      P.inv = Math.max(P.inv, 1.2);
      q.done?.();
    };
    M.film = {
      skip: force => { if (!movie) return; if (!force && movie.all < 0.6) return; finishFilm(); },
      cam: (cam, rdt) => {
        const q = movie; if (!q) return;
        const s = q.shots[q.i];
        if (!s) { finishFilm(); return; }
        if (q.t === 0 && s.onStart) s.onStart();
        q.t += rdt; q.all += rdt;
        P.inv = 1;
        if (q.black) fade(Math.max(1 - q.all / q.black, 1 - (q.total - q.all) / q.black, 0));
        const k = ease(Math.min(1, q.t / s.dur));
        const lt = s.lookTo || s.look;
        cam.position.set(
          s.from[0] + (s.to[0] - s.from[0]) * k,
          s.from[1] + (s.to[1] - s.from[1]) * k,
          s.from[2] + (s.to[2] - s.from[2]) * k,
        );
        cam.lookAt(
          s.look[0] + (lt[0] - s.look[0]) * k,
          s.look[1] + (lt[1] - s.look[1]) * k,
          s.look[2] + (lt[2] - s.look[2]) * k,
        );
        if (cam.fov !== (s.fov || 48)) { cam.fov = s.fov || 48; cam.updateProjectionMatrix(); }
        if (q.t >= s.dur) { q.i++; q.t = 0; if (q.i >= q.shots.length) finishFilm(); }
      },
    };
    if (shots[0]?.onStart) { shots[0].onStart(); movie.t = 1e-4; }
  }

  // ---- Opening 3-shot cinematic intro sweeping Villa Solis down to Ivaan's safe ridge ----
  M.begin = () => {
    runFilm([
      {
        dur: 4.6, from: [-13, 10.2, 16], to: [5, 8.8, 5], look: [-2, 8.6, -32], lookTo: [-6, 8.2, -33], fov: 48,
        onStart: () => {
          title('VILLA SOLIS · JUNGLE PERIMETER', 'MISSION 3: MONSOON', 4.4);
          say('Wren', 'Pell\'s hospital ward was empty. His beacon led us here — Villa Solis.', 4.3);
        },
      },
      {
        dur: 4.6, from: [-8.6, 7.6, -18.5], to: [-13.5, 7.3, -24.5], look: [-14, 6.8, -40], lookTo: [-14, 6.4, -48], fov: 44,
        onStart: () => {
          say('Wren', 'Director Vance owns the estate. Halo is refined from a nocturnal orchid grown in that conservatory.', 4.4);
        },
      },
      {
        dur: 4.2, from: [4.2, 3.0, 32.0], to: [1.5, 2.0, 32.3], look: [0, 1.7, 23], lookTo: [0, 3.2, 10], fov: 46,
        onStart: () => {
          say('Wren', 'You\'re clear on the south ridge. Use the ferns for cover, breach the perimeter, and find Pell in the cenote lab.', 4.0);
        },
      },
    ], () => { M.phase = 'ravine'; });
  };

  // ---- Callback when player picks a perk at the Implant Station ----
  M.onPerk = (idx, perkId) => {
    S.station = true;
    P.skills.add('pulse');
    P.skills.add('echo');
    toast('Pulse and Echo calibrated');
    if (S.cure && M.phase === 'lab') triggerMonsoonLockdown();
  };

  function triggerMonsoonLockdown() {
    if (M.phase !== 'lab') return;
    M.phase = 'canopy';
    storm.set(true);
    P.skills.add('pulse');
    P.skills.add('echo');
    // Break two skylights dramatically as the monsoon hits
    for (const p of panes.slice(0, 2)) { if (!p.dead) { p.dead = true; p.mesh.visible = false; p.box.off = true; } }
    play('thunder', 1.0);
    G.shake = 0.45;
    rumble(1, 300);
    save(3);
    toast('Checkpoint saved — Monsoon lockdown');
    talk(
      [0.3, 'Vance', '(Intercom) Lockdown engaged. Release Specimen Zero into the conservatory.', 4.4],
      [0.4, 'Pell', 'Ivaan — get upstairs! My assistant Maya is still trapped in the mansion library!', 4.4],
    );
  }

  function startCanopyFight() {
    if (S.canopyStarted) return;
    S.canopyStarted = true;
    for (const f of foes()) if (!f.dead) f.ch.remove();
    api.setFoes([]);
    mercs.clear();
    setDoor('consFront', false);
    setDoor('consBack', false);
    setDoor('consTop', false);
    refreshGrid();
    canopy.start();
    save(4);
    toast('Checkpoint saved');
  }

  function onCanopyDefeated() {
    M.phase = 'monsoon';
    setDoor('consFront', true);
    setDoor('consBack', true);
    setDoor('consTop', true);
    setDoor('viaduct', true);
    setDoor('helipad', true);
    refreshGrid();
    spawnEscapeEntities();
    spawnAssistant();
    save(5);
    toast('Viaduct unlocked — Checkpoint saved');
    talk(
      [0.4, 'Wren', 'Subject 0 is down and the upper viaduct gate is open. Vance is prepping a VTOL on the cliff helipad.', 4.8],
      [0.4, 'Wren', 'The courtyard is flooding — cast Pulse into the puddles. Time loud shots to the thunder.', 4.5],
    );
  }

  function startVanceFight() {
    if (S.vanceStarted) return;
    S.vanceStarted = true;
    for (const f of foes()) if (!f.dead) f.ch.remove();
    api.setFoes([]);
    mercs.clear();
    setDoor('helipad', false);
    refreshGrid();
    vance.start();
    addItem('ammo', -6, 15, -76, 0);
    addItem('ammo', 20, 15, -76, 0);
    addItem('med', -6, 15, -101, 0);
    addItem('med', 20, 15, -101, 0);
    save(7);
    toast('Checkpoint saved');
  }

  function onVanceDefeated() {
    M.phase = 'extract';
    setDoor('helipad', true);
    refreshGrid();
    P.hp = P.maxHp;
    save(8);
    toast('Director Vance defeated — Extract at the helipad');
    talk([0.4, 'Wren', 'Vance is down. Move to the center of the helipad — my evac bird is inbound.', 4.2]);
  }

  function startExtractionFilm() {
    runFilm([
      {
        dur: 3.4, from: [12, 17.4, -82], to: [10, 16.8, -84], look: [7, 16.2, -88], fov: 44,
        onStart: () => {
          storm.set(false);
          say('Wren', 'Storm is breaking. Ivaan — is Pell\'s cure intact?', 3.2);
        },
      },
      {
        dur: 3.8, from: [9.5, 16.6, -85], to: [8.4, 16.5, -86.2], look: [7, 16.1, -88], fov: 38,
        onStart: () => {
          say('Ivaan', '...Yeah. It\'s intact.', 3.4);
        },
      },
    ], () => api.finish());
  }

  // ---- Hooks called by game.js ----
  M.prey = f => {
    if (!f.faction) return null;
    const tgt = mercs.preyOf(f);
    return tgt && tgt.foe ? tgt.ch : null;
  };
  M.riding = () => false;
  M.took = M.toss = () => {};
  M.heard = () => {};
  M.killed = () => {};
  M.shot = (box, dmg, pt) => {
    if (box.floodlight !== undefined && refs.floodlights) {
      const fl = refs.floodlights[box.floodlight];
      if (fl && !fl.dead) {
        fl.dead = true; fl.head.visible = false; fl.box.off = true;
        spray(pt || new V(fl.x, fl.y, fl.z), { x: 0, y: 1, z: 0 }, 24, '#ffe2a8', { speed: 5, life: 0.6, g: 5 });
        play('glass');
        vance.blindVtol();
      }
    }
  };
  M.doc = {
    foe: () => {},
    hurt: () => {},
    struck: (b, end) => mercs.struck(b, end) || vance.shotCheck(b, end) || false,
    hunting: () => false,
    awake: () => false,
    clear: () => {
      M.film = movie = null;
      storm.clear(); mercs.clear(); canopy.clear(); vance.clear(); clearUVSwitches();
      if (pell) { pell.remove(); pell = null; }
      if (assistant) { assistant.remove(); assistant = null; }
      hushed(); title(); fade(0);
    },
  };

  // ---- Fall recovery: return to the last safe floor instead of falling out of the level ----
  function fallStep(dt, p) {
    if (P.mode === 'run' && P.hp > 0 && (safeT += dt) > 0.25) {
      safeT = 0;
      const g = groundAt(p.x, p.z, p.y, 0);
      if (Math.abs(g - p.y) < 0.1) safe = p.clone();
    }
    if (p.y > -9 || P.hp <= 0 || movie) return;
    P.god ? 0 : P.hp = Math.max(1, P.hp - MONSOON.fall);
    play('hurt');
    if (safe) p.copy(safe); else p.set(0, 0.1, 30.6);
    api.resetMove(P);
    P.ch.vel.set(0, 0, 0);
    P.inv = 1;
    G.shake = 0.4;
    toast('You fell');
  }

  // ---- Per-frame step ----
  M.step = (dt, rdt) => {
    const p = P.ch.pos;
    M.near = null;
    M.clock += dt;

    if (M.phase === 'ravine' && !told.begin) {
      told.begin = true;
      M.begin();
      return;
    }
    if (movie) {
      P.ch.vel.set(0, 0, 0);
      P.inv = 1;
      storm.step(dt);
      if (pell) pell.animate(dt);
      if (assistant) assistant.animate(dt);
      return;
    }

    fallStep(rdt, p);

    // Radio subtitle queue
    if (radio.length && !movie) {
      radio[0][0] -= rdt;
      if (radio[0][0] <= 0) {
        const [, who, text, dur] = radio.shift();
        say(who, text, dur);
        if (who === 'Wren') play('beep', 0.25);
        if (radio.length) radio[0][0] += dur;
      }
    }

    // Jungle foliage stealth detection blend
    const stealthFern = (P.crouch || P.mode === 'cover' || P.mode === 'slide') && inFoliage(p);
    M.blend = stealthFern ? MONSOON.foliageBlend : 1;

    // Update weather, UV floodlight timers, NPCs, mercs & bosses
    storm.step(dt);
    if (refs.uvLamps) {
      for (const u of refs.uvLamps) {
        if (!u.on) continue;
        u.t -= dt;
        if (u.t <= 0) {
          u.on = false; u.beam.visible = false; u.indicator.material.color.set('#ff5a3c');
          if (u.lamp) { const i = uv.lamps.indexOf(u.lamp); if (i >= 0) uv.lamps.splice(i, 1); u.lamp = null; }
        }
      }
    }
    if (pell) pell.animate(dt);
    if (assistant) assistant.animate(dt);
    if (!movie) {
      mercs.step(dt);
      canopy.step(dt);
      vance.step(dt);
    }

    // Optional War Room dossier inspection (y = 10, x = 21, z = -54)
    if (!S.dossier && p.y > 9 && p.x > 16 && p.z < -48) {
      holdPrompt(dt, 'dossier', 21, 10, -54, 'Hold to inspect Vance\'s dossier', 'Reading dossier', MONSOON.hold.dossier, () => {
        S.dossier = true;
        toast('Intel recovered: Project Kill Switch');
        talk([0.2, 'Wren', 'Wait — Vance\'s acquisition manifest lists Subject 41 under "Decommission Batch 1." Ivaan, be careful.', 4.6]);
      }, 2.4);
    }

    // Conservatory UV Floodlight switches
    if (refs.uvLamps && p.y >= 4 && p.y <= 7 && p.x < -2 && p.z < -32) {
      refs.uvLamps.forEach((u, idx) => {
        if (!u.on) holdPrompt(dt, 'uv' + idx, u.x, u.y, u.z, 'Hold to activate UV Floodlight', 'Powering UV lamp', MONSOON.hold.uv, () => toggleUVSwitch(idx), 2.1);
      });
    }

    // ---- Phase transitions ----
    if (M.phase === 'ravine') {
      if (p.y >= 4.2 && p.z < 1.8) {
        M.phase = 'grounds';
        save(1);
        toast('Checkpoint saved');
        once('grounds', [0.3, 'Wren', 'You\'re on the estate terrace. Watch the east watchtower sniper. The conservatory is on the west wing.', 4.5]);
      }
    } else if (M.phase === 'grounds') {
      if (p.x < -2.4 && p.z < -32.4 && p.y >= 4) {
        M.phase = 'greenhouse';
        P.lamp = true;
        save(2);
        toast('Checkpoint saved');
        once('greenhouse', [0.3, 'Wren', 'Those orchids are the source of Halo. Descend the stone steps to the cenote sub-lab.', 4.5]);
      }
    } else if (M.phase === 'greenhouse') {
      if (p.y < 2.2 && p.z < -61) {
        M.phase = 'lab';
        once('pell',
          [0.2, 'Pell', 'Ivaan? Thank God. Listen carefully — the Company didn\'t bring me here to make a cure.', 4.5],
          [0.3, 'Pell', 'Vance ordered a remote kill-switch. One signal shuts down every anomaly — and every implant operative.', 4.8],
          [0.3, 'Pell', 'Take my real cure case from the bench, and use the calibration station to unlock Pulse and Echo.', 4.5],
        );
      }
    } else if (M.phase === 'lab') {
      if (!S.cure) {
        holdPrompt(dt, 'cure', -10, 0, -75.2, 'Hold to secure Pell\'s Cure Case', 'Securing Cure Case', MONSOON.hold.cure, () => {
          S.cure = true;
          play('pick');
          toast('Cure Case secured');
          if (S.station) triggerMonsoonLockdown();
          else talk([0.2, 'Pell', 'Use the Implant Calibration Station on the east wall before you go back up.', 3.8]);
        }, 2.4);
      }
      if (!S.station && stations[0]) {
        const st = stations[0];
        if (Math.abs(p.y - st.y) < 1.3 && Math.hypot(p.x - st.x, p.z - st.z) < 2.0) {
          M.near = {
            t: 'Use Implant Calibration Station',
            go: () => { api.openStation(0); },
          };
        }
      }
      // Safety fallback: if player grabbed the cure and walked back up to the conservatory without clicking the station, still trigger lockdown cleanly
      if (S.cure && p.y > 4.2 && p.z > -60) triggerMonsoonLockdown();
    } else if (M.phase === 'canopy') {
      if (!S.canopyStarted && p.y >= 4.2 && p.z > -61 && p.x < -2.4) startCanopyFight();
      if (S.canopyStarted && canopy.over) onCanopyDefeated();
    } else if (M.phase === 'monsoon') {
      // Optional rescue of Pell's assistant in the Mansion Library (y = 5, x = 22.6, z = -40)
      if (!S.assistant && assistant) {
        holdPrompt(dt, 'assistant', 22.6, 5, -40, 'Hold to escort Maya to safety', 'Freeing Maya', MONSOON.hold.assistant, () => {
          S.assistant = true;
          assistant.remove(); assistant = null;
          P.hp = P.maxHp;
          P.meds = Math.min(rule.meds, P.meds + 1);
          P.charge = 100;
          play('heal');
          toast('Maya rescued! Full health & +1 injector');
          talk([0.2, 'Wren', 'Maya made it to the east ridge. Well done, Ivaan — push up to the viaduct.', 3.8]);
        }, 2.2);
      }
      // Reaching the upper Stone Viaduct triggers CP 6 and moves to helipad phase
      if (p.y >= 9.5 && p.z < -60.5 && p.x > 4 && p.x < 14) {
        M.phase = 'helipad';
        save(6);
        toast('Checkpoint saved — Cliffside Helipad ahead');
      }
    } else if (M.phase === 'helipad') {
      if (!S.vanceStarted && p.y >= 14.2 && p.z < -73) startVanceFight();
      if (S.vanceStarted && vance.over) onVanceDefeated();
    } else if (M.phase === 'extract' && !movie) {
      holdPrompt(dt, 'extract', HELIPAD.cx, HELIPAD.y, HELIPAD.cz, 'Hold to extract from Villa Solis', 'Signaling evac', MONSOON.hold.extract, startExtractionFilm, 3.6);
    }

    // Track combat heat & edge intensity for adaptive music
    const fighting = foes().some(f => !f.dead && f.state === 'fight');
    if (fighting) lastFight = M.clock;
    M.hot = M.phase === 'canopy' || M.phase === 'helipad' || M.phase === 'monsoon' || fighting;
    M.edge = M.phase === 'canopy' && canopy.bar() ? 1 - canopy.bar().hp / canopy.bar().maxHp
      : M.phase === 'helipad' && vance.bar() ? 1 - vance.bar().hp / vance.bar().maxHp : 0;

    // Ambient sound bed
    const out = outside(p);
    M.sound.rain = M.storm ? (out ? 0.95 : 0.35) : 0;
    M.sound.wind = M.storm ? (out ? 0.85 : 0.2) : (out ? 0.25 : 0);
    M.sound.hum = p.y < 3 && p.z < -50 ? 0.55 : (p.x < -2 && p.z < -32 ? 0.4 : 0.08);
    M.sound.siren = 0;
    M.sound.city = 0;
  };

  M.env = e => e;

  const ABOUT = {
    ravine: 'Pell\'s beacon leads to Villa Solis, Director Vance\'s secluded jungle estate. Breach the perimeter using tall foliage for cover.',
    grounds: 'Cross the terraced gardens or colonial mansion to reach the west-wing Glass Conservatory.',
    greenhouse: 'Descend through the Halo orchid conservatory to reach Dr. Pell in the cenote sub-lab below.',
    lab: 'Speak with Dr. Pell, secure the Cure Case, and calibrate your implant at the station.',
    canopy: 'Monsoon lockdown. Subject 0 is loose in the Glass Conservatory. Use lightning, broken skylights, UV switches, or flares to strip its cloak.',
    monsoon: 'Fight through the flooded estate to the Upper Wing Stone Viaduct. Water conducts Pulse and thunder masks gunfire. Pell\'s assistant Maya is trapped in the Library.',
    helipad: 'Director Mateo Vance is waiting on the Cliffside Helipad. Strip his shield with Pulse and blind his VTOL searchlight.',
    extract: 'Vance is defeated. Signal extraction from the center of the helipad.',
  };

  M.objective = () => {
    const a = ABOUT[M.phase] || '', o = (short, goal, next = short) => ({ short: M.film ? '' : short, goal, next, text: a });
    if (M.phase === 'ravine') return o('Breach Villa Solis', 'Find Dr. Pell');
    if (M.phase === 'grounds') return o('Reach the Conservatory', 'Find Dr. Pell');
    if (M.phase === 'greenhouse') return o('Descend to the Cenote Lab', 'Find Dr. Pell');
    if (M.phase === 'lab') return o(S.cure ? 'Calibrate Implant' : 'Secure Pell\'s Cure', 'Recover the cure');
    if (M.phase === 'canopy') return o('Defeat Subject 0', 'Survive the Conservatory');
    if (M.phase === 'monsoon') return o('Reach the Cliffside Helipad', 'Escape Villa Solis');
    if (M.phase === 'helipad') return o('Defeat Director Vance', 'Confront Director Vance');
    if (M.phase === 'extract') return o('Extract from Villa Solis', 'Escape Villa Solis');
    return o('', '');
  };

  const all = t => [t, t, t];
  M.hint = () => {
    if (M.film || P.hp <= 0) return null;
    const bossHint = canopy.hint?.() || vance.hint?.();
    if (bossHint) return bossHint;
    if (M.phase === 'ravine' && P.ch.pos.z > 24.5) return all('Safe ridge — peek around the stone cover to scout patrols, then crouch in tall ferns');
    if (M.phase === 'ravine' && M.clock < 45) return all('Crouch in tall fern beds to cut mercenary sightlines');
    if (M.phase === 'monsoon' && M.clock < 25) return all('Cast Pulse into flooded puddles to shock groups, or time loud shots to thunderclaps');
    return null;
  };

  Object.defineProperty(M, 'boss', { get: () => M.film ? null : M.phase === 'canopy' ? canopy.bar() : M.phase === 'helipad' ? vance.bar() : null });
  Object.defineProperty(M, 'scene', {
    get: () => M.phase === 'canopy' || M.phase === 'helipad' ? 'boss'
      : M.phase === 'monsoon' ? 'chase'
      : M.phase === 'extract' ? 'dawn'
      : M.phase === 'lab' ? 'dread'
      : 'mission',
  });

  return M;
}
