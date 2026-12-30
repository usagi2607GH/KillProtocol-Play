// Ivaan's moves as keyframes. Each key lists only the joints it poses, and every joint gets its own smooth curve through its keys.
// Angles are in degrees, see the signs at the top of rig.js. fL and fR are feet on the floor: [right, forward, lift, heel raise, toes out, knee out].
import { AT, SIZE, plant } from './rig.js';

const FEET = { fL: SIZE, fR: SIZE + 6 }, WIDE = SIZE + 12;
const slot = g => FEET[g] ?? AT[g];
// One curve per channel. Tangents are flat at peaks and holds, so a pose is reached and held without overshooting.
export function clip(keys, { loop = false, through = null } = {}) {
  const tr = Array.from({ length: WIDE }, () => null);
  for (const { t, ...g } of keys) for (const name in g) { const o = slot(name); if (o === undefined) throw new Error('unknown joint ' + name); [].concat(g[name]).forEach((v, i) => { if (v !== null) (tr[o + i] ||= []).push([t, v]); }); }
  // At the key times listed in `through`, a channel keeps its velocity through an extreme instead of stopping dead, so a blow carries through contact.
  // The hip offset, the whole-body turn and the foot plants are excluded, so nothing overshoots into the floor.
  const carries = i => (i >= AT.pel && i < AT.body) || (i >= AT.cu && i < AT.cu + 2);
  return { feet: [!!tr[FEET.fL], !!tr[FEET.fR]], tr: tr.map((k, ch) => {
    if (!k) return null; k.sort((a, b) => a[0] - b[0]); const n = k.length; if (loop && k[n - 1][0] < 1) k.push([1, k[0][1]]); const m = k.length;
    const slope = i => (k[i + 1][1] - k[i][1]) / Math.max(1e-6, k[i + 1][0] - k[i][0]);
    const tan = k.map((_, i) => { let a, b; if (i > 0) a = slope(i - 1); else if (loop && m > 1) a = slope(m - 2); if (i < m - 1) b = slope(i); else if (loop && m > 1) b = slope(0); if (a === undefined || b === undefined) return 0; if (a * b <= 0) return through && through.includes(k[i][0]) && carries(ch) ? (a + b) / 2 : 0; const q = 3 * Math.min(Math.abs(a), Math.abs(b)); return Math.sign(a) * Math.min(q, Math.abs(a + b) / 2); });
    return { k, tan }; }) };
}
const foot = new Float32Array(12);
// Reads a clip at time t into pose P. Joints the clip does not key are set to 0.
export function read(c, t, P, plantFeet = true) {
  for (let i = 0; i < WIDE; i++) {
    const q = c.tr[i]; let v = 0; if (q) { const { k, tan } = q, n = k.length; if (t <= k[0][0]) v = k[0][1]; else if (t >= k[n - 1][0]) v = k[n - 1][1]; else { let j = 0; while (k[j + 1][0] < t) j++; const d = k[j + 1][0] - k[j][0], x = (t - k[j][0]) / d, x2 = x * x, x3 = x2 * x; v = (2 * x3 - 3 * x2 + 1) * k[j][1] + (x3 - 2 * x2 + x) * d * tan[j] + (3 * x2 - 2 * x3) * k[j + 1][1] + (x3 - x2) * d * tan[j + 1]; } }
    if (i < SIZE) P[i] = v; else foot[i - SIZE] = v;
  }
  if (plantFeet) for (let i = 0; i < 2; i++) if (c.feet[i]) plant(P, i, ...foot.subarray(i * 6, i * 6 + 6));
  return P;
}
// Swaps left and right in a finished pose.
const half = new Float32Array(SIZE);
export function flipSides(P) {
  half.set(P); for (const [l, r, n] of [['aL', 'aR', 4], ['wL', 'wR', 3], ['cL', 'cR', 2], ['lL', 'lR', 7]]) for (let i = 0; i < n; i++) { const s = n === 7 && i === 6 ? -1 : 1; P[AT[l] + i] = half[AT[r] + i] * s; P[AT[r] + i] = half[AT[l] + i] * s; }
  P[AT.hip] *= -1; for (const g of ['pel', 'sp', 'ch', 'nk', 'hd', 'body']) { P[AT[g] + 1] *= -1; P[AT[g] + 2] *= -1; }
  return P;
}
// The same key on the other side of the body.
const SWAP = { aL: 'aR', aR: 'aL', wL: 'wR', wR: 'wL', cL: 'cR', cR: 'cL', lL: 'lR', lR: 'lL', fL: 'fR', fR: 'fL' }, SIGNS = { pel: [1, -1, -1], sp: [1, -1, -1], ch: [1, -1, -1], nk: [1, -1, -1], hd: [1, -1, -1], hip: [-1, 1, 1], body: [1, -1, -1], fL: [-1, 1, 1, 1, 1, 1], fR: [-1, 1, 1, 1, 1, 1] };
export function mirror({ t, ...g }, dt = 0) { const o = { t: t + dt }; for (const n in g) o[SWAP[n] || n] = n === 'cu' ? [g[n][1], g[n][0]] : [].concat(g[n]).map((v, i) => v === null ? null : v * (SIGNS[n]?.[i] ?? 1)); return o; }
const cycle = half => clip([...half, ...half.map(k => mirror(k, 0.5)), { ...half[0], t: 1 }], { loop: true });
// A leg that repeats once per stride: [phase, thigh, knee, ankle]. The other leg runs half a stride later.
function stride(rows, extra) {
  const at = (rows, t) => { t = ((t % 1) + 1) % 1; return t; }, out = [];
  for (const [t, f, k, a, abd = 1, rot = -4] of rows) { out.push({ t, lR: [f, abd, rot, k, a, 0, 0] }); out.push({ t: at(rows, t + 0.5), lL: [f, abd, rot, k, a, 0, 0] }); }
  for (const g of ['lR', 'lL']) { const mine = out.filter(o => o[g]).sort((a, b) => a.t - b.t); if (mine[0].t > 0) { const a = mine[mine.length - 1], b = mine[0], x = (1 - a.t) / (1 - a.t + b.t), v = a[g].map((q, i) => q + (b[g][i] - q) * x); out.push({ t: 0, [g]: v }, { t: 1, [g]: v }); } else out.push({ t: 1, [g]: mine[0][g] }); }
  const body = [...extra, ...extra.map(k => mirror(k, 0.5))]; body.push({ ...extra[0], t: 1 });
  return clip([...out, ...body], { loop: true });
}

