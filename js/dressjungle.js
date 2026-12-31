// Tropical foliage, colonial mansion interiors, Halo orchid conservatory, cenote lab and helipad dressing for Mission 3: Monsoon.
import * as THREE from 'three';

// Stealth fern beds: [x, y, z, rx, rz] — crouching inside cuts mercenary detection distance to 45%
export const FOLIAGE = [
  [-15, 0, 17.5, 3.2, 2.0], [14, 0, 17.5, 3.2, 2.0], [-10, 0, 7.5, 2.6, 2.0], [11, 0, 7.5, 2.6, 2.0],
  [-18, 5, -5, 3.2, 2.4], [14, 5, -7, 3.2, 2.4], [-18, 5, -24, 3.2, 2.4], [16, 5, -24, 3.0, 2.2],
  [-7, 5, -27, 2.4, 1.7], [7, 5, -27, 2.4, 1.7],
];

// Conductive standing-water puddles active in Act 2 (Monsoon): [x, y, z, r]
export const PUDDLES = [
  [0, 5, -16, 8.2],      // overflowing infinity pool
  [-12, 5, -25, 4.5],    // west garden terrace puddle
  [12, 5, -25, 4.5],     // east garden terrace puddle
  [8, 5, -38, 4.2],      // flooded foyer threshold
  [-14, 5, -47, 5.2],    // rain-drenched conservatory center under broken skylights
  [1, 15, -83, 4.4],     // helipad west puddle
  [13, 15, -84, 4.4],    // helipad east puddle
  [7, 15, -95, 4.6],     // helipad north puddle
];

// Breakable glass skylight panels above the Conservatory (y = 14.3): [x0, z0, x1, z1]
export const SKYLIGHTS = [
  [-21, -43, -15, -38], [-13, -43, -7, -38],
  [-21, -50, -15, -45], [-13, -50, -7, -45],
  [-21, -56, -15, -52], [-13, -56, -7, -52],
];

// Manual UV floodlight switches inside the Conservatory: [x, y, z, lightX, lightZ, yaw]
export const UV_SWITCHES = [
  [-21.34, 5, -47, -18, -47, -Math.PI / 2],
  [-6.66, 5, -47, -10, -47, Math.PI / 2],
];

// Destructible floodlight towers on the Helipad: [x, y, z]
export const FLOODLIGHTS = [[-6.8, 15, -81], [20.8, 15, -81]];

