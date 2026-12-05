import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import {
  AlertCircle,
  Check,
  Clock,
  Coins,
  Gift,
  Heart,
  Loader2,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { api, ApiError } from '../api/client.ts';
import { ThemeToggle } from '../components/ThemeToggle.tsx';
import type { MeResponse } from '../types.ts';
import { formatBudgetRange, formatDateTimeEs } from '../../lib/format.ts';
import { MAX_WISH_LENGTH } from '../../lib/validation.ts';

export function ParticipantPage() {
  const { token } = useParams<{ token: string }>();

  const [data, setData] = useState<MeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
        text: 'Tu regalo deseado se guardó correctamente.',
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

  return (
    <div className="min-h-screen bg-gradient-to-b from-rose-50/70 via-slate-50 to-slate-50 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900">
      <header className="mx-auto flex max-w-xl items-center justify-between px-4 py-5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-rose-600 text-white shadow-md shadow-rose-600/20">
            <Gift className="h-5 w-5" />
          </span>
          <div>
            <p className="text-base font-bold leading-tight text-slate-900 dark:text-white">
              Amigo Secreto
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Enlace personal y privado</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadProfile()}
            disabled={loading}
            aria-label="Actualizar información"
            title="Actualizar"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-xl px-4 pb-16 pt-2">
        {loading ? (
          <div className="flex flex-col items-center justify-center rounded-3xl border border-slate-200 bg-white p-12 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <Loader2 className="h-8 w-8 animate-spin text-rose-600" />
            <p className="mt-3 text-sm font-medium text-slate-600 dark:text-slate-300">
              Cargando tu tarjeta personal...
            </p>
          </div>
        ) : error || !data ? (
          <div
            role="alert"
            className="rounded-3xl border border-rose-200 bg-white p-6 text-center shadow-sm sm:p-8 dark:border-rose-900/60 dark:bg-slate-900"
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-400">
              <AlertCircle className="h-6 w-6" />
            </div>
            <h1 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
              No pudimos abrir tu enlace
            </h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              {error ?? 'Enlace no válido.'}
            </p>
            <button
              type="button"
              onClick={() => void loadProfile()}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-700"
            >
              <RefreshCw className="h-4 w-4" />
              Reintentar
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Saludo */}
            <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                ¡Bienvenido/a!
              </p>
              <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
                ¡Hola, {data.name}!
              </h1>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                Guarda este enlace: es solo para ti. Aquí puedes indicar qué regalo te gustaría
                recibir y consultar quién es tu amigo secreto.
              </p>
            </section>

            {/* Tarjeta: Tu amigo secreto */}
            <section
              aria-labelledby="secret-friend-heading"
              className="overflow-hidden rounded-3xl border border-rose-200/80 bg-white shadow-sm dark:border-rose-900/50 dark:bg-slate-900"
            >
              <div className="bg-gradient-to-r from-rose-600 to-pink-600 px-6 py-4 text-white">
                <div className="flex items-center justify-between gap-2">
                  <h2 id="secret-friend-heading" className="flex items-center gap-2 text-base font-bold">
                    <Sparkles className="h-5 w-5" />
                    Tu amigo secreto
                  </h2>
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-medium backdrop-blur-sm">
                    <Coins className="h-3.5 w-3.5" />
                    {formatBudgetRange(data.budgetMin, data.budgetMax, data.currency)}
                  </span>
                </div>
              </div>

              <div className="p-6">
                {data.drawn && data.recipient ? (
                  <div className="space-y-4">
                    <div className="rounded-2xl bg-rose-50/80 p-5 text-center dark:bg-rose-950/30">
                      <p className="text-xs font-medium uppercase tracking-wider text-rose-700 dark:text-rose-300">
                        Te tocó regalarle a
                      </p>
                      <p className="mt-1.5 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                        {data.recipient.name}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/50">
                      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        <Heart className="h-3.5 w-3.5 text-rose-500" />
                        Regalo que desea {data.recipient.name}
                      </p>
                      {data.recipient.wish ? (
                        <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-800 dark:text-slate-100">
                          {data.recipient.wish}
                        </p>
                      ) : (
                        <p className="mt-2 text-sm italic text-slate-500 dark:text-slate-400">
                          Aún no lo ha indicado
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>
                        Presupuesto acordado:{' '}
                        <strong className="text-slate-700 dark:text-slate-200">
                          {formatBudgetRange(data.budgetMin, data.budgetMax, data.currency)}
                        </strong>
                      </span>
                      {data.drawnAt && <span>Sorteo: {formatDateTimeEs(data.drawnAt)}</span>}
                    </div>
                  </div>
                ) : (
                  <div className="py-4 text-center">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-400">
                      <Clock className="h-6 w-6" />
                    </div>
                    <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
                      El sorteo aún no se ha realizado
                    </h3>
                    <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                      Cuando el organizador ejecute el sorteo, vuelve a abrir este mismo enlace para
                      descubrir a tu amigo secreto. Mientras tanto, ¡ya puedes anotar tu regalo
                      deseado abajo!
                    </p>
                    <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      <Coins className="h-3.5 w-3.5 text-rose-500" />
                      Presupuesto: {formatBudgetRange(data.budgetMin, data.budgetMax, data.currency)}
                    </p>
                  </div>
                )}
              </div>
            </section>

            {/* Tarjeta: Mi regalo deseado */}
            <section
              aria-labelledby="my-wish-heading"
              className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <h2
                id="my-wish-heading"
                className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white"
              >
                <Gift className="h-5 w-5 text-rose-600 dark:text-rose-400" />
                Mi regalo deseado
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                Dale ideas a tu amigo secreto (tallas, colores, gustos o sugerencias dentro del
                presupuesto). Puedes actualizarlo cuando quieras.
              </p>

              <form onSubmit={handleSaveWish} className="mt-4 space-y-3">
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
                    placeholder="Ej. Una taza térmica, libros de ciencia ficción, chocolates oscuros o medias divertidas..."
                    className="w-full resize-none rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-rose-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-800"
                  />
                  <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>Máximo {MAX_WISH_LENGTH} caracteres</span>
                    <span
                      className={
                        wish.length >= MAX_WISH_LENGTH
                          ? 'font-semibold text-amber-600 dark:text-amber-400'
                          : ''
                      }
                    >
                      {wish.length} / {MAX_WISH_LENGTH}
                    </span>
                  </div>
                </div>

                {wishFeedback && (
                  <div
                    role="status"
                    className={`flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm ${
                      wishFeedback.type === 'success'
                        ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'bg-rose-50 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                    }`}
                  >
                    {wishFeedback.type === 'success' ? (
                      <Check className="h-4 w-4 shrink-0" />
                    ) : (
                      <AlertCircle className="h-4 w-4 shrink-0" />
                    )}
                    <span>{wishFeedback.text}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={savingWish}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-rose-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-60 sm:w-auto"
                >
                  {savingWish ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Guardando...
                    </>
                  ) : (
                    <>
                      <Check className="h-4 w-4" />
                      Guardar deseo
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
