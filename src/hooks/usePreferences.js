import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_ADJUSTMENTS, FILTERS, DEFAULT_FILTER_ID } from '../data/filters.js';
import { DEFAULT_STRIP_OPTIONS, THEMES, PAPER_COLORS, STICKERS, DATE_FORMATS } from '../data/themes.js';
import { TRACKS } from '../data/music.js';
import { POSE_COLLECTION_IDS } from '../data/poses.js';

export const STORAGE_KEY = 'eight-frames:preferences:v1';
export const COUNTDOWN_OPTIONS = [3, 5, 8, 10];

export const DEFAULT_PREFERENCES = {
  filterId: DEFAULT_FILTER_ID,
  adjustments: { ...DEFAULT_ADJUSTMENTS },
  countdown: 5,
  poseCollection: 'classic',
  reviewEnabled: false,
  flash: true,
  sound: true,
  trackId: 'jazz-rue',
  volume: 0.7,
  muted: false,
  mirror: true,
  mirrorExport: false,
  strip: { ...DEFAULT_STRIP_OPTIONS },
};

const num = (v, lo, hi, d) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const bool = (v, d) => (typeof v === 'boolean' ? v : d);
const oneOf = (v, list, d) => (list.includes(v) ? v : d);

/** Only non-sensitive settings are stored. Photographs are never persisted. */
export function sanitizePreferences(raw) {
  const d = DEFAULT_PREFERENCES;
  if (!raw || typeof raw !== 'object') return structuredCloneSafe(d);
  const a = raw.adjustments || {};
  const s = raw.strip || {};
  return {
    filterId: oneOf(raw.filterId, FILTERS.map((f) => f.id), d.filterId),
    adjustments: {
      intensity: num(a.intensity, 0, 1, 1),
      grain: a.grain === null ? null : num(a.grain, 0, 1, null),
      vignette: a.vignette === null ? null : num(a.vignette, 0, 1, null),
      contrast: num(a.contrast, -1, 1, 0),
      warmth: num(a.warmth, -1, 1, 0),
      brightness: num(a.brightness, -1, 1, 0),
      dust: num(a.dust, 0, 1, DEFAULT_ADJUSTMENTS.dust),
      dateStamp: bool(a.dateStamp, false),
    },
    countdown: oneOf(raw.countdown, COUNTDOWN_OPTIONS, d.countdown),
    poseCollection: oneOf(raw.poseCollection, POSE_COLLECTION_IDS, d.poseCollection),
    reviewEnabled: bool(raw.reviewEnabled, d.reviewEnabled),
    flash: bool(raw.flash, d.flash),
    sound: bool(raw.sound, d.sound),
    trackId: oneOf(raw.trackId, [...TRACKS.map((t) => t.id), 'local'], d.trackId),
    volume: num(raw.volume, 0, 1, d.volume),
    muted: bool(raw.muted, d.muted),
    mirror: bool(raw.mirror, d.mirror),
    mirrorExport: bool(raw.mirrorExport, d.mirrorExport),
    strip: {
      themeId: oneOf(s.themeId, THEMES.map((t) => t.id), d.strip.themeId),
      paperColor: oneOf(s.paperColor, PAPER_COLORS.map((p) => p.id), d.strip.paperColor),
      border: s.border === null || s.border === undefined ? null : num(s.border, 30, 160, null),
      spacing: s.spacing === null || s.spacing === undefined ? null : num(s.spacing, 8, 90, null),
      dateFormat: oneOf(s.dateFormat, DATE_FORMATS.map((f) => f.id), d.strip.dateFormat),
      caption: typeof s.caption === 'string' ? s.caption.slice(0, 60) : '',
      stickers: Array.isArray(s.stickers) ? s.stickers.filter((x) => STICKERS.some((k) => k.id === x)).slice(0, 6) : [],
      branding: bool(s.branding, true),
    },
  };
}

function structuredCloneSafe(o) {
  return JSON.parse(JSON.stringify(o));
}

function load() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return sanitizePreferences(raw ? JSON.parse(raw) : null);
  } catch {
    return sanitizePreferences(null);
  }
}

export function usePreferences() {
  const [prefs, setPrefs] = useState(load);
  const timer = useRef(null);

  useEffect(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
      } catch {
        /* private mode / storage full — preferences simply won't persist */
      }
    }, 250);
    return () => clearTimeout(timer.current);
  }, [prefs]);

  const update = useCallback((patch) => {
    setPrefs((p) => sanitizePreferences({ ...p, ...(typeof patch === 'function' ? patch(p) : patch) }));
  }, []);
  const updateAdjustments = useCallback((patch) => {
    setPrefs((p) => sanitizePreferences({ ...p, adjustments: { ...p.adjustments, ...patch } }));
  }, []);
  const updateStrip = useCallback((patch) => {
    setPrefs((p) => sanitizePreferences({ ...p, strip: { ...p.strip, ...patch } }));
  }, []);
  const reset = useCallback(() => setPrefs(sanitizePreferences(null)), []);

  return { prefs, update, updateAdjustments, updateStrip, reset };
}
