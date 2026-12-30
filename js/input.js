// Keyboard + mouse, and on-screen controls for touch.
import { view, local } from './view.js';
export const keys = {}, look = { x: 0, y: 0 }, stick = { x: 0, y: 0, over: false }, pressed = new Set();
export const mouse = { fire: false, aim: false, locked: false, sens: 1, auto: false }; // auto: the lock-on of lockon.js is pulling the trigger
export const held = { crouch: false, use: false, auto: false, quick: false, icons: '' }; // crouch button down; controller auto sprint, quick skill cast and button icons ('' goes by the controller), all set in the pause menu
const down = { key: false, pad: false, touch: false };
export const holdCrouch = (who, on) => { down[who] = on; held.crouch = down.key || down.pad || down.touch; };
const usedBy = { key: false, pad: false, touch: false };
export const holdUse = (who, on) => { usedBy[who] = on; held.use = usedBy.key || usedBy.pad || usedBy.touch; }; // some things are done by holding the use button
// One device is in use at a time: keys (with the mouse), touch or pad. All switching goes through to(), which lets go of everything the last one
// was holding, so auto-fire, a lock-on, a held button or a tilted stick can never carry over to the next.
export let touch = false, padOn = false;
export const touchDevice = matchMedia('(pointer: coarse)').matches; // phones and tablets never start on keyboard hints
let device = 'keys', last = touchDevice ? 'touch' : 'keys'; const subs = [];
export const onDevice = f => subs.push(f), lastDevice = () => last; // lastDevice: what to go back to when a controller switches off
export const pads = { live: () => false, busy: () => false, quiet: () => true }; // filled in by pad.js: is a controller being pressed right now, and has it been left alone for a moment
export const thumb = { down: false, hit: false, up: false }; // the Attack button on a touch screen. lockon.js decides what a tap or a hold of it does
export const taps = [], flicks = [], drag = { x: 0, y: 0, on: false, t: 0 }; // touch: quick taps on the picture, quick swipes (-1 left, 1 right), and the finger that is looking round
export const pointer = { type: '' }; // mouse, touch or pen: what the last press on the page came from
const TAP = 0.26, TAPMOVE = 14, FLICK = 0.26, FLICKMIN = 44; // seconds and pixels
export const padStick = { x: 0, y: 0 };
export const MAP = { Space: 'jump', KeyC: 'crouch', KeyQ: 'roll', ShiftLeft: 'sprint', ShiftRight: 'sprint', KeyX: 'next', KeyR: 'reload', KeyH: 'heal', KeyE: 'use', Digit1: 'k1', Digit2: 'k2', Digit3: 'k3', Digit4: 'k4', KeyG: 'k5', Escape: 'pause', KeyP: 'pause', Tab: 'quest' };
export const press = n => pressed.add(n);
const raw = { fire: false, aim: false }; // the mouse buttons as they are, whichever device is in use
let ids = {}; const fingers = all => { for (const n in ids) if (all || ids[n].b) { ids[n].b?.classList.remove('on'); delete ids[n]; } if (all) { pad.style.opacity = 0; knob.style.transform = ''; } pad.classList.remove('over'); }; // a thumb on the stick stays there through a pause
const pad = document.getElementById('pad'), knob = document.getElementById('knob');
const freeKeys = () => { for (const k in keys) keys[k] = false; raw.fire = raw.aim = false; holdCrouch('key', false); holdUse('key', false); pressed.clear(); };
const freeRest = () => { mouse.fire = mouse.aim = mouse.auto = false; taps.length = flicks.length = 0; thumb.down = thumb.hit = thumb.up = drag.on = stick.over = false; stick.x = stick.y = padStick.x = padStick.y = look.x = look.y = 0; for (const k of ['pad', 'touch']) { holdCrouch(k, false); holdUse(k, false); } };
export function clearInput() { freeKeys(); freeRest(); fingers(false); }
export function to(kind) {
  if (kind === device) return false; device = kind; if (kind !== 'pad') last = kind; touch = kind === 'touch'; padOn = kind === 'pad'; document.body.classList.toggle('touch', touch); document.body.classList.toggle('pad', padOn);
  freeRest(); fingers(true); if (kind === 'keys') { mouse.fire = raw.fire; mouse.aim = raw.aim; } else freeKeys(); // the key or mouse button that made the switch is still down
  for (const f of subs) f(kind); return true;
}
if (touchDevice) to('touch');

