import { motion } from 'framer-motion';
import './PoseIndicators.css';

export default function PoseIndicators({ photos, current, active }) {
  return (
    <ol className="poses" aria-label="Pose progress">
      {photos.map((p, i) => {
        const state = p ? 'done' : active && current === i ? 'current' : 'pending';
        return (
          <li key={i} className={`poses__item is-${state}`} aria-current={state === 'current' ? 'step' : undefined}>
            <span className="visually-hidden">Pose {i + 1}: {state === 'done' ? 'taken' : state === 'current' ? 'now' : 'waiting'}</span>
            <motion.span
              key={state}
              className="poses__num"
              aria-hidden="true"
              initial={{ rotateX: -90, opacity: 0 }}
              animate={{ rotateX: 0, opacity: 1 }}
              transition={{ duration: 0.25, ease: [0.55, 0.05, 0.25, 1] }}
            >
              {String(i + 1).padStart(2, '0')}
            </motion.span>
          </li>
        );
      })}
    </ol>
  );
}
