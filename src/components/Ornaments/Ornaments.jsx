import { useEffect, useState } from 'react';
import './Ornaments.css';

export function Star({ size = 18, className = '', color = 'currentColor', title }) {
  return (
    <svg className={`orn-star ${className}`} width={size} height={size} viewBox="0 0 24 24" aria-hidden={!title} role={title ? 'img' : undefined}>
      {title && <title>{title}</title>}
      <path d="M12 0 L14.2 9.8 L24 12 L14.2 14.2 L12 24 L9.8 14.2 L0 12 L9.8 9.8 Z" fill={color} />
    </svg>
  );
}

export function RegMark({ size = 22, className = '' }) {
  return (
    <svg className={`orn-reg ${className}`} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="6" fill="none" stroke="currentColor" strokeWidth="1" />
      <path d="M0 12h24M12 0v24" stroke="currentColor" strokeWidth="1" />
    </svg>
  );
}

/** Text that types itself out like a label maker. */
export function Typewriter({ text, speed = 28, reducedMotion, className = '', as: Tag = 'span', ...rest }) {
  const [shown, setShown] = useState(reducedMotion ? text : '');
  useEffect(() => {
    if (reducedMotion || !text) {
      setShown(text || '');
      return undefined;
    }
    setShown('');
    let i = 0;
    const id = setInterval(() => {
      i += 1;
      setShown(text.slice(0, i));
      if (i >= text.length) clearInterval(id);
    }, speed);
    return () => clearInterval(id);
  }, [text, speed, reducedMotion]);
  return (
    <Tag className={`typewriter ${className}`} {...rest}>
      <span aria-hidden="true">{shown}</span>
      <span className="visually-hidden">{text}</span>
      {!reducedMotion && shown.length < (text || '').length && <span className="typewriter__caret" aria-hidden="true" />}
    </Tag>
  );
}

export function Ticket({ children, className = '', number = '000184' }) {
  return (
    <div className={`ticket ${className}`}>
      <div className="ticket__stub" aria-hidden="true">
        <span>ADMIT</span>
        <span>ONE</span>
      </div>
      <div className="ticket__body">{children}</div>
      <div className="ticket__serial" aria-hidden="true">Nº {number}</div>
    </div>
  );
}
