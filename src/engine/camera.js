/** Thin, testable wrappers around MediaDevices. Nothing leaves the device. */

export function cameraSupported() {
  return typeof navigator !== 'undefined' && !!navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function';
}

export function isSecure() {
  if (typeof window === 'undefined') return true;
  return window.isSecureContext !== false;
}

export const CAMERA_ERRORS = {
  denied: {
    title: 'The booth curtain is closed.',
    body: 'Camera access was declined. Open your browser’s site settings, allow the camera for this page, then try again.',
  },
  notfound: {
    title: 'No camera in this booth.',
    body: 'We couldn’t find a camera. Plug one in and try again, or use eight of your own photographs instead.',
  },
  inuse: {
    title: 'Someone else is in the booth.',
    body: 'Your camera seems to be busy in another app or tab. Close it there, then try again.',
  },
  insecure: {
    title: 'This booth needs a secure room.',
    body: 'Browsers only allow the camera on https:// pages or on localhost. Open Eight Frames from a secure address.',
  },
  unsupported: {
    title: 'This browser can’t reach a camera.',
    body: 'Try a recent version of Chrome, Safari, Firefox or Edge — or use your own photographs instead.',
  },
  interrupted: {
    title: 'The camera stepped out.',
    body: 'The camera stopped sending pictures (it may have been unplugged or taken by another app). Reconnect it and try again.',
  },
  unknown: {
    title: 'The booth jammed.',
    body: 'Something went wrong starting the camera. Try again, or use your own photographs instead.',
  },
};

export function classifyCameraError(err) {
  if (!err) return 'unknown';
  const name = err.name || '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
    return isSecure() ? 'denied' : 'insecure';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError') return 'notfound';
  if (name === 'NotReadableError' || name === 'TrackStartError' || name === 'AbortError') return 'inuse';
  if (name === 'TypeError' && !cameraSupported()) return 'unsupported';
  if (name === 'Unsupported') return 'unsupported';
  return 'unknown';
}

export async function listCameras() {
  if (!cameraSupported() || !navigator.mediaDevices.enumerateDevices) return [];
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices
      .filter((d) => d.kind === 'videoinput')
      .map((d, i) => ({ deviceId: d.deviceId, label: d.label || `Camera ${i + 1}`, groupId: d.groupId }));
  } catch {
    return [];
  }
}

export function buildConstraints({ deviceId, facingMode = 'user' } = {}) {
  const video = {
    width: { ideal: 1920 },
    height: { ideal: 1440 },
    aspectRatio: { ideal: 4 / 3 },
    frameRate: { ideal: 30, max: 60 },
  };
  if (deviceId) video.deviceId = { exact: deviceId };
  else video.facingMode = { ideal: facingMode };
  return { audio: false, video };
}

export async function openCamera(opts = {}) {
  if (!cameraSupported()) {
    const e = new Error('MediaDevices unsupported');
    e.name = isSecure() ? 'Unsupported' : 'SecurityError';
    throw e;
  }
  try {
    return await navigator.mediaDevices.getUserMedia(buildConstraints(opts));
  } catch (err) {
    // Fall back to the browser's default camera if our preferred constraints fail.
    if (err && (err.name === 'OverconstrainedError' || err.name === 'ConstraintNotSatisfiedError')) {
      return navigator.mediaDevices.getUserMedia({ audio: false, video: opts.deviceId ? { deviceId: opts.deviceId } : true });
    }
    throw err;
  }
}

export function stopStream(stream) {
  if (!stream) return;
  for (const track of stream.getTracks()) {
    try { track.stop(); } catch { /* already stopped */ }
  }
}

export function describeTrack(stream) {
  const track = stream?.getVideoTracks?.()[0];
  if (!track) return null;
  const s = track.getSettings ? track.getSettings() : {};
  return { label: track.label, width: s.width, height: s.height, facingMode: s.facingMode, deviceId: s.deviceId };
}