// ---------------------------------------------------------------- ground
// Phase 0 is the right foot landing. The right arm is behind when the right leg is in front.
export const GAIT = {
  walk: { speed: 1.5, len: 1.5, duty: 0.6, clip: stride([
    [0, 25, 5, -4], [0.12, 18, 17, -2], [0.3, 3, 8, 5], [0.5, -17, 12, 6], [0.6, -14, 36, -14], [0.72, 12, 62, -4], [0.86, 29, 30, 2], [0.95, 28, 6, 0]], [
    { t: 0, hip: [0, -0.035, 0], pel: [3, 0, 7], sp: [3, 1, -6], ch: [3, 0, -9], nk: [-3, 0, 4], hd: [-5, 0, 4], aR: [-24, 9, 2, 14], aL: [20, 8, 14, 30], wR: [8, 4, 0], wL: [12, 6, 0], cu: [0, 0.8] },
    { t: 0.12, hip: [0.014, -0.05, 0], pel: [4, -4, 5], sp: [3, 4, -4], ch: [4, 2, -6] },
    { t: 0.3, hip: [0.022, -0.012, 0], pel: [3, -2, 0], sp: [3, 2, 0], ch: [3, 1, 0], nk: [-3, 0, 0], hd: [-5, 0, 0], aR: [-3, 10, 6, 18], aL: [-1, 9, 8, 20] }]) },
  run: { speed: 5.6, len: 3.75, duty: 0.3, clip: stride([
    [0, 34, 22, -4, 2], [0.08, 21, 40, 17, 1], [0.15, 6, 42, 26, 0], [0.24, -16, 26, 6, 0], [0.3, -27, 20, -16, 1], [0.38, -23, 58, -26, 2], [0.5, 8, 104, -18, 4], [0.6, 42, 108, -6, 4], [0.7, 60, 88, 2, 3], [0.8, 58, 56, 4, 3], [0.9, 44, 26, 0, 3], [0.96, 37, 19, -3, 2]], [
    { t: 0, hip: [0, -0.075, 0.02], pel: [11, 1, 9], sp: [8, 0, -8], ch: [9, 0, -13], nk: [-9, 0, 6], hd: [-12, 0, 6], aR: [-46, 24, -6, 72], aL: [34, 6, 34, 92], wR: [10, 0, 0], wL: [10, 8, 0], cR: [3, 0], cL: [0, 0], cu: [0.3, 0.8] },
    { t: 0.13, hip: [0.012, -0.115, 0.02], pel: [13, -5, 5], sp: [9, 4, -4], ch: [11, 3, -6], nk: [-10, 0, 3], hd: [-14, 0, 3], aR: [-30, 20, 0, 84], aL: [16, 9, 26, 84] },
    { t: 0.3, hip: [0.004, -0.05, 0.01], pel: [11, 0, -5], sp: [7, 0, 4], ch: [8, 0, 7], nk: [-8, 0, -3], hd: [-11, 0, -3], aR: [18, 10, 22, 92], aL: [-24, 17, 6, 78] },
    { t: 0.4, hip: [0, -0.03, 0.01], pel: [10, 1, -9], sp: [7, 0, 8], ch: [8, 0, 12] }]) },
  sprint: { speed: 8.8, len: 4.7, duty: 0.23, clip: stride([
    [0, 36, 26, -14, 2], [0.06, 22, 38, 8, 1], [0.12, 5, 38, 20, 0], [0.18, -18, 24, -2, 0], [0.23, -32, 16, -26, 1], [0.31, -30, 62, -30, 2], [0.44, 4, 122, -22, 4], [0.55, 48, 128, -8, 4], [0.66, 78, 104, 4, 3], [0.76, 78, 72, 6, 3], [0.87, 58, 32, -4, 3], [0.95, 42, 22, -12, 2]], [
    { t: 0, hip: [0, -0.1, 0.04], pel: [19, 1, 13], sp: [12, 0, -11], ch: [13, 0, -18], nk: [-14, 0, 8], hd: [-22, 0, 8], aR: [-62, 34, -14, 62], aL: [52, 4, 38, 98], wR: [12, 0, 0], wL: [10, 6, 0], cR: [8, 0], cL: [0, 4], cu: [0.1, 0.8] },
    { t: 0.1, hip: [0.012, -0.145, 0.04], pel: [21, -6, 8], sp: [13, 5, -6], ch: [15, 3, -10], nk: [-15, 0, 4], hd: [-24, 0, 4], aR: [-46, 30, -8, 72], aL: [34, 8, 32, 92] },
    { t: 0.25, hip: [0.004, -0.075, 0.03], pel: [18, 0, -6], sp: [11, 0, 5], ch: [12, 0, 9], nk: [-13, 0, -4], hd: [-20, 0, -4], aR: [20, 14, 20, 88], aL: [-28, 22, 6, 78], cR: [3, 0], cL: [4, 0] },
    { t: 0.38, hip: [0, -0.05, 0.03], pel: [18, 1, -12], sp: [11, 0, 11], ch: [12, 0, 17] }]) },
};
// Gun up: knees soft, hips low, so the sights stay level. Legs come from combatFeet() in motion.js.
export const COMBAT = cycle([
  { t: 0, hip: [0, -0.105, 0], pel: [7, 0, 3], sp: [5, 0, -2], ch: [7, 0, -1], nk: [-4, 0, 0], hd: [-6, 0, 0], aR: [60, 0, 0, 40], aL: [60, 0, 0, 40], cu: [0.6, 0.8] },
  { t: 0.12, hip: [0.012, -0.125, 0], pel: [8, -2, 1], sp: [5, 2, 0] }, { t: 0.34, hip: [0.006, -0.09, 0], pel: [7, 0, -2], sp: [5, 0, 2] }]);

