// Mid-Boss of Mission 3: Subject 0 ("The Canopy") inside the Glass Conservatory.
//   Phase 1 (100-65%): Active camouflage on iron catwalks (y=10) and orchid floor (y=5); dives with a 0.55s crimson tell.
//   Phase 2 (65-30%):  Shatters specimen pods (spawns 2 Feral Thralls), sprays crimson spore cloud, chains double lunges.
//   Phase 3 (30-0%):   Drops cloak permanently, glows gold-crimson, relentless 7.8 m/s apex rush.
// Counterplay: Break skylights, flip UV floodlight switches, fire UV flares, or cast Pulse/Echo to reveal & stun for a 700-dmg execution.
import * as THREE from 'three';
import { groundAt } from './physics.js';
import { dyn } from './mood.js';
import { hasLook } from './body.js';
import { J } from './character.js';
import { EXEC } from './execute.js';
import { rule } from './tier.js';
import { say, toast } from './ui.js';
import { makeLegs, haloEyes, softDot } from './gang.js';
import { CONSERVATORY } from './estate.js';

const V = THREE.Vector3, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rand = (a, b) => a + Math.random() * (b - a), pickOf = l => l[Math.floor(Math.random() * l.length)];

export const CANOPY = {
  hp: [3600, 4400],
  parts: [0.65, 0.30],
  armor: [0.65, 0.60, 0.72],
  stunAt: 520,
  stunDur: 3.5,
  exec: 700,
  tell: 0.55,
  lungeSpeed: 15,
  frenzySpeed: 7.8,
  stalkSpeed: 5.4,
  dmg: [20, 28],
};

// Catwalk perches (y = 10) and floor ambush points (y = 5) inside the Conservatory
const PERCHES = [[-23.6, 10, -38], [-4.4, 10, -38], [-23.6, 10, -56], [-4.4, 10, -56], [-14, 10, -60]];
const FLOOR_PTS = [[-14, 5, -47], [-19, 5, -47], [-9, 5, -47], [-14, 5, -36], [-14, 5, -56]];

