import { describe, expect, it } from 'vitest';
import {
  MATCH_THRESHOLD,
  catalogueCrops,
  colorHistogram,
  contentBounds,
  hammingDistance,
  histogramIntersection,
  matchScore,
  signatureFromPixels,
  toLuma,
} from './image-search';

const SIZE = 128;
type Rgb = [number, number, number];

/** Builds a SIZE×SIZE RGBA raster from a per-pixel colour function. */
function raster(paint: (x: number, y: number) => Rgb): Uint8ClampedArray {
  const out = new Uint8ClampedArray(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const [r, g, b] = paint(x / SIZE, y / SIZE);
      out.set([r, g, b, 255], (y * SIZE + x) * 4);
    }
  }
  return out;
}

// A stand-in "furniture photo": warm wood tones, a dark seat block, a light wall
// and some texture, so every hash has structure to work with.
const chair = (x: number, y: number): Rgb => {
  const wall: Rgb = [228, 220, 205];
  const grain = 18 * Math.sin(x * 40 + y * 6);
  if (y > 0.55 && x > 0.2 && x < 0.8) return [120 + grain, 72 + grain / 2, 40];
  if (y > 0.2 && y <= 0.55 && x > 0.25 && x < 0.38) return [96 + grain, 58, 32];
  if (y > 0.85) return [70, 64, 60];
  return [wall[0] - 30 * y, wall[1] - 30 * y, wall[2] - 30 * y];
};

// Something unrelated: a sky-and-grass landscape.
const landscape = (_x: number, y: number): Rgb => (y < 0.6 ? [58 + 110 * y, 123 + 90 * y, 213] : [46, 139 - 60 * (y - 0.6), 58]);

const brighter = (paint: typeof chair) => (x: number, y: number) => paint(x, y).map((v) => Math.min(255, v * 1.2 + 10)) as Rgb;

describe('hammingDistance', () => {
  it('counts differing bits and rejects unequal lengths', () => {
    expect(hammingDistance('1010', '1010')).toBe(0);
    expect(hammingDistance('1010', '0101')).toBe(4);
    expect(hammingDistance('10', '101')).toBe(Infinity);
  });
});

describe('colour histogram', () => {
  it('is normalised and identical images overlap fully', () => {
    const h = colorHistogram(raster(chair));
    expect(h.reduce((s, v) => s + v, 0)).toBeCloseTo(1, 6);
    expect(histogramIntersection(h, h)).toBeCloseTo(1, 6);
  });

  it('barely overlaps for unrelated colour schemes', () => {
    expect(histogramIntersection(colorHistogram(raster(chair)), colorHistogram(raster(landscape)))).toBeLessThan(0.2);
  });
});

describe('matchScore', () => {
  const chairSig = signatureFromPixels(raster(chair), SIZE);

  it('scores an identical photo as a perfect match', () => {
    expect(matchScore(chairSig, [chairSig])).toBeCloseTo(1, 6);
  });

  it('still matches the same photo with the brightness raised', () => {
    const score = matchScore(signatureFromPixels(raster(brighter(chair)), SIZE), [chairSig]);
    expect(score).toBeGreaterThan(0.75);
  });

  it('keeps an unrelated photo below the match threshold', () => {
    const score = matchScore(signatureFromPixels(raster(landscape), SIZE), [chairSig]);
    expect(score).toBeLessThan(MATCH_THRESHOLD);
  });

  it('uses the best-agreeing crop of the catalogue photo', () => {
    const query = signatureFromPixels(raster(brighter(chair)), SIZE);
    const unrelatedCrop = signatureFromPixels(raster(landscape), SIZE);
    expect(matchScore(query, [unrelatedCrop, chairSig])).toBeGreaterThan(0.75);
  });

  it('returns 0 when there is nothing to compare against', () => {
    expect(matchScore(chairSig, [])).toBe(0);
  });
});

describe('contentBounds', () => {
  it('finds a photo sitting on a plain white page', () => {
    const framed = raster((x, y) => (x < 0.25 || x > 0.75 || y < 0.2 || y > 0.8 ? [255, 255, 255] : chair(x, y)));
    const bounds = contentBounds(toLuma(framed), SIZE);
    expect(bounds).not.toBeNull();
    const [x, y, w, h] = bounds!;
    expect(x).toBeCloseTo(0.25, 1);
    expect(y).toBeCloseTo(0.2, 1);
    expect(w).toBeCloseTo(0.5, 1);
    expect(h).toBeCloseTo(0.6, 1);
  });

  it('leaves a photo without borders alone', () => {
    const textured = raster((x, y) => { const v = 128 + 100 * Math.sin(x * 70) * Math.cos(y * 55); return [v, v * 0.8, v * 0.6]; });
    expect(contentBounds(toLuma(textured), SIZE)).toBeNull();
  });

  it('also reads a plain backdrop along one edge as trimmable', () => {
    // The chair's wall is near-uniform across its top rows, so a trimmed
    // reading exists; callers keep the untrimmed reading as well.
    const [, y, , h] = contentBounds(toLuma(raster(chair)), SIZE)!;
    expect(y).toBeGreaterThan(0);
    expect(y + h).toBeCloseTo(1, 6);
  });

  it('does not trim a plain image down to nothing', () => {
    expect(contentBounds(toLuma(raster(() => [200, 200, 200])), SIZE)).toBeNull();
  });
});

describe('catalogueCrops', () => {
  const inside = ([x, y, w, h]: number[]) => x >= 0 && y >= 0 && x + w <= 1 + 1e-9 && y + h <= 1 + 1e-9;

  it('adds square slices only for non-square photos, all inside the frame', () => {
    expect(catalogueCrops(1)).toHaveLength(11);
    expect(catalogueCrops(16 / 9)).toHaveLength(14);
    expect(catalogueCrops(3 / 4)).toHaveLength(14);
    for (const crop of [...catalogueCrops(16 / 9), ...catalogueCrops(3 / 4)]) expect(inside(crop)).toBe(true);
  });
});