// Standing loose: weight on the left leg, gun hanging by the thigh, the free hand open. 6 seconds, loops.
export const IDLE = clip([
  { t: 0, hip: [-0.035, -0.035, 0], pel: [2, 4, -10], sp: [4, -4, -4], ch: [5, -3, -8], nk: [4, 2, 6], hd: [-5, 0, 12], aR: [-4, 17, 14, 26], aL: [10, 15, 22, 30], wR: [6, 6, -4], wL: [18, 10, 0], cR: [0, 0], cL: [0, 0], fL: [-0.115, 0.05, 0, 0, 10, 8], fR: [0.17, -0.1, 0, 5, 26, 18], cu: [-0.05, 0.8] },
  { t: 0.25, sp: [2, -4, -4], ch: [3, -3, -7], aR: [-3, 18, 14, 25], aL: [9, 17, 22, 28], cR: [2.5, 0], cL: [2.5, 0], hd: [-3, 0, 12] },
  { t: 0.5, hip: [-0.024, -0.04, 0.008], pel: [2, 3, -8], sp: [4, -3, -4], ch: [5, -2, -8], aR: [-5, 16, 14, 28], aL: [12, 14, 22, 33], cR: [0, 0], cL: [0, 0], hd: [-5, 1, 8] },
  { t: 0.75, sp: [2, -3, -4], ch: [3, -2, -8], aR: [-3, 18, 14, 25], aL: [10, 16, 22, 29], cR: [2.5, 0], cL: [2.5, 0], hd: [-3, 0, 10] },
  { t: 1, hip: [-0.035, -0.035, 0], pel: [2, 4, -10], sp: [4, -4, -4], ch: [5, -3, -8], hd: [-5, 0, 12], aR: [-4, 17, 14, 26], aL: [10, 15, 22, 30], cR: [0, 0], cL: [0, 0] }], { loop: true });
export const AIM_IDLE = clip([
  { t: 0, hip: [0, -0.095, 0.02], pel: [6, 0, -24], sp: [6, 0, 8], ch: [8, 0, 10], nk: [-4, 0, 3], hd: [-6, 0, 3], aR: [60, 0, 0, 40], aL: [60, 0, 0, 40], fL: [-0.15, 0.2, 0, 0, 2, 10], fR: [0.17, -0.2, 0, 9, 34, 22], cu: [0.6, 0.8] },
  { t: 0.5, hip: [0, -0.101, 0.02], sp: [4.5, 0, 8], ch: [7, 0, 10] }, { t: 1, hip: [0, -0.095, 0.02], sp: [6, 0, 8], ch: [8, 0, 10] }], { loop: true });
export const CROUCH = clip([{ t: 0, hip: [0, -0.42, -0.04], pel: [18, 0, -14], sp: [14, 0, 4], ch: [12, 0, 4], nk: [-12, 0, 2], hd: [-18, 0, 4], aR: [22, 16, 16, 40], aL: [38, 14, 26, 44], fL: [-0.15, 0.24, 0, 0, 8, 14], fR: [0.17, -0.2, 0, 42, 18, 20], cu: [0, 0.8] }]);
// Crouch walk: hips low and level, weight rolled from foot to foot. The feet come from creepFeet() in motion.js.
export const CREEP = cycle([
  { t: 0, hip: [0, -0.36, 0.02], pel: [26, 0, 8], sp: [16, 0, -7], ch: [12, 0, -10], nk: [-14, 0, 4], hd: [-26, 0, 5], aR: [-8, 22, 12, 62], aL: [40, 14, 28, 78], wL: [14, 6, 0], cu: [0, 0.8] },
  { t: 0.14, hip: [0.018, -0.39, 0.02], pel: [28, -3, 4], sp: [16, 3, -4] }, { t: 0.36, hip: [0.01, -0.35, 0.02], pel: [26, 0, -4], sp: [16, 0, 4], ch: [12, 0, 6] }]);
// Slide: down on the left hip, right leg out in front, left leg folded under, left hand trailing on the floor. Then up off the left foot.
export const SLIDE = clip([
  { t: 0, hip: [0, -0.3, 0], pel: [-4, 0, 14], sp: [6, 0, 6], ch: [10, 0, 6], nk: [2, 0, -6], hd: [0, 0, -8], aR: [30, 40, 10, 60], aL: [-30, 40, 0, 30], wL: [0, -20, 0], lR: [62, 6, -4, 50, 4, 0, 0], lL: [18, 14, 4, 84, -20, 0, 0], cu: [-0.8, 0.8] },
  { t: 0.2, hip: [-0.04, -0.74, -0.08], pel: [-42, -8, 20], sp: [6, -4, 4], ch: [16, -4, 2], nk: [16, 4, -10], hd: [16, 6, -14], aR: [46, 34, 16, 56], aL: [-46, 44, -10, 12], wL: [0, -56, 0], lR: [80, 8, -8, 10, 6, 0, 0], lL: [70, 44, 40, 128, -30, 0, 0], cu: [-1, 0.8] },
  { t: 0.68, hip: [-0.04, -0.75, -0.08], pel: [-38, -8, 20], sp: [8, -4, 4], ch: [18, -4, 2], nk: [16, 4, -10], hd: [14, 6, -14], aR: [50, 30, 16, 60], aL: [-42, 42, -10, 14], wL: [0, -56, 0], lR: [79, 8, -8, 8, 8, 0, 0], lL: [68, 44, 40, 126, -30, 0, 0] },
  { t: 1, hip: [0, -0.4, 0.04], pel: [24, 0, 6], sp: [16, 0, 0], ch: [12, 0, 0], nk: [-8, 0, 0], hd: [-18, 0, -2], aR: [-6, 26, 10, 64], aL: [30, 20, 20, 60], wL: [0, 0, 0], lR: [70, 6, -4, 84, 14, 0, 0], lL: [10, 8, -4, 74, -30, 0, 0], cu: [-0.3, 0.8] }]);
