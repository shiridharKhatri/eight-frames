import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { renderFilmFrame, PHOTO_ASPECT } from '../../engine/imageProcessor.js';
import { buildPipeline } from '../../engine/filters.js';
import './CameraView.css';

/**
 * Live preview. The <video> is the raw feed; the visible <canvas> shows it through
 * the *same* film pipeline used for prints, at a reduced resolution that adapts to
 * the device's speed. Full-quality processing only happens at capture/export.
 */
const CameraView = forwardRef(function CameraView({ stream, mirror, filterId, adjustments, freeze, live = true }, ref) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const quality = useRef(1);
  useImperativeHandle(ref, () => videoRef.current, []);

  // attach stream
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (v.srcObject !== stream) v.srcObject = stream || null;
    if (stream) {
      v.muted = true;
      const p = v.play();
      if (p && p.catch) p.catch(() => {});
    }
  }, [stream]);

  // render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return undefined;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const pipeline = buildPipeline(filterId, adjustments);
    let raf = 0;
    let last = 0;
    let frame = 0;
    let slow = 0;
    let fast = 0;

    const size = () => {
      const box = canvas.parentElement.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const maxW = 720 * quality.current;
      const w = Math.max(160, Math.min(maxW, Math.round(box.width * dpr * quality.current)));
      const h = Math.round(w / PHOTO_ASPECT);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      return [w, h];
    };

    if (freeze) {
      const [w, h] = size();
      renderFilmFrame(ctx, freeze.raw, w, h, { filterId, adjustments, mirror, pipeline, seed: 3 });
      return undefined;
    }
    if (!live) return undefined;

    const draw = (t) => {
      raf = requestAnimationFrame(draw);
      if (t - last < 1000 / 30) return; // ~30fps is plenty for an analog preview
      last = t;
      if (video.readyState < 2 || !video.videoWidth) return;
      const [w, h] = size();
      const t0 = performance.now();
      frame = (frame + 1) % 6;
      renderFilmFrame(ctx, video, w, h, { filterId, adjustments, mirror, pipeline, seed: frame + 1 });
      const cost = performance.now() - t0;
      // adapt preview resolution to keep the UI smooth on slower phones
      if (cost > 24) { slow++; fast = 0; } else if (cost < 9) { fast++; slow = 0; }
      if (slow > 8 && quality.current > 0.4) { quality.current -= 0.15; slow = 0; }
      if (fast > 90 && quality.current < 1) { quality.current = Math.min(1, quality.current + 0.1); fast = 0; }
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [filterId, adjustments, mirror, freeze, live, stream]);

  return (
    <div className="camera-view">
      <video ref={videoRef} className="camera-view__video" playsInline muted autoPlay aria-hidden="true" />
      <canvas ref={canvasRef} className="camera-view__canvas" role="img" aria-label="Live camera preview" />
    </div>
  );
});

export default CameraView;
