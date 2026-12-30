// World collision, ray tests and grid pathfinding. Everything solid is an axis-aligned box.
export const solids = [];
export const softs = []; // hanging linen: blocks sight, never bullets

// What a level can change about the world. A plain level has one floor at height 0 that goes on for ever, and walls nobody gets over.
// layers: the height of each storey. over: how far above its top a wall still blocks. ground: the height of the ground at a point.
const PLAIN = { layers: [0], over: Infinity, ground: () => 0 };
let W0 = PLAIN;
export const setWorld = w => { W0 = { ...PLAIN, ...w }; stale = true; sizeGrid(); }; // grid: where the sheet of cells for finding paths lies, if the usual one is too small

export function addSolid(x0, y0, z0, x1, y1, z1, o = {}) {
  const b = { x0, y0, z0, x1, y1, z1, off: false, ...o };
  solids.push(b);
  return b;
}

// Which boxes stand in each square of the map, so that a ray or a step only looks at those. Boxes never move; they are only switched off.
const Q = 2, QM = 1; let stale = true, counted = -1, qx = 0, qz = 0, qw = 0, qh = 0, squares = [], tick = 0; const NONE = [];
function index() {
  if (!stale && counted === solids.length) return; stale = false; counted = solids.length; let x1 = -1e9, z1 = -1e9; qx = qz = 1e9;
  for (const b of solids) { qx = Math.min(qx, b.x0); qz = Math.min(qz, b.z0); x1 = Math.max(x1, b.x1); z1 = Math.max(z1, b.z1); } if (!solids.length) { squares = []; qw = qh = 0; return; }
  qx -= QM; qz -= QM; qw = Math.ceil((x1 + QM - qx) / Q); qh = Math.ceil((z1 + QM - qz) / Q); squares = Array.from({ length: qw * qh }, () => []);
  solids.forEach((b, i) => { b.nr = i; b.seen = 0; for (let z = Math.floor((b.z0 - QM - qz) / Q); z <= Math.min(qh - 1, Math.floor((b.z1 + QM - qz) / Q)); z++) for (let x = Math.floor((b.x0 - QM - qx) / Q); x <= Math.min(qw - 1, Math.floor((b.x1 + QM - qx) / Q)); x++) if (x >= 0 && z >= 0) squares[z * qw + x].push(b); });
}
export function around(x, z) { index(); const i = Math.floor((x - qx) / Q), j = Math.floor((z - qz) / Q); return i < 0 || j < 0 || i >= qw || j >= qh ? NONE : squares[j * qw + i]; } // every box within a metre of this point, and a few more

function rayBox(o, d, b, max) {
  let t0 = 0, t1 = max, ax = -1, s = 0;
  for (let i = 0; i < 3; i++) {
    const p = i === 0 ? o.x : i === 1 ? o.y : o.z;
    const v = i === 0 ? d.x : i === 1 ? d.y : d.z;
    const lo = i === 0 ? b.x0 : i === 1 ? b.y0 : b.z0;
    const hi = i === 0 ? b.x1 : i === 1 ? b.y1 : b.z1;
    if (Math.abs(v) < 1e-9) { if (p < lo || p > hi) return null; continue; }
    let a = (lo - p) / v, c = (hi - p) / v, sg = -1;
    if (a > c) { const q = a; a = c; c = q; sg = 1; }
    if (a > t0) { t0 = a; ax = i; s = sg; }
    if (c < t1) t1 = c;
    if (t0 > t1) return null;
  }
  return ax < 0 ? null : { t: t0, ax, s };
}

// opts: glass (stop at glass), soft (stop at linen), rail (stop at railings, which bullets and eyes pass), skip (a test for boxes to pass through)
export function raycast(o, d, max, opts = {}) {
  let best = null, t = max;
  index(); const n = ++tick; let i = Math.floor((o.x - qx) / Q), j = Math.floor((o.z - qz) / Q); const si = d.x > 0 ? 1 : -1, sj = d.z > 0 ? 1 : -1, di = Math.abs(d.x) > 1e-9 ? Q / Math.abs(d.x) : Infinity, dj = Math.abs(d.z) > 1e-9 ? Q / Math.abs(d.z) : Infinity;
  let ti = di === Infinity ? Infinity : ((i + (si > 0 ? 1 : 0)) * Q + qx - o.x) / d.x, tj = dj === Infinity ? Infinity : ((j + (sj > 0 ? 1 : 0)) * Q + qz - o.z) / d.z;
  for (let from = 0; from <= t;) { // square by square along the ray
    if (i >= 0 && j >= 0 && i < qw && j < qh) for (const b of squares[j * qw + i]) {
      if (b.seen === n) continue; b.seen = n; if (b.off || (b.glass && !opts.glass) || (b.rail && !opts.rail) || (opts.skip && opts.skip(b))) continue;
      const h = rayBox(o, d, b, t);
      if (h && (h.t < t || best && h.t === t && b.nr < best.box.nr)) { t = h.t; best = { t, box: b, ax: h.ax, s: h.s }; }
    } else if ((i < 0 && si < 0) || (j < 0 && sj < 0) || (i >= qw && si > 0) || (j >= qh && sj > 0)) break;
    if (ti === Infinity && tj === Infinity) break; if (ti < tj) { from = ti; ti += di; i += si; } else { from = tj; tj += dj; j += sj; }
  }
  if (d.y < 0) {
    const g = -o.y / d.y;
    if (g >= 0 && g < t && W0.ground(o.x + d.x * g, o.z + d.z * g) === 0) { t = g; best = { t, box: null, ax: 1, s: 1 }; }
  }
  if (opts.soft) for (const b of softs) {
    const h = rayBox(o, d, b, t);
    if (h && h.t < t) { t = h.t; best = { t, box: b, ax: h.ax, s: h.s }; }
  }
  return best;
}

