import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Check,
  Clock,
  EyeOff,
  Loader2,
  RefreshCw,
  Sparkles,
  Trees,
} from 'lucide-react';
import { api, ApiError } from '../api/client';
import { ConfettiBurst } from '../components/ConfettiBurst';
import { PageShell } from '../components/PageShell';
import { ScrambleText } from '../components/ScrambleText';
import { SecretEnvelope } from '../components/SecretEnvelope';
import type { MeResponse } from '../types';
import {
  formatBudgetRange,
  formatDateTimeEs,
  formatRelativeAgoEs,
} from '../../lib/format';
import { MAX_WISH_LENGTH } from '../../lib/validation';

const WISH_IDEAS = [
  'un buen libro',
  'café de especialidad',
  'chocolates',
  'juego de mesa',
  'algo para la casa',
  'medias divertidas',
];

export interface WishFeedback {
  type: 'success' | 'error';
  text: string;
}

interface ParticipantViewProps {
  data: MeResponse;
  wish: string;
  onWishChange: (value: string) => void;
  onSaveWish: () => void;
  saving: boolean;
  feedback: WishFeedback | null;
  recipientWishChanged?: boolean;
  onAcknowledgeRecipientWish?: () => void;
  lastUpdatedAtMs?: number;
  refreshing?: boolean;
  onManualRefresh?: () => void;
}

function PriceTag({ text }: { text: string }) {
  return (
    <span className="relative inline-flex rotate-1 items-center gap-2 border-2 border-ink bg-mustard py-1.5 pl-6 pr-3 font-mono text-xs font-bold uppercase text-coal shadow-brut-sm [clip-path:polygon(12px_0,100%_0,100%_100%,12px_100%,0_50%)]">
      <span
        aria-hidden="true"
        className="absolute left-2.5 top-1/2 h-2 w-2 -translate-y-1/2 rounded-full border-2 border-ink bg-paper"
      />
      presupuesto {text}
    </span>
  );
}

