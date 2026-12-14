import type { DataXY } from 'cheminfo-types';
import { generateSpectrum } from 'spectrum-generator';
import { expect, test } from 'vitest';

import { gsd } from '../gsd.ts';

function narrowGaussianSpectrum(): DataXY {
  // With smoothY the peak positions stay the same, but the heights are reduced.
  // we have here a low resolution spectrum so the impact is big
  const peaks = [
    { x: -0.5, y: 1, width: 0.05 },
    { x: 0.5, y: 1, width: 0.05 },
  ];

  return generateSpectrum(peaks, {
    generator: {
      from: -1,
      to: 1,
      nbPoints: 101,
    },
    peakOptions: {
      factor: 6,
    },
  });
}

test('smooth:true', () => {
  const peakList = gsd(narrowGaussianSpectrum(), {
    smoothY: true,
  });

  expect(peakList).toBeDeepCloseTo([
    {
      id: peakList[0].id,
      x: -0.5,
      y: 0.6945098953985852,
      ddY: -259.83290100626783,
      width: 0.08,
      index: 25,
      inflectionPoints: {
        from: { x: -0.54, index: 23 },
        to: { x: -0.46, index: 27 },
      },
    },
    {
      id: peakList[1].id,
      x: 0.5,
      y: 0.6945098953985852,
      ddY: -259.83290100626783,
      width: 0.08,
      index: 75,
      inflectionPoints: {
        from: { x: 0.46, index: 73 },
        to: { x: 0.54, index: 77 },
      },
    },
  ]);
});

test.each([true, false])(
  'real top uses unsmoothed intensities with smoothY and maxCriteria=%s',
  (maxCriteria) => {
    const { x, y } = narrowGaussianSpectrum();
    const intensities = Array.from(y, (value) =>
      maxCriteria ? value : -value,
    );
    const peaks = gsd(
      { x, y: intensities },
      { smoothY: true, realTopDetection: true, maxCriteria },
    );

    expect(peaks.map((peak) => peak.index)).toStrictEqual([25, 75]);

    for (const { index, x: peakX, y: peakY } of peaks) {
      expect(peakX).toBeCloseTo(x[index], 12);
      expect(peakY).toBeCloseTo(intensities[index], 12);
    }
  },
);

test('real top keeps the detected raw maximum over a nearby shoulder', () => {
  const y = [0, 0, 0, 1, 3, 2, 10, 2, 1, 0, 0, 0, 0];
  const x = y.map((_, i) => i);
  const data = { x, y };
  const original = { x: x.slice(), y: y.slice() };
  const options = { smoothY: true, noiseLevel: 0 };
  const detected = gsd(data, options);
  const refined = gsd(data, { ...options, realTopDetection: true });

  expect(detected.map((peak) => peak.index)).toStrictEqual([6]);
  expect(refined).toStrictEqual([
    { ...detected[0], id: refined[0]?.id, x: 6, y: expect.closeTo(10, 12) },
  ]);
  expect(data).toStrictEqual(original);
});

test('real top uses the adjacent x coordinates for a nonuniform Gaussian', () => {
  const x = [-6, -5, -4, -3, -2, -1, 0, 1.5, 2, 3, 4, 5, 6];
  const y = x.map((value) => 10 * Math.exp(-(value ** 2) / 2));
  const data = { x, y };
  const original = { x: x.slice(), y: y.slice() };
  const detected = gsd(data, { noiseLevel: 0 });
  const refined = gsd(data, { noiseLevel: 0, realTopDetection: true });

  expect(detected.map((peak) => peak.index)).toStrictEqual([6]);
  expect(refined).toStrictEqual([
    {
      ...detected[0],
      id: refined[0]?.id,
      x: expect.closeTo(0, 12),
      y: expect.closeTo(10, 12),
    },
  ]);
  expect(data).toStrictEqual(original);
});

