import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import ThemeSelector from '../ThemeSelector/ThemeSelector.jsx';
import FilterSelector from '../FilterSelector/FilterSelector.jsx';
import { PAPER_COLORS, STICKERS, DATE_FORMATS, getTheme } from '../../data/themes.js';
import './PrintCustomizer.css';

/** The print catalogue — a side drawer so it never clutters the booth. */
export default function PrintCustomizer({ open, onClose, prefsApi, busy }) {
  const { prefs, update, updateAdjustments, updateStrip } = prefsApi;
  const s = prefs.strip;
  const theme = getTheme(s.themeId);
  const dialogRef = useRef(null);

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (open && !d.open) {
      if (d.showModal) d.showModal();
      else d.setAttribute('open', '');
    } else if (!open && d.open) {
      d.close?.();
    }
  }, [open]);

  const toggleSticker = (id) => {
    const set = new Set(s.stickers);
    if (set.has(id)) set.delete(id);
    else set.add(id);
    updateStrip({ stickers: [...set] });
  };

  return (
    <dialog ref={dialogRef} className="catalog paper-texture" aria-labelledby="catalog-title" onClose={onClose} onCancel={onClose}>
      <header className="catalog__head">
        <div>
          <p className="label">Print catalogue · Autumn edition</p>
          <h2 id="catalog-title" className="display catalog__title">Customize prints</h2>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close print catalogue"><X size={18} /></button>
      </header>

      <div className="catalog__body">
        <section className="catalog__section">
          <h3 className="label">01 · Strip theme</h3>
          <ThemeSelector value={s.themeId} onChange={(id) => updateStrip({ themeId: id, border: null, spacing: null, caption: s.caption })} />
        </section>

        <section className="catalog__section catalog__grid">
          <div className="field">
            <span className="label">02 · Paper colour</span>
            <div className="chips" role="radiogroup" aria-label="Paper colour">
              {PAPER_COLORS.map((p) => (
                <button key={p.id} type="button" role="radio" aria-checked={s.paperColor === p.id} className="chip catalog__paper" onClick={() => updateStrip({ paperColor: p.id })}>
                  <i style={{ background: p.value || theme.paper }} aria-hidden="true" />
                  {p.name}
                </button>
              ))}
            </div>
          </div>
          <label className="field">
            <span className="label"><span>03 · Border</span><span>{s.border ?? theme.border}px</span></span>
            <input className="range" type="range" min="30" max="160" step="2" value={s.border ?? theme.border} onChange={(e) => updateStrip({ border: Number(e.target.value) })} />
          </label>
          <label className="field">
            <span className="label"><span>04 · Photo spacing</span><span>{s.spacing ?? theme.spacing}px</span></span>
            <input className="range" type="range" min="8" max="90" step="2" value={s.spacing ?? theme.spacing} onChange={(e) => updateStrip({ spacing: Number(e.target.value) })} />
          </label>
        </section>

        <section className="catalog__section catalog__grid">
          <label className="field">
            <span className="label">05 · Caption</span>
            <input className="text-input" type="text" maxLength={60} placeholder={theme.defaultCaption || 'Made of moments'} value={s.caption} onChange={(e) => updateStrip({ caption: e.target.value })} />
          </label>
          <label className="field">
            <span className="label">06 · Date</span>
            <select className="select" value={s.dateFormat} onChange={(e) => updateStrip({ dateFormat: e.target.value })}>
              {DATE_FORMATS.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </label>
          <label className="toggle">
            <input type="checkbox" checked={s.branding} onChange={(e) => updateStrip({ branding: e.target.checked })} />
            <span className="switch" aria-hidden="true" />
            Eight Frames branding
          </label>
        </section>

        <section className="catalog__section">
          <h3 className="label">07 · Stickers</h3>
          <div className="chips">
            {STICKERS.map((k) => (
              <button key={k.id} type="button" className="chip" aria-pressed={s.stickers.includes(k.id)} onClick={() => toggleSticker(k.id)}>
                {k.name}
              </button>
            ))}
          </div>
        </section>

        <section className="catalog__section">
          <h3 className="label">08 · Film &amp; grain</h3>
          <FilterSelector prefs={prefs} update={update} updateAdjustments={updateAdjustments} idPrefix="cat-flt" />
          <label className="toggle">
            <input type="checkbox" checked={prefs.mirrorExport} onChange={(e) => update({ mirrorExport: e.target.checked })} />
            <span className="switch" aria-hidden="true" />
            Mirror prints (as seen in the preview)
          </label>
        </section>
      </div>

      <footer className="catalog__foot">
        <p className="micro">{busy ? 'Reprinting…' : 'Changes are applied to your strips instantly.'}</p>
        <button type="button" className="btn btn--small" onClick={onClose}>Done</button>
      </footer>
    </dialog>
  );
}
