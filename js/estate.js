// Level 3, Monsoon: Villa Solis — a secluded modernist-colonial mansion and glass conservatory buried in a tropical jungle.
//   0 Ravine & Creek (y 0, z 2..24) + Cenote Sub-Lab (y 0, z -84..-52.8)
//   1 Terraced Gardens & Pool (y 5, z -32..2) + Mansion Ground Floor (y 5) + Glass Conservatory (y 5..14.7)
//   2 Mansion Upper Wing, War Room, Conservatory Catwalks & Watchtower (y 10) + Stone Viaduct (y 10..15)
//   3 Cliffside Helipad (y 15, z -104..-70.4)
// dressjungle.js fills in foliage, orchids, interiors and props. What happens in it is in monsoon.js.
import { furnish } from './furnish.js';
import { dressJungle, FOLIAGE, PUDDLES, SKYLIGHTS, UV_SWITCHES, FLOODLIGHTS } from './dressjungle.js';

export const id = 'estate';
export const F = [0, 5, 10, 15], ROOF = 20, X = 26, H = 4.6;
export const silenced = true;
export const rain = null; // dusk starts dry; storm.js activates heavy monsoon rain in Act 2
export const shut = ['consFront', 'consBack', 'consTop', 'lab', 'viaduct', 'helipad'];
export const rooms = [{ id: 'estate', z0: 35, z1: -105, x: X, enemies: [] }];
export const cp = [{ room: 0, x: 0, z: 30.6, y: 0, yaw: 0, stay: true }];
// Floor plates provide the walkable ground; everywhere else is a fall into the void.
export const world = { layers: F, over: -0.05, ground: () => -60, grid: [-30, -106, 120, 292] };
export const site = { x0: -28, z0: -105, w: 224, d: 300, n: 4, range: [-27, 27, -104, -31.5] };
export const bounds = { x: [-25.2, 25.2], z: [-103.2, 33.2] };

export { FOLIAGE, PUDDLES, SKYLIGHTS, UV_SWITCHES, FLOODLIGHTS };
export const CONSERVATORY = { x0: -25.4, x1: -2.6, z0: -32.6, z1: -61.4, y: 5, catwalk: 10 };
export const HELIPAD = { x0: -9.5, x1: 23.5, z0: -71.5, z1: -103.5, y: 15, cx: 7, cz: -88 };
export const outside = p => p.z > -31.6 || p.y > 14.2 || (p.z < -60.2 && p.x > 3 && p.y > 9.2);

// ---- Golden Dusk (Act 1) vs Tropical Monsoon (Act 2) lighting ----
const DUSK_DIR = [16, 12, 14], STORM_DIR = [-10, 22, 8];
const ENV_DUSK = {
  jungle: { fog: '#24382f', near: 24, far: 112, sky: '#f6c384', gnd: '#3a543f', hemi: 2.1, sun: 1.6, sunC: '#ffbe70', dir: DUSK_DIR },
  mansion: { fog: '#201a16', near: 16, far: 74, sky: '#f5d6ae', gnd: '#725846', hemi: 1.9, sun: 0.85, sunC: '#ffd6a0', dir: DUSK_DIR },
  conservatory: { fog: '#122826', near: 12, far: 58, sky: '#a6dfd6', gnd: '#543043', hemi: 1.8, sun: 0.65, sunC: '#e0c4ff', dir: DUSK_DIR },
  cenote: { fog: '#0a1c20', near: 8, far: 44, sky: '#a6ece6', gnd: '#2b4d52', hemi: 1.75, sun: 0.4, sunC: '#b2f4f0', dir: STORM_DIR },
  helipad: { fog: '#223338', near: 26, far: 116, sky: '#f2ba7c', gnd: '#3d4c46', hemi: 2.0, sun: 1.45, sunC: '#ffbe70', dir: DUSK_DIR },
};
const ENV_STORM = {
  jungle: { fog: '#0b1622', near: 12, far: 64, sky: '#5a7ca2', gnd: '#1b2f33', hemi: 1.55, sun: 0.55, sunC: '#a8ccf0', dir: STORM_DIR },
  mansion: { fog: '#0f151d', near: 12, far: 58, sky: '#7c94b4', gnd: '#3a322d', hemi: 1.6, sun: 0.5, sunC: '#c0daf8', dir: STORM_DIR },
  conservatory: { fog: '#0a1a20', near: 10, far: 52, sky: '#789cb4', gnd: '#3c2233', hemi: 1.65, sun: 0.5, sunC: '#c2e0ff', dir: STORM_DIR },
  cenote: { fog: '#08181c', near: 8, far: 42, sky: '#94dedc', gnd: '#25444a', hemi: 1.65, sun: 0.35, sunC: '#a2ecea', dir: STORM_DIR },
  helipad: { fog: '#0a1521', near: 13, far: 66, sky: '#6488b2', gnd: '#202d38', hemi: 1.65, sun: 0.6, sunC: '#b8d8ff', dir: STORM_DIR },
};

