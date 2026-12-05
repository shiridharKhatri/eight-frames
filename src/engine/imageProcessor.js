import { buildPipeline, applyPipeline, resolveEffects, prng } from './filters.js';

export const PHOTO_ASPECT = 4 / 3; // landscape frame — identical in preview, capture and print
export const MAX_CAPTURE_WIDTH = 1600;

export function createCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

/** Centre-crop rectangle of `aspect` inside a source of srcW×srcH. */
export function computeCrop(srcW, srcH, aspect = PHOTO_ASPECT) {
  if (!srcW || !srcH) return { sx: 0, sy: 0, sw: 0, sh: 0 };
  const srcAspect = srcW / srcH;
  if (srcAspect > aspect) {
    const sw = srcH * aspect;
    return { sx: (srcW - sw) / 2, sy: 0, sw, sh: srcH };
  }
  const sh = srcW / aspect;
  return { sx: 0, sy: (srcH - sh) / 2, sw: srcW, sh };
}

function sourceSize(src) {
  if (!src) return [0, 0];
  if (src.videoWidth !== undefined) return [src.videoWidth, src.videoHeight];
  if (src.naturalWidth !== undefined) return [src.naturalWidth, src.naturalHeight];
  return [src.width, src.height];
}

// ── grain tile cache ─────────────────────────────────────────
const grainCache = new Map();
function grainTile(w, h, seed) {
  // Grain is generated at a resolution relative to the frame width, so it reads the
  // same in a 480px preview and a 1600px print.
  const scale = Math.max(1, w / 520);
  const gw = Math.ceil(w / scale);
  const gh = Math.ceil(h / scale);
  const key = `${gw}x${gh}:${seed}`;
  let tile = grainCache.get(key);
  if (tile) return tile;
  tile = createCanvas(gw, gh);
  const ctx = tile.getContext('2d');
  const img = ctx.createImageData(gw, gh);
  const rand = prng(seed * 7919 + 17);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    // approx gaussian from 3 uniforms
    const n = (rand() + rand() + rand()) / 3;
    const v = Math.round(n * 255);
    d[i] = d[i + 1] = d[i + 2] = v;
    d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  if (grainCache.size > 24) grainCache.delete(grainCache.keys().next().value);
  grainCache.set(key, tile);
  return tile;
}

function drawGrain(ctx, w, h, amount, seed) {
  if (amount <= 0.001) return;
  const tile = grainTile(w, h, seed);
  ctx.save();
  ctx.globalCompositeOperation = 'overlay';
  ctx.globalAlpha = Math.min(1, amount * 0.85);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(tile, 0, 0, w, h);
  ctx.restore();
}

function drawVignette(ctx, w, h, amount) {
  if (amount <= 0.001) return;
  const r = Math.hypot(w, h) / 2;
  const g = ctx.createRadialGradient(w / 2, h / 2, r * 0.38, w / 2, h / 2, r * 1.02);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.6, `rgba(12,8,4,${0.32 * amount})`);
  g.addColorStop(1, `rgba(8,5,2,${0.85 * amount})`);
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

let bloomCanvas = null;
function drawBloom(ctx, canvas, w, h, amount) {
  if (amount <= 0.001) return;
  const bw = Math.max(8, Math.round(w / 10));
  const bh = Math.max(6, Math.round(h / 10));
  if (!bloomCanvas) bloomCanvas = createCanvas(bw, bh);
  bloomCanvas.width = bw;
  bloomCanvas.height = bh;
  const bctx = bloomCanvas.getContext('2d', { willReadFrequently: true });
  bctx.drawImage(canvas, 0, 0, bw, bh);
  const img = bctx.getImageData(0, 0, bw, bh);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const l = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
    const t = l < 170 ? 0 : (l - 170) / 85;
    d[i] *= t; d[i + 1] *= t * 0.92; d[i + 2] *= t * 0.8;
  }
  bctx.putImageData(img, 0, 0);
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = amount * 0.7;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bloomCanvas, 0, 0, w, h);
  ctx.restore();
}

