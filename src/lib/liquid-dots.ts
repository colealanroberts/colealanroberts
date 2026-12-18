// A page indicator drawn as liquid: the pill reaches for the next dot, fuses with it, then pinches
// off a new dot behind it. Each end of the pill is on its own spring, so it stretches, overshoots and
// wobbles like rubber. Drawn as one SVG outline (a smooth union of the pill and the dots), so
// it stays sharp, unlike the usual blur-and-threshold filter.

const RADIUS = 3; // dots are 6px
const PITCH = 12; // dot + 6px gap
const PILL = 20;
const BLEND = 6; // how far apart shapes start to pull together; at most the 6px gap, so they rest apart
const PAD = 4; // room around the dots for bulges and overshoot
const STEP = 0.2;

// Like SwiftUI's .spring(response:dampingFraction:). Lower damping = more bounce.
const RESPONSE = 0.34; // seconds
const DAMPING = 0.55;

const dotsWidth = (count: number) => PITCH * (count - 1) + PILL;
/** Size of the drawing, including PAD on every side. */
export const dotsSize = (count: number) => {
  const width = dotsWidth(count) + 2 * PAD, height = 2 * (RADIUS + PAD);
  return { width, height, viewBox: `${-PAD} ${-RADIUS - PAD} ${width} ${height}` };
};

interface Shape { left: number; right: number; radius: number; blend: number }

interface Ends { left: number; right: number }

const smoothstep = (t: number) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

// Where the pill's ends are pulled to at `position` (0 = first photo, 0.5 = halfway to the second).
// The leading end sets off first and the trailing end holds on, then catches up, like rubber.
function endsAt(position: number, count: number): Ends {
  const inRange = Math.max(0, Math.min(count - 1, position));
  const from = Math.min(Math.floor(inRange), Math.max(0, count - 2));
  const t = inRange - from;
  // iOS rubber-bands past the first and last photo: squash the pill against that end.
  const past = position - inRange;
  const squash = 7 * Math.tanh(4 * Math.abs(past));
  return {
    left: PITCH * (from + smoothstep((t - 0.35) / 0.6)) + (past > 0 ? squash : 0),
    right: PITCH * (from + smoothstep((t - 0.05) / 0.6)) + PILL - (past < 0 ? squash : 0),
  };
}

// The pill and the dots around it. The dots never move: the pill lands exactly over the next one,
// and uncovers one behind it.
function shapesFor({ left, right }: Ends, count: number) {
  // Keeps roughly the same amount of liquid: thinner when stretched, fatter when squashed.
  const radius = Math.max(2.4, Math.min(3.8, RADIUS * (PILL / Math.max(1, right - left)) ** 0.4));
  const pill: Shape = { left, right, radius, blend: 0 };
  const from = Math.max(0, Math.min(count - 2, Math.floor(((left + right) / 2 - PILL / 2) / PITCH)));
  const dots = Array.from({ length: count }, (_, i): Shape => {
    const behind = i <= from;
    const center = i * PITCH + (behind ? RADIUS : PILL - RADIUS);
    const uncovered = Math.max(0, behind ? left - (center - RADIUS) : center + RADIUS - right);
    // Blending swells shapes that overlap, so it eases in as the pill uncovers the dot: none while
    // the dot is inside, full once they're nearly apart, where it draws the neck.
    const apart = smoothstep(uncovered / 9);
    // A covered dot dissolves into the pill, so it can't poke out while the pill wobbles.
    const size = (Math.min(radius, RADIUS) * (1 - apart) + RADIUS * apart) * smoothstep(uncovered / 1.5);
    return { left: center - size, right: center + size, radius: size, blend: BLEND * apart };
  });
  return { pill, dots };
}

// Signed distance to a horizontal capsule: negative inside.
function distance({ left, right, radius }: Shape, x: number, y: number) {
  const nearest = Math.max(left + radius, Math.min(right - radius, x));
  return Math.hypot(x - nearest, y) - radius;
}

function smoothMin(a: number, b: number, k: number) {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(0, k - Math.abs(a - b)) / k;
  return Math.min(a, b) - (h * h * k) / 4;
}

