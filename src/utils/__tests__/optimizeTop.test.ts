import { expect, test } from 'vitest';

import { optimizeTop } from '../optimizeTop.ts';

test('no change', () => {
  const peaks = [{ index: 2, x: 2, y: 5 }];
  optimizeTop({ x: [0, 1, 2, 3, 4], y: [1, 3, 5, 3, 1] }, peaks);

  expect(peaks).toBeDeepCloseTo([{ index: 2, x: 2, y: 5 }]);
});

test('should optimize', () => {
  const peaks = [{ index: 2, x: 2, y: 5 }];
  optimizeTop({ x: [0, 1, 2, 3, 4], y: [1, 3, 5, 4, 1] }, peaks);

  expect(peaks).toBeDeepCloseTo([
    { index: 2, x: 2.195976944413467, y: 5.07097281445012 },
  ]);
});

test('refines the top of a sampled Gaussian exactly', () => {
  const x = new Float64Array(11);
  const y = new Float64Array(11);
  for (let i = 0; i < 11; i++) {
    x[i] = i;
    y[i] = 10 * Math.exp(-((i - 5.3) ** 2) / (2 * 0.8 ** 2));
  }
  const peaks = [{ index: 5, x: 5, y: y[5] }];
  optimizeTop({ x, y }, peaks);

  expect(peaks[0].x).toBeCloseTo(5.3, 10);
  expect(peaks[0].y).toBeCloseTo(10, 10);
});

test('keeps a local maximum with a bump 2 points to the left', () => {
  const peaks = [{ index: 4, x: 4, y: 10 }];
  optimizeTop(
    { x: [0, 1, 2, 3, 4, 5, 6, 7, 8], y: [0, 1, 3, 2, 10, 2, 1, 0, 0] },
    peaks,
  );

  expect(peaks).toStrictEqual([{ index: 4, x: 4, y: 10 }]);
});

test('keeps a local maximum with a bump 2 points to the right', () => {
  const peaks = [{ index: 4, x: 4, y: 10 }];
  optimizeTop(
    { x: [0, 1, 2, 3, 4, 5, 6, 7, 8], y: [0, 0, 1, 2, 10, 2, 3, 1, 0] },
    peaks,
  );

  expect(peaks).toStrictEqual([{ index: 4, x: 4, y: 10 }]);
});
