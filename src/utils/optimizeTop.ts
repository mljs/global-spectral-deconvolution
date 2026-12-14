import type { DataXY } from 'cheminfo-types';
import { optimize } from 'ml-spectra-fitting';

/**
 * Refine the apex by log-quadratic interpolation. If height refinement cannot
 * run or fails, keep the interpolated height.
 * @param data - Original `x` and `y` samples.
 * @param peaks - Peaks to refine in place.
 * @param maxCriteria - Search for maxima (true) or minima (false).
 * @param options - Optional height refinement.
 * @param options.refineByFit - Fit the height with a fixed-center Lorentzian.
 */
export function optimizeTop(
  data: DataXY,
  peaks: Array<{ index: number; x: number; y: number }>,
  maxCriteria = true,
  { refineByFit = false }: { refineByFit?: boolean } = {},
): void {
  const { x, y } = data;
  const sign = maxCriteria ? 1 : -1;
  const intensityAt = (index: number) => sign * y[index];

  for (const peak of peaks) {
    const currentIndex = findLocalApexIndex(peak.index, intensityAt);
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
      const xCenter = x[currentIndex];
      const leftStep = xCenter - x[currentIndex - 1];
      const rightStep = x[currentIndex + 1] - xCenter;
      const scale = Math.max(leftStep, rightStep);
      if (!(leftStep > 0 && rightStep > 0 && Number.isFinite(scale))) continue;

      // Fit in centered, scaled coordinates to avoid squaring absolute x values.
      const leftDistance = leftStep / scale;
      const rightDistance = rightStep / scale;
      const span = leftDistance + rightDistance;
      const leftSlope = -logRelativeIntensity(left, center) / leftDistance;
      const rightSlope = logRelativeIntensity(right, center) / rightDistance;
      const quadratic = (rightSlope - leftSlope) / span;
      const linear =
        (rightDistance * leftSlope + leftDistance * rightSlope) / span;
      const vertex = (-0.5 * linear) / quadratic;
      const refinedX = xCenter + scale * vertex;
      const refinedY = Math.exp(Math.log(center) + 0.5 * linear * vertex);
      if (!Number.isFinite(refinedX) || !Number.isFinite(refinedY)) continue;

      peak.x = refinedX;
      peak.y = refinedY;

      if (refineByFit) {
        const samples = getLocalSamples(x, intensityAt, currentIndex, peak.x);
        if (samples) peak.y = fitLorentzianHeight(samples, peak.y);
      }
    }
  }
}

function logRelativeIntensity(value: number, center: number): number {
  const relativeDifference = (value - center) / center;
  return relativeDifference > -0.5
    ? Math.log1p(relativeDifference)
    : Math.log(value) - Math.log(center);
}

function findLocalApexIndex(
  index: number,
  intensityAt: (index: number) => number,
): number {
  const center = intensityAt(index);
  const left = intensityAt(index - 1);
  const right = intensityAt(index + 1);
  if (center >= left && center >= right && (center > left || center > right)) {
    return index;
  }
  if (
    intensityAt(index - 1) >= intensityAt(index - 2) &&
    intensityAt(index - 1) >= intensityAt(index)
  ) {
    return index - 1;
  }
  if (
    intensityAt(index + 1) >= intensityAt(index) &&
    intensityAt(index + 1) >= intensityAt(index + 2)
  ) {
    return index + 1;
  }
  if (
    intensityAt(index - 2) >= intensityAt(index - 3) &&
    intensityAt(index - 2) >= intensityAt(index - 1)
  ) {
    return index - 2;
  }
  if (
    intensityAt(index + 2) >= intensityAt(index + 1) &&
    intensityAt(index + 2) >= intensityAt(index + 3)
  ) {
    return index + 2;
  }
  return index;
}

function getLocalSamples(
  x: DataXY['x'],
  intensityAt: (index: number) => number,
  index: number,
  center: number,
): DataXY | undefined {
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

  const samples: DataXY<number[]> = { x: [], y: [] };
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
 * Fit a Lorentzian at a fixed center.
 * @param samples - Local samples centered on the refined apex.
 * @param height - Interpolated height.
 * @returns The fitted height if valid, or the interpolated height otherwise.
 */
function fitLorentzianHeight(samples: DataXY, height: number): number {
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
