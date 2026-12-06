import { useId, type KeyboardEvent, type ReactNode } from 'react';
import { Lock } from 'lucide-react';

interface SecretEnvelopeProps {
  open: boolean;
  locked?: boolean;
  onOpen?: () => void;
  showHint?: boolean;
  children?: ReactNode;
}

/**
 * Sobre ilustrado con solapa 3D. Al abrirse, la solapa gira hacia arriba y la carta
 * (children) emerge desde el interior del bolsillo sin cortes ni bordes superpuestos.
 */
export function SecretEnvelope({
  open,
  locked = false,
  onOpen,
  showHint = true,
  children,
}: SecretEnvelopeProps) {
  const clipId = `env-clip-${useId().replace(/:/g, '')}`;
  const interactive = !open && !locked && Boolean(onOpen);

  const handleKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (interactive && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      onOpen?.();
    }
  };

  return (
    <div
      data-open={open ? 'true' : 'false'}
      className={`env-wrap mx-auto w-full max-w-[22rem] ${open ? 'pt-36' : 'pt-0'}`}
    >
      <div
        role={interactive ? 'button' : undefined}
        tabIndex={interactive ? 0 : undefined}
        aria-label={interactive ? 'Abrir sobre secreto' : undefined}
        onClick={interactive ? onOpen : undefined}
        onKeyDown={handleKey}
        className={`relative aspect-[400/260] w-full drop-shadow-[6px_6px_0_#1B1A17] transition-transform duration-200 dark:drop-shadow-[6px_6px_0_rgba(0,0,0,0.75)] ${
          interactive ? 'cursor-pointer hover:-translate-y-1 hover:-rotate-1' : ''
        }`}
      >
        {/* 1. Interior trasero del sobre (detrás de la carta, z-0) */}
        <svg
          className="absolute inset-0 z-0 h-full w-full"
          viewBox="0 0 400 260"
          fill="none"
          aria-hidden="true"
        >
          <rect
            x="2"
            y="2"
            width="396"
            height="256"
            rx="14"
            strokeWidth="4"
            className="fill-[#D99B00] stroke-coal"
          />
        </svg>

        {/* 2. Carta (z-10: detrás del bolsillo frontal, delante del interior trasero) */}
        <div className="env-letter absolute left-[8%] right-[8%] top-[10%]" aria-hidden={!open}>
          <div className="relative h-full rounded-xl border-2 border-coal bg-card px-4 pt-5 text-ink dark:border-white/25">
            <span className="tape left-1/2 -ml-10 -top-3 -rotate-2" />
            {children}
          </div>
        </div>

        {/* 3. Bolsillo frontal (z-20: SIN borde horizontal superior para no cruzar la carta) */}
        <svg
          className="pointer-events-none absolute inset-0 z-20 h-full w-full"
          viewBox="0 0 400 260"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <clipPath id={clipId}>
              <rect x="2" y="2" width="396" height="256" rx="14" />
            </clipPath>
          </defs>
          <g clipPath={`url(#${clipId})`} strokeWidth="4" strokeLinejoin="round">
            <path d="M0 0 L200 168 L0 260 Z" className="fill-[#FFD54A] stroke-coal" />
            <path d="M400 0 L200 168 L400 260 Z" className="fill-[#FFD54A] stroke-coal" />
            <path d="M0 260 L200 168 L400 260 Z" className="fill-[#FFB800] stroke-coal" />
          </g>
          {/* Contorno exterior solo en laterales y base (nunca arriba) */}
          <path
            d="M 2 14 L 2 244 Q 2 258 16 258 L 384 258 Q 398 258 398 244 L 398 14"
            strokeWidth="4"
            strokeLinecap="round"
            className="stroke-coal"
          />
        </svg>

        {/* 4. Solapa superior abatible */}
        <div className="env-flap pointer-events-none absolute inset-x-0 top-0 h-[66.2%]">
          <svg
            className="h-full w-full overflow-visible"
            viewBox="0 0 400 172"
            preserveAspectRatio="none"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M16 2 H384 Q398 2 398 16 L200 170 L2 16 Q2 2 16 2 Z"
              strokeWidth="4"
              strokeLinejoin="round"
              className="stroke-coal"
            />
          </svg>
        </div>

        {/* 5. Sello central */}
        <div
          className={`absolute left-1/2 top-[64.6%] z-40 -translate-x-1/2 -translate-y-1/2 transition-all duration-300 ${
            open ? 'scale-0 opacity-0' : 'scale-100 opacity-100'
          }`}
        >
          <div
            className={`flex h-14 w-14 items-center justify-center rounded-full border-2 border-coal bg-cobalt text-white shadow-[2px_2px_0_0_#1B1A17] ${
              !open && !locked ? 'animate-heartbeat' : ''
            }`}
          >
            {locked ? (
              <Lock className="h-6 w-6" aria-hidden="true" />
            ) : (
              <svg className="h-7 w-7" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 1L14.6 9.4L23 12L14.6 14.6L12 23L9.4 14.6L1 12L9.4 9.4L12 1Z" />
              </svg>
            )}
          </div>
        </div>
      </div>

      {showHint && interactive && (
        <p className="mt-6 animate-bob text-center font-hand text-3xl font-bold text-tomato">
          ¡toca el sello para abrirlo!
        </p>
      )}
    </div>
  );
}