export function ParticipantView({
  data,
  wish,
  onWishChange,
  onSaveWish,
  saving,
  feedback,
  recipientWishChanged = false,
  onAcknowledgeRecipientWish,
  lastUpdatedAtMs,
  refreshing = false,
  onManualRefresh,
}: ParticipantViewProps) {
  const [revealed, setRevealed] = useState(false);
  const [confetti, setConfetti] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 5_000);
    return () => window.clearInterval(timer);
  }, []);

  const recipient = data.drawn ? data.recipient : null;
  const budget = formatBudgetRange(data.budgetMin, data.budgetMax, data.currency);
  const progress = Math.min(100, Math.round((wish.length / MAX_WISH_LENGTH) * 100));

  const handleOpen = () => {
    setRevealed(true);
    setConfetti((c) => c + 1);
  };

  const addIdea = (idea: string) => {
    const base = wish.trim();
    onWishChange(`${base}${base ? ', ' : ''}${idea}`.slice(0, MAX_WISH_LENGTH));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSaveWish();
  };

  return (
    <main className="mx-auto max-w-xl px-4 pb-24 pt-3">
      <ConfettiBurst trigger={confetti} />

      {/* Barra de sincronización en vivo */}
      {onManualRefresh && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-ink bg-card px-3.5 py-2 text-xs font-semibold shadow-brut-sm">
          <span className="font-mono text-[11px] text-ink/75">
            Actualizado {formatRelativeAgoEs(lastUpdatedAtMs ?? nowMs, nowMs)}
          </span>
          <button
            type="button"
            onClick={onManualRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-lg border-2 border-ink bg-mustard px-2.5 py-1 font-mono text-[11px] font-bold uppercase text-coal transition hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3 w-3 ${refreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            Actualizar
          </button>
        </div>
      )}

      {/* Saludo */}
      <section className="animate-rise">
        <p className="label text-tomato">Tu rincón privado en Christmas Mystery</p>
        <h1 className="mt-2 text-5xl font-extrabold leading-[0.94] tracking-tight sm:text-6xl">
          Hola, <span className="mark break-words">{data.name}</span>
        </h1>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <PriceTag text={budget} />
          {recipientWishChanged && !revealed && (
            <span className="animate-pop inline-flex items-center gap-1 rounded-full border-2 border-ink bg-mint px-3 py-1 font-mono text-[11px] font-bold uppercase text-coal shadow-brut-sm">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              ¡Tu amigo secreto actualizó su deseo!
            </span>
          )}
        </div>
      </section>

      {/* Tarjeta "Tu amigo secreto" (sobre 3D interactivo) */}
      <section className="mt-11" aria-label="Tu amigo secreto">
        <SecretEnvelope open={revealed} locked={!recipient} onOpen={handleOpen}>
          <div className="flex h-full flex-col items-center text-center">
            <p className="label text-ink/60">tu amigo secreto es</p>
            <p className="mt-1 break-words font-display text-3xl font-extrabold leading-none tracking-tight">
              <ScrambleText text={recipient?.name ?? '???'} active={revealed} />
            </p>
            <span
              className="mt-2 inline-block animate-stamp rounded-md border-[3px] border-tomato px-2 py-0.5 font-display text-xs font-extrabold uppercase tracking-widest text-tomato [animation-delay:1.6s]"
              style={revealed ? undefined : { visibility: 'hidden' }}
            >
              secreto
            </span>
          </div>
        </SecretEnvelope>

        {!recipient && (
          <div className="card-brut relative mx-auto mt-8 max-w-sm rotate-1 p-5 text-center">
            <span className="tape left-1/2 -ml-10 -top-3 -rotate-2" />
            <Clock className="mx-auto h-6 w-6 text-tomato" aria-hidden="true" />
            <h2 className="mt-2 text-2xl font-extrabold leading-none">
              El sorteo aún no se ha realizado
            </h2>
            <p className="mt-2 text-sm font-medium text-ink/75">
              Apenas el organizador ejecute el sorteo, esta página se actualizará sola cada 30
              segundos. Mientras tanto, escribe abajo el regalo que deseas.
            </p>
          </div>
        )}

        {recipient && revealed && (
          <div className="animate-rise [animation-delay:0.35s]">
            <div
              onClick={onAcknowledgeRecipientWish}
              className={`relative mx-auto mt-10 max-w-md -rotate-1 border-2 border-ink p-5 pt-6 text-coal shadow-brut transition-colors ${
                recipientWishChanged ? 'bg-mint ring-4 ring-tomato/50' : 'bg-mustard'
              }`}
            >
              <span className="tape left-1/2 -ml-10 -top-3 rotate-2 bg-card/90" />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="label text-coal/75">regalo que desea {recipient.name}</p>
                {recipientWishChanged && (
                  <span className="animate-pop inline-flex items-center gap-1 rounded-full border-2 border-ink bg-tomato px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-white shadow-brut-sm">
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    Actualizado
                  </span>
                )}
              </div>

              {recipient.wish ? (
                <p className="mt-2 break-words font-hand text-3xl font-bold leading-[1.08]">
                  “{recipient.wish}”
                </p>
              ) : (
                <p className="mt-2 font-hand text-2xl font-bold leading-6 text-coal/75">
                  Aún no lo ha indicado
                </p>
              )}

              {recipient.wishUpdatedAt && (
                <p className="mt-3 font-mono text-[10px] font-bold uppercase tracking-wider text-coal/65">
                  Editado el {formatDateTimeEs(recipient.wishUpdatedAt)}
                </p>
              )}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-3">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-ink/65">
                Presupuesto: {budget}
              </span>
              <button
                type="button"
                onClick={() => setRevealed(false)}
                className="btn btn-card btn-sm"
              >
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                Cerrar el sobre
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Mi regalo deseado */}
      <section
        className="card-brut relative mt-16 p-5 pt-7 sm:p-7 sm:pt-8"
        aria-labelledby="wish-title"
      >
        <span className="tape left-8 -top-3 -rotate-3" />
        <h2 id="wish-title" className="text-3xl font-extrabold leading-none tracking-tight sm:text-4xl">
          Mi regalo deseado
        </h2>
        <p className="mt-2 text-sm font-medium text-ink/70">
          Quien te sacó verá este mensaje actualizado automáticamente. Máximo {MAX_WISH_LENGTH}{' '}
          caracteres.
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          {WISH_IDEAS.map((idea, i) => (
            <button
              key={idea}
              type="button"
              onClick={() => addIdea(idea)}
              className={`chip text-xs transition-all hover:-translate-y-0.5 hover:rotate-0 hover:bg-mustard hover:text-coal active:scale-95 ${
                i % 2 === 0 ? '-rotate-1' : 'rotate-1'
              }`}
            >
              + {idea}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="mt-5">
          <label htmlFor="wish-input" className="sr-only">
            Mi regalo deseado
          </label>
          <textarea
            id="wish-input"
            rows={5}
            maxLength={MAX_WISH_LENGTH}
            value={wish}
            onChange={(e) => onWishChange(e.target.value)}
            placeholder="Ej. Me encantan las novelas de misterio, café en grano, camisetas talla M..."
            className="field lined resize-none font-hand text-2xl font-semibold !leading-8"
          />

          <div className="mt-3 flex items-center gap-3">
            <div className="h-3 flex-1 overflow-hidden rounded-full border-2 border-ink bg-card">
              <div
                className={`h-full transition-all duration-300 ${
                  progress >= 100 ? 'bg-tomato' : 'bg-mustard'
                }`}
                style={{ width: `${progress}%` }}
              />
            </div>
            <span className="font-mono text-xs font-bold">
              {wish.length}/{MAX_WISH_LENGTH}
            </span>
          </div>

          {feedback && (
            <div
              role="status"
              className={`mt-4 flex animate-pop items-center gap-2 rounded-xl border-2 border-ink px-4 py-3 text-sm font-bold text-coal ${
                feedback.type === 'success' ? 'bg-mint' : 'bg-bubble'
              }`}
            >
              {feedback.type === 'success' ? (
                <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              {feedback.text}
            </div>
          )}

          <button type="submit" disabled={saving} className="btn btn-tomato mt-5 w-full sm:w-auto">
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Guardando...
              </>
            ) : (
              'Guardar mi regalo deseado'
            )}
          </button>
        </form>
      </section>
    </main>
  );
}

/**
 * Ruta /yo: identifica a la persona únicamente por su cookie httpOnly.
 * - Refresca GET /api/me cada 30 s cuando la pestaña está visible y al volver al foco / reconectar.
 * - Resalta con "Actualizado" cuando cambia el regalo deseado del amigo secreto.
 * - Guarda el propio deseo con actualización optimista.
 */
export function ParticipantPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [wishDraft, setWishDraft] = useState('');
  const [wishDirty, setWishDirty] = useState(false);
  const [feedback, setFeedback] = useState<WishFeedback | null>(null);
  const [recipientWishChanged, setRecipientWishChanged] = useState(false);

  const prevRecipientSignature = useRef<string | null>(null);

  const meQuery = useQuery({
    queryKey: ['me'],
    queryFn: () => api.getMe(),
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    retry: (failureCount, err) => {
      if (err instanceof ApiError && err.status === 401) return false;
      return failureCount < 2;
    },
  });

  // Si no hay sesión válida (401), volver al árbol familiar
  useEffect(() => {
    if (meQuery.error instanceof ApiError && meQuery.error.status === 401) {
      navigate('/', { replace: true });
    }
  }, [meQuery.error, navigate]);

  // Sincronizar borrador inicial cuando aún no ha sido editado localmente
  useEffect(() => {
    if (meQuery.data && !wishDirty) {
      setWishDraft(meQuery.data.wish);
    }
  }, [meQuery.data, wishDirty]);

  // Detectar si el deseo del amigo secreto cambió desde la última consulta
  useEffect(() => {
    const me = meQuery.data;
    if (!me?.recipient) {
      prevRecipientSignature.current = null;
      return;
    }

    const storageKey = `cm-seen-wish-${me.id}`;
    const currentSignature = `${me.recipient.wish ?? ''}::${me.recipient.wishUpdatedAt ?? ''}`;

    if (prevRecipientSignature.current === null) {
      try {
        const storedSig = localStorage.getItem(storageKey);
        if (storedSig !== null && storedSig !== currentSignature && me.recipient.wish) {
          setRecipientWishChanged(true);
        }
        localStorage.setItem(storageKey, currentSignature);
      } catch {
        // ignore storage errors
      }
      prevRecipientSignature.current = currentSignature;
      return;
    }

    if (prevRecipientSignature.current !== currentSignature) {
      setRecipientWishChanged(true);
      prevRecipientSignature.current = currentSignature;
      try {
        localStorage.setItem(storageKey, currentSignature);
      } catch {
        // ignore storage errors
      }
    }
  }, [meQuery.data]);

  const wishMutation = useMutation({
    mutationFn: (newWish: string) => api.updateMyWish(newWish),
    // Actualización optimista inmediata en caché
    onMutate: async (newWish) => {
      await queryClient.cancelQueries({ queryKey: ['me'] });
      const previousMe = queryClient.getQueryData<MeResponse>(['me']);
      const optimisticNow = new Date().toISOString();

      if (previousMe) {
        queryClient.setQueryData<MeResponse>(['me'], {
          ...previousMe,
          wish: newWish.trim(),
          wishUpdatedAt: optimisticNow,
        });
      }
      return { previousMe };
    },
    onSuccess: (res) => {
      setWishDraft(res.wish);
      setWishDirty(false);
      setFeedback({
        type: 'success',
        text: '¡Guardado! Tu amigo secreto ya puede ver tu regalo deseado actualizado.',
      });
    },
    onError: (err, _newWish, context) => {
      if (context?.previousMe) {
        queryClient.setQueryData(['me'], context.previousMe);
      }
      setFeedback({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'No se pudo guardar tu deseo.',
      });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['me'] });
    },
  });

  return (
    <PageShell
      subtitle="mi amigo secreto"
      actions={
        <Link to="/?arbol=1" className="btn btn-card btn-sm">
          <Trees className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Ver árbol</span>
        </Link>
      }
    >
      {meQuery.isLoading ? (
        <main className="mx-auto max-w-xl px-4 pt-10">
          <div className="card-brut animate-rise p-10 text-center">
            <Loader2 className="mx-auto h-7 w-7 animate-spin text-tomato" aria-hidden="true" />
            <p className="mt-4 text-2xl font-extrabold">Abriendo tu sobre personal...</p>
          </div>
        </main>
      ) : meQuery.isError || !meQuery.data ? (
        <main className="mx-auto max-w-xl px-4 pt-10">
          <div role="alert" className="card-brut animate-pop bg-bubble p-8 text-center text-coal">
            <h1 className="text-3xl font-extrabold leading-tight">
              No pudimos cargar tu sesión
            </h1>
            <p className="mt-2 text-sm font-medium">
              {meQuery.error instanceof Error
                ? meQuery.error.message
                : 'Revisa tu conexión e intenta de nuevo.'}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => void meQuery.refetch()}
                className="btn btn-card"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Reintentar
              </button>
              <Link to="/" className="btn btn-mustard">
                Ir al árbol familiar
              </Link>
            </div>
          </div>
        </main>
      ) : (
        <ParticipantView
          data={meQuery.data}
          wish={wishDraft}
          onWishChange={(v) => {
            setWishDraft(v);
            setWishDirty(true);
            if (feedback) setFeedback(null);
          }}
          onSaveWish={() => wishMutation.mutate(wishDraft)}
          saving={wishMutation.isPending}
          feedback={feedback}
          recipientWishChanged={recipientWishChanged}
          onAcknowledgeRecipientWish={() => setRecipientWishChanged(false)}
          lastUpdatedAtMs={meQuery.dataUpdatedAt}
          refreshing={meQuery.isFetching}
          onManualRefresh={() => void meQuery.refetch()}
        />
      )}
    </PageShell>
  );
}