test.each([true, false])(
  'real top interpolates original samples below the noise floor with maxCriteria=%s',
  (maxCriteria) => {
    const sign = maxCriteria ? 1 : -1;
    const x = Array.from({ length: 101 }, (_, i) => (i - 50) / 50);
    const y = x.map(
      (value) => sign * Math.exp(-4 * Math.LN2 * ((value - 0.006) / 0.05) ** 2),
    );
    const data = { x, y };
    const original = { x: x.slice(), y: y.slice() };
    const options = { smoothY: true, noiseLevel: sign * 0.6, maxCriteria };

    const detected = gsd(data, { ...options, realTopDetection: false });

    expect(data).toStrictEqual(original);
    expect(detected).toStrictEqual([
      {
        id: detected[0]?.id,
        index: 50,
        x: 0,
        y: expect.closeTo(sign * 0.7400039398754764, 12),
        width: 0.08,
        ddY: expect.closeTo(-sign * 57.878566110929604, 12),
        inflectionPoints: {
          from: { x: -0.04, index: 48 },
          to: { x: 0.04, index: 52 },
        },
      },
    ]);

    const refined = gsd(data, { ...options, realTopDetection: true });

    expect(data).toStrictEqual(original);
    expect(refined).toStrictEqual([
      {
        ...detected[0],
        id: refined[0]?.id,
        x: expect.closeTo(0.006, 12),
        y: expect.closeTo(sign, 12),
      },
    ]);

    const quadratic = gsd(data, {
      ...options,
      realTopDetection: true,
      refineByFit: false,
    });

    expect(quadratic).toStrictEqual([{ ...refined[0], id: quadratic[0]?.id }]);

    const disabled = gsd(data, {
      ...options,
      realTopDetection: false,
      refineByFit: false,
    });

    expect(disabled).toStrictEqual([{ ...detected[0], id: disabled[0]?.id }]);
    expect(data).toStrictEqual(original);
  },
);

test.each(
  [true, false].flatMap((maxCriteria) => [
    {
      maxCriteria,
      center: 0,
      correctedX: 0,
      interpolatedHeight: 2,
      lmHeight: 2,
      lmPrecision: 4,
    },
    {
      maxCriteria,
      center: 0.008,
      correctedX: 0.007337764187037518,
      interpolatedHeight: 1.9178396063458394,
      lmHeight: 1.9935,
      lmPrecision: 3,
    },
  ]),
)(
  'real top optionally fits raw Lorentzian height with maxCriteria=$maxCriteria and center=$center',
  ({
    maxCriteria,
    center,
    correctedX,
    interpolatedHeight,
    lmHeight,
    lmPrecision,
  }) => {
    const sign = maxCriteria ? 1 : -1;
    const height = 2;
    const fwhm = 0.05;
    const x = Array.from({ length: 101 }, (_, i) => (i - 50) / 50);
    const y = x.map(
      (value) => (sign * height) / (1 + ((2 * (value - center)) / fwhm) ** 2),
    );
    const data = { x, y };
    const original = { x: x.slice(), y: y.slice() };
    const options = {
      smoothY: true,
      noiseLevel: sign * 0.6 * height,
      maxCriteria,
    };
    const detected = gsd(data, options);
    const refined = gsd(data, { ...options, realTopDetection: true });
    const fitted = gsd(data, {
      ...options,
      realTopDetection: true,
      refineByFit: true,
    });
    const fitOnly = gsd(data, { ...options, refineByFit: true });

    expect(refined).toStrictEqual([
      {
        ...detected[0],
        id: refined[0]?.id,
        x: expect.closeTo(correctedX, 12),
        y: expect.closeTo(sign * interpolatedHeight, 10),
      },
    ]);
    expect(x.includes(refined[0]?.x)).toBe(center === 0);
    expect(fitted).toStrictEqual([
      {
        ...refined[0],
        id: fitted[0]?.id,
        y: expect.closeTo(sign * lmHeight, lmPrecision),
      },
    ]);
    expect(fitOnly).toStrictEqual([{ ...fitted[0], id: fitOnly[0]?.id }]);
    expect(data).toStrictEqual(original);
  },
);
