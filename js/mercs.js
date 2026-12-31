// Estate Mercenaries and Jungle Anomalies for Mission 3: Monsoon.
// Mercenaries (faction 'merc'): patrolman, heavy, sniper (green laser rifle), tech (frontal energy shield + shock-mine).
// Jungle Anomalies (faction 'anomaly'): feral (rises again unless head/blade/UV), stalker (active camouflage + pounce), spitter (crimson nectar pods + spore fog).
// In Act 2, surviving mercs and escaped jungle anomalies fight each other as well as Ivaan.
import * as THREE from 'three';
import { raycast, clearLine, groundAt } from './physics.js';
import { lambert, dyn } from './mood.js';
import { hasLook } from './body.js';
import { J, merge, at } from './character.js';
import { rule } from './tier.js';
import { hitMark, toast } from './ui.js';
import { makeLegs, softDot, beamMesh, haloEyes } from './gang.js';

const V = THREE.Vector3, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rand = (a, b) => a + Math.random() * (b - a);

export const MERCS = {
  sniper: { sweep: 0.75, lock: 1.15, hold: 0.14, dmg: 34, speed: 120, far: 48, near: 6 },
  tech: { shield: 150, mineCd: [7, 10], mineR: 2.8, mineDmg: 18, mineLife: 14 },
  stalker: { decloak: [4.5, 2.8], pounceFrom: 3.2, pounceTo: 7.4, tell: 0.45, air: 0.34, dmg: 18, rest: [1.4, 2.4] },
  spitter: { from: 4, to: 18, rest: [3.4, 5.0], wind: 1.15, cloudR: 2.8, cloudT: 6.5, dmg: 5, tick: 0.5 },
  feral: { rise: 5.5, back: 0.65, lungeFrom: 2.4, lungeTo: 5.0, tell: 0.42, dmg: 13 },
};

const LOOK_FALLBACK = {
  patrolman: ['grunt'],
  heavy: ['shot'],
  sniper: ['spotter', 'bodyguard'],
  tech: ['bouncer', 'smg'],
  feral: ['thrallm~0.32', 'thrallf~0.32', 'risen'],
  stalker: ['wisp~0.35', 'risen'],
  spitter: ['chemist~0.32', 'siren~0.32', 'prisoner'],
};
const pickLook = k => (LOOK_FALLBACK[k] || ['grunt']).find(hasLook) || 'grunt';

const TYPES = {
  patrolman: { hp: 75, gun: 'smg', speed: 3.7, dmg: 8, burst: [3, 4], gap: 0.14, rest: [1.0, 1.7], min: 6, max: 16 },
  heavy: { hp: 125, gun: 'shotgun', speed: 4.6, dmg: 7, burst: [1, 1], gap: 0.5, rest: [1.1, 1.6], min: 2.5, max: 8, n: 6, firm: true, k: 1.08 },
  sniper: { hp: 65, gun: 'marksman', speed: 3.2, dmg: 34, burst: [1, 1], gap: 1, rest: [2.4, 3.2], min: 10, max: 32, bare: true },
  tech: { hp: 100, gun: 'smg', speed: 3.5, dmg: 7, burst: [3, 5], gap: 0.12, rest: [1.1, 1.8], min: 5, max: 14, firm: true, k: 1.05 },
  feral: { hp: 85, gun: null, speed: 5.2, dmg: 13, burst: [0, 0], gap: 1, rest: [9, 9], min: 1.2, max: 3, bare: true },
  stalker: { hp: 115, gun: null, speed: 5.8, dmg: 18, burst: [0, 0], gap: 1, rest: [9, 9], min: 1.5, max: 4, bare: true, k: 1.04 },
  spitter: { hp: 95, gun: null, speed: 3.4, dmg: 10, burst: [0, 0], gap: 1, rest: [9, 9], min: 7, max: 16, bare: true },
};

