import { memo, useEffect, useRef } from 'react';
import { renderFilmFrame, PHOTO_ASPECT } from '../../engine/imageProcessor.js';

/** A processed thumbnail drawn straight from the raw capture. */
function PhotoThumb({ photo, filterId, adjustments, mirror, seed = 1, width = 360, forceMono = false, className = '', alt = '' }) {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current;
    if (!c || !photo) return;
    const h = Math.round(width / PHOTO_ASPECT);
    c.width = width;
    c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    renderFilmFrame(ctx, photo.raw, width, h, { filterId, adjustments, mirror, seed, forceMono });
  }, [photo, filterId, adjustments, mirror, seed, width, forceMono]);
  return <canvas ref={ref} className={className} role="img" aria-label={alt} />;
}

export default memo(PhotoThumb);
