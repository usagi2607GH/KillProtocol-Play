// Controller support (standard mapping: Xbox, PlayStation and most Bluetooth pads).
import { held, look, mouse, keys, press, pressed, padStick, holdCrouch, holdUse, to, onDevice, lastDevice, padOn, pads, touchDevice, MAP } from './input.js';
import { NAMES, kindOf, cap } from './glyph.js';
export { padOn }; export let padSkills = false, padPick = false, padPickT = 0; // padSkills: LB or L1 is down. padPick: LB held for a pick, so the world eases into a stop until LB goes. padPickT: the same, eased 0 to 1 and back
const TAP = 0.35; let lbT = 0, picked = false; // a press of LB shorter than this casts the selected skill, unless it was used to pick one. picked: this hold has already chosen a skill
const PICK = { 2: 1, 3: 2, 0: 3, 1: 4 }, KEYS = { 1: 'x', 2: 'y', 3: 'a', 4: 'b', h: 'up', g: 'down', e: 'x', space: 'a' }; // with LB held: left, top, bottom and right pick skill 1 to 4
const PLAY = { 0: 'jump', 1: 'crouch', 5: 'roll', 10: 'sprint', 3: 'next', 12: 'heal', 13: 'k5', 14: 'prev', 15: 'next', 9: 'pause', 8: 'quest', 17: 'quest' }; // 17 is the touchpad on a PlayStation controller
const MENUS = ['end', 'station', 'dead', 'quest', 'pause', 'help', 'menu'];
// Some controllers the browser has no layout for report a trigger where the right stick should be, and it rests at the end of its axis. rest: those,
// which count as centred until they have been there once. left: where the axes were when another device took over. Worn sticks hang to one side, so
// a stick has to move from there to take back control.
const rest = {}, left = {}, moved = (p, i, from) => Math.abs(p.axes[i]) > 0.4 && Math.abs(p.axes[i] - (from[p.index]?.[i] || 0)) > 0.08;
// The triggers. Browsers call one pressed from about an eighth of the way, so a worn one that does not come all the way back, or one that reads half
// pulled until it is first moved, would keep firing while LT is held to aim. Here a pull is counted from where the trigger rests, and has to be a real one.
// twin: some controllers report LT on both triggers. If RT comes with LT in the same instant with the same value, and has never been seen on its own, it is LT.
const trig = {}, pulled = (p, i) => { const t = trig[p.index]; return !!t && t.on[i - 6] && !(i === 7 && t.twin); };
function triggers(p) {
  const v = [6, 7].map(i => { const b = p.buttons[i]; return b ? b.value || +b.pressed : 0; }), t = trig[p.index] ||= { rest: v.map(x => x < 0.98 ? x : 0), on: [false, false], twin: false, alone: false }, was = [...t.on];
  v.forEach((x, j) => { t.rest[j] = Math.min(t.rest[j], x); t.on[j] = (x - t.rest[j]) / (1 - t.rest[j]) > (t.on[j] ? 0.2 : 0.35); });
  if (t.on[1] && v[0] < 0.1) t.alone = true; if (!t.on[1] || t.alone) t.twin = false; else if (t.on[0] && !was[0] && !was[1] && Math.abs(v[0] - v[1]) < 0.005) t.twin = true;
}
const inUse = p => p.buttons.some((b, i) => i === 6 || i === 7 ? pulled(p, i) : b.pressed) || [0, 1, 2, 3].some(i => moved(p, i, rest)); // one controller can show up twice, so stay with the one being used
let was = [], navT = 0, cur = null, fails = false, stateWas = '', still = 9, idle = 9, sig = ''; // still: seconds since anything on it changed. idle: since it was last used
const curve = v => { const a = Math.abs(v); return a < 0.14 ? 0 : Math.sign(v) * ((a - 0.14) / 0.86) ** 1.8; };
function labels(id) { const kind = held.icons || kindOf(id), N = NAMES[kind]; document.body.dataset.pad = kind; document.querySelectorAll('kbd[data-k]').forEach(k => { const n = k.dataset.k; cap(k, padOn ? N[KEYS[n] || n] : n.toUpperCase(), padOn && kind); }); }
let shown = ''; export const relabel = () => labels(shown); // after the pause menu picks other icons
onDevice(kind => { for (const p of all()) left[p.index] = [...p.axes]; padSkills = padPick = false; padPickT = 0; document.body.classList.remove('skilling', 'picking'); if (kind !== 'pad') doubt = null; labels(shown); });
// Phones and some browsers also send a controller's buttons as key presses or clicks. Those must not count as a keyboard: one that comes
// while the controller is in use is dropped, and any other only counts if the controller stays quiet for a moment after it.
let doubt = null; function all() { try { return [...navigator.getGamepads?.() || []].filter(p => p && p.connected && p.buttons.length > 9); } catch { return []; } }
const live = pads.live = () => still < 1.5 && all().some(inUse); pads.quiet = () => idle > 1; pads.busy = () => padOn && (mouse.aim || mouse.fire || live()); // a stick that has hung in one place for a while is nobody's thumb
const REAL = /^(Key|Digit|Numpad|Arrow|Shift|Control|Space|Tab|Enter|Escape)/; // not the volume keys of a phone
addEventListener('keydown', ev => {
  if (!ev.isTrusted) return; if (live() || padOn && ev.repeat) { ev.stopImmediatePropagation(); ev.preventDefault(); return; }
  if (ev.repeat || !REAL.test(ev.code)) return; if (!all().length && !touchDevice) to('keys'); else doubt = { code: ev.code, t: 0.2 };
}, { capture: true });
function settle(dt) {
  if (!doubt) return; const c = doubt.code; if (live()) { doubt = null; keys[c] = false; pressed.delete(MAP[c]); if (c === 'KeyC') holdCrouch('key', false); if (c === 'KeyE') holdUse('key', false); } // it was the controller after all
  else if ((doubt.t -= dt) <= 0) { doubt = null; to('keys'); }
}
export function rumble(strong, ms) { if (!padOn || !cur) return; try { cur.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: strong * 0.6 })?.catch?.(() => {}); } catch {} }