export function makeCanopy(api, M, { mercs }) {
  const { G, P, scene, near, ring, spray } = api;
  const L = makeLegs(api), T = CANOPY, tA = new V(), tB = new V();
  const hard = () => rule.id === 'hard' ? 1 : 0;
  const look = ['risen~0.35', 'seraph~0.35', 'risen'].find(hasLook) || 'risen';
  api.FOE.canopy = { hp: T.hp[0], look, gun: null, speed: T.stalkSpeed, dmg: T.dmg[0], burst: [0, 0], gap: 1, rest: [9, 9], min: 1.5, max: 5, k: 1.18, tough: true, noExec: true, bare: true };

  const S = { over: false, phase: 0, foe: null, onPhase: null };
  let f = null, ownMats = [], aura = null, dot = null, podsBroken = false, roarT = 0;

  function setupCloak(c) {
    const mats = Array.isArray(c.body.material) ? c.body.material : [c.body.material];
    ownMats = mats.map(m => { const q = m.clone(); q.transparent = true; q.opacity = 1; return q; });
    c.body.material = Array.isArray(c.body.material) ? ownMats : ownMats[0];
  }

  function spawnBoss(p, hp) {
    const maxHp = T.hp[hard()];
    api.FOE.canopy.hp = maxHp;
    api.FOE.canopy.look = look;
    f = S.foe = api.spawn('canopy', p.x, p.z, 0, null, true, 0, p.y);
    f.hp = hp ?? maxHp;
    f.maxHp = maxHp;
    f.faction = 'anomaly';
    f.jungleAnomaly = true;
    f.turned = true;
    f.voice = { hurt: 'thrallhurt', die: 'thralldie', rate: 0.72, gap: 1.5 };
    setupCloak(f.ch);
    haloEyes(f.ch, true);
    Object.assign(f, {
      noExec: true, open: false, reel: 0, brace: 0, painT: 1e9,
      mode: 'stalk', mt: 1.2, mT: 1.2, cd: 1.4, chainLeft: 0,
      cloaked: 1, revealT: 0, perch: null, state: 'fight',
    });
    aura = { p: f.ch.pos.clone(), r: 6.5, c: new THREE.Color('#e33b68'), k: 0 };
    dyn.push(aura);
    dot = softDot('#ff4066', 0.9, 0.8);
    dot.visible = false;
    scene.add(dot);
    f.brain = dt => { mind(dt); return true; };
    f.onHurt = hurt;
    f.onDeath = () => finishBoss();
  }

  function enterPhase(n, fromLoad) {
    S.phase = n;
    const maxHp = f.maxHp;
    f.floor = n < 3 ? Math.round(maxHp * T.parts[n - 1]) : 0;
    f.reel = 0; f.open = false; f.noExec = true; f.brace = 1.5;
    if (n === 1) {
      f.mode = 'stalk'; f.mt = 1.0; f.cloaked = 1;
      if (!fromLoad) say('Wren', 'Subject 0 is loose in the conservatory. Use lightning, skylights, or UV lamps to expose it.', 4.5);
    } else if (n === 2) {
      f.mode = 'leap'; f.mt = 0.8; f.cloaked = 0; f.revealT = 2.0;
      if (!fromLoad && !podsBroken) {
        podsBroken = true;
        near('glass', f.ch.pos, 1.2, 50);
        G.shake = Math.max(G.shake, 0.35);
        mercs.spawn('feral', -22, 5, -39, { awake: true, lives: 0 });
        mercs.spawn('feral', -6, 5, -54, { awake: true, lives: 0 });
        say('Wren', 'It shattered the containment pods! Watch the floor and use the UV floodlights.', 4.2);
      }
    } else if (n === 3) {
      f.mode = 'frenzy'; f.mt = 0.5; f.cloaked = 0; f.revealT = 999;
      if (!fromLoad) {
        near('thrallscreech', f.ch.pos, 1.3, 60);
        G.shake = Math.max(G.shake, 0.45);
        say('Wren', 'Its camouflage failed — it is in full frenzy! Keep moving!', 3.8);
      }
    }
    S.onPhase?.(n);
  }

  function stunBoss(dur, msg) {
    if (!f || f.dead || f.open) return;
    f.mode = 'stun'; f.mt = f.mT = dur; f.open = true; f.noExec = false;
    f.cloaked = 0; f.revealT = Math.max(f.revealT, dur + 2); f.reel = 0;
    f.knee = { move: EXEC.kneel, t: 0.12 };
    ring(f.ch.pos, 2.2, '#c9a8ff');
    near('land', f.ch.pos, 1.1, 45);
    G.shake = Math.max(G.shake, 0.25);
    if (msg) toast(msg);
  }

  function hurt(dmg, head, dir, pt, src) {
    if (!f || f.dead || S.over) return false;
    if (src === 'execute') {
      const nextFloor = S.phase < 3 ? Math.round(f.maxHp * T.parts[S.phase - 1]) : 0;
      const hitDmg = T.exec;
      f.open = false; f.noExec = true; f.ch.victim = null; f.brace = 3.2; f.mode = S.phase === 3 ? 'frenzy' : 'stalk'; f.cd = 1.6;
      if (f.hp - hitDmg <= 1 && S.phase === 3) return f.hp;
      f.hp = Math.max(nextFloor + 1, f.hp - hitDmg);
      ring(f.ch.pos, 2.0, '#ffd27a');
      return false;
    }
    const exposed = !f.cloaked || (f.uv || 0) > 0.25 || f.open;
    let k = T.armor[S.phase - 1] * (exposed ? 1.15 : 0.45) * (f.open ? 1.35 : 1);
    if (src === 'pulse' || src === 'uv') { f.cloaked = 0; f.revealT = Math.max(f.revealT, 4.5); k *= 1.3; }
    const d = dmg * k;
    f.revealT = Math.max(f.revealT, 1.8);
    if (!f.open && f.brace <= 0) {
      f.reel += d * (head ? 1.5 : 1) * ((f.uv || 0) > 0.3 ? 1.8 : 1);
      if (f.reel >= T.stunAt) stunBoss(T.stunDur, 'Subject 0 staggered — Execute!');
    }
    return d;
  }

  function finishBoss() {
    S.over = true;
    if (aura) { const i = dyn.indexOf(aura); if (i >= 0) dyn.splice(i, 1); aura = null; }
    if (dot) dot.visible = false;
    for (const m of ownMats) m.opacity = 1;
    near('thralldie', f.ch.pos, 1.3, 60);
    G.shake = Math.max(G.shake, 0.4);
  }

  function mind(dt) {
    const c = f.ch;
    if (f.dead || S.over) return;
    const who = L.prey(f) || P.ch, p = who.pos;
    const dist = Math.hypot(p.x - c.pos.x, p.z - c.pos.z);
    f.mt -= dt; f.cd -= dt; f.brace = Math.max(0, f.brace - dt); f.revealT = Math.max(0, f.revealT - dt);
    roarT -= dt; c.vel.set(0, 0, 0); c.aimW = 0; c.alert = true;

    // Phase threshold check
    if (S.phase < 3 && f.hp <= f.floor + 2) { enterPhase(S.phase + 1, false); return; }

    // UV & Lightning exposure logic
    const inUV = (f.uv || 0) > 0.32 || M.flash > 0.15 || M.exposedToStorm?.(c.pos) && M.flash > 0.05;
    if (inUV) {
      f.cloaked = 0; f.revealT = Math.max(f.revealT, 3.0);
      if ((f.uv || 0) > 0.55 && !f.open && f.brace <= 0) {
        f.reel += 180 * dt;
        if (f.reel >= T.stunAt) stunBoss(T.stunDur, 'UV light stunned Subject 0!');
      }
    } else if (S.phase < 3 && f.revealT <= 0 && f.mode !== 'tell' && f.mode !== 'lunge' && !f.open) {
      f.cloaked = 1;
    }

    // Update active camouflage opacity & glow aura
    const wantOp = S.phase === 3 ? 1 : f.cloaked ? 0.15 : 1;
    for (const m of ownMats) m.opacity += (wantOp - m.opacity) * Math.min(1, dt * 8);
    if (aura) {
      aura.p.copy(c.pos).setY(c.pos.y + 1.2);
      aura.k = S.phase === 3 ? 1.8 : f.mode === 'tell' ? 1.4 : f.cloaked ? 0 : 0.6;
    }
    if (dot) {
      dot.visible = f.mode === 'tell' || S.phase === 3;
      dot.position.copy(c.p[J.head]).setY(c.p[J.head].y + 0.15);
    }

    // Stunned state (open for Execution)
    if (f.mode === 'stun') {
      c.shock = true;
      if (f.mt <= 0) {
        f.open = false; f.noExec = true; f.ch.victim = null; f.brace = 3.5;
        f.mode = S.phase === 3 ? 'frenzy' : 'stalk'; f.cd = 1.2;
      }
      L.settle(f, dt); c.animate(dt); return;
    }
    c.shock = f.stun > 0;
    if (f.stun > 0) { f.stun = Math.max(0, f.stun - dt * 1.4); L.settle(f, dt); c.animate(dt); return; }

    // Tell -> High-speed Claw Lunge
    if (f.mode === 'tell') {
      L.turn(c, L.toward(c, p), 14, dt);
      if (Math.random() < dt * 28) spray(c.p[J.head], { x: 0, y: 0.4, z: 0 }, 1, '#ff4066', { speed: 1.8, size: 0.035, life: 0.25 });
      if (f.mt <= 0) {
        f.mode = 'lunge'; f.mt = 0.42; f.hit = false;
        f.ldir = tA.copy(p).sub(c.pos).setY(0).normalize().clone();
        near('thrallscreech', c.pos, 1.1, 48);
      }
    } else if (f.mode === 'lunge') {
      c.vel.copy(f.ldir).multiplyScalar(T.lungeSpeed);
      if (!f.hit && dist < 1.9 && Math.abs(p.y - c.pos.y) < 1.8) {
        f.hit = true;
        if (who === P.ch) L.strike(c.pos, T.dmg[hard()], 6.5);
      }
      if (f.mt <= 0) {
        if (f.chainLeft > 0) {
          f.chainLeft--; f.mode = 'tell'; f.mt = T.tell * 0.85;
        } else if (S.phase < 3 && Math.random() < 0.55) {
          f.mode = 'leap'; f.mt = 0.65; f.perch = pickOf(PERCHES);
        } else {
          f.mode = S.phase === 3 ? 'frenzy' : 'stalk'; f.cd = S.phase === 3 ? 1.1 : 1.8;
        }
      }
    } else if (f.mode === 'leap') {
      // Leap smoothly to catwalk perch or back down to floor
      const goal = f.perch || pickOf(FLOOR_PTS);
      tA.set(goal[0], goal[1], goal[2]);
      c.pos.lerp(tA, Math.min(1, dt * 6));
      L.turn(c, L.toward(c, p), 10, dt);
      if (f.mt <= 0 || c.pos.distanceTo(tA) < 0.9) {
        c.pos.copy(tA);
        f.mode = 'perch'; f.mt = rand(1.4, 2.4); f.cd = 0.8;
      }
      c.animate(dt); return;
    } else if (f.mode === 'perch') {
      L.turn(c, L.toward(c, p), 8, dt);
      if (f.mt <= 0) {
        // Drop down onto floor near player for ambush lunge
        const dropX = clamp(p.x + rand(-4, 4), CONSERVATORY.x0 + 2, CONSERVATORY.x1 - 2);
        const dropZ = clamp(p.z + rand(-4, 4), CONSERVATORY.z1 + 2, CONSERVATORY.z0 - 2);
        c.pos.set(dropX, groundAt(dropX, dropZ, 6), dropZ);
        ring(c.pos, 1.8, '#e33b68');
        near('land', c.pos, 1.0, 42);
        f.mode = 'tell'; f.mt = T.tell; f.chainLeft = S.phase === 2 ? 1 : 0;
      }
      c.animate(dt); return;
    } else {
      // Stalk (Phase 1-2) or Frenzy (Phase 3)
      const sp = S.phase === 3 ? T.frenzySpeed : T.stalkSpeed;
      L.go(f, p, sp, dt, 1.6);
      if (c.vel.lengthSq() > 0.1) L.turn(c, Math.atan2(-c.vel.x, -c.vel.z), 10, dt);
      if (dist < 8.5 && Math.abs(p.y - c.pos.y) < 1.8 && f.cd <= 0 && L.sees(c, who)) {
        f.mode = 'tell'; f.mt = S.phase === 3 ? T.tell * 0.8 : T.tell;
        f.chainLeft = S.phase >= 2 ? 1 : 0;
      } else if (S.phase < 3 && f.cd <= -2.2) {
        f.mode = 'leap'; f.mt = 0.65; f.perch = pickOf(PERCHES);
      }
    }
    // Keep inside conservatory bounds
    c.pos.x = clamp(c.pos.x, CONSERVATORY.x0 + 0.8, CONSERVATORY.x1 - 0.8);
    c.pos.z = clamp(c.pos.z, CONSERVATORY.z1 + 0.8, CONSERVATORY.z0 - 0.8);
    L.settle(f, dt); c.animate(dt);
  }

  S.start = () => {
    S.clear(); S.over = false; podsBroken = false;
    spawnBoss({ x: -14, y: 5, z: -53 }, T.hp[hard()]);
    enterPhase(1, false);
  };
  S.snap = () => ({ phase: S.phase, hp: f ? Math.round(f.hp) : 0, over: S.over, podsBroken });
  S.load = s => {
    S.clear(); S.over = !!s?.over; podsBroken = !!s?.podsBroken;
    if (S.over || !s?.phase) return;
    spawnBoss({ x: -14, y: 5, z: -53 }, s.hp || T.hp[hard()]);
    enterPhase(s.phase, true);
  };
  S.step = () => {};
  S.bar = () => !f || S.over || f.dead ? null : {
    name: 'Subject 0 — The Canopy', hp: f.hp, maxHp: f.maxHp, shield: 0,
    stun: f.open ? clamp(f.mt / f.mT, 0, 1) : clamp(f.reel / T.stunAt, 0, 1), open: f.open,
  };
  S.hint = () => {
    if (!f || f.dead || S.over) return null;
    if (f.open) return ['Subject 0 is staggered — press Click beside it to execute', 'Subject 0 is staggered — press {r} beside it to execute', 'Subject 0 is staggered — tap Execute'];
    if (f.cloaked) return ['Subject 0 is cloaked — flip the UV switches, shoot skylights, or fire a UV flare', 'Subject 0 is cloaked — flip the UV switches, shoot skylights, or fire a UV flare', 'Subject 0 is cloaked — use UV switches or a flare'];
    return null;
  };
  S.clear = () => {
    if (aura) { const i = dyn.indexOf(aura); if (i >= 0) dyn.splice(i, 1); aura = null; }
    if (dot) { dot.removeFromParent(); dot = null; }
    for (const m of ownMats) m.dispose(); ownMats = [];
    S.phase = 0; S.foe = f = null;
  };
  return S;
}