// Backs against something. Low: sat on the heels under the edge. Tall: flat against the wall. Both breathe, and glance to the side they would lean out of.
export const HIDE = {
  low: clip([
    { t: 0, hip: [0, -0.58, -0.05], pel: [6, 0, 0], sp: [12, 0, 0], ch: [10, 0, 0], nk: [4, 0, 0], hd: [0, 0, 0], aR: [40, 8, 36, 104], aL: [44, 10, 40, 96], fL: [-0.15, 0.3, 0, 0, 10, 14], fR: [0.17, 0.06, 0, 44, 14, 22], cR: [0, 4], cL: [0, 4], cu: [0.4, 0.8] },
    { t: 0.5, sp: [10, 0, 0], ch: [7, 0, 0], cR: [3, 4], cL: [3, 4] }], { loop: true }),
  tall: clip([
    { t: 0, hip: [0, -0.07, -0.13], pel: [-6, 0, 0], sp: [2, 0, 0], ch: [2, 0, 0], nk: [2, 0, 0], hd: [-2, 0, 0], aR: [34, 8, 34, 110], aL: [40, 10, 38, 100], fL: [-0.13, 0.12, 0, 0, 12, 10], fR: [0.13, 0.04, 0, 0, 16, 10], cR: [0, 2], cL: [0, 2], cu: [0.4, 0.8] },
    { t: 0.5, sp: [0, 0, 0], ch: [-1, 0, 0], cR: [3, 2], cL: [3, 2] }], { loop: true }),
};
// Heavy landing from standing height: sink fast, catch with a hand, rise.
export const LAND = clip([
  { t: 0, hip: [0, -0.16, 0], pel: [14, 0, -4], sp: [10, 0, 0], ch: [8, 0, 0], nk: [-6, 0, 0], hd: [-10, 0, 0], aR: [-6, 62, 0, 34], aL: [-2, 66, 0, 30], wL: [0, 0, 0], fL: [-0.16, 0.16, 0, 0, 10, 14], fR: [0.17, -0.12, 0, 14, 20, 20], cu: [-0.8, 0.8] },
  { t: 0.22, hip: [-0.02, -0.52, -0.04], pel: [40, 0, -14], sp: [24, 0, -4], ch: [16, 0, -8], nk: [-18, 0, 6], hd: [-36, 0, 8], aR: [-38, 48, -10, 26], aL: [52, 10, 4, 6], wL: [20, -50, 0], fL: [-0.2, 0.26, 0, 0, 14, 26], fR: [0.2, -0.22, 0, 52, 22, 30], cu: [-1, 0.8] },
  { t: 0.42, hip: [-0.02, -0.5, -0.03], pel: [38, 0, -14], sp: [22, 0, -4], ch: [14, 0, -8], nk: [-18, 0, 6], hd: [-38, 0, 8], aR: [-32, 42, -10, 30], aL: [50, 10, 4, 8], wL: [20, -46, 0] },
  { t: 1, hip: [-0.03, -0.04, 0], pel: [3, 4, -10], sp: [5, -4, -4], ch: [6, -3, -8], nk: [3, 2, 6], hd: [-5, 0, 12], aR: [-4, 18, 14, 28], aL: [12, 15, 22, 32], wL: [18, 10, 0], fL: [-0.13, 0.08, 0, 0, 10, 8], fR: [0.17, -0.1, 0, 5, 24, 18], cu: [-0.05, 0.8] }]);

// ---------------------------------------------------------------- air. t runs with vertical speed: 0 is take-off, 0.5 the top, 1 falling fast
export const JUMP = clip([
  { t: 0, hip: [0, 0, 0], pel: [10, 2, 8], sp: [2, 0, -6], ch: [-2, 0, -10], nk: [-4, 0, 4], hd: [-8, 0, 4], aR: [-30, 34, 0, 58], aL: [72, 22, 20, 74], wR: [0, 0, 0], wL: [0, 0, 0], lL: [72, 6, -4, 78, -14, 0, 0], lR: [-26, 3, -4, 14, -44, 0, 0], cu: [-0.4, 0.8] },
  { t: 0.28, hip: [0, 0, 0], pel: [14, 0, 6], sp: [10, 0, -3], ch: [6, 0, -6], aR: [-14, 46, 4, 62], aL: [58, 34, 14, 62], lL: [88, 9, -6, 104, -20, 0, 0], lR: [12, 7, -4, 74, -34, 0, 0] },
  { t: 0.5, pel: [16, 0, 3], sp: [14, 0, 0], ch: [10, 0, -2], nk: [-6, 0, 0], hd: [-14, 0, 0], aR: [-22, 52, 4, 54], aL: [48, 46, 12, 56], lL: [80, 10, -6, 100, -20, 0, 0], lR: [38, 9, -6, 92, -28, 0, 0], cu: [-0.8, 0.8] },
  { t: 0.75, pel: [10, 0, 2], sp: [10, 0, 0], ch: [8, 0, 0], nk: [-4, 0, 0], hd: [-6, 0, 0], aR: [-28, 56, 0, 48], aL: [30, 56, 8, 50], lL: [46, 9, -6, 58, -8, 0, 0], lR: [6, 8, -6, 54, -24, 0, 0] },
  { t: 1, pel: [8, 0, 2], sp: [8, 0, 0], ch: [8, 0, 0], nk: [0, 0, 0], hd: [4, 0, 0], aR: [-34, 66, 0, 42], aL: [18, 68, 4, 42], lL: [34, 9, -6, 34, -4, 0, 0], lR: [4, 9, -6, 36, -18, 0, 0] }]);
