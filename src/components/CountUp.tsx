import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../utils';

interface CountUpProps {
  value: number;
  className?: string;
}

/** Número que cuenta hasta su valor. */
export function CountUp({ value, className = '' }: CountUpProps) {
  const [shown, setShown] = useState(0);
  const previous = useRef(0);

  useEffect(() => {
    const from = previous.current;
    previous.current = value;

    if (prefersReducedMotion()) {
      setShown(value);
      return;
    }

    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / 700);
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(Math.round(from + (value - from) * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return <span className={className}>{shown}</span>;
}
