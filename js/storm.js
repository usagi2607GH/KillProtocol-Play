// Tropical monsoon weather system for Mission 3: rain curtain, lightning flashes, thunder shot-masking, and conductive water puddles.
import * as THREE from 'three';
import { setRain } from './fx.js';
import { dyn } from './mood.js';
import { rule } from './tier.js';
import { PUDDLES } from './estate.js';

const V = THREE.Vector3, rand = (a, b) => a + Math.random() * (b - a);

export const STORM = {
  cycle: [9, 12],          // seconds between lightning flashes
  flashDur: 0.6,           // seconds of bright lightning illumination
  thunderDelay: 1.2,       // seconds between flash and rolling thunder
  thunderDur: [2.8, 2.0],  // thunder gunshot-masking window (Normal, Challenging)
  stagger: [1.5, 0.9],     // lightning stagger on exposed anomalies (Normal, Challenging)
  waterR: [10, 8],         // Pulse arc radius across a flooded puddle (Normal, Challenging)
  waterDmg: 45,            // shock damage when Pulse conducts through water
  waterStun: 3.2,          // stun duration for enemies in electrified water
};

export function makeStorm(api, M) {
  const { scene, play, near, spray, ring, foes, hurtFoe, P, G, toast } = api;
  const hard = () => rule.id === 'hard' ? 1 : 0;
  const puddles = [], bolts = [];
  let active = false, nextFlash = 4, flashT = 0, thunderWait = -1, thunderT = 0, arcs = [];
  const flashLight = { p: new V(0, 26, -45), r: 120, c: new THREE.Color('#dcecff'), k: 0 };

  // Flooded reflective puddle discs (hidden during Golden Dusk, fade in when Monsoon starts)
  const puddleG = new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2);
  for (const [x, y, z, r] of PUDDLES) {
    const mat = new THREE.MeshBasicMaterial({ color: '#46748a', transparent: true, opacity: 0, depthWrite: false, fog: true });
    const mesh = new THREE.Mesh(puddleG, mat);
    mesh.position.set(x, y + 0.035, z);
    mesh.scale.setScalar(r);
    mesh.visible = false;
    mesh.renderOrder = 1;
    scene.add(mesh);
    puddles.push({ x, y, z, r, mesh, mat, shock: 0 });
  }

  const S = {
    puddles,
    active: () => active,
    set(on) {
      active = !!on;
      M.storm = active;
      if (active) {
        setRain([[-28, 28, -106, 26, 0]], true);
        nextFlash = rand(2.5, 4.5);
        for (const p of puddles) p.mesh.visible = true;
        if (!dyn.includes(flashLight)) dyn.push(flashLight);
      } else {
        setRain(null);
        flashT = 0; thunderWait = -1; thunderT = 0; M.flash = 0; M.thunder = false;
        flashLight.k = 0;
        const idx = dyn.indexOf(flashLight); if (idx >= 0) dyn.splice(idx, 1);
        for (const p of puddles) { p.mesh.visible = false; p.mat.opacity = 0; p.shock = 0; }
      }
    },
    puddleAt(pos, extra = 0) {
      if (!active) return null;
      for (const p of puddles) {
        if (Math.abs(pos.y - p.y) < 1.3 && Math.hypot(pos.x - p.x, pos.z - p.z) <= p.r + extra) return p;
      }
      return null;
    },
    // Called by game.js pulse() when Pulse is cast; returns true if water amplified the shock
    pulse(pos) {
      const hit = S.puddleAt(pos, 1.5);
      if (!hit) return false;
      const R = Math.max(STORM.waterR[hard()], hit.r + 1.5);
      hit.shock = 1.6;
      const center = new V(hit.x, hit.y + 0.08, hit.z);
      ring(center, R, '#7ff0e6');
      ring(center, R * 0.6, '#ffffff');
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3;
        spray(new V(hit.x + Math.cos(a) * hit.r * 0.6, hit.y + 0.12, hit.z + Math.sin(a) * hit.r * 0.6), { x: 0, y: 1, z: 0 }, 8, '#7ff0e6', { speed: 4.5, life: 0.45, g: 2 });
      }
      let struck = 0;
      for (const f of foes()) {
        if (f.dead || Math.abs(f.ch.pos.y - hit.y) > 1.8) continue;
        if (Math.hypot(f.ch.pos.x - hit.x, f.ch.pos.z - hit.z) <= R) {
          struck++;
          f.state = 'fight';
          f.stun = Math.max(f.stun || 0, f.type === 'boss' || f.d?.tough ? 2.1 : STORM.waterStun);
          f.burst = 0; f.tell = 0;
          if (f.shield > 0) { f.shield = 0; f.shT = 9; }
          if (f.cloaked) { f.cloaked = 0; f.revealT = Math.max(f.revealT || 0, 4); }
          hurtFoe(f, STORM.waterDmg, false, new V(0, 1, 0), f.ch.pos.clone().setY(f.ch.pos.y + 1), 'pulse');
        }
      }
      if (struck > 0) toast('Water conducted Pulse');
      return true;
    },
    triggerFlash() {
      flashT = STORM.flashDur;
      M.flash = 1;
      thunderWait = STORM.thunderDelay;
      G.shake = Math.max(G.shake, 0.14);
      // Expose camouflaged anomalies and stagger anomalies in open rain / under broken skylights
      const stag = STORM.stagger[hard()];
      for (const f of foes()) {
        if (f.dead || !f.jungleAnomaly) continue;
        if (f.cloaked) { f.cloaked = 0; f.revealT = Math.max(f.revealT || 0, 3.2); }
        if (M.exposedToStorm?.(f.ch.pos)) {
          f.stag = Math.max(f.stag || 0, stag);
          spray(f.ch.pos.clone().setY(f.ch.pos.y + 1.1), { x: 0, y: 0.6, z: 0 }, 10, '#dcecff', { speed: 2.4, life: 0.35, g: 0 });
        }
      }
      M.onLightning?.();
    },
    step(dt) {
      if (!active) return;
      // Lightning & thunder schedule
      if ((nextFlash -= dt) <= 0) {
        nextFlash = rand(...STORM.cycle);
        S.triggerFlash();
      }
      if (flashT > 0) {
        flashT = Math.max(0, flashT - dt);
        const pulse = flashT / STORM.flashDur;
        M.flash = pulse * (0.75 + 0.25 * Math.sin(flashT * 48));
        flashLight.p.set(P.ch.pos.x, P.ch.pos.y + 18, P.ch.pos.z - 6);
        flashLight.k = 3.2 * M.flash;
      } else {
        M.flash = 0;
        flashLight.k = 0;
      }
      if (thunderWait > 0 && (thunderWait -= dt) <= 0) {
        thunderWait = -1;
        thunderT = STORM.thunderDur[hard()];
        play('thunder', 0.95, { pan: rand(-0.5, 0.5) });
        G.shake = Math.max(G.shake, 0.2);
      }
      if (thunderT > 0) thunderT = Math.max(0, thunderT - dt);
      M.thunder = thunderT > 0;

      // Animate conductive puddles (blue-white gleam so players spot them immediately; crackle when electrified)
      for (const p of puddles) {
        if (p.shock > 0) {
          p.shock = Math.max(0, p.shock - dt);
          p.mat.color.set(Math.sin(p.shock * 45) > 0 ? '#a8fff6' : '#5fe0d3');
          p.mat.opacity = 0.62;
          if (Math.random() < dt * 20) spray(new V(p.x + rand(-p.r * 0.7, p.r * 0.7), p.y + 0.1, p.z + rand(-p.r * 0.7, p.r * 0.7)), { x: 0, y: 1, z: 0 }, 1, '#a8fff6', { speed: 2.2, life: 0.25, g: 0 });
        } else {
          p.mat.color.set(M.flash > 0.1 ? '#b8dcff' : '#4a7b94');
          const want = M.flash > 0.1 ? 0.52 : 0.28;
          p.mat.opacity += (want - p.mat.opacity) * Math.min(1, dt * 4);
        }
      }
    },
    clear() {
      S.set(false);
    },
  };
  return S;
}
