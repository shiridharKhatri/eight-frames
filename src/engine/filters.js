import { getFilter, DEFAULT_ADJUSTMENTS } from '../data/filters.js';

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;

/** Effective grain / vignette / bloom / dust amounts after user adjustments. */
export function resolveEffects(filterId, adjustments = {}) {
  const f = getFilter(filterId);
  const a = { ...DEFAULT_ADJUSTMENTS, ...adjustments };
  const k = clamp01(a.intensity ?? 1);
  return {
    grain: clamp01(a.grain ?? f.grain ?? 0) * (f.identity ? 1 : Math.max(0.35, k)),
    vignette: clamp01(a.vignette ?? f.vignette ?? 0) * (f.identity ? 1 : Math.max(0.35, k)),
    bloom: clamp01(f.bloom ?? 0) * k,
    dust: clamp01(a.dust ?? 0),
    dateStamp: !!a.dateStamp,
  };
}

/**
 * Build the colour pipeline for a film stock: a 3×3 matrix, a luminance-indexed
 * split-tone table and per-channel tone curves. Returns null when the result would
 * be an exact identity (Original with no adjustments) so callers can skip the pass.
 */
export function buildPipeline(filterId, adjustments = {}, { forceMono = false } = {}) {
  const f = getFilter(filterId);
  const a = { ...DEFAULT_ADJUSTMENTS, ...adjustments };
  const mono = !!f.mono || forceMono;
  const userTouched = a.contrast !== 0 || a.warmth !== 0 || a.brightness !== 0;
  if (f.identity && !userTouched && !forceMono) return null;

  // ── matrix ─────────────────────────────────────────────
  const mix = f.mix || [0.2126, 0.7152, 0.0722];
  const mixSum = mix[0] + mix[1] + mix[2];
  const w0 = mix[0] / mixSum, w1 = mix[1] / mixSum, w2 = mix[2] / mixSum;
  const sat = mono ? 0 : f.saturation ?? 1;
  const L = [0.2126, 0.7152, 0.0722];
  const m = new Float32Array(9);
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const lum = mono ? [w0, w1, w2][col] : L[col];
      const id = row === col ? 1 : 0;
      m[row * 3 + col] = lerp(lum, id, sat);
    }
  }
  const warmth = (f.warmth || 0) + a.warmth * 0.7;
  const gains = [1 + 0.1 * warmth, 1 + 0.015 * warmth, 1 - 0.13 * warmth];
  for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++) m[row * 3 + col] *= gains[row];

  // ── split tone (indexed by luminance) ───────────────────
  const split = [new Float32Array(256), new Float32Array(256), new Float32Array(256)];
  if (f.split) {
    const amt = f.split.amount ?? 1;
    for (let i = 0; i < 256; i++) {
      const l = i / 255;
      const sh = (1 - l) * (1 - l);
      const hi = l * l;
      for (let c = 0; c < 3; c++) split[c][i] = (f.split.shadow[c] * sh + f.split.highlight[c] * hi) * amt * 255;
    }
  }

  // ── tone curve ─────────────────────────────────────────
  const contrast = (f.contrast || 0) + a.contrast * 0.55;
  const brightness = (f.brightness || 0) + a.brightness * 0.22;
  const toe = f.toe || 0;
  const shoulder = f.shoulder || 0;
  const fade = f.fade || 0;
  const curve = (x) => {
    let y = x + brightness;
    y = clamp01(y);
    const s = y * y * (3 - 2 * y);
    y = y + (s - y) * contrast * 1.35;
    y = clamp01(y);
    if (toe) y = clamp01((y - toe) / (1 - toe));
    if (shoulder) y = y - shoulder * y * y * y * y;
    y = fade + y * (1 - fade);
    return clamp01(y);
  };
  const tone = mono && f.tone ? f.tone : null;
  const gradient = (g, c) => {
    if (!tone) return g;
    if (g < 0.5) return lerp(tone.shadow[c], tone.mid[c], g / 0.5) * (0.25 + 0.75 * (g / 0.5)) + 0 * g;
    return lerp(tone.mid[c], tone.highlight[c], (g - 0.5) / 0.5);
  };
  const curves = [new Uint8ClampedArray(256), new Uint8ClampedArray(256), new Uint8ClampedArray(256)];
  for (let i = 0; i < 256; i++) {
    const y = curve(i / 255);
    for (let c = 0; c < 3; c++) {
      const v = tone ? lerp(y, gradient(y, c), 0.92) : y;
      curves[c][i] = Math.round(clamp01(v) * 255);
    }
  }

  return { m, split, curves, intensity: clamp01(a.intensity ?? 1), mono };
}

/** Apply a pipeline to ImageData in place. ~10 ms for 480×360 on a mid-range laptop. */
export function applyPipeline(imageData, pipe) {
  if (!pipe) return imageData;
  const d = imageData.data;
  const { m, split, curves } = pipe;
  const [sR, sG, sB] = split;
  const [cR, cG, cB] = curves;
  const k = pipe.intensity;
  const m0 = m[0], m1 = m[1], m2 = m[2], m3 = m[3], m4 = m[4], m5 = m[5], m6 = m[6], m7 = m[7], m8 = m[8];
  const full = k >= 0.999;
  for (let i = 0, n = d.length; i < n; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    let R = m0 * r + m1 * g + m2 * b;
    let G = m3 * r + m4 * g + m5 * b;
    let B = m6 * r + m7 * g + m8 * b;
    let l = (0.2126 * R + 0.7152 * G + 0.0722 * B) | 0;
    l = l < 0 ? 0 : l > 255 ? 255 : l;
    R += sR[l]; G += sG[l]; B += sB[l];
    R = R < 0 ? 0 : R > 255 ? 255 : R | 0;
    G = G < 0 ? 0 : G > 255 ? 255 : G | 0;
    B = B < 0 ? 0 : B > 255 ? 255 : B | 0;
    if (full) {
      d[i] = cR[R]; d[i + 1] = cG[G]; d[i + 2] = cB[B];
    } else {
      d[i] = r + (cR[R] - r) * k;
      d[i + 1] = g + (cG[G] - g) * k;
      d[i + 2] = b + (cB[B] - b) * k;
    }
  }
  return imageData;
}

/** Small deterministic PRNG (mulberry32). */
export function prng(seed) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
