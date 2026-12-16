import type { DataXY } from 'cheminfo-types';
import { generateSpectrum } from 'spectrum-generator';
import { expect, test } from 'vitest';

import type { GSDPeak } from '../GSDPeak.ts';
import type { GSDPeakID } from '../gsd.ts';
import { gsd } from '../gsd.ts';

const peaks = [
  { x: -0.5, y: 1, width: 0.05 },
  { x: 0.5, y: 1, width: 0.05 },
];

const data: DataXY = generateSpectrum(peaks, {
  generator: {
    from: -1,
    to: 1,
    nbPoints: 101,
  },
  peakOptions: {
    factor: 6,
  },
});

// when smoothY we should take care that the peak is still as the same position but the height will be reduced
// we have here a low resolution spectrum so the impact is big

test('positive maxima peaks', () => {
  const peakList = gsd(data);

  const expected: GSDPeak[] = [
    {
      x: -0.5,
      y: 1,
      ddY: -259.83290100626783,
      width: 0.08,
      index: 25,
      inflectionPoints: {
        from: { index: 23, x: -0.54 },
        to: { index: 27, x: -0.46 },
      },
    },
    {
      x: 0.5,
      y: 1,
      ddY: -259.83290100626783,
      width: 0.08,
      index: 75,
      inflectionPoints: {
        from: { index: 73, x: 0.46 },
        to: { index: 77, x: 0.54 },
      },
    },
  ];

  expect(peakList).toBeDeepCloseTo(addMissingID(peakList, expected) as never);
});

test('negative maxima peaks', () => {
  const peakList = gsd({ x: data.x, y: data.y.map((value) => value - 2) }, {});

  const expected: GSDPeak[] = [
    {
      x: -0.5,
      y: -1,
      ddY: -259.83290100626783,
      width: 0.08,
      index: 25,
      inflectionPoints: {
        from: { index: 23, x: -0.54 },
        to: { index: 27, x: -0.46 },
      },
    },
    {
      x: 0.5,
      y: -1,
      ddY: -259.83290100626783,
      width: 0.08,
      index: 75,
      inflectionPoints: {
        from: { index: 73, x: 0.46 },
        to: { index: 77, x: 0.54 },
      },
    },
  ];

  expect(peakList).toBeDeepCloseTo(addMissingID(peakList, expected) as never);
});

test('Negative peaks', () => {
  // we check negative peaks
  const peakList = gsd(
    { x: data.x, y: data.y.map((value) => -value) },
    { maxCriteria: false },
  );
  const expected = [
    {
      x: -0.5,
      y: -1,
      ddY: 259.83290100626783,
      width: 0.08,
      index: 25,
      inflectionPoints: {
        from: { index: 23, x: -0.54 },
        to: { index: 27, x: -0.46 },
      },
    },
    {
      x: 0.5,
      y: -1,
      ddY: 259.83290100626783,
      width: 0.08,
      index: 75,
      inflectionPoints: {
        from: { index: 73, x: 0.46 },
        to: { index: 77, x: 0.54 },
      },
    },
  ];

  expect(peakList).toBeDeepCloseTo(addMissingID(peakList, expected) as never);
});

test('minima peaks', () => {
  // we check negative peaks
  const peakList = gsd(
    { x: data.x, y: data.y.map((value) => 1 - value) },
    { maxCriteria: false },
  );
  const expected = [
    {
      x: -0.5,
      y: 0,
      ddY: 259.83290100626783,
      width: 0.08,
      index: 25,
      inflectionPoints: {
        from: { index: 23, x: -0.54 },
        to: { index: 27, x: -0.46 },
      },
    },
    {
      x: 0.5,
      y: 0,
      ddY: 259.83290100626783,
      width: 0.08,
      index: 75,
      inflectionPoints: {
        from: { index: 73, x: 0.46 },
        to: { index: 77, x: 0.54 },
      },
    },
  ];

  expect(peakList).toBeDeepCloseTo(addMissingID(peakList, expected) as never);
});

test('negative peaks with maxCriteria true', () => {
  const peakList = gsd(
    { x: data.x, y: data.y.map((value) => -value) },
    { maxCriteria: true },
  );

  expect(peakList).toHaveLength(0);
});

test('negative peaks with realTopDetection', () => {
  const shape = generateSpectrum([{ x: 0.013, y: 1, width: 0.1 }], {
    generator: { from: -1, to: 1, nbPoints: 101 },
  });
  const negative = new Float64Array(shape.y.length);
  for (let i = 0; i < shape.y.length; i++) {
    negative[i] = -10 * shape.y[i];
  }

  const peakList = gsd(
    { x: shape.x, y: negative },
    { maxCriteria: false, realTopDetection: true },
  );

  // A negative peak returns to zero: the log parabola is exact.
  expect(peakList).toHaveLength(1);
  expect(peakList[0].index).toBe(51);
  expect(peakList[0].x).toBeCloseTo(0.013, 10);
  expect(peakList[0].y).toBeCloseTo(-10, 10);
});

test('minima of positive data with realTopDetection', () => {
  const dip = generateSpectrum([{ x: 0.013, y: 1, width: 0.1 }], {
    generator: { from: -1, to: 1, nbPoints: 101 },
  });
  const transmittance = new Float64Array(dip.y.length);
  for (let i = 0; i < dip.y.length; i++) {
    transmittance[i] = 100 - 60 * dip.y[i];
  }

  const peakList = gsd(
    { x: dip.x, y: transmittance },
    { maxCriteria: false, realTopDetection: true },
  );

  // The dip is at x 0.013 and y 40; its closest point is at 0.02 and 40.59.
  expect(peakList).toHaveLength(1);
  expect(peakList[0].index).toBe(51);
  expect(peakList[0].x).toBeCloseTo(0.01333208233624934, 10);
  expect(peakList[0].y).toBeCloseTo(40.125709687989925, 10);
});

function addMissingID(peaks: GSDPeakID[], expected: GSDPeak[]) {
  for (let i = 0; i < expected.length; i++) {
    expected[i].id = peaks[i].id;
  }
  return expected;
}