export function clearLine(a, b, opts) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz) || 1e-6;
  return !raycast(a, { x: dx / l, y: dy / l, z: dz / l }, l - 0.02, opts);
}

export function groundAt(x, z, y, r = 0.15) {
  let g = W0.ground(x, z); if (g > y + 0.45) g = -60; // already below it: falling past the side of a building does not end on its floor
  for (const b of around(x, z)) {
    if (b.off || b.y1 <= g || b.y1 > y + 0.45) continue;
    if (x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r) g = b.y1;
  }
  return g;
}

// Keeps a head of height h under the ceiling. Returns true if it touched.
export function capHead(p, h) {
  for (const b of around(p.x, p.z)) if (b.ceil && p.y < b.y0 && p.y + h > b.y0 && p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1) { p.y = b.y0 - h; return true; }
  return false;
}

// Slides a vertical cylinder out of walls. Returns the last box touched.
export function pushOut(p, r, h, onHit) {
  let hit = null;
  for (let n = 0; n < 2; n++) for (const b of around(p.x, p.z)) {
    if (b.off || b.ceil || (b.wall ? p.y >= b.y1 + (b.over ?? W0.over) : b.y1 <= p.y + 0.45) || b.y0 >= p.y + h) continue; // walls block higher up too, ceilings only from below
    const cx = Math.max(b.x0, Math.min(p.x, b.x1)), cz = Math.max(b.z0, Math.min(p.z, b.z1));
    const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
    if (d2 >= r * r) continue;
    if (onHit && onHit(b)) continue;
    hit = b;
    if (d2 > 1e-9) { const d = Math.sqrt(d2); p.x = cx + dx / d * r; p.z = cz + dz / d * r; }
    else {
      const l = p.x - b.x0, q = b.x1 - p.x, f = p.z - b.z0, k = b.z1 - p.z, m = Math.min(l, q, f, k);
      if (m === l) p.x = b.x0 - r; else if (m === q) p.x = b.x1 + r; else if (m === f) p.z = b.z0 - r; else p.z = b.z1 + r;
    }
  }
  return hit;
}

