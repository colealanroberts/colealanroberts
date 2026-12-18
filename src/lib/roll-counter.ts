// Rolls a page number up (or down when going back), like SwiftUI's .numericText().
// Used by the gallery counter and the photo viewer's counter; the CSS is in global.css.
//
// Uses a view transition that captures only the number (the root is excluded), so the rest of
// the page stays live and clickable while it runs. Falls back to an instant swap.

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

let activeTransition: ViewTransition | undefined;
let activeLabel: HTMLElement | undefined;

export function rollCounter(label: HTMLElement, text: string, back: boolean, { animate = true } = {}) {
  const swap = () => { label.textContent = text; };
  if (!animate || reduceMotion.matches || !document.startViewTransition) return swap();

  const root = document.documentElement;
  // Only one element may carry the name at a time.
  if (activeLabel) activeLabel.style.viewTransitionName = '';
  root.dataset.counterRoll = back ? 'back' : 'forward';
  label.style.viewTransitionName = 'counter-roll';

  const transition = document.startViewTransition(swap);
  activeTransition = transition;
  activeLabel = label;
  transition.finished.finally(() => {
    if (activeTransition !== transition) return; // a newer roll took over
    label.style.viewTransitionName = '';
    delete root.dataset.counterRoll;
    activeTransition = activeLabel = undefined;
  });
}
