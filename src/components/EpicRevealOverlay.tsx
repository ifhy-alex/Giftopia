import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { prefersReducedMotion } from '../utils';
import { ConfettiBurst } from './ConfettiBurst';

interface EpicRevealOverlayProps {
  open: boolean;
  winner: string;
  candidates?: string[];
  onFinish: () => void;
}

const TOTAL_STEPS = 32;

function buildDrumSequence(winner: string, rawCandidates?: string[]): string[] {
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
    return [winner];
  }

  const seq: string[] = [];
  for (let i = 0; i < TOTAL_STEPS - 1; i += 1) {
    const prev = seq[i - 1];
    const isNearEnd = i >= TOTAL_STEPS - 3;

    const allowed = pool.filter((name) => {
      if (name === prev) return false;
      if (isNearEnd && name === winner && pool.length > 2) return false;
      return true;
    });

    const source = allowed.length > 0 ? allowed : pool.filter((n) => n !== prev);
    const pick = source[Math.floor(Math.random() * source.length)] ?? winner;
    seq.push(pick);
  }

  seq.push(winner);
  return seq;
}

/** Calcula la pausa (ms) de cada paso: rápido al principio y desacelerando dramáticamente al final. */
function stepDelayMs(stepIndex: number, total: number): number {
  const progress = stepIndex / Math.max(1, total - 1);
  if (progress < 0.45) return 52 + progress * 55;
  if (progress < 0.78) return 85 + Math.pow((progress - 0.45) / 0.33, 1.8) * 160;
  // Últimos ~7 nombres: suspenso tipo ruleta real
  const tail = (progress - 0.78) / 0.22;
  return Math.round(255 + Math.pow(tail, 2.2) * 560);
}

/** Sintetizador ligero Web Audio para el tick de la ruleta y el acorde triunfal (sin archivos externos). */
function createRevealSoundEngine() {
  let ctx: AudioContext | null = null;

  const ensureCtx = (): AudioContext | null => {
    if (typeof window === 'undefined') return null;
    if (!ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        try {
          ctx = new AudioCtx();
        } catch {
          ctx = null;
        }
      }
    }
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    return ctx;
  };

  return {
    playTick(progress: number) {
      const ac = ensureCtx();
      if (!ac) return;
      try {
        const now = ac.currentTime;
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = 'triangle';
        const baseFreq = 320 + progress * 260;
        osc.frequency.setValueAtTime(baseFreq, now);
        osc.frequency.exponentialRampToValueAtTime(140, now + 0.042);

        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.042);

        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(now);
        osc.stop(now + 0.045);
      } catch {
        // ignore audio errors
      }
    },

    playFanfare() {
      const ac = ensureCtx();
      if (!ac) return;
      try {
        const notes = [523.25, 659.25, 783.99, 1046.5]; // Do5 - Mi5 - Sol5 - Do6
        notes.forEach((freq, idx) => {
          const start = ac.currentTime + idx * 0.09;
          const osc = ac.createOscillator();
          const gain = ac.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, start);

          gain.gain.setValueAtTime(0.001, start);
          gain.gain.linearRampToValueAtTime(0.16, start + 0.025);
          gain.gain.exponentialRampToValueAtTime(0.001, start + 0.75);

          osc.connect(gain);
          gain.connect(ac.destination);
          osc.start(start);
          osc.stop(start + 0.78);
        });
      } catch {
        // ignore audio errors
      }
    },

    close() {
      if (ctx) {
        void ctx.close().catch(() => {});
        ctx = null;
      }
    },
  };
}

