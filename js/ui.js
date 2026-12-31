// The in-game HUD. The objective is top left, hints are bottom left and everything about the player is bottom right,
// dimmed when nothing is happening. Only the crosshair and its hit marks use the middle. The shapes come from the implant on Ivaan's back.
import { mouse, held } from './input.js';
import { SKILLS } from './skills.js';
import { NAMES, cap } from './glyph.js';
export const $ = i => document.getElementById(i);
export const show = (i, on) => { $(i).hidden = !on; };
const NS = 'http://www.w3.org/2000/svg', clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const el = (tag, at, into) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); into?.append(e); return e; };
const set = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v; };
const cls = (e, c, on) => { if (e.classList.contains(c) !== !!on) e.classList.toggle(c, !!on); };
const medNs = [...document.querySelectorAll('.medn')], bagNs = [...document.querySelectorAll('.bagn')], bagsEl = $('bags'), crossEl = $('cross'); // cached: the HUD runs every frame
let kickWas = '';

// ---- messages ------------------------------------------------
let hitT = 0, toastT = 0;
export function toast(t) { $('toast').textContent = t; cls($('toast'), 'in', true); toastT = 2.6; }

// Subtitles: who speaks, the words, and for how long. Nobody has a recorded voice.
let sayT = 0; export function say(who, text, t = 3) { $('sayer').textContent = who; $('saytext').textContent = text; cls($('say'), 'in', true); sayT = t; }
export function hushed() { sayT = 0; cls($('say'), 'in', false); }
let titleT = 0; export function title(small = '', big = '', t = 0) { if (big) { set('titlesmall', small); set('titlebig', big); } titleT = t; cls($('title'), 'in', !!big); } // where and when a mission takes place
export function sayStep(dt) { if (titleT > 0 && (titleT -= dt) <= 0) cls($('title'), 'in', false); if (sayT > 0 && (sayT -= dt) <= 0) cls($('say'), 'in', false); }
export function fade(v, c = '#04090c') { const e = $('fade'); e.hidden = v <= 0; e.style.opacity = v; e.style.background = c; } // the whole picture to black, or to white in a flash

// ---- crosshair, hit marks and the direction of incoming fire ----------------------
export function hitMark(kind) { const x = $('cross'); x.dataset.hit = kind; hitT = kind === 'hit' ? 0.09 : 0.22; wake(); }
// The edge of the screen on the side the shot came from glows red.
const glows = [0, 1, 2].map(() => $('hurt').appendChild(document.createElement('i'))); let glow = 0;
export function hurtFrom(angle) {
  const g = glows[glow++ % glows.length], x = Math.sin(angle), y = -Math.cos(angle), m = Math.max(Math.abs(x), Math.abs(y));
  g.style.setProperty('--x', `${50 + 50 * x / m}%`); g.style.setProperty('--y', `${50 + 50 * y / m}%`); restart(g); wake();
}
const restart = e => { e.classList.remove('go'); void e.getBoundingClientRect(); e.classList.add('go'); };

const magMax = { pistol: 12, smg: 30, shotgun: 6, magnum: 6, drum: 60, flare: 1, dmr: 8 };

// ---- the implant: one triangle, like the one on Ivaan's back --------------------------------
// The frame is health in twelve marks, filling from the tip up the left side and round. The thin line inside is charge and the number is ammo.
// The skills are four small triangles against its left side, in the places of the buttons that pick them: left, top, bottom, right.
const S = 116, T = S * 0.866, X = 78, Y = 30, G = 5.8, OX = X - G, H = S / 2; // the big triangle, and the top corner of the small ones
const pathOf = p => 'M' + p.map(q => q.map(v => v.toFixed(2)).join(' ')).join('L') + 'Z';
const inset = (p, d) => { const cx = (p[0][0] + p[1][0] + p[2][0]) / 3, cy = (p[0][1] + p[1][1] + p[2][1]) / 3, r = Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) / 3.4641, k = (r - d) / r; return p.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k]); };
const BIG = [[X + H, Y + T], [X, Y], [X + S, Y]], MARKS = 12, fill = (id, f) => { const v = `${(clamp(f, 0, 1) * 100).toFixed(1)} 200`, e = $(id); if (e.getAttribute('stroke-dasharray') !== v) e.setAttribute('stroke-dasharray', v); };
$('plate').setAttribute('d', pathOf(BIG)); for (const e of document.querySelectorAll('#implant .back,#due,#life,#marks')) e.setAttribute('d', pathOf(inset(BIG, 2.5))); for (const i of ['charge', 'spent']) $(i).setAttribute('d', pathOf(inset(BIG, 10)));
$('marks').setAttribute('pathLength', MARKS); $('marks').setAttribute('stroke-dasharray', '.956 .044'); $('marks').setAttribute('stroke-dashoffset', '-.022');
let seen = null;

