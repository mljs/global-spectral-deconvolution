import { expect, test } from 'vitest';

import { optimizeTop } from '../optimizeTop.ts';

test('no change', () => {
  const peaks = [{ index: 2, x: 2, y: 5 }];
  optimizeTop({ x: [0, 1, 2, 3, 4], y: [1, 3, 5, 3, 1] }, peaks);

  expect(peaks).toBeDeepCloseTo([{ index: 2, x: 2, y: 5 }]);
});

test('recovers the center and height of an off-grid Gaussian', () => {
  const x = [0, 1, 2, 3, 4];
  const center = 2.25;
  const height = 10;
  const y = x.map((value) => height * Math.exp(-((value - center) ** 2)));
  const peaks = [{ index: 2, x: x[2], y: y[2] }];

  optimizeTop({ x, y }, peaks);

  expect(peaks[0].x).toBeCloseTo(center, 12);
  expect(peaks[0].y).toBeCloseTo(height, 12);
});

test('refines only the height when requested', () => {
  const x = [-0.06, -0.04, -0.02, 0, 0.02, 0.04, 0.06];
  const y = x.map((value) => 2 / (1 + ((2 * (value - 0.008)) / 0.05) ** 2));
  const data = { x, y };
  const original = { x: x.slice(), y: y.slice() };
  const peak = { index: 3, x: x[3], y: y[3] };
  const quadratic = [{ ...peak }];
  const unrefined = [{ ...peak }];
  const fitted = [{ ...peak }];

  optimizeTop(data, quadratic);
  optimizeTop(data, unrefined, true, false);
  optimizeTop(data, fitted, true, true);

  expect(quadratic).toStrictEqual([
    {
      index: 3,
      x: expect.closeTo(0.007337764187, 12),
      y: expect.closeTo(1.91784, 5),
    },
  ]);
  expect(unrefined).toStrictEqual(quadratic);
  expect(fitted).toStrictEqual([
    { ...quadratic[0], y: expect.closeTo(1.9935, 3) },
  ]);
  expect(data).toStrictEqual(original);
});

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

  expect(quadratic[0].y).toBeGreaterThan(peak.y);
  expect(fitted).toStrictEqual(quadratic);
  expect(data).toStrictEqual({
    x: [0, 1, 2, 3, 4, 5, 6],
    y: [1, Number.NaN, 3, 5, 4, 2, 1],
  });
});
