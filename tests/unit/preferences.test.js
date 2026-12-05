import { describe, it, expect } from 'vitest';
import { sanitizePreferences, DEFAULT_PREFERENCES } from '../../src/hooks/usePreferences.js';
import { buildPoseList, POSE_COLLECTIONS } from '../../src/data/poses.js';
import { TRACKS, MUSIC_CATEGORIES } from '../../src/data/music.js';
import { classifyCameraError } from '../../src/engine/camera.js';

describe('preferences', () => {
  it('falls back to defaults for garbage', () => {
    expect(sanitizePreferences(null)).toEqual(DEFAULT_PREFERENCES);
    expect(sanitizePreferences('nope')).toEqual(DEFAULT_PREFERENCES);
  });
  it('clamps and validates values', () => {
    const p = sanitizePreferences({ countdown: 7, volume: 9, filterId: 'evil', adjustments: { contrast: 5 }, strip: { caption: 'x'.repeat(200), stickers: ['star', 'bad'] } });
    expect(p.countdown).toBe(5);
    expect(p.volume).toBe(1);
    expect(p.filterId).toBe(DEFAULT_PREFERENCES.filterId);
    expect(p.adjustments.contrast).toBe(1);
    expect(p.strip.caption).toHaveLength(60);
    expect(p.strip.stickers).toEqual(['star']);
  });
  it('never contains photographs', () => {
    const p = sanitizePreferences({ photos: ['data:image/png;base64,AAAA'], adjustments: {} });
    expect(JSON.stringify(p)).not.toContain('data:image');
  });
});

describe('poses', () => {
  it('every collection gives eight prompts', () => {
    for (const id of Object.keys(POSE_COLLECTIONS)) expect(buildPoseList(id, 1)).toHaveLength(8);
  });
  it('random is seeded and has no duplicates', () => {
    const a = buildPoseList('random', 99);
    expect(a).toEqual(buildPoseList('random', 99));
    expect(new Set(a).size).toBe(8);
  });
  it('no instructions means empty prompts', () => {
    expect(buildPoseList('none').every((p) => p === '')).toBe(true);
  });
});

describe('music catalogue', () => {
  it('every category has at least one track', () => {
    for (const c of MUSIC_CATEGORIES) expect(TRACKS.some((t) => t.category === c.id)).toBe(true);
  });
});

describe('camera errors', () => {
  it('classifies common getUserMedia failures', () => {
    expect(classifyCameraError({ name: 'NotAllowedError' })).toBe('denied');
    expect(classifyCameraError({ name: 'NotFoundError' })).toBe('notfound');
    expect(classifyCameraError({ name: 'NotReadableError' })).toBe('inuse');
    expect(classifyCameraError({ name: 'Weird' })).toBe('unknown');
  });
});
