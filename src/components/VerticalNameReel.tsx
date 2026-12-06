import { useEffect, useMemo, useRef, useState } from 'react';
import { prefersReducedMotion } from '../utils';

interface VerticalNameReelProps {
  winner: string;
  candidates?: string[];
  active: boolean;
  onSettled?: () => void;
}

const ROW_HEIGHT_PX = 42;
const SPIN_ITEMS_COUNT = 26;
const START_DELAY_MS = 550; // Espera a que la solapa del sobre abra y la carta asome
const SPIN_DURATION_MS = 2650;

function buildReelStrip(winner: string, rawCandidates?: string[]): string[] {
  const pool = Array.from(
    new Set(
      (rawCandidates && rawCandidates.length > 0 ? rawCandidates : [winner])
        .map((n) => n.trim())
        .filter(Boolean),
    ),
  );

  if (!pool.includes(winner)) {
    pool.push(winner);
  }

  if (pool.length === 1) {
    return ['• • •', winner];
  }

  const strip: string[] = ['• • •'];
  for (let i = 1; i < SPIN_ITEMS_COUNT - 1; i += 1) {
    const prev = strip[i - 1];
    const isPenultimate = i === SPIN_ITEMS_COUNT - 2;

    const allowed = pool.filter((name) => {
      if (name === prev) return false;
      if (isPenultimate && name === winner && pool.length > 2) return false;
      return true;
    });

    const source = allowed.length > 0 ? allowed : pool.filter((n) => n !== prev);
    const pick = source[Math.floor(Math.random() * source.length)] ?? winner;
    strip.push(pick);
  }

  strip.push(winner);
  return strip;
}

/**
 * Ruleta vertical de nombres: hace girar verticalmente los candidatos posibles
 * desacelerando hasta detenerse exactamente en `winner`.
 */
export function VerticalNameReel({
  winner,
  candidates,
  active,
  onSettled,
}: VerticalNameReelProps) {
  const [spinning, setSpinning] = useState(false);
  const [settled, setSettled] = useState(false);
  const [spinCycle, setSpinCycle] = useState(0);
  const onSettledRef = useRef(onSettled);
  onSettledRef.current = onSettled;

  // Regenerar tira aleatoria cada vez que se abre el sobre
  useEffect(() => {
    if (active) {
      setSpinCycle((c) => c + 1);
    }
  }, [active]);

  const strip = useMemo(
    () => buildReelStrip(winner, candidates),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [winner, spinCycle, candidates?.join('|')],
  );

  useEffect(() => {
    if (!active) {
      setSpinning(false);
      setSettled(false);
      return;
    }

    if (prefersReducedMotion() || strip.length <= 2) {
      setSpinning(true);
      setSettled(true);
      onSettledRef.current?.();
      return;
    }

    setSpinning(false);
    setSettled(false);

    const startTimer = window.setTimeout(() => {
      setSpinning(true);
    }, START_DELAY_MS);

    const endTimer = window.setTimeout(() => {
      setSettled(true);
      onSettledRef.current?.();
    }, START_DELAY_MS + SPIN_DURATION_MS);

    return () => {
      window.clearTimeout(startTimer);
      window.clearTimeout(endTimer);
    };
  }, [active, strip.length]);

  const finalOffsetPx = -((strip.length - 1) * ROW_HEIGHT_PX);

  return (
    <div className="relative mt-1 flex w-full items-center justify-center">
      {/* Indicadores laterales de ruleta mientras gira */}
      {active && !settled && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-1 text-xs font-black text-tomato"
          >
            ▸
          </span>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-1 text-xs font-black text-tomato"
          >
            ◂
          </span>
        </>
      )}

      <div
        style={{ height: `${ROW_HEIGHT_PX}px` }}
        className={`w-full overflow-hidden px-4 ${
          !settled
            ? '[mask-image:linear-gradient(to_bottom,transparent_0%,black_22%,black_78%,transparent_100%)]'
            : ''
        }`}
        aria-hidden="true"
      >
        <div
          style={{
            transform: spinning ? `translateY(${finalOffsetPx}px)` : 'translateY(0px)',
            transition:
              spinning && !prefersReducedMotion()
                ? `transform ${SPIN_DURATION_MS}ms cubic-bezier(0.1, 0.78, 0.16, 1)`
                : 'none',
          }}
          className="will-change-transform"
        >
          {strip.map((name, idx) => {
            const isWinnerRow = idx === strip.length - 1;
            return (
              <div
                key={`${name}-${idx}`}
                style={{ height: `${ROW_HEIGHT_PX}px` }}
                className={`flex items-center justify-center truncate font-display text-3xl font-extrabold leading-none tracking-tight ${
                  isWinnerRow && settled ? 'scale-105 text-ink transition-transform duration-200' : 'text-ink/85'
                }`}
              >
                {name}
              </div>
            );
          })}
        </div>
      </div>

      <span className="sr-only">{settled ? winner : 'Sorteando nombre...'}</span>
    </div>
  );
}
