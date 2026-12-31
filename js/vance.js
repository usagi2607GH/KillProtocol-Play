// Final Boss of Mission 3: Director Mateo Vance on the Cliffside Helipad (y = 15).
// Vance does NOT take Halo — he wears a prototype Company combat harness mirroring Ivaan's skills:
//   Phase 1 (100-65%): Burst-carbine cover dashes + his own translucent Echo decoys. Pulse in puddles strips his 250 shield & deletes decoys.
//   Phase 2 (65-30%):  Calls his circling extraction VTOL with a sweeping crimson searchlight (strafe after 1.2s / 0.8s lock) + shock-mines.
//                      Shoot the VTOL spotlight lens (or floodlight towers) to blind the gunship for 12s and stagger Vance.
//   Phase 3 (30-0%):   Implant jammer pulse every 14s (drains charge within 8m) + heavy shotgun & dash-blade rush.
import * as THREE from 'three';
import { clearLine } from './physics.js';
import { dyn } from './mood.js';
import { hasLook } from './body.js';
import { Character, J } from './character.js';
import { EXEC } from './execute.js';
import { rule } from './tier.js';
import { say, toast } from './ui.js';
import { makeLegs } from './gang.js';
import { HELIPAD } from './estate.js';

const V = THREE.Vector3, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rand = (a, b) => a + Math.random() * (b - a), pickOf = l => l[Math.floor(Math.random() * l.length)];

export const VANCE = {
  hp: [4200, 5200],
  shield: 250,
  shieldDelay: 9,
  parts: [0.65, 0.30],
  armor: [0.68, 0.64, 0.74],
  stunAt: 580,
  stunDur: 3.4,
  exec: 750,
  lockTime: [1.2, 0.8],   // VTOL searchlight lock before strafe (Normal, Challenging)
  vtolBlind: 12,          // seconds VTOL spotlight stays blinded when shot
  jamEvery: 14,           // seconds between implant jammer pulses in Phase 3
  jamR: 8,
  jamDrain: 30,
};

const POSTS = [
  [-2.5, 15, -78], [16.5, 15, -78], [-2.5, 15, -98], [16.5, 15, -98],
  [7, 15, -88], [-5, 15, -88], [19, 15, -88],
];

