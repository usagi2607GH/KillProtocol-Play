// Tropical foliage, colonial mansion interiors, Halo orchid conservatory, cenote lab and helipad dressing for Mission 3: Monsoon.
import * as THREE from 'three';

// Stealth fern beds: [x, y, z, rx, rz] — crouching inside cuts mercenary detection distance to 45%
export const FOLIAGE = [
  [-15, 0, 17, 3.2, 2.4], [14, 0, 17, 3.2, 2.4], [-10, 0, 7.5, 2.8, 2.2], [11, 0, 7.5, 2.8, 2.2],
  [-18, 5, -5, 3.4, 2.6], [14, 5, -7, 3.4, 2.6], [-18, 5, -24, 3.4, 2.6], [16, 5, -24, 3.2, 2.4],
  [-7, 5, -27, 2.6, 1.8], [7, 5, -27, 2.6, 1.8],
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
  [-24.4, 5, -47, -18, -47, -Math.PI / 2],
  [-3.6, 5, -47, -10, -47, Math.PI / 2],
];

// Destructible floodlight towers on the Helipad: [x, y, z]
export const FLOODLIGHTS = [[-6.8, 15, -81], [20.8, 15, -81]];

export function dressJungle(k, f, refs, { at, glows }) {
  const { S, solid, deco, glow, floor, sign, cylMesh, can, pane, station, pk } = k;
  const TEAK = '#4d3020', CREAM = '#d8ceb8', STONE = '#847e70', MOSS = '#39573b', LEAF1 = '#1f4d2c', LEAF2 = '#2e683b', LEAF3 = '#468247', GOLD = '#c8a05a', IRON = '#232c2c', ORCHID = '#e33b68';

  // ---- reusable jungle builders ----
  function palm(x, z, h = 7.5, leanX = 0.4, leanZ = 0.2) {
    const segs = 5;
    for (let i = 0; i < segs; i++) {
      const t = i / segs, y0 = t * h, y1 = (i + 1) / segs * h;
      const cx = x + leanX * t * t, cz = z + leanZ * t * t, r = 0.28 - t * 0.1;
      deco(cx - r, y0, cz - r, cx + r, y1, cz + r, i % 2 ? '#59422f' : '#4a3625');
    }
    solid(x - 0.3, 0, z - 0.3, x + 0.3, Math.min(3.5, h), z + 0.3);
    const tx = x + leanX, tz = z + leanZ;
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3 + (x + z) * 0.3, ca = Math.cos(a), sa = Math.sin(a);
      for (let s = 1; s <= 3; s++) {
        const d = s * 0.95, drop = s * s * 0.18, w = 0.42 - s * 0.08;
        deco(tx + ca * d - w, h - drop, tz + sa * d - w, tx + ca * d + w, h + 0.14 - drop, tz + sa * d + w, s % 2 ? LEAF1 : LEAF2);
      }
    }
  }

  function fernBed(x, z, rx, rz) {
    // Low organic soil mound + dense layered fern fronds (non-blocking soft cover so player can crouch inside)
    deco(x - rx, 0, z - rz, x + rx, 0.08, z + rz, '#253322');
    const nx = Math.max(2, Math.round(rx * 1.4)), nz = Math.max(2, Math.round(rz * 1.4));
    for (let ix = 0; ix < nx; ix++) for (let iz = 0; iz < nz; iz++) {
      const fx = x - rx * 0.8 + (ix + 0.5) * (rx * 1.6 / nx), fz = z - rz * 0.8 + (iz + 0.5) * (rz * 1.6 / nz);
      const h = 0.95 + ((ix * 7 + iz * 13) % 5) * 0.14;
      const c = [LEAF1, LEAF2, LEAF3][(ix + iz) % 3];
      deco(fx - 0.12, 0.08, fz - 0.12, fx + 0.12, h, fz + 0.12, c);
      deco(fx - 0.48, h - 0.22, fz - 0.14, fx + 0.48, h - 0.08, fz + 0.14, c);
      deco(fx - 0.14, h - 0.28, fz - 0.48, fx + 0.14, h - 0.14, fz + 0.48, LEAF2);
    }
  }

  function orchidBed(x0, z0, x1, z1) {
    S(x0, 0, z0, x1, 0.65, z1, STONE);
    deco(x0 + 0.12, 0.65, z0 + 0.12, x1 - 0.12, 0.72, z1 - 0.12, '#231d19');
    for (let z = z0 + 0.7; z < z1 - 0.5; z += 1.25) for (let x = x0 + 0.6; x < x1 - 0.5; x += 1.25) {
      deco(x - 0.22, 0.72, z - 0.22, x + 0.22, 1.15, z + 0.22, LEAF1);
      glow(x - 0.09, 1.15, z - 0.09, x + 0.09, 1.38, z + 0.09, ORCHID);
    }
  }

  // ================ 0: Ravine & Creek + Cenote Sub-Lab ================
  at(0);
  floor(-26, 2, 26, 24, '#303d2a', '#263221', 4);
  // Jungle creek running east-west across the ravine + stone footbridge
  deco(-26, 0.01, 11.2, 26, 0.05, 14.8, '#234c52');
  S(-3.2, 0, 10.6, 3.2, 0.22, 15.4, STONE, { walk: true });
  deco(-3.35, 0.22, 10.6, -3.05, 0.68, 15.4, '#6d6658');
  deco(3.05, 0.22, 10.6, 3.35, 0.68, 15.4, '#6d6658');
  // Boulders, ruins and palms lining the ravine
  for (const [x, z, w, h] of [[-23, 20, 1.6, 1.4], [-9, 19.5, 1.2, 1.1], [8.5, 20, 1.3, 1.2], [22, 19, 1.8, 1.6], [-6.5, 6, 1.1, 1.1], [6.5, 6, 1.1, 1.1]]) S(x - w, 0, z - w, x + w, h, z + w, STONE);
  for (const [x, z, h, lx, lz] of [[-22, 22, 9, 0.7, -0.5], [-18, 9, 8, 0.5, 0.4], [17, 22, 8.5, -0.6, -0.4], [23, 14, 9.5, -0.8, 0.3], [-24, 5, 7.5, 0.6, 0.2]]) palm(x, z, h, lx, lz);
  for (const [x, y, z, rx, rz] of FOLIAGE) if (y === 0) fernBed(x, z, rx, rz);
  // Subtle path lanterns guiding toward the villa stairs
  for (const [x, z] of [[-4.2, 15.6], [4.2, 15.6], [-4.2, 9.8], [4.2, 9.8]]) {
    deco(x - 0.14, 0, z - 0.14, x + 0.14, 1.1, z + 0.14, STONE);
    glow(x - 0.1, 1.1, z - 0.1, x + 0.1, 1.38, z + 0.1, '#ffcf86');
  }
  sign('VILLA SOLIS', 0, 3.6, 2.22, 4.4, 0.7, '#222b23', GOLD, 0, false);

  // ---- Cenote Sub-Lab (y = 0, x = -26..0, z = -84..-54) ----
  floor(-26, -84, 0, -54, '#293433', '#1e2827', 2);
  // Glowing subterranean cenote water basin along the west cavern wall
  glow(-25.2, 0.02, -80, -17.5, 0.08, -66, '#289da0');
  S(-17.5, 0, -80, -17.1, 0.42, -66, STONE);
  glows.push({ x: -21, z: -73, w: 3.5, d: 6, c: '#48e6dc', n: 0, p: 1.4 });
  // Natural cavern pillars
  for (const [x, z] of [[-17, -66], [-17, -79], [-7, -66], [-7, -79]]) f.pillar(x, z, '#45514e', '#2d3735', 0.55);
  // Dr. Pell's field lab benches, centrifuge, bio-tanks, monitors
  f.desk(-10, -76, 1.6, '#c7d3d4');
  f.monitor(-11.2, -76, 1, '#5fe0d3');
  f.monitor(-8.8, -76, 1, '#ff7a5c');
  f.tank(-15, -73, '#46d6c2', 0.65);
  f.tank(-15, -69, '#e33b68', 0.65);
  // Glowing Cure Centrifuge case on the main desk
  deco(-10.35, 0.8, -76.25, -9.65, 1.05, -75.75, '#e8eef0');
  glow(-10.2, 1.05, -76.12, -9.8, 1.24, -75.88, '#5fe0d3');
  // First Campaign Implant Station (stations[0])
  station(-2.4, -72, -1);
  sign('IMPLANT CALIBRATION', -2.4, 2.2, -72, 2.4, 0.42, '#132428', '#5fe0d3', -Math.PI / 2, true);
  // Lab lighting & supplies
  for (const [x, z] of [[-12, -68], [-12, -76], [-5, -72], [-14.8, -58]]) f.lamp(x, z, 1.4, 0.14, '#d9f5f0', 1.2);
  pk('med', -12.5, -78); pk('ammo', -6.5, -78);

  // ================ 1: Terraced Gardens, Mansion Ground, Conservatory (y = 5) ================
  at(1);
  // Terraced gardens limestone courtyard
  floor(-26, -32, 26, 2, '#cbc1ab', '#b5aa94', 2.5);
  // Infinity pool (x = -8..8, z = -20..-12)
  deco(-8.2, 0.01, -20.2, 8.2, 0.16, -11.8, '#aba28e');
  deco(-7.8, 0.12, -19.8, 7.8, 0.17, -12.2, '#2d7a82');
  // Stone gazebo on west garden (-17..-11, -17..-11)
  for (const x of [-16.6, -11.4]) for (const z of [-16.6, -11.4]) f.pillar(x, z, CREAM, GOLD, 0.32);
  S(-17.2, 3.6, -17.2, -10.8, 4.05, -10.8, '#8c442c');
  f.table(-14, -14, 1.1, 0.7, TEAK);
  // Garden cover planters, fern beds, palms, explosive generator cans
  for (const [x, y, z, rx, rz] of FOLIAGE) if (y === 5) fernBed(x, z, rx, rz);
  for (const [x, z] of [[-23, -2], [23, -2], [-23, -29], [23, -28], [-10, -3], [10, -3]]) palm(x, z, 7.2, x < 0 ? 0.5 : -0.5, 0.2);
  for (const [x, z] of [[-9.5, -8], [9.5, -8], [-9.5, -23], [9.5, -23]]) S(x - 0.9, 0, z - 0.5, x + 0.9, 1.05, z + 0.5, STONE);
  can(-11, -19); can(15, -18); can(-5, -26); can(17, -5);
  pk('ammo', -14, -12.4); pk('med', 18, -14);

  // ---- Mansion Ground Floor (x = -2..26, z = -60..-32) ----
  floor(-2, -60, 26, -32, '#5a3a26', '#442b1c', 2);
  f.rug(3.5, -43.5, 11.5, -34.5, '#7c292b', GOLD);
  f.rug(3, -57.5, 13, -49, '#314c45', GOLD);
  // Grand Colonnade Foyer pillars & lamps
  for (const x of [2.5, 13.5]) for (const z of [-34.5, -43.5]) f.pillar(x, z, CREAM, GOLD, 0.42);
  f.hang(8, -39, '#ffdca4', 3.4, 0.45);
  f.hang(8, -53, '#ffdca4', 3.4, 0.45);
  f.sconce(15.8, -37, 1); f.sconce(15.8, -44, 1); f.sconce(-1.8, -39, -1); f.sconce(-1.8, -53, -1);
  // Dining hall long teak table & chairs
  f.table(8, -53, 3.4, 1.1, TEAK, 0.8);
  for (const x of [5.4, 7.2, 9.0, 10.6]) { f.chair(x, -51.4, false, -1, TEAK); f.chair(x, -54.6, false, 1, TEAK); }
  f.art(false, -59.8, -1, 8, '#233b32', '#c8a05a', '#a3201c', 1.8);
  // Wood-paneled Library (x = 16..26, z = -48..-32)
  f.shelf(21, -35.5, 2.2, 2.8, 1, TEAK);
  f.shelf(21, -44.5, 2.2, 2.8, 2, TEAK);
  f.sofa(19, -40, 0.55, 1.5, '#6e2c2b', '#4f1e1d', -1);
  f.lamp(21, -40, 1.6, 0.14, '#ffe2b0', 1.1);
  // Pantry & Trophy Gallery (x = 16..26, z = -60..-48)
  f.crate(23.5, -51, 0.65, 1.1, '#6f6a55');
  f.crate(23.5, -56, 0.65, 1.1, '#6f6a55');
  f.table(19.5, -54, 1.4, 0.65, '#8c9699');
  f.lamp(21, -54, 1.4, 0.14, '#fff2d6', 1.0);
  f.aid(true, 25.8, 1, -54);
  pk('ammo', 20, -56.5);

  // ---- Glass Conservatory (x = -26..-2, z = -62..-32) ----
  floor(-26, -62, -2, -32, '#2d3f38', '#20302a', 2.5);
  // Rows of luminescent Halo orchid beds (low cover + atmospheric crimson glow)
  orchidBed(-20.6, -42.4, -16.8, -37.2);
  orchidBed(-11.2, -42.4, -7.4, -37.2);
  orchidBed(-20.6, -54.8, -16.8, -49.6);
  orchidBed(-11.2, -54.8, -7.4, -49.6);
  // Specimen containment pods along the conservatory walls (subject 0 shatters them in phase 2)
  f.tank(-23.8, -37.5, '#e33b68', 0.6);
  f.tank(-4.2, -37.5, '#e33b68', 0.6);
  f.tank(-23.8, -55.5, '#e33b68', 0.6);
  f.tank(-4.2, -55.5, '#e33b68', 0.6);
  // Conservatory iron framing columns & grow-lamps
  for (const x of [-21.5, -6.5]) for (const z of [-36, -47, -58]) f.pillar(x, z, IRON, '#3e5450', 0.3);
  for (const [x, z] of [[-14, -39], [-14, -47], [-14, -55]]) glows.push({ x, z, w: 2.2, d: 1.2, c: '#a25cff', n: 1, p: 1.0 });
  // Two UV Floodlight switch panels on opposite conservatory walls
  refs.uvLamps = UV_SWITCHES.map(([x, y, z, lx, lz]) => {
    deco(x - 0.16, 0.9, z - 0.22, x + 0.16, 1.55, z + 0.22, '#2d373b');
    const indicator = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), new THREE.MeshBasicMaterial({ color: '#ff5a3c' }));
    indicator.position.set(x, y + 1.4, z); k.scene.add(indicator);
    // Overhead UV emitter housing
    deco(lx - 0.6, 4.3, lz - 0.3, lx + 0.6, 4.55, lz + 0.3, IRON);
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 3.4, 4.5, 24, 1, true),
      new THREE.MeshBasicMaterial({ color: '#8f62ff', transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    beam.position.set(lx, y + 2.25, lz); beam.visible = false; k.scene.add(beam);
    return { x, y, z, lx, lz, on: false, t: 0, indicator, beam };
  });
  can(-14, -44); can(-14, -50);
  pk('ammo', -24, -42); pk('med', -4, -42);

  // ================ 2: Mansion Upper Wing, War Room, Watchtower (y = 10) ================
  at(2);
  floor(-2, -60, 26, -28, '#4e3322', '#392418', 2);
  floor(-26, -62, -2, -32, '#2f3a3b', '#222b2c', 2); // Conservatory catwalk grating
  floor(19, -20, 26, -14.4, '#5e4630', '#483524', 1.5); // East Watchtower platform
  // Watchtower roof canopy & sniper sandbags
  for (const x of [19.4, 25.6]) for (const z of [-19.6, -14.8]) deco(x - 0.12, 0, z - 0.12, x + 0.12, 3.4, z + 0.12, '#4a3525');
  S(19, 3.4, -20.2, 26, 3.7, -14.2, '#7d4029');
  S(19.2, 0, -19.8, 25.6, 1.0, -19.2, '#78705b');
  // Master Suite & Upper Hall furniture
  f.bed(3.5, -54, 1.15, '#7c292b', -1, TEAK);
  f.wardrobe(true, -1.8, -1, -46, TEAK);
  f.sofa(5, -36, 1.4, 0.55, '#3b594f', '#283d36', -1);
  f.lamp(6, -37, 1.6, 0.14, '#ffe2b0', 1.1);
  f.lamp(6, -53, 1.6, 0.14, '#ffe2b0', 1.1);
  // Vance's War Room (x = 16..26, z = -60..-48) — DMR + Acquisition Manifest
  f.rug(17.5, -58.5, 24.5, -50, '#2a373b', GOLD);
  f.table(21, -54, 1.6, 0.9, TEAK, 0.8);
  // Glowing tactical map + intel folder on Vance's War Room table
  glow(20.1, 0.81, -54.5, 21.9, 0.84, -53.5, '#5fe0d3');
  deco(22.2, 0.81, -54.25, 22.55, 0.86, -53.75, '#f2e8d0');
  f.monitor(25.2, -57, 1, '#ff7a5c');
  f.lamp(21, -54, 1.6, 0.14, '#ffdca4', 1.3);
  sign('DIRECTOR VANCE — WAR ROOM', 21, 3.2, -59.75, 4.4, 0.5, '#1d2428', GOLD, 0, true);
  // Upper balcony sconces & supplies
  f.sconce(15.8, -36, 1); f.sconce(15.8, -54, 1);
  pk('med', 24, -40); pk('ammo', 2, -40);

  // ---- Breakable Conservatory Glass Skylights (y = 14.3, placed at base y = 10 -> local y0 = 4.2..4.5) ----
  refs.skylights = SKYLIGHTS.map(([x0, z0, x1, z1], i) => {
    pane(x0, z0, x1, z1, 4.15, 4.42);
    const p = k.scene.children.at(-1); // pane mesh added by kit.pane
    const entry = { i, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, x0, z0, x1, z1, broken: false };
    // Mark the last added pane box so bullet hits and skylight checks know which skylight broke
    const box = k.panes ? null : null; // kit binds panes in level.js; monsoon.js matches by center/index
    return entry;
  });

  // ================ 3: Cliffside Helipad (y = 15, x = -10..24, z = -104..-70.4) ================
  at(3);
  floor(-10, -104, 24, -70.4, '#3e464a', '#2c3337', 3);
  // Painted Helipad 'H' landing emblem centered at (7, -88)
  deco(1.5, 0.02, -94, 12.5, 0.04, -93.4, '#e3a72f');
  deco(1.5, 0.02, -82.6, 12.5, 0.04, -82, '#e3a72f');
  deco(1.5, 0.02, -94, 2.1, 0.04, -82, '#e3a72f');
  deco(11.9, 0.02, -94, 12.5, 0.04, -82, '#e3a72f');
  deco(4.4, 0.02, -91.5, 5.2, 0.05, -84.5, '#f0f3f5');
  deco(8.8, 0.02, -91.5, 9.6, 0.05, -84.5, '#f0f3f5');
  deco(4.4, 0.02, -88.4, 9.6, 0.05, -87.6, '#f0f3f5');
  // Four symmetrical concrete blast shields (cover + wall-running)
  for (const [x, z, w, d, h] of [
    [-2.5, -80, 2.2, 0.45, 1.35], [16.5, -80, 2.2, 0.45, 1.35],
    [-2.5, -96, 2.2, 0.45, 1.35], [16.5, -96, 2.2, 0.45, 1.35],
    [-6.5, -88, 0.45, 2.8, 2.6], [20.5, -88, 0.45, 2.8, 2.6],
  ]) S(x - w, 0, z - d, x + w, h, z + d, '#596369');
  // Perimeter beacon lights
  for (const [x, z] of [[-9, -72], [23, -72], [-9, -103], [23, -103]]) {
    deco(x - 0.18, 0, z - 0.18, x + 0.18, 0.55, z + 0.18, '#262d32');
    glow(x - 0.14, 0.55, z - 0.14, x + 0.14, 0.78, z + 0.14, '#ff5a3c');
  }
  // Two destructible floodlight towers (shooting the glowing head disables them & triggers sparks)
  refs.floodlights = FLOODLIGHTS.map(([x, y, z], i) => {
    S(x - 0.28, 0, z - 0.28, x + 0.28, 4.4, z + 0.28, '#2c353a');
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.5), new THREE.MeshBasicMaterial({ color: '#fff2c8' }));
    head.position.set(x, y + 4.4, z); k.scene.add(head);
    const box = solid(x - 0.65, 4.0, z - 0.55, x + 0.65, 4.9, z + 0.55, { target: true, floodlight: i });
    return { i, x, y: y + 4.4, z, head, box, dead: false };
  });
  can(-5, -83); can(19, -93);
  pk('med', -7.5, -75); pk('med', 21.5, -75); pk('ammo', -7.5, -100); pk('ammo', 21.5, -100);
}
