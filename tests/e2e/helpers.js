import { readFileSync } from 'node:fs';

export const SHOTS_DIR = 'tests/screenshots';

/**
 * Deterministic fake camera for every browser: a canvas stream with a simple
 * "sitter" (warm background, a moving face-like shape, a frame counter).
 * Records every stream it hands out so tests can verify tracks get stopped.
 * mode: 'ok' | 'denied' | 'notfound' | 'inuse'
 */
export async function installFakeCamera(page, { mode = 'ok', devices = 1 } = {}) {
  await page.addInitScript(({ mode, devices }) => {
    window.__ef = { streams: [], calls: [] };
    const md = navigator.mediaDevices || (navigator.mediaDevices = {});
    md.enumerateDevices = async () =>
      Array.from({ length: mode === 'notfound' ? 0 : devices }, (_, i) => ({
        kind: 'videoinput',
        deviceId: `cam-${i}`,
        groupId: 'g',
        label: i === 0 ? 'Test Booth Camera' : `Test Camera ${i + 1}`,
      }));
    md.getUserMedia = async (constraints) => {
      window.__ef.calls.push(JSON.parse(JSON.stringify(constraints)));
      if (mode === 'denied') throw new DOMException('Permission denied', 'NotAllowedError');
      if (mode === 'notfound') throw new DOMException('Requested device not found', 'NotFoundError');
      if (mode === 'inuse') throw new DOMException('Could not start video source', 'NotReadableError');
      const canvas = document.createElement('canvas');
      canvas.width = 1280;
      canvas.height = 720;
      const ctx = canvas.getContext('2d');
      let t = 0;
      const draw = () => {
        t += 1;
        const g = ctx.createLinearGradient(0, 0, 1280, 720);
        g.addColorStop(0, '#c98d5a');
        g.addColorStop(1, '#4a6b7d');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 1280, 720);
        const x = 640 + Math.sin(t / 30) * 120;
        ctx.fillStyle = '#f0c9a0';
        ctx.beginPath(); ctx.ellipse(x, 340, 150, 190, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#2b1d14';
        ctx.beginPath(); ctx.arc(x - 55, 300, 16, 0, Math.PI * 2); ctx.arc(x + 55, 300, 16, 0, Math.PI * 2); ctx.fill();
        ctx.lineWidth = 10; ctx.strokeStyle = '#8a3a2a';
        ctx.beginPath(); ctx.arc(x, 380, 60, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 48px sans-serif';
        ctx.fillText(`FAKE CAM ${t}`, 40, 680);
      };
      draw();
      const timer = setInterval(draw, 33);
      const stream = canvas.captureStream(30);
      const track = stream.getVideoTracks()[0];
      const origStop = track.stop.bind(track);
      track.stop = () => { clearInterval(timer); origStop(); };
      const id = constraints?.video?.deviceId?.exact || 'cam-0';
      track.getSettings = () => ({ width: 1280, height: 720, deviceId: id, facingMode: 'user' });
      window.__ef.streams.push(stream);
      return stream;
    };
  }, { mode, devices });
}

/** Speed up sessions: 3 s countdown, optional review stage. */
export async function setPrefs(page, patch = {}) {
  await page.addInitScript((patch) => {
    const base = { countdown: 3, poseCollection: 'classic', reviewEnabled: false, sound: true, muted: false };
    window.localStorage.setItem('eight-frames:preferences:v1', JSON.stringify({ ...base, ...patch }));
  }, patch);
}

export function pngSize(path) {
  const b = readFileSync(path);
  if (b.toString('ascii', 1, 4) !== 'PNG') throw new Error('not a PNG');
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
}

export async function liveTracks(page) {
  return page.evaluate(() => window.__ef.streams.flatMap((s) => s.getTracks()).filter((t) => t.readyState === 'live').length);
}

export async function runFullSession(page, { onShot } = {}) {
  await page.getByTestId('step-inside').click();
  await page.getByTestId('start-session').waitFor();
  await page.waitForTimeout(600);
  await page.getByTestId('start-session').click();
  if (onShot) await onShot('start');
}