// Thrown backwards by a blow: folded round the hit, then arms and legs flung out in front while falling back.
export const KNOCK = clip([
  { t: 0, pel: [22, 0, 6], sp: [26, 0, 4], ch: [20, 0, 6], nk: [16, 0, 0], hd: [18, 0, 0], aR: [62, 26, 20, 44], aL: [70, 30, 20, 40], lL: [52, 9, -4, 40, -10, 0, 0], lR: [36, 9, -4, 44, -18, 0, 0], cu: [-0.8, 0.8] },
  { t: 0.45, pel: [-26, 2, 10], sp: [-2, 2, 6], ch: [2, 2, 8], nk: [14, 0, -4], hd: [16, 0, -8], aR: [64, 52, 0, 26], aL: [78, 58, 0, 22], lL: [66, 10, -4, 48, 4, 0, 0], lR: [40, 12, -4, 34, 0, 0, 0] },
  { t: 1, pel: [-14, 0, 14], sp: [6, 0, 4], ch: [8, 0, 6], nk: [6, 0, -6], hd: [4, 0, -8], aR: [-24, 58, 0, 44], aL: [34, 60, 6, 40], lL: [40, 9, -4, 40, 0, 0, 0], lR: [-4, 8, -4, 40, -16, 0, 0] }]);
// Double jump: throw the arms down, wrap into a ball, turn over once, open up.
export const FLIP = clip([
  { t: 0, pel: [6, 0, 0], sp: [-4, 0, 0], ch: [-8, 0, 0], nk: [0, 0, 0], hd: [0, 0, 0], aR: [128, 24, 0, 34], aL: [134, 24, 0, 30], lL: [40, 6, -4, 60, -24, 0, 0], lR: [18, 5, -4, 48, -34, 0, 0], body: [0, 0, 0], cu: [-0.4, 0.8] },
  { t: 0.16, pel: [10, 0, 0], sp: [18, 0, 0], ch: [18, 0, 0], nk: [14, 0, 0], hd: [16, 0, 0], aR: [92, 24, 10, 40], aL: [94, 24, 10, 38], lL: [92, 8, -4, 104, -20, 0, 0], lR: [78, 8, -4, 104, -26, 0, 0], body: [42, 0, 0] },
  { t: 0.34, pel: [10, 0, 0], sp: [32, 0, 0], ch: [28, 0, 0], nk: [20, 0, 0], hd: [18, 0, 0], aR: [58, 24, 22, 66], aL: [60, 24, 22, 66], lL: [128, 9, -4, 134, -18, 0, 0], lR: [122, 9, -4, 134, -22, 0, 0], body: [142, 0, 0], cu: [0.4, 0.8] },
  { t: 0.58, pel: [10, 0, 0], sp: [30, 0, 0], ch: [26, 0, 0], nk: [16, 0, 0], hd: [10, 0, 0], aR: [54, 26, 22, 64], aL: [56, 26, 22, 64], lL: [122, 9, -4, 128, -16, 0, 0], lR: [112, 9, -4, 128, -22, 0, 0], body: [268, 0, 0] },
  { t: 0.8, pel: [10, 0, 0], sp: [12, 0, 0], ch: [8, 0, 0], nk: [0, 0, 0], hd: [-10, 0, 0], aR: [20, 66, 6, 44], aL: [28, 68, 6, 40], lL: [68, 9, -6, 76, -12, 0, 0], lR: [34, 9, -6, 78, -26, 0, 0], body: [340, 0, 0], cu: [-0.8, 0.8] },
  { t: 1, pel: [10, 0, 2], sp: [10, 0, 0], ch: [8, 0, 0], nk: [-4, 0, 0], hd: [-6, 0, 0], aR: [-26, 56, 0, 48], aL: [30, 56, 8, 50], lL: [48, 9, -6, 58, -8, 0, 0], lR: [8, 8, -6, 54, -24, 0, 0], body: [360, 0, 0] }]);
// Air dodge: flat out along the dash, one full turn about the long axis, arms wound in and then flung open.
export const CORK = clip([
  { t: 0, pel: [4, 0, 16], sp: [2, 0, 14], ch: [-4, 0, 18], nk: [-4, 0, -8], hd: [-14, 0, -8], aR: [118, 18, 10, 30], aL: [-34, 30, 0, 40], lL: [44, 6, -4, 72, -34, 0, 0], lR: [-8, 4, -4, 18, -46, 0, 0], body: [22, 0, 0], cu: [-0.3, 0.8] },
  { t: 0.16, pel: [0, 0, 6], sp: [0, 0, 10], ch: [-4, 0, 12], nk: [-8, 0, 0], hd: [-26, 0, 0], aR: [44, 4, 52, 104], aL: [36, 4, 52, 104], lL: [18, 3, -4, 44, -44, 0, 0], lR: [-6, 1, -4, 8, -48, 0, 0], body: [66, 0, -48], cu: [0.6, 0.8] },
  { t: 0.5, pel: [0, 0, 0], sp: [-2, 0, 6], ch: [-6, 0, 8], nk: [-10, 0, 0], hd: [-28, 0, 0], aR: [38, 0, 56, 112], aL: [32, 0, 56, 112], lL: [10, 2, -4, 30, -46, 0, 0], lR: [-8, 1, -4, 10, -48, 0, 0], body: [74, 0, -210] },
  { t: 0.74, pel: [2, 0, 0], sp: [0, 0, 0], ch: [-4, 0, 0], nk: [-10, 0, 0], hd: [-24, 0, 0], aR: [6, 62, 10, 50], aL: [10, 66, 10, 46], lL: [30, 6, -4, 52, -30, 0, 0], lR: [4, 5, -4, 40, -36, 0, 0], body: [52, 0, -328], cu: [-0.8, 0.8] },
  { t: 1, pel: [10, 0, 2], sp: [8, 0, 0], ch: [6, 0, 0], nk: [-4, 0, 0], hd: [-6, 0, 0], aR: [-26, 56, 0, 48], aL: [30, 56, 8, 50], lL: [48, 9, -6, 58, -8, 0, 0], lR: [8, 8, -6, 54, -24, 0, 0], body: [6, 0, -360] }]);
