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
