import { Volume2, VolumeX, ShieldCheck } from 'lucide-react';
import { Star } from '../Ornaments/Ornaments.jsx';
import './Footer.css';

export default function Footer({ muted, onToggleSound, onPrivacy }) {
  const year = new Date().getFullYear();
  return (
    <footer className="footer">
      <div className="footer__sep" aria-hidden="true">
        <span />
        <Star size={12} color="var(--burgundy)" />
        <span />
      </div>
      <div className="footer__row">
        <p className="footer__brand"><span className="footer__mark">EIGHT FRAMES</span> © {year}</p>
        <p className="footer__made serif-italic">Made for the little moments.</p>
        <div className="footer__actions">
          <button type="button" className="btn-ghost footer__btn" onClick={onToggleSound} aria-pressed={!muted}>
            {muted ? <VolumeX size={14} aria-hidden="true" /> : <Volume2 size={14} aria-hidden="true" />}
            {muted ? 'Sound off' : 'Sound on'}
          </button>
          <button type="button" className="btn-ghost footer__btn" onClick={onPrivacy}>
            <ShieldCheck size={14} aria-hidden="true" /> Privacy
          </button>
        </div>
      </div>
    </footer>
  );
}