// Dodge roll: dive over the right shoulder, ball up on the back, one leg reaches through and pulls Ivaan back up into a run.
export const ROLL = clip([
  { t: 0, pel: [26, 0, 0], sp: [22, 0, 6], ch: [18, 0, 10], nk: [6, 0, 0], hd: [6, 0, 0], aR: [66, 16, 16, 46], aL: [96, 20, 10, 32], wL: [0, -30, 0], lL: [62, 6, -4, 96, -6, 0, 0], lR: [18, 5, -4, 58, -20, 0, 0], body: [14, 0, 0], cu: [-0.8, 0.8] },
  { t: 0.2, pel: [18, 0, 0], sp: [34, 0, 8], ch: [30, 0, 16], nk: [26, -8, 0], hd: [26, -8, 0], aR: [58, 12, 30, 84], aL: [84, 22, 16, 60], lL: [74, 7, -4, 78, -20, 0, 0], lR: [36, 6, -4, 40, -34, 0, 0], body: [92, 10, 0] },
  { t: 0.45, pel: [6, 0, 0], sp: [36, 0, 4], ch: [32, 0, 8], nk: [28, -4, 0], hd: [26, -4, 0], aR: [44, 18, 34, 92], aL: [46, 20, 34, 90], wL: [0, 0, 0], lL: [122, 8, -4, 128, -14, 0, 0], lR: [106, 7, -4, 112, -22, 0, 0], body: [204, 8, 0], cu: [0.2, 0.8] },
  { t: 0.7, pel: [6, 0, 0], sp: [30, 0, 0], ch: [26, 0, 0], nk: [14, 0, 0], hd: [6, 0, 0], aR: [30, 22, 26, 82], aL: [56, 18, 26, 70], lL: [120, 9, -4, 132, 4, 0, 0], lR: [92, 8, -4, 118, -10, 0, 0], body: [296, 2, 0] },
  { t: 1, pel: [24, 0, 4], sp: [16, 0, -4], ch: [14, 0, -8], nk: [-10, 0, 4], hd: [-20, 0, 4], aR: [-28, 24, 0, 66], aL: [48, 10, 28, 84], lL: [26, 5, -4, 88, 14, 0, 0], lR: [76, 6, -4, 96, 2, 0, 0], body: [360, 0, 0] }]);
// Vault: left hand down, hips up and over, both legs swing past on the right, right leg reaches for the floor.
export const VAULT = clip([
  { t: 0, pel: [22, 0, 6], sp: [12, 0, 4], ch: [10, 0, 8], nk: [-8, 0, -4], hd: [-12, 0, -6], aR: [-34, 30, 0, 62], aL: [66, 14, 4, 18], wL: [30, -44, 0], lR: [70, 8, -4, 88, -10, 0, 0], lL: [-24, 3, -4, 18, -40, 0, 0], body: [0, 0, 0], cu: [-1, 0.8] },
  { t: 0.24, pel: [30, 8, 10], sp: [14, -6, 6], ch: [10, -6, 10], nk: [-12, 6, -6], hd: [-22, 6, -10], aR: [10, 64, 6, 50], lR: [84, 26, -10, 74, -20, 0, 0], lL: [22, -12, -4, 62, -40, 0, 0], body: [6, -16, 0] },
  { t: 0.5, pel: [22, 10, 14], sp: [14, -8, 6], ch: [10, -8, 10], nk: [-12, 8, -8], hd: [-20, 6, -10], aR: [26, 82, 6, 38], lR: [84, 30, -10, 48, -16, 0, 0], lL: [72, -20, -4, 78, -26, 0, 0], body: [2, -22, 0] },
  { t: 0.74, pel: [12, 2, 2], sp: [10, -2, 0], ch: [8, -2, 0], nk: [-8, 2, 0], hd: [-12, 2, 0], aR: [22, 62, 6, 50], aL: [-20, 34, 0, 40], wL: [6, 0, 0], lR: [48, 10, -4, 26, 0, 0, 0], lL: [68, -4, -4, 92, -16, 0, 0], body: [0, -8, 0], cu: [-0.4, 0.8] },
  { t: 1, pel: [15, 0, 8], sp: [10, 0, -6], ch: [12, 0, -10], nk: [-10, 0, 4], hd: [-14, 0, 4], aR: [-38, 26, -6, 72], aL: [38, 8, 32, 90], lR: [24, 3, -4, 32, 4, 0, 0], lL: [6, 4, -4, 96, -18, 0, 0], body: [0, 0, 0], cu: [0, 0.8] }]);
