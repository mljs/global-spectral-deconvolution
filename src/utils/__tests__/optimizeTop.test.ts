import { expect, test } from 'vitest';

import { optimizeTop } from '../optimizeTop.ts';

test('estimates only the height of a symmetric apex with a five-sample window', () => {
  const peaks = [{ index: 2, x: 2, y: 5 }];
  optimizeTop({ x: [0, 1, 2, 3, 4], y: [1, 3, 5, 3, 1] }, peaks);

  expect(peaks).toStrictEqual([
    { index: 2, x: 2, y: expect.closeTo(175 / 27, 12) },
  ]);
});

test('falls back to the log-quadratic height of an off-grid Gaussian with a negative intercept', () => {
  const x = [0, 1, 2, 3, 4];
  const center = 2.25;
  const height = 10;
  const y = x.map((value) => height * Math.exp(-((value - center) ** 2)));
  const peaks = [{ index: 2, x: x[2], y: y[2] }];

  optimizeTop({ x, y }, peaks);

  expect(peaks[0].x).toBeCloseTo(center, 12);
  expect(peaks[0].y).toBeCloseTo(height, 12);
});

test.each([
  {
    kind: 'clean',
    noise: [],
    correctedX: 0.007337764187037519,
    reciprocalHeight: 2.040999734186565,
    lmHeight: 1.9935020025497332,
    maxDifference: 0.05,
  },
  {
    kind: 'with mild deterministic noise',
    noise: [0.004, -0.005, 0.003, -0.004, 0.002, 0.005, -0.003],
    correctedX: 0.007443012106917543,
    reciprocalHeight: 2.026640250743409,
    lmHeight: 1.9896511321731576,
    maxDifference: 0.04,
  },
])(
  'off-grid Lorentzian $kind: both fits use the same fixed x and local samples',
  ({ noise, correctedX, reciprocalHeight, lmHeight, maxDifference }) => {
    const x = [-0.08, -0.06, -0.04, -0.02, 0, 0.02, 0.04, 0.06, 0.08];
    // Zero-valued samples beyond the seven-point window must not affect either fit.
    const y = x.map((value, i) =>
      i === 0 || i === x.length - 1
        ? 0
        : (2 / (1 + ((2 * (value - 0.008)) / 0.05) ** 2)) *
          (1 + (noise[i - 1] ?? 0)),
    );
    const data = { x, y };
    const original = { x: x.slice(), y: y.slice() };
    const peak = { index: 4, x: x[4], y: y[4] };
    const refined = [{ ...peak }];
    const defaultMode = [{ ...peak }];
    const fitted = [{ ...peak }];

    optimizeTop(data, refined);
    optimizeTop(data, defaultMode, true, false);
    optimizeTop(data, fitted, true, true);

    expect(refined).toStrictEqual([
      { index: 4, x: correctedX, y: expect.closeTo(reciprocalHeight, 10) },
    ]);
    expect(defaultMode).toStrictEqual(refined);
    expect(fitted).toStrictEqual([
      { ...refined[0], y: expect.closeTo(lmHeight, 6) },
    ]);
    expect(Math.abs(refined[0].y - fitted[0].y)).toBeLessThan(maxDifference);
    expect(data).toStrictEqual(original);
  },
);

test.each([
  {
    reason: 'a negative intensity',
    y: [0.5, 0.9, 2, 5, 2, 0.9, -10],
    index: 3,
    correctedX: 0,
    logHeight: 5,
  },
  {
    reason: 'a negative slope',
    y: [9, 2, 3, 5, 4, 2, 9],
    index: 3,
    correctedX: 0.19597694441346664,
    logHeight: 5.070972814450121,
  },
  {
    reason: 'fewer than five samples',
    y: [3, 5, 4, 2],
    index: 1,
    correctedX: 0.19597694441346664,
    logHeight: 5.070972814450121,
  },
])(
  'keeps the log-quadratic estimate with $reason',
  ({ y, index, correctedX, logHeight }) => {
    const x = y.map((_, i) => i - index);
    const peaks = [{ index, x: x[index], y: y[index] }];

    optimizeTop({ x, y }, peaks);

    expect(peaks).toStrictEqual([
      { index, x: correctedX, y: expect.closeTo(logHeight, 12) },
    ]);
  },
);

test('keeps the quadratic height when a local sample is not finite', () => {
  const data = {
    x: [0, 1, 2, 3, 4, 5, 6],
    y: [1, Number.NaN, 3, 5, 4, 2, 1],
  };
  const peak = { index: 3, x: 3, y: 5 };
  const quadratic = [{ ...peak }];
  const fitted = [{ ...peak }];

  optimizeTop(data, quadratic);
  optimizeTop(data, fitted, true, true);

  expect(quadratic).toStrictEqual([
    {
      index: 3,
      x: 3.1959769444134665,
      y: expect.closeTo(5.070972814450121, 12),
    },
  ]);
  expect(fitted).toStrictEqual(quadratic);
  expect(data).toStrictEqual({
    x: [0, 1, 2, 3, 4, 5, 6],
    y: [1, Number.NaN, 3, 5, 4, 2, 1],
  });
});