export function EpicRevealOverlay({
  open,
  winner,
  candidates,
  onFinish,
}: EpicRevealOverlayProps) {
  const [phase, setPhase] = useState<'seal' | 'spinning' | 'winner'>('seal');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [tickPulse, setTickPulse] = useState(false);
  const [confettiTrigger, setConfettiTrigger] = useState(0);
  const [muted, setMuted] = useState(false);

  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  const sequence = useMemo(
    () => (open ? buildDrumSequence(winner, candidates) : [winner]),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [open, winner],
  );

  useEffect(() => {
    if (!open) return;

    if (prefersReducedMotion() || sequence.length <= 1) {
      setPhase('winner');
      setCurrentIndex(sequence.length - 1);
      setConfettiTrigger((c) => c + 1);
      return;
    }

    const sound = createRevealSoundEngine();
    setPhase('seal');
    setCurrentIndex(0);

    let timerId = 0;
    let cancelled = false;

    const runStep = (idx: number) => {
      if (cancelled) return;
      setCurrentIndex(idx);
      setTickPulse(true);
      window.setTimeout(() => {
        if (!cancelled) setTickPulse(false);
      }, 65);

      const isLast = idx >= sequence.length - 1;
      if (isLast) {
        if (!mutedRef.current) {
          sound.playFanfare();
        }
        setPhase('winner');
        setConfettiTrigger((c) => c + 1);
        // Segunda ráfaga festiva 650ms después
        timerId = window.setTimeout(() => {
          if (!cancelled) setConfettiTrigger((c) => c + 1);
        }, 650);
        return;
      }

      if (!mutedRef.current) {
        sound.playTick(idx / sequence.length);
      }

      const wait = stepDelayMs(idx, sequence.length);
      timerId = window.setTimeout(() => runStep(idx + 1), wait);
    };

    // Fase 1: 800ms rompiendo el sello con tensión antes de girar el tambor
    timerId = window.setTimeout(() => {
      if (cancelled) return;
      setPhase('spinning');
      runStep(0);
    }, 800);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
      sound.close();
    };
  }, [open, sequence]);

  if (!open) return null;

  const prevName = currentIndex > 0 ? sequence[currentIndex - 1] : '';
  const currentName = sequence[currentIndex] ?? winner;
  const nextName =
    currentIndex < sequence.length - 1 ? sequence[currentIndex + 1] : '';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Revelación de tu amigo secreto"
      className="fixed inset-0 z-[60] flex flex-col items-center justify-center overflow-hidden bg-[#12110E]/95 p-4 text-white backdrop-blur-md"
    >
      <ConfettiBurst trigger={confettiTrigger} epic />

      {/* Rayos dorados girando al fondo cuando cae el ganador */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute h-[42rem] w-[42rem] rounded-full transition-opacity duration-700 ${
          phase === 'winner' ? 'opacity-35' : 'opacity-10'
        } animate-spin-slow`}
        style={{
          background:
            'repeating-conic-gradient(from 0deg, #FFC21A 0deg 12deg, transparent 12deg 30deg)',
          maskImage: 'radial-gradient(circle, black 10%, transparent 68%)',
          WebkitMaskImage: 'radial-gradient(circle, black 10%, transparent 68%)',
        }}
      />

      {/* Botón de sonido arriba a la derecha */}
      <button
        type="button"
        onClick={() => setMuted((m) => !m)}
        aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
        className="absolute right-4 top-4 z-20 inline-flex h-10 w-10 items-center justify-center rounded-full border-2 border-white/30 bg-white/10 text-white transition hover:bg-white/20"
      >
        {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
      </button>

      {/* FASE 1: Rompiendo el sello */}
      {phase === 'seal' && (
        <div className="relative z-10 flex flex-col items-center text-center">
          <div className="relative flex h-28 w-28 items-center justify-center">
            <span className="absolute inset-0 animate-ping rounded-full bg-mustard/40" />
            <div className="flex h-24 w-24 animate-wobble items-center justify-center rounded-full border-4 border-coal bg-tomato text-white shadow-[0_0_40px_rgba(255,75,43,0.75)]">
              <Sparkles className="h-11 w-11 text-mustard" aria-hidden="true" />
            </div>
          </div>
          <p className="mt-6 font-mono text-xs font-bold uppercase tracking-[0.25em] text-mustard">
            Rompiendo el lacre...
          </p>
          <p className="mt-2 font-display text-3xl font-extrabold">
            Preparando tus candidatos
          </p>
        </div>
      )}

      {/* FASE 2: Tambor de ruleta vertical de 3 niveles */}
      {phase === 'spinning' && (
        <div className="relative z-10 w-full max-w-md animate-pop">
          <p className="mb-4 text-center font-mono text-xs font-bold uppercase tracking-[0.25em] text-mustard">
            ✦ Sorteando entre quienes te pueden tocar ✦
          </p>

          {/* Marco de feria / ruleta iluminado */}
          <div className="rounded-3xl border-4 border-coal bg-[#1F1D18] p-4 shadow-[0_20px_60px_rgba(0,0,0,0.85)]">
            {/* Luces superiores parpadeantes */}
            <div className="mb-3 flex justify-around px-2" aria-hidden="true">
              {Array.from({ length: 9 }).map((_, idx) => {
                const lit = (currentIndex + idx) % 2 === 0;
                return (
                  <span
                    key={idx}
                    className={`h-2.5 w-2.5 rounded-full border border-coal transition-all duration-75 ${
                      lit
                        ? 'scale-110 bg-mustard shadow-[0_0_10px_#FFC21A]'
                        : 'bg-tomato/40'
                    }`}
                  />
                );
              })}
            </div>

            {/* Ventana del tambor */}
            <div className="relative overflow-hidden rounded-2xl border-2 border-coal bg-[#FFFBF1] px-4 py-3 text-coal">
              {/* Ranura superior (nombre anterior alejándose) */}
              <div className="flex h-11 items-center justify-center overflow-hidden opacity-30">
                <span className="scale-90 truncate font-display text-2xl font-bold">
                  {prevName || '• • •'}
                </span>
              </div>

              {/* Ranura CENTRAL (foco activo con indicadores laterales) */}
              <div
                className={`relative my-1 flex h-20 items-center justify-center rounded-xl border-2 border-coal bg-mustard px-6 shadow-[4px_4px_0_0_#1B1A17] transition-transform duration-75 ${
                  tickPulse ? 'scale-[1.03]' : 'scale-100'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="absolute left-2.5 text-lg font-black text-tomato"
                >
                  ▶
                </span>
                <span className="truncate font-display text-4xl font-extrabold tracking-tight text-coal sm:text-5xl">
                  {currentName}
                </span>
                <span
                  aria-hidden="true"
                  className="absolute right-2.5 text-lg font-black text-tomato"
                >
                  ◀
                </span>
              </div>

              {/* Ranura inferior (próximo nombre entrando) */}
              <div className="flex h-11 items-center justify-center overflow-hidden opacity-30">
                <span className="scale-90 truncate font-display text-2xl font-bold">
                  {nextName || '• • •'}
                </span>
              </div>
            </div>

            {/* Luces inferiores */}
            <div className="mt-3 flex justify-around px-2" aria-hidden="true">
              {Array.from({ length: 9 }).map((_, idx) => {
                const lit = (currentIndex + idx + 1) % 2 === 0;
                return (
                  <span
                    key={idx}
                    className={`h-2.5 w-2.5 rounded-full border border-coal transition-all duration-75 ${
                      lit
                        ? 'scale-110 bg-mint shadow-[0_0_10px_#6FD9AE]'
                        : 'bg-cobalt/40'
                    }`}
                  />
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* FASE 3: CLÍMAX DEL GANADOR */}
      {phase === 'winner' && (
        <div className="relative z-10 w-full max-w-md animate-pop text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-coal bg-mint px-4 py-1 font-mono text-xs font-bold uppercase tracking-widest text-coal shadow-[3px_3px_0_0_#1B1A17]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            ¡La ruleta se detuvo!
          </span>

          <div className="relative mt-5 rounded-3xl border-4 border-coal bg-[#FFFBF1] p-7 pt-9 text-coal shadow-[10px_10px_0_0_#FFC21A] sm:p-9">
            <span className="tape left-1/2 -ml-10 -top-3 -rotate-2" />

            <p className="label text-coal/65">En esta Navidad le regalas a</p>

            <p className="mt-3 break-words font-display text-5xl font-extrabold leading-none tracking-tight text-coal sm:text-6xl">
              <span className="inline-block bg-mustard px-3 py-1 shadow-[4px_4px_0_0_#1B1A17]">
                {winner}
              </span>
            </p>

            <div className="mt-6">
              <span className="inline-block animate-stamp rounded-lg border-[3px] border-tomato px-3.5 py-1 font-display text-sm font-extrabold uppercase tracking-[0.2em] text-tomato">
                100 % secreto
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onFinish}
            className="btn btn-tomato mt-7 w-full py-4 text-base shadow-[6px_6px_0_0_#FFC21A]"
          >
            ¡Genial! Ver qué regalo desea {winner}
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
