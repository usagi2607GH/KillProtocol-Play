// Controller buttons drawn as they look on the controller in the player's hands: Xbox, PlayStation or Switch.
// The word stays in the element for screen readers and for code that reads the text, and CSS shows only the drawing.
const NS = 'http://www.w3.org/2000/svg';
// What each button is called. a, b, x and y are places, not letters: bottom, right, left and top. On a Switch controller the letters sit elsewhere.
export const NAMES = {
  xb: { a: 'A', b: 'B', x: 'X', y: 'Y', lb: 'LB', rb: 'RB', l: 'LT', r: 'RT', ls: 'left stick', up: 'D-pad up', down: 'D-pad down', tab: 'View' },
  ps: { a: 'Cross', b: 'Circle', x: 'Square', y: 'Triangle', lb: 'L1', rb: 'R1', l: 'L2', r: 'R2', ls: 'left stick', up: 'D-pad up', down: 'D-pad down', tab: 'Create' },
  sw: { a: 'B', b: 'A', x: 'Y', y: 'X', lb: 'L', rb: 'R', l: 'ZL', r: 'ZR', ls: 'left stick', up: 'D-pad up', down: 'D-pad down', tab: 'Minus' },
};
export const kindOf = id => /sony|dualsense|dualshock|playstation|054c/i.test(id) ? 'ps' : /nintendo|switch|joy-?con|pro controller|057e/i.test(id) ? 'sw' : 'xb';
const CHAR = { // strokes on a grid 10 high, so every letter matches
  A: 'M-3.8 5L0 -5L3.8 5M-2.5 1.8H2.5', B: 'M-3 0H.6A2.5 2.5 0 0 0 .6 -5H-3V5H1A2.5 2.5 0 0 0 1 0', X: 'M-3.6 -5L3.6 5M3.6 -5L-3.6 5', Y: 'M-3.8 -5L0 .4L3.8 -5M0 .4V5',
  L: 'M-2.4 -5V5H2.8', R: 'M-3 5V-5H.4A2.7 2.7 0 0 1 .4 .5H-3M.4 .5L3.2 5', T: 'M-3.4 -5H3.4M0 -5V5', Z: 'M-3 -5H3L-3 5H3', 1: 'M-1.8 -3L.6 -5V5', 2: 'M-2.8 -2.6C-2.6 -5.8 2.8 -5.8 2.8 -2.4C2.8 0 -1.4 2 -2.8 5H3',
};
const INK = '#141a1e', PALE = '#f4f6f2';
const line = (d, c, w = 2, at = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${at}/>`;
const word = (s, c, y = 0, k = 0.78) => [...s].map((ch, i) => line(CHAR[ch], c, 2.3, `transform="translate(${(i - (s.length - 1) / 2) * 8.4 * k * 1.12} ${y}) scale(${k})"`)).join('');
const disc = inner => `<circle r="10" fill="${INK}" stroke="${PALE}" stroke-width="1.4"/>${inner}`;
const letter = (ch, c) => [22, 22, disc(line(CHAR[ch], c, 2.3, 'transform="scale(.92)"'))];
const bumper = (s, left) => [28, 20, `<path d="M-12.6 8V-1Q-12.6 -8.6 -5 -8.6H9.6Q12.6 -8.6 12.6 -5.6V8Z" ${left ? '' : 'transform="scale(-1 1)"'} fill="${PALE}"/>${word(s, INK, 0.4)}`];
const trigger = (s, left) => [26, 24, `<path d="M-11.6 10.6V0Q-11.6 -10.6 0 -10.6H7.6Q11.6 -10.6 11.6 -6.6V10.6Z" ${left ? '' : 'transform="scale(-1 1)"'} fill="${PALE}"/>${word(s, INK, 1)}`];
const cross = arm => [22, 22, `<path d="M-3.4 -10H3.4V-3.4H10V3.4H3.4V10H-3.4V3.4H-10V-3.4H-3.4Z" fill="${INK}" stroke="${PALE}" stroke-width="1.4" stroke-linejoin="round"/><path d="M-3 -9.6H3V-3L0 0L-3 -3Z" transform="rotate(${arm})" fill="${PALE}"/>`];
const stick = [22, 22, `<circle r="10" fill="none" stroke="${PALE}" stroke-width="1.6"/><circle r="6.9" fill="${PALE}"/>${line(CHAR.L, INK, 2.6, 'transform="scale(.62)"')}`];
const SHARED = { 'left stick': stick, 'D-pad up': cross(0), 'D-pad down': cross(180) };
const DRAW = {
  xb: { A: letter('A', '#8fd14f'), B: letter('B', '#ff6a55'), X: letter('X', '#56b0ff'), Y: letter('Y', '#ffcf3f'), LB: bumper('LB', 1), RB: bumper('RB'), LT: trigger('LT', 1), RT: trigger('RT'),
    View: [22, 22, disc(`<path d="M-5 -4.6H2V-2.4M-5 -4.6V1.2H-2.4" fill="none" stroke="${PALE}" stroke-width="1.5"/><rect x="-2.2" y="-2" width="7.2" height="6" fill="none" stroke="${PALE}" stroke-width="1.5"/>`)] },
  ps: { Cross: [22, 22, disc(line('M-4.4 -4.4L4.4 4.4M4.4 -4.4L-4.4 4.4', '#9dbbf5'))], Circle: [22, 22, disc('<circle r="5" fill="none" stroke="#ff7b7f" stroke-width="2"/>')], Square: [22, 22, disc(line('M-4.3 -4.3H4.3V4.3H-4.3Z', '#ee9fd9'))], Triangle: [22, 22, disc(line('M0 -5.6L5.2 3.4H-5.2Z', '#58d8b6'))],
    L1: bumper('L1', 1), R1: bumper('R1'), L2: trigger('L2', 1), R2: trigger('R2'), Create: [18, 24, `<rect x="-4.6" y="-3.4" width="9.2" height="14" rx="4.6" fill="${PALE}"/>${line('M0 -7V-10.4M-4.6 -6.2L-6.6 -9M4.6 -6.2L6.6 -9', PALE, 1.7)}`] },
  sw: { A: letter('A', PALE), B: letter('B', PALE), X: letter('X', PALE), Y: letter('Y', PALE), L: bumper('L', 1), R: bumper('R'), ZL: trigger('ZL', 1), ZR: trigger('ZR'), Minus: [22, 22, line('M-7 0H7', PALE, 4)] },
};
// Puts the word in a keycap, drawn as a button if the controller has one by that name. kind: xb, ps, sw, or nothing for a keyboard.
export function cap(k, text, kind) {
  const art = kind && (DRAW[kind][text] || SHARED[text]), sig = art ? kind + text : ''; if (k.textContent === text && (k.dataset.art || '') === sig) return k;
  k.dataset.art = sig; k.classList.toggle('btn', !!art); k.textContent = text; if (!art) return k;
  const said = document.createElement('span'); said.textContent = text; k.replaceChildren(said); const s = document.createElementNS(NS, 'svg'), [w, h, d] = art; s.setAttribute('viewBox', `${-w / 2 - 1} ${-h / 2 - 1} ${w + 2} ${h + 2}`); s.setAttribute('aria-hidden', 'true'); s.style.width = `${(w + 2) / 22}em`; s.style.height = `${(h + 2) / 22}em`; s.innerHTML = d; k.append(s); return k;
}
