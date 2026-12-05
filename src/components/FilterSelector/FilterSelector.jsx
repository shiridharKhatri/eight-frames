import { FILTERS, DEFAULT_ADJUSTMENTS, getFilter } from '../../data/filters.js';
import './FilterSelector.css';

function Slider({ label, value, min = -1, max = 1, step = 0.05, onChange, display, disabled }) {
  return (
    <label className="field">
      <span className="label">
        <span>{label}</span>
        <span>{display ?? (value > 0 ? `+${Math.round(value * 100)}` : Math.round(value * 100))}</span>
      </span>
      <input className="range" type="range" min={min} max={max} step={step} value={value} disabled={disabled} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

/** Film stock catalogue + darkroom adjustments. */
export default function FilterSelector({ prefs, update, updateAdjustments, locked = false, showAdvanced = true, idPrefix = 'flt' }) {
  const a = prefs.adjustments;
  const f = getFilter(prefs.filterId);
  return (
    <section className="films" aria-labelledby={`${idPrefix}-title`}>
      <div className="films__head">
        <h3 className="label" id={`${idPrefix}-title`}>Film stock</h3>
        <span className="films__note serif-italic">{f.note}</span>
      </div>
      <div className="films__grid" role="radiogroup" aria-labelledby={`${idPrefix}-title`}>
        {FILTERS.map((film) => (
          <button
            key={film.id}
            type="button"
            role="radio"
            aria-checked={prefs.filterId === film.id}
            className="film-box"
            disabled={locked}
            onClick={() => update({ filterId: film.id })}
          >
            <span className="film-box__swatch" aria-hidden="true">
              {film.swatch.map((c) => <i key={c} style={{ background: c }} />)}
            </span>
            <span className="film-box__name">{film.name}</span>
            <span className="film-box__stock">{film.stock}</span>
          </button>
        ))}
      </div>
      <Slider
        label="Intensity"
        min={0}
        max={1}
        value={a.intensity}
        display={`${Math.round(a.intensity * 100)}%`}
        onChange={(v) => updateAdjustments({ intensity: v })}
        disabled={locked || f.identity}
      />
      {showAdvanced && (
        <details className="films__more">
          <summary className="label">Darkroom adjustments</summary>
          <div className="films__adjust">
            <Slider label="Film grain" min={0} max={1} value={a.grain ?? f.grain ?? 0} display={`${Math.round((a.grain ?? f.grain ?? 0) * 100)}`} onChange={(v) => updateAdjustments({ grain: v })} disabled={locked} />
            <Slider label="Vignette" min={0} max={1} value={a.vignette ?? f.vignette ?? 0} display={`${Math.round((a.vignette ?? f.vignette ?? 0) * 100)}`} onChange={(v) => updateAdjustments({ vignette: v })} disabled={locked} />
            <Slider label="Contrast" value={a.contrast} onChange={(v) => updateAdjustments({ contrast: v })} disabled={locked} />
            <Slider label="Warmth" value={a.warmth} onChange={(v) => updateAdjustments({ warmth: v })} disabled={locked} />
            <Slider label="Brightness" value={a.brightness} onChange={(v) => updateAdjustments({ brightness: v })} disabled={locked} />
            <Slider label="Dust & lint" min={0} max={1} value={a.dust} display={`${Math.round(a.dust * 100)}`} onChange={(v) => updateAdjustments({ dust: v })} disabled={locked} />
            <label className="toggle">
              <input type="checkbox" checked={a.dateStamp} onChange={(e) => updateAdjustments({ dateStamp: e.target.checked })} disabled={locked} />
              <span className="switch" aria-hidden="true" />
              Orange date stamp
            </label>
            <button type="button" className="btn-ghost" onClick={() => updateAdjustments({ ...DEFAULT_ADJUSTMENTS })} disabled={locked}>
              Reset darkroom
            </button>
          </div>
        </details>
      )}
    </section>
  );
}
