import { expect, test } from 'vitest';

import { optimizeTop } from '../optimizeTop.ts';

test.each([undefined, {}, { refineByFit: false }])(
  'uses only log-quadratic interpolation with options %j',
  (options) => {
    const data = { x: [0, 1, 2, 3, 4], y: [1, 3, 5, 3, 1] };
    const peaks = [{ index: 2, x: 2, y: 4 }];

    optimizeTop(data, peaks, true, options);

    expect(peaks).toStrictEqual([{ index: 2, x: 2, y: expect.closeTo(5, 12) }]);
  },
);

test('recovers the apex of an off-grid Gaussian from a nearby index', () => {
  const x = [0, 1, 2, 3, 4];
  const center = 2.25;
  const height = 10;
  const y = x.map((value) => height * Math.exp(-((value - center) ** 2)));
  const peaks = [{ index: 1, x: x[1], y: y[1] }];

  optimizeTop({ x, y }, peaks);

  expect(peaks).toStrictEqual([
    { index: 1, x: expect.closeTo(center, 12), y: expect.closeTo(height, 12) },
  ]);
});

test('recovers an off-grid Gaussian apex at large, unevenly spaced coordinates', () => {
  const origin = 1e12;
  const center = origin + 0.25;
  const height = 10;
  const x = [-3, -1, 0, 1.5, 3].map((offset) => origin + offset);
  const y = x.map((value) => height * Math.exp(-((value - center) ** 2) / 2));
  const peaks = [{ index: 2, x: x[2], y: y[2] }];

  optimizeTop({ x, y }, peaks);

  expect(peaks).toStrictEqual([
    { index: 2, x: center, y: expect.closeTo(10, 12) },
  ]);
});

test.each([0, -1])('keeps the detected top with a neighbor of %s', (left) => {
  const x = [0, 1, 2, 3, 4];
  const y = [0, left, 10, 2, 0];
  const detected = { index: 2, x: 2, y: 8 };
  const peaks = [{ ...detected }];

  optimizeTop({ x, y }, peaks);

  expect(peaks).toStrictEqual([detected]);
});

test.each([
  {
    kind: 'clean',
    noise: [],
    correctedX: 0.007337764187037519,
    lmHeight: 1.9935020025497332,
  },
  {
    kind: 'with mild deterministic noise',
    noise: [0.004, -0.005, 0.003, -0.004, 0.002, 0.005, -0.003],
    correctedX: 0.007443012106917543,
    lmHeight: 1.9896511321731576,
  },
])(
  'fits the $kind off-grid Lorentzian at the interpolated x using seven samples',
  ({ noise, correctedX, lmHeight }) => {
    const x = [-0.08, -0.06, -0.04, -0.02, 0, 0.02, 0.04, 0.06, 0.08];
    const y = x.map((value, i) =>
      i === 0 || i === x.length - 1
        ? 0
        : (2 / (1 + ((2 * (value - 0.008)) / 0.05) ** 2)) *
          (1 + (noise[i - 1] ?? 0)),
    );
    const data = { x, y };
    const original = { x: x.slice(), y: y.slice() };
    const peaks = [{ index: 4, x: x[4], y: y[4] }];

    optimizeTop(data, peaks, true, { refineByFit: true });

    expect(peaks).toStrictEqual([
      {
        index: 4,
        x: expect.closeTo(correctedX, 12),
        y: expect.closeTo(lmHeight, 6),
      },
    ]);
    expect(data).toStrictEqual(original);
  },
);

test.each([
  { reason: 'fewer than five samples', sampleCount: 4 },
  { reason: 'a non-finite local intensity', sampleCount: 7, invalidIndex: 0 },
])(
  'falls back to the log-quadratic estimate with $reason',
  ({ sampleCount, invalidIndex }) => {
    const x = Array.from({ length: sampleCount }, (_, i) => i);
    const center = 2.25;
    const height = 10;
    const y = x.map((value, i) =>
      i === invalidIndex
        ? Number.NaN
        : height * Math.exp(-((value - center) ** 2)),
    );
    const peaks = [{ index: 2, x: x[2], y: y[2] }];

    optimizeTop({ x, y }, peaks, true, { refineByFit: true });

    expect(peaks).toStrictEqual([
      {
        index: 2,
        x: expect.closeTo(center, 12),
        y: expect.closeTo(height, 12),
      },
    ]);
  },
);
