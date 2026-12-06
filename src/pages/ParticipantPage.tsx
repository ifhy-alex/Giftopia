import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Camera,
  Check,
  Clock,
  EyeOff,
  Loader2,
  LogOut,
  RefreshCw,
  Sparkles,
  Trash2,
  Trees,
  X,
  ZoomIn,
} from 'lucide-react';
import { api, ApiError } from '../api/client';
import { ConfettiBurst } from '../components/ConfettiBurst';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { CountdownBadge } from '../components/CountdownBadge';
import { LinkifiedText } from '../components/LinkifiedText';
import { PageShell } from '../components/PageShell';
import { SecretEnvelope } from '../components/SecretEnvelope';
import { VerticalNameReel } from '../components/VerticalNameReel';
import type { MeResponse, WishImage } from '../types';
import { compressGiftImage } from '../utils/compress-image';
import {
  formatBudgetRange,
  formatDateTimeEs,
  formatRelativeAgoEs,
} from '../../lib/format';
import { MAX_WISH_LENGTH } from '../../lib/validation';

const MAX_IMAGES = 3;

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
  uploadingImage?: boolean;
  deletingImageName?: string | null;
  onUploadImage?: (file: File) => void;
  onDeleteImage?: (fileName: string) => void;
  onSwitchDeviceUser?: () => void;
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

