import type { DataXY, NumberArray } from 'cheminfo-types';

/**
 * Refines the `x` and `y` coordinates of each peak, in place.
 *
 * - A detected point that is a local maximum stays the top.
 * - Otherwise, the top moves to a local maximum up to 2 points away.
 * - A parabola (quadratic interpolation) through the log intensities of the
 *   top and its 2 neighbors refines `x` and `y`.
 *   It is exact for a Gaussian peak on a zero baseline, sampled at equal x
 *   steps.
 * - The log is taken of the absolute intensities, so the 3 points must be on
 *   the same side of zero. Otherwise the top is not refined.
 * - A flat top of 3 or more equal points (clipped or low-count data) cannot
 *   come from a Gaussian. Its middle is the top, and `y` is not changed.
 * @param data - Object with `x` and `y` arrays.
 * @param peaks - Peaks to refine (mutated in place).
 */
export function optimizeTop(
  data: DataXY,
  peaks: Array<{ index: number; x: number; y: number }>,
): void {
  const { x, y } = data;

  for (const peak of peaks) {
    const currentIndex = getTopIndex(y, peak.index);
    const flatTop = getFlatTop(y, currentIndex);
    if (flatTop) {
      peak.x = (x[flatTop.from] + x[flatTop.to]) / 2;
      peak.y = y[currentIndex];
      continue;
    }
    const previous = y[currentIndex - 1];
    const current = y[currentIndex];
    const next = y[currentIndex + 1];
    const sameSign =
      (previous > 0 && current > 0 && next > 0) ||
      (previous < 0 && current < 0 && next < 0);
    // Quadratic interpolation on log-intensities to refine the peak top.
    if (
      sameSign &&
      current >= previous &&
      current >= next &&
      (current !== previous || current !== next)
    ) {
      // Below zero, the parabola goes through log(-y).
      const alpha = Math.log10(Math.abs(previous));
      const beta = Math.log10(Math.abs(current));
      const gamma = Math.log10(Math.abs(next));
      const p = (0.5 * (alpha - gamma)) / (alpha - 2 * beta + gamma);
      const xCurrent: number = x[currentIndex];
      const xPrevious: number = x[currentIndex - 1];
      peak.x = xCurrent + (xCurrent - xPrevious) * p;
      // Multiplying by `current` puts the sign of y back.
      peak.y = current * 10 ** (-0.25 * (alpha - gamma) * p);
    }
  }
}

function getTopIndex(y: NumberArray, index: number): number {
  if (
    y[index] >= y[index - 1] &&
    y[index] >= y[index + 1] &&
    (y[index] > y[index - 1] || y[index] > y[index + 1])
  ) {
    return index;
  }
  if (y[index - 1] >= y[index - 2] && y[index - 1] >= y[index]) {
    return index - 1;
  }
  if (y[index + 1] >= y[index] && y[index + 1] >= y[index + 2]) {
    return index + 1;
  }
  if (y[index - 2] >= y[index - 3] && y[index - 2] >= y[index - 1]) {
    return index - 2;
  }
  if (y[index + 2] >= y[index + 1] && y[index + 2] >= y[index + 3]) {
    return index + 2;
  }
  return index;
}

/**
 * Finds the flat top around `index`: 3 or more equal points, higher than the
 * points on each side.
 * @param y - Intensities.
 * @param index - A point of the top.
 * @returns The first and last index of the flat top, or `undefined`.
 */
function getFlatTop(
  y: NumberArray,
  index: number,
): { from: number; to: number } | undefined {
  const value = y[index];
  let from = index;
  while (from > 0 && y[from - 1] === value) from--;
  let to = index;
  while (to < y.length - 1 && y[to + 1] === value) to++;
  if (to - from < 2) return undefined;
  if (from > 0 && y[from - 1] > value) return undefined;
  if (to < y.length - 1 && y[to + 1] > value) return undefined;
  return { from, to };
}