function outline({ pill, dots }: ReturnType<typeof shapesFor>, width: number) {
  let path = '';
  let run: [number, number][] = [];
  const close = () => {
    if (run.length > 1) {
      const top = run.map(([x, y]) => `${x.toFixed(2)} ${(-y).toFixed(2)}`);
      const bottom = run.reverse().map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`);
      path += `M${top.join('L')}L${bottom.join('L')}Z`;
    }
    run = [];
  };
  const fieldAt = (x: number) => {
    const near = dots.filter((dot) => x > dot.left - 2 * BLEND && x < dot.right + 2 * BLEND);
    return (y: number) => near.reduce((d, dot) => smoothMin(d, distance(dot, x, y), dot.blend), distance(pill, x, y));
  };
  // The point between `inside` and `outside` where the edge is.
  const edge = (test: (value: number) => boolean, inside: number, outside: number) => {
    for (let i = 0; i < 10; i++) {
      const middle = (inside + outside) / 2;
      if (test(middle)) inside = middle; else outside = middle;
    }
    return inside;
  };
  const filled = (x: number) => fieldAt(x)(0) < 0;
  let wasFilled = false;
  for (let x = -PAD; x <= width + PAD; x += STEP) {
    const isFilled = filled(x);
    // Start and end each blob exactly at its tip, so the ends are round rather than cut flat.
    if (isFilled !== wasFilled) run.push([isFilled ? edge(filled, x, x - STEP) : edge(filled, x - STEP, x), 0]);
    if (isFilled) {
      const field = fieldAt(x);
      run.push([x, edge((y) => field(y) < 0, 0, RADIUS + PAD)]); // symmetrical, so only the top edge
    } else if (wasFilled) close();
    wasFilled = isFilled;
  }
  close();
  return path;
}

/** Returns a function that moves the indicator to a (fractional) photo position. */
export function liquidDots(svg: SVGSVGElement, count: number, id: string, animated: () => boolean) {
  const width = dotsWidth(count);
  const path = svg.querySelector('path')!;
  const gradient = svg.querySelector('linearGradient')!;
  const stops = gradient.querySelectorAll('stop');
  gradient.id = id;
  gradient.setAttribute('x2', String(width));
  path.setAttribute('fill', `url(#${id})`);

  const draw = (ends: Ends) => {
    path.setAttribute('d', outline(shapesFor(ends, count), width));
    // Bright where the pill is, dimming to the dots' opacity just past its ends.
    [ends.left - 5, ends.left, ends.right, ends.right + 5].forEach((x, i) =>
      stops[i].setAttribute('offset', String(Math.max(0, Math.min(1, x / width)))));
  };

  let target = endsAt(0, count);
  const ends = { ...target };
  const velocity = { left: 0, right: 0 }; // px per second
  let frame = 0, last = 0;

  const stiffness = (2 * Math.PI / RESPONSE) ** 2;
  const friction = 4 * Math.PI * DAMPING / RESPONSE;
  const SIDES = ['left', 'right'] as const;
  const tick = (now: number) => {
    // Small fixed-size steps, so the spring behaves the same at 60 and 120fps.
    const elapsed = Math.min(0.05, Math.max(0, now - last) / 1000);
    last = now;
    const steps = Math.ceil(elapsed / 0.002);
    for (let i = 0; i < steps; i++) {
      for (const side of SIDES) {
        velocity[side] += (stiffness * (target[side] - ends[side]) - friction * velocity[side]) * (elapsed / steps);
        ends[side] += velocity[side] * (elapsed / steps);
      }
    }
    const settled = SIDES.every((side) => Math.abs(target[side] - ends[side]) < 0.02 && Math.abs(velocity[side]) < 0.5);
    if (settled) jump();
    else { draw(ends); frame = requestAnimationFrame(tick); }
  };
  const jump = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    Object.assign(ends, target);
    velocity.left = velocity.right = 0;
    draw(ends);
  };

  draw(ends);
  return (position: number) => {
    const next = endsAt(position, count);
    if (next.left === target.left && next.right === target.right) return;
    target = next;
    if (!animated()) jump();
    else if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); }
  };
}
