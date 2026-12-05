import { motion, useAnimationControls } from 'framer-motion';
import { useEffect } from 'react';
import { Star } from '../Ornaments/Ornaments.jsx';
import './CameraFrame.css';

/**
 * A photograph mounted on aged card: photo corners, edge printing, a serial number
 * and an analog REC lamp. Whatever is inside (live view, curtain, error card) sits
 * in the 4:3 window.
 */
export default function CameraFrame({ children, recording, frameLabel, serial = 'EF-1975-0812', shakeKey, flashKey, flashEnabled, reducedMotion, footer, filmName = 'PAN 400' }) {
  const controls = useAnimationControls();
  useEffect(() => {
    if (!shakeKey || reducedMotion) return;
    controls.start({ x: [0, -2, 2, -1, 1, 0], y: [0, 1, -1, 1, 0, 0], rotate: [0, -0.25, 0.2, -0.1, 0], transition: { duration: 0.34, ease: 'easeOut' } });
  }, [shakeKey, controls, reducedMotion]);

  return (
    <figure className="mount" aria-label="Photo booth camera">
      <motion.div className="mount__card paper-texture" animate={controls}>
        <div className="mount__edge mount__edge--top" aria-hidden="true">
          <span>EIGHT FRAMES</span>
          <span className="mount__edge-dots">▸ ▸ ▸</span>
          <span>{filmName}</span>
        </div>

        <div className="mount__window">
          <div className="mount__photo">
            {children}
            {flashKey > 0 && flashEnabled && (
              <motion.div
                key={flashKey}
                className="mount__flash"
                initial={{ opacity: 0 }}
                animate={{ opacity: reducedMotion ? [0, 0.35, 0] : [0, 0.82, 0.25, 0] }}
                transition={{ duration: reducedMotion ? 0.5 : 0.55, times: reducedMotion ? [0, 0.3, 1] : [0, 0.08, 0.35, 1], ease: 'easeOut' }}
                aria-hidden="true"
              />
            )}
            <div className="grain-overlay mount__grain" aria-hidden="true" />
          </div>
          {['tl', 'tr', 'bl', 'br'].map((c) => (
            <span key={c} className={`mount__corner mount__corner--${c}`} aria-hidden="true" />
          ))}
        </div>

        <div className="mount__meta">
          <span className={`mount__rec ${recording ? 'is-on' : ''}`}>
            <span className="mount__lamp" aria-hidden="true" />
            {recording ? 'REC' : 'STANDBY'}
          </span>
          <span className="mount__frame">{frameLabel}</span>
          <span className="mount__serial">{serial}</span>
        </div>
        {footer}
        <Star size={14} className="mount__star" color="var(--burgundy)" />
      </motion.div>
    </figure>
  );
}
