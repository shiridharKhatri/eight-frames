/**
 * The booth's session controller — a pure reducer so it can be unit-tested and so
 * React re-renders/remounts can never fire duplicate captures. All timing is based
 * on absolute timestamps (`endsAt`) rather than chained timeouts.
 */
export const TOTAL_SHOTS = 8;
export const INTRO_MS = 3000;
export const HOLD_MS = 1100;

export const STAGES = ['welcome', 'permission', 'preparing', 'ready', 'session', 'complete', 'review', 'retake', 'developing', 'printing', 'result'];

export function emptyPhotos() {
  return Array(TOTAL_SHOTS).fill(null);
}

export const initialState = {
  stage: 'welcome',
  source: 'camera',
  photos: emptyPhotos(),
  shot: null, // { index, phase: 'intro'|'countdown'|'capture'|'hold', endsAt, remaining, token }
  paused: false,
  pauseReason: null,
  runId: 0,
  cameraError: null,
  countdownMs: 5000,
  printRun: 0,
};

const nextToken = (state, index) => `${state.runId}:${index}:${state.stage}`;

export function sessionReducer(state, action) {
  switch (action.type) {
    case 'REQUEST_CAMERA':
      return { ...state, stage: 'permission', source: 'camera', cameraError: null };
    case 'CAMERA_PREPARING':
      return { ...state, stage: 'preparing', cameraError: null };
    case 'CAMERA_READY':
      if (state.stage === 'session' || state.stage === 'retake') return { ...state, cameraError: null };
      return { ...state, stage: state.stage === 'review' ? 'review' : 'ready', cameraError: null };
    case 'CAMERA_ERROR': {
      const next = { ...state, cameraError: action.error };
      if (state.stage === 'session' || state.stage === 'retake') {
        // never keep shooting blind: pause and wait for the user
        return pause(next, action.now ?? 0, 'camera');
      }
      if (state.stage === 'review' || state.stage === 'result' || state.stage === 'printing' || state.stage === 'developing') return next;
      return { ...next, stage: 'permission' };
    }
    case 'CLEAR_CAMERA_ERROR':
      return { ...state, cameraError: null };

    case 'USE_UPLOADS':
      return { ...state, source: 'upload', stage: 'review', photos: emptyPhotos(), shot: null, paused: false, runId: state.runId + 1 };

    case 'START_SESSION': {
      if (state.stage !== 'ready') return state;
      const runId = state.runId + 1;
      const countdownMs = action.countdownMs ?? state.countdownMs;
      return {
        ...state,
        stage: 'session',
        source: 'camera',
        runId,
        photos: emptyPhotos(),
        paused: false,
        pauseReason: null,
        countdownMs,
        shot: { index: 0, phase: 'intro', endsAt: action.now + (action.introMs ?? INTRO_MS), remaining: 0, token: null },
      };
    }

    case 'TICK': {
      if ((state.stage !== 'session' && state.stage !== 'retake') || state.paused || !state.shot) return state;
      const { shot } = state;
      if (shot.phase === 'capture') return state; // waiting for the camera
      if (action.now < shot.endsAt) return state;
      if (shot.phase === 'intro') {
        return { ...state, shot: { ...shot, phase: 'countdown', endsAt: action.now + state.countdownMs } };
      }
      if (shot.phase === 'countdown') {
        return { ...state, shot: { ...shot, phase: 'capture', token: nextToken(state, shot.index) } };
      }
      if (shot.phase === 'hold') {
        if (state.stage === 'retake') {
          return { ...state, stage: 'review', shot: null };
        }
        const nextIndex = state.photos.findIndex((p) => p === null);
        if (nextIndex === -1) {
          return { ...state, stage: 'complete', shot: null };
        }
        return { ...state, shot: { index: nextIndex, phase: 'countdown', endsAt: action.now + state.countdownMs, remaining: 0, token: null } };
      }
      return state;
    }

    case 'CAPTURED': {
      const { shot } = state;
      if (!shot || shot.phase !== 'capture' || action.token !== shot.token) return state; // stale or duplicate
      const photos = [...state.photos];
      if (state.stage === 'session' && photos[shot.index]) return state;
      photos[shot.index] = action.photo;
      return { ...state, photos, shot: { ...shot, phase: 'hold', endsAt: action.now + (action.holdMs ?? HOLD_MS), token: null } };
    }
    case 'CAPTURE_FAILED': {
      const { shot } = state;
      if (!shot || shot.phase !== 'capture' || action.token !== shot.token) return state;
      // retry the same frame after a fresh countdown, paused so nothing fires unexpectedly
      return { ...state, paused: true, pauseReason: 'camera', shot: { ...shot, phase: 'countdown', remaining: state.countdownMs, token: null } };
    }

    case 'PAUSE':
      return pause(state, action.now, action.reason || 'user');
    case 'RESUME': {
      if (!state.paused || !state.shot) return state;
      const remaining = Math.max(state.shot.phase === 'intro' ? 1500 : 1000, state.shot.remaining);
      // after an interruption, always give a full countdown so nobody is caught off guard
      const fresh = state.pauseReason !== 'user' && state.shot.phase === 'countdown' ? state.countdownMs : remaining;
      return { ...state, paused: false, pauseReason: null, shot: { ...state.shot, endsAt: action.now + fresh, remaining: 0 } };
    }
    case 'CANCEL_SESSION':
      return { ...state, stage: 'ready', photos: emptyPhotos(), shot: null, paused: false, pauseReason: null, runId: state.runId + 1 };

    case 'OPEN_REVIEW':
      return { ...state, stage: 'review', shot: null };
    case 'SET_PHOTO': {
      const photos = [...state.photos];
      photos[action.index] = action.photo;
      return { ...state, photos };
    }
    case 'ADD_UPLOADS': {
      const photos = [...state.photos];
      for (const p of action.photos) {
        const slot = photos.findIndex((x) => x === null);
        if (slot === -1) break;
        photos[slot] = p;
      }
      return { ...state, photos };
    }
    case 'MOVE_PHOTO': {
      const { from, to } = action;
      if (to < 0 || to >= TOTAL_SHOTS || from === to) return state;
      const photos = [...state.photos];
      [photos[from], photos[to]] = [photos[to], photos[from]];
      return { ...state, photos };
    }
    case 'REMOVE_PHOTO': {
      const photos = [...state.photos];
      photos[action.index] = null;
      return { ...state, photos };
    }
    case 'START_RETAKE': {
      if (state.stage !== 'review') return state;
      return {
        ...state,
        stage: 'retake',
        paused: false,
        pauseReason: null,
        runId: state.runId + 1,
        shot: { index: action.index, phase: 'countdown', endsAt: action.now + state.countdownMs, remaining: 0, token: null },
      };
    }
    case 'CANCEL_RETAKE':
      return { ...state, stage: 'review', shot: null, paused: false };

    case 'DEVELOP':
      if (state.photos.some((p) => !p)) return state;
      return { ...state, stage: 'developing', shot: null, paused: false };
    case 'PRINTS_READY':
      return state.stage === 'developing' ? { ...state, stage: 'printing', printRun: state.printRun + 1 } : state;
    case 'PRINT_AGAIN':
      return { ...state, stage: 'printing', printRun: state.printRun + 1 };
    case 'PRINT_DONE':
      return state.stage === 'printing' ? { ...state, stage: 'result' } : state;
    case 'BACK_TO_REVIEW':
      return { ...state, stage: 'review' };

    case 'NEW_SESSION':
      return { ...initialState, countdownMs: state.countdownMs, runId: state.runId + 1, stage: action.cameraReady ? 'ready' : 'welcome' };
    case 'SET_COUNTDOWN':
      if (state.stage === 'session' || state.stage === 'retake') return state; // never alter a running session
      return { ...state, countdownMs: action.ms };
    default:
      return state;
  }
}

function pause(state, now, reason) {
  if ((state.stage !== 'session' && state.stage !== 'retake') || !state.shot || state.paused) return state;
  if (state.shot.phase === 'capture') {
    // capture already in flight; cancel it and redo this frame after resuming
    return { ...state, paused: true, pauseReason: reason, shot: { ...state.shot, phase: 'countdown', remaining: state.countdownMs, token: null } };
  }
  return {
    ...state,
    paused: true,
    pauseReason: reason,
    shot: { ...state.shot, remaining: Math.max(0, state.shot.endsAt - now) },
  };
}

export function capturedCount(photos) {
  return photos.filter(Boolean).length;
}
