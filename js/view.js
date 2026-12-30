// The size of the game's picture, and which way up it is. On phones and tablets the game is always sideways. Where the browser
// allows it the screen itself is locked that way. Where it does not (iPhones, or a phone with rotation locked) the page is laid out
// turned by a quarter, so holding the phone sideways is all it takes.
const phone = matchMedia('(pointer: coarse)').matches, subs = [];
export const view = { w: innerWidth, h: innerHeight, turned: false };
let ow = 0, oh = 0;
export function checkView() { // cheap enough for every frame: some phones report the new size late
  if (innerWidth === ow && innerHeight === oh) return; ow = innerWidth; oh = innerHeight; const t = view.turned = phone && oh > ow, s = document.body.style;
  view.w = t ? oh : ow; view.h = t ? ow : oh; document.body.classList.toggle('turned', t);
  s.width = t ? `${view.w}px` : ''; s.height = t ? `${view.h}px` : ''; s.transform = t ? `translateX(${ow}px) rotate(90deg)` : ''; for (const f of subs) f();
}
export const onView = f => { subs.push(f); f(); };
export const local = e => view.turned ? { x: e.clientY, y: ow - e.clientX } : { x: e.clientX, y: e.clientY }; // where a finger is in the game's picture
export function goWide() { // full screen and locked sideways. Has to come from a tap. Only where the lock exists: on an iPad full screen would close on a downward swipe
  if (!phone || !screen.orientation?.lock || !document.documentElement.requestFullscreen) return;
  const lock = () => screen.orientation.lock('landscape').catch(() => {}); try { if (document.fullscreenElement) lock(); else document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(lock, () => {}); } catch {}
}
checkView(); addEventListener('resize', checkView);
