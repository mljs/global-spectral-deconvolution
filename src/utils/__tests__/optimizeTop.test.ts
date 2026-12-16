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

test('refines a top below zero with the log of the absolute values', () => {
  const peaks = [{ index: 2, x: 2, y: -3 }];
  optimizeTop({ x: [0, 1, 2, 3, 4], y: [-10, -6, -3, -4, -9] }, peaks);

  expect(peaks).toStrictEqual([
    { index: 2, x: 2.2066950526114235, y: -2.9377981750092528 },
  ]);
});

test('keeps a top whose points are on both sides of zero', () => {
  const peaks = [{ index: 2, x: 2, y: 4 }];
  optimizeTop({ x: [0, 1, 2, 3, 4], y: [-3, -1, 4, 2, -2] }, peaks);

  expect(peaks).toStrictEqual([{ index: 2, x: 2, y: 4 }]);
});

test('keeps a top above zero next to a zero', () => {
  const peaks = [{ index: 2, x: 2, y: 5 }];
  optimizeTop({ x: [0, 1, 2, 3, 4], y: [0, 0, 5, 2, 0] }, peaks);

  expect(peaks).toStrictEqual([{ index: 2, x: 2, y: 5 }]);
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

test('puts the top of 3 equal points in their middle', () => {
  const peaks = [{ index: 3, x: 3, y: 18 }];
  optimizeTop({ x: [0, 1, 2, 3, 4, 5, 6], y: [0, 2, 18, 18, 18, 9, 2] }, peaks);

  expect(peaks).toStrictEqual([{ index: 3, x: 3, y: 18 }]);
});

test('puts the top of 3 equal points in their middle when detected at the edge', () => {
  const peaks = [{ index: 2, x: 2, y: 18 }];
  optimizeTop({ x: [0, 1, 2, 3, 4, 5, 6], y: [0, 2, 18, 18, 18, 9, 2] }, peaks);

  expect(peaks).toStrictEqual([{ index: 2, x: 3, y: 18 }]);
});

test('puts the top of 4 equal points between the 2 middle ones', () => {
  const peaks = [{ index: 3, x: 3, y: 18 }];
  optimizeTop(
    { x: [0, 1, 2, 3, 4, 5, 6, 7], y: [0, 2, 18, 18, 18, 18, 9, 2] },
    peaks,
  );

  expect(peaks).toStrictEqual([{ index: 3, x: 3.5, y: 18 }]);
});

test('refines 2 equal points like a sampled Gaussian', () => {
  const x = new Float64Array(7);
  const y = new Float64Array(7);
  for (let i = 0; i < 7; i++) {
    x[i] = i;
    y[i] = 10 * Math.exp(-((i - 2.5) ** 2) / (2 * 0.8 ** 2));
  }
  const peaks = [{ index: 2, x: 2, y: y[2] }];
  optimizeTop({ x, y }, peaks);

  expect(peaks[0].x).toBeCloseTo(2.5, 10);
  expect(peaks[0].y).toBeCloseTo(10, 10);
});

test('leaves equal points that rise to a higher top', () => {
  const peaks = [{ index: 2, x: 2, y: 5 }];
  optimizeTop({ x: [0, 1, 2, 3, 4, 5, 6], y: [0, 5, 5, 5, 5, 8, 3] }, peaks);

  expect(peaks).toStrictEqual([{ index: 2, x: 2, y: 5 }]);
});