const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
let assets = null;
function getAssets() {
  if (assets) return assets;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  q.addColorStop(0, 'rgba(255,255,255,.85)'); q.addColorStop(0.5, 'rgba(255,255,255,.35)'); q.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = q; g.fillRect(0, 0, 64, 64);
  return assets = {
    soft: new THREE.CanvasTexture(cv),
    shield: merge([[box(0.54, 1.04, 0.035), '#18363c', at(0, 0, 0)], [box(0.58, 0.04, 0.05), '#5fe0d3', at(0, 0.52, 0)], [box(0.58, 0.04, 0.05), '#5fe0d3', at(0, -0.52, 0)]]),
    mine: new THREE.CylinderGeometry(0.18, 0.22, 0.09, 12),
    pod: new THREE.IcosahedronGeometry(0.11, 1),
  };
}

function makeCloakMats(ch) {
  const own = [];
  const mats = Array.isArray(ch.body.material) ? ch.body.material : [ch.body.material];
  const cloned = mats.map(m => { const q = m.clone(); q.transparent = true; q.opacity = 1; own.push(q); return q; });
  ch.body.material = Array.isArray(ch.body.material) ? cloned : cloned[0];
  return own;
}

export function makeMercs(api, M) {
  const { P, G, scene, spray, near, ring, hurtFoe } = api;
  const L = makeLegs(api), K = getAssets(), tA = new V(), tB = new V(), tC = new V();
  const hard = () => rule.id === 'hard' ? 1 : 0;
  for (const k in TYPES) api.FOE[k] = { ...TYPES[k], look: pickLook(k) };

  const S = { men: [], anomalies: [], mines: [], pods: [], clouds: [], rising: [], legs: L };
  const shieldMat = lambert({ vertexColors: true, transparent: true, opacity: 0.72 });
  const podMat = new THREE.MeshBasicMaterial({ color: '#e33b68', toneMapped: false });
  const mineMat = new THREE.MeshBasicMaterial({ color: '#5fe0d3', toneMapped: false });
  const cloudMat = new THREE.SpriteMaterial({ map: K.soft, color: '#b51842', transparent: true, opacity: 0.28, depthWrite: false });
  const ownMats = [];

  // ---- Three-way target selection: mercs target nearby anomalies; anomalies target nearby mercs; both target Ivaan / Echo ----
  S.preyOf = f => {
    if (f.fooled > 0 && api.decoy?.()) return { ch: api.decoy(), foe: null };
    const myFac = f.faction;
    if (myFac) {
      let best = null, bd = 18;
      for (const o of api.foes()) {
        if (o === f || o.dead || !o.faction || o.faction === myFac || o.gone) continue;
        const d = o.ch.pos.distanceTo(f.ch.pos);
        if (d < bd && Math.abs(o.ch.pos.y - f.ch.pos.y) < 3.5 && clearLine(f.ch.p[J.head], o.ch.p[J.chest], {})) {
          bd = d; best = o;
        }
      }
      if (best && (best.ch.pos.distanceTo(f.ch.pos) < P.ch.pos.distanceTo(f.ch.pos) * 1.15 || P.hp <= 0)) {
        return { ch: best.ch, foe: best };
      }
    }
    return P.hp > 0 ? { ch: P.ch, foe: null } : null;
  };

  S.spawn = (kind, x, y, z, o = {}) => {
    const isAnom = kind === 'feral' || kind === 'stalker' || kind === 'spitter';
    api.FOE[kind].look = pickLook(kind);
    const f = api.spawn(kind, x, z, 0, null, !!o.awake, o.yaw ?? o.face ?? 0, y, o.extra);
    f.kind = kind;
    f.faction = isAnom ? 'anomaly' : 'merc';
    f.jungleAnomaly = isAnom;
    f.turned = isAnom; // uv.js automatically computes f.uv every frame!
    f.voice = isAnom ? { hurt: 'thrallhurt', die: 'thralldie', rate: kind === 'stalker' ? 1.15 : 0.95, gap: 0.9 } : { hurt: 'manhurt', die: 'mandie', rate: rand(0.92, 1.08) };
    if (o.route || o.face !== undefined) Object.assign(f, { route: o.route || [[x, y, z]], face: o.face ?? o.yaw ?? 0, ri: 0 });
    if (o.awake) api.know(f, P.ch.pos);

    if (kind === 'sniper') {
      f.beam = beamMesh('#38ff7a');
      f.dot = softDot('#48ff88', 0.16);
      f.dot.visible = false;
      scene.add(f.beam, f.dot);
      f.dir = new V(0, 0, -1);
      f.cd = rand(0.6, 1.4);
      f.brain = dt => sniperBrain(f, dt);
      f.onDeath = () => {
        if (f.beam) f.beam.visible = false;
        if (f.dot) f.dot.visible = false;
        if (o.dropDmr && !P.guns.dmr?.have) api.addItem('gun', f.ch.pos.x, groundAt(f.ch.pos.x, f.ch.pos.z, f.ch.pos.y + 0.3), f.ch.pos.z, 0, 'dmr', 16);
        else api.addItem('ammo', f.ch.pos.x, f.ch.pos.y, f.ch.pos.z, 0);
      };
    } else if (kind === 'tech') {
      f.shield = MERCS.tech.shield;
      f.shieldM = new THREE.Mesh(K.shield, shieldMat);
      f.shieldM.castShadow = true;
      scene.add(f.shieldM);
      f.mineCd = rand(...MERCS.tech.mineCd);
      f.onHurt = (dmg, head, dir, pt, src) => {
        if (f.shield > 0 && src !== 'pulse' && src !== 'blast' && src !== 'chain') {
          const fromFront = (-Math.sin(f.ch.yaw) * -dir.x - Math.cos(f.ch.yaw) * -dir.z) > 0.2;
          if (fromFront && !head) {
            f.shield = Math.max(0, f.shield - (src === 'melee' ? dmg * 1.4 : dmg));
            hitMark('block'); api.play('block');
            if (f.shield <= 0) { f.shT = 8; toast('Tech shield down'); }
            return false;
          }
        }
      };
      f.onDeath = () => { f.shieldM?.removeFromParent(); f.shieldM = null; };
    } else if (kind === 'feral') {
      haloEyes(f.ch, true);
      f.lives = o.lives ?? 1;
      f.cd = rand(0.3, 1.0);
      f.brain = dt => feralBrain(f, dt);
      f.onDeath = (dir, pt, src, head) => {
        const perm = head || src === 'melee' || src === 'execute' || (f.uv || 0) > 0.3 || f.lives <= 0;
        if (!perm) {
          S.rising.push({ x: f.ch.pos.x, y: f.ch.pos.y, z: f.ch.pos.z, t: MERCS.feral.rise, lives: f.lives - 1 });
          toast('It is getting back up — aim for the head or blade');
        }
      };
    } else if (kind === 'stalker') {
      f.cloakMats = makeCloakMats(f.ch);
      ownMats.push(...f.cloakMats);
      f.cloaked = 1;
      f.revealT = 0;
      f.cd = rand(0.5, 1.2);
      f.brain = dt => stalkerBrain(f, dt);
      f.onHurt = () => { f.cloaked = 0; f.revealT = Math.max(f.revealT, 3.0); };
      f.onDeath = () => { for (const m of f.cloakMats) m.opacity = 1; };
    } else if (kind === 'spitter') {
      haloEyes(f.ch, true);
      f.pod = new THREE.Mesh(K.pod, podMat);
      f.pod.visible = false;
      scene.add(f.pod);
      f.cd = rand(0.8, 1.8);
      f.brain = dt => spitterBrain(f, dt);
      f.onDeath = () => {
        if (f.pod) { if (f.pod.visible) spawnCloud(f.pod.position); f.pod.visible = false; }
      };
    }

    if (isAnom) S.anomalies.push(f); else S.men.push(f);
    return f;
  };

  // ---- Sniper with sweeping green laser ----
  function sniperBrain(f, dt) {
    const c = f.ch;
    if (f.state === 'calm' || f.stun > 0 || f.stag > 0 || f.actor) {
      if (f.beam) f.beam.visible = f.dot.visible = false;
      f.mode = null;
      return false;
    }
    const tgt = S.preyOf(f);
    if (!tgt) { f.beam.visible = f.dot.visible = false; return true; }
    const who = tgt.ch, p = who.pos, dist = p.distanceTo(c.pos), los = L.sees(c, who);
    f.cd -= dt; c.vel.set(0, 0, 0);
    L.turn(c, L.toward(c, p), 6, dt);
    c.aimW += (1 - c.aimW) * Math.min(1, dt * 8);
    if (los) L.aimAt(c, who.p[J.chest], dt, 8);

    if (f.mode === 'lock') {
      f.mt -= dt;
      if (!los) { f.mode = null; f.beam.visible = f.dot.visible = false; f.cd = 1.2; }
      else {
        const from = c.muzzle;
        if (f.mt > MERCS.sniper.hold) f.lockAt.copy(who.p[J.chest]);
        tA.copy(f.lockAt).sub(from);
        const len = tA.length() || 1; tA.divideScalar(len);
        const h = raycast(from, tA, Math.min(len, MERCS.sniper.far), {});
        const d = h ? h.t : Math.min(len, MERCS.sniper.far);
        f.beam.visible = true; f.beam.position.copy(from); f.beam.lookAt(tB.copy(from).add(tA));
        const pulse = f.mt < 0.35 ? 0.032 : 0.015;
        f.beam.scale.set(pulse, pulse, d);
        f.beam.material.opacity = f.mt < 0.35 ? 0.85 : 0.35;
        f.dot.visible = true; f.dot.position.copy(from).addScaledVector(tA, d - 0.05);
        if (f.mt <= 0) {
          f.beam.visible = f.dot.visible = false;
          f.mode = null; f.cd = rand(2.2, 3.4);
          L.gunshot(f, tA, 0.008, MERCS.sniper.dmg * rule.dmg.grunt, 'marksman', MERCS.sniper.speed);
        }
      }
    } else if (los && f.cd <= 0 && dist < MERCS.sniper.far) {
      f.mode = 'lock'; f.mt = MERCS.sniper.lock; f.lockAt = who.p[J.chest].clone();
      near('tick', c.pos, 0.7, 30);
    } else {
      f.beam.visible = f.dot.visible = false;
    }
    L.settle(f, dt); c.animate(dt); return true;
  }

  // ---- Feral Thrall (fast rusher that gets back up) ----
  function feralBrain(f, dt) {
    const c = f.ch;
    if (f.stun > 0 || f.stag > 0 || f.actor) {
      c.vel.set(0, 0, 0); c.shock = f.stun > 0; f.stun = Math.max(0, f.stun - dt); f.stag = Math.max(0, f.stag - dt);
      L.settle(f, dt); c.animate(dt); return true;
    }
    // UV burns them continuously
    if ((f.uv || 0) > 0.3) {
      f.uvDmg = (f.uvDmg || 0) + 28 * f.uv * dt;
      if (f.uvDmg >= 10) { hurtFoe(f, f.uvDmg, false, new V(0, 1, 0), c.p[J.chest].clone(), 'uv'); f.uvDmg = 0; }
    }
    const tgt = S.preyOf(f); if (!tgt) { c.vel.set(0, 0, 0); c.animate(dt); return true; }
    const who = tgt.ch, p = who.pos, dist = Math.hypot(p.x - c.pos.x, p.z - c.pos.z);
    f.cd -= dt; c.aimW = 0; c.alert = true;
    if (f.mode === 'tell') {
      c.vel.set(0, 0, 0); L.turn(c, L.toward(c, p), 10, dt);
      if ((f.mt -= dt) <= 0) { f.mode = 'lunge'; f.mt = 0.32; f.hit = false; tA.copy(p).sub(c.pos).setY(0).normalize(); f.ldir = tA.clone(); near('thrall', c.pos, 0.9, 34); }
    } else if (f.mode === 'lunge') {
      c.vel.copy(f.ldir).multiplyScalar(11.5);
      if (!f.hit && dist < 1.55 && Math.abs(p.y - c.pos.y) < 1.5) {
        f.hit = true;
        if (tgt.foe) hurtFoe(tgt.foe, MERCS.feral.dmg * 1.4, false, f.ldir, who.p[J.chest].clone(), 'melee');
        else if (who === P.ch) L.strike(c.pos, MERCS.feral.dmg * (hard() ? 1.5 : 1), 4.2);
      }
      if ((f.mt -= dt) <= 0) { f.mode = null; f.cd = rand(0.9, 1.5); }
    } else {
      L.go(f, p, f.d.speed, dt, 1.1);
      if (c.vel.lengthSq() > 0.1) L.turn(c, Math.atan2(-c.vel.x, -c.vel.z), 9, dt);
      if (dist < MERCS.feral.lungeTo && dist > 1.2 && Math.abs(p.y - c.pos.y) < 1.4 && f.cd <= 0 && L.sees(c, who)) {
        f.mode = 'tell'; f.mt = MERCS.feral.tell;
      }
    }
    L.settle(f, dt); c.animate(dt); return true;
  }

  // ---- Canopy Stalker (Active Camouflage + Pounce) ----
  function stalkerBrain(f, dt) {
    const c = f.ch;
    f.revealT = Math.max(0, (f.revealT || 0) - dt);
    const nearP = P.ch.pos.distanceTo(c.pos) < MERCS.stalker.decloak[hard()];
    const uvLit = (f.uv || 0) > 0.25;
    if (uvLit || nearP || f.stun > 0 || f.stag > 0 || f.mode === 'tell' || f.mode === 'lunge') f.cloaked = 0;
    else if (f.revealT <= 0) f.cloaked = 1;
    const wantOp = f.cloaked ? 0.14 : 1.0;
    for (const m of f.cloakMats) m.opacity += (wantOp - m.opacity) * Math.min(1, dt * 8);

    if (f.stun > 0 || f.stag > 0 || f.actor) {
      c.vel.set(0, 0, 0); c.shock = f.stun > 0; f.stun = Math.max(0, f.stun - dt); f.stag = Math.max(0, f.stag - dt);
      L.settle(f, dt); c.animate(dt); return true;
    }
    const tgt = S.preyOf(f); if (!tgt) { c.vel.set(0, 0, 0); c.animate(dt); return true; }
    const who = tgt.ch, p = who.pos, dist = Math.hypot(p.x - c.pos.x, p.z - c.pos.z);
    f.cd -= dt; c.aimW = 0; c.alert = true;
    if (f.mode === 'tell') {
      c.vel.set(0, 0, 0); L.turn(c, L.toward(c, p), 12, dt);
      if (Math.random() < dt * 25) spray(c.p[J.head], { x: 0, y: 0.4, z: 0 }, 1, '#e33b68', { speed: 1.4, size: 0.03, life: 0.3 });
      if ((f.mt -= dt) <= 0) { f.mode = 'lunge'; f.mt = MERCS.stalker.air; f.hit = false; f.ldir = tA.copy(p).sub(c.pos).setY(0).normalize().clone(); near('thrallscreech', c.pos, 0.9, 38); }
    } else if (f.mode === 'lunge') {
      c.vel.copy(f.ldir).multiplyScalar(13.5);
      if (!f.hit && dist < 1.6 && Math.abs(p.y - c.pos.y) < 1.6) {
        f.hit = true;
        if (tgt.foe) hurtFoe(tgt.foe, MERCS.stalker.dmg * 1.6, false, f.ldir, who.p[J.chest].clone(), 'melee');
        else if (who === P.ch) L.strike(c.pos, MERCS.stalker.dmg * (hard() ? 1.5 : 1), 5.5);
      }
      if ((f.mt -= dt) <= 0) { f.mode = null; f.cd = rand(...MERCS.stalker.rest); f.revealT = 1.6; }
    } else {
      L.go(f, p, f.d.speed, dt, 1.4);
      if (c.vel.lengthSq() > 0.1) L.turn(c, Math.atan2(-c.vel.x, -c.vel.z), 10, dt);
      if (dist < MERCS.stalker.pounceTo && dist > MERCS.stalker.pounceFrom * 0.6 && Math.abs(p.y - c.pos.y) < 1.5 && f.cd <= 0 && L.sees(c, who)) {
        f.mode = 'tell'; f.mt = MERCS.stalker.tell;
      }
    }
    L.settle(f, dt); c.animate(dt); return true;
  }

  // ---- Spore Spitter (crimson nectar pods -> toxic fog) ----
  function spitterBrain(f, dt) {
    const c = f.ch;
    if (f.stun > 0 || f.stag > 0 || f.actor) {
      if (f.pod) f.pod.visible = false;
      c.vel.set(0, 0, 0); f.stun = Math.max(0, f.stun - dt); f.stag = Math.max(0, f.stag - dt);
      L.settle(f, dt); c.animate(dt); return true;
    }
    const tgt = S.preyOf(f); if (!tgt) { c.vel.set(0, 0, 0); c.animate(dt); return true; }
    const who = tgt.ch, p = who.pos, dist = Math.hypot(p.x - c.pos.x, p.z - c.pos.z), los = L.sees(c, who);
    f.cd -= dt; c.aimW = 0; c.alert = true;
    if (f.mode === 'wind') {
      c.vel.set(0, 0, 0); L.turn(c, L.toward(c, p), 8, dt);
      f.pod.visible = true; f.pod.position.copy(c.p[J.haR]);
      if ((f.mt -= dt) <= 0) {
        f.pod.visible = false; f.mode = null; f.cd = rand(...MERCS.spitter.rest);
        const m = new THREE.Mesh(K.pod, podMat); scene.add(m);
        const start = c.p[J.haR].clone(), T = clamp(dist / 12, 0.55, 1.35);
        S.pods.push({ m, p: start, v: new V((p.x - start.x) / T, (p.y - start.y) / T + 4.9 * T, (p.z - start.z) / T), t: T + 0.4 });
        near('hiss2', c.pos, 0.8, 30);
      }
    } else {
      if (dist > 14 || !los) L.go(f, p, f.d.speed, dt, 2.5);
      else { c.vel.set(0, 0, 0); L.turn(c, L.toward(c, p), 7, dt); }
      if (los && dist >= MERCS.spitter.from && dist <= MERCS.spitter.to && f.cd <= 0) {
        f.mode = 'wind'; f.mt = MERCS.spitter.wind;
      }
    }
    L.settle(f, dt); c.animate(dt); return true;
  }

  function spawnCloud(pos) {
    const g = new THREE.Group(); g.position.copy(pos);
    for (let i = 0; i < 4; i++) {
      const s = new THREE.Sprite(cloudMat.clone());
      s.position.set(rand(-1.1, 1.1), rand(0.4, 1.3), rand(-1.1, 1.1));
      s.scale.setScalar(rand(2.4, 3.6));
      g.add(s);
    }
    scene.add(g);
    const l = { p: pos.clone().setY(pos.y + 1), r: 5, c: new THREE.Color('#e33b68'), k: 1.1 };
    dyn.push(l);
    S.clouds.push({ g, p: pos.clone(), t: MERCS.spitter.cloudT, tick: 0.25, l });
    near('hiss2', pos, 0.9, 34);
  }

  function dropMine(f) {
    const m = new THREE.Mesh(K.mine, mineMat);
    const p = f.ch.pos.clone(); p.y += 0.06; m.position.copy(p);
    scene.add(m);
    S.mines.push({ m, p, t: MERCS.tech.mineLife });
    near('beep', p, 0.6, 26);
  }

  // ---- Per-frame update for shields, mines, pods, spore clouds, rising thralls ----
  S.step = dt => {
    // Update Tech Trooper shields & shock-mines
    for (const f of S.men) {
      if (f.dead || f.kind !== 'tech') continue;
      if (f.shieldM) {
        f.shieldM.visible = f.shield > 0;
        const c = f.ch;
        f.shieldM.position.copy(c.pos).add(tA.set(-Math.sin(c.yaw) * 0.42, 1.02, -Math.cos(c.yaw) * 0.42));
        f.shieldM.rotation.y = c.yaw;
      }
      if (f.state === 'fight' && f.stun <= 0 && (f.mineCd -= dt) <= 0 && S.mines.length < 4 && f.ch.pos.distanceTo(P.ch.pos) < 16) {
        f.mineCd = rand(...MERCS.tech.mineCd);
        dropMine(f);
      }
    }
    // Shock mines
    for (let i = S.mines.length - 1; i >= 0; i--) {
      const q = S.mines[i]; q.t -= dt;
      q.m.scale.setScalar(1 + 0.12 * Math.sin(q.t * 14));
      const hitP = P.hp > 0 && P.ch.pos.distanceTo(q.p) < MERCS.tech.mineR && Math.abs(P.ch.pos.y - q.p.y) < 1.2;
      if (hitP || q.t <= 0) {
        if (hitP) {
          ring(q.p, MERCS.tech.mineR, '#7ff0e6');
          api.play('pulse', 0.65);
          L.strike(q.p, MERCS.tech.mineDmg * (hard() ? 1.5 : 1), 4.5);
        }
        q.m.removeFromParent(); S.mines.splice(i, 1);
      }
    }
    // Flying nectar pods
    for (let i = S.pods.length - 1; i >= 0; i--) {
      const q = S.pods[i]; q.t -= dt; q.v.y -= 9.8 * dt; q.p.addScaledVector(q.v, dt); q.m.position.copy(q.p);
      const g = groundAt(q.p.x, q.p.z, q.p.y + 0.2);
      if (q.p.y <= g + 0.15 || q.t <= 0) {
        q.p.y = Math.max(g + 0.1, q.p.y);
        spawnCloud(q.p);
        q.m.removeFromParent(); S.pods.splice(i, 1);
      }
    }
    // Toxic spore clouds (hurt Ivaan & mercs, heal anomalies slightly)
    for (let i = S.clouds.length - 1; i >= 0; i--) {
      const c = S.clouds[i]; c.t -= dt; c.tick -= dt;
      const k = Math.min(1, c.t * 0.6);
      c.l.k = 1.1 * k;
      for (const s of c.g.children) s.material.opacity = 0.26 * k;
      if (c.tick <= 0) {
        c.tick = MERCS.spitter.tick;
        if (P.hp > 0 && P.ch.pos.distanceTo(c.p) < MERCS.spitter.cloudR) api.hurtMe(MERCS.spitter.dmg * (hard() ? 1.4 : 1), c.p);
        for (const f of api.foes()) {
          if (f.dead || f.ch.pos.distanceTo(c.p) >= MERCS.spitter.cloudR) continue;
          if (f.jungleAnomaly) f.hp = Math.min(f.maxHp, f.hp + 4);
          else hurtFoe(f, 8, false, new V(0, 1, 0), f.ch.pos.clone().setY(f.ch.pos.y + 1), 'cloud');
        }
      }
      if (c.t <= 0) {
        const idx = dyn.indexOf(c.l); if (idx >= 0) dyn.splice(idx, 1);
        c.g.removeFromParent(); S.clouds.splice(i, 1);
      }
    }
    // Rising Feral Thralls
    for (let i = S.rising.length - 1; i >= 0; i--) {
      const r = S.rising[i]; r.t -= dt;
      if (r.t <= 0) {
        S.rising.splice(i, 1);
        const f = S.spawn('feral', r.x, r.y, r.z, { awake: true, lives: r.lives });
        f.hp = Math.round(f.maxHp * MERCS.feral.back);
        near('thrallrise', f.ch.pos, 1, 36);
      }
    }
  };

  // Called by M.doc.struck(b, end) so enemy bullets can hit opposing faction foes (three-way war!) and player shots can pop pods mid-air
  S.struck = (b, end) => {
    for (const f of api.foes()) {
      if (f.dead || f.gone || !f.faction) continue;
      // Non-player bullets from mercs can hit anomalies (avoid friendly-fire on mercs)
      if (!b.mine && f.faction === 'anomaly') {
        const h = f.ch.hitTest(b.p, end);
        if (h) {
          tC.lerpVectors(b.p, end, h.s);
          hurtFoe(f, b.dmg * 1.15, h.head, b.d, tC, 'merc');
          return true;
        }
      }
    }
    return false;
  };

  S.clear = () => {
    for (const f of [...S.men, ...S.anomalies]) {
      f.shieldM?.removeFromParent(); f.beam?.removeFromParent(); f.dot?.removeFromParent(); f.pod?.removeFromParent();
    }
    for (const m of ownMats) m.dispose(); ownMats.length = 0;
    for (const q of S.mines) q.m.removeFromParent(); S.mines.length = 0;
    for (const q of S.pods) q.m.removeFromParent(); S.pods.length = 0;
    for (const c of S.clouds) { const idx = dyn.indexOf(c.l); if (idx >= 0) dyn.splice(idx, 1); c.g.removeFromParent(); } S.clouds.length = 0;
    S.men.length = 0; S.anomalies.length = 0; S.rising.length = 0;
  };

  return S;
}
