import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, test } from 'vitest';

import { gsd } from '../gsd.ts';

// 13C spectrum at 100.6 MHz, 144 to 146.2 ppm: 2 lines about 3 points wide.
const spectrum: { x: number[]; y: number[] } = JSON.parse(
  readFileSync(join(import.meta.dirname, 'data/c13SharpPeaks.json'), 'utf8'),
);

test('puts sharp peaks on their top when the spectrum is smoothed', () => {
  const peaks = gsd(spectrum, {
    sgOptions: { windowSize: 5, polynomial: 3 },
    // 3 times the median absolute intensity of the whole spectrum
    noiseLevel: 226674,
    minMaxRatio: 0.05,
    smoothY: true,
    realTopDetection: true,
  });
  const sharp = peaks.filter((peak) => peak.y > 1e6);

  expect(spectrum.y[75]).toBe(1285260);
  expect(spectrum.y[280]).toBe(1268627);
  expect(sharp).toHaveLength(2);
  expect(sharp[0].index).toBe(75);
  expect(sharp[0].x).toBeCloseTo(144.55209, 5);
  expect(sharp[0].y).toBeCloseTo(1315406.8, 1);
  expect(sharp[1].index).toBe(280);
  expect(sharp[1].x).toBeCloseTo(146.04302, 5);
  expect(sharp[1].y).toBeCloseTo(1323313.4, 1);
});
