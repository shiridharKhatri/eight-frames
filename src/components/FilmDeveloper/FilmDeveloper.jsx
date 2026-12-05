import { motion } from 'framer-motion';
import PhotoThumb from '../PhotoThumb/PhotoThumb.jsx';
import { getFilter } from '../../data/filters.js';
import './FilmDeveloper.css';

function Reel({ className }) {
  return (
    <svg className={`reel ${className}`} viewBox="0 0 120 120" aria-hidden="true">
      <circle cx="60" cy="60" r="56" className="reel__rim" />
      <circle cx="60" cy="60" r="38" className="reel__film" />
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <circle key={a} cx={60 + Math.cos((a * Math.PI) / 180) * 30} cy={60 + Math.sin((a * Math.PI) / 180) * 30} r="9" className="reel__hole" />
      ))}
      <circle cx="60" cy="60" r="10" className="reel__hub" />
      <rect x="57" y="48" width="6" height="24" className="reel__key" />
    </svg>
  );
}

export default function FilmDeveloper({ photos, prefs, progress, message, reducedMotion, onSkip }) {
  const mono = getFilter(prefs.filterId).mono;
  return (
    <div className="darkroom" role="status" aria-live="polite" data-testid="developer">
      <div className="darkroom__safelight" aria-hidden="true" />
      <p className="micro darkroom__kicker">Darkroom · Do not open the door</p>
      <h1 className="display darkroom__title">
        Good things take<br />a little developing.
      </h1>

      <div className="darkroom__machine" aria-hidden="true">
        <Reel className="reel--left" />
        <div className="darkroom__gate">
          <motion.div
            className="darkroom__film"
            initial={{ x: reducedMotion ? 0 : '8%' }}
            animate={{ x: reducedMotion ? 0 : '-52%' }}
            transition={{ duration: 3.2, ease: 'linear' }}
          >
            {[...photos, ...photos].map((p, i) => (
              <div key={i} className={`neg ${mono ? 'neg--mono' : ''}`}>
                <div className="neg__img">{p && <PhotoThumb photo={p} filterId={prefs.filterId} adjustments={prefs.adjustments} mirror={prefs.mirrorExport} width={160} seed={(i % 8) * 13 + 1} />}</div>
                <span className="neg__num">{(i % 8) + 1}A</span>
              </div>
            ))}
          </motion.div>
        </div>
        <Reel className="reel--right" />
      </div>

      <div className="darkroom__progress">
        <div className="darkroom__bar"><span style={{ transform: `scaleX(${progress})` }} /></div>
        <p className="darkroom__msg">{message}</p>
      </div>
      {onSkip && (
        <button type="button" className="btn-ghost darkroom__skip" onClick={onSkip}>Skip ahead</button>
      )}
    </div>
  );
}
