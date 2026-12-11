import type { DataXY } from 'cheminfo-types';
import { optimize } from 'ml-spectra-fitting';

/**
 * Refine peak apices by quadratic interpolation of sign-normalized log-intensities.
 * Refined heights remain sign-normalized.
 * @param data - Original `x` and `y` samples.
 * @param peaks - Peaks to refine (mutated in place).
 * @param maxCriteria - Search for maxima (true) or minima (false).
 * @param refineHeight - Refit height with a fixed-center Lorentzian if true.
 */
export function optimizeTop(
  data: DataXY,
  peaks: Array<{ index: number; x: number; y: number }>,
  maxCriteria = true,
  refineHeight = false,
): void {
  const { x, y } = data;
  const sign = maxCriteria ? 1 : -1;
  const intensityAt = (index: number) => sign * y[index];

  for (const peak of peaks) {
    let currentIndex = peak.index;
    // The detected peak could be moved 1 or 2 units to left or right.
    if (
      intensityAt(currentIndex - 1) >= intensityAt(currentIndex - 2) &&
      intensityAt(currentIndex - 1) >= intensityAt(currentIndex)
    ) {
      currentIndex--;
    } else if (
      intensityAt(currentIndex + 1) >= intensityAt(currentIndex) &&
      intensityAt(currentIndex + 1) >= intensityAt(currentIndex + 2)
    ) {
      currentIndex++;
    } else if (
      intensityAt(currentIndex - 2) >= intensityAt(currentIndex - 3) &&
      intensityAt(currentIndex - 2) >= intensityAt(currentIndex - 1)
    ) {
      currentIndex -= 2;
    } else if (
      intensityAt(currentIndex + 2) >= intensityAt(currentIndex + 1) &&
      intensityAt(currentIndex + 2) >= intensityAt(currentIndex + 3)
    ) {
      currentIndex += 2;
    }
    // Quadratic interpolation on log-intensities to refine the peak top.
    const left = intensityAt(currentIndex - 1);
    const center = intensityAt(currentIndex);
    const right = intensityAt(currentIndex + 1);
    if (
      left > 0 &&
      right > 0 &&
      center >= left &&
      center >= right &&
      (center !== left || center !== right)
    ) {
      const alpha = Math.log10(left);
      const beta = Math.log10(center);
      const gamma = Math.log10(right);
      const p = (0.5 * (alpha - gamma)) / (alpha - 2 * beta + gamma);
      const xCurrent: number = x[currentIndex];
      const xPrevious: number = x[currentIndex - 1];
      peak.x = xCurrent + (xCurrent - xPrevious) * p;
      const logHeight = beta - 0.25 * (alpha - gamma) * p;
      peak.y = 10 ** logHeight;

      if (refineHeight) {
        peak.y = fitLorentzianHeight(
          x,
          intensityAt,
          currentIndex,
          peak.x,
          peak.y,
        );
      }
    }
  }
}

function fitLorentzianHeight(
  x: DataXY['x'],
  intensityAt: (index: number) => number,
  index: number,
  center: number,
  height: number,
): number {
  const from = Math.max(0, index - 3);
  const to = Math.min(x.length - 1, index + 3);
  const span = x[to] - x[from];
  if (
    to - from < 4 ||
    !(center > x[from] && center < x[to]) ||
    !Number.isFinite(span) ||
    !Number.isFinite(height) ||
    height <= 0
  ) {
    return height;
  }

  // Work in local window units with the corrected apex at zero.
  const samples: { x: number[]; y: number[] } = { x: [], y: [] };
  for (let i = from; i <= to; i++) {
    const offset = (x[i] - center) / span;
    const intensity = intensityAt(i);
    if (
      !Number.isFinite(offset) ||
      !Number.isFinite(intensity) ||
      (i > from && offset <= samples.x[i - from - 1])
    ) {
      return height;
    }
    samples.x.push(offset);
    samples.y.push(intensity);
  }

  try {
    const {
      peaks: [fitted],
    } = optimize(samples, [{ x: 0, y: height }], {
      shape: { kind: 'lorentzian', fwhm: 0.5 },
      parameters: {
        x: { optimize: false },
        y: { max: Math.min(Number.MAX_VALUE, height * 4) },
        fwhm: { min: 0.01, max: 10 },
      },
      optimization: {
        kind: 'lm',
        options: { maxIterations: 30, errorTolerance: 1e-10 },
      },
    });

    if (Number.isFinite(fitted.y) && fitted.y > 0) {
      return fitted.y;
    }
  } catch {
    // Keep the quadratic estimate if the local fit fails.
  }
  return height;
}
