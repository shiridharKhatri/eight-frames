import { describe, it, expect } from 'vitest';
import { buildPipeline, applyPipeline, resolveEffects, prng } from '../../src/engine/filters.js';
import { FILTERS } from '../../src/data/filters.js';

function fakeImage(pixels) {
  const data = new Uint8ClampedArray(pixels.length * 4);
  pixels.forEach(([r, g, b], i) => data.set([r, g, b, 255], i * 4));
  return { data, width: pixels.length, height: 1 };
}
const sample = [[0, 0, 0], [255, 255, 255], [200, 40, 30], [30, 160, 90], [20, 60, 220], [128, 128, 128]];

describe('film pipeline', () => {
  it('Original with no adjustments is an exact identity (skipped)', () => {
    expect(buildPipeline('original', {})).toBeNull();
  });

  it('Original with user adjustments still processes', () => {
    expect(buildPipeline('original', { contrast: 0.4 })).not.toBeNull();
  });

  it.each(['classic-bw', 'silver-gelatin'])('%s produces neutral greys', (id) => {
    const img = applyPipeline(fakeImage(sample), buildPipeline(id, {}));
    for (let i = 0; i < img.data.length; i += 4) {
      expect(Math.abs(img.data[i] - img.data[i + 1])).toBeLessThanOrEqual(4);
      expect(Math.abs(img.data[i + 1] - img.data[i + 2])).toBeLessThanOrEqual(4);
    }
  });

  it('Sepia toning is warm (red > green > blue on mid tones)', () => {
    const img = applyPipeline(fakeImage([[128, 128, 128]]), buildPipeline('sepia', {}));
    const [r, g, b] = img.data;
    expect(r).toBeGreaterThan(g);
    expect(g).toBeGreaterThan(b);
  });

  it('Faded Film lifts the black point', () => {
    const img = applyPipeline(fakeImage([[0, 0, 0]]), buildPipeline('faded', {}));
    expect(img.data[0]).toBeGreaterThan(25);
  });

  it('1978 warms a neutral grey', () => {
    const img = applyPipeline(fakeImage([[150, 150, 150]]), buildPipeline('1978', {}));
    expect(img.data[0]).toBeGreaterThan(img.data[2]);
  });

  it('intensity 0 leaves pixels untouched', () => {
    const src = fakeImage(sample);
    const copy = new Uint8ClampedArray(src.data);
    applyPipeline(src, buildPipeline('cinema', { intensity: 0 }));
    expect(Array.from(src.data)).toEqual(Array.from(copy));
  });

  it('is deterministic — the same input always gives the same print', () => {
    for (const f of FILTERS) {
      const a = applyPipeline(fakeImage(sample), buildPipeline(f.id, { warmth: 0.3 }));
      const b = applyPipeline(fakeImage(sample), buildPipeline(f.id, { warmth: 0.3 }));
      expect(Array.from(a.data)).toEqual(Array.from(b.data));
    }
  });

  it('user grain/vignette override stock defaults', () => {
    expect(resolveEffects('classic-bw', { grain: 0 }).grain).toBe(0);
    expect(resolveEffects('classic-bw', {}).grain).toBeGreaterThan(0);
    expect(resolveEffects('original', {}).vignette).toBe(0);
  });

  it('prng is seeded and repeatable', () => {
    const a = prng(42), b = prng(42);
    for (let i = 0; i < 5; i++) expect(a()).toBe(b());
  });
});
