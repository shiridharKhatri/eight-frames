import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { FastForward } from 'lucide-react';
import { Star } from '../Ornaments/Ornaments.jsx';
import './VintagePrinter.css';

/**
 * The automatic print machine. Strips are real generated PNGs that feed out of the
 * slot through a clipping window, so the paper always appears to come from inside
 * the casing. Motor sound is started/stopped from the same GSAP timeline that moves
 * the paper.
 */
export default function VintagePrinter({ prints, layout, sfx, reducedMotion, onDone, runKey }) {
  const root = useRef(null);
  const [phase, setPhase] = useState('warming'); // warming | printing | done
  const motor = useRef(null);
  const tlRef = useRef(null);

  const veils = (layout?.rects || []).map((r) => ({ top: (r.y / layout.height) * 100, height: (r.h / layout.height) * 100, left: (r.x / layout.width) * 100, width: (r.w / layout.width) * 100 }));

  useLayoutEffect(() => {
    if (!root.current || !prints) return undefined;
    const q = gsap.utils.selector(root);
    const stopMotor = () => { motor.current?.stop(); motor.current = null; };
    const startMotor = () => { stopMotor(); motor.current = sfx.printerMotor(); };

    const ctx = gsap.context(() => {
      gsap.set(q('.pstrip'), { y: 0, x: 0, yPercent: -100, rotation: 0, visibility: 'visible' });
      gsap.set(q('.pstrip__veil'), { opacity: 1 });
      gsap.set(q('.printer__done'), { autoAlpha: 0 });

      if (reducedMotion) {
        gsap.set(q('.pstrip'), { yPercent: 9 });
        gsap.set(q('.pstrip--a'), { rotation: -2.5 });
        gsap.set(q('.pstrip--b'), { rotation: 2 });
        gsap.set(q('.pstrip__veil'), { opacity: 0 });
        gsap.set(q('.printer__done'), { autoAlpha: 1 });
        setPhase('done');
        return;
      }

      const tl = gsap.timeline({ delay: 0.2 });
      tlRef.current = tl;
      tl.from(q('.printer__machine'), { y: 40, autoAlpha: 0, duration: 0.7, ease: 'power3.out' })
        .call(() => { sfx.clunk(); setPhase('printing'); })
        .to(q('.printer__lamp'), { backgroundColor: '#e0a33a', boxShadow: '0 0 12px rgba(240,170,60,0.9)', duration: 0.1 })
        .to({}, { duration: 0.35 });

      const feed = (cls) => {
        const strip = q(`.pstrip--${cls}`);
        const stripVeils = q(`.pstrip--${cls} .pstrip__veil`);
        // four feeds with short pauses, one photograph's worth at a time
        const stops = [-74, -50, -26, 0];
        stops.forEach((y, i) => {
          tl.call(startMotor)
            .to(q('.printer__body'), { x: 0.6, duration: 0.05, repeat: 17, yoyo: true, ease: 'none' }, '<')
            .to(strip, { yPercent: y, duration: i === 0 ? 1.15 : 0.95, ease: 'power1.inOut' }, '<')
            .call(stopMotor)
            // the photograph that just cleared the slot develops on the paper
            .to(stripVeils[3 - i] || [], { opacity: 0, duration: 1.6, ease: 'power2.out' }, '>-0.1')
            .to({}, { duration: 0.32 }, '<');
        });
        tl.call(() => sfx.paperDrop())
          .to(strip, { yPercent: 9, rotation: cls === 'a' ? -2.5 : 2, x: cls === 'a' ? -4 : 4, duration: 0.45, ease: 'power2.in' })
          .to(strip, { yPercent: 8, duration: 0.18, ease: 'power1.out' });
      };
      feed('a');
      tl.to({}, { duration: 0.3 });
      feed('b');
      tl.to(q('.printer__lamp'), { backgroundColor: '#7fae5a', boxShadow: '0 0 12px rgba(140,200,100,0.9)', duration: 0.2 })
        .call(() => { sfx.bell(); setPhase('done'); })
        .to(q('.printer__done'), { autoAlpha: 1, duration: 0.5 })
        .from(q('.printer__done-stamp'), { scale: 1.8, rotation: -14, autoAlpha: 0, duration: 0.45, ease: 'back.out(2)' }, '<');
    }, root);

    return () => {
      stopMotor();
      tlRef.current = null;
      ctx.revert();
    };
  }, [prints, reducedMotion, sfx, runKey]);

  useEffect(() => () => motor.current?.stop(), []);

  const skip = () => {
    motor.current?.stop();
    tlRef.current?.progress(1);
    onDone();
  };

  return (
    <div className="printer-stage" ref={root} data-testid="printer">
      <p className="micro printer-stage__kicker">Automatic print machine · Model Nº 8</p>
      <div className="printer" aria-hidden="true">
        <div className="printer__machine">
          <div className="printer__body">
            <div className="printer__cap">
              <span className="printer__screw printer__screw--tl" />
              <span className="printer__screw printer__screw--tr" />
              <div className="printer__plate">
                <span className="printer__plate-brand">EIGHT FRAMES</span>
                <span className="printer__plate-sub">Automatic · Model 8</span>
              </div>
              <span className="printer__lamp" />
            </div>
            <div className="printer__slot">
              <span className="printer__slot-mouth" />
              <span className="printer__rail printer__rail--top" />
            </div>
            <div className="printer__vents" />
            <div className="printer__label">
              <span>PHOTOGRAPHS</span>
              <Star size={9} />
              <span>DEVELOPED WHILE YOU WAIT</span>
            </div>
            <div className="printer__serial">SER. Nº 1975-0808</div>
            <span className="printer__screw printer__screw--bl" />
            <span className="printer__screw printer__screw--br" />
          </div>

          <div className="printer__exit">
            {['a', 'b'].map((k) => (
              <div key={k} className={`pstrip pstrip--${k}`}>
                <img src={k === 'a' ? prints.previewA : prints.previewB} alt="" draggable="false" />
                {veils.map((v, i) => (
                  <span key={i} className="pstrip__veil" style={{ top: `${v.top}%`, height: `${v.height}%`, left: `${v.left}%`, width: `${v.width}%` }} />
                ))}
                <span className="pstrip__curl" />
              </div>
            ))}
          </div>
          <span className="printer__rail printer__rail--lip" />

          <div className="printer__tray">
            <span className="printer__tray-lip" />
            <span className="printer__tray-label">Collect here</span>
          </div>
        </div>
      </div>

      <div className="printer__done" role="status">
        <p className="display printer__done-text">Please collect<br />your memories.</p>
        <span className="stamp printer__done-stamp">Printed</span>
        <button type="button" className="btn" onClick={onDone} data-testid="collect">
          Collect your strips
        </button>
      </div>

      {phase !== 'done' && (
        <button type="button" className="btn-ghost printer-stage__skip" onClick={skip} data-testid="skip-printing">
          <FastForward size={14} aria-hidden="true" /> Skip printing
        </button>
      )}
      <p className="visually-hidden" role="status">{phase === 'done' ? 'Your two photo strips are printed.' : 'Printing your photo strips.'}</p>
    </div>
  );
}
