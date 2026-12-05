import './PhotoStrip.css';

/** A finished strip lying on the table. */
export default function PhotoStrip({ src, letter, rotate = 0, label }) {
  return (
    <figure className="photo-strip" style={{ '--rot': `${rotate}deg` }}>
      <img src={src} alt={label} className="photo-strip__img" draggable="false" />
      <figcaption className="photo-strip__cap hand">strip {letter.toLowerCase()}</figcaption>
    </figure>
  );
}
