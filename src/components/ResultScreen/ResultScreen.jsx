import { motion } from 'framer-motion';
import { Download, Share2, SlidersHorizontal, Printer, RotateCcw, Camera, Images } from 'lucide-react';
import PhotoStrip from '../PhotoStrip/PhotoStrip.jsx';
import { Star } from '../Ornaments/Ornaments.jsx';
import { formatDate } from '../../engine/stripGenerator.js';
import './ResultScreen.css';

export default function ResultScreen({ prints, date, busy, reducedMotion, exportSize, onExportSize, onDownload, onShare, canShare, onCustomize, onPrintAgain, onPrintPaper, onNewSession }) {
  const appear = (i) => (reducedMotion ? {} : { initial: { opacity: 0, y: 24 }, animate: { opacity: 1, y: 0 }, transition: { delay: 0.12 * i, duration: 0.6, ease: [0.22, 0.8, 0.3, 1] } });
  return (
    <div className="result" data-testid="result">
      <div className="result__table">
        <motion.div className="result__strip result__strip--a" {...appear(0)}>
          <PhotoStrip src={prints.urlA} letter="A" rotate={-3} label="Photo strip A, photographs one to four" />
        </motion.div>
        <motion.div className="result__strip result__strip--b" {...appear(1)}>
          <PhotoStrip src={prints.urlB} letter="B" rotate={2.4} label="Photo strip B, photographs five to eight" />
        </motion.div>
        <span className="result__tape" aria-hidden="true" />
        <span className="stamp result__stamp" aria-hidden="true">Developed · {formatDate(date, 'short')}</span>
      </div>

      <section className="result__panel" aria-labelledby="result-title">
        <p className="label result__kicker"><Star size={10} color="var(--burgundy)" /> Session complete · {formatDate(date, 'long')}</p>
        <h1 id="result-title" className="display result__title">Your little piece of forever.</h1>
        <p className="hand result__note">the moments pass. the photographs stay.</p>

        <div className="result__group">
          <h2 className="label">Take them home</h2>
          <div className="result__buttons">
            <button type="button" className="btn" onClick={() => onDownload('both')} disabled={busy} data-testid="download-both">
              <Download size={18} aria-hidden="true" /> Download both
            </button>
            <button type="button" className="btn-ghost" onClick={() => onDownload('a')} disabled={busy} data-testid="download-a">Strip A</button>
            <button type="button" className="btn-ghost" onClick={() => onDownload('b')} disabled={busy} data-testid="download-b">Strip B</button>
            <button type="button" className="btn-ghost" onClick={() => onDownload('combined')} disabled={busy} data-testid="download-combined">
              <Images size={14} aria-hidden="true" /> Combined sheet
            </button>
          </div>
          <label className="result__size">
            <span className="label">Size</span>
            <select className="select" value={exportSize} onChange={(e) => onExportSize(Number(e.target.value))}>
              <option value={1}>Print quality — 1200 × 3600 per strip</option>
              <option value={0.5}>Smaller — 600 × 1800 per strip</option>
            </select>
          </label>
        </div>

        <div className="result__group">
          <h2 className="label">More</h2>
          <div className="result__buttons">
            <button type="button" className="btn-ghost" onClick={onShare} disabled={busy} data-testid="share">
              <Share2 size={14} aria-hidden="true" /> {canShare ? 'Share memories' : 'Save to share'}
            </button>
            <button type="button" className="btn-ghost" onClick={onCustomize} disabled={busy} data-testid="customize">
              <SlidersHorizontal size={14} aria-hidden="true" /> Customize prints
            </button>
            <button type="button" className="btn-ghost" onClick={onPrintAgain} disabled={busy} data-testid="print-again">
              <RotateCcw size={14} aria-hidden="true" /> Print again
            </button>
            <button type="button" className="btn-ghost" onClick={onPrintPaper} disabled={busy}>
              <Printer size={14} aria-hidden="true" /> Print on paper
            </button>
          </div>
        </div>

        <button type="button" className="btn btn--ink result__new" onClick={onNewSession} data-testid="new-session">
          <Camera size={18} aria-hidden="true" /> Start new session
        </button>
        <p className="micro result__privacy">Your strips exist only in this tab until you save them. Starting a new session clears them.</p>
      </section>

      {/* print-only sheet */}
      <div className="print-sheet" aria-hidden="true">
        <img src={prints.urlA} alt="" />
        <img src={prints.urlB} alt="" />
      </div>
    </div>
  );
}
