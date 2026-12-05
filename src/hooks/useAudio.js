import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { unlockAudio, setMuted, setSfxEnabled, setMusicVolume, sfx, musicLevel, audioAvailable } from '../engine/audioEngine.js';
import { musicEngine } from '../engine/musicEngine.js';
import { TRACKS, getTrack } from '../data/music.js';

/** Bridges preferences ↔ audio engine and exposes a small player API. */
export function useAudio(prefs, update) {
  const [playing, setPlaying] = useState(false);
  const [localTrack, setLocalTrack] = useState(null); // { id:'local', title, url }
  const localUrlRef = useRef(null);
  const available = audioAvailable();

  // only re-render on play/pause changes; the player polls position itself
  useEffect(() => musicEngine.on((st) => setPlaying(st.playing)), []);
  useEffect(() => setMuted(prefs.muted), [prefs.muted]);
  useEffect(() => setSfxEnabled(prefs.sound), [prefs.sound]);
  useEffect(() => setMusicVolume(prefs.volume), [prefs.volume]);

  const tracks = useMemo(() => (localTrack ? [...TRACKS, localTrack] : TRACKS), [localTrack]);
  const current = useMemo(
    () => (prefs.trackId === 'local' && localTrack ? localTrack : getTrack(prefs.trackId)),
    [prefs.trackId, localTrack]
  );

  useEffect(() => {
    if (musicEngine.track?.id !== current.id) musicEngine.setTrack(current, current.url);
  }, [current]);

  const play = useCallback(async () => {
    await unlockAudio();
    await musicEngine.play();
  }, []);
  const pause = useCallback(() => musicEngine.pause(), []);
  const toggle = useCallback(() => (musicEngine.playing ? pause() : play()), [play, pause]);

  const step = useCallback(
    (dir) => {
      const list = tracks.filter((t) => t.id !== 'silent');
      const idx = list.findIndex((t) => t.id === current.id);
      const next = list[(idx + dir + list.length) % list.length];
      update({ trackId: next.id });
    },
    [tracks, current, update]
  );

  const selectCategory = useCallback(
    (category) => {
      if (category === 'local') return;
      const t = TRACKS.find((x) => x.category === category);
      if (t) update({ trackId: t.id });
    },
    [update]
  );

  const loadLocalFile = useCallback(
    (file) => {
      if (!file) return;
      if (localUrlRef.current) URL.revokeObjectURL(localUrlRef.current);
      const url = URL.createObjectURL(file);
      localUrlRef.current = url;
      const title = file.name.replace(/\.[^.]+$/, '').slice(0, 48);
      setLocalTrack({ id: 'local', category: 'local', style: 'local', title, artist: 'From your device', url, bpm: 60, progression: [] });
      update({ trackId: 'local' });
    },
    [update]
  );

  useEffect(() => () => {
    musicEngine.stop();
    if (localUrlRef.current) URL.revokeObjectURL(localUrlRef.current);
  }, []);

  const next = useCallback(() => step(1), [step]);
  const prev = useCallback(() => step(-1), [step]);
  const fadeOut = useCallback((s) => musicEngine.fadeOutAndStop(s), []);

  return useMemo(
    () => ({
      available,
      playing,
      tracks,
      current,
      play,
      pause,
      toggle,
      next,
      prev,
      selectCategory,
      loadLocalFile,
      fadeOut,
      unlock: unlockAudio,
      level: musicLevel,
      status: () => musicEngine.status(),
      sfx,
    }),
    [available, playing, tracks, current, play, pause, toggle, next, prev, selectCategory, loadLocalFile, fadeOut]
  );
}