export function initInput(canvas, isPlaying, onUnlock) {
  addEventListener('keydown', e => {
    if (!isPlaying()) return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.code)) e.preventDefault();
    keys[e.code] = true; if (e.code === 'KeyC') holdCrouch('key', true); if (e.code === 'KeyE') holdUse('key', true); if (!e.repeat && MAP[e.code]) press(MAP[e.code]);
  });
  addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'KeyC') holdCrouch('key', false); if (e.code === 'KeyE') holdUse('key', false); });
  addEventListener('blur', clearInput);
  addEventListener('contextmenu', e => { if (isPlaying()) e.preventDefault(); });
  addEventListener('mousedown', e => {
    if (!isPlaying() || touch || padOn || e.target.closest('button')) return;
    if (!mouse.locked) lock(canvas);
    if (e.button === 0) { mouse.fire = raw.fire = true; press('fire'); } if (e.button === 2) mouse.aim = raw.aim = true;
  });
  addEventListener('mouseup', e => { if (e.button === 0) raw.fire = false; if (e.button === 2) raw.aim = false; if (touch || padOn) return; if (e.button === 0) mouse.fire = false; if (e.button === 2) mouse.aim = false; });
  addEventListener('mousemove', e => { if (isPlaying() && !touch && !padOn) { look.x += Math.max(-250, Math.min(250, e.movementX)); look.y += Math.max(-250, Math.min(250, e.movementY)); } });
  addEventListener('wheel', e => { if (isPlaying() && !touch && !padOn) press(e.deltaY > 0 ? 'next' : 'prev'); }, { passive: true });
  document.addEventListener('pointerlockchange', () => { const was = mouse.locked; mouse.locked = document.pointerLockElement === canvas; if (was && !mouse.locked && !touch) onUnlock(); });
  document.addEventListener('pointerlockerror', () => {});

  // Which device a press or a move comes from. In the menus the switch waits for the click, because the help text changes with the device and
  // would move the button away from under the finger.
  let later = null, gone = 0, goneAt = 0; const now = () => performance.now() / 1000, area = document.getElementById('touch');
  addEventListener('pointerdown', e => {
    if (!e.isTrusted) return; const m = e.pointerType === 'mouse', kind = m && !(touchDevice && device !== 'keys') ? 'keys' : 'touch'; // on a phone a mouse works like a finger, unless a keyboard is in use
    pointer.type = e.pointerType; if (!m && e.isPrimary && Object.keys(ids).length) { fingers(true); freeRest(); } // the first finger down: whatever was left over from before has gone
    if (m && pads.live()) return; if (!m && isPlaying() && pads.busy()) return; // a palm on the screen while the controller is being used is not a change of mind
    if (kind === device) { later = null; return; } if (!isPlaying()) { later = kind; return; }
    later = null; to(kind); if (touch && !e.target.closest('#touch,#prompt,#pausebtn')) { finger(e, true); try { area.setPointerCapture(e.pointerId); } catch {} } // the on-screen controls have only just appeared
  }, { capture: true });
  addEventListener('click', e => { if (later && (e.detail || !e.isTrusted)) { const k = later; later = null; to(k); } }, { capture: true });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { const k = later; if (k) setTimeout(() => { if (later === k) { later = null; to(k); } }, 350); }, { capture: true });
  addEventListener('pointermove', e => { // a mouse that is really being moved, not nudged
    if (!e.isTrusted || e.pointerType !== 'mouse' || touchDevice || device === 'keys' || e.buttons || !pads.quiet()) return; const t = now(); if (t - goneAt > 0.5) gone = 0; goneAt = t; if ((gone += Math.abs(e.movementX) + Math.abs(e.movementY)) > 80) { gone = 0; to('keys'); }
  }, { capture: true });
  // Browsers send no click for a second finger, and now and then none for a first one after a long hold. Without this a menu would ignore the
  // right thumb while the left one is still down. A click that does come late is not counted twice.
  let clicked = -9, made = null, madeAt = -9;
  addEventListener('click', e => { if (!e.isTrusted) return; clicked = now(); if (made && made.contains(e.target) && now() - madeAt < 0.6) { e.stopImmediatePropagation(); e.preventDefault(); } made = null; }, { capture: true });
  addEventListener('pointerup', e => {
    if (e.pointerType !== 'touch' || !e.isTrusted || isPlaying()) return; const b = e.target.closest?.('button'), q = document.elementFromPoint(e.clientX, e.clientY)?.closest('button'), t = now(); if (!b || b !== q) return;
    setTimeout(() => { if (clicked < t && !isPlaying() && b.offsetWidth) { made = b; madeAt = now(); b.click(); } }, e.isPrimary ? 150 : 0);
  });

  function finger(e, blind) { // blind: the buttons were not on the screen yet, so this finger only moves or looks
    const b = !blind && e.target.closest('[data-act]'), { x, y } = local(e), at = { x, y, x0: x, y0: y, t: blind ? -9 : now(), far: 0 };
    if (b) {
      const a = b.dataset.act; b.classList.add('on');
      if (a === 'fire') { thumb.down = thumb.hit = true; thumb.up = false; ids[e.pointerId] = { k: 'fire', b, ...at }; }
      else { press(a); if (a === 'crouch') holdCrouch('touch', true); ids[e.pointerId] = { k: 'btn', b }; }
    } else if (x < view.w * 0.42 && !Object.values(ids).some(i => i.k === 'move')) {
      ids[e.pointerId] = { k: 'move', ...at }; pad.style.cssText = `left:${x}px;top:${y}px;opacity:1`;
    } else { ids[e.pointerId] = { k: 'look', ...at }; drag.on = true; drag.t = now(); }
  }
  area.addEventListener('pointerdown', e => { if (!touch) return; e.preventDefault(); try { area.setPointerCapture(e.pointerId); } catch {} finger(e); });
  // On the window, not on the controls: they can go away while a finger is down, and then never hear that it was lifted
  addEventListener('pointermove', e => {
    const i = ids[e.pointerId]; if (!i || i.k === 'btn' || !isPlaying()) return; const q = local(e); i.far = Math.max(i.far, Math.hypot(q.x - i.x0, q.y - i.y0));
    if (i.k === 'move') { let x = (q.x - i.x) / 48, y = (q.y - i.y) / 48; const l = Math.hypot(x, y); if (l > 1.45 && !stick.over) press('sprint'); stick.over = l > 1.45; pad.classList.toggle('over', stick.over); if (l > 1) { x /= l; y /= l; } stick.x = x; stick.y = y; knob.style.transform = `translate(${x * 40}px,${y * 40}px)`; }
    else { look.x += (q.x - i.x) * 2.3; look.y += (q.y - i.y) * 1.9; i.x = q.x; i.y = q.y; }
  });
  const up = e => {
    const i = ids[e.pointerId]; if (!i) return; delete ids[e.pointerId]; i.b?.classList.remove('on'); if (i.k === 'fire') { thumb.down = false; thumb.up = e.type === 'pointerup'; } if (i.b?.dataset.act === 'crouch') holdCrouch('touch', false); if (i.k === 'move') { stick.x = stick.y = 0; stick.over = false; pad.classList.remove('over'); knob.style.transform = ''; pad.style.opacity = 0; }
    if (i.k === 'look') drag.on = Object.values(ids).some(o => o.k === 'look'); if (e.type !== 'pointerup' || i.k !== 'look' && i.k !== 'move') return;
    const dt = now() - i.t, q = local(e), dx = q.x - i.x0, dy = q.y - i.y0; if (dt < TAP && i.far < TAPMOVE) taps.push({ x: i.x0, y: i.y0 }); else if (i.k === 'look' && dt < FLICK && Math.abs(dx) > FLICKMIN && Math.abs(dx) > Math.abs(dy) * 1.8) flicks.push(Math.sign(dx));
  };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
}
export function lock(canvas) { if (touch) return; try { const p = canvas.requestPointerLock(); p?.catch?.(() => {}); } catch {} }
export function moveAxis() {
  let x = stick.x + padStick.x, y = stick.y + padStick.y;
  if (keys.KeyA || keys.ArrowLeft) x -= 1; if (keys.KeyD || keys.ArrowRight) x += 1;
  if (keys.KeyW || keys.ArrowUp) y -= 1; if (keys.KeyS || keys.ArrowDown) y += 1;
  const l = Math.hypot(x, y); return l > 1 ? { x: x / l, y: y / l } : { x, y };
}