// Climb: hands on the ledge, feet drive off the wall, chest over, right knee up, stand. The hands are held on the ledge by motion.js.
export const CLIMB = clip([
  { t: 0, pel: [6, 0, 0], sp: [-6, 0, 0], ch: [-8, 0, 0], nk: [-8, 0, 0], hd: [-18, 0, 0], aR: [150, 14, 0, 24], aL: [154, 14, 0, 24], lL: [58, 10, -10, 82, 14, 0, 0], lR: [18, 8, -10, 46, 6, 0, 0], cu: [-0.6, 0.8] },
  { t: 0.22, pel: [10, 0, 6], sp: [4, 0, 0], ch: [0, 0, 0], nk: [-8, 0, 0], hd: [-22, 0, 0], aR: [120, 18, 0, 70], aL: [124, 18, 0, 70], lL: [4, 8, -10, 20, -26, 0, 0], lR: [72, 12, -10, 96, 10, 0, 0] },
  { t: 0.44, pel: [30, 0, 4], sp: [18, 0, 0], ch: [14, 0, 0], nk: [-10, 0, 0], hd: [-26, 0, 0], aR: [44, 34, 0, 96], aL: [44, 34, 0, 96], lL: [10, 8, -8, 30, -34, 0, 0], lR: [38, 14, -10, 60, -20, 0, 0] },
  { t: 0.64, pel: [44, 0, -6], sp: [20, 0, 0], ch: [14, 0, 0], nk: [-14, 0, 0], hd: [-30, 0, 0], aR: [30, 22, 0, 34], aL: [30, 22, 0, 34], lL: [2, 6, -6, 44, -34, 0, 0], lR: [104, 16, -12, 122, 8, 0, 0] },
  { t: 0.84, pel: [26, 0, 6], sp: [16, 0, -4], ch: [12, 0, -6], nk: [-10, 0, 2], hd: [-20, 0, 2], aR: [-18, 24, 6, 50], aL: [34, 14, 22, 60], lL: [44, 6, -4, 92, -16, 0, 0], lR: [58, 6, -6, 80, 16, 0, 0], cu: [-0.2, 0.8] },
  { t: 1, hip: [0, -0.05, 0], pel: [8, 0, -6], sp: [8, 0, -2], ch: [8, 0, -4], nk: [-2, 0, 2], hd: [-8, 0, 4], aR: [-6, 18, 12, 32], aL: [14, 14, 22, 36], lL: [20, 4, -4, 30, 4, 0, 0], lR: [4, 5, -8, 18, 10, 0, 0] }]);
// Wall run, laid over the sprint: the hand by the wall skims it, the far arm balances. Keyed for a wall on the right.
export const WALL = { pel: [-3, 0, 0], sp: [-4, 7, -4], ch: [-4, 9, -8], hd: [4, 6, 0], near: [30, 34, 10, 62], far: [-8, 58, 4, 52] };

