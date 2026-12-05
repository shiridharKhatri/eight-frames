import { THEMES } from '../../data/themes.js';
import './ThemeSelector.css';

export default function ThemeSelector({ value, onChange }) {
  return (
    <div className="themes" role="radiogroup" aria-label="Strip theme">
      {THEMES.map((t) => (
        <button key={t.id} type="button" role="radio" aria-checked={value === t.id} className="theme-card" onClick={() => onChange(t.id)}>
          <span className="theme-card__swatch" style={{ background: t.paper, color: t.ink, borderColor: t.photoEdge }} aria-hidden="true">
            <i style={{ background: t.photoEdge }} />
            <i style={{ background: t.photoEdge }} />
            <b style={{ background: t.accent }} />
          </span>
          <span className="theme-card__name">{t.name}</span>
          <span className="theme-card__blurb">{t.blurb}</span>
        </button>
      ))}
    </div>
  );
}
