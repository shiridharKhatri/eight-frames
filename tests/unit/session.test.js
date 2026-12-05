import { describe, it, expect } from 'vitest';
import { sessionReducer, initialState, TOTAL_SHOTS, INTRO_MS, HOLD_MS } from '../../src/engine/session.js';

const ready = () => ({ ...initialState, stage: 'ready', countdownMs: 3000 });

/** Drive the reducer like the hook does: tick through time, capture on request. */
function runSession(state, { start = 0, step = 100, until = 120000, onCapture } = {}) {
  let s = state;
  let now = start;
  let captures = 0;
  while (now < until && s.stage === 'session') {
    now += step;
    s = sessionReducer(s, { type: 'TICK', now });
    if (s.shot?.phase === 'capture') {
      captures += 1;
      const token = s.shot.token;
      s = sessionReducer(s, { type: 'CAPTURED', token, photo: { id: `p${captures}` }, now });
      // a duplicate dispatch of the same token (e.g. StrictMode) must be ignored
      const dup = sessionReducer(s, { type: 'CAPTURED', token, photo: { id: 'dup' }, now });
      expect(dup).toBe(s);
      onCapture?.(s, now);
    }
  }
  return { state: s, captures, now };
}

describe('session reducer', () => {
  it('only starts from the ready stage', () => {
    expect(sessionReducer(initialState, { type: 'START_SESSION', now: 0 })).toBe(initialState);
    const s = sessionReducer(ready(), { type: 'START_SESSION', now: 0 });
    expect(s.stage).toBe('session');
    expect(s.shot.phase).toBe('intro');
  });

  it('captures exactly eight photographs then completes', () => {
    const s0 = sessionReducer(ready(), { type: 'START_SESSION', now: 0 });
    const { state, captures } = runSession(s0);
    expect(captures).toBe(TOTAL_SHOTS);
    expect(state.stage).toBe('complete');
    expect(state.photos.every(Boolean)).toBe(true);
    expect(new Set(state.photos.map((p) => p.id)).size).toBe(8);
  });

  it('times each pose by the configured countdown', () => {
    const s0 = sessionReducer(ready(), { type: 'START_SESSION', now: 0, countdownMs: 5000 });
    const times = [];
    runSession(s0, { step: 50, onCapture: (_s, now) => times.push(now) });
    expect(times[0]).toBeGreaterThanOrEqual(INTRO_MS + 5000);
    expect(times[0]).toBeLessThanOrEqual(INTRO_MS + 5000 + 100);
    for (let i = 1; i < times.length; i++) {
      const gap = times[i] - times[i - 1];
      expect(gap).toBeGreaterThanOrEqual(HOLD_MS + 5000);
      expect(gap).toBeLessThanOrEqual(HOLD_MS + 5000 + 150);
    }
  });

  it('ignores captures with a stale token', () => {
    let s = sessionReducer(ready(), { type: 'START_SESSION', now: 0 });
    s = sessionReducer(s, { type: 'TICK', now: INTRO_MS + 1 });
    s = sessionReducer(s, { type: 'TICK', now: INTRO_MS + 3002 });
    expect(s.shot.phase).toBe('capture');
    const same = sessionReducer(s, { type: 'CAPTURED', token: 'old:token', photo: {}, now: 1 });
    expect(same).toBe(s);
  });

  it('pauses and resumes without losing progress', () => {
    let s = sessionReducer(ready(), { type: 'START_SESSION', now: 0 });
    s = sessionReducer(s, { type: 'TICK', now: INTRO_MS }); // countdown begins: ends at 6000
    s = sessionReducer(s, { type: 'PAUSE', now: 4000, reason: 'user' });
    expect(s.paused).toBe(true);
    expect(s.shot.remaining).toBe(2000);
    // ticks while paused do nothing
    expect(sessionReducer(s, { type: 'TICK', now: 99999 })).toBe(s);
    s = sessionReducer(s, { type: 'RESUME', now: 50000 });
    expect(s.paused).toBe(false);
    expect(s.shot.endsAt).toBe(52000);
  });

  it('gives a full countdown after an interruption (no surprise photos)', () => {
    let s = sessionReducer(ready(), { type: 'START_SESSION', now: 0 });
    s = sessionReducer(s, { type: 'TICK', now: INTRO_MS });
    s = sessionReducer(s, { type: 'PAUSE', now: 5900, reason: 'hidden' });
    s = sessionReducer(s, { type: 'RESUME', now: 10000 });
    expect(s.shot.endsAt).toBe(13000);
  });

  it('pausing during a capture request redoes that frame', () => {
    let s = sessionReducer(ready(), { type: 'START_SESSION', now: 0 });
    s = sessionReducer(s, { type: 'TICK', now: INTRO_MS });
    s = sessionReducer(s, { type: 'TICK', now: INTRO_MS + 3000 });
    const token = s.shot.token;
    s = sessionReducer(s, { type: 'PAUSE', now: INTRO_MS + 3000, reason: 'hidden' });
    expect(s.shot.phase).toBe('countdown');
    expect(sessionReducer(s, { type: 'CAPTURED', token, photo: {}, now: 1 })).toBe(s);
  });

  it('cancel clears all photographs', () => {
    let s = sessionReducer(ready(), { type: 'START_SESSION', now: 0 });
    s = runSession(s, { until: INTRO_MS + 9000 }).state;
    expect(s.photos.filter(Boolean).length).toBeGreaterThan(0);
    s = sessionReducer(s, { type: 'CANCEL_SESSION' });
    expect(s.stage).toBe('ready');
    expect(s.photos.every((p) => p === null)).toBe(true);
  });

  it('camera loss pauses an active session instead of capturing blind', () => {
    let s = sessionReducer(ready(), { type: 'START_SESSION', now: 0 });
    s = sessionReducer(s, { type: 'CAMERA_ERROR', error: 'interrupted', now: 100 });
    expect(s.stage).toBe('session');
    expect(s.paused).toBe(true);
    expect(s.pauseReason).toBe('camera');
  });

  it('countdown changes are ignored mid-session', () => {
    let s = sessionReducer(ready(), { type: 'START_SESSION', now: 0 });
    s = sessionReducer(s, { type: 'SET_COUNTDOWN', ms: 10000 });
    expect(s.countdownMs).toBe(3000);
  });

  it('supports retake, reorder, remove and replace in review', () => {
    let s = { ...initialState, stage: 'review', countdownMs: 3000, photos: Array.from({ length: 8 }, (_, i) => ({ id: `p${i}` })) };
    s = sessionReducer(s, { type: 'MOVE_PHOTO', from: 0, to: 1 });
    expect(s.photos[0].id).toBe('p1');
    expect(s.photos[1].id).toBe('p0');
    s = sessionReducer(s, { type: 'REMOVE_PHOTO', index: 3 });
    expect(s.photos[3]).toBeNull();
    expect(sessionReducer(s, { type: 'DEVELOP' }).stage).toBe('review'); // cannot print with a gap
    s = sessionReducer(s, { type: 'SET_PHOTO', index: 3, photo: { id: 'new' } });
    s = sessionReducer(s, { type: 'START_RETAKE', index: 5, now: 0 });
    expect(s.stage).toBe('retake');
    s = sessionReducer(s, { type: 'TICK', now: 3001 });
    expect(s.shot.phase).toBe('capture');
    s = sessionReducer(s, { type: 'CAPTURED', token: s.shot.token, photo: { id: 'retaken' }, now: 3001 });
    expect(s.photos[5].id).toBe('retaken');
    s = sessionReducer(s, { type: 'TICK', now: 3001 + HOLD_MS });
    expect(s.stage).toBe('review');
    s = sessionReducer(s, { type: 'DEVELOP' });
    expect(s.stage).toBe('developing');
  });

  it('upload mode fills empty slots in order and stops at eight', () => {
    let s = sessionReducer(initialState, { type: 'USE_UPLOADS' });
    s = sessionReducer(s, { type: 'ADD_UPLOADS', photos: Array.from({ length: 10 }, (_, i) => ({ id: `u${i}` })) });
    expect(s.photos.map((p) => p.id)).toEqual(['u0', 'u1', 'u2', 'u3', 'u4', 'u5', 'u6', 'u7']);
  });

  it('new session clears everything', () => {
    const s = sessionReducer({ ...initialState, stage: 'result', photos: Array(8).fill({ id: 'x' }) }, { type: 'NEW_SESSION' });
    expect(s.stage).toBe('welcome');
    expect(s.photos.every((p) => p === null)).toBe(true);
  });
});
