import { describe, it, expect } from 'vitest';
import { computeStripLayout, formatDate, resolveStripStyle, STRIP_WIDTH, STRIP_HEIGHT, serialNumber } from '../../src/engine/stripGenerator.js';
import { computeCrop, PHOTO_ASPECT } from '../../src/engine/imageProcessor.js';
import { THEMES } from '../../src/data/themes.js';

describe('strip layout', () => {
  it('default strip is 1200×3600 with four equal 4:3 photos', () => {
    const l = computeStripLayout({ border: 64, spacing: 30 });
    expect(l.width).toBe(STRIP_WIDTH);
    expect(l.height).toBe(STRIP_HEIGHT);
    expect(l.rects).toHaveLength(4);
    const { w, h } = l.rects[0];
    l.rects.forEach((r) => { expect(r.w).toBe(w); expect(r.h).toBe(h); });
    expect(w / h).toBeCloseTo(PHOTO_ASPECT, 2);
    // consistent spacing
    expect(l.rects[1].y - (l.rects[0].y + h)).toBe(30);
    expect(l.rects[3].y - (l.rects[2].y + h)).toBe(30);
    // footer keeps room for branding
    expect(l.footer.h).toBeGreaterThanOrEqual(330);
  });

  it.each(THEMES.map((t) => t.id))('theme %s fits inside the strip', (id) => {
    const st = resolveStripStyle({ themeId: id });
    const l = computeStripLayout({ border: st.border, spacing: st.spacing });
    const last = l.rects[3];
    expect(last.y + last.h).toBeLessThanOrEqual(STRIP_HEIGHT - 300);
    l.rects.forEach((r) => {
      expect(r.x).toBeGreaterThanOrEqual(0);
      expect(r.x + r.w).toBeLessThanOrEqual(STRIP_WIDTH);
    });
  });

  it('huge borders shrink photos but keep them centred and 4:3', () => {
    const l = computeStripLayout({ border: 160, spacing: 90 });
    const r = l.rects[0];
    expect(r.x * 2 + r.w).toBeCloseTo(STRIP_WIDTH, -1);
    expect(r.w / r.h).toBeCloseTo(PHOTO_ASPECT, 1);
  });

  it('keeps text legible when paper colour is overridden', () => {
    const dark = resolveStripStyle({ themeId: 'classic-cream', paperColor: 'black' });
    expect(dark.dark).toBe(true);
    expect(dark.ink.toUpperCase()).toBe('#F1E3CC');
    const light = resolveStripStyle({ themeId: 'midnight', paperColor: 'ivory' });
    expect(light.dark).toBe(false);
    expect(light.ink.toUpperCase()).toBe('#392A22');
  });
});

describe('formatting', () => {
  const d = new Date(2026, 11, 5);
  it('formats dates', () => {
    expect(formatDate(d, 'long')).toBe('05 December 2026');
    expect(formatDate(d, 'short')).toBe('05.12.26');
    expect(formatDate(d, 'us')).toBe('Dec 5, 2026');
    expect(formatDate(d, 'roman')).toBe('V · XII · MMXXVI');
    expect(formatDate(d, 'none')).toBe('');
  });
  it('serial numbers are stable per seed', () => {
    expect(serialNumber(7, 'A')).toBe(serialNumber(7, 'A'));
    expect(serialNumber(7, 'A')).toMatch(/^Nº \d{2}-\d{4}-A$/);
  });
});

describe('crop', () => {
  it('centre-crops 16:9 video to 4:3 with no distortion', () => {
    const c = computeCrop(1920, 1080);
    expect(c.sw / c.sh).toBeCloseTo(4 / 3, 5);
    expect(c.sx).toBe(240);
    expect(c.sy).toBe(0);
  });
  it('centre-crops portrait phone video to 4:3', () => {
    const c = computeCrop(1080, 1920);
    expect(c.sw).toBe(1080);
    expect(c.sh).toBe(810);
    expect(c.sy).toBe(555);
  });
});