export function placeOf(p) {
  if (p.y < 3.6 && p.z < -50) return 'cenote';
  if (p.y > 14.2) return 'helipad';
  if (p.z <= -31.8 && p.x < -1.8) return 'conservatory';
  if (p.z <= -31.8) return 'mansion';
  return 'jungle';
}

export function env(_, m, p) {
  const storm = !!m?.storm, map = storm ? ENV_STORM : ENV_DUSK;
  const base = { ...map[p ? placeOf(p) : 'jungle'], ...m?.view };
  if (storm && m?.flash > 0.02) {
    const k = m.flash;
    base.hemi += 2.2 * k;
    base.sun += 2.6 * k;
    base.sunC = '#eef6ff';
    base.sky = '#dcecff';
    base.fog = '#3c5674';
  }
  return base;
}

export const glows = [];
export const lit = () => glows;
export const mood = m => ({ amb: m.amb ?? (m.storm ? 0.42 : 0.54), gain: m.gain ?? (m.storm ? 1.55 : 1.75), dim: 1 });
export const sunFrom = () => null;

export function build(k) {
  const { push, S, solid, deco, wx, wz, base, section, door, rail, stairs, stairRail, sheet } = k, refs = {};
  let n = 0;
  const at = i => { n = i; base(F[i]); section('f' + i); };
  const f = furnish(k, () => H, glows, () => n);

  const plate = (x0, z0, x1, z1, y, c, under = c) => {
    push('slab', x0, y - 0.4, z0, x1, y === 0 ? -0.012 : y, z1, c, true);
    push('nocast', x0, y - 0.42, z0, x1, y - 0.4, z1, under, true);
    solid(x0, y - 0.4 - F[n], z0, x1, y - F[n], z1, { walk: true, slab: true, ceil: true });
  };

  // Solid full-depth stairs (zero overlapping under-boxes, clean handrails)
  const flight = (x0, x1, z0, dir, c, both = 0) => {
    stairs(x0, x1, z0, dir, 20, c, true);
    if (both !== 1) stairRail(x0 + 0.05, z0, dir, 20);
    if (both !== -1) stairRail(x1 - 0.05, z0, dir, 20);
  };
  const gate = (id, a, b, z, c, h = 2.8) => door(id, a, b, z, h, c);

  // Zero-overlap architectural wall builder supporting doors + real mullioned glass windows
  // ops: Array of { a, b, kind: 'door'|'win', y0?, y1, fc?, mullion? }
  function winWallX(x0, x1, z, h, c, ops = []) {
    let cur = x0;
    for (const op of [...ops].sort((u, v) => u.a - v.a)) {
      if (op.a > cur + 0.005) S(cur, 0, z - 0.15, op.a, h, z + 0.15, c, { wall: true });
      if (op.kind === 'door') {
        if (op.transom) {
          // Glazed transom window cleanly above doorway
          const ty0 = op.y1, ty1 = op.transom, fc = op.fc || '#263434';
          if (ty1 < h - 0.005) S(op.a, ty1, z - 0.15, op.b, h, z + 0.15, c, { wall: true });
          deco(op.a, ty0, z - 0.16, op.a + 0.08, ty1, z + 0.16, fc);
          deco(op.b - 0.08, ty0, z - 0.16, op.b, ty1, z + 0.16, fc);
          deco(op.a + 0.08, ty0, z - 0.16, op.b - 0.08, ty0 + 0.08, z + 0.16, fc);
          deco(op.a + 0.08, ty1 - 0.08, z - 0.16, op.b - 0.08, ty1, z + 0.16, fc);
          sheet(op.a + 0.08, ty0 + 0.08, z - 0.015, op.b - 0.08, ty1 - 0.08, z + 0.015);
          solid(op.a + 0.08, ty0 + 0.08, z - 0.06, op.b - 0.08, ty1 - 0.08, z + 0.06, { glass: true, wall: true });
        } else if (op.y1 < h - 0.005) {
          S(op.a, op.y1, z - 0.15, op.b, h, z + 0.15, c, { wall: true });
        }
      } else {
        const y0 = op.y0 ?? 0.9, y1 = op.y1 ?? 3.5, fc = op.fc || '#dfd5c0';
        if (y0 > 0.005) S(op.a, 0, z - 0.15, op.b, y0, z + 0.15, c, { wall: true });
        if (y1 < h - 0.005) S(op.a, y1, z - 0.15, op.b, h, z + 0.15, c, { wall: true });
        // Frame sits strictly inside [a..b, y0..y1] so it never overlaps piers, sill, or lintel
        deco(op.a, y0, z - 0.17, op.a + 0.08, y1, z + 0.17, fc);
        deco(op.b - 0.08, y0, z - 0.17, op.b, y1, z + 0.17, fc);
        deco(op.a + 0.08, y0, z - 0.21, op.b - 0.08, y0 + 0.08, z + 0.21, fc);
        deco(op.a + 0.08, y1 - 0.08, z - 0.17, op.b - 0.08, y1, z + 0.17, fc);
        const span = op.b - op.a - 0.16, step = op.mullion || 1.65, cols = Math.max(1, Math.round(span / step));
        for (let i = 1; i < cols; i++) {
          const mx = op.a + 0.08 + span * i / cols;
          deco(mx - 0.03, y0 + 0.08, z - 0.055, mx + 0.03, y1 - 0.08, z + 0.055, fc);
        }
        sheet(op.a + 0.08, y0 + 0.08, z - 0.015, op.b - 0.08, y1 - 0.08, z + 0.015);
        solid(op.a + 0.08, y0 + 0.08, z - 0.06, op.b - 0.08, y1 - 0.08, z + 0.06, { glass: true, wall: true });
      }
      cur = op.b;
    }
    if (x1 > cur + 0.005) S(cur, 0, z - 0.15, x1, h, z + 0.15, c, { wall: true });
  }

  function winWallZ(z0, z1, x, h, c, ops = []) {
    let cur = z0;
    for (const op of [...ops].sort((u, v) => u.a - v.a)) {
      if (op.a > cur + 0.005) S(x - 0.15, 0, cur, x + 0.15, h, op.a, c, { wall: true });
      if (op.kind === 'door') {
        if (op.y1 < h - 0.005) S(x - 0.15, op.y1, op.a, x + 0.15, h, op.b, c, { wall: true });
      } else {
        const y0 = op.y0 ?? 0.9, y1 = op.y1 ?? 3.5, fc = op.fc || '#dfd5c0';
        if (y0 > 0.005) S(x - 0.15, 0, op.a, x + 0.15, y0, op.b, c, { wall: true });
        if (y1 < h - 0.005) S(x - 0.15, y1, op.a, x + 0.15, h, op.b, c, { wall: true });
        deco(x - 0.17, y0, op.a, x + 0.17, y1, op.a + 0.08, fc);
        deco(x - 0.17, y0, op.b - 0.08, x + 0.17, y1, op.b, fc);
        deco(x - 0.21, y0, op.a + 0.08, x + 0.21, y0 + 0.08, op.b - 0.08, fc);
        deco(x - 0.17, y1 - 0.08, op.a + 0.08, x + 0.17, y1, op.b - 0.08, fc);
        const span = op.b - op.a - 0.16, step = op.mullion || 1.65, cols = Math.max(1, Math.round(span / step));
        for (let i = 1; i < cols; i++) {
          const mz = op.a + 0.08 + span * i / cols;
          deco(x - 0.055, y0 + 0.08, mz - 0.03, x + 0.055, y1 - 0.08, mz + 0.03, fc);
        }
        sheet(x - 0.015, y0 + 0.08, op.a + 0.08, x + 0.015, y1 - 0.08, op.b - 0.08);
        solid(x - 0.06, y0 + 0.08, op.a + 0.08, x + 0.06, y1 - 0.08, op.b - 0.08, { glass: true, wall: true });
      }
      cur = op.b;
    }
    if (z1 > cur + 0.005) S(x - 0.15, 0, cur, x + 0.15, h, z1, c, { wall: true });
  }

  const CLIFF = '#3c4a38', WALL = '#d6cbb4', WALL_IN = '#8c725a', IRON = '#243232', IRON_TRIM = '#324846', ROCK = '#364443', PAD = '#424c52', CEIL_CREAM = '#d4c7b0', CEIL_CAVE = '#354848';

  // ================ 0: Safe Insertion Ridge + Ravine & Creek + Cenote Sub-Lab (y = 0) ================
  at(0);
  plate(-11, 24, 11, 34, 0, '#2c3926'); // Sheltered Jungle Insertion Safe Zone
  plate(-X, 2, X, 24, 0, '#2e3a28'); // Ravine floor
  plate(-X, -84, 0, -52.8, 0, '#263231'); // Cenote Sub-Lab floor (extended cleanly to z = -52.8 for stairwell)

  // Ravine outer jungle cliffs + carved canyon archway at z = 24 into the Safe Insertion Ridge
  wz(2.15, 24.15, -X, 9.6, CLIFF);
  wz(2.15, 24.15, X, 9.6, CLIFF);
  wx(-X + 0.15, X - 0.15, 24, 8.6, CLIFF, [[-4.2, 4.2]], 4.8);
  // Safe Insertion Ridge enclosing jungle cliffs (clean corners: zero wall overlap!)
  wz(24.15, 34.15, -11, 8.6, CLIFF);
  wz(24.15, 34.15, 11, 8.6, CLIFF);
  wx(-10.85, 10.85, 34, 8.6, CLIFF);

  // Retaining wall at z = 2 (height H = 4.6 so it meets underside of y = 5 slab with ZERO flicker, 3 open stair bays)
  for (const [a, b] of [[-25.85, -22], [-19, -3], [3, 19], [22, 25.85]]) {
    S(a, 0, 1.85, b, H, 2.15, '#6a6558', { wall: true });
  }
  // Three ways up from Ravine (y = 0) to Terraced Gardens (y = 5): 20 steps = 8.4 m (z = 10.4 -> 2.0)
  flight(-3, 3, 10.4, -1, '#8c8473', 0);
  flight(-22, -19, 10.4, -1, '#6f7363', 0);
  flight(19, 22, 10.4, -1, '#6f7363', 0);

  // Cenote Sub-Lab outer rock walls (clean corners, zero overlap) & entrance partition (z = -62)
  wx(-X - 0.15, 0.15, -84, H, ROCK);
  wx(-X - 0.15, 0.15, -52.8, H, ROCK);
  wz(-83.85, -52.95, -X, H, ROCK);
  wz(-83.85, -52.95, 0, H, ROCK);
  wx(-X + 0.15, -0.15, -62, H, ROCK, [[-16, -12]]);
  gate('lab', -16, -12, -62, '#3a5458', 2.7);
  // Stone stair from Cenote (y = 0) up into the Glass Conservatory (y = 5): z = -61.4 -> -53.0
  flight(-16, -13.6, -61.4, 1, '#5d6b64', 0);

  // ================ 1: Terraced Gardens, Mansion Ground, Glass Conservatory (y = 5) ================
  at(1);
  // Exact non-overlapping y = 5 floor/ceiling slabs (covers 100% of Cenote Sub-Lab below with zero flicker!)
  plate(-X, -32, X, 2, 5, '#cbc1ab', '#524e44');             // Terraced Gardens
  plate(-2, -60, X, -32, 5, '#5a3a26', CEIL_CAVE);           // Mansion Ground Floor
  plate(-12, -64, 5, -62, 5, '#47362b', CEIL_CAVE);          // Rear Passage north leg
  plate(-2, -62, 5, -60, 5, '#47362b', CEIL_CAVE);           // Rear Passage east connector
  plate(-X, -84, 0, -64, 5, '#2d3c2c', CEIL_CAVE);           // Cenote Cavern Roof (main underground ceiling)
  plate(-X, -64, -12, -62, 5, '#2d3c2c', CEIL_CAVE);         // Cenote Cavern Roof (west flank)
  // Conservatory plate with exact cutout for the Cenote stair [-16..-13.6, -61.4..-53.0]
  plate(-X, -53, -2, -32, 5, '#2d3f38', CEIL_CAVE);
  plate(-X, -62, -16, -53, 5, '#2d3f38', CEIL_CAVE);
  plate(-13.6, -62, -2, -53, 5, '#2d3f38', CEIL_CAVE);
  plate(-16, -62, -13.6, -61.4, 5, '#2d3f38', CEIL_CAVE);
  // Safety railings around the Cenote stairwell opening on y = 5
  rail(-16, -61.4, -16, -53); rail(-13.6, -61.4, -13.6, -53); rail(-16, -61.4, -13.6, -61.4);

  // Garden perimeter cliff walls (height H = 4.6 so they meet y = 10 balcony/watchtower underside cleanly)
  wz(-31.85, 2.15, -X, H, CLIFF);
  wz(-31.85, 2.15, X, H, CLIFF);
  rail(-X, 2, -22, 2); rail(-19, 2, -3, 2); rail(3, 2, 19, 2); rail(22, 2, X, 2);
  // East Watchtower stair rising y = 5 -> y = 10: z = -6 -> -14.4
  flight(22.6, 24.8, -6, -1, '#6d523a', 1);

  // Mansion Ground Floor walls (x = -2..26, z = -60..-32) with colonial mullioned windows!
  winWallX(-1.85, X + 0.15, -32, H, WALL, [
    { a: -0.6, b: 4.4, kind: 'win', y0: 0.95, y1: 3.45, fc: '#efe6d4', mullion: 1.55 },
    { a: 6, b: 10, kind: 'door', y1: 3.0 },
    { a: 11.4, b: 15.0, kind: 'win', y0: 0.95, y1: 3.45, fc: '#efe6d4', mullion: 1.55 },
    { a: 16.8, b: 19.2, kind: 'win', y0: 0.95, y1: 3.45, fc: '#efe6d4', mullion: 1.2 },
    { a: 20, b: 22.4, kind: 'door', y1: 2.8 },
    { a: 23.2, b: 25.2, kind: 'win', y0: 0.95, y1: 3.45, fc: '#efe6d4', mullion: 1.2 },
  ]);
  winWallZ(-59.85, -32.15, X, H, WALL, [
    { a: -46.2, b: -42.2, kind: 'win', y0: 0.95, y1: 3.45, fc: '#efe6d4', mullion: 1.8 },
    { a: -37.8, b: -33.8, kind: 'win', y0: 0.95, y1: 3.45, fc: '#efe6d4', mullion: 1.8 },
  ]);
  wz(-61.85, -32.15, -2, H, WALL_IN); // clean divider between Mansion and Conservatory
  wx(-1.85, X + 0.15, -60, H, WALL, [[-1.5, 2]]); // rear exit into rear passage
  // Rear passage enclosure connecting Mansion (-1.5..2) to Conservatory back gate (-8..-4)
  wx(-12.15, 5.15, -64, H, WALL_IN);
  wz(-63.85, -62.15, -12, H, WALL_IN);
  wz(-63.85, -60.15, 5, H, WALL_IN);
  // Interior Mansion partitions: Library (16..26, -48..-32), Pantry (16..26, -60..-48), Dining (-2..16, -60..-46)
  wz(-59.85, -32.15, 16, H, WALL_IN, [[-55, -52.6], [-42, -39.6]]);
  wx(-1.85, 15.85, -46, H, WALL_IN, [[2, 5], [12, 14.6]]);
  wx(16.15, X - 0.15, -48, H, WALL_IN, [[18.5, 21]]);
  // Grand Foyer staircase rising y = 5 -> y = 10: z = -35.6 -> -44.0
  flight(11.4, 14, -35.6, -1, '#6d4730', 0);

  // Glass Conservatory walls (y = 5, real Victorian iron-and-glass bays!)
  winWallX(-X - 0.15, -2.15, -32, H, IRON, [
    { a: -25.2, b: -16.8, kind: 'win', y0: 0.85, y1: 4.15, fc: IRON_TRIM, mullion: 1.7 },
    { a: -16, b: -12, kind: 'door', y1: 2.8, transom: 4.15, fc: IRON_TRIM },
    { a: -11.2, b: -2.8, kind: 'win', y0: 0.85, y1: 4.15, fc: IRON_TRIM, mullion: 1.7 },
  ]);
  gate('consFront', -16, -12, -32, '#243a36', 2.8);
  winWallX(-X - 0.15, -2.15, -62, H, IRON, [
    { a: -25.2, b: -12.8, kind: 'win', y0: 0.85, y1: 4.15, fc: IRON_TRIM, mullion: 1.8 },
    { a: -8, b: -4, kind: 'door', y1: 2.8 },
  ]);
  gate('consBack', -8, -4, -62, '#243a36', 2.8);
  winWallZ(-61.85, -32.15, -X, H, IRON, [
    { a: -60.6, b: -54.2, kind: 'win', y0: 0.85, y1: 4.15, fc: IRON_TRIM, mullion: 1.6 },
    { a: -53.2, b: -46.8, kind: 'win', y0: 0.85, y1: 4.15, fc: IRON_TRIM, mullion: 1.6 },
    { a: -45.8, b: -39.4, kind: 'win', y0: 0.85, y1: 4.15, fc: IRON_TRIM, mullion: 1.6 },
    { a: -38.4, b: -33.2, kind: 'win', y0: 0.85, y1: 4.15, fc: IRON_TRIM, mullion: 1.6 },
  ]);
  // Interior steel stair inside Conservatory rising y = 5 -> y = 10 catwalk: z = -41 -> -49.4
  flight(-25.2, -23.0, -41, -1, '#394c4a', -1);

  // ================ 2: Mansion Upper Wing, War Room, Conservatory Catwalks, Viaduct (y = 10) ================
  at(2);
  // Mansion Upper Wing plate with exact cutout for Grand Foyer stair [11.4..14, -44..-35.6] + warm colonial plaster ceiling underside
  plate(-2, -35.6, X, -28, 10, '#4e3322', CEIL_CREAM);
  plate(-2, -44, 11.4, -35.6, 10, '#4e3322', CEIL_CREAM);
  plate(14, -44, X, -35.6, 10, '#4e3322', CEIL_CREAM);
  plate(-2, -60, X, -44, 10, '#4e3322', CEIL_CREAM);
  // Rear Passage terracotta roof (y = 10, zero overlap with Mansion, Conservatory, or Viaduct)
  plate(-12, -64, 5, -62, 10, '#8a4129', CEIL_CREAM);
  plate(-2, -62, 5, -60, 10, '#8a4129', CEIL_CREAM);
  // Safety rails around Foyer stairwell on y = 10
  rail(11.4, -44, 11.4, -35.6); rail(14, -44, 14, -35.6); rail(11.4, -35.6, 14, -35.6);
  // Watchtower deck & Pergola bridge connecting to mansion front balcony
  plate(19, -20, X, -14.4, 10, '#5e4630', '#443324');
  plate(22.2, -28, 25.4, -20, 10, '#6a4d34', '#443324');
  rail(19, -20, 22.2, -20); rail(19, -20, 19, -14.4); rail(19, -14.4, 22.6, -14.4); rail(24.8, -14.4, X, -14.4);
  rail(22.2, -28, 22.2, -20); rail(25.4, -28, 25.4, -20);
  rail(-2, -28, 22.2, -28); rail(25.4, -28, X, -28); rail(-2, -32, -2, -28); rail(X, -32, X, -28);

  // Mansion Upper Wing walls + Vance's War Room (x = 16..26, z = -60..-48)
  winWallX(-1.85, X + 0.15, -32, H, WALL, [
    { a: -0.6, b: 4.4, kind: 'win', y0: 0.95, y1: 3.45, fc: '#efe6d4', mullion: 1.55 },
    { a: 6, b: 10, kind: 'door', y1: 2.8 },
    { a: 11.4, b: 15.0, kind: 'win', y0: 0.95, y1: 3.45, fc: '#efe6d4', mullion: 1.55 },
    { a: 18, b: 21, kind: 'door', y1: 2.8 },
    { a: 22.2, b: 25.0, kind: 'win', y0: 0.95, y1: 3.45, fc: '#efe6d4', mullion: 1.4 },
  ]);
  winWallZ(-59.85, -32.15, X, H, WALL, [
    { a: -58.2, b: -49.8, kind: 'win', y0: 0.95, y1: 3.45, fc: '#efe6d4', mullion: 1.8 },
    { a: -45.5, b: -35.5, kind: 'win', y0: 0.95, y1: 3.45, fc: '#efe6d4', mullion: 1.8 },
  ]);
  wz(-61.85, -32.15, -2, H, WALL_IN);
  wx(-1.85, X + 0.15, -60, H, WALL, [[7, 11]]); // exit onto Stone Viaduct
  gate('viaduct', 7, 11, -60, '#2c3538', 2.8);
  wz(-59.85, -32.15, 16, H, WALL_IN, [[-55, -52.6], [-41, -38.6]]);
  wx(16.15, X - 0.15, -48, H, WALL_IN);

  // Mansion Roof slab (y = 15, cream plaster underside + warm terracotta tile top, meets conservatory cleanly at x = -2.15)
  section('roof');
  plate(-2.15, -60.3, X + 0.3, -31.7, 15, '#8a4129', CEIL_CREAM);
  at(2);

  // Conservatory Upper Catwalks (y = 10, open center void [-22.4..-5.6, -58..-36], cutout for west stair [-25.2..-23.0, -49.4..-41])
  plate(-X, -36, -2, -28, 10, '#2f3a3b', '#222f2f'); // south catwalk + upper conservatory terrace
  plate(-X, -62, -2, -58, 10, '#2f3a3b', '#222f2f'); // north catwalk
  plate(-X, -41, -22.4, -36, 10, '#2f3a3b', '#222f2f'); // west catwalk south of stair
  plate(-X, -58, -22.4, -49.4, 10, '#2f3a3b', '#222f2f'); // west catwalk north of stair
  plate(-5.6, -58, -2, -36, 10, '#2f3a3b', '#222f2f'); // east catwalk
  rail(-22.4, -58, -22.4, -49.4); rail(-22.4, -41, -22.4, -36); rail(-X, -41, -22.4, -41);
  rail(-5.6, -58, -5.6, -36); rail(-22.4, -36, -5.6, -36); rail(-22.4, -58, -5.6, -58);
  rail(-X, -28, -2, -28); rail(-X, -32, -X, -28);

  // Conservatory Upper Glass Walls (panoramic greenhouse upper tier!)
  winWallX(-X - 0.15, -2.15, -32, H, IRON, [
    { a: -25.2, b: -11.0, kind: 'win', y0: 0.85, y1: 4.15, fc: IRON_TRIM, mullion: 1.8 },
    { a: -10, b: -6, kind: 'door', y1: 2.8, transom: 4.15, fc: IRON_TRIM },
    { a: -5.2, b: -2.6, kind: 'win', y0: 0.85, y1: 4.15, fc: IRON_TRIM, mullion: 1.4 },
  ]);
  gate('consTop', -10, -6, -32, '#243a36', 2.8);
  winWallX(-X - 0.15, -2.15, -62, H, IRON, [
    { a: -25.0, b: -15.0, kind: 'win', y0: 0.85, y1: 4.15, fc: IRON_TRIM, mullion: 1.8 },
    { a: -13.4, b: -3.0, kind: 'win', y0: 0.85, y1: 4.15, fc: IRON_TRIM, mullion: 1.8 },
  ]);
  winWallZ(-61.85, -32.15, -X, H, IRON, [
    { a: -60.6, b: -54.2, kind: 'win', y0: 0.85, y1: 4.15, fc: IRON_TRIM, mullion: 1.6 },
    { a: -53.2, b: -46.8, kind: 'win', y0: 0.85, y1: 4.15, fc: IRON_TRIM, mullion: 1.6 },
    { a: -45.8, b: -39.4, kind: 'win', y0: 0.85, y1: 4.15, fc: IRON_TRIM, mullion: 1.6 },
    { a: -38.4, b: -33.2, kind: 'win', y0: 0.85, y1: 4.15, fc: IRON_TRIM, mullion: 1.6 },
  ]);

  // Conservatory Glass Roof Framing (y = 14.7, exact non-overlapping framing grid around 6 breakable skylights)
  section('roof');
  plate(-X - 0.2, -38, -2.15, -31.8, 14.7, IRON, '#293b39');
  plate(-X - 0.2, -62.2, -2.15, -56, 14.7, IRON, '#293b39');
  plate(-X - 0.2, -56, -21, -38, 14.7, IRON, '#293b39');
  plate(-7, -56, -2.15, -38, 14.7, IRON, '#293b39');
  plate(-15, -56, -13, -38, 14.7, IRON, '#293b39');
  plate(-21, -45, -15, -43, 14.7, IRON, '#293b39');
  plate(-13, -45, -7, -43, 14.7, IRON, '#293b39');
  plate(-21, -52, -15, -50, 14.7, IRON, '#293b39');
  plate(-13, -52, -7, -50, 14.7, IRON, '#293b39');
  at(2);

  // Stone Viaduct (y = 10 -> y = 15, x = 5..13, z = -70.4..-60)
  plate(5, -70.4, 13, -60, 10, '#5a605d', '#313735');
  rail(5, -70.4, 5, -60); rail(13, -70.4, 13, -60);
  flight(7, 11, -62, -1, '#686e6a', 0); // 20 steps: z = -62 -> -70.4, rises 10 -> 15

  // ================ 3: Cliffside Helipad (y = 15, x = -10..24, z = -104..-70.4) ================
  at(3);
  plate(-10, -104, 24, -70.4, 15, PAD, '#22282d');
  // Security wall & gate at z = -72 separating Viaduct landing from main Helipad arena
  wx(-9.85, 23.85, -72, 3.6, '#343c42', [[7, 11]]);
  gate('helipad', 7, 11, -72, '#343d42', 2.8);
  // Perimeter cliff safety rails on all sides of the Helipad
  rail(-10, -104, -10, -70.4); rail(24, -104, 24, -70.4); rail(-10, -104, 24, -104);
  rail(-10, -70.4, 7, -70.4); rail(11, -70.4, 24, -70.4);

  dressJungle(k, f, refs, { at, glows });
  return refs;
}