// ---- grid -------------------------------------------------------------
// One sheet of cells for each storey. A cell is C metres wide and knows the height of its floor; stairs belong to the storey they rise from.
const C = 0.5, USUAL = [-16, -134, 64, 276]; let GX, GZ, W, H, N, MAX, hgt, open, gs, from, mark, shut, stamp = 0; // corner, cells across and along, storeys
function sizeGrid() { const [x, z, w, h] = W0.grid || USUAL, m = Math.max(3, W0.layers.length), same = w * h * m === N * MAX; GX = x; GZ = z; W = w; H = h; N = w * h; MAX = m; if (same) return; const n = N * MAX; hgt = new Float32Array(n); open = new Uint8Array(n); gs = new Float32Array(n); from = new Int32Array(n); mark = new Uint32Array(n); shut = new Uint32Array(n); stamp = 0; }
sizeGrid();
export const cellPos = i => ({ x: GX + (i % W + 0.5) * C, z: GZ + (Math.floor(i % N / W) + 0.5) * C, y: hgt[i] });
export function cellAt(x, z, y = 0) { // the cell whose floor is nearest to height y
  const i = Math.floor((x - GX) / C), j = Math.floor((z - GZ) / C); if (i < 0 || j < 0 || i >= W || j >= H) return -1;
  const c = j * W + i; let best = c, bd = 1e9;
  for (let k = 0; k < W0.layers.length; k++) { const q = c + k * N, d = Math.abs((open[q] ? hgt[q] : W0.layers[k]) - y) + (open[q] ? 0 : 0.8); if (d < bd) { bd = d; best = q; } }
  return best;
}
export function refreshGrid(x0, z0, x1, z1) {
  if (x0 === undefined) { x0 = GX; z0 = GZ; x1 = GX + W * C; z1 = GZ + H * C; stale = true; }
  const L = W0.layers;
  for (let j = Math.max(0, Math.floor((z0 - GZ) / C)); j < Math.min(H, Math.ceil((z1 - GZ) / C)); j++)
    for (let i = Math.max(0, Math.floor((x0 - GX) / C)); i < Math.min(W, Math.ceil((x1 - GX) / C)); i++) {
      const x = GX + (i + 0.5) * C, z = GZ + (j + 0.5) * C, here = around(x, z).filter(b => !b.off && x > b.x0 - 0.38 && x < b.x1 + 0.38 && z > b.z0 - 0.38 && z < b.z1 + 0.38);
      for (let k = 0; k < MAX; k++) {
        const c = j * W + i + k * N; if (k >= L.length) { open[c] = 0; continue; }
        const lo = k ? L[k] - 0.3 : -0.01, hi = k + 1 < L.length ? L[k + 1] - 0.3 : k ? L[k] + 4 : Infinity; let h = !k && W0.ground(x, z) === 0 ? 0 : -1, ok = 1;
        for (const b of here) if (b.walk && x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && b.y1 > h && b.y1 >= lo && b.y1 < hi) h = b.y1;
        if (h < 0) { open[c] = 0; continue; }
        for (const b of here) if ((!b.door || b.nav) && (!b.walk || b.slab) && b.y1 > h + 0.45 && b.y0 < h + 1.7) { ok = 0; break; }
        hgt[c] = h; open[c] = ok;
      }
    }
}
export const isOpen = i => i >= 0 && open[i] === 1;
export function nearestOpen(x, z, y = 0) {
  const c = cellAt(x, z, y);
  if (isOpen(c)) return c;
  for (let r = 1; r < 6; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
    if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue;
    const k = cellAt(x + a * C, z + b * C, y);
    if (isOpen(k) && (W0.layers.length < 2 || Math.abs(hgt[k] - y) < 2.7)) return k;
  }
  return -1;
}
// deny: a test for cells to keep out of. ay, by: the heights of the two ends.
export function findPath(ax, az, bx, bz, deny, ay = 0, by = 0) {
  const s = nearestOpen(ax, az, ay), e = nearestOpen(bx, bz, by), tall = W0.layers.length > 1, UP = tall ? 0.55 : 0.45; // two steps of a stair can meet in one cell
  if (s < 0 || e < 0) return null;
  stamp++;
  const ex = e % W, ez = Math.floor(e % N / W), eh = hgt[e];
  const est = i => { const a = Math.abs(i % W - ex), b = Math.abs(Math.floor(i % N / W) - ez), d = Math.max(a, b) + 0.41 * Math.min(a, b); return tall ? Math.max(d, Math.abs(hgt[i] - eh) * 3) : d; };
  const heap = [[est(s), s]];
  const push = n => { let i = heap.push(n) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= n[0]) break; heap[i] = heap[p]; i = p; } heap[i] = n; };
  const pop = () => {
    const top = heap[0], l = heap.pop();
    if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= l[0]) break; heap[i] = heap[c]; i = c; } heap[i] = l; }
    return top;
  };
  const step = (c, h, up, dn) => { for (let k = 0; k < W0.layers.length; k++) { const q = c + k * N; if (open[q] && hgt[q] - h <= up && hgt[q] - h >= dn) return q; } return -1; }; // the storey that can be reached from height h
  gs[s] = 0; mark[s] = stamp; from[s] = -1;
  while (heap.length) {
    const i = pop()[1];
    if (shut[i] === stamp) continue;
    shut[i] = stamp;
    if (i === e) {
      const out = [];
      for (let k = e; k >= 0; k = from[k]) out.push(cellPos(k));
      return out.reverse();
    }
    const f = i % N, x = i % W, z = Math.floor(f / W), h = hgt[i];
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dz || x + dx < 0 || x + dx >= W || z + dz < 0 || z + dz >= H) continue;
      const k = step(f + dz * W + dx, h, UP, -0.7);
      if (k < 0 || shut[k] === stamp || (deny && deny(k))) continue;
      if (dx && dz && (step(f + dx, h, UP, -UP) < 0 || step(f + dz * W, h, UP, -UP) < 0)) continue;
      const g = gs[i] + (dx && dz ? 1.41 : 1);
      if (mark[k] === stamp && gs[k] <= g) continue;
      mark[k] = stamp; gs[k] = g; from[k] = i; push([g + est(k), k]);
    }
  }
  return null;
}
// A spatial hash for entities that push each other apart: clear + add once per frame, then near() returns only the
// 3x3x3 neighbourhood. With a cell at least as big as the interaction distance, two interactors are never more than
// one cell apart, so nothing in range is missed. Keys stay exact (no collisions) for positions within +-512 cells.
export function makeHash(cell = 1.5) {
  const map = new Map(), OFF = 512, W = 1024;
  const key = (x, y, z) => (Math.floor(x / cell) + OFF) + (Math.floor(y / cell) + OFF) * W + (Math.floor(z / cell) + OFF) * W * W;
  return {
    clear: () => map.clear(),
    add: (e, x, y, z) => { const k = key(x, y, z); let b = map.get(k); if (!b) map.set(k, b = []); b.push(e); },
    near: (x, y, z, out) => { out.length = 0; const i = Math.floor(x / cell), j = Math.floor(y / cell), k = Math.floor(z / cell);
      for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (let c = k - 1; c <= k + 1; c++) { const bucket = map.get((a + OFF) + (b + OFF) * W + (c + OFF) * W * W); if (bucket) for (const e of bucket) out.push(e); }
      return out; }
  };
}
