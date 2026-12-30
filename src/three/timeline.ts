/*
  How far to scroll (in screen heights) for each moment of the home story.
  Busy moments get more room, quiet ones are passed quickly, so something is always moving.
*/
const STOPS: [scroll: number, t: number][] = [
  [0, 0], [1, 0.88], [1.9, 1.58], [2.45, 2], [3.1, 2.38], [3.5, 2.64], [4.05, 3], [4.65, 3.3], [5.05, 3.5], [5.35, 3.74], [5.8, 4], [7.2, 4.78], [7.65, 5], [8, 5.15],
];
/** Screen heights during which the story stays on screen, and its full height including the last screen scrolling away. */
export const STORY_PINNED = STOPS[STOPS.length - 1][0];
export const STORY_LENGTH = STORY_PINNED + 1;

// Slope at every stop (Fritsch-Carlson), so speed changes gently and never turns back.
const steps = STOPS.slice(1).map(([x, y], i) => (y - STOPS[i][1]) / (x - STOPS[i][0]));
const slopes = STOPS.map((_, i) => (i === 0 ? steps[0] : i === STOPS.length - 1 ? steps[i - 1] : (2 * steps[i - 1] * steps[i]) / (steps[i - 1] + steps[i])));

/** Scroll position in screen heights to story time. */
export function storyTime(scroll: number) {
  const x = Math.min(STORY_PINNED, Math.max(0, scroll)), i = Math.max(0, Math.min(STOPS.length - 2, STOPS.findLastIndex(([s]) => s <= x)));
  const [x0, y0] = STOPS[i], [x1, y1] = STOPS[i + 1], h = x1 - x0, k = (x - x0) / h, k2 = k * k, k3 = k2 * k;
  return (2 * k3 - 3 * k2 + 1) * y0 + (k3 - 2 * k2 + k) * h * slopes[i] + (3 * k2 - 2 * k3) * y1 + (k3 - k2) * h * slopes[i + 1];
}

/** When each scene's words come in and leave, in story time. */
export const WORDS: [in0: number, in1: number, out0: number, out1: number][] = [
  [-1, -0.5, 0.16, 0.42], [0.6, 0.82, 1.5, 1.66], [1.86, 2.02, 2.48, 2.64], [2.84, 3, 3.66, 3.8], [3.9, 4.04, 4.7, 4.82], [4.88, 5.02, 9, 10],
];
/** Story time at which the floating fruit changes to the next scene's. */
export const CHAPTERS = [0.62, 1.72, 2.72, 3.86, 4.86];
