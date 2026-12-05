import { useEffect, useRef, useState } from 'react';
import { Pause, Play, SkipBack, SkipForward, Volume2, VolumeX, Disc3 } from 'lucide-react';
import { MUSIC_CATEGORIES } from '../../data/music.js';
import './MusicPlayer.css';

const fmt = (s) => {
  if (!Number.isFinite(s)) return '--:--';
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
};

/** A little cream wireless set: station dial, VU needle, tape counter. */
export default function MusicPlayer({ audio, prefs, update, locked, compact = false }) {
  const { current, playing } = audio;
  const needleRef = useRef(null);
  const [pos, setPos] = useState({ position: 0, duration: 0 });
  const fileRef = useRef(null);

  // poll position + VU level (cheap; no React re-render for the needle)
  useEffect(() => {
    let raf = 0;
    let last = 0;
    let level = 0;
    const loop = (t) => {
      raf = requestAnimationFrame(loop);
      const target = playing && !prefs.muted ? Math.min(1, audio.level() * 5.5) : 0;
      level += (target - level) * 0.18;
      if (needleRef.current) needleRef.current.style.transform = `rotate(${-40 + level * 80}deg)`;
      if (t - last > 400) {
        last = t;
        const s = audio.status();
        setPos((p) => (Math.abs(p.position - s.position) > 0.3 || p.duration !== s.duration ? { position: s.position, duration: s.duration } : p));
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [audio, playing, prefs.muted]);

  const cats = MUSIC_CATEGORIES;
  const catIndex = Math.max(0, cats.findIndex((c) => c.id === current.category));
  const dialPct = current.category === 'local' ? 100 : (catIndex / (cats.length - 1)) * 100;
  const silent = current.style === 'silent';
  const progress = pos.duration ? (pos.position / pos.duration) * 100 : 0;

  return (
    <section className={`radio ${compact ? 'radio--compact' : ''}`} aria-labelledby="radio-title">
      <div className="radio__grille" aria-hidden="true" />
      <div className="radio__face">
        <div className="radio__dial" aria-hidden="true">
          <div className="radio__scale">
            {cats.map((c, i) => (
              <span key={c.id} style={{ left: `${(i / (cats.length - 1)) * 100}%` }} className={c.id === current.category ? 'is-on' : ''} />
            ))}
          </div>
          <div className="radio__dial-needle" style={{ left: `${dialPct}%` }} />
          <div className="radio__dial-label">
            {cats.map((c) => (
              <span key={c.id}>{c.name.split(' ')[0]}</span>
            ))}
          </div>
        </div>

        <div className="radio__now">
          <div className="radio__vu" aria-hidden="true">
            <div className="radio__vu-scale" />
            <div ref={needleRef} className="radio__vu-needle" />
            <span className="radio__vu-label">VU</span>
          </div>
          <div className="radio__title">
            <p className="label" id="radio-title">Now playing{silent ? '' : playing ? ' ·' : ''}{playing && !silent && <span className="radio__eq" aria-hidden="true"><i /><i /><i /></span>}</p>
            <p className="radio__track" aria-live="polite">{current.title}</p>
            <p className="radio__artist">{current.artist}</p>
          </div>
        </div>

        <div className="radio__tape" aria-hidden={silent}>
          <span className="radio__counter">{fmt(pos.position)}</span>
          <div className="radio__progress" role="progressbar" aria-label="Playback progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}>
            <span style={{ width: `${progress}%` }} />
          </div>
          <span className="radio__counter">{silent ? '--:--' : fmt(pos.duration)}</span>
        </div>

        <div className="radio__controls">
          <button type="button" className="icon-btn" onClick={audio.prev} aria-label="Previous track" disabled={locked}><SkipBack size={16} /></button>
          <button type="button" className="icon-btn radio__play" onClick={audio.toggle} aria-label={playing ? 'Pause music' : 'Play music'} disabled={silent || !audio.available}>
            {playing ? <Pause size={18} /> : <Play size={18} />}
          </button>
          <button type="button" className="icon-btn" onClick={audio.next} aria-label="Next track" disabled={locked}><SkipForward size={16} /></button>
          <button type="button" className="icon-btn" onClick={() => update({ muted: !prefs.muted })} aria-pressed={prefs.muted} aria-label={prefs.muted ? 'Unmute all sound' : 'Mute all sound'}>
            {prefs.muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
          <label className="radio__volume">
            <span className="visually-hidden">Music volume</span>
            <input className="range" type="range" min="0" max="1" step="0.05" value={prefs.volume} onChange={(e) => update({ volume: Number(e.target.value) })} />
          </label>
        </div>
      </div>

      {!compact && (
        <div className="radio__stations">
          <div className="chips" role="radiogroup" aria-label="Music">
            {cats.map((c) => (
              <button
                key={c.id}
                type="button"
                role="radio"
                aria-checked={current.category === c.id}
                className="chip"
                disabled={locked}
                onClick={() => audio.selectCategory(c.id)}
              >
                {c.name}
              </button>
            ))}
            <button type="button" className="chip" aria-checked={current.category === 'local'} role="radio" disabled={locked} onClick={() => fileRef.current?.click()}>
              <Disc3 size={12} style={{ display: 'inline', verticalAlign: '-1px', marginRight: 4 }} aria-hidden="true" />
              Your own record
            </button>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="audio/*"
            hidden
            onChange={(e) => {
              audio.loadLocalFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          {!audio.available && <p className="micro">Audio isn’t available in this browser — the booth works silently.</p>}
        </div>
      )}
    </section>
  );
}
