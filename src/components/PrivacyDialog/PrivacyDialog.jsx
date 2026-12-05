import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import './PrivacyDialog.css';

export default function PrivacyDialog({ open, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal ? d.showModal() : d.setAttribute('open', '');
    if (!open && d.open) d.close?.();
  }, [open]);
  return (
    <dialog ref={ref} className="privacy paper-texture" aria-labelledby="privacy-title" onClose={onClose} onCancel={onClose}>
      <button type="button" className="icon-btn privacy__close" onClick={onClose} aria-label="Close privacy information"><X size={16} /></button>
      <p className="label">Fine print, in plain words</p>
      <h2 id="privacy-title" className="display privacy__title">Your moments belong to you.</h2>
      <ul className="privacy__list">
        <li>All photographs stay on your device. Nothing is uploaded — there is no server to upload to.</li>
        <li>The camera is used only while you are in the booth, and switched off as soon as the session ends.</li>
        <li>No face recognition, no biometric analysis, no beauty filters, no tracking, no accounts, no cookies.</li>
        <li>Your photographs live in this tab’s memory only. Starting a new session or closing the page erases them.</li>
        <li>We remember a few harmless preferences (film, theme, volume) in your browser’s local storage.</li>
        <li>All music and sounds are original and generated in your browser.</li>
      </ul>
      <button type="button" className="btn btn--small" onClick={onClose}>Understood</button>
    </dialog>
  );
}
