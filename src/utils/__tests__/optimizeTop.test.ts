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
