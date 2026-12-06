import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Copy,
  KeyRound,
  Loader2,
  Lock,
  RefreshCw,
  Share2,
  ShieldAlert,
  X,
} from 'lucide-react';
import { api, ApiError } from '../api/client';
import { ConfettiBurst } from '../components/ConfettiBurst';
import { CountdownBadge } from '../components/CountdownBadge';
import { FamilyTreeSvg } from '../components/FamilyTreeSvg';
import { Marquee } from '../components/Marquee';
import { PageShell } from '../components/PageShell';
import type { TreeParticipant } from '../types';
import { formatBudgetRange } from '../../lib/format';

export function HomePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const stayOnTree = searchParams.get('arbol') === '1';
  const queryClient = useQueryClient();

  const [confirmPerson, setConfirmPerson] = useState<TreeParticipant | null>(null);
  const [recoverPerson, setRecoverPerson] = useState<TreeParticipant | null>(null);
  const [recoveryInput, setRecoveryInput] = useState('');
  const [recoverError, setRecoverError] = useState<string | null>(null);
  const [claimError, setClaimError] = useState<string | null>(null);

  // Modal de código de recuperación (se muestra UNA sola vez tras reclamar)
  const [issuedCodeModal, setIssuedCodeModal] = useState<{
    participantId: string;
    participantName: string;
    recoveryCode: string;
  } | null>(null);
  const [copiedField, setCopiedField] = useState<'code' | 'link' | null>(null);
  const [confetti, setConfetti] = useState(0);

  const treeQuery = useQuery({
    queryKey: ['tree'],
    queryFn: () => api.getTree(),
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });

  // Si el dispositivo ya tiene sesión activa, ir directo a /yo (salvo que esté viendo su código recién creado o venga con ?arbol=1)
  useEffect(() => {
    if (
      treeQuery.data?.sessionParticipantId &&
      !stayOnTree &&
      !issuedCodeModal
    ) {
      navigate('/yo', { replace: true });
    }
  }, [treeQuery.data?.sessionParticipantId, stayOnTree, issuedCodeModal, navigate]);

  const claimMutation = useMutation({
    mutationFn: (participantId: string) => api.claim(participantId),
    onSuccess: (res) => {
      setConfirmPerson(null);
      setClaimError(null);
      setConfetti((c) => c + 1);
      setIssuedCodeModal({
        participantId: res.participantId,
        participantName: res.participantName,
        recoveryCode: res.recoveryCode,
      });
      void queryClient.invalidateQueries({ queryKey: ['tree'] });
      void queryClient.invalidateQueries({ queryKey: ['me'] });
    },
    onError: (err) => {
      setClaimError(
        err instanceof ApiError ? err.message : 'No se pudo reclamar este nombre.',
      );
      void queryClient.invalidateQueries({ queryKey: ['tree'] });
    },
  });

  const recoverMutation = useMutation({
    mutationFn: ({ participantId, code }: { participantId: string; code: string }) =>
      api.recover(participantId, code),
    onSuccess: async () => {
      setRecoverPerson(null);
      setRecoveryInput('');
      setRecoverError(null);
      await queryClient.invalidateQueries({ queryKey: ['me'] });
      await queryClient.invalidateQueries({ queryKey: ['tree'] });
      navigate('/yo');
    },
    onError: (err) => {
      setRecoverError(
        err instanceof ApiError ? err.message : 'No se pudo validar el código.',
      );
    },
  });

  const handleConfirmClaim = () => {
    if (!confirmPerson || claimMutation.isPending) return;
    claimMutation.mutate(confirmPerson.id);
  };

  const handleRecoverSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!recoverPerson || recoverMutation.isPending) return;
    setRecoverError(null);
    recoverMutation.mutate({
      participantId: recoverPerson.id,
      code: recoveryInput,
    });
  };

  const getRecoveryPersonalUrl = (participantId: string, code: string) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return `${origin}/r/${participantId}#${code}`;
  };

  const copyText = async (text: string, field: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      window.setTimeout(() => {
        setCopiedField((cur) => (cur === field ? null : cur));
      }, 2200);
    } catch {
      // ignore clipboard errors
    }
  };

  const shareRecoveryDetails = async () => {
    if (!issuedCodeModal) return;
    const link = getRecoveryPersonalUrl(
      issuedCodeModal.participantId,
      issuedCodeModal.recoveryCode,
    );
    const message = `🎄 Christmas Mystery — Mi código privado de recuperación (${issuedCodeModal.participantName}): ${issuedCodeModal.recoveryCode}\nEnlace directo: ${link}`;

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: 'Mi código Christmas Mystery',
          text: message,
        });
        return;
      } catch {
        // fallback a WhatsApp si el usuario cancela o no está disponible
      }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
  };

  const data = treeQuery.data;
  const claimedCount = data ? data.participants.filter((p) => p.claimed).length : 0;
  const totalCount = data?.participants.length ?? 0;

  return (
    <PageShell
      subtitle="árbol familiar"
      actions={
        <div className="flex items-center gap-2">
          {data?.sessionParticipantId && (
            <Link to="/yo" className="btn btn-tomato btn-sm">
              Mi sobre
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          )}
          <Link to="/admin" className="btn btn-card btn-sm hidden sm:inline-flex">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            Admin
          </Link>
        </div>
      }
    >
      <ConfettiBurst trigger={confetti} />

      <main className="pb-20">
        {/* Hero */}
        <section className="mx-auto max-w-4xl px-4 pb-6 pt-4 sm:px-6 sm:pt-8">
          <p className="label animate-rise text-tomato">
            Enlace familiar único · Navidad sin spoilers
          </p>
          <h1 className="mt-2 animate-rise font-display text-5xl font-extrabold leading-[0.92] tracking-tight [animation-delay:70ms] sm:text-6xl">
            Elige tu <span className="mark">nombre</span>
          </h1>
          <p className="mt-4 max-w-2xl animate-rise text-base font-medium leading-relaxed text-ink/80 [animation-delay:140ms] sm:text-lg">
            Busca tu familia abajo, toca tu nombre y confírmalo. Quedará bloqueado con candado solo
            para ti y recibirás tu código secreto de recuperación.
          </p>

          {data && (
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <CountdownBadge
                eventDate={data.settings.eventDate}
                eventLabel={data.settings.eventLabel}
              />
              <span className="inline-flex -rotate-1 items-center gap-2 rounded-xl border-2 border-ink bg-mustard px-3.5 py-1.5 font-mono text-xs font-bold uppercase text-coal shadow-brut-sm">
                Presupuesto:{' '}
                {formatBudgetRange(
                  data.settings.budgetMin,
                  data.settings.budgetMax,
                  data.settings.currency,
                )}
              </span>
              <span className="inline-flex rotate-1 items-center gap-2 rounded-xl border-2 border-ink bg-card px-3.5 py-1.5 font-mono text-xs font-bold uppercase text-ink shadow-brut-sm">
                {claimedCount} de {totalCount} ya eligieron su nombre
              </span>
            </div>
          )}
        </section>

        <div className="my-4 overflow-x-clip py-2">
          <Marquee
            className="-rotate-[0.6deg] scale-[1.02] border-y-2 border-ink bg-[#2F855A] py-2 text-white"
            items={[
              'Christmas Mystery',
              'Un solo enlace familiar',
              'Toca tu nombre',
              'Guarda tu código',
              'Cero spoilers',
            ]}
          />
        </div>

        {/* Árbol genealógico interactivo */}
        <section className="mx-auto max-w-4xl px-4 pt-6 sm:px-6" aria-label="Árbol genealógico">
          {treeQuery.isLoading ? (
            <div className="card-brut p-10 text-center">
              <Loader2 className="mx-auto h-7 w-7 animate-spin text-tomato" aria-hidden="true" />
              <p className="mt-3 font-display text-2xl font-extrabold">
                Cargando el árbol familiar...
              </p>
            </div>
          ) : treeQuery.isError || !data ? (
            <div role="alert" className="card-brut bg-bubble p-8 text-center text-coal">
              <h2 className="text-3xl font-extrabold">No pudimos cargar el árbol</h2>
              <p className="mt-2 text-sm font-semibold">
                {treeQuery.error instanceof Error
                  ? treeQuery.error.message
                  : 'Revisa tu conexión e intenta de nuevo.'}
              </p>
              <button
                type="button"
                onClick={() => void treeQuery.refetch()}
                className="btn btn-card mt-5"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Reintentar
              </button>
            </div>
          ) : data.participants.length === 0 ? (
            <div className="card-brut p-8 text-center">
              <p className="text-xl font-extrabold">Aún no hay integrantes cargados.</p>
              <p className="mt-2 text-sm text-ink/70">
                El organizador puede cargar la familia desde el panel de administración.
              </p>
              <Link to="/admin" className="btn btn-tomato mt-5">
                Ir a administración
              </Link>
            </div>
          ) : (
            <FamilyTreeSvg
              participants={data.participants}
              relationships={data.relationships}
              couples={data.couples}
              currentSessionParticipantId={data.sessionParticipantId}
              onSelectAvailable={(person) => {
                setClaimError(null);
                setConfirmPerson(person);
              }}
              onSelectClaimed={(person) => {
                setRecoverError(null);
                setRecoveryInput('');
                setRecoverPerson(person);
              }}
              onGoToMine={() => navigate('/yo')}
            />
          )}

          <div className="mt-10 flex justify-center sm:hidden">
            <Link to="/admin" className="btn btn-card btn-sm">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              Panel del organizador
            </Link>
          </div>
        </section>
      </main>

      {/* MODAL 1: Confirmar identidad libre */}
      {confirmPerson && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-coal/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="claim-confirm-title"
        >
          <div className="card-brut relative w-full max-w-md animate-pop bg-mustard p-6 pt-8 text-coal shadow-brut-xl">
            <span className="tape left-1/2 -ml-10 -top-3 -rotate-2 bg-card/90" />
            <button
              type="button"
              onClick={() => setConfirmPerson(null)}
              disabled={claimMutation.isPending}
              aria-label="Cerrar"
              className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-lg border-2 border-ink bg-card text-ink"
            >
              <X className="h-4 w-4" />
            </button>

            <p className="label text-coal/75">Confirmación de identidad</p>
            <h2 id="claim-confirm-title" className="mt-1 text-3xl font-extrabold leading-tight">
              ¿Eres {confirmPerson.name}?
            </h2>
            <p className="mt-3 text-sm font-semibold leading-relaxed">
              Una vez confirmado no podrás cambiarlo: <strong>{confirmPerson.name}</strong> quedará
              bloqueado con candado para toda la familia y vinculado a este navegador.
            </p>

            {claimError && (
              <div
                role="alert"
                className="mt-4 flex items-center gap-2 rounded-xl border-2 border-ink bg-bubble px-3.5 py-2.5 text-xs font-bold text-coal"
              >
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{claimError}</span>
              </div>
            )}

            <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setConfirmPerson(null)}
                disabled={claimMutation.isPending}
                className="btn btn-card"
              >
                No, volver
              </button>
              <button
                type="button"
                onClick={handleConfirmClaim}
                disabled={claimMutation.isPending}
                className="btn btn-tomato"
              >
                {claimMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Bloqueando...
                  </>
                ) : (
                  `Sí, soy ${confirmPerson.name}`
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Código de recuperación mostrado UNA SOLA VEZ */}
      {issuedCodeModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-coal/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="recovery-once-title"
        >
          <div className="card-brut relative w-full max-w-md animate-pop bg-card p-6 pt-8 text-ink shadow-brut-xl">
            <span className="tape left-1/2 -ml-10 -top-3 rotate-2" />

            <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-ink bg-mint px-3 py-1 font-mono text-[11px] font-bold uppercase text-coal">
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              ¡Identidad confirmada, {issuedCodeModal.participantName}!
            </div>

            <h2 id="recovery-once-title" className="mt-3 text-3xl font-extrabold leading-tight">
              Guarda tu código secreto
            </h2>

            <div className="mt-3 flex items-start gap-2.5 rounded-xl border-2 border-ink bg-mustard/80 p-3 text-xs font-bold text-coal">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Este código se muestra <strong>UNA sola vez</strong>. Guárdalo en tus notas o
                envíatelo a tu propio WhatsApp por si abres otro navegador o cambias de teléfono.
              </span>
            </div>

            {/* Código en bloques grandes */}
            <div className="mt-4 flex justify-center gap-1.5 sm:gap-2">
              {issuedCodeModal.recoveryCode.split('').map((char, idx) => (
                <span
                  key={`${char}-${idx}`}
                  className="flex h-12 w-10 items-center justify-center rounded-xl border-2 border-ink bg-paper font-mono text-2xl font-bold shadow-brut-sm sm:h-14 sm:w-12 sm:text-3xl"
                >
                  {char}
                </span>
              ))}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => void copyText(issuedCodeModal.recoveryCode, 'code')}
                className={`btn btn-sm ${copiedField === 'code' ? 'btn-mint' : 'btn-card'}`}
              >
                {copiedField === 'code' ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    Código copiado
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Copiar código
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => void shareRecoveryDetails()}
                className="btn btn-sm btn-mustard"
              >
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                Compartir / Guardar
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                void copyText(
                  getRecoveryPersonalUrl(
                    issuedCodeModal.participantId,
                    issuedCodeModal.recoveryCode,
                  ),
                  'link',
                )
              }
              className="mt-2.5 w-full rounded-xl border-2 border-dashed border-ink/50 px-3 py-2 font-mono text-[11px] font-bold text-ink/80 transition hover:border-ink hover:bg-mustard/20"
            >
              {copiedField === 'link'
                ? '✓ Enlace personal de recuperación copiado'
                : 'Copiar enlace personal (/r/...#CÓDIGO)'}
            </button>

            <button
              type="button"
              onClick={() => {
                setIssuedCodeModal(null);
                navigate('/yo');
              }}
              className="btn btn-tomato mt-5 w-full text-base"
            >
              Ya lo guardé · Ir a mi sobre
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* MODAL 3: Recuperar identidad con código */}
      {recoverPerson && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-coal/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="recover-modal-title"
        >
          <div className="card-brut relative w-full max-w-md animate-pop bg-card p-6 pt-8 text-ink shadow-brut-xl">
            <span className="tape left-1/2 -ml-10 -top-3 -rotate-2" />
            <button
              type="button"
              onClick={() => setRecoverPerson(null)}
              disabled={recoverMutation.isPending}
              aria-label="Cerrar"
              className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-lg border-2 border-ink bg-card text-ink"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-ink bg-mustard px-3 py-0.5 font-mono text-[10px] font-bold uppercase text-coal">
              <KeyRound className="h-3 w-3" aria-hidden="true" />
              Recuperar acceso
            </div>

            <h2 id="recover-modal-title" className="mt-3 text-3xl font-extrabold leading-tight">
              Hola, {recoverPerson.name}
            </h2>
            <p className="mt-2 text-sm font-medium text-ink/75">
              Ingresa tu código secreto de 6 caracteres para abrir tu sesión en este navegador. (Si
              lo perdiste, pídele al organizador que regenere uno nuevo).
            </p>

            <form onSubmit={handleRecoverSubmit} className="mt-5 space-y-4">
              <div>
                <label htmlFor="recover-code-input" className="label">
                  Código de recuperación (6 letras/números)
                </label>
                <input
                  id="recover-code-input"
                  type="text"
                  required
                  maxLength={10}
                  autoCapitalize="characters"
                  autoComplete="off"
                  spellCheck={false}
                  value={recoveryInput}
                  onChange={(e) => setRecoveryInput(e.target.value.toUpperCase())}
                  placeholder="EJ: 7K9M3P"
                  className="field mt-1.5 text-center font-mono text-2xl font-bold uppercase tracking-[0.25em]"
                />
              </div>

              {recoverError && (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-xl border-2 border-ink bg-bubble px-3.5 py-2.5 text-xs font-bold text-coal"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{recoverError}</span>
                </div>
              )}

              <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setRecoverPerson(null)}
                  disabled={recoverMutation.isPending}
                  className="btn btn-card"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={recoverMutation.isPending || recoveryInput.trim().length < 6}
                  className="btn btn-cobalt"
                >
                  {recoverMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Verificando...
                    </>
                  ) : (
                    'Entrar a mi sobre'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </PageShell>
  );
}