/** Dust, lint and hair — positions are relative so preview and print agree. */
export function drawDust(ctx, w, h, amount, seed) {
  if (amount <= 0.001) return;
  const rand = prng(seed * 104729 + 3);
  const count = Math.round(4 + amount * 38);
  const unit = w / 900;
  ctx.save();
  for (let i = 0; i < count; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const light = rand() > 0.35;
    ctx.fillStyle = light ? `rgba(255,250,240,${0.35 + rand() * 0.45})` : `rgba(20,14,10,${0.25 + rand() * 0.4})`;
    ctx.strokeStyle = ctx.fillStyle;
    if (rand() < 0.18) {
      // hair / scratch
      ctx.lineWidth = Math.max(0.6, unit * (0.6 + rand()));
      ctx.beginPath();
      ctx.moveTo(x, y);
      const len = (20 + rand() * 70) * unit;
      ctx.bezierCurveTo(
        x + (rand() - 0.5) * len, y + (rand() - 0.5) * len,
        x + (rand() - 0.5) * len, y + (rand() - 0.5) * len,
        x + (rand() - 0.5) * len * 1.4, y + (rand() - 0.5) * len * 1.4
      );
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(x, y, Math.max(0.5, unit * (0.6 + rand() * 2.4)), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function formatStampDate(date = new Date()) {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yy = String(date.getFullYear()).slice(-2);
  return `${dd} ${mm} '${yy}`;
}

/** Classic orange LED date imprint, bottom-right. */
export function drawDateStamp(ctx, w, h, date = new Date()) {
  const text = formatStampDate(date);
  const size = Math.round(w * 0.048);
  ctx.save();
  ctx.font = `bold ${size}px "Courier New", Courier, monospace`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  const x = w - w * 0.05;
  const y = h - h * 0.06;
  ctx.shadowColor = 'rgba(255,120,40,0.85)';
  ctx.shadowBlur = size * 0.45;
  ctx.fillStyle = 'rgba(255,148,62,0.92)';
  ctx.fillText(text, x, y);
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255,214,150,0.55)';
  ctx.fillText(text, x, y);
  ctx.restore();
}

/**
 * Render a source (video, image or raw canvas) into ctx at w×h with the full film
 * pipeline. Used for the live preview (small), freeze frames and print output.
 */
export function renderFilmFrame(ctx, source, w, h, opts = {}) {
  const {
    filterId,
    adjustments,
    mirror = false,
    crop = null,
    seed = 1,
    forceMono = false,
    date = new Date(),
    pipeline,
  } = opts;
  const [sw0, sh0] = sourceSize(source);
  if (!sw0 || !sh0) return false;
  const c = crop || computeCrop(sw0, sh0, w / h);
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  if (mirror) {
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(source, c.sx, c.sy, c.sw, c.sh, 0, 0, w, h);
  ctx.restore();

  const pipe = pipeline !== undefined ? pipeline : buildPipeline(filterId, adjustments, { forceMono });
  if (pipe) {
    const img = ctx.getImageData(0, 0, w, h);
    applyPipeline(img, pipe);
    ctx.putImageData(img, 0, 0);
  }
  const fx = resolveEffects(filterId, adjustments);
  drawBloom(ctx, ctx.canvas, w, h, fx.bloom);
  drawGrain(ctx, w, h, fx.grain, seed);
  drawVignette(ctx, w, h, fx.vignette);
  drawDust(ctx, w, h, fx.dust, seed);
  if (fx.dateStamp) drawDateStamp(ctx, w, h, date);
  return true;
}

/** Grab an un-filtered, un-mirrored, 4:3 cropped frame from the live video. */
export function captureRawFrame(video, maxWidth = MAX_CAPTURE_WIDTH) {
  const [vw, vh] = sourceSize(video);
  if (!vw || !vh) throw new Error('Camera frame not ready');
  const crop = computeCrop(vw, vh, PHOTO_ASPECT);
  const outW = Math.min(maxWidth, Math.round(crop.sw));
  const outH = Math.round(outW / PHOTO_ASPECT);
  const canvas = createCanvas(outW, outH);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(video, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, outW, outH);
  return canvas;
}

/** Decode a local image file into the same 4:3 raw-frame format as a camera capture. */
export async function fileToRawFrame(file, maxWidth = MAX_CAPTURE_WIDTH) {
  let source;
  let url = null;
  try {
    if (typeof createImageBitmap === 'function') {
      source = await createImageBitmap(file, { imageOrientation: 'from-image' });
    }
  } catch {
    source = null;
  }
  if (!source) {
    url = URL.createObjectURL(file);
    source = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Could not read ${file.name}`));
      img.src = url;
    });
  }
  try {
    const [w, h] = sourceSize(source);
    const crop = computeCrop(w, h, PHOTO_ASPECT);
    const outW = Math.min(maxWidth, Math.round(crop.sw));
    const outH = Math.round(outW / PHOTO_ASPECT);
    const canvas = createCanvas(outW, outH);
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, outW, outH);
    return canvas;
  } finally {
    if (source && typeof source.close === 'function') source.close();
    if (url) URL.revokeObjectURL(url);
  }
}

/** Processed thumbnail as a data URL (used by the contact sheet & developer). */
export function renderThumbnail(raw, { filterId, adjustments, mirror = false, seed = 1, forceMono = false, width = 360 } = {}) {
  const h = Math.round(width / PHOTO_ASPECT);
  const c = createCanvas(width, h);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  renderFilmFrame(ctx, raw, width, h, { filterId, adjustments, mirror, seed, forceMono });
  return c;
}

export function canvasToBlob(canvas, type = 'image/png', quality) {
  return new Promise((resolve, reject) => {
    if (canvas.toBlob) {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Export failed'))), type, quality);
    } else {
      reject(new Error('Canvas export not supported'));
    }
  });
}
