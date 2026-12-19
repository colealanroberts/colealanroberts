/**
 * Stops double taps from zooming the page in iOS Safari, where `touch-action: manipulation` (set in
 * global.css) wasn't enough on its own: blog posts still zoomed.
 *
 * Cancels the second tap of a double tap. Scrolling and pinch-zoom are untouched, and the lightbox
 * (a <dialog>) handles its own taps.
 */
const DOUBLE_TAP_MS = 500;
const DOUBLE_TAP_DISTANCE = 50; // px between the two taps
const SLOP = 10;                // px a finger can move and still be tapping

type Point = { x: number; y: number };
const near = (a: Point, b: Point, distance: number) => Math.hypot(a.x - b.x, a.y - b.y) < distance;

let start: Point | undefined; // where the current one-finger touch began
let lastTap: (Point & { time: number }) | undefined;

document.addEventListener('touchstart', (event) => {
  const [touch] = event.touches;
  start = event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : undefined;
  if (!start) lastTap = undefined; // a pinch, not a tap
}, { passive: true });

document.addEventListener('touchcancel', () => { start = lastTap = undefined; }, { passive: true });

document.addEventListener('touchend', (event) => {
  const [touch] = event.changedTouches;
  const tap = { x: touch.clientX, y: touch.clientY, time: event.timeStamp };
  const target = event.target instanceof Element ? event.target : undefined;
  const isTap = start && near(start, tap, SLOP) && !target?.closest('dialog');
  const previous = lastTap;
  start = undefined;
  lastTap = isTap ? tap : undefined;

  if (!isTap || !previous || !event.cancelable) return;
  if (tap.time - previous.time > DOUBLE_TAP_MS || !near(previous, tap, DOUBLE_TAP_DISTANCE)) return;
  if ((window.visualViewport?.scale ?? 1) > 1.01) return; // already pinch-zoomed: let it zoom back out

  event.preventDefault();
  // That also cancels the click, so send it ourselves: quick taps on a button should all count.
  target?.closest<HTMLElement>('a, button')?.click();
}, { passive: false });
