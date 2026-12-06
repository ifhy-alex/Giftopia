import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import {
  AlertCircle,
  Check,
  Clock,
  Coins,
  EyeOff,
  Gift,
  Heart,
  Loader2,
  RefreshCw,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { api, ApiError } from '../api/client';
import { AmbientBackdrop } from '../components/AmbientBackdrop';
import { BrandMark } from '../components/BrandMark';
import { ConfettiBurst } from '../components/ConfettiBurst';
import { ThemeToggle } from '../components/ThemeToggle';
import type { MeResponse } from '../types';
import { formatBudgetRange, formatDateTimeEs } from '../../lib/format';
import { MAX_WISH_LENGTH } from '../../lib/validation';

const WISH_IDEAS = [
  '📚 Un buen libro',
  '☕ Taza o café especial',
  '🍫 Chocolates artesanales',
  '🎲 Juego de mesa',
  '🧴 Set de cuidado personal',
];

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function ParticipantPage() {
  const { token } = useParams<{ token: string }>();

  const [data, setData] = useState<MeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [revealed, setRevealed] = useState(false);
  const [confettiTrigger, setConfettiTrigger] = useState(0);

  const [wish, setWish] = useState('');
  const [savingWish, setSavingWish] = useState(false);
  const [wishFeedback, setWishFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const loadProfile = useCallback(async () => {
    if (!token) {
      setError('Enlace personal inválido.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const result = await api.getMe(token);
      setData(result);
      setWish(result.wish);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('No se pudo cargar tu información. Revisa tu conexión e intenta de nuevo.');
      }
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const handleUnwrap = () => {
    setRevealed(true);
    setConfettiTrigger((c) => c + 1);
  };

  const handleAddIdea = (idea: string) => {
    const cleanIdea = idea.replace(/^[^\wÁÉÍÓÚáéíóúÑñ]+\s*/, '');
    setWish((prev) => {
      const separator = prev.trim().length > 0 ? ', ' : '';
      const candidate = `${prev.trim()}${separator}${cleanIdea}`;
      return candidate.slice(0, MAX_WISH_LENGTH);
    });
    if (wishFeedback) setWishFeedback(null);
  };

  const handleSaveWish = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;

    setSavingWish(true);
    setWishFeedback(null);
    try {
      const res = await api.updateWish(token, wish);
      setWish(res.wish);
      setData((prev) => (prev ? { ...prev, wish: res.wish } : prev));
      setWishFeedback({
        type: 'success',
        text: '¡Tu carta de deseos quedó guardada!',
      });
    } catch (err) {
      setWishFeedback({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'No se pudo guardar tu deseo.',
      });
    } finally {
      setSavingWish(false);
    }
  };

  const progressPct = Math.min(100, Math.round((wish.length / MAX_WISH_LENGTH) * 100));

  return (
    <div className="relative min-h-screen overflow-hidden">
      <AmbientBackdrop />
      <ConfettiBurst trigger={confettiTrigger} />

      <header className="mx-auto flex max-w-xl items-center justify-between px-4 py-5">
        <BrandMark subtitle="Sobre personal e intransferible" />
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadProfile()}
            disabled={loading}
            aria-label="Actualizar información"
            title="Actualizar"
            className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-stone-200/90 bg-white/90 text-stone-700 shadow-sm backdrop-blur-sm transition hover:-translate-y-0.5 hover:border-rose-300 hover:text-rose-600 active:scale-95 disabled:opacity-50 dark:border-slate-700/80 dark:bg-slate-800/90 dark:text-slate-200"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin text-rose-500' : ''}`} />
          </button>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-xl px-4 pb-20 pt-2">
        {loading ? (
          <div className="gift-card animate-fade-up flex flex-col items-center justify-center p-12 text-center">
            <div className="relative flex h-16 w-16 items-center justify-center rounded-3xl bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
            <p className="mt-4 font-display text-lg font-bold text-stone-900 dark:text-white">
              Preparando tu sobre secreto...
            </p>
            <p className="mt-1 text-xs text-stone-500 dark:text-slate-400">
              Un momento, estamos verificando tu invitación.
            </p>
          </div>
        ) : error || !data ? (
          <div role="alert" className="gift-card animate-pop-in p-7 text-center sm:p-9">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-400">
              <AlertCircle className="h-7 w-7" />
            </div>
            <h1 className="mt-4 font-display text-2xl font-bold text-stone-900 dark:text-white">
              No pudimos abrir este sobre
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-stone-600 dark:text-slate-300">
              {error ?? 'Enlace no válido.'}
            </p>
            <button
              type="button"
              onClick={() => void loadProfile()}
              className="btn-festive mt-6"
            >
              <RefreshCw className="h-4 w-4" />
              Reintentar
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Cabecera personalizada */}
            <section className="gift-card animate-fade-up overflow-hidden p-6 sm:p-7">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 via-pink-600 to-amber-500 font-display text-xl font-bold text-white shadow-md shadow-rose-500/25">
                  {getInitials(data.name)}
                </div>
                <div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-widest text-rose-600 dark:text-rose-400">
                    <Sparkles className="h-3 w-3" />
                    Invitación privada
                  </span>
                  <h1 className="font-display text-2xl font-extrabold tracking-tight text-stone-900 sm:text-3xl dark:text-white">
                    ¡Hola, {data.name}!
                  </h1>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-stone-200/80 bg-stone-50/90 px-4 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-800/60">
                <span className="font-medium text-stone-600 dark:text-slate-300">
                  Presupuesto sugerido del intercambio
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 font-bold text-amber-900 dark:bg-amber-500/20 dark:text-amber-200">
                  <Coins className="h-3.5 w-3.5 text-amber-600 dark:text-amber-300" />
                  {formatBudgetRange(data.budgetMin, data.budgetMax, data.currency)}
                </span>
              </div>
            </section>

            {/* Tarjeta: Tu amigo secreto (con sobre lacrado interactivo) */}
            <section
              style={{ animationDelay: '90ms' }}
              aria-labelledby="secret-friend-heading"
              className="animate-fade-up"
            >
              {data.drawn && data.recipient ? (
                !revealed ? (
                  /* ESTADO CERRADO: Sobre de terciopelo con sello dorado */
                  <button
                    type="button"
                    onClick={handleUnwrap}
                    className="group relative w-full overflow-hidden rounded-[2rem] border border-rose-300/40 bg-gradient-to-br from-rose-700 via-rose-600 to-pink-700 p-8 text-center text-white shadow-[0_24px_55px_-16px_rgba(190,18,60,0.55)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_30px_65px_-14px_rgba(190,18,60,0.7)] active:scale-[0.99]"
                  >
                    {/* Cintas de regalo cruzadas */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-1/2 w-8 -translate-x-1/2 bg-gradient-to-b from-amber-200/30 via-amber-300/45 to-amber-200/30 transition-transform duration-500 group-hover:scale-x-110"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-1/2 h-8 -translate-y-1/2 bg-gradient-to-r from-amber-200/25 via-amber-300/45 to-amber-200/25 transition-transform duration-500 group-hover:scale-y-110"
                    />

                    <div className="relative z-10 flex flex-col items-center py-4">
                      <span
                        id="secret-friend-heading"
                        className="rounded-full bg-black/25 px-3.5 py-1 text-[11px] font-bold uppercase tracking-widest text-amber-200 backdrop-blur-sm"
                      >
                        ¡El sorteo está listo!
                      </span>

                      <div className="wax-seal animate-pulse-soft mt-6 flex h-24 w-24 items-center justify-center rounded-full border-2 border-amber-200/70 text-amber-950 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6">
                        <Gift className="h-10 w-10" />
                      </div>

                      <p className="mt-6 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
                        Toca para abrir tu sobre
                      </p>
                      <p className="mt-1.5 max-w-xs text-xs text-rose-100/90">
                        Asegúrate de que nadie esté mirando tu pantalla antes de romper el sello.
                      </p>
                    </div>
                  </button>
                ) : (
                  /* ESTADO REVELADO */
                  <div className="gift-card animate-pop-in overflow-hidden border-rose-200/90 dark:border-rose-500/30">
                    <div className="relative overflow-hidden bg-gradient-to-r from-rose-600 via-pink-600 to-amber-600 px-6 py-4 text-white">
                      <div className="flex items-center justify-between gap-2">
                        <h2
                          id="secret-friend-heading"
                          className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider"
                        >
                          <Sparkles className="h-4 w-4 text-amber-200" />
                          Tu amigo secreto
                        </h2>
                        <button
                          type="button"
                          onClick={() => setRevealed(false)}
                          className="inline-flex items-center gap-1.5 rounded-full bg-black/20 px-3 py-1 text-xs font-semibold text-white backdrop-blur-sm transition hover:bg-black/35"
                        >
                          <EyeOff className="h-3.5 w-3.5" />
                          Ocultar
                        </button>
                      </div>
                    </div>

                    <div className="space-y-5 p-6 sm:p-7">
                      <div className="relative overflow-hidden rounded-3xl border border-rose-200/70 bg-gradient-to-b from-rose-50/90 to-amber-50/50 p-6 text-center dark:border-rose-500/20 dark:from-rose-950/35 dark:to-slate-900">
                        <p className="text-xs font-bold uppercase tracking-widest text-rose-600 dark:text-rose-300">
                          Este año le regalas a
                        </p>
                        <p className="mt-2 font-display text-4xl font-extrabold tracking-tight text-stone-900 sm:text-5xl dark:text-white">
                          {data.recipient.name}
                        </p>
                      </div>

                      <div className="rounded-2xl border border-stone-200/90 bg-stone-50/80 p-5 dark:border-slate-800 dark:bg-slate-800/50">
                        <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-slate-400">
                          <Heart className="h-3.5 w-3.5 text-rose-500" />
                          Lo que le gustaría recibir a {data.recipient.name}
                        </p>
                        {data.recipient.wish ? (
                          <p className="mt-2.5 whitespace-pre-wrap break-words text-sm leading-relaxed text-stone-800 dark:text-slate-100">
                            “{data.recipient.wish}”
                          </p>
                        ) : (
                          <p className="mt-2 text-sm italic text-stone-500 dark:text-slate-400">
                            Aún no lo ha indicado — vuelve a abrir este enlace más adelante para ver
                            sus pistas.
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-stone-200 pt-3 text-xs text-stone-500 dark:border-slate-800 dark:text-slate-400">
                        <span>
                          Presupuesto:{' '}
                          <strong className="text-stone-800 dark:text-slate-200">
                            {formatBudgetRange(data.budgetMin, data.budgetMax, data.currency)}
                          </strong>
                        </span>
                        {data.drawnAt && <span>Sorteado el {formatDateTimeEs(data.drawnAt)}</span>}
                      </div>
                    </div>
                  </div>
                )
              ) : (
                /* SORTEO PENDIENTE */
                <div className="gift-card p-7 text-center">
                  <div className="animate-wiggle mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                    <Clock className="h-7 w-7" />
                  </div>
                  <h2
                    id="secret-friend-heading"
                    className="mt-4 font-display text-xl font-bold text-stone-900 dark:text-white"
                  >
                    Los sobres aún se están barajando
                  </h2>
                  <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-stone-600 dark:text-slate-300">
                    El organizador todavía no ha ejecutado el sorteo. Guarda este enlace y mientras
                    tanto escribe abajo tu carta de deseos.
                  </p>
                </div>
              )}
            </section>

            {/* Tarjeta: Mi regalo deseado */}
            <section
              style={{ animationDelay: '180ms' }}
              aria-labelledby="my-wish-heading"
              className="gift-card animate-fade-up p-6 sm:p-7"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2
                    id="my-wish-heading"
                    className="flex items-center gap-2 font-display text-xl font-bold text-stone-900 dark:text-white"
                  >
                    <Wand2 className="h-5 w-5 text-rose-600 dark:text-rose-400" />
                    Mi regalo deseado
                  </h2>
                  <p className="mt-1 text-sm text-stone-600 dark:text-slate-300">
                    Deja pistas útiles (tallas, colores, sabores o ideas dentro del presupuesto).
                  </p>
                </div>
              </div>

              {/* Chips rápidos de inspiración */}
              <div className="mt-4 flex flex-wrap gap-1.5">
                {WISH_IDEAS.map((idea) => (
                  <button
                    key={idea}
                    type="button"
                    onClick={() => handleAddIdea(idea)}
                    className="rounded-full border border-stone-200/90 bg-stone-50 px-3 py-1 text-xs font-medium text-stone-600 transition hover:-translate-y-0.5 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 active:scale-95 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:border-rose-500/40 dark:hover:text-rose-300"
                  >
                    + {idea}
                  </button>
                ))}
              </div>

              <form onSubmit={handleSaveWish} className="mt-4 space-y-4">
                <div>
                  <label htmlFor="wish-input" className="sr-only">
                    Mi regalo deseado
                  </label>
                  <textarea
                    id="wish-input"
                    rows={4}
                    maxLength={MAX_WISH_LENGTH}
                    value={wish}
                    onChange={(e) => {
                      setWish(e.target.value);
                      if (wishFeedback) setWishFeedback(null);
                    }}
                    placeholder="Ej. Me encantan las novelas de misterio, el café en grano tueste medio, camisetas talla M o cualquier detalle creativo..."
                    className="input-festive resize-none leading-relaxed"
                  />

                  <div className="mt-2 flex items-center gap-3">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-stone-200 dark:bg-slate-800">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          wish.length >= MAX_WISH_LENGTH
                            ? 'bg-amber-500'
                            : 'bg-gradient-to-r from-rose-500 to-amber-500'
                        }`}
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                    <span
                      className={`font-mono text-xs ${
                        wish.length >= MAX_WISH_LENGTH
                          ? 'font-bold text-amber-600 dark:text-amber-400'
                          : 'text-stone-500 dark:text-slate-400'
                      }`}
                    >
                      {wish.length}/{MAX_WISH_LENGTH}
                    </span>
                  </div>
                </div>

                {wishFeedback && (
                  <div
                    role="status"
                    className={`animate-pop-in flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-medium ${
                      wishFeedback.type === 'success'
                        ? 'border border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/60 dark:text-emerald-200'
                        : 'border border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-500/30 dark:bg-rose-950/60 dark:text-rose-200'
                    }`}
                  >
                    {wishFeedback.type === 'success' ? (
                      <Check className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                    )}
                    <span>{wishFeedback.text}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={savingWish}
                  className="btn-festive w-full sm:w-auto"
                >
                  {savingWish ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Guardando deseo...
                    </>
                  ) : (
                    <>
                      <Check className="h-4 w-4" />
                      Guardar mi deseo
                    </>
                  )}
                </button>
              </form>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
