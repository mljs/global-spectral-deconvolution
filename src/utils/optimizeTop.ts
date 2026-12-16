import type { DataXY, NumberArray } from 'cheminfo-types';

/**
 * Refines the `x` and `y` coordinates of each peak, in place.
 *
 * - A detected point that is a local maximum stays the top.
 * - Otherwise, the top moves to a local maximum up to 2 points away.
 * - A parabola (quadratic interpolation) through the log intensities of the
 *   top and its 2 neighbors refines `x` and `y`.
 *   It is exact for a Gaussian peak sampled at equal x steps.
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
    // Quadratic interpolation on log-intensities to refine the peak top.
    if (
      y[currentIndex - 1] > 0 &&
      y[currentIndex + 1] > 0 &&
      y[currentIndex] >= y[currentIndex - 1] &&
      y[currentIndex] >= y[currentIndex + 1] &&
      (y[currentIndex] !== y[currentIndex - 1] ||
        y[currentIndex] !== y[currentIndex + 1])
    ) {
      const alpha = Math.log10(y[currentIndex - 1]);
      const beta = Math.log10(y[currentIndex]);
      const gamma = Math.log10(y[currentIndex + 1]);
      const p = (0.5 * (alpha - gamma)) / (alpha - 2 * beta + gamma);
      const xCurrent: number = x[currentIndex];
      const xPrevious: number = x[currentIndex - 1];
      peak.x = xCurrent + (xCurrent - xPrevious) * p;
      peak.y = y[currentIndex] * 10 ** (-0.25 * (alpha - gamma) * p);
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
