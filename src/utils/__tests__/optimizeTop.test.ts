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
    { index: 2, x: 2.195976944413467, y: 5.048994236103367 },
  ]);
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