// ---- skills ----------------------------------------------------------------------------
const ICON = {
  slow: 'M0 -8A8 8 0 1 1 -7.6 2.4M0 -4V0.6L3.6 2.6', chain: 'M-7 4L0 -5L7 3M-7 4m-2.2 0a2.2 2.2 0 1 0 4.4 0a2.2 2.2 0 1 0 -4.4 0M0 -5m-2.2 0a2.2 2.2 0 1 0 4.4 0a2.2 2.2 0 1 0 -4.4 0M7 3m-2.2 0a2.2 2.2 0 1 0 4.4 0a2.2 2.2 0 1 0 -4.4 0',
  pulse: 'M-1.6 0a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0 -3.2 0M-4 -4.4A6 6 0 0 0 -4 4.4M4 -4.4A6 6 0 0 1 4 4.4M-7.2 -7A10 10 0 0 0 -7.2 7M7.2 -7A10 10 0 0 1 7.2 7', echo: 'M-3.5 -5.2a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0 -5.2 0M-5.6 6V3.4Q-5.6 0 -0.9 0Q3.8 0 3.8 3.4V6M5.2 -7.4a2.6 2.6 0 0 1 0 4.6M7.6 6V3.4Q7.6 1.2 6 0.4', other: 'M-6 -4H6L0 6Z',
};
const PLACE = [
  [[OX - H / 2, Y + T / 2], [OX, Y + T], [OX - H, Y + T]], [[OX, Y], [OX + H / 2, Y + T / 2], [OX - H / 2, Y + T / 2]],
  [[OX - H / 2, Y + T / 2], [OX + H / 2, Y + T / 2], [OX, Y + T]], [[OX + H / 2, Y + T / 2], [OX + H, Y + T], [OX, Y + T]],
];
// Every button sits the same distance outside the middle of its triangle's outer edge.
const OUT = 14.5, CAP = [[OX - H * 0.75 - OUT * 0.866, Y + T * 0.75 - OUT / 2], [OX - H * 0.25 - OUT * 0.866, Y + T * 0.25 - OUT / 2], [OX, Y + T + 9], [OX + H / 2 + 3, Y + T + 9]];
const at = (e, [x, y]) => { e.style.left = `${x}px`; e.style.top = `${y}px`; };
const slots = PLACE.map((tri, i) => {
  const s = SKILLS[i], g = el('g', { class: 'skill' }, $('skills')), p = inset(tri, 3.6), d = pathOf(p), cx = (tri[0][0] + tri[1][0] + tri[2][0]) / 3, cy = (tri[0][1] + tri[1][1] + tri[2][1]) / 3, top = Math.min(...p.map(q => q[1])), base = Math.max(...p.map(q => q[1]));
  el('path', { d, class: 'tri' }, g); const clip = el('clipPath', { id: `rise${i}` }, g), rise = el('rect', { x: cx - 40, y: base, width: 80, height: 60 }, clip); el('path', { d, class: 'rise', 'clip-path': `url(#rise${i})` }, g);
  el('path', { d: ICON[s.id] || ICON.other, class: 'ico', transform: `translate(${cx.toFixed(1)} ${(cy + (i === 2 ? -1.5 : 1.5)).toFixed(1)}) scale(.86)` }, g); const n = el('text', { x: cx, y: cy + 7, class: 'secs' }, g);
  const k = document.querySelector(`#caps [data-slot="${i + 1}"]`); at(k, CAP[i]); return { g, k, n, rise, top, base, was: false };
});
const pad = () => document.body.classList.contains('pad') && document.body.dataset.pad, key = (id, k) => cap($(id), pad() ? NAMES[pad()][k] : 'Click', pad());