function PolaroidGrid({
  images,
  onZoom,
  onDelete,
  deletingName,
}: {
  images: WishImage[];
  onZoom: (url: string) => void;
  onDelete?: (fileName: string) => void;
  deletingName?: string | null;
}) {
  if (images.length === 0) return null;

  return (
    <div className="mt-4 grid grid-cols-3 gap-3">
      {images.map((img, idx) => {
        const isDeleting = deletingName === img.fileName;
        return (
          <div
            key={img.fileName}
            className={`group relative rounded-xl border-2 border-coal bg-[#FFFBF1] p-1.5 pb-3 shadow-[3px_3px_0_0_#1B1A17] transition hover:-translate-y-0.5 ${
              idx % 2 === 0 ? '-rotate-1' : 'rotate-1'
            }`}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onZoom(img.url);
              }}
              aria-label={`Ver foto ${idx + 1} en grande`}
              className="relative block aspect-square w-full overflow-hidden rounded-lg border border-coal/20 bg-stone-100"
            >
              <img
                src={img.url}
                alt={`Referencia de regalo ${idx + 1}`}
                loading="lazy"
                className="h-full w-full object-cover transition duration-200 group-hover:scale-105"
              />
              <span className="pointer-events-none absolute bottom-1 right-1 flex h-6 w-6 items-center justify-center rounded-full bg-coal/75 text-white opacity-90">
                <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </button>

            {onDelete && (
              <button
                type="button"
                disabled={Boolean(deletingName)}
                onClick={() => onDelete(img.fileName)}
                aria-label="Borrar esta foto"
                className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full border-2 border-coal bg-tomato text-white shadow-[2px_2px_0_0_#1B1A17] transition hover:scale-110 disabled:opacity-50"
              >
                {isDeleting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function ParticipantView({
  data,
  wish,
  onWishChange,
  onSaveWish,
  saving,
  feedback,
  uploadingImage = false,
  deletingImageName = null,
  onUploadImage,
  onDeleteImage,
  onSwitchDeviceUser,
  recipientWishChanged = false,
  onAcknowledgeRecipientWish,
  lastUpdatedAtMs,
  refreshing = false,
  onManualRefresh,
}: ParticipantViewProps) {
  const [revealed, setRevealed] = useState(false);
  const [reelSettled, setReelSettled] = useState(false);
  const [confetti, setConfetti] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 5_000);
    return () => window.clearInterval(timer);
  }, []);

  const recipient = data.drawn ? data.recipient : null;
  const budget = formatBudgetRange(data.budgetMin, data.budgetMax, data.currency);
  const progress = Math.min(100, Math.round((wish.length / MAX_WISH_LENGTH) * 100));

  const handleOpen = () => {
    setReelSettled(false);
    setRevealed(true);
  };

  const handleReelSettled = () => {
    setReelSettled(true);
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

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file && onUploadImage) {
      onUploadImage(file);
    }
  };

  const recipientHasAnyWish = Boolean(
    recipient && (recipient.wish || recipient.wishImages.length > 0),
  );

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

      {/* Saludo y fecha del intercambio */}
      <section className="animate-rise">
        <p className="label text-tomato">Tu rincón privado en Christmas Mystery</p>
        <h1 className="mt-2 text-5xl font-extrabold leading-[0.94] tracking-tight sm:text-6xl">
          Hola, <span className="mark break-words">{data.name}</span>
        </h1>
        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          <CountdownBadge eventDate={data.eventDate} eventLabel={data.eventLabel} />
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
            <p className="label text-ink/60">
              {revealed && !reelSettled ? 'girando posibles...' : 'tu amigo secreto es'}
            </p>
            <VerticalNameReel
              winner={recipient?.name ?? '???'}
              candidates={data.possibleRecipients}
              active={revealed}
              onSettled={handleReelSettled}
            />
            {reelSettled && (
              <span className="mt-2 inline-block animate-stamp rounded-md border-[3px] border-tomato px-2 py-0.5 font-display text-xs font-extrabold uppercase tracking-widest text-tomato">
                secreto
              </span>
            )}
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
              segundos. Mientras tanto, anota tu regalo deseado y sube fotos de referencia abajo.
            </p>
          </div>
        )}

        {recipient && revealed && reelSettled && (
          <div className="animate-rise">
            <div
              onClick={onAcknowledgeRecipientWish}
              className={`relative mx-auto mt-10 max-w-md -rotate-1 border-2 border-coal p-5 pt-6 text-coal shadow-[4px_4px_0_0_#1B1A17] transition-colors ${
                recipientWishChanged ? 'bg-mint ring-4 ring-tomato/50' : 'bg-mustard'
              }`}
            >
              <span className="tape left-1/2 -ml-10 -top-3 rotate-2 bg-card/90" />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="label text-coal/75">regalo que desea {recipient.name}</p>
                {recipientWishChanged && (
                  <span className="animate-pop inline-flex items-center gap-1 rounded-full border-2 border-coal bg-tomato px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-white shadow-[2px_2px_0_0_#1B1A17]">
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    Actualizado
                  </span>
                )}
              </div>

              {recipientHasAnyWish ? (
                <>
                  {recipient.wish && (
                    <LinkifiedText
                      text={`“${recipient.wish}”`}
                      className="mt-2 font-hand text-3xl font-bold leading-[1.12]"
                    />
                  )}
                  <PolaroidGrid
                    images={recipient.wishImages}
                    onZoom={(url) => setLightboxUrl(url)}
                  />
                </>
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
                onClick={() => {
                  setRevealed(false);
                  setReelSettled(false);
                }}
                className="btn btn-card btn-sm"
              >
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                Cerrar el sobre
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Mi regalo deseado + Subida de fotos */}
      <section
        className="card-brut relative mt-16 p-5 pt-7 sm:p-7 sm:pt-8"
        aria-labelledby="wish-title"
      >
        <span className="tape left-8 -top-3 -rotate-3" />
        <h2
          id="wish-title"
          className="text-3xl font-extrabold leading-none tracking-tight sm:text-4xl"
        >
          Mi regalo deseado
        </h2>
        <p className="mt-2 text-sm font-medium text-ink/70">
          Escribe tus ideas, tallas o pega links de tiendas (se vuelven clicables solos). También
          puedes subir hasta {MAX_IMAGES} fotos de referencia.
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
            placeholder="Ej. Me encantan las novelas de misterio, café en grano, camisetas talla M o este link https://..."
            className="field lined resize-none font-hand text-2xl font-semibold !leading-8"
          />

          <div className="mt-2.5 flex items-center gap-3">
            <div className="h-2.5 flex-1 overflow-hidden rounded-full border-2 border-ink bg-card">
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

          {/* Galería de fotos de referencia */}
          {onUploadImage && (
            <div className="mt-5 rounded-2xl border-2 border-dashed border-ink/35 bg-paper/50 p-4 dark:bg-black/20">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-display text-base font-extrabold">
                    Fotos de referencia ({data.wishImages.length}/{MAX_IMAGES})
                  </p>
                  <p className="text-xs font-medium text-ink/65">
                    Solo tu amigo secreto podrá verlas.
                  </p>
                </div>

                {data.wishImages.length < MAX_IMAGES && (
                  <>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={uploadingImage}
                      onClick={() => fileInputRef.current?.click()}
                      className="btn btn-mustard btn-sm"
                    >
                      {uploadingImage ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          Subiendo foto...
                        </>
                      ) : (
                        <>
                          <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                          Agregar foto
                        </>
                      )}
                    </button>
                  </>
                )}
              </div>

              <PolaroidGrid
                images={data.wishImages}
                onZoom={(url) => setLightboxUrl(url)}
                onDelete={onDeleteImage}
                deletingName={deletingImageName}
              />
            </div>
          )}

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

      {/* Opción discreta para teléfonos compartidos en casa */}
      {onSwitchDeviceUser && (
        <div className="mt-10 text-center">
          <button
            type="button"
            onClick={onSwitchDeviceUser}
            className="inline-flex items-center gap-1.5 font-mono text-xs font-bold uppercase text-ink/55 underline decoration-dashed underline-offset-4 transition hover:text-tomato"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            ¿Compartes este celular en casa? Cambiar de persona
          </button>
        </div>
      )}

      {/* Visor a pantalla completa (Lightbox) */}
      {lightboxUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Foto de regalo ampliada"
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-coal/85 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[88vh] max-w-lg animate-pop rounded-2xl border-2 border-coal bg-[#FFFBF1] p-3 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setLightboxUrl(null)}
              aria-label="Cerrar foto"
              className="absolute -right-3 -top-3 flex h-9 w-9 items-center justify-center rounded-full border-2 border-coal bg-tomato text-white shadow-brut-sm"
            >
              <X className="h-4 w-4" />
            </button>
            <img
              src={lightboxUrl}
              alt="Referencia de regalo ampliada"
              className="max-h-[80vh] w-auto rounded-xl object-contain"
            />
          </div>
        </div>
      )}
    </main>
  );
}

export function ParticipantPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [wishDraft, setWishDraft] = useState('');
  const [wishDirty, setWishDirty] = useState(false);
  const [feedback, setFeedback] = useState<WishFeedback | null>(null);
  const [recipientWishChanged, setRecipientWishChanged] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [deletingImageName, setDeletingImageName] = useState<string | null>(null);
  const [confirmSwitchOpen, setConfirmSwitchOpen] = useState(false);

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

  useEffect(() => {
    if (meQuery.error instanceof ApiError && meQuery.error.status === 401) {
      navigate('/', { replace: true });
    }
  }, [meQuery.error, navigate]);

  useEffect(() => {
    if (meQuery.data && !wishDirty) {
      setWishDraft(meQuery.data.wish);
    }
  }, [meQuery.data, wishDirty]);

  // Detectar si el deseo o las fotos del amigo secreto cambiaron desde la última consulta
  useEffect(() => {
    const me = meQuery.data;
    if (!me?.recipient) {
      prevRecipientSignature.current = null;
      return;
    }

    const storageKey = `cm-seen-wish-${me.id}`;
    const imgSig = me.recipient.wishImages.map((i) => i.fileName).join(',');
    const currentSignature = `${me.recipient.wish ?? ''}::${imgSig}::${me.recipient.wishUpdatedAt ?? ''}`;
    const hasContent = Boolean(me.recipient.wish || me.recipient.wishImages.length > 0);

    if (prevRecipientSignature.current === null) {
      try {
        const storedSig = localStorage.getItem(storageKey);
        if (storedSig !== null && storedSig !== currentSignature && hasContent) {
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

  const handleUploadImage = async (file: File) => {
    setUploadingImage(true);
    setFeedback(null);
    try {
      const dataUrl = await compressGiftImage(file);
      await api.uploadWishImage(dataUrl);
      await queryClient.invalidateQueries({ queryKey: ['me'] });
      setFeedback({
        type: 'success',
        text: '¡Foto agregada! Tu amigo secreto ya puede verla como referencia.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'No se pudo subir la foto.',
      });
    } finally {
      setUploadingImage(false);
    }
  };

  const handleDeleteImage = async (fileName: string) => {
    setDeletingImageName(fileName);
    setFeedback(null);
    try {
      await api.deleteWishImage(fileName);
      await queryClient.invalidateQueries({ queryKey: ['me'] });
      setFeedback({ type: 'success', text: 'Foto eliminada.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'No se pudo borrar la foto.',
      });
    } finally {
      setDeletingImageName(null);
    }
  };

  const handleSwitchUserConfirm = async () => {
    setConfirmSwitchOpen(false);
    try {
      await api.logoutMe();
    } finally {
      queryClient.removeQueries({ queryKey: ['me'] });
      await queryClient.invalidateQueries({ queryKey: ['tree'] });
      navigate('/?arbol=1', { replace: true });
    }
  };

  return (
    <PageShell
      subtitle="mi amigo secreto"
      actions={
        <Link to="/?arbol=1" className="btn btn-card btn-sm">
          <Trees className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Familias</span>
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
                Ir al inicio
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
          uploadingImage={uploadingImage}
          deletingImageName={deletingImageName}
          onUploadImage={(file) => void handleUploadImage(file)}
          onDeleteImage={(fileName) => void handleDeleteImage(fileName)}
          onSwitchDeviceUser={() => setConfirmSwitchOpen(true)}
          recipientWishChanged={recipientWishChanged}
          onAcknowledgeRecipientWish={() => setRecipientWishChanged(false)}
          lastUpdatedAtMs={meQuery.dataUpdatedAt}
          refreshing={meQuery.isFetching}
          onManualRefresh={() => void meQuery.refetch()}
        />
      )}

      <ConfirmDialog
        open={confirmSwitchOpen}
        title="¿Cambiar de persona en este celular?"
        description="Asegúrate de tener guardado tu código secreto de 6 letras para poder volver a entrar después. (Tu nombre seguirá protegido con candado)."
        confirmLabel="Sí, cambiar de persona"
        onConfirm={() => void handleSwitchUserConfirm()}
        onCancel={() => setConfirmSwitchOpen(false)}
      />
    </PageShell>
  );
}
