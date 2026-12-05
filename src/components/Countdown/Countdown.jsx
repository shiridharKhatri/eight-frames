import { AnimatePresence, motion } from 'framer-motion';
import './Countdown.css';

/** Film-leader style countdown drawn over the camera. */
export default function Countdown({ secondsLeft, phase, paused, reducedMotion }) {
  if (secondsLeft === null || secondsLeft === undefined) return null;
  if (paused) return null;
  const intro = phase === 'intro';
  return (
    <div className="leader" aria-hidden="true">
      <svg className="leader__svg" viewBox="0 0 200 200">
        <circle cx="100" cy="100" r="86" className="leader__ring" />
        <circle cx="100" cy="100" r="70" className="leader__ring leader__ring--thin" />
        <line x1="100" y1="4" x2="100" y2="196" className="leader__cross" />
        <line x1="4" y1="100" x2="196" y2="100" className="leader__cross" />
      </svg>
      {!reducedMotion && (
        <svg key={`${phase}-${secondsLeft}`} className="leader__svg leader__hand" viewBox="0 0 200 200">
          <path d="M100 100 L100 14" />
          <circle cx="100" cy="100" r="4" />
        </svg>
      )}
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={`${phase}-${secondsLeft}`}
          className={`leader__num ${intro ? 'leader__num--intro' : ''}`}
          initial={reducedMotion ? false : { y: -18, opacity: 0, rotateX: 70 }}
          animate={{ y: 0, opacity: 1, rotateX: 0 }}
          exit={reducedMotion ? { opacity: 0 } : { y: 18, opacity: 0, rotateX: -70 }}
          transition={{ duration: 0.22, ease: [0.55, 0.05, 0.25, 1] }}
        >
          {intro ? 'Ready' : secondsLeft}
        </motion.span>
      </AnimatePresence>
    </div>
  );
}