// The next item in the direction pressed, as the eye sees it. Past the last row it goes round to the other end.
function step(list, from, x, y) {
  const turned = document.body.classList.contains('turned'), mid = e => { const r = e.getBoundingClientRect(), cx = r.x + r.width / 2, cy = r.y + r.height / 2; return turned ? [cy, -cx] : [cx, cy]; }, a = mid(from), at = list.filter(e => e !== from && e.offsetWidth).map(e => { const m = mid(e), dx = m[0] - a[0], dy = m[1] - a[1]; return { e, on: x ? dx * x : dy * y, off: Math.abs(x ? dy : dx) }; });
  const best = (l, f) => l.reduce((p, q) => !p || f(q) < f(p) ? q : p, null), ahead = x ? at.filter(q => q.on > 8 && q.off < 14) : at.filter(q => q.on > 8); if (ahead.length) { const near = Math.min(...ahead.map(q => q.on)); return (x ? best(ahead, q => q.on) : best(ahead.filter(q => q.on < near + 14), q => q.off)).e; } // the nearest row, then the nearest in it
  if (x) return from; const end = Math.min(...at.map(q => q.on)); return best(at.filter(q => q.on < end + 14), q => q.off)?.e || from;
}

export function pollPad(dt, state, nearUse, readied) {
  settle(dt); still += dt; idle += dt; if (state !== stateWas) { stateWas = state; navT = Infinity; } // a stick still held from before does not move the selection
  if (fails) return; let g = null; const here = all(); for (const i in rest) if (!here.some(p => p.index === +i)) { delete rest[i]; delete trig[i]; }
  for (const p of here) { triggers(p); rest[p.index] ||= p.axes.map((v, i) => p.mapping !== 'standard' && (i === 2 || i === 3) && Math.abs(v) > 0.98 ? v : 0); for (const m of [rest, left]) p.axes.forEach((v, i) => { if (m[p.index]?.[i] && Math.abs(v) < 0.3) m[p.index][i] = 0; }); }
  try { for (const p of navigator.getGamepads?.() || []) if (p && p.connected && p.buttons.length > 9) { if (cur && p.index === cur.index) { g = p; if (inUse(p)) break; } else if (!g || (inUse(p) && !inUse(g))) g = p; } } catch { fails = true; return; } // frame may forbid it
  if (!g) { padSkills = padPick = false; padPickT = 0; if (padOn) { to(lastDevice()); if (state === 'play') press('pause'); } was = []; cur = null; return; }
  cur = g; const now = g.buttons.map((b, i) => i === 6 || i === 7 ? pulled(g, i) : b.pressed || b.value > 0.35), hit = i => now[i] && !was[i], at = [0, 1, 2, 3].map(i => Math.abs(g.axes[i] || 0) > 0.4 && !moved(g, i, rest) ? 0 : g.axes[i] || 0), [lx, ly, rx, ry] = at, s = now.map(Number) + '|' + at.map(v => v.toFixed(2)); if (s !== sig) { sig = s; still = 0; } if (inUse(g)) idle = 0;
  let woke = false;
  if (!padOn && (now.some((b, i) => b && !was[i]) || at.some((v, i) => v && moved(g, i, left)))) { shown = g.id; woke = to('pad'); }
  if (!padOn) { was = now; return; } if (g.id !== shown && inUse(g)) labels(shown = g.id);
  if (state === 'play') {
    const l = Math.hypot(lx, ly), s = l < 0.18 ? 0 : Math.min(1, l / 0.9) / l; padStick.x = lx * s; padStick.y = ly * s; // many sticks never quite reach the edge
    look.x += curve(rx) * 1550 * dt; look.y += curve(ry) * 950 * dt;
    if (hit(7)) press('fire'); mouse.fire = now[7]; mouse.aim = now[6];
    const LB = padSkills = now[4]; document.body.classList.toggle('skilling', LB);
    // LB with a face button selects a skill and a tap of LB casts it. With quick cast on, LB with a face button casts at once
    if (hit(4)) { lbT = 0; picked = false; } if (LB) { lbT += dt; for (let i = 0; i < 4; i++) if (hit(i)) { press((held.quick ? 'k' : 'pick') + PICK[i]); lbT = TAP; picked = true; } if (hit(5)) { lbT = TAP; picked = true; } } else if (was[4]) { if (lbT < TAP) press('cast'); lbT = TAP; } padPick = LB && !held.quick; padPickT += ((padPick ? 1 : 0) - padPickT) * (1 - Math.exp(-dt * 6)); document.body.classList.toggle('picking', padPick); // from the press: the buttons light up at once, and the world stays frozen until LB goes, however many skills get picked. quick cast has no pick step, so no effect
    if (hit(2) && !LB) press(nearUse ? 'use' : 'reload');
    for (const i in PLAY) if (hit(i) && !(LB && i < 4)) press(+i === 5 && readied ? 'cancel' : PLAY[i]); // with a skill readied, RB or R1 puts it away instead of dodging
    holdCrouch('pad', now[1] && !LB); holdUse('pad', now[2] && !LB);
  } else if (state === 'intro') { lbT = TAP; padSkills = padPick = false; padPickT = 0; if ([0, 1, 9].some(hit)) press('skip');
  } else { lbT = TAP; padSkills = padPick = false; padPickT = 0; document.body.classList.remove('picking');
    {
      const box = MENUS.map(i => document.getElementById(i)).find(e => !e.hidden); const list = box ? [...box.querySelectorAll('button,input')].filter(e => !e.hidden) : [];
      if (list.length) { // on the first press on a controller nothing was marked as selected yet, so it only shows what is
        let i = list.indexOf(document.activeElement); if (i < 0) { (list.find(e => e.classList.contains('main')) || list[0]).focus(); woke = true; } if (woke) { navT = Infinity; was = now; return; } const f = list[i], range = f.type === 'range'; navT -= dt;
        const x = now[15] || lx > 0.6 ? 1 : now[14] || lx < -0.6 ? -1 : 0, y = now[13] || ly > 0.6 ? 1 : now[12] || ly < -0.6 ? -1 : 0;
        if (!x && !y) navT = 0; else if (navT <= 0) { navT = 0.24; if (range && x) { f.value = +f.value + x * 0.1; f.dispatchEvent(new Event('input')); } else step(list, f, y ? 0 : x, y).focus(); }
        if (hit(0) && !range) f.click(); else if (state === 'pause' && (hit(1) || hit(8) || hit(9) || hit(17))) document.getElementById('go').click(); else if (box?.id === 'help' && hit(1)) document.getElementById('helpok').click();
      }
    }
  }
  was = now;
}