// ---- keys inside hints, drawn as keycaps or controller buttons (the text itself stays the same) --------------------
const KEY = /\b(Shift|Space|Ctrl|LMB|RMB|LT|RT|LB|RB|L1|L2|R1|R2|ZL|ZR|Cross|Circle|Square|Triangle|D-pad up|D-pad down|left stick|right mouse button|[A-Z1-4])\b(?!')/;
let hintWas = '', hintPad = null;
function hintKeys() {
  const h = $('hint'), t = h.textContent, k = pad(); if (t === hintWas && k === hintPad) return; hintWas = t; hintPad = k;
  h.replaceChildren(...t.split(KEY).map((s, i) => i % 2 ? cap(document.createElement('kbd'), s, k) : s));
}

// ---- on-screen buttons: only the ones that would do something now, named after what they would do -----------------------
const GLYPH = {
  Attack: 'M-8 8L6 -6M6 -6V-9.5H9.5V-6L6 -6M-8.5 3.5L-3.5 8.5', Execute: 'M0 10V-3L-3 -6V-10H3V-6L0 -3M-5 0H5', Shoot: 'M-7 0a7 7 0 1 0 14 0a7 7 0 1 0 -14 0M0 -10V-4M0 4V10M-10 0H-4M4 0H10', Cast: 'M-7 -5H7L0 8Z', Throw: 'M-8 6Q-3 -8 7 -4M3 -8L8 -4L3 0',
  Jump: 'M-7 1L0 -6L7 1M-7 8L0 1L7 8', Dodge: 'M-8 -6L-2 0L-8 6M0 -6L6 0L0 6', Crouch: 'M-7 -5L0 2L7 -5M-8 7H8', Stand: 'M-7 3L0 -4L7 3M-8 8H8', Slide: 'M-9 -4L6 5M6 5V-1M6 5H0M-9 9H9', Cover: 'M-8 8V-8H-3V8ZM8 0H1M4 -3L1 0L4 3', Leave: 'M-8 8V-8H-3V8ZM1 0H8M5 -3L8 0L5 3',
  'Let go': 'M-6 -6L6 6M6 -6L-6 6', Heal: 'M0 -7V7M-7 0H7', Slow: ICON.slow, Chain: ICON.chain, Pulse: ICON.pulse, Echo: ICON.echo, Blood: 'M0 -9Q7 0 5 4A5.5 5.5 0 0 1 -5 4Q-7 0 0 -9Z',
};
const BTN = Object.fromEntries([...document.querySelectorAll('#touch [data-act]')].map(e => { if (!e.classList.contains('t')) return [e.dataset.act, e]; const g = el('svg', { viewBox: '-12 -12 24 24', 'aria-hidden': 'true' }), t = document.createElement('span'); el('path', {}, g); e.prepend(g, t); return [e.dataset.act, e]; }));
const name = (e, t, label = t) => { if (e.dataset.is !== t) { e.dataset.is = t; e.querySelector('path').setAttribute('d', GLYPH[t]); } const n = e.querySelector('span'); if (n.textContent !== label) n.textContent = label; };
name(BTN.jump, 'Jump'); name(BTN.roll, 'Dodge'); name(BTN.letgo, 'Let go'); name(BTN.heal, 'Heal'); name(BTN.k5, 'Blood');
function buttons(t, G, P, ready) {
  const on = (a, v) => cls(BTN[a], 'none', !v);
  name(BTN.fire, ready ? ready.id === 'blood' ? 'Throw' : 'Cast' : G.exe ? 'Execute' : (t.lock || t.free) && !t.close ? 'Shoot' : 'Attack');
  name(BTN.crouch, P.mode === 'cover' ? 'Leave' : P.sprint ? 'Slide' : t.cover ? 'Cover' : P.crouch ? 'Stand' : 'Crouch'); cls(BTN.crouch, 'tip', t.cover && !P.sprint); on('letgo', t.lock);
  SKILLS.forEach((s, i) => { const a = 'k' + (i + 1), wait = s.cd > 0; on(a, s.have && (s.on || ready === s || (s.id === 'blood' ? t.blood : s.id === 'chain' ? wait ? t.hot : t.chain : t.hot && (s.id !== 'slow' || P.charge >= 8)))); cls(BTN[a], 'wait', wait); cls(BTN[a], 'act', s.on || ready === s); if (s.id !== 'blood') name(BTN[a], LABEL[s.id], wait ? String(Math.ceil(s.cd)) : LABEL[s.id]); });
  on('next', Object.values(P.guns).filter(g => g.have).length > 1); on('heal', P.meds > 0 && P.hp < P.maxHp * 0.75 && P.healing <= 0 && !(P.inject > 0));
}
const LABEL = { slow: 'Slow', chain: 'Chain', pulse: 'Pulse', echo: 'Echo' };

// ---- every frame ---------------------------------------------------------------------------
let awake = 0, gunT = 0, skillT = 0, objT = 0, objWas = '', gunWas = '', magWas = 0, kick = 0, bossSeen = 1, selWas = -1; const wake = (t = 4) => { awake = Math.max(awake, t); };
function skillHeld() { if (!pad()) return false; try { for (const p of navigator.getGamepads()) if (p?.buttons[4]?.pressed) return true; } catch {} return false; } // LB or L1

// Reads the skills from SKILLS, the one waiting to be cast from P.ready, and the execution marker from G.exe.
export function hud(dt, G, P, boss, prompt, objective, film, thumb) { // film: the level has the camera. thumb: what the on-screen buttons go by, on a touch screen
  const w = P.guns[P.w], ready = SKILLS.find(s => s.id === P.ready), low = P.hp < P.maxHp * 0.33, h = $('hud');
  if (hitT > 0 && (hitT -= dt) <= 0) $('cross').dataset.hit = '';
  if (toastT > 0 && (toastT -= dt) <= 0) cls($('toast'), 'in', false);
  if (mouse.aim || P.strike || boss || ready || P.slow || P.chain) wake();
  awake -= dt; gunT -= dt; cls(h, 'awake', awake > 0); cls(h, 'film', !!G.killcam || film || P.mode === 'exec' || P.hp <= 0); cls(document.body, 'film', film); cls(h, 'low', low); cls(document.body, 'low', low && P.hp > 0);
  cls(document.body, 'slowed', G.ts < 0.6); cls(document.body, 'aiming', mouse.aim); cls($('cross'), 'locked', !!thumb && thumb.lock); if (thumb) buttons(thumb, G, P, ready);

  // rounds
  const max = Math.max(magMax[P.w] || 1, w.mag);
  if (gunWas !== P.w) { gunWas = P.w; gunT = 2.2; $('cross').dataset.gun = P.w; magWas = w.mag; } if (P.reload > 0) gunT = Math.max(gunT, 0.7);
  if (w.mag < magWas) kick = 1; magWas = w.mag; kick *= Math.exp(-dt * 11); { const v = kick.toFixed(2); if (v !== kickWas) { kickWas = v; crossEl.style.setProperty('--kick', v); } }
  const full = Math.min(max, w.mag + w.res), k = P.reload > 0 && P.relMax ? 1 - P.reload / P.relMax : 0, lit = P.reload > 0 ? w.mag + Math.floor((full - w.mag) * k) : w.mag;
  cls($('mag'), 'few', w.mag <= max * 0.25 && P.reload <= 0); set('mag', String(lit)); set('res', w.res === Infinity ? '' : String(w.res));
  cls(h, 'armed', mouse.aim || gunT > 0 || !!P.chain);
  fill('charge', P.charge / 100);

  // vitals
  const hp = Math.max(0, P.hp), heal = Math.min(P.maxHp, hp + Math.max(0, P.inject > 0 ? 45 : P.healing)); fill('life', hp > 0 ? Math.max(0.02, hp / P.maxHp) : 0); fill('due', P.healing > 0 || P.inject > 0 ? heal / P.maxHp : 0);
  if (seen !== null && hp < seen - 0.5) restart($('self')); seen = hp;
  cls(h, 'hurting', hp < P.maxHp - 0.5 || P.healing > 0 || P.slow); cls($('heal'), 'none', P.meds < 1); cls($('heal'), 'ask', P.meds > 0 && hp < P.maxHp * 0.5 && P.healing <= 0); for (const e of medNs) { const v = String(P.meds); if (e.textContent !== v) e.textContent = v; }
  { const noBags = !P.bags; if (bagsEl.hidden !== noBags) bagsEl.hidden = noBags; } for (const e of bagNs) { const v = String(P.bags || 0); if (e.textContent !== v) e.textContent = v; }

  { const v = $('vital'), f = `scaleX(${hp / P.maxHp})`; if (v.style.transform !== f) v.style.transform = f; } // the plain bar of the prologue

  // skills
  SKILLS.forEach((s, i) => {
    const o = slots[i]; if (!o) return; const wait = s.cd > 0; cls(o.g, 'none', !s.have); cls(o.k, 'none', !s.have); cls(o.g, 'wait', wait); cls(o.g, 'on', s.on); cls(o.g, 'ready', ready === s); cls(o.g, 'sel', P.sel === s.id); cls(o.g, 'no', !wait && !s.on && P.charge < (s.cost || 0));
    o.rise.setAttribute('y', (wait ? o.top + (o.base - o.top) * s.cd / s.cdMax : o.base).toFixed(1)); const n = wait ? String(Math.ceil(s.cd)) : ''; if (o.n.textContent !== n) o.n.textContent = n;
    if (o.was && !wait) { restart(o.g); skillT = Math.max(skillT, 2.5); } if (!o.was && wait) skillT = Math.max(skillT, 2.5); o.was = wait;
  });
  cls(h, 'readied', !!ready); if (ready) set('readyname', ready.id === 'blood' ? 'Throw the blood bag' : `Cast ${ready.name}`); key('castkey', 'r'); key('execkey', 'r'); const sel = SKILLS.findIndex(s => s.id === P.sel); if (selWas !== sel && CAP[sel]) { selWas = sel; at($('castcap'), CAP[sel]); }
  if (ready || skillHeld() || SKILLS.some(s => s.on)) skillT = Math.max(skillT, 0.6); skillT -= dt; cls(h, 'skilled', skillT > 0);
  cls(h, 'quick', held.quick); const exe = !ready && !!G.exe; $('exec').hidden = !exe; cls($('cross'), 'exe', exe);
  // Holt, or Dr. Lindqvist, who also has a thin meter that fills until he is stunned and then runs out
  $('boss').hidden = !boss; if (boss) { set('bossname', boss.name || 'Holt'); const st = boss.stun ?? 0; cls($('boss'), 'doc', !!boss.name); cls($('boss'), 'reels', st > 0.01); cls($('boss'), 'open', !!boss.open); $('bossstun').style.transform = `scaleX(${st})`; const f = Math.max(0, boss.hp / boss.maxHp); $('bosshp').style.transform = `scaleX(${f})`; bossSeen = f > bossSeen ? f : bossSeen + (f - bossSeen) * (1 - Math.exp(-dt * 2.5)); $('bosslag').style.transform = `scaleX(${bossSeen})`; $('bosssh').style.transform = `scaleX(${Math.max(0, boss.shield / 300)})`; cls($('boss'), 'shut', boss.shield > 0); }

  // words
  $('prompt').hidden = !prompt; if (prompt) set('ptext', prompt); hintKeys();
  if (objective !== objWas) { objWas = objective; objT = 7; set('obj', objective); } objT -= dt; cls($('top'), 'in', objT > 0);
}