export function dressJungle(k, f, refs, { at, glows }) {
  const { S, solid, deco, glow, floor, sign, cylMesh, can, pane, station, pk, sheet, scene } = k;
  const TEAK = '#4d3020', TEAK2 = '#3a2216', CREAM = '#ddd3bd', STONE = '#847e70', STONE2 = '#6a6558';
  const GOLD = '#c8a05a', IRON = '#243232', IRON2 = '#354948', ORCHID = '#e83d70', TERRA = '#8a4129', DARK = '#21272a', STEEL = '#7e8a92';
  const F_Y = [0, 5, 10, 15];
  let curLevel = 0;
  const on = i => { curLevel = i; at(i); };
  const light = (x, z, w, d, c, p = 1.0) => glows.push({ x, z, w, d, c, n: curLevel, p });

  // Shared Lambert materials for organic curved foliage & stalactites (automatically patched by moodLevel!)
  const mat = c => new THREE.MeshLambertMaterial({ color: c });
  const BARK1 = mat('#5c432e'), BARK2 = mat('#4b3524'), COCONUT = mat('#3c291b');
  const LEAF_M = [mat('#1c4c2a'), mat('#286336'), mat('#397c43'), mat('#4c8f4b')];
  const ORCHID_LEAF = [mat('#1b5234'), mat('#266b43')];
  const STAL_M = mat('#3a4a49');

  // Shared geometries for foliage (lightweight & fast)
  const trunkG = new THREE.CylinderGeometry(0.85, 1.08, 1, 8);
  const frondSegG = new THREE.BoxGeometry(1, 0.06, 1);
  const leafBladeG = new THREE.BoxGeometry(0.24, 0.035, 1);
  const coneG = new THREE.ConeGeometry(1, 1, 7);

  // ---- Zero-flicker architectural column (stacked plinth -> shaft -> capital) ----
  function col(x, z, r, h, c, trim = GOLD, wall = true) {
    const b = Math.min(0.28, h * 0.14), t = Math.min(0.26, h * 0.14);
    deco(x - r - 0.07, 0, z - r - 0.07, x + r + 0.07, b, z + r + 0.07, trim);
    deco(x - r, b, z - r, x + r, h - t, z + r, c);
    deco(x - r - 0.07, h - t, z - r - 0.07, x + r + 0.07, h, z + r + 0.07, trim);
    solid(x - r, 0, z - r, x + r, h, z + r, wall ? { wall: true } : undefined);
  }

  // ---- Sculpted stepped limestone TPS crouch cover (1.08 m high, zero overlap) ----
  function ruinCover(x, z, w, d, h = 1.08, planter = false) {
    const baseH = 0.16, capH = 0.12;
    deco(x - w - 0.05, 0, z - d - 0.05, x + w + 0.05, baseH, z + d + 0.05, STONE2);
    deco(x - w, baseH, z - d, x + w, h - capH, z + d, STONE);
    deco(x - w - 0.06, h - capH, z - d - 0.06, x + w + 0.06, h, z + d + 0.06, CREAM);
    solid(x - w - 0.04, 0, z - d - 0.04, x + w + 0.04, h, z + d + 0.04);
    if (planter) {
      // Decorative tropical rosette perched on the stone plinth
      const g = new THREE.Group();
      g.position.set(x, F_Y[curLevel] + h, z);
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3 + (x + z) * 0.2;
        const m = new THREE.Mesh(leafBladeG, LEAF_M[i % 3]);
        m.scale.set(0.95, 1, 0.72);
        m.position.set(Math.cos(a) * 0.24, 0.18, Math.sin(a) * 0.24);
        m.rotation.set(0, -a + Math.PI / 2, 0);
        m.rotateX(-0.55);
        m.castShadow = m.receiveShadow = true;
        g.add(m);
      }
      scene.add(g);
    }
  }

  // ---- Connected, curved organic palm tree (ZERO floating boxes!) ----
  function palm(x, z, h = 7.5, leanX = 0.45, leanZ = 0.25) {
    const y0 = F_Y[curLevel];
    const g = new THREE.Group();
    g.position.set(x, y0, z);
    const segs = 7;
    let px = 0, py = 0, pz = 0;
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs, t1 = (i + 1) / segs;
      const nx = leanX * t1 * t1, ny = h * t1, nz = leanZ * t1 * t1;
      const dx = nx - px, dy = ny - py, dz = nz - pz, len = Math.hypot(dx, dy, dz) + 0.08;
      const r = 0.27 - t0 * 0.11;
      const seg = new THREE.Mesh(trunkG, i % 2 ? BARK1 : BARK2);
      seg.scale.set(r, len, r);
      seg.position.set((px + nx) / 2, (py + ny) / 2, (pz + nz) / 2);
      seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx, dy, dz).normalize());
      seg.castShadow = seg.receiveShadow = true;
      g.add(seg);
      px = nx; py = ny; pz = nz;
    }
    // Crown heart + coconuts
    const heart = new THREE.Mesh(trunkG, LEAF_M[0]);
    heart.scale.set(0.24, 0.55, 0.24);
    heart.position.set(px, py - 0.05, pz);
    heart.castShadow = true;
    g.add(heart);
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + x;
      const nut = new THREE.Mesh(coneG, COCONUT);
      nut.scale.set(0.14, 0.24, 0.14);
      nut.position.set(px + Math.cos(a) * 0.22, py - 0.26, pz + Math.sin(a) * 0.22);
      nut.rotation.x = Math.PI;
      g.add(nut);
    }
    // 8 continuous arching multi-segment palm fronds (two tiers)
    const tiers = [
      { n: 5, pitch0: -0.42, pitch1: 0.12, pitch2: 0.65, len: 1.05, yOff: 0.12, phase: (x + z) * 0.3 },
      { n: 5, pitch0: -0.08, pitch1: 0.42, pitch2: 0.92, len: 1.15, yOff: -0.04, phase: (x + z) * 0.3 + 0.62 },
    ];
    for (const tier of tiers) {
      for (let i = 0; i < tier.n; i++) {
        const yaw = tier.phase + i * Math.PI * 2 / tier.n;
        const frond = new THREE.Group();
        frond.position.set(px, py + tier.yOff, pz);
        frond.rotation.y = yaw;
        const specs = [
          [tier.len * 0.95, 0.56, tier.pitch0, LEAF_M[0]],
          [tier.len * 0.95, 0.46, tier.pitch1, LEAF_M[1]],
          [tier.len * 0.88, 0.28, tier.pitch2, LEAF_M[2]],
        ];
        let cz = 0, cy = 0;
        for (const [l, w, pitch, lm] of specs) {
          const piece = new THREE.Mesh(frondSegG, lm);
          piece.scale.set(w, 1, l + 0.08);
          piece.position.set(0, cy - Math.sin(pitch) * l * 0.5, cz + Math.cos(pitch) * l * 0.5);
          piece.rotation.x = pitch;
          piece.castShadow = piece.receiveShadow = true;
          frond.add(piece);
          cz += Math.cos(pitch) * l;
          cy -= Math.sin(pitch) * l;
        }
        g.add(frond);
      }
    }
    scene.add(g);
    solid(x - 0.28, 0, z - 0.28, x + 0.28, Math.min(3.6, h), z + 0.28);
  }

  // ---- Lush radial tropical fern & monstera stealth beds ----
  function fernBed(x, z, rx, rz) {
    deco(x - rx, 0, z - rz, x + rx, 0.06, z + rz, '#243220');
    const y0 = F_Y[curLevel] + 0.05;
    const g = new THREE.Group();
    g.position.set(x, y0, z);
    const nx = Math.max(2, Math.round(rx * 1.25)), nz = Math.max(2, Math.round(rz * 1.25));
    let seed = Math.abs(Math.round(x * 17 + z * 31)) + 7;
    for (let ix = 0; ix < nx; ix++) for (let iz = 0; iz < nz; iz++) {
      seed = (seed * 37 + 13) % 97;
      const fx = -rx * 0.78 + (ix + 0.5) * (rx * 1.56 / nx) + ((seed % 5) - 2) * 0.1;
      const fz = -rz * 0.78 + (iz + 0.5) * (rz * 1.56 / nz) + (((seed >> 2) % 5) - 2) * 0.1;
      const rosette = new THREE.Group();
      rosette.position.set(fx, 0, fz);
      const blades = 6;
      for (let b = 0; b < blades; b++) {
        const a = b * Math.PI * 2 / blades + (seed % 7) * 0.35;
        const len = 0.78 + ((seed + b * 3) % 4) * 0.14;
        const tilt = 0.42 + (b % 2) * 0.26;
        const blade = new THREE.Mesh(leafBladeG, LEAF_M[(ix + iz + b) % LEAF_M.length]);
        blade.scale.set(1.15, 1, len);
        blade.position.set(Math.cos(a) * len * 0.36, Math.sin(tilt) * len * 0.55 + 0.14, Math.sin(a) * len * 0.36);
        blade.rotation.set(0, -a + Math.PI / 2, 0);
        blade.rotateX(-tilt);
        blade.castShadow = blade.receiveShadow = true;
        rosette.add(blade);
      }
      g.add(rosette);
    }
    scene.add(g);
  }

  // ---- Hanging jungle vines along cliff faces, retaining walls & pergolas ----
  function vines(along, p, a, b, topY, minLen = 1.2, maxLen = 3.2) {
    let q = Math.abs(Math.round(p * 11 + a * 7)) + 3;
    for (let u = a + 0.35; u < b - 0.35; u += 0.85) {
      q = (q * 29 + 11) % 73;
      if (q % 3 === 0) continue;
      const len = minLen + (q % 11) / 10 * (maxLen - minLen);
      const c = q % 2 ? '#235630' : '#2e6a3a';
      if (along) deco(p - 0.04, topY - len, u - 0.07, p + 0.04, topY, u + 0.07, c);
      else deco(u - 0.07, topY - len, p - 0.04, u + 0.07, topY, p + 0.04, c);
    }
  }

  // ---- Botanical terraced Halo orchid beds inside the Conservatory ----
  function orchidBed(x0, z0, x1, z1) {
    deco(x0 - 0.04, 0, z0 - 0.04, x1 + 0.04, 0.14, z1 + 0.04, STONE2);
    S(x0, 0.14, z0, x1, 0.64, z1, STONE);
    deco(x0 - 0.05, 0.64, z0 - 0.05, x1 + 0.05, 0.72, z1 + 0.05, CREAM);
    deco(x0 + 0.1, 0.72, z0 + 0.1, x1 - 0.1, 0.77, z1 - 0.1, '#231b18');
    solid(x0, 0, z0, x1, 0.72, z1);
    const yBase = F_Y[curLevel] + 0.77;
    const g = new THREE.Group();
    for (let z = z0 + 0.75; z < z1 - 0.55; z += 1.25) for (let x = x0 + 0.65; x < x1 - 0.55; x += 1.25) {
      // Botanical leaf rosette
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + (x + z) * 0.4;
        const leaf = new THREE.Mesh(leafBladeG, ORCHID_LEAF[i % 2]);
        leaf.scale.set(0.85, 1, 0.58);
        leaf.position.set(x + Math.cos(a) * 0.2, yBase + 0.16, z + Math.sin(a) * 0.2);
        leaf.rotation.set(0, -a + Math.PI / 2, 0);
        leaf.rotateX(-0.52);
        leaf.castShadow = true;
        g.add(leaf);
      }
      // Slender stem + glowing Halo orchid blossom
      deco(x - 0.02, 0.77, z - 0.02, x + 0.02, 1.16, z + 0.02, '#245836');
      glow(x - 0.1, 1.16, z - 0.06, x + 0.1, 1.32, z + 0.06, ORCHID);
      glow(x - 0.06, 1.20, z - 0.1, x + 0.06, 1.36, z + 0.1, '#ff6896');
    }
    scene.add(g);
  }

  // ---- Colonial mahogany bookcase with recessed back and colorful leather-bound book spines ----
  function bookcase(along, p, s, a, b, h = 2.9) {
    const q = f.on(along, p, s);
    q(0, 0.08, 0, h, a, b, TEAK2);                      // back panel
    q(0.08, 0.44, 0, h, a, a + 0.06, TEAK2);            // left cheek
    q(0.08, 0.44, 0, h, b - 0.06, b, TEAK2);            // right cheek
    q(0, 0.5, h, h + 0.1, a - 0.05, b + 0.05, TEAK);    // crown cornice
    const shelves = 5, colors = ['#8c262a', '#26543d', '#2b4363', '#b0823a', '#6b3154', '#46583b', '#b84f30'];
    let seed = Math.abs(Math.round((a + b) * 19)) + 5;
    for (let row = 0; row < shelves; row++) {
      const sy = 0.12 + row * ((h - 0.24) / shelves);
      q(0.08, 0.44, sy, sy + 0.05, a + 0.06, b - 0.06, TEAK);
      for (let u = a + 0.09; u < b - 0.18;) {
        seed = (seed * 31 + 11) % 89;
        const bw = 0.07 + (seed % 3) * 0.025, bh = 0.24 + (seed % 4) * 0.045;
        if (seed % 9 !== 0) q(0.11, 0.40, sy + 0.05, sy + 0.05 + bh, u, u + bw, colors[seed % colors.length]);
        u += bw + 0.02;
      }
    }
    const lo = Math.min(p, p - s * 0.46), hi = Math.max(p, p - s * 0.46);
    along ? solid(lo, 0, a, hi, h, b) : solid(a, 0, lo, b, h, hi);
  }

  // ---- Multi-tiered colonial brass chandelier ----
  function chandelier(x, z, y = 3.25) {
    deco(x - 0.025, y + 0.35, z - 0.025, x + 0.025, 4.58, z + 0.025, DARK);
    deco(x - 0.14, 4.46, z - 0.14, x + 0.14, 4.58, z + 0.14, GOLD);
    deco(x - 0.65, y + 0.16, z - 0.05, x + 0.65, y + 0.26, z + 0.05, GOLD);
    deco(x - 0.05, y + 0.16, z - 0.65, x + 0.05, y + 0.26, z + 0.65, GOLD);
    deco(x - 0.22, y + 0.06, z - 0.22, x + 0.22, y + 0.35, z + 0.22, GOLD);
    for (const [ox, oz] of [[-0.6, 0], [0.6, 0], [0, -0.6], [0, 0.6]]) {
      glow(x + ox - 0.08, y + 0.26, z + oz - 0.08, x + ox + 0.08, y + 0.44, z + oz + 0.08, '#ffe3ad');
    }
    glow(x - 0.16, y - 0.04, z - 0.16, x + 0.16, y + 0.06, z + 0.16, '#ffdca4');
    light(x, z, 0.9, 0.9, '#ffdca4', 1.65);
  }

  // ---- Exposed teak ceiling beams (runs along X across room spans) ----
  function beamsX(x0, x1, zs) {
    for (const z of zs) deco(x0, 4.38, z - 0.11, x1, 4.58, z + 0.11, TEAK2);
  }

  // ---- Tabletop dual tactical/lab monitor (rests cleanly ON TOP of a desk at y = topY, zero clipping!) ----
  function deskMonitor(x, z, topY, faceZ, c = '#5fe0d3') {
    deco(x - 0.14, topY, z - 0.1, x + 0.14, topY + 0.04, z + 0.1, DARK);
    deco(x - 0.04, topY + 0.04, z - 0.04, x + 0.04, topY + 0.18, z + 0.04, STEEL);
    deco(x - 0.32, topY + 0.18, z - 0.04, x + 0.32, topY + 0.56, z + 0.04, DARK);
    const za = z + faceZ * 0.04, zb = z + faceZ * 0.055;
    glow(x - 0.28, topY + 0.22, Math.min(za, zb), x + 0.28, topY + 0.52, Math.max(za, zb), '#123238');
    const zc = zb + faceZ * 0.008;
    glow(x - 0.22, topY + 0.34, Math.min(zb, zc), x + 0.22, topY + 0.39, Math.max(zb, zc), c);
  }

  // ---- Hanging limestone stalactite (high overhead in Cenote cavern) ----
  function stalactite(x, z, r, len) {
    const m = new THREE.Mesh(coneG, STAL_M);
    m.scale.set(r, len, r);
    m.position.set(x, F_Y[curLevel] + 4.58 - len / 2, z);
    m.rotation.x = Math.PI;
    m.castShadow = true;
    scene.add(m);
  }

  // ---- Zero-overlap architectural door frame (sits cleanly inside opening + outer wall casing) ----
  function doorFrame(along, p, a, b, h, c = TEAK2) {
    const put = (a0, a1, y0, y1, d0, d1) => along ? deco(p + d0, y0, a0, p + d1, y1, a1, c) : deco(a0, y0, p + d0, a1, y1, p + d1, c);
    // Inside jambs & head strictly inside [a..b, 0..h]
    put(a, a + 0.06, 0, h, -0.15, 0.15);
    put(b - 0.06, b, 0, h, -0.15, 0.15);
    put(a + 0.06, b - 0.06, h - 0.07, h, -0.15, 0.15);
    // Outer wall architrave molding cleanly outside [-0.15..0.15] wall thickness
    for (const s of [-1, 1]) {
      const d0 = s < 0 ? -0.19 : 0.15, d1 = s < 0 ? -0.15 : 0.19;
      put(a - 0.1, a + 0.06, 0, h + 0.1, d0, d1);
      put(b - 0.06, b + 0.1, 0, h + 0.1, d0, d1);
      put(a + 0.06, b - 0.06, h - 0.07, h + 0.1, d0, d1);
    }
  }

  // ---- Floor canvas helpers ----
  const checkMarble = g => { g.fillStyle = '#cbbca3'; g.fillRect(0, 0, 64, 64); g.fillRect(64, 64, 64, 64); g.strokeStyle = 'rgba(130,96,62,.35)'; g.lineWidth = 2; g.strokeRect(1, 1, 126, 126); };
  const parquet = g => { g.strokeStyle = 'rgba(42,24,14,.42)'; g.lineWidth = 2; for (let y = 0; y < 128; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke(); } };
  const travertine = g => { g.fillStyle = 'rgba(155,142,118,.16)'; g.fillRect(4, 4, 58, 58); g.fillRect(66, 66, 58, 58); };

  // ================ 0: Safe Insertion Ridge + Ravine & Creek + Cenote Sub-Lab ================
  on(0);
  // ---- Safe Insertion Ridge (y = 0, x = -11..11, z = 24..34) ----
  floor(-10.85, 24.15, 10.85, 33.85, '#2b3925', '#202c1b', 3.2);
  // Carved mossy stone canyon archway framing the z = 24 opening ([-4.2..4.2, h = 4.8], zero overlap!)
  doorFrame(false, 24, -4.2, 4.2, 4.8, STONE);
  // Sculpted Mayan stone sightline baffle (h = 2.45 m) shielding the spawn pocket from all ravine & terrace sightlines
  deco(-2.42, 0, 26.15, 2.42, 0.24, 27.45, STONE2);
  S(-2.28, 0.24, 26.28, 2.28, 2.26, 27.32, STONE, { wall: true });
  deco(-2.38, 2.26, 26.18, 2.38, 2.48, 27.42, CREAM);
  deco(-1.6, 0.72, 27.32, 1.6, 1.92, 27.38, STONE2);
  solid(-2.42, 0, 26.15, 2.42, 2.48, 27.45, { wall: true });
  // Warm stone archway lanterns flanking the safe exit into the ravine
  for (const x of [-4.6, 4.6]) {
    deco(x - 0.16, 0, 24.3, x + 0.16, 1.05, 24.62, STONE);
    glow(x - 0.1, 1.05, 24.36, x + 0.1, 1.32, 24.56, '#ffcf86');
    deco(x - 0.18, 1.32, 24.28, x + 0.18, 1.42, 24.64, STONE2);
  }
  // West insertion staging drop-case & warm field beacon
  S(-6.8, 0, 29.8, -5.2, 0.45, 31.4, STONE2);
  deco(-6.55, 0.45, 30.15, -5.45, 0.88, 31.05, '#283338');
  deco(-6.58, 0.88, 30.12, -5.42, 0.98, 31.08, '#3b484f');
  glow(-6.2, 0.98, 30.52, -5.8, 1.04, 30.68, '#5fe0d3');
  // East weathered stone supply bench & field crate
  ruinCover(6.1, 30.6, 1.0, 0.65, 0.92, false);
  f.crate(8.2, 29.6, 0.55, 0.95, '#6a6550');
  // Safe-zone palms, lush flanking ferns & flush cliff vines
  palm(-7.8, 31.2, 8.0, 0.65, -0.45);
  palm(7.8, 31.2, 8.4, -0.65, -0.45);
  fernBed(-7.6, 26.8, 2.2, 1.7);
  fernBed(7.6, 26.8, 2.2, 1.7);
  vines(true, -10.82, 25, 33, 8.2, 1.6, 3.8);
  vines(true, 10.82, 25, 33, 8.2, 1.6, 3.8);
  vines(false, 33.82, -10, 10, 8.2, 1.6, 3.6);
  pk('ammo', -4.2, 31.0);

  // ---- Ravine & Creek (y = 0, x = -26..26, z = 2..24) ----
  floor(-25.85, 2.15, 25.85, 23.85, '#303e2a', '#24311f', 3.5);
  // Jungle creek with stepped mossy banks & stepping stones
  deco(-25.85, 0.01, 11.2, 25.85, 0.06, 14.8, '#235960');
  deco(-25.85, 0.01, 10.7, -3.4, 0.14, 11.2, STONE2);
  deco(3.4, 0.01, 10.7, 25.85, 0.14, 11.2, STONE2);
  deco(-25.85, 0.01, 14.8, -3.4, 0.14, 15.3, STONE2);
  deco(3.4, 0.01, 14.8, 25.85, 0.14, 15.3, STONE2);
  for (const sx of [-14.5, -13.1, 13.5, 14.9]) deco(sx - 0.45, 0.06, 12.4, sx + 0.45, 0.13, 13.6, STONE);
  // Arched stone footbridge over creek
  S(-3.2, 0, 10.6, 3.2, 0.22, 15.4, STONE, { walk: true, step: true });
  deco(-3.36, 0.22, 10.6, -3.04, 0.72, 15.4, STONE2);
  deco(3.04, 0.22, 10.6, 3.36, 0.72, 15.4, STONE2);
  deco(-3.4, 0.72, 10.55, -3.0, 0.82, 15.45, CREAM);
  deco(3.0, 0.72, 10.55, 3.4, 0.82, 15.45, CREAM);

  // Retaining wall architectural dressing (buttresses, cornice, vines, warm lanterns, gold-framed crest)
  for (const [a, b] of [[-25.85, -22], [-19, -3], [3, 19], [22, 25.85]]) {
    deco(a, 4.32, 2.15, b, 4.58, 2.34, CREAM);
  }
  const BUTTRESSES = [-18.2, -13.5, -8.8, -4.5, 4.5, 8.8, 13.5, 18.2];
  for (const x of BUTTRESSES) {
    deco(x - 0.38, 0, 2.15, x + 0.38, 0.32, 2.48, STONE2);
    deco(x - 0.32, 0.32, 2.15, x + 0.32, 4.32, 2.42, STONE);
  }
  // Vines hung cleanly inside bays strictly between buttresses (ZERO buttress flicker or overlap!)
  for (const [a, b] of [[-25.5, -22.3], [-17.6, -14.1], [-12.9, -9.4], [-8.2, -5.1], [5.1, 8.2], [14.1, 17.6], [22.3, 25.5]]) {
    vines(false, 2.19, a, b, 4.32, 1.0, 2.6);
  }
  // Warm bronze retaining-wall sconces flanking the 3 stairs (cleanly clear of buttresses!)
  for (const x of [-22.4, -18.6, -3.55, 3.55, 18.6, 22.4]) {
    deco(x - 0.1, 2.6, 2.15, x + 0.1, 3.0, 2.3, DARK);
    glow(x - 0.08, 2.68, 2.3, x + 0.08, 2.94, 2.42, '#ffcf86');
  }
  // Estate stone crest mounted cleanly on the east retaining bay (clear of center stair!)
  deco(9.3, 2.05, 2.15, 13.0, 2.95, 2.24, GOLD);
  sign('VILLA SOLIS', 11.15, 2.5, 2.26, 3.5, 0.72, '#1f2822', GOLD, 0, false);

  // Carved Mayan-colonial mossy stone cover ruins (kept 100% clear of fern beds!)
  for (const [x, z, w, d, h] of [
    [-22.2, 20.4, 1.2, 1.1, 1.3], [-8.8, 20.2, 1.0, 0.9, 1.12],
    [8.8, 20.2, 1.0, 0.9, 1.12], [21.8, 19.6, 1.3, 1.2, 1.4],
    [-5.2, 5.4, 0.95, 0.75, 1.08], [5.4, 5.4, 0.95, 0.75, 1.08],
  ]) ruinCover(x, z, w, d, h, true);
  // Natural cliff ledges (clear of creek banks z = 10.7..15.3) & flush overhanging vines
  for (const z of [6.0, 18.8]) {
    deco(-25.85, 0, z - 1.6, -24.8, 0.75, z + 1.6, '#364532');
    deco(24.8, 0, z - 1.6, 25.85, 0.75, z + 1.6, '#364532');
  }
  vines(true, -25.82, 3, 23, 8.8, 1.8, 4.2);
  vines(true, 25.82, 3, 23, 8.8, 1.8, 4.2);
  // Connected organic palms kept well clear of cliff walls
  for (const [x, z, h, lx, lz] of [
    [-21.2, 20.4, 8.8, 0.75, -0.45], [-17.4, 9.2, 7.8, 0.5, 0.35],
    [17.6, 20.4, 8.4, -0.65, -0.4], [21.6, 13.6, 9.2, -0.75, 0.25],
    [-21.8, 4.8, 7.6, 0.65, 0.3], [21.8, 4.8, 7.8, -0.65, 0.3],
  ]) palm(x, z, h, lx, lz);
  for (const [x, y, z, rx, rz] of FOLIAGE) if (y === 0) fernBed(x, z, rx, rz);
  // Path stone lanterns guiding toward the bridge and stairs
  for (const [x, z] of [[-4.1, 15.8], [4.1, 15.8], [-4.1, 9.6], [4.1, 9.6]]) {
    deco(x - 0.17, 0, z - 0.17, x + 0.17, 0.16, z + 0.17, STONE2);
    deco(x - 0.13, 0.16, z - 0.13, x + 0.13, 1.06, z + 0.13, STONE);
    glow(x - 0.1, 1.06, z - 0.1, x + 0.1, 1.34, z + 0.1, '#ffcf86');
    deco(x - 0.17, 1.34, z - 0.17, x + 0.17, 1.44, z + 0.17, STONE2);
  }

  // ---- Cenote Sub-Lab (y = 0, x = -26..0, z = -84..-52.8) ----
  floor(-25.85, -83.85, -0.15, -52.95, '#253130', '#1b2625', 2);
  // Bioluminescent subterranean cenote pool + stone curb (100% clear of columns at x = -16.5!)
  glow(-25.6, 0.02, -82.2, -18.4, 0.09, -63.8, '#28a4a8');
  deco(-25.6, 0.09, -82.2, -24.4, 0.24, -63.8, '#2c3d3c');
  S(-18.4, 0, -82.2, -18.0, 0.44, -63.8, STONE);
  deco(-18.45, 0.44, -82.25, -17.95, 0.52, -63.75, CREAM);
  // Subterranean waterfall curtain cascading down the west cavern rock wall
  glow(-25.78, 0.09, -74.6, -25.55, 4.55, -71.4, '#5ce2e6');
  light(-21.5, -73, 3.8, 7.2, '#4eeae0', 1.6);
  // Sculpted natural cavern columns (zero overlap with pool curb, zero y- flicker!)
  for (const [x, z] of [[-16.5, -66], [-16.5, -79], [-6.5, -66], [-6.5, -79]]) {
    col(x, z, 0.52, 4.58, '#41504e', '#2c3736', true);
  }
  // Dramatic hanging limestone stalactites overhead (y = 3.2..4.58)
  for (const [x, z, r, l] of [
    [-22.5, -67, 0.42, 1.35], [-23.4, -76, 0.48, 1.45], [-20.8, -81, 0.38, 1.2],
    [-19.6, -65, 0.35, 1.1], [-11.5, -82.5, 0.36, 1.05], [-3.2, -82.2, 0.4, 1.15],
  ]) stalactite(x, z, r, l);
  // Dr. Pell's field lab desk + clean tabletop dual monitors + glowing Cure Centrifuge + bio-tanks
  f.desk(-10, -76, 1.8, '#c7d3d4');
  deskMonitor(-11.2, -76.0, 0.80, 1, '#5fe0d3');
  deskMonitor(-8.8, -76.0, 0.80, 1, '#ff7a5c');
  deco(-10.35, 0.80, -76.25, -9.65, 1.05, -75.75, '#e8eef0');
  glow(-10.2, 1.05, -76.12, -9.8, 1.25, -75.88, '#5fe0d3');
  // Secondary lab bench & supply cabinets along north wall
  f.desk(-10, -82.6, 2.2, '#b6c4c6');
  f.lockers(false, -83.8, -1, -6.5, 4, '#3d4f52');
  f.tank(-15, -73, '#46d6c2', 0.62);
  f.tank(-15, -69, '#e33b68', 0.62);
  // First Campaign Implant Station (stations[0]) framed cleanly against east wall with unclipped sign
  station(-1.1, -72, -1);
  deco(-0.22, 0.2, -73.8, -0.15, 2.8, -70.2, '#1d2d30');
  glow(-0.24, 2.74, -73.7, -0.22, 2.8, -70.3, '#5fe0d3');
  sign('IMPLANT CALIBRATION', -0.25, 2.32, -72, 2.6, 0.42, '#112226', '#5fe0d3', -Math.PI / 2, true);
  // Lab framing & crisp clinical lighting
  doorFrame(false, -62, -16, -12, 2.7, '#2d4042');
  for (const [x, z] of [[-12, -68], [-12, -76], [-5.5, -72], [-10, -80], [-14.8, -57.5]]) {
    f.lamp(x, z, 1.4, 0.14, '#d9f5f0', 1.35);
  }
  pk('med', -12.5, -78); pk('ammo', -6.5, -78);

  // ================ 1: Terraced Gardens, Mansion Ground, Glass Conservatory (y = 5) ================
  on(1);
  floor(-25.85, -31.85, 25.85, 1.85, '#cfc4ad', '#b8ac95', 2.5, travertine);

  // Infinity pool (x = -8..8, z = -20..-12) with travertine coping & glowing aqua edge strips
  deco(-8.35, 0.01, -20.35, 8.35, 0.18, -11.65, '#b6ac96');
  deco(-7.85, 0.12, -19.85, 7.85, 0.19, -12.15, '#257c86');
  glow(-7.85, 0.19, -19.85, 7.85, 0.21, -19.72, '#4ce2e8');
  glow(-7.85, 0.19, -12.28, 7.85, 0.21, -12.15, '#4ce2e8');
  // Corner pool lantern bollards
  for (const [x, z] of [[-8.6, -11.4], [8.6, -11.4], [-8.6, -20.6], [8.6, -20.6]]) {
    deco(x - 0.18, 0, z - 0.18, x + 0.18, 0.88, z + 0.18, STONE);
    glow(x - 0.12, 0.88, z - 0.12, x + 0.12, 1.12, z + 0.12, '#ffcf86');
    deco(x - 0.2, 1.12, z - 0.2, x + 0.2, 1.2, z + 0.2, GOLD);
  }

  // Fixed Colonial Stone Gazebo (-17..-11, -17..-11): columns stop cleanly under tiered hipped terracotta roof!
  S(-17.1, 0, -17.1, -10.9, 0.16, -10.9, '#b8ae99', { walk: true, step: true });
  for (const x of [-16.6, -11.4]) for (const z of [-16.6, -11.4]) {
    deco(x - 0.34, 0.16, z - 0.34, x + 0.34, 0.42, z + 0.34, GOLD);
    deco(x - 0.26, 0.42, z - 0.26, x + 0.26, 3.3, z + 0.26, CREAM);
    deco(x - 0.35, 3.3, z - 0.35, x + 0.35, 3.55, z + 0.35, GOLD);
    solid(x - 0.28, 0.16, z - 0.28, x + 0.28, 3.55, z + 0.28);
  }
  S(-17.45, 3.55, -17.45, -10.55, 3.74, -10.55, CREAM);
  deco(-17.3, 3.74, -17.3, -10.7, 4.08, -10.7, TERRA);
  deco(-16.1, 4.08, -16.1, -11.9, 4.38, -11.9, '#7a3722');
  deco(-14.7, 4.38, -14.7, -13.3, 4.58, -13.3, GOLD);
  deco(-14.03, 2.88, -14.03, -13.97, 3.55, -13.97, DARK);
  glow(-14.16, 2.66, -14.16, -13.84, 2.88, -13.84, '#ffdca4');
  f.table(-14, -14, 1.05, 0.68, TEAK, 0.92);
  glow(-14.08, 0.92, -14.08, -13.92, 1.12, -13.92, '#ffcf86');

  // Support columns underneath East Pergola Bridge (x = 22.2..25.4, z = -28..-20)
  for (const z of [-20.5, -24.0, -27.5]) {
    col(22.55, z, 0.18, 4.58, TEAK, GOLD, false);
    col(25.05, z, 0.18, 4.58, TEAK, GOLD, false);
  }

  // Colonial Mansion South Facade Dressing (pilasters, cornice, shutters, grand portal lamps & crest)
  for (const x of [-1.6, 5.05, 10.95, 15.8, 25.68]) {
    deco(x - 0.24, 0, -31.85, x + 0.24, 0.3, -31.62, STONE);
    deco(x - 0.18, 0.3, -31.85, x + 0.18, 4.36, -31.66, CREAM);
  }
  deco(-1.85, 4.36, -31.85, 25.85, 4.58, -31.6, CREAM);
  // Gold-framed VILLA SOLIS crest centered cleanly above the Grand Foyer double portal
  deco(5.9, 3.35, -31.85, 10.1, 4.1, -31.76, GOLD);
  sign('VILLA SOLIS', 8, 3.72, -31.74, 3.9, 0.58, '#232c25', GOLD, 0, false);
  // Dark teak shutters flanking mansion ground windows
  for (const x of [-0.92, 4.42, 11.16, 15.02, 16.48, 19.22, 22.9, 25.22]) {
    deco(x, 0.95, -31.85, x + 0.26, 3.45, -31.76, TEAK);
  }
  // Warm bronze entrance lanterns flanking Foyer & Library doorways
  for (const x of [5.55, 10.45, 19.72, 22.68]) {
    deco(x - 0.09, 2.55, -31.85, x + 0.09, 2.95, -31.7, DARK);
    glow(x - 0.07, 2.62, -31.7, x + 0.07, 2.88, -31.58, '#ffd38c');
  }
  // Conservatory South Facade Iron Pilasters & Emerald Glow Accents
  for (const x of [-25.5, -16.4, -11.6, -2.5]) {
    deco(x - 0.16, 0, -31.85, x + 0.16, 4.36, -31.68, IRON2);
  }
  deco(-25.85, 4.36, -31.85, -2.15, 4.58, -31.65, IRON2);

  // Garden cover planters (sculpted limestone crouch cover), fern beds, palms, explosive cans
  for (const [x, y, z, rx, rz] of FOLIAGE) if (y === 5) fernBed(x, z, rx, rz);
  for (const [x, z, h, lx, lz] of [
    [-22.2, -1.8, 7.6, 0.55, 0.25], [21.6, -1.8, 7.6, -0.55, 0.25],
    [-22.4, -27.5, 7.4, 0.5, 0.3], [-10.2, -2.8, 7.2, 0.35, 0.2], [10.2, -2.8, 7.2, -0.35, 0.2],
  ]) palm(x, z, h, lx, lz);
  for (const [x, z] of [[-9.5, -8], [9.5, -8], [-9.5, -23], [9.5, -23]]) ruinCover(x, z, 0.9, 0.48, 1.08, true);
  vines(true, -25.82, -30, 1, 4.4, 1.0, 2.6);
  vines(true, 25.82, -30, 1, 4.4, 1.0, 2.6);
  can(-11, -19); can(15, -18); can(-5, -26); can(17, -5);
  pk('ammo', -14, -12.4); pk('med', 18, -14);

  // ---- Mansion Ground Floor Interiors (y = 5, x = -2..26, z = -60..-32) ----
  // Room-specific inset flooring (zero wall overlap!)
  floor(-1.85, -45.85, 15.85, -32.15, '#e2d7c2', '#b8a88e', 1.8, checkMarble); // Grand Foyer marble
  floor(-1.85, -59.85, 15.85, -46.15, '#664129', '#492d1b', 2.0, parquet);     // Dining Hall parquet
  floor(16.15, -47.85, 25.85, -32.15, '#543522', '#3d2516', 2.0, parquet);     // Library walnut
  floor(16.15, -59.85, 25.85, -48.15, '#4c4f4d', '#3a3d3b', 1.8);              // Pantry slate
  floor(-11.85, -63.85, 4.85, -62.15, '#4c3b2f', '#382a20', 1.8);              // Rear Passage north leg
  floor(-1.85, -62.15, 4.85, -60.15, '#4c3b2f', '#382a20', 1.8);               // Rear Passage east leg

  // Zero-overlap door frames around every ground-floor mansion doorway
  doorFrame(false, -32, 6, 10, 3.0, TEAK2);
  doorFrame(false, -32, 20, 22.4, 2.8, TEAK2);
  doorFrame(false, -46, 2, 5, 2.7, TEAK2);
  doorFrame(false, -46, 12, 14.6, 2.7, TEAK2);
  doorFrame(false, -48, 18.5, 21, 2.7, TEAK2);
  doorFrame(true, 16, -42, -39.6, 2.7, TEAK2);
  doorFrame(true, 16, -55, -52.6, 2.7, TEAK2);

  // Grand Colonnade Foyer (-2..16, -46..-32)
  f.rug(3.2, -43.5, 10.6, -34.5, '#7c2428', GOLD);
  f.trim(true, -1.85, -1, -45.6, -32.4, TEAK2, true);
  f.panels(true, -1.85, -1, -45.4, -32.6, TEAK, '#5f3c26');
  f.trim(true, 15.85, 1, -39.2, -32.4, TEAK2, true);
  // Ceiling beams stop cleanly at x = 11.2 and stay clear of foyer column capitals
  beamsX(-1.8, 11.2, [-35.6, -39.2, -42.4]);
  // 4 fluted foyer columns cleanly clear of the grand staircase [11.4..14]
  for (const x of [2.4, 10.2]) for (const z of [-34.6, -43.4]) col(x, z, 0.36, 4.58, CREAM, GOLD, true);
  chandelier(8, -39, 3.25);
  f.sconce(-1.85, -36.2, -1); f.sconce(-1.85, -42.2, -1); f.sconce(15.85, -36.2, 1); f.sconce(15.85, -43.6, 1);
  // Reception console table + orchid vase + framed art on west foyer wall
  f.table(-1.1, -39, 0.55, 1.35, TEAK, 0.82);
  deco(-1.15, 0.82, -39.15, -0.85, 1.12, -38.85, CREAM);
  glow(-1.1, 1.12, -39.1, -0.9, 1.32, -38.9, ORCHID);
  f.art(true, -1.85, -1, -39, '#233b32', '#c8a05a', '#a3201c', 1.4);
  f.plant(-0.9, -33.2, '#d8ceb8'); f.plant(15.0, -33.2, '#d8ceb8');

  // Dining Hall (-2..16, -60..-46)
  f.rug(2.8, -57.5, 13.2, -49, '#26443d', GOLD);
  f.trim(true, -1.85, -1, -59.6, -46.4, TEAK2, true);
  f.panels(true, -1.85, -1, -59.4, -46.6, TEAK, '#5f3c26');
  f.trim(false, -59.85, -1, 2.4, 15.6, TEAK2, true);
  f.panels(false, -59.85, -1, 2.6, 15.4, TEAK, '#5f3c26');
  beamsX(-1.8, 15.8, [-49.5, -53.2, -56.8]);
  chandelier(8, -53, 3.25);
  f.sconce(-1.85, -50, -1); f.sconce(-1.85, -56, -1); f.sconce(15.85, -49.5, 1); f.sconce(15.85, -57.5, 1);
  // Dressed banquet table with runner, candelabra & place settings
  f.table(8, -53, 3.4, 1.05, TEAK, 0.8);
  deco(4.9, 0.80, -53.35, 11.1, 0.82, -52.65, '#ede4d2');
  for (const cx of [6.4, 9.6]) {
    deco(cx - 0.08, 0.82, -53.08, cx + 0.08, 1.04, -52.92, GOLD);
    glow(cx - 0.05, 1.04, -53.05, cx + 0.05, 1.2, -52.95, '#ffdf9e');
  }
  for (const x of [5.4, 7.2, 9.0, 10.6]) {
    f.chair(x, -51.45, false, -1, TEAK, '#7c2428');
    f.chair(x, -54.55, false, 1, TEAK, '#7c2428');
    deco(x - 0.16, 0.80, -52.28, x + 0.16, 0.83, -52.04, '#f2ede2');
    deco(x - 0.16, 0.80, -53.96, x + 0.16, 0.83, -53.72, '#f2ede2');
  }
  // North-wall sideboard buffet + grand framed portrait
  f.table(8, -59.1, 2.2, 0.48, TEAK2, 0.88);
  f.art(false, -59.85, -1, 8, '#1e362e', '#d6ae62', '#9c2420', 1.8);

  // Wood-Paneled Library (16..26, -48..-32) — Maya hides at (22.6, 5, -40) in Act 2
  f.rug(17.6, -45.6, 24.4, -34.6, '#5c2426', GOLD);
  f.trim(true, 16.15, -1, -47.6, -42.4, TEAK2, true);
  f.trim(true, 16.15, -1, -39.2, -32.4, TEAK2, true);
  beamsX(16.2, 25.8, [-36, -44]);
  beamsX(16.2, 25.38, [-40]);
  bookcase(true, 16.15, -1, -47.4, -42.6, 3.0);
  bookcase(true, 16.15, -1, -39.0, -33.0, 3.0);
  bookcase(false, -47.85, -1, 21.4, 25.4, 3.0);
  // Warm carved limestone fireplace & chimney breast facing INTO the Library (between the two east windows!)
  deco(25.02, 0, -41.7, 25.85, 0.14, -38.3, STONE2); // hearthstone base
  deco(25.22, 0.14, -41.6, 25.85, 1.35, -40.75, STONE);
  deco(25.22, 0.14, -39.25, 25.85, 1.35, -38.4, STONE);
  deco(25.22, 0.98, -40.75, 25.85, 1.35, -39.25, STONE);
  deco(25.45, 0.14, -40.75, 25.85, 0.98, -39.25, '#1d1715');
  glow(25.22, 0.14, -40.55, 25.45, 0.56, -39.45, '#ff8836'); // warm glowing embers facing -x
  deco(25.06, 1.35, -41.75, 25.85, 1.52, -38.25, CREAM); // mantel shelf
  deco(25.38, 1.52, -41.4, 25.85, 4.58, -38.6, STONE); // chimney breast to ceiling
  f.art(true, 25.38, 1, -40, '#22362d', '#d6aa5a', '#8c2220', 0.95);
  solid(25.02, 0, -41.7, 25.85, 1.52, -38.3);
  light(24.2, -40, 0.7, 1.0, '#ffa858', 1.35);
  // Reading sofa & brass floor lamp
  f.sofa(18.8, -40, 0.55, 1.55, '#6e2828', '#4d1b1b', -1);
  f.table(20.6, -40, 0.52, 0.95, TEAK, 0.52);
  f.lamp(21, -36.5, 1.4, 0.14, '#ffe2b0', 1.2);
  f.lamp(21, -43.5, 1.4, 0.14, '#ffe2b0', 1.2);

  // Pantry & Supply Gallery (16..26, -60..-48)
  f.crate(23.8, -51, 0.65, 1.1, '#6f6a55');
  f.crate(23.8, -56.4, 0.65, 1.1, '#6f6a55');
  f.table(19.6, -54, 1.4, 0.65, '#8c9699', 0.85);
  deco(19.1, 0.85, -54.2, 19.6, 1.25, -53.8, STEEL);
  f.lamp(21, -54, 1.5, 0.14, '#fff2d6', 1.15);
  f.aid(true, 25.85, 1, -54);
  pk('ammo', 20, -56.8);
  // Rear passage lighting
  f.lamp(-4, -63, 1.2, 0.12, '#ffdca4', 1.0);
  f.lamp(2, -62, 1.0, 0.12, '#ffdca4', 1.0);

  // ---- Glass Conservatory Floor (y = 5, x = -26..-2, z = -62..-32) ----
  // Split cleanly around Cenote stairwell cutout [-16..-13.6, -61.4..-53.0] — ZERO fake floor over stair!
  floor(-25.85, -52.85, -2.15, -32.15, '#2b3d37', '#1e2e29', 2.4);
  floor(-25.85, -61.85, -16.15, -52.85, '#2b3d37', '#1e2e29', 2.4);
  floor(-13.45, -61.85, -2.15, -52.85, '#2b3d37', '#1e2e29', 2.4);
  floor(-16.15, -61.85, -13.45, -61.55, '#2b3d37', '#1e2e29', 2.4);
  // Botanical Halo orchid beds (terraced limestone planters + curved radial leaves + glowing blossoms)
  orchidBed(-20.6, -42.4, -16.8, -37.2);
  orchidBed(-11.2, -42.4, -7.4, -37.2);
  orchidBed(-20.6, -54.8, -16.8, -49.6);
  orchidBed(-11.2, -54.8, -7.4, -49.6);
  // Specimen containment pods along the conservatory perimeter (Subject 0 shatters them in Phase 2)
  f.tank(-23.8, -37.5, ORCHID, 0.58);
  f.tank(-4.2, -37.5, ORCHID, 0.58);
  f.tank(-23.8, -55.5, ORCHID, 0.58);
  f.tank(-4.2, -55.5, ORCHID, 0.58);
  // Clean iron greenhouse columns supporting the upper catwalks
  for (const x of [-21.8, -6.2]) for (const z of [-36, -47, -58]) col(x, z, 0.28, 4.58, IRON, IRON2, true);
  // Botanical violet-rose grow light washes illuminating the conservatory floor
  for (const [x, z] of [[-14, -39], [-14, -47], [-14, -55]]) light(x, z, 2.6, 1.4, '#c070ff', 1.25);
  for (const [x, z] of [[-19, -40], [-9, -40], [-19, -52], [-9, -52]]) light(x, z, 1.6, 1.6, '#ff6a98', 0.9);
  // Two manual UV Floodlight switch panels on opposite conservatory walls
  refs.uvLamps = UV_SWITCHES.map(([x, y, z, lx, lz]) => {
    deco(x - 0.16, 0.9, z - 0.22, x + 0.16, 1.55, z + 0.22, '#2d373b');
    const indicator = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), new THREE.MeshBasicMaterial({ color: '#ff5a3c' }));
    indicator.position.set(x, y + 1.4, z); scene.add(indicator);
    // Overhead UV emitter housing attached cleanly to the catwalk underside/beam
    deco(lx - 0.6, 4.3, lz - 0.28, lx + 0.6, 4.56, lz + 0.28, IRON);
    glow(lx - 0.52, 4.26, lz - 0.18, lx + 0.52, 4.3, lz + 0.18, '#7a52d4');
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 3.4, 4.5, 24, 1, true),
      new THREE.MeshBasicMaterial({ color: '#8f62ff', transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    beam.position.set(lx, y + 2.25, lz); beam.visible = false; scene.add(beam);
    return { x, y, z, lx, lz, on: false, t: 0, indicator, beam };
  });
  can(-14, -44); can(-14, -50);
  pk('ammo', -24, -42); pk('med', -4, -42);

  // ================ 2: Mansion Upper Wing, War Room, Conservatory Catwalks, Watchtower (y = 10) ================
  on(2);
  // Mansion Upper Wing flooring — SPLIT CLEANLY AROUND FOYER STAIRWELL [11.4..14, -44..-35.6]!
  floor(-1.85, -31.85, 25.85, -28.15, '#c7b89f', '#ac9c83', 2.2, travertine); // Front Balcony
  floor(-1.85, -35.45, 15.85, -32.15, '#593926', '#422a1b', 2.0, parquet);
  floor(-1.85, -44.0, 11.25, -35.45, '#593926', '#422a1b', 2.0, parquet);
  floor(14.15, -44.0, 15.85, -35.45, '#593926', '#422a1b', 2.0, parquet);
  floor(-1.85, -59.85, 15.85, -44.0, '#593926', '#422a1b', 2.0, parquet);
  floor(16.15, -47.85, 25.85, -32.15, '#543522', '#3d2516', 2.0, parquet);
  floor(16.15, -59.85, 25.85, -48.15, '#4b3120', '#382316', 2.0, parquet);

  // Conservatory Upper Catwalks — ONLY ON THE 5 CATWALK STRIPS (center atrium & west stair 100% OPEN!)
  floor(-25.85, -35.85, -2.15, -28.15, '#2f3d3e', '#222d2e', 2.0);
  floor(-25.85, -61.85, -2.15, -58.15, '#2f3d3e', '#222d2e', 2.0);
  floor(-25.85, -40.85, -22.55, -35.85, '#2f3d3e', '#222d2e', 2.0);
  floor(-25.85, -58.15, -22.55, -49.55, '#2f3d3e', '#222d2e', 2.0);
  floor(-5.45, -58.15, -2.15, -35.85, '#2f3d3e', '#222d2e', 2.0);

  // Watchtower, Pergola Bridge, and Stone Viaduct flooring
  floor(19.15, -19.85, 25.85, -14.55, '#644a32', '#4c3825', 1.6);
  floor(22.35, -27.85, 25.25, -20.15, '#6a4d34', '#503926', 1.6);
  floor(5.15, -70.25, 12.85, -60.15, '#5e6562', '#494f4c', 2.0);

  // Upper Colonial Facade Dressing (pilasters, terracotta roof eaves, shutters, balcony lamps)
  for (const x of [-1.6, 5.2, 10.8, 15.8, 17.6, 21.4, 25.5]) {
    deco(x - 0.22, 0, -31.85, x + 0.22, 4.36, -31.66, CREAM);
  }
  deco(-1.85, 4.36, -31.85, 25.85, 4.58, -31.58, TERRA);
  for (const x of [-0.92, 4.42, 11.08, 15.02, 21.88, 25.02]) {
    deco(x, 0.95, -31.85, x + 0.3, 3.45, -31.76, TEAK);
  }
  for (const x of [5.55, 10.45, 17.65, 21.35]) {
    deco(x - 0.08, 2.45, -31.85, x + 0.08, 2.85, -31.72, DARK);
    glow(x - 0.06, 2.52, -31.72, x + 0.06, 2.78, -31.6, '#ffd38c');
  }

  // Watchtower canopy & timber Pergola Bridge overhead rafters + hanging vines
  for (const x of [19.35, 25.65]) for (const z of [-19.65, -14.75]) {
    deco(x - 0.13, 0, z - 0.13, x + 0.13, 3.35, z + 0.13, TEAK2);
  }
  S(18.9, 3.35, -20.2, 26.1, 3.55, -14.1, CREAM);
  deco(19.1, 3.55, -20.0, 25.9, 3.92, -14.3, TERRA);
  deco(20.4, 3.92, -18.8, 24.6, 4.2, -15.5, '#7a3722');
  // Tactical sandbag chest-wall at Watchtower front
  S(19.2, 0, -19.8, 25.6, 1.02, -19.15, '#78705b');
  deco(19.2, 1.02, -19.82, 25.6, 1.12, -19.13, '#8d846c');
  glow(22.4, 3.05, -17.2, 22.6, 3.3, -17.0, '#ffcf86');
  // Pergola overhead trellis posts & wooden cross-rafters along z = -28..-20
  for (const z of [-20.5, -24.0, -27.5]) {
    deco(22.25, 0, z - 0.1, 22.45, 3.05, z + 0.1, TEAK2);
    deco(25.15, 0, z - 0.1, 25.35, 3.05, z + 0.1, TEAK2);
  }
  deco(22.25, 3.05, -27.9, 22.45, 3.22, -20.1, TEAK);
  deco(25.15, 3.05, -27.9, 25.35, 3.22, -20.1, TEAK);
  for (let z = -27.4; z <= -20.6; z += 1.1) deco(22.15, 3.22, z - 0.08, 25.45, 3.36, z + 0.08, TEAK);
  vines(true, 22.25, -27.6, -20.4, 3.12, 0.7, 1.6);

  // Conservatory Vaulted Wrought-Iron Roof Trusses (spanning cleanly across the open atrium at y = 13.7..14.28!)
  for (const z of [-38, -44, -50, -56]) {
    deco(-25.8, 3.95, z - 0.1, -2.2, 4.18, z + 0.1, IRON2);
    deco(-25.8, 3.72, z - 0.06, -21.0, 3.95, z + 0.06, IRON);
    deco(-7.0, 3.72, z - 0.06, -2.2, 3.95, z + 0.06, IRON);
    // Overhead greenhouse grow-bar suspended from each truss
    deco(-16.2, 3.85, z - 0.08, -11.8, 3.95, z + 0.08, DARK);
    glow(-15.9, 3.80, z - 0.05, -12.1, 3.85, z + 0.05, '#c78cff');
  }
  // Upper Conservatory Perimeter Lights
  for (const [x, z] of [[-14, -34], [-14, -60], [-24, -47], [-4, -47]]) light(x, z, 1.8, 1.2, '#b494ff', 1.1);

  // Breakable Conservatory Glass Skylights (seated flush inside iron roof cutouts at local y = 4.30..4.52!)
  refs.skylights = SKYLIGHTS.map(([x0, z0, x1, z1], i) => {
    pane(x0, z0, x1, z1, 4.30, 4.52);
    return { i, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, x0, z0, x1, z1, broken: false };
  });

  // Mansion Upper Wing Door Frames, Trim, Wainscoting & Ceiling Beams
  doorFrame(false, -32, 6, 10, 2.8, TEAK2);
  doorFrame(false, -32, 18, 21, 2.8, TEAK2);
  doorFrame(false, -60, 7, 11, 2.8, TEAK2);
  doorFrame(true, 16, -41, -38.6, 2.7, TEAK2);
  doorFrame(true, 16, -55, -52.6, 2.7, TEAK2);
  f.trim(true, -1.85, -1, -59.6, -32.4, TEAK2, true);
  f.panels(true, -1.85, -1, -59.4, -32.6, TEAK, '#5f3c26');
  beamsX(-1.8, 15.8, [-36, -43, -50, -56]);
  beamsX(16.2, 25.8, [-36, -43, -51, -56.5]);

  // Master Suite & Upper Hall Furniture (-2..16, -60..-32)
  f.rug(1.2, -57.8, 7.6, -50.2, '#692428', GOLD);
  f.bed(3.5, -54, 1.18, '#7c2428', -1, TEAK);
  // Four-poster canopy posts on master bed
  for (const bx of [2.28, 4.72]) for (const bz of [-55.12, -52.88]) deco(bx - 0.04, 0.36, bz - 0.04, bx + 0.04, 2.65, bz + 0.04, TEAK2);
  deco(2.24, 2.65, -55.16, 4.76, 2.75, -52.84, TEAK2);
  f.wardrobe(true, -1.85, -1, -46, TEAK);
  f.sofa(5.2, -36.2, 1.45, 0.52, '#2f5248', '#203932', -1);
  f.table(5.2, -38.2, 0.9, 0.45, TEAK, 0.52);
  f.art(true, -1.85, -1, -54, '#243a31', '#c8a05a', '#7c2428', 1.4);
  f.art(false, -59.85, -1, 3.5, '#1e2c3a', '#d8b26a', '#526b5c', 1.5);
  chandelier(6.2, -37.2, 3.3);
  chandelier(6.2, -52.8, 3.3);
  f.sconce(15.85, -35.8, 1); f.sconce(15.85, -50.5, 1); f.sconce(-1.85, -38, -1); f.sconce(-1.85, -50, -1);

  // Upper East Study (16..26, -48..-32)
  f.rug(17.8, -45.6, 24.4, -34.8, '#2d453f', GOLD);
  f.table(21.2, -40, 1.3, 0.72, TEAK, 0.78);
  f.chair(21.2, -41.2, false, -1, TEAK, '#5c2426');
  bookcase(false, -47.85, -1, 17.4, 24.6, 2.9);
  f.lamp(21, -40, 1.4, 0.14, '#ffe2b0', 1.25);

  // Director Vance's War Room (16..26, -60..-48) — DMR Pickup at (21, 10, -52.5) + Acquisition Manifest
  f.rug(17.4, -58.6, 24.6, -49.6, '#233238', GOLD);
  f.trim(false, -59.85, -1, 16.4, 25.6, TEAK2, true);
  f.panels(false, -59.85, -1, 16.6, 25.4, TEAK, '#5f3c26');
  f.trim(false, -48.15, 1, 16.4, 25.6, TEAK2, true);
  // Central War Table with glowing holographic Villa Solis island map & dossier
  f.table(21, -54.2, 1.75, 0.92, TEAK, 0.8);
  deco(19.95, 0.80, -54.78, 22.05, 0.83, -53.62, DARK);
  glow(20.05, 0.83, -54.68, 21.95, 0.86, -53.72, '#5fe0d3');
  glow(20.75, 0.86, -54.28, 20.95, 0.96, -54.1, '#ff6848');
  glow(21.35, 0.86, -54.48, 21.55, 0.94, -54.3, '#ffd268');
  deco(22.25, 0.80, -54.45, 22.62, 0.86, -53.95, '#f2e8d0');
  // Illuminated Tactical Wall Map on north wall + gold-trimmed War Room sign
  deco(18.2, 1.25, -59.85, 23.8, 2.85, -59.74, DARK);
  glow(18.35, 1.38, -59.74, 23.65, 2.72, -59.71, '#183f47');
  for (const [mx, my, mc] of [[19.5, 2.1, '#5fe0d3'], [21.0, 2.25, '#ff5a3c'], [22.4, 1.85, '#ffd268'], [20.4, 1.7, '#5fe0d3']]) {
    glow(mx - 0.14, my - 0.1, -59.71, mx + 0.14, my + 0.1, -59.68, mc);
  }
  deco(18.7, 3.02, -59.85, 23.3, 3.62, -59.78, GOLD);
  sign('DIRECTOR VANCE — WAR ROOM', 21, 3.32, -59.75, 4.4, 0.5, '#192226', GOLD, 0, true);
  // Tactical Comms Console against north-east corner (tabletop monitors, ZERO clipping!)
  f.desk(24.4, -57.2, 0.95, '#2b353a');
  deskMonitor(24.1, -57.2, 0.80, 1, '#ff7a5c');
  deskMonitor(24.8, -57.2, 0.80, 1, '#5fe0d3');
  // Executive Weapons Locker along west War Room wall (frames the Suppressed DMR!)
  deco(16.15, 0, -51.6, 16.58, 2.2, -49.2, '#283136');
  glow(16.58, 0.35, -51.45, 16.61, 2.05, -49.35, '#3b5c66');
  for (const y of [0.7, 1.25, 1.8]) deco(16.58, y, -51.4, 16.72, y + 0.06, -49.4, STEEL);
  solid(16.15, 0, -51.6, 16.65, 2.2, -49.2);
  // Warm brass War Room illumination
  f.lamp(21, -54.2, 1.6, 0.16, '#ffe2b0', 1.45);
  f.lamp(21, -58.2, 1.2, 0.12, '#a8ece6', 0.9);
  f.sconce(16.15, -57.5, -1);
  pk('med', 24, -40); pk('ammo', 2, -40);

  // Stone Viaduct approach lanterns flanking the ascent to the Helipad
  for (const [x, z] of [[5.4, -61.8], [12.6, -61.8], [5.4, -68.8], [12.6, -68.8]]) {
    deco(x - 0.18, 0, z - 0.18, x + 0.18, 1.15, z + 0.18, STONE2);
    glow(x - 0.12, 1.15, z - 0.12, x + 0.12, 1.42, z + 0.12, '#ffcf86');
  }

  // ================ 3: Cliffside Helipad (y = 15, x = -10..24, z = -104..-70.4) ================
  on(3);
  floor(-9.85, -103.85, 23.85, -70.55, '#394247', '#2a3236', 2.8);

  // Painted Aviation Helipad 'H' Emblem + Gold Boundary Frame + Corner Chevrons centered at (7, -88)
  deco(1.4, 0.02, -94.2, 12.6, 0.045, -93.5, '#e6aa2e');
  deco(1.4, 0.02, -82.5, 12.6, 0.045, -81.8, '#e6aa2e');
  deco(1.4, 0.02, -93.5, 2.1, 0.045, -82.5, '#e6aa2e');
  deco(11.9, 0.02, -93.5, 12.6, 0.045, -82.5, '#e6aa2e');
  deco(4.4, 0.02, -91.6, 5.25, 0.05, -84.4, '#eef2f5');
  deco(8.75, 0.02, -91.6, 9.6, 0.05, -84.4, '#eef2f5');
  deco(5.25, 0.02, -88.4, 8.75, 0.05, -87.6, '#eef2f5');
  // Recessed glowing aviation approach edge lights mounted cleanly outside the gold landing square
  for (const [x, z] of [[1.0, -94.6], [7.0, -94.6], [13.0, -94.6], [1.0, -81.4], [7.0, -81.4], [13.0, -81.4], [1.0, -88], [13.0, -88]]) {
    deco(x - 0.2, 0, z - 0.2, x + 0.2, 0.12, z + 0.2, DARK);
    glow(x - 0.13, 0.12, z - 0.13, x + 0.13, 0.2, z + 0.13, '#ffba3b');
  }

  // Four Sculpted Aviation Jet-Blast Deflectors (1.26 m TPS crouch cover — preserves exact Vance cover nodes!)
  for (const [x, z] of [[-2.5, -80], [16.5, -80], [-2.5, -96], [16.5, -96]]) {
    deco(x - 2.25, 0, z - 0.52, x + 2.25, 0.24, z + 0.52, '#323a40');
    deco(x - 2.2, 0.24, z - 0.44, x + 2.2, 0.34, z + 0.44, '#d99a26'); // hazard stripe
    deco(x - 2.15, 0.34, z - 0.38, x + 2.15, 1.18, z + 0.38, '#556169');
    deco(x - 2.2, 1.18, z - 0.42, x + 2.2, 1.28, z + 0.42, '#7c8992');
    for (const rx of [-1.4, 0, 1.4]) deco(x + rx - 0.1, 0.34, z - 0.5, x + rx + 0.1, 1.16, z - 0.38, '#3c454c');
    solid(x - 2.25, 0, z - 0.5, x + 2.25, 1.28, z + 0.5);
  }

  // West Helipad Control Kiosk / Communications Shelter (-9.0..-6.1, -90.8..-85.2, tall 2.65 m cover)
  S(-9.0, 0, -90.8, -6.1, 1.1, -85.2, '#39434a');
  S(-9.0, 1.1, -90.8, -6.4, 2.55, -85.2, '#2d363c');
  deco(-9.15, 2.55, -91.0, -5.95, 2.78, -85.0, '#4d5961');
  // Observation window facing the Helipad + glowing radar console inside
  deco(-6.4, 1.1, -90.5, -6.15, 2.55, -90.35, DARK);
  deco(-6.4, 1.1, -85.65, -6.15, 2.55, -85.5, DARK);
  glow(-6.38, 1.35, -89.8, -6.34, 2.15, -86.2, '#235964');
  glow(-6.34, 1.55, -89.1, -6.31, 1.95, -87.4, '#5fe0d3');
  sheet(-6.18, 1.1, -90.35, -6.15, 2.55, -85.65);
  solid(-9.0, 0, -90.8, -6.1, 2.78, -85.2);
  // Roof radio mast & flashing red aviation obstruction beacon
  deco(-8.3, 2.78, -88.1, -8.1, 5.4, -87.9, STEEL);
  deco(-8.8, 4.4, -88.06, -7.6, 4.48, -87.94, STEEL);
  glow(-8.32, 5.4, -88.12, -8.08, 5.66, -87.88, '#ff3a30');
  sign('HELIPAD OPS', -6.08, 2.66, -88, 2.6, 0.24, '#1b2226', '#e6aa2e', Math.PI / 2, true);

  // East Aviation Cargo Container & Fuel Tanker Skid (19.9..22.8, -90.8..-85.2, tall 2.55 m cover)
  deco(19.9, 0, -90.8, 22.8, 0.18, -85.2, '#2a3136');
  S(20.0, 0.18, -90.6, 22.6, 2.45, -87.2, '#495a52');
  deco(19.95, 2.45, -90.65, 22.65, 2.56, -87.15, '#34423b');
  for (let z = -90.2; z <= -87.6; z += 0.65) deco(19.92, 0.32, z - 0.1, 20.0, 2.32, z + 0.1, '#394840');
  // Pressurized aviation fuel tank cylinders on the south half of the pallet
  cylMesh(0.45, 2.1, '#8c3b2e', 20.8, 1.25, -86.1);
  cylMesh(0.45, 2.1, '#8c3b2e', 21.9, 1.25, -86.1);
  solid(19.9, 0, -90.8, 22.8, 2.56, -85.2);

  // Perimeter corner aviation beacon stanchions
  for (const [x, z] of [[-9.1, -73.0], [23.1, -73.0], [-9.1, -103.0], [23.1, -103.0]]) {
    deco(x - 0.22, 0, z - 0.22, x + 0.22, 0.24, z + 0.22, DARK);
    deco(x - 0.12, 0.24, z - 0.12, x + 0.12, 0.72, z + 0.12, '#444f56');
    glow(x - 0.14, 0.72, z - 0.14, x + 0.14, 0.96, z + 0.14, '#ff4c36');
  }

  // Two destructible steel-truss floodlight towers (shooting glowing head disables them & triggers sparks)
  refs.floodlights = FLOODLIGHTS.map(([x, y, z], i) => {
    deco(x - 0.42, 0, z - 0.42, x + 0.42, 0.36, z + 0.42, '#353e45');
    for (const ox of [-0.24, 0.24]) for (const oz of [-0.24, 0.24]) {
      deco(x + ox - 0.05, 0.36, z + oz - 0.05, x + ox + 0.05, 4.15, z + oz + 0.05, '#2b343a');
    }
    for (const cy of [1.4, 2.6, 3.8]) deco(x - 0.28, cy, z - 0.28, x + 0.28, cy + 0.08, z + 0.28, STEEL);
    deco(x - 0.62, 4.15, z - 0.28, x + 0.62, 4.28, z + 0.28, DARK);
    solid(x - 0.38, 0, z - 0.38, x + 0.38, 4.15, z + 0.38);
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.48, 0.46), new THREE.MeshBasicMaterial({ color: '#fff3cc' }));
    head.position.set(x, y + 4.52, z); scene.add(head);
    const box = solid(x - 0.7, 4.1, z - 0.55, x + 0.7, 5.0, z + 0.55, { target: true, floodlight: i });
    return { i, x, y: y + 4.52, z, head, box, dead: false };
  });

  // Helipad Security Gate Sign & Supplies
  sign('HELIPAD ACCESS — AUTHORIZED PERSONNEL', 9, 3.22, -71.82, 4.8, 0.4, '#1b2226', '#e6aa2e', 0, true);
  can(-5, -83); can(19, -93);
  pk('med', -7.5, -75); pk('med', 21.5, -75); pk('ammo', -7.5, -100); pk('ammo', 21.5, -100);
}
