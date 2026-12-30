// The building kit every level is made with. Heights are measured from the current floor, which base(y) sets; -z is the way forward.
import * as THREE from 'three';
import { addSolid, softs } from './physics.js';

export function makeKit(scene, { doors, cans, panes, linens, stations, pickups, props }) {
  let Y = 0; const base = y => { Y = y; };
  let bufs = {}; const sections = { '': bufs }; // merged geometry by bucket. A level can split its plain boxes into sections, such as one for each storey
  const section = id => { bufs = sections[id] ||= {}; };
  const col = new THREE.Color();
  const FACES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  function push(bucket, x0, y0, z0, x1, y1, z1, color, flatShade) {
    const b = bufs[bucket] ||= { p: [], n: [], c: [], i: [] };
    col.set(color);
    for (const [a, u, w] of FACES) {
      const base = b.p.length / 3, q = [];
      if (a) for (const [s, t] of [[0, 0], [1, 0], [1, 1], [0, 1]]) q.push([a > 0 ? x1 : x0, t ? y1 : y0, (a > 0 ? 1 - s : s) ? z1 : z0]);
      else if (u) for (const [s, t] of [[0, 0], [1, 0], [1, 1], [0, 1]]) q.push([s ? x1 : x0, u > 0 ? y1 : y0, (u > 0 ? 1 - t : t) ? z1 : z0]);
      else for (const [s, t] of [[0, 0], [1, 0], [1, 1], [0, 1]]) q.push([(w > 0 ? s : 1 - s) ? x1 : x0, t ? y1 : y0, w > 0 ? z1 : z0]);
      for (const v of q) {
        const k = flatShade ? 1 : 0.7 + 0.3 * Math.min(1, (v[1] - Y) / 2.2);
        b.p.push(...v); b.n.push(a, u, w); b.c.push(col.r * k, col.g * k, col.b * k);
      }
      b.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const S = (x0, y0, z0, x1, y1, z1, c, o) => { push('cast', x0, Y + y0, z0, x1, Y + y1, z1, c); return addSolid(x0, Y + y0, z0, x1, Y + y1, z1, o); };
  const solid = (x0, y0, z0, x1, y1, z1, o) => addSolid(x0, Y + y0, z0, x1, Y + y1, z1, o); // blocks, but draws nothing
  // a flight of steps: n of them from z0 toward dir, each run deep. full: solid down to the floor it starts on
  const RISE = 0.25, RUN = 0.42;
  function stairs(x0, x1, z0, dir, n, c, full) { for (let i = 0; i < n; i++) { const a = z0 + dir * i * RUN, b = a + dir * RUN; S(x0, full ? 0 : RISE * (i + 1) - 0.42, Math.min(a, b), x1, RISE * (i + 1), Math.max(a, b), c, { walk: true, step: true }); deco(x0, RISE * (i + 1), dir < 0 ? a - 0.05 : a, x1, RISE * (i + 1) + 0.008, dir < 0 ? a : a + 0.05, '#c8a05a'); } }
  // a glass railing, or one that follows a flight
  function rail(x0, z0, x1, z1, h = 1.05) { const l = Math.max(x1 - x0, z1 - z0), n = Math.max(1, Math.round(l / 1.9)), ax = x1 - x0 > z1 - z0, t = 0.035; addSolid(ax ? x0 : x0 - 0.06, Y, ax ? z0 - 0.06 : z0, ax ? x1 : x0 + 0.06, Y + h, ax ? z0 + 0.06 : z1, { rail: true }); for (let i = 0; i <= n; i++) { const x = ax ? x0 + l * i / n : x0, z = ax ? z0 : z0 + l * i / n; deco(x - t, 0, z - t, x + t, h, z + t, '#3b444c'); } deco(ax ? x0 : x0 - 0.05, h - 0.05, ax ? z0 - 0.05 : z0, ax ? x1 : x0 + 0.05, h + 0.02, ax ? z0 + 0.05 : z1, '#c8a05a'); sheet(ax ? x0 : x0 - 0.015, 0.12, ax ? z0 - 0.015 : z0, ax ? x1 : x0 + 0.015, h - 0.05, ax ? z0 + 0.015 : z1); }
  function stairRail(x, z0, dir, n) {
    for (let i = 0; i < n; i += 4) { const m = Math.min(4, n - i), a = z0 + dir * i * RUN, b = a + dir * m * RUN, y = RISE * i; addSolid(x - 0.05, Y + y, Math.min(a, b), x + 0.05, Y + y + RISE * m + 0.95, Math.max(a, b), { rail: true }); }
    for (let i = 0; i < n; i++) { const z = z0 + dir * (i + 0.5) * RUN, u = RISE * (i + 1); deco(x - 0.03, u, z - 0.03, x + 0.03, u + 0.93, z + 0.03, '#3b444c'); }
    slope(x - 0.05, x + 0.05, z0 + dir * 0.1, Y + RISE + 0.92 - RISE * (0.5 - 0.1 / RUN), z0 + dir * (n * RUN - 0.1), Y + RISE * n + 0.92 + RISE * (0.5 - 0.1 / RUN), 0.08, '#c8a05a');
  }
  function slope(x0, x1, za, ya, zb, yb, t, c) { // a bar that climbs from (za, ya) to (zb, yb), t thick
    const b = bufs.cast ||= { p: [], n: [], c: [], i: [] }, l = Math.hypot(zb - za, yb - ya), u = [0, (zb - za) / l * Math.sign(zb - za), -(yb - ya) / l * Math.sign(zb - za)], P = (x, e, h) => [x, (e ? yb : ya) + h * t, e ? zb : za]; col.set(c);
    const quad = (q, n) => { const f = b.p.length / 3, e = (i, k) => q[i][k] - q[0][k], w = [e(1, 1) * e(2, 2) - e(1, 2) * e(2, 1), e(1, 2) * e(2, 0) - e(1, 0) * e(2, 2), e(1, 0) * e(2, 1) - e(1, 1) * e(2, 0)]; if (w[0] * n[0] + w[1] * n[1] + w[2] * n[2] < 0) q.reverse(); for (const v of q) { b.p.push(...v); b.n.push(...n); b.c.push(col.r, col.g, col.b); } b.i.push(f, f + 1, f + 2, f, f + 2, f + 3); };
    quad([P(x0, 0, 1), P(x1, 0, 1), P(x1, 1, 1), P(x0, 1, 1)], u); quad([P(x0, 0, 0), P(x1, 0, 0), P(x1, 1, 0), P(x0, 1, 0)], u.map(v => -v)); for (const [x, s] of [[x0, -1], [x1, 1]]) quad([P(x, 0, 0), P(x, 1, 0), P(x, 1, 1), P(x, 0, 1)], [s, 0, 0]); for (const e of [0, 1]) quad([P(x0, e, 0), P(x1, e, 0), P(x1, e, 1), P(x0, e, 1)], [0, 0, (e ? 1 : -1) * Math.sign(zb - za)]);
  }
  const sheets = { p: [], i: [] }; // thin clear glass, drawn as one mesh
  function sheet(x0, y0, z0, x1, y1, z1) { const b = sheets, f = b.p.length / 3; y0 += Y; y1 += Y; if (x1 - x0 > z1 - z0) { const z = (z0 + z1) / 2; b.p.push(x0, y0, z, x1, y0, z, x1, y1, z, x0, y1, z); } else { const x = (x0 + x1) / 2; b.p.push(x, y0, z0, x, y0, z1, x, y1, z1, x, y1, z0); } b.i.push(f, f + 1, f + 2, f, f + 2, f + 3); }
  const deco = (x0, y0, z0, x1, y1, z1, c) => push('cast', x0, Y + y0, z0, x1, Y + y1, z1, c);
  const glow = (x0, y0, z0, x1, y1, z1, c) => push('glow', x0, Y + y0, z0, x1, Y + y1, z1, c, true);
  const ceil = (x0, z0, x1, z1, h, c) => { push('nocast', x0, Y + h, z0, x1, Y + h + 0.3, z1, c, true); addSolid(x0, Y + h, z0, x1, Y + h + 0.3, z1, { ceil: true }); };

  function floor(x0, z0, x1, z1, c1, line, tile = 2, draw = null) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const g = cv.getContext('2d'); g.fillStyle = c1; g.fillRect(0, 0, 128, 128); g.strokeStyle = line; g.lineWidth = 3; g.strokeRect(0, 0, 128, 128); draw?.(g);
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set((x1 - x0) / tile, (z1 - z0) / tile); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), new THREE.MeshLambertMaterial({ map: t }));
    m.material.userData.gloss = draw ? (line.length > 7 ? 0.3 : 0.6) : 0.35; m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, Y && Y + 0.012, (z0 + z1) / 2); m.receiveShadow = true; scene.add(m);
  }
  // wall along x (or z) with door gaps
  const wx = (x0, x1, z, h, c, gaps = [], dh = 2.7) => { let a = x0; for (const [g0, g1] of [...gaps, [x1, x1]]) { if (g0 > a) S(a, 0, z - 0.15, g0, h, z + 0.15, c, { wall: true }); if (g1 > g0) S(g0, dh, z - 0.15, g1, h, z + 0.15, c, { wall: true }); a = g1; } };
  const wz = (z0, z1, x, h, c, gaps = [], dh = 2.7) => { let a = z0; for (const [g0, g1] of [...gaps, [z1, z1]]) { if (g0 > a) S(x - 0.15, 0, a, x + 0.15, h, g0, c, { wall: true }); if (g1 > g0) S(x - 0.15, dh, g0, x + 0.15, h, g1, c, { wall: true }); a = g1; } };
  function sign(text, x, y, z, w, h, bg, fg, ry = 0, lit = true) {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = Math.round(1024 * h / w); const g = cv.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, 1024, cv.height); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = cv.height * 0.72; g.font = `800 ${fs}px "Sofia Sans Extra Condensed", "Arial Narrow", sans-serif`;
    const tw = g.measureText(text).width; if (tw > 940) { fs *= 940 / tw; g.font = `800 ${fs}px "Sofia Sans Extra Condensed", "Arial Narrow", sans-serif`; }
    g.fillText(text, 512, cv.height * 0.54);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit ? new THREE.MeshBasicMaterial({ map: t }) : new THREE.MeshLambertMaterial({ map: t }));
    m.position.set(x, Y + y, z); m.rotation.y = ry; scene.add(m);
  }
  const cylG = new THREE.CylinderGeometry(1, 1, 1, 18);
  const cylMesh = (r, h, c, x, y, z, rx = 0, rz = 0) => { const m = new THREE.Mesh(cylG, new THREE.MeshLambertMaterial({ color: c })); m.scale.set(r, h, r); m.position.set(x, Y + y, z); m.rotation.set(rx, 0, rz); m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  function can(x, z, y = 0) {
    y += Y; const base = Y; Y = 0; const g = new THREE.Group(), a = cylMesh(0.24, 0.95, '#e8472b', 0, 0.475, 0), b = cylMesh(0.245, 0.14, '#f4f6f2', 0, 0.6, 0), c = cylMesh(0.08, 0.14, '#2c363c', 0, 1.015, 0);
    Y = base; g.add(a, b, c); g.position.set(x, y, z); scene.add(g);
    const box = addSolid(x - 0.22, y, z - 0.22, x + 0.22, y + 1.08, z + 0.22); const o = { mesh: g, box, x, y, z, dead: false }; box.can = o; cans.push(o);
  }
  const glassM = new THREE.MeshLambertMaterial({ color: '#bfeee9', transparent: true, opacity: 0.26, side: THREE.DoubleSide, depthWrite: false });
  function pane(x0, z0, x1, z1, y0 = 0, y1 = 2.5) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), glassM); y0 += Y; y1 += Y; m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); scene.add(m);
    const box = addSolid(x0, y0, z0, x1, y1, z1, { glass: true }); const o = { mesh: m, box, dead: false }; box.pane = o; panes.push(o);
  }
  function linen(x0, x1, z, tint = '#ffffff') {
    const n = Math.round((x1 - x0) / 1.9), w = (x1 - x0) / n;
    deco(x0 - 0.3, 4.1, z - 0.03, x1 + 0.3, 4.17, z + 0.03, '#40565c');
    for (let i = 0; i < n; i++) {
      const g = new THREE.PlaneGeometry(w - 0.12, 3.35, 8, 10); g.translate(0, -1.675, 0);
      const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: tint, side: THREE.DoubleSide, emissive: tint, emissiveIntensity: 0.12, transparent: true }));
      m.position.set(x0 + w * (i + 0.5), Y + 4.1, z); m.castShadow = true; scene.add(m);
      linens.push({ mesh: m, base: g.attributes.position.array.slice(), ph: Math.random() * 6, push: 0, x: m.position.x, z });
      softs.push({ x0: x0 + w * i + 0.06, x1: x0 + w * (i + 1) - 0.06, y0: Y + 0.78, y1: Y + 4.1, z0: z - 0.03, z1: z + 0.03, off: false });
    }
  }
  function door(id, x0, x1, z, h, c) {
    const g = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, h, 0.16), new THREE.MeshLambertMaterial({ color: c })); g.position.set((x0 + x1) / 2, Y + h / 2, z); g.castShadow = true; scene.add(g);
    const lampM = new THREE.MeshBasicMaterial({ color: '#e8472b' });
    for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.09, 0.05), lampM); l.position.set((x0 + x1) / 2, Y + h + 0.14, z + s * 0.18); scene.add(l); }
    doors[id] = { mesh: g, lamp: lampM, h, y: Y, open: 0, want: 0, z, box: addSolid(x0, Y, z - 0.1, x1, Y + h, z + 0.1, { door: true }) };
  }
  function cart(x, z, c = '#f4f6f2') { S(x - 0.45, 0.16, z - 0.7, x + 0.45, 0.95, z + 0.7, '#4f8f8f'); deco(x - 0.4, 0.95, z - 0.62, x + 0.4, 1.08, z + 0.62, c); for (const a of [-1, 1]) for (const b of [-1, 1]) deco(x + a * 0.36 - 0.05, 0, z + b * 0.58 - 0.05, x + a * 0.36 + 0.05, 0.16, z + b * 0.58 + 0.05, '#1a2529'); }
  function crate(x, z, w = 0.6, h = 1.15, c = '#e3a72f') { S(x - w, 0, z - w, x + w, h, z + w, c); deco(x - w - 0.02, h * 0.45, z - w - 0.02, x + w + 0.02, h * 0.55, z + w + 0.02, '#b57d1c'); }
  const lamp = (x, z, h, w = 1.6, d = 0.22, c = '#fff8e6') => glow(x - w, h - 0.06, z - d, x + w, h - 0.01, z + d, c);
  function station(x, z, face) {
    S(x - 0.3, 0, z - 0.42, x + 0.3, 1.25, z + 0.42, '#f4f6f2'); glow(x + (face > 0 ? 0.3 : -0.32), 0.75, z - 0.3, x + (face > 0 ? 0.32 : -0.3), 1.15, z + 0.3, '#5fe0d3'); deco(x - 0.33, 1.25, z - 0.45, x + 0.33, 1.3, z + 0.45, '#e8472b');
    stations.push({ x: x + face * 0.6, y: Y, z, used: false });
  }
  const pk = (type, x, z, y = 0) => pickups.push({ type, x, y: Y + y, z });
  // One movable or breakable thing, given as plain boxes [x0, y0, z0, x1, y1, z1, colour]. glow: the last boxes that light themselves.
  function piece(boxes, glow = 0) {
    const keep = bufs; bufs = {}; boxes.forEach((b, i) => push(i >= boxes.length - glow ? 'glow' : 'cast', b[0], Y + b[1], b[2], b[3], Y + b[4], b[5], b[6], true));
    const g = new THREE.Group(); for (const m of meshes()) { m.frustumCulled = true; g.add(m); } bufs = keep; scene.add(g); return g;
  }
  // Furniture that a charge can smash. The first box is what blocks movement and bullets unless a size is given.
  function prop(boxes, solid = boxes[0], glow = 0) { const box = addSolid(solid[0], Y + solid[1], solid[2], solid[3], Y + solid[4], solid[5]), o = { mesh: piece(boxes, glow), box, color: boxes[0][6], dead: false }; box.prop = o; props.push(o); return o; }
  const meshes = () => Object.entries(bufs).map(([k, b]) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); g.setIndex(b.i);
    const m = new THREE.Mesh(g, k.startsWith('glow') ? new THREE.MeshBasicMaterial({ vertexColors: true }) : new THREE.MeshLambertMaterial({ vertexColors: true }));
    m.castShadow = k === 'cast'; m.receiveShadow = !k.startsWith('glow'); m.frustumCulled = false; m.userData.kind = k; return m;
  });
  function finish() { const out = {}; for (const id in sections) { bufs = sections[id]; out[id] = meshes(); for (const m of out[id]) scene.add(m); } if (sheets.i.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(sheets.p, 3)); g.setIndex(sheets.i); g.computeVertexNormals(); const m = new THREE.Mesh(g, glassM); m.frustumCulled = false; scene.add(m); } return out; } // the plain boxes become one mesh for each kind of surface in a section
  return { scene, base, section, push, S, solid, deco, glow, ceil, floor, wx, wz, sign, cylMesh, can, pane, linen, door, cart, crate, lamp, stairs, rail, stairRail, sheet, station, pk, piece, prop, finish };
}
