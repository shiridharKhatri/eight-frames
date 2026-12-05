import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { sessionReducer, initialState, TOTAL_SHOTS } from '../engine/session.js';
import { captureRawFrame } from '../engine/imageProcessor.js';

let photoSerial = 0;
export function makePhoto(raw, origin = 'camera') {
  photoSerial += 1;
  return { id: `p${Date.now().toString(36)}${photoSerial}`, raw, origin, takenAt: new Date() };
}

/**
 * Drives the session reducer in real time: one interval, absolute timestamps,
 * token-guarded captures. Safe under React StrictMode double-invocation.
 */
export function usePhotoSession({ videoRef, camera, audio, prefs, reducedMotion }) {
  const [state, dispatch] = useReducer(sessionReducer, { ...initialState, countdownMs: prefs.countdown * 1000 });
  const [now, setNow] = useState(() => performance.now());
  const [flashKey, setFlashKey] = useState(0);
  const [freeze, setFreeze] = useState(null);
  const [announcement, setAnnouncement] = useState('');
  const handledTokens = useRef(new Set());
  const lastSecond = useRef(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;

  const announce = useCallback((msg) => setAnnouncement(msg), []);

  // keep countdown length in sync with preferences (reducer ignores it mid-session)
  useEffect(() => {
    dispatch({ type: 'SET_COUNTDOWN', ms: prefs.countdown * 1000 });
  }, [prefs.countdown]);

  const running = (state.stage === 'session' || state.stage === 'retake') && !state.paused;

  // ── single clock ───────────────────────────────────────
  useEffect(() => {
    if (!running) return undefined;
    const id = setInterval(() => {
      const t = performance.now();
      setNow(t);
      dispatch({ type: 'TICK', now: t });
    }, 100);
    return () => clearInterval(id);
  }, [running]);

  // ── countdown sounds + announcements ───────────────────
  const shot = state.shot;
  const secondsLeft = shot && (shot.phase === 'countdown' || shot.phase === 'intro') && !state.paused ? Math.max(0, Math.ceil((shot.endsAt - now) / 1000)) : null;
  useEffect(() => {
    if (!shot || state.paused) { lastSecond.current = null; return; }
    if (shot.phase === 'intro') {
      if (lastSecond.current !== 'intro') announce('Get ready. The session is about to begin.');
      lastSecond.current = 'intro';
      return;
    }
    if (shot.phase !== 'countdown' || secondsLeft === null) return;
    const key = `${shot.index}:${secondsLeft}`;
    if (lastSecond.current === key || secondsLeft === 0) return;
    lastSecond.current = key;
    audio.sfx.tick(secondsLeft === 1);
    if (secondsLeft === 1 && prefsRef.current.flash) audio.sfx.flashCharge(0.8);
    const total = stateRef.current.stage === 'retake' ? 'Retake' : `Photo ${shot.index + 1} of ${TOTAL_SHOTS}`;
    announce(`${total}. ${secondsLeft}`);
  }, [shot, secondsLeft, state.paused, audio, announce]);

  // ── capture (exactly once per token) ───────────────────
  useEffect(() => {
    if (!shot || shot.phase !== 'capture' || !shot.token) return;
    if (handledTokens.current.has(shot.token)) return;
    handledTokens.current.add(shot.token);
    const token = shot.token;
    const video = videoRef.current;
    try {
      if (!video || video.readyState < 2) throw new Error('Video not ready');
      const raw = captureRawFrame(video);
      audio.sfx.shutter();
      setFlashKey((k) => k + 1);
      const photo = makePhoto(raw, 'camera');
      setFreeze(photo);
      const t = performance.now();
      dispatch({ type: 'CAPTURED', token, photo, now: t, holdMs: reducedMotion ? 900 : 1100 });
      announce(stateRef.current.stage === 'retake' ? 'Retake captured.' : `Captured photo ${shot.index + 1} of ${TOTAL_SHOTS}.`);
    } catch {
      dispatch({ type: 'CAPTURE_FAILED', token });
      announce('The camera did not respond. Session paused.');
    }
  }, [shot, videoRef, audio, announce, reducedMotion]);

  // clear freeze frame when returning to live
  useEffect(() => {
    if (!shot || shot.phase !== 'hold') setFreeze(null);
  }, [shot]);

  // ── interruptions: tab hidden, screen locked, app switched ─
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'hidden') {
        const s = stateRef.current;
        if ((s.stage === 'session' || s.stage === 'retake') && !s.paused) {
          dispatch({ type: 'PAUSE', now: performance.now(), reason: 'hidden' });
          audio.pause();
        }
      }
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pagehide', onVis);
    };
  }, [audio]);

  // ── public actions ─────────────────────────────────────
  const start = useCallback(async () => {
    if (stateRef.current.stage !== 'ready') return;
    handledTokens.current.clear();
    audio.sfx.clunk();
    dispatch({ type: 'START_SESSION', now: performance.now(), countdownMs: prefsRef.current.countdown * 1000 });
    announce('Session started. Eight photographs. Get ready.');
    audio.play();
  }, [audio, announce]);

  const pause = useCallback(() => {
    dispatch({ type: 'PAUSE', now: performance.now(), reason: 'user' });
    audio.pause();
    announce('Session paused.');
  }, [audio, announce]);

  const resume = useCallback(() => {
    const s = stateRef.current;
    if (s.cameraError || camera.status !== 'ready') return;
    dispatch({ type: 'RESUME', now: performance.now() });
    if (s.stage === 'session') audio.play();
    announce('Session resumed.');
  }, [audio, announce, camera.status]);

  const cancel = useCallback(() => {
    dispatch({ type: 'CANCEL_SESSION' });
    audio.fadeOut(0.6);
    setFreeze(null);
    announce('Session cancelled. No photographs were kept.');
  }, [audio, announce]);

  const retake = useCallback((index) => {
    dispatch({ type: 'START_RETAKE', index, now: performance.now() + 600 });
    announce(`Retaking photo ${index + 1}.`);
  }, [announce]);

  return { state, dispatch, secondsLeft, flashKey, freeze, announcement, announce, start, pause, resume, cancel, retake };
}
