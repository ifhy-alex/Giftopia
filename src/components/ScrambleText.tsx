import { useEffect, useState } from 'react';
import { prefersReducedMotion } from '../utils';

const GLYPHS = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ0123456789#%&*?!';

function mask(text: string): string {
  return text.replace(/\S/g, '?');
}

interface ScrambleTextProps {
  text: string;
  active: boolean;
  duration?: number;
  className?: string;
}

/** Texto que se "descifra" letra por letra al activarse. */
export function ScrambleText({ text, active, duration = 1300, className = '' }: ScrambleTextProps) {
  const [out, setOut] = useState(() => mask(text));

  useEffect(() => {
    if (!active) {
      setOut(mask(text));
      return;
    }
    if (prefersReducedMotion()) {
      setOut(text);
      return;
    }

    const start = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const resolved = Math.floor(progress * text.length);
      let next = '';
      for (let i = 0; i < text.length; i += 1) {
        const ch = text[i] ?? '';
        next +=
          ch === ' ' || i < resolved
            ? ch
            : (GLYPHS[Math.floor(Math.random() * GLYPHS.length)] ?? '?');
      }
      setOut(next);
      if (progress < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        setOut(text);
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active, text, duration]);

  return (
    <>
      <span className={className} aria-hidden="true">
        {out}
      </span>
      <span className="sr-only">{active ? text : 'Nombre oculto'}</span>
    </>
  );
}
