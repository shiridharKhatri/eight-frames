import { useRef, useState } from 'react';
import { Camera, ImagePlus, ArrowLeft, ArrowRight, Trash2, Plus } from 'lucide-react';
import PhotoThumb from '../PhotoThumb/PhotoThumb.jsx';
import FilterSelector from '../FilterSelector/FilterSelector.jsx';
import { Star } from '../Ornaments/Ornaments.jsx';
import './ContactSheet.css';

export default function ContactSheet({
  photos,
  prefsApi,
  source,
  cameraAvailable,
  busy,
  onRetake,
  onReplace,
  onAddFiles,
  onMove,
  onRemove,
  onDevelop,
  onStartOver,
}) {
  const { prefs, update, updateAdjustments } = prefsApi;
  const addRef = useRef(null);
  const replaceRef = useRef(null);
  const [replaceIndex, setReplaceIndex] = useState(null);
  const [dragFrom, setDragFrom] = useState(null);
  const filled = photos.filter(Boolean).length;
  const complete = filled === 8;

  const pickReplace = (i) => {
    setReplaceIndex(i);
    replaceRef.current?.click();
  };

  const frame = (p, i) => (
    <li
      key={p ? p.id : `empty-${i}`}
      className={`sheet__frame ${p ? '' : 'is-empty'} ${dragFrom === i ? 'is-dragging' : ''}`}
      draggable={!!p}
      onDragStart={() => setDragFrom(i)}
      onDragEnd={() => setDragFrom(null)}
      onDragOver={(e) => dragFrom !== null && e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        if (dragFrom !== null) onMove(dragFrom, i);
        setDragFrom(null);
      }}
    >
      <div className="sheet__image">
        {p ? (
          <PhotoThumb
            photo={p}
            filterId={prefs.filterId}
            adjustments={prefs.adjustments}
            mirror={prefs.mirrorExport}
            seed={1 + i * 13}
            alt={`Photograph ${i + 1}`}
          />
        ) : (
          <button type="button" className="sheet__add" onClick={() => pickReplace(i)} aria-label={`Add photograph ${i + 1}`}>
            <Plus size={22} aria-hidden="true" />
            <span>Add photo</span>
          </button>
        )}
      </div>
      <div className="sheet__edge" aria-hidden="true">
        <span>{i + 1}</span>
        <span>▸</span>
        <span>{i + 1}A</span>
      </div>
      <div className="sheet__tools" role="group" aria-label={`Frame ${i + 1} tools`}>
        {cameraAvailable && (
          <button type="button" className="sheet__tool" onClick={() => onRetake(i)} disabled={busy} aria-label={`Retake photo ${i + 1}`} title="Retake">
            <Camera size={15} />
          </button>
        )}
        <button type="button" className="sheet__tool" onClick={() => pickReplace(i)} disabled={busy} aria-label={`Replace photo ${i + 1} with a file`} title="Replace">
          <ImagePlus size={15} />
        </button>
        <button type="button" className="sheet__tool" onClick={() => onMove(i, i - 1)} disabled={busy || i === 0} aria-label={`Move photo ${i + 1} earlier`} title="Move earlier">
          <ArrowLeft size={15} />
        </button>
        <button type="button" className="sheet__tool" onClick={() => onMove(i, i + 1)} disabled={busy || i === 7} aria-label={`Move photo ${i + 1} later`} title="Move later">
          <ArrowRight size={15} />
        </button>
        {p && (
          <button type="button" className="sheet__tool" onClick={() => onRemove(i)} disabled={busy} aria-label={`Remove photo ${i + 1}`} title="Remove">
            <Trash2 size={15} />
          </button>
        )}
      </div>
    </li>
  );

  return (
    <div className="sheet-page">
      <header className="sheet-page__head">
        <p className="label"><Star size={10} color="var(--burgundy)" /> Darkroom · Proof Nº 1</p>
        <h1 className="display sheet-page__title">The contact sheet</h1>
        <p className="sheet-page__lede">
          {source === 'upload'
            ? 'Choose eight photographs from your device. They are processed right here and never uploaded anywhere.'
            : 'Here are your eight frames. Retake, reorder or swap any of them — then send them to the printer.'}
        </p>
      </header>

      <div className="sheet-page__body">
        <div className="sheet" data-testid="contact-sheet">
          <div className="sheet__rebate" aria-hidden="true">
            <span>EIGHT FRAMES SAFETY FILM</span>
            <span>{filled}/8</span>
          </div>
          <ol className="sheet__row">{photos.slice(0, 4).map((p, i) => frame(p, i))}</ol>
          <div className="sheet__rebate" aria-hidden="true">
            <span>▸ 400 ▸ STRIP A ▸ STRIP B</span>
            <span>EF 1975</span>
          </div>
          <ol className="sheet__row" start={5}>{photos.slice(4, 8).map((p, i) => frame(p, i + 4))}</ol>
          <div className="sheet__rebate" aria-hidden="true">
            <span>KEEP AWAY FROM LIGHT</span>
            <span>◆</span>
          </div>
        </div>

        <aside className="sheet-page__side">
          {source === 'upload' && (
            <div className="sheet-page__upload">
              <button type="button" className="btn btn--ink" onClick={() => addRef.current?.click()} disabled={complete || busy} data-testid="add-photos">
                <ImagePlus size={18} aria-hidden="true" /> Choose photos
              </button>
              <p className="micro">{complete ? 'All eight frames filled.' : `${8 - filled} frame${8 - filled === 1 ? '' : 's'} left to fill.`}</p>
            </div>
          )}
          <FilterSelector prefs={prefs} update={update} updateAdjustments={updateAdjustments} idPrefix="sheet-flt" />
          <div className="sheet-page__actions">
            <button type="button" className="btn" onClick={onDevelop} disabled={!complete || busy} data-testid="develop">
              Develop &amp; print
            </button>
            <button type="button" className="btn-ghost" onClick={onStartOver} disabled={busy}>
              Start over
            </button>
          </div>
          {!complete && <p className="hand sheet-page__hint">fill all eight frames to print ✶</p>}
        </aside>
      </div>

      <input
        ref={addRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        data-testid="upload-input"
        onChange={(e) => {
          onAddFiles([...(e.target.files || [])]);
          e.target.value = '';
        }}
      />
      <input
        ref={replaceRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f && replaceIndex !== null) onReplace(replaceIndex, f);
          e.target.value = '';
        }}
      />
    </div>
  );
}
