import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '../utils';

function starPoints(spikes: number, outer: number, inner: number): string {
  const pts: string[] = [];
  for (let i = 0; i < spikes * 2; i += 1) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (Math.PI / spikes) * i - Math.PI / 2;
    pts.push(`${(50 + r * Math.cos(a)).toFixed(1)},${(50 + r * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(' ');
}

const shift = (k: number) => ({
  transform: `translate(calc(var(--mx, 0) * ${k}px), calc(var(--my, 0) * ${k}px))`,
  transition: 'transform 0.35s ease-out',
});

/** Garabatos de fondo que reaccionan suavemente al mouse (parallax). */
export function Doodles() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;

    let raf = 0;
    let x = 0;
    let y = 0;

    const onMove = (e: PointerEvent) => {
      x = (e.clientX / window.innerWidth - 0.5) * 2;
      y = (e.clientY / window.innerHeight - 0.5) * 2;
      if (!raf) {
        raf = requestAnimationFrame(() => {
          raf = 0;
          el.style.setProperty('--mx', x.toFixed(3));
          el.style.setProperty('--my', y.toFixed(3));
        });
      }
    };

    window.addEventListener('pointermove', onMove);
    return () => {
      window.removeEventListener('pointermove', onMove);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      <div style={shift(22)} className="absolute -left-8 top-[24%] hidden xl:block">
        <svg viewBox="0 0 100 100" className="h-28 w-28 animate-spin-slow">
          <polygon
            points={starPoints(12, 47, 33)}
            strokeWidth="3"
            strokeLinejoin="round"
            className="fill-mustard stroke-ink"
          />
        </svg>
      </div>

      <div style={shift(-16)} className="absolute -right-6 top-[40%] hidden xl:block">
        <svg viewBox="0 0 130 30" className="h-8 w-36 animate-bob">
          <path
            d="M4 15 Q19 -3 34 15 T64 15 T94 15 T124 15"
            fill="none"
            strokeWidth="6"
            strokeLinecap="round"
            className="stroke-cobalt"
          />
        </svg>
      </div>

      <div style={shift(14)} className="absolute bottom-[12%] left-[4%] hidden xl:block">
        <svg
          viewBox="0 0 60 60"
          className="h-14 w-14 animate-bob"
          style={{ animationDelay: '-1.4s' }}
        >
          <circle cx="30" cy="30" r="22" fill="none" strokeWidth="10" className="stroke-tomato" />
        </svg>
      </div>

      <div style={shift(-20)} className="absolute bottom-[18%] right-[2%] hidden xl:block">
        <svg viewBox="0 0 60 60" className="h-14 w-14 animate-wobble">
          <path
            d="M30 8 V52 M8 30 H52"
            fill="none"
            strokeWidth="13"
            strokeLinecap="round"
            className="stroke-bubble"
          />
        </svg>
      </div>

      <div style={shift(18)} className="absolute right-[3%] top-[11%] hidden xl:block">
        <svg viewBox="0 0 60 60" className="h-14 w-14 animate-wobble">
          <polygon
            points="30,6 56,52 4,52"
            strokeWidth="3"
            strokeLinejoin="round"
            className="fill-cobalt stroke-ink"
          />
        </svg>
      </div>
    </div>
  );
}