export function makeVance(api, M, { storm }) {
  const { G, P, scene, near, ring, spray, play } = api;
  const L = makeLegs(api), T = VANCE, tA = new V(), tB = new V();
  const hard = () => rule.id === 'hard' ? 1 : 0;
  const look = ['marsh', 'bodyguard', 'boss'].find(hasLook) || 'boss';
  api.FOE.vance = { hp: T.hp[0], look, gun: 'smg', speed: 4.8, dmg: 9, burst: [0, 0], gap: 0.1, rest: [9, 9], min: 5, max: 18, k: 1.04, tough: true, noExec: true, bare: true };

  const S = { over: false, phase: 0, foe: null, onPhase: null };
  let f = null, shieldBubble = null, decoyCh = null, decoyMat = null, decoyT = 0;
  let vtol = null, vtolCone = null, vtolPool = null, vtolLens = null, vtolLight = null, vtolAng = 0, vtolLock = 0, vtolBlindT = 0, vtolAt = new V(7, 15, -88);
  let mines = [], jamT = 10, echoCd = 8, mineCd = 6, rushCd = 4;

  // ---- Build the hovering VTOL gunship off the cliff edge ----
  function buildVtol() {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshLambertMaterial({ color: '#262f35' });
    const trimMat = new THREE.MeshLambertMaterial({ color: '#4c5a63' });
    const rotorMat = new THREE.MeshBasicMaterial({ color: '#9ab0bd', transparent: true, opacity: 0.35, side: THREE.DoubleSide });
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.5, 6.2), bodyMat);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.35, 1.6), trimMat); wing.position.set(0, 0.3, -0.2);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.3, 2.2), trimMat); tail.position.set(0, 0.5, 3.6);
    const rL = new THREE.Mesh(new THREE.CircleGeometry(1.7, 20).rotateX(-Math.PI / 2), rotorMat); rL.position.set(-3.6, 0.65, -0.2);
    const rR = rL.clone(); rR.position.x = 3.6;
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), new THREE.MeshBasicMaterial({ color: '#ff3838', toneMapped: false }));
    lens.position.set(0, -0.7, -2.5);
    g.add(hull, wing, tail, rL, rR, lens);
    g.position.set(7, 23, -112);
    g.visible = false;
    scene.add(g);
    vtol = { g, rL, rR, lens };
    vtolLens = lens;

    const coneG = new THREE.CylinderGeometry(0.25, 2.4, 1, 24, 1, true); coneG.translate(0, -0.5, 0);
    vtolCone = new THREE.Mesh(coneG, new THREE.MeshBasicMaterial({ color: '#ff3030', transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    vtolCone.visible = false; vtolCone.renderOrder = 3; scene.add(vtolCone);
    vtolPool = new THREE.Mesh(new THREE.CircleGeometry(2.4, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff3838', transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false }));
    vtolPool.visible = false; vtolPool.renderOrder = 3; scene.add(vtolPool);
    vtolLight = { p: new V(7, 15.6, -88), r: 6.5, c: new THREE.Color('#ff3030'), k: 0 };
  }
  buildVtol();

  function spawnBoss(p, hp) {
    const maxHp = T.hp[hard()];
    api.FOE.vance.hp = maxHp;
    api.FOE.vance.look = look;
    f = S.foe = api.spawn('vance', p.x, p.z, 0, null, true, 0, p.y);
    f.hp = hp ?? maxHp;
    f.maxHp = maxHp;
    f.shield = T.shield;
    f.shT = 0;
    f.faction = 'merc';
    f.voice = { hurt: 'manhurt', die: 'mandie', rate: 0.88, gap: 1.8 };
    shieldBubble = new THREE.Mesh(new THREE.IcosahedronGeometry(1.08, 2), new THREE.MeshBasicMaterial({ color: '#5fe0d3', wireframe: true, transparent: true, opacity: 0.35 }));
    f.ch.group.add(shieldBubble);
    Object.assign(f, {
      noExec: true, open: false, reel: 0, brace: 0, painT: 1e9,
      mode: 'shoot', mt: 1, mT: 1, cd: 1.2, burstLeft: 0, cool: 0,
      post: null, state: 'fight',
    });
    f.brain = dt => { mind(dt); return true; };
    f.onHurt = hurt;
    f.onDeath = () => finishBoss();
  }

  function clearDecoy() {
    if (!decoyCh) return;
    spray(decoyCh.p[J.chest], { x: 0, y: 0.3, z: 0 }, 18, '#7ff0e6', { speed: 2, life: 0.4, g: 0 });
    decoyCh.remove();
    decoyMat?.dispose();
    decoyCh = decoyMat = null; decoyT = 0;
  }

  function spawnDecoy() {
    clearDecoy();
    decoyCh = new Character(scene, look, 'smg', 1.04);
    decoyCh.pos.copy(f.ch.pos);
    decoyCh.yaw = f.ch.yaw;
    decoyCh.aimW = 1;
    decoyMat = new THREE.MeshBasicMaterial({ color: '#7ff0e6', transparent: true, opacity: 0.52, depthWrite: false });
    decoyCh.group.traverse(o => {
      if (o.isMesh) { o.material = Array.isArray(o.material) ? o.material.map(() => decoyMat) : decoyMat; o.castShadow = false; } // decoys cast no shadow!
    });
    decoyCh.animate(0.01);
    decoyT = 7.5;
    ring(f.ch.pos, 1.5, '#7ff0e6');
    near('on', f.ch.pos, 0.8, 36);
  }

  function dropMine() {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.1, 12), new THREE.MeshBasicMaterial({ color: '#ff5a3c', toneMapped: false }));
    const p = f.ch.pos.clone(); p.y += 0.06; m.position.copy(p);
    scene.add(m);
    mines.push({ m, p, t: 16 });
    near('beep', p, 0.7, 30);
  }

  function enterPhase(n, fromLoad) {
    S.phase = n;
    const maxHp = f.maxHp;
    f.floor = n < 3 ? Math.round(maxHp * T.parts[n - 1]) : 0;
    f.reel = 0; f.open = false; f.noExec = true; f.brace = 1.8;
    f.shield = T.shield;
    if (n === 1) {
      f.ch.setWeapon('smg');
      echoCd = 5;
      if (!fromLoad) say('Vance', 'Subject 41. You were never meant to leave the estate with Pell\'s work.', 4.5);
    } else if (n === 2) {
      f.ch.setWeapon('smg');
      vtol.g.visible = true;
      vtolBlindT = 0; vtolLock = 0;
      if (!dyn.includes(vtolLight)) dyn.push(vtolLight);
      mineCd = 4;
      if (!fromLoad) say('Vance', 'Gunship, lock onto the pad. Clear the deck.', 4.0);
    } else if (n === 3) {
      f.ch.setWeapon('shotgun');
      clearDecoy();
      vtolCone.visible = vtolPool.visible = false; vtolLight.k = 0;
      jamT = 6; rushCd = 3;
      if (!fromLoad) say('Vance', 'Enough games. Let\'s see how fast you run when your spine shuts down.', 4.5);
    }
    S.onPhase?.(n);
  }

  function stunBoss(dur, msg) {
    if (!f || f.dead || f.open) return;
    f.mode = 'stun'; f.mt = f.mT = dur; f.open = true; f.noExec = false;
    f.reel = 0; f.burstLeft = 0;
    f.knee = { move: EXEC.kneel, t: 0.12 };
    ring(f.ch.pos, 2.2, '#ffd27a');
    near('land', f.ch.pos, 1.1, 45);
    if (msg) toast(msg);
  }

  function hurt(dmg, head, dir, pt, src) {
    if (!f || f.dead || S.over) return false;
    if (src === 'execute') {
      const nextFloor = S.phase < 3 ? Math.round(f.maxHp * T.parts[S.phase - 1]) : 0;
      f.open = false; f.noExec = true; f.ch.victim = null; f.brace = 3.2; f.mode = 'shoot'; f.cd = 1.4;
      if (f.hp - T.exec <= 1 && S.phase === 3) return f.hp;
      f.hp = Math.max(nextFloor + 1, f.hp - T.exec);
      ring(f.ch.pos, 2.2, '#ffd27a');
      return false;
    }
    if (src === 'pulse') {
      clearDecoy();
      if (f.shield > 0) { f.shield = 0; f.shT = T.shieldDelay; play('off'); toast('Vance\'s shield shorted out'); }
    }
    const k = T.armor[S.phase - 1] * (f.open ? 1.35 : 1);
    const d = dmg * k;
    if (!f.open && f.brace <= 0 && f.shield <= 0) {
      f.reel += d * (head ? 1.5 : 1);
      if (f.reel >= T.stunAt) stunBoss(T.stunDur, 'Vance staggered — Execute!');
    }
    return d;
  }

  function finishBoss() {
    S.over = true;
    clearDecoy();
    vtolCone.visible = vtolPool.visible = false; vtolLight.k = 0;
    const idx = dyn.indexOf(vtolLight); if (idx >= 0) dyn.splice(idx, 1);
    for (const q of mines) q.m.removeFromParent(); mines.length = 0;
    G.shake = Math.max(G.shake, 0.45);
    say('Vance', 'You think... cutting the cord... sets you free?', 4.2);
  }

  function mind(dt) {
    const c = f.ch;
    if (f.dead || S.over) return;
    const who = L.prey(f) || P.ch, p = who.pos;
    const dist = Math.hypot(p.x - c.pos.x, p.z - c.pos.z);
    f.mt -= dt; f.cd -= dt; f.cool -= dt; f.brace = Math.max(0, f.brace - dt);
    c.vel.set(0, 0, 0); c.alert = true;

    // Phase check
    if (S.phase < 3 && f.hp <= f.floor + 2) { enterPhase(S.phase + 1, false); return; }

    // Shield bubble update & recharge
    if (f.shield <= 0) {
      f.shT = Math.max(0, (f.shT || 0) - dt);
      if (f.shT <= 0 && !f.open) { f.shield = T.shield; play('on', 0.6); }
    }
    if (shieldBubble) {
      shieldBubble.visible = f.shield > 0;
      shieldBubble.position.set(0, 1.12, 0);
      shieldBubble.rotation.y += dt * 1.4;
      shieldBubble.material.opacity = 0.24 + 0.12 * Math.sin(G.clock * 8);
    }

    // Stunned (open for Execution)
    if (f.mode === 'stun') {
      c.shock = true; c.aimW = 0;
      if (f.mt <= 0) { f.open = false; f.noExec = true; f.ch.victim = null; f.brace = 3.5; f.mode = 'shoot'; f.cd = 1.0; }
      L.settle(f, dt); c.animate(dt); return;
    }
    c.shock = f.stun > 0;
    if (f.stun > 0) {
      f.stun = Math.max(0, f.stun - dt * 1.5);
      // Electrified puddle stun makes him immediately executable if shield is down!
      if (f.shield <= 0 && storm.puddleAt(c.pos, 0.5) && !f.open && f.brace <= 0) stunBoss(T.stunDur, 'Shocked in water — Execute!');
      L.settle(f, dt); c.animate(dt); return;
    }

    // Phase 1: Echo Decoy & cover dashes
    if (S.phase === 1 && (echoCd -= dt) <= 0) {
      echoCd = rand(9, 13);
      spawnDecoy();
      f.post = pickOf(POSTS);
      f.mode = 'dash'; f.mt = 1.2;
    }

    // Phase 2: Shock-mines
    if (S.phase === 2 && (mineCd -= dt) <= 0 && mines.length < 3) {
      mineCd = rand(6.5, 9.5);
      dropMine();
    }

    // Phase 3: Implant Jammer Pulse & Dash-Blade Rush
    if (S.phase === 3) {
      if ((jamT -= dt) <= 0) {
        jamT = T.jamEvery;
        ring(c.pos, T.jamR, '#e3a72f');
        play('pulse', 0.9);
        G.shake = Math.max(G.shake, 0.3);
        if (P.hp > 0 && P.ch.pos.distanceTo(c.pos) < T.jamR) {
          P.charge = Math.max(0, P.charge - T.jamDrain);
          P.slow = false;
          toast('Implant jammed — charge drained!');
        }
      }
      if (f.mode !== 'rush' && (rushCd -= dt) <= 0 && dist < 14) {
        rushCd = rand(4.5, 6.5);
        f.mode = 'rush'; f.mt = 0.55; f.hit = false;
        f.ldir = tA.copy(p).sub(c.pos).setY(0).normalize().clone();
        near('blade', c.pos, 1.0, 38);
      }
    }

    // Movement & Attack Modes
    if (f.mode === 'rush') {
      c.vel.copy(f.ldir).multiplyScalar(13.5);
      L.turn(c, Math.atan2(-f.ldir.x, -f.ldir.z), 12, dt);
      c.aimW = 0;
      if (!f.hit && dist < 1.85) { f.hit = true; if (who === P.ch) L.strike(c.pos, 22 * (hard() ? 1.4 : 1), 6.5); }
      if (f.mt <= 0) { f.mode = 'shoot'; f.cd = 0.8; }
    } else if (f.mode === 'dash') {
      const g = f.post || pickOf(POSTS);
      tA.set(g[0], g[1], g[2]);
      if (L.go(f, tA, 8.2, dt, 1.2) || f.mt <= 0) f.mode = 'shoot';
      if (c.vel.lengthSq() > 0.1) L.turn(c, Math.atan2(-c.vel.x, -c.vel.z), 10, dt);
      c.aimW = 0.4;
    } else {
      const wantDist = S.phase === 3 ? 6 : 11;
      if (dist > wantDist + 3) L.go(f, p, 4.8, dt, 2);
      else if (dist < wantDist - 3) {
        tA.copy(c.pos).sub(p).setY(0).normalize();
        c.vel.copy(tA).multiplyScalar(3.6);
      }
      L.turn(c, L.toward(c, p), 9, dt);
      c.aimW += (1 - c.aimW) * Math.min(1, dt * 10);
      const los = L.sees(c, who);
      if (los) L.aimAt(c, who.p[J.chest], dt, 10);
      if (los && f.cd <= 0 && f.burstLeft <= 0) {
        f.burstLeft = S.phase === 3 ? 2 : 5;
        f.cool = 0;
        f.cd = S.phase === 3 ? rand(1.4, 2.0) : rand(1.6, 2.4);
      }
      if (f.burstLeft > 0 && f.cool <= 0) {
        f.burstLeft--;
        f.cool = S.phase === 3 ? 0.45 : 0.11;
        tA.copy(who.p[J.chest]).sub(c.muzzle).normalize();
        if (S.phase === 3) {
          for (let i = 0; i < 5; i++) L.gunshot(f, tA, 0.075, 6 * rule.dmg.shot, 'shotgun');
        } else {
          L.gunshot(f, tA, 0.032, 8 * rule.dmg.smg, 'smg');
        }
      }
    }

    c.pos.x = clamp(c.pos.x, HELIPAD.x0 + 1, HELIPAD.x1 - 1);
    c.pos.z = clamp(c.pos.z, HELIPAD.z1 + 1, HELIPAD.z0 - 1);
    L.settle(f, dt); c.animate(dt);
  }

  S.step = dt => {
    // Animate Vance's Echo decoy
    if (decoyCh) {
      decoyT -= dt;
      decoyMat.opacity = 0.48 * Math.min(1, decoyT) * (0.85 + 0.15 * Math.sin(G.clock * 28));
      L.turn(decoyCh, L.toward(decoyCh, P.ch.pos), 6, dt);
      decoyCh.animate(dt);
      if (decoyT <= 0) clearDecoy();
    }
    // Shock mines
    for (let i = mines.length - 1; i >= 0; i--) {
      const q = mines[i]; q.t -= dt;
      const hitP = P.hp > 0 && P.ch.pos.distanceTo(q.p) < 2.6 && Math.abs(P.ch.pos.y - q.p.y) < 1.3;
      if (hitP || q.t <= 0) {
        if (hitP) { ring(q.p, 2.8, '#ff5a3c'); play('pulse', 0.7); L.strike(q.p, 20 * (hard() ? 1.4 : 1), 5); }
        q.m.removeFromParent(); mines.splice(i, 1);
      }
    }
    // VTOL circling & Phase 2 searchlight
    if (vtol && vtol.g.visible) {
      vtolAng += dt * 0.45;
      vtol.rL.rotation.z += dt * 24; vtol.rR.rotation.z -= dt * 24;
      const vx = HELIPAD.cx + Math.cos(vtolAng) * 20, vz = HELIPAD.cz - 16 + Math.sin(vtolAng) * 5;
      vtol.g.position.set(vx, S.over ? 26 + dt * 4 : 22.5 + Math.sin(vtolAng * 2) * 0.6, vz);
      vtol.g.lookAt(HELIPAD.cx, 15, HELIPAD.cz);

      if (S.phase === 2 && !S.over) {
        if (vtolBlindT > 0) {
          vtolBlindT -= dt;
          vtolCone.visible = vtolPool.visible = false;
          vtolLight.k = 0;
          vtolLens.material.color.set('#303840');
        } else {
          vtolLens.material.color.set('#ff3838');
          const trackSpeed = hard() ? 5.2 : 3.8;
          tA.set(clamp(P.ch.pos.x, HELIPAD.x0 + 2, HELIPAD.x1 - 2), 15, clamp(P.ch.pos.z, HELIPAD.z1 + 2, HELIPAD.z0 - 2));
          tB.copy(tA).sub(vtolAt); const l = tB.length();
          if (l > 0.1) vtolAt.addScaledVector(tB.divideScalar(l), Math.min(l, trackSpeed * dt));
          const lensW = vtolLens.getWorldPosition(tA);
          const distToPool = lensW.distanceTo(vtolAt);
          vtolCone.visible = vtolPool.visible = true;
          vtolCone.position.copy(lensW);
          vtolCone.scale.set(1, distToPool, 1);
          vtolCone.quaternion.setFromUnitVectors(new V(0, -1, 0), tB.copy(vtolAt).sub(lensW).normalize());
          vtolPool.position.set(vtolAt.x, 15.06, vtolAt.z);
          vtolLight.p.set(vtolAt.x, 15.8, vtolAt.z); vtolLight.k = 2.0;

          if (P.hp > 0 && Math.hypot(P.ch.pos.x - vtolAt.x, P.ch.pos.z - vtolAt.z) < 2.5) {
            vtolLock += dt;
            if (vtolLock >= T.lockTime[hard()]) {
              vtolLock = 0;
              near('smg', lensW, 1.1, 60);
              G.shake = Math.max(G.shake, 0.28);
              L.strike(lensW, 16 * (hard() ? 1.5 : 1), 3.5);
            }
          } else {
            vtolLock = Math.max(0, vtolLock - dt * 1.5);
          }
        }
      }
    }
  };

  // Shooting the VTOL spotlight lens or destroying a floodlight tower blinds the VTOL & staggers Vance!
  S.blindVtol = () => {
    if (S.phase !== 2 || S.over || vtolBlindT > 0) return false;
    vtolBlindT = T.vtolBlind;
    vtolLock = 0;
    G.shake = Math.max(G.shake, 0.3);
    play('glass');
    toast('VTOL searchlight blinded — Vance exposed!');
    if (f && !f.dead) { f.shield = 0; f.shT = T.shieldDelay; f.stag = 1.6; }
    return true;
  };

  S.shotCheck = (b, end) => {
    if (S.phase === 2 && !S.over && vtolBlindT <= 0 && b.mine && vtolLens) {
      const lp = vtolLens.getWorldPosition(tA);
      const ab = tB.copy(end).sub(b.p), len = ab.length() || 1;
      const proj = clamp(lp.clone().sub(b.p).dot(ab) / (len * len), 0, 1);
      if (b.p.clone().addScaledVector(ab, proj).distanceTo(lp) < 1.35) { S.blindVtol(); return true; }
    }
    return false;
  };

  S.start = () => {
    S.clear(); S.over = false;
    spawnBoss({ x: 7, y: 15, z: -96 }, T.hp[hard()]);
    enterPhase(1, false);
  };
  S.snap = () => ({ phase: S.phase, hp: f ? Math.round(f.hp) : 0, over: S.over });
  S.load = s => {
    S.clear(); S.over = !!s?.over;
    if (S.over || !s?.phase) return;
    spawnBoss({ x: 7, y: 15, z: -96 }, s.hp || T.hp[hard()]);
    enterPhase(s.phase, true);
  };
  S.bar = () => !f || S.over || f.dead ? null : {
    name: 'Director Mateo Vance', hp: f.hp, maxHp: f.maxHp, shield: Math.round(f.shield || 0),
    stun: f.open ? clamp(f.mt / f.mT, 0, 1) : clamp(f.reel / T.stunAt, 0, 1), open: f.open,
  };
  S.hint = () => {
    if (!f || f.dead || S.over) return null;
    if (f.open) return ['Vance is staggered — press Click beside him to execute', 'Vance is staggered — press {r} beside him to execute', 'Vance is staggered — tap Execute'];
    if (S.phase === 2 && vtolBlindT <= 0) return ['Stay out of the VTOL searchlight — shoot the floodlight towers or gunship lens to blind it', 'Stay out of the VTOL searchlight — shoot the floodlight towers or gunship lens to blind it', 'Shoot the floodlights or VTOL lens to blind the searchlight'];
    if (f.shield > 0) return ['Cast Pulse (especially in puddles) to strip Vance\'s shield and decoys', 'Cast Pulse (especially in puddles) to strip Vance\'s shield and decoys', 'Use Pulse in puddles to strip Vance\'s shield'];
    return null;
  };
  S.clear = () => {
    clearDecoy();
    for (const q of mines) q.m.removeFromParent(); mines.length = 0;
    if (vtol) vtol.g.visible = false;
    if (vtolCone) vtolCone.visible = false;
    if (vtolPool) vtolPool.visible = false;
    if (vtolLight) { vtolLight.k = 0; const idx = dyn.indexOf(vtolLight); if (idx >= 0) dyn.splice(idx, 1); }
    S.phase = 0; S.foe = f = null;
  };
  return S;
}
