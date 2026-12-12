import type { DataXY } from 'cheminfo-types';
import { optimize } from 'ml-spectra-fitting';

interface LocalSamples {
  x: number[];
  y: number[];
}

/**
 * Check up to two samples on either side, then refine the apex by log-quadratic
 * interpolation. Use reciprocal Lorentzian regression for the sign-normalized
 * height when possible; otherwise keep the interpolated height.
 * @param data - Original `x` and `y` samples.
 * @param peaks - Peaks to refine in place.
 * @param maxCriteria - Search for maxima (true) or minima (false).
 * @param refineHeight - Use an iterative fixed-center Lorentzian fit instead.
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

      const samples = getLocalSamples(x, intensityAt, currentIndex, peak.x);
      if (samples) {
        peak.y = refineHeight
          ? fitLorentzianHeight(samples, peak.y)
          : (estimateLorentzianHeight(samples) ?? peak.y);
      }
    }
  }
}

function getLocalSamples(
  x: DataXY['x'],
  intensityAt: (index: number) => number,
  index: number,
  center: number,
): LocalSamples | undefined {
  const from = Math.max(0, index - 3);
  const to = Math.min(x.length - 1, index + 3);
  const span = x[to] - x[from];
  if (
    to - from < 4 ||
    !(center > x[from] && center < x[to]) ||
    !Number.isFinite(span)
  ) {
    return undefined;
  }

  const samples: LocalSamples = { x: [], y: [] };
  for (let i = from; i <= to; i++) {
    const offset = (x[i] - center) / span;
    const intensity = intensityAt(i);
    if (
      !Number.isFinite(offset) ||
      !Number.isFinite(intensity) ||
      (i > from && offset <= samples.x[i - from - 1])
    ) {
      return undefined;
    }
    samples.x.push(offset);
    samples.y.push(intensity);
  }
  return samples;
}

/**
 * Regress `1/y = 1/height + slope * offset²` for a fixed-center Lorentzian.
 * @param samples - Local samples.
 * @param samples.x - Normalized offsets from the refined apex.
 * @param samples.y - Sign-normalized intensities.
 * @returns The estimated height, or undefined if the regression is invalid.
 */
function estimateLorentzianHeight({ x, y }: LocalSamples): number | undefined {
  const count = x.length;
  let meanSquaredOffset = 0;
  let meanReciprocal = 0;
  for (let i = 0; i < count; i++) {
    if (y[i] <= 0) return undefined;
    const reciprocal = 1 / y[i];
    if (!Number.isFinite(reciprocal)) return undefined;
    meanSquaredOffset += x[i] ** 2 / count;
    meanReciprocal += reciprocal / count;
  }

  let variance = 0;
  let covariance = 0;
  for (let i = 0; i < count; i++) {
    const centeredOffset = x[i] ** 2 - meanSquaredOffset;
    variance += centeredOffset ** 2;
    covariance += centeredOffset * (1 / y[i] - meanReciprocal);
  }
  if (!(variance > 0)) return undefined;

  const slope = covariance / variance;
  const intercept = meanReciprocal - slope * meanSquaredOffset;
  if (
    !Number.isFinite(slope) ||
    slope <= 0 ||
    !Number.isFinite(intercept) ||
    intercept <= 0
  ) {
    return undefined;
  }

  const height = 1 / intercept;
  return Number.isFinite(height) && height > 0 ? height : undefined;
}

/**
 * Fit a Lorentzian at a fixed center.
 * @param samples - Local samples centered on the refined apex.
 * @param height - Interpolated height.
 * @returns The fitted height if valid, or the interpolated height otherwise.
 */
function fitLorentzianHeight(samples: LocalSamples, height: number): number {
  if (!Number.isFinite(height) || height <= 0) return height;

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
    return height;
  }
  return height;
}