// ---------------------------------------------------------------- close combat. t = 0.42 to 0.44 is the frame that lands, set in melee.js
const guardR = [48, 12, 42, 116], guardL = [56, 14, 40, 112];
export const STRIKES = [
  // straight: left fist, driven from the back foot
  clip([
    { t: 0, hip: [0, -0.1, 0], pel: [6, 0, 4], sp: [8, 0, 4], ch: [8, 0, 4], nk: [-4, 0, -4], hd: [-8, 0, -6], aL: guardL, aR: guardR, wL: [0, 0, 0], cL: [0, 0], fL: [-0.13, 0.14, 0, 0, 6, 10], fR: [0.16, -0.18, 0, 16, 28, 18], cu: [1, 0.9] },
    { t: 0.2, hip: [0.01, -0.14, -0.06], pel: [6, 0, 18], sp: [10, 0, 12], ch: [10, 0, 18], nk: [-4, 0, -18], hd: [-10, 0, -22], aL: [18, 26, 26, 128], aR: guardR, cL: [0, -10] },
    { t: 0.42, hip: [-0.02, -0.17, 0.14], pel: [14, 0, -26], sp: [12, 0, -16], ch: [8, -4, -26], nk: [-6, 0, 26], hd: [-12, 4, 30], aL: [96, 20, 34, 6], aR: [18, 28, 36, 124], wL: [58, 0, 0], cL: [6, 16], fL: [-0.12, 0.36, 0, 0, -4, 8], fR: [0.15, -0.36, 0, 42, 24, 12] },
    { t: 0.6, hip: [-0.02, -0.165, 0.13], pel: [14, 0, -24], sp: [12, 0, -14], ch: [8, -4, -22], nk: [-6, 0, 24], hd: [-12, 4, 26], aL: [90, 20, 34, 16], aR: [22, 26, 36, 122], wL: [54, 0, 0], cL: [5, 13] },
    { t: 1, hip: [0, -0.1, 0.02], pel: [8, 0, -8], sp: [8, 0, -4], ch: [8, 0, -8], nk: [-4, 0, 8], hd: [-8, 0, 8], aL: [50, 14, 38, 104], aR: [42, 14, 40, 112], wL: [10, 0, 0], cL: [0, 0], fL: [-0.13, 0.2, 0, 0, 4, 10], fR: [0.16, -0.2, 0, 18, 28, 18] }], { through: [0.42] }),
  // elbow: right elbow whips across at head height as the hips turn through
  clip([
    { t: 0, hip: [0, -0.1, 0], pel: [8, 0, -8], sp: [8, 0, -4], ch: [8, 0, -8], nk: [-4, 0, 6], hd: [-8, 0, 8], aL: guardL, aR: guardR, cR: [0, 0], fL: [-0.13, 0.2, 0, 0, 4, 10], fR: [0.16, -0.18, 0, 18, 28, 18], cu: [1, 0.9] },
    { t: 0.2, hip: [0.02, -0.15, -0.05], pel: [6, 0, -24], sp: [8, 4, -14], ch: [6, 4, -20], nk: [-4, 0, 20], hd: [-8, 0, 24], aL: [70, 6, 34, 86], aR: [6, 74, 40, 128], cR: [4, -10] },
    { t: 0.42, hip: [0.0, -0.13, 0.15], pel: [10, 0, 30], sp: [8, -6, 20], ch: [6, -6, 30], nk: [-6, 4, -26], hd: [-10, 4, -30], aL: [16, 30, 40, 126], aR: [98, 66, 50, 138], cR: [10, 14], fL: [-0.14, 0.24, 0, 0, 16, 14], fR: [0.13, 0.06, 0, 40, 2, 8] },
    { t: 0.62, hip: [-0.01, -0.14, 0.15], pel: [12, 0, 40], sp: [10, -6, 24], ch: [8, -6, 36], nk: [-6, 4, -32], hd: [-10, 4, -36], aL: [12, 32, 40, 122], aR: [92, 44, 56, 136], cR: [8, 12] },
    { t: 1, hip: [0, -0.1, 0.02], pel: [8, 0, 8], sp: [8, 0, 4], ch: [8, 0, 6], nk: [-4, 0, -6], hd: [-8, 0, -8], aL: [44, 14, 40, 112], aR: [44, 14, 42, 116], cR: [0, 0], fL: [-0.14, 0.12, 0, 0, 10, 12], fR: [0.15, 0.0, 0, 20, 14, 14] }], { through: [0.42] }),
  // kick: right knee up, then a thrust through the heel with the body leaning away
  clip([
    { t: 0, hip: [0, -0.1, 0], pel: [8, 0, 6], sp: [8, 0, 2], ch: [8, 0, 4], nk: [-4, 0, -4], hd: [-8, 0, -6], aL: guardL, aR: guardR, fL: [-0.1, 0.1, 0, 0, 16, 12], lR: [10, 6, -6, 40, 4, 0, 0], cu: [1, 0.9] },
    { t: 0.24, hip: [-0.05, -0.08, 0.02], pel: [-4, -4, 10], sp: [18, 0, 2], ch: [14, 0, 4], nk: [-6, 0, -6], hd: [-10, 0, -8], aL: [62, 20, 34, 104], aR: [40, 26, 34, 104], fL: [-0.08, 0.04, 0, 4, 26, 12], lR: [108, 10, -6, 128, 14, 0, 0] },
    { t: 0.44, hip: [-0.07, -0.05, 0.06], pel: [-26, -6, 22], sp: [6, 4, -4], ch: [8, 4, -8], nk: [4, 0, -4], hd: [6, 0, -6], aL: [34, 46, 24, 78], aR: [-36, 42, 6, 44], fL: [-0.07, 0.02, 0, 14, 42, 12], lR: [92, 2, -4, 5, 14, 0, 0] },
    { t: 0.58, hip: [-0.07, -0.055, 0.06], pel: [-24, -6, 20], sp: [8, 4, -4], ch: [8, 4, -8], nk: [4, 0, -4], hd: [4, 0, -6], aL: [36, 44, 24, 80], aR: [-30, 40, 6, 48], fL: [-0.07, 0.02, 0, 12, 40, 12], lR: [90, 3, -4, 18, 14, 0, 0] },
    { t: 0.76, hip: [-0.04, -0.08, 0.05], pel: [0, -2, 12], sp: [12, 0, 0], ch: [10, 0, 0], nk: [-4, 0, -4], hd: [-6, 0, -6], aL: [50, 24, 34, 100], aR: [22, 24, 26, 92], lR: [74, 6, -6, 92, 8, 0, 0] },
    { t: 1, hip: [0, -0.11, 0.05], pel: [8, 0, 14], sp: [8, 0, 2], ch: [8, 0, 6], nk: [-4, 0, -8], hd: [-8, 0, -8], aL: [50, 14, 38, 108], aR: [44, 14, 42, 114], fL: [-0.1, -0.06, 0, 16, 24, 12], lR: [36, 4, -6, 34, 0, 0, 0] }]),
  // blade: the left hand draws from the belt, a full slash from high outside to low across, and a long follow-through
  clip([
    { t: 0, hip: [0, -0.12, 0], pel: [10, 0, 10], sp: [10, 0, 4], ch: [8, 0, 6], nk: [-4, 0, -8], hd: [-8, 0, -8], aL: [-20, 14, 40, 70], aR: guardR, wL: [0, 0, 0], cL: [0, 0], fL: [-0.13, 0.0, 0, 6, 12, 12], fR: [0.15, 0.1, 0, 0, 10, 10], cu: [0.9, 0.9] },
    { t: 0.24, hip: [-0.03, -0.1, -0.05], pel: [2, -4, 34], sp: [0, -6, 18], ch: [-6, -8, 26], nk: [-2, 4, -28], hd: [-4, 4, -34], aL: [118, 64, -30, 74], aR: [66, 14, 30, 58], wL: [0, -18, 18], cL: [14, -8], fL: [-0.17, -0.1, 0, 4, 34, 18], fR: [0.13, 0.2, 0.04, 0, 6, 8] },
    { t: 0.44, hip: [0.03, -0.24, 0.16], pel: [24, 4, -14], sp: [16, 4, -12], ch: [14, 4, -18], nk: [-10, 0, 18], hd: [-20, 0, 18], aL: [106, 34, 10, 12], aR: [-10, 42, 14, 60], wL: [20, 6, 0], cL: [6, 14], fL: [-0.17, -0.34, 0, 46, 24, 16], fR: [0.16, 0.38, 0, 0, 8, 12] },
    { t: 0.6, hip: [0.04, -0.29, 0.18], pel: [32, 6, -36], sp: [20, 6, -20], ch: [16, 6, -28], nk: [-12, 0, 28], hd: [-26, 0, 30], aL: [44, 2, 64, 30], aR: [-44, 44, 0, 36], wL: [34, 14, 0], cL: [2, 16], fL: [-0.16, -0.36, 0, 54, 22, 16], fR: [0.17, 0.38, 0, 0, 10, 14] },
    { t: 0.76, hip: [0.04, -0.27, 0.17], pel: [30, 5, -34], sp: [19, 5, -18], ch: [15, 5, -26], nk: [-12, 0, 26], hd: [-26, 0, 28], aL: [40, 4, 62, 36], aR: [-40, 42, 0, 38] },
    { t: 1, hip: [0, -0.1, 0.04], pel: [10, 0, -8], sp: [8, 0, -4], ch: [8, 0, -6], nk: [-4, 0, 6], hd: [-8, 0, 8], aL: [16, 14, 40, 60], aR: [4, 18, 18, 44], wL: [8, 0, 0], cL: [0, 0], fL: [-0.14, -0.16, 0, 18, 16, 14], fR: [0.16, 0.16, 0, 0, 10, 10] }]),
];
// Where a fist must be when the blow lands: hand (0 left, 1 right), start, contact and end of the reach, then right, up, forward from the feet.
export const REACH = [[0, 0.22, 0.42, 0.72, 0.02, 1.27, 0.88], null, null, null];
