import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  ArrowRight,
  Ban,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  EyeOff,
  Link2,
  Loader2,
  Lock,
  LogOut,
  MessageCircle,
  Plus,
  Search,
  Shuffle,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { api, ApiError } from '../api/client';
import { AmbientBackdrop } from '../components/AmbientBackdrop';
import { BrandMark } from '../components/BrandMark';
import { ConfettiBurst } from '../components/ConfettiBurst';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ThemeToggle } from '../components/ThemeToggle';
import type { AdminState } from '../types';
import { formatBudgetRange, formatDateTimeEs } from '../../lib/format';

interface DisplayExclusion {
  key: string;
  giverId: string;
  receiverId: string;
  giverName: string;
  receiverName: string;
  bidirectional: boolean;
}

interface PendingConfirm {
  title: string;
  description: string;
  confirmLabel: string;
  danger?: boolean;
  action: () => Promise<void>;
}

const AVATAR_GRADIENTS = [
  'from-rose-500 to-pink-600',
  'from-amber-500 to-orange-600',
  'from-emerald-500 to-teal-600',
  'from-violet-500 to-purple-600',
  'from-sky-500 to-indigo-600',
];

function getAvatarGradient(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return AVATAR_GRADIENTS[hash % AVATAR_GRADIENTS.length] ?? AVATAR_GRADIENTS[0]!;
}

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function AdminPage() {
  const [authStatus, setAuthStatus] = useState<'checking' | 'unauthenticated' | 'authenticated'>(
    'checking',
  );
  const [state, setState] = useState<AdminState | null>(null);
  const [confettiTrigger, setConfettiTrigger] = useState(0);

  // Login form
  const [password, setPassword] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Global feedback banner
  const [banner, setBanner] = useState<{
    type: 'success' | 'error' | 'warning';
    text: string;
  } | null>(null);

  // Participants form
  const [newNames, setNewNames] = useState('');
  const [addingParticipants, setAddingParticipants] = useState(false);

  // Exclusions form
  const [exclusionMode, setExclusionMode] = useState<'pair' | 'group'>('pair');
  const [giverId, setGiverId] = useState('');
  const [receiverId, setReceiverId] = useState('');
  const [bidirectional, setBidirectional] = useState(true);
  const [groupSelectedIds, setGroupSelectedIds] = useState<string[]>([]);
  const [savingExclusion, setSavingExclusion] = useState(false);

  // Settings form
  const [budgetMin, setBudgetMin] = useState('10000');
  const [budgetMax, setBudgetMax] = useState('15000');
  const [savingSettings, setSavingSettings] = useState(false);

  // Draw state
  const [runningDraw, setRunningDraw] = useState(false);

  // Links search & copy feedback
  const [linkSearch, setLinkSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Confirmation modal
  const [confirmState, setConfirmState] = useState<PendingConfirm | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const loadAdminState = useCallback(async () => {
    try {
      const data = await api.getAdminState();
      setState(data);
      setBudgetMin(String(data.settings.budgetMin));
      setBudgetMax(String(data.settings.budgetMax));
      setAuthStatus('authenticated');
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setAuthStatus('unauthenticated');
        setState(null);
      } else {
        const msg = err instanceof ApiError ? err.message : 'No se pudo conectar con el servidor.';
        setAuthStatus((prev) => {
          if (prev === 'checking') {
            setLoginError(msg);
            return 'unauthenticated';
          }
          return prev;
        });
        setBanner({ type: 'error', text: msg });
      }
    }
  }, []);

  useEffect(() => {
    void loadAdminState();
  }, [loadAdminState]);

  const participantById = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of state?.participants ?? []) {
      map.set(p.id, p.name);
    }
    return map;
  }, [state?.participants]);

  const displayExclusions = useMemo<DisplayExclusion[]>(() => {
    if (!state) return [];
    const directedSet = new Set(state.exclusions.map((e) => `${e.giverId}=>${e.receiverId}`));
    const handled = new Set<string>();
    const list: DisplayExclusion[] = [];

    for (const ex of state.exclusions) {
      const forwardKey = `${ex.giverId}=>${ex.receiverId}`;
      const reverseKey = `${ex.receiverId}=>${ex.giverId}`;
      if (handled.has(forwardKey)) continue;

      const isBidirectional = directedSet.has(reverseKey);
      handled.add(forwardKey);
      if (isBidirectional) {
        handled.add(reverseKey);
      }

      const gName = participantById.get(ex.giverId) ?? '?';
      const rName = participantById.get(ex.receiverId) ?? '?';

      if (isBidirectional && gName.localeCompare(rName, 'es') > 0) {
        list.push({
          key: reverseKey,
          giverId: ex.receiverId,
          receiverId: ex.giverId,
          giverName: rName,
          receiverName: gName,
          bidirectional: true,
        });
      } else {
        list.push({
          key: forwardKey,
          giverId: ex.giverId,
          receiverId: ex.receiverId,
          giverName: gName,
          receiverName: rName,
          bidirectional: isBidirectional,
        });
      }
    }

    return list.sort((a, b) =>
      `${a.giverName} ${a.receiverName}`.localeCompare(`${b.giverName} ${b.receiverName}`, 'es'),
    );
  }, [state, participantById]);

  const filteredLinks = useMemo(() => {
    const list = state?.participants ?? [];
    const q = linkSearch.trim().toLocaleLowerCase('es');
    if (!q) return list;
    return list.filter((p) => p.name.toLocaleLowerCase('es').includes(q));
  }, [state?.participants, linkSearch]);

  const runWithDrawInvalidationConfirm = (
    actionDescription: string,
    action: () => Promise<void>,
  ) => {
    if (state?.hasDraw) {
      setConfirmState({
        title: '¿Invalidar el sorteo actual?',
        description: `Ya existe un sorteo activo. Al ${actionDescription}, las asignaciones actuales se borrarán y tendrás que volver a realizar el sorteo.`,
        confirmLabel: 'Continuar y borrar sorteo',
        danger: true,
        action,
      });
    } else {
      void action();
    }
  };

  const handleConfirmProceed = async () => {
    if (!confirmState) return;
    setConfirmBusy(true);
    try {
      await confirmState.action();
    } finally {
      setConfirmBusy(false);
      setConfirmState(null);
    }
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);
    setLoginError(null);
    try {
      await api.login(password);
      setPassword('');
      await loadAdminState();
    } catch (err) {
      setLoginError(err instanceof ApiError ? err.message : 'No se pudo iniciar sesión.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } finally {
      setAuthStatus('unauthenticated');
      setState(null);
      setBanner(null);
    }
  };

  const handleAddParticipants = (e: FormEvent) => {
    e.preventDefault();
    if (!newNames.trim()) return;

    runWithDrawInvalidationConfirm('agregar participantes', async () => {
      setAddingParticipants(true);
      setBanner(null);
      try {
        const res = await api.addParticipants(newNames);
        setNewNames('');
        await loadAdminState();

        const parts: string[] = [];
        if (res.added.length > 0) {
          parts.push(
            `Se ${res.added.length === 1 ? 'agregó 1 participante' : `agregaron ${res.added.length} participantes`}.`,
          );
        }
        if (res.skipped.length > 0) {
          parts.push(`Ya existían: ${res.skipped.join(', ')}.`);
        }
        if (res.drawInvalidated) {
          parts.push('El sorteo anterior fue invalidado.');
        }
        setBanner({
          type: res.drawInvalidated ? 'warning' : 'success',
          text: parts.join(' ') || 'Sin cambios.',
        });
      } catch (err) {
        setBanner({
          type: 'error',
          text: err instanceof ApiError ? err.message : 'No se pudieron agregar los participantes.',
        });
      } finally {
        setAddingParticipants(false);
      }
    });
  };

  const handleDeleteParticipant = (id: string, name: string) => {
    runWithDrawInvalidationConfirm(`eliminar a ${name}`, async () => {
      setBanner(null);
      try {
        const res = await api.deleteParticipant(id);
        setGroupSelectedIds((prev) => prev.filter((item) => item !== id));
        if (giverId === id) setGiverId('');
        if (receiverId === id) setReceiverId('');
        await loadAdminState();
        setBanner({
          type: res.drawInvalidated ? 'warning' : 'success',
          text: res.drawInvalidated
            ? `Se eliminó a ${name}. El sorteo anterior fue invalidado.`
            : `Se eliminó a ${name}.`,
        });
      } catch (err) {
        setBanner({
          type: 'error',
          text: err instanceof ApiError ? err.message : 'No se pudo eliminar el participante.',
        });
      }
    });
  };

  const handleAddPairExclusion = (e: FormEvent) => {
    e.preventDefault();
    if (!giverId || !receiverId || giverId === receiverId) return;

    runWithDrawInvalidationConfirm('agregar esta exclusión', async () => {
      setSavingExclusion(true);
      setBanner(null);
      try {
        const res = await api.addPairExclusion(giverId, receiverId, bidirectional);
        setGiverId('');
        setReceiverId('');
        await loadAdminState();
        setBanner({
          type: res.drawInvalidated ? 'warning' : 'success',
          text: res.drawInvalidated
            ? 'Exclusión agregada. El sorteo anterior fue invalidado.'
            : 'Exclusión agregada correctamente.',
        });
      } catch (err) {
        setBanner({
          type: 'error',
          text: err instanceof ApiError ? err.message : 'No se pudo agregar la exclusión.',
        });
      } finally {
        setSavingExclusion(false);
      }
    });
  };

  const handleAddGroupExclusion = (e: FormEvent) => {
    e.preventDefault();
    if (groupSelectedIds.length < 2) return;

    runWithDrawInvalidationConfirm('agregar este grupo de exclusión', async () => {
      setSavingExclusion(true);
      setBanner(null);
      try {
        const res = await api.addGroupExclusion(groupSelectedIds);
        setGroupSelectedIds([]);
        await loadAdminState();
        setBanner({
          type: res.drawInvalidated ? 'warning' : 'success',
          text: res.drawInvalidated
            ? `Grupo de exclusión guardado (${res.count} reglas). El sorteo anterior fue invalidado.`
            : `Grupo de exclusión guardado (${res.count} reglas).`,
        });
      } catch (err) {
        setBanner({
          type: 'error',
          text: err instanceof ApiError ? err.message : 'No se pudo guardar el grupo de exclusión.',
        });
      } finally {
        setSavingExclusion(false);
      }
    });
  };

  const handleDeleteExclusion = (item: DisplayExclusion) => {
    runWithDrawInvalidationConfirm(
      `eliminar la exclusión entre ${item.giverName} y ${item.receiverName}`,
      async () => {
        setBanner(null);
        try {
          const res = await api.deleteExclusion(item.giverId, item.receiverId, item.bidirectional);
          await loadAdminState();
          setBanner({
            type: res.drawInvalidated ? 'warning' : 'success',
            text: res.drawInvalidated
              ? 'Exclusión eliminada. El sorteo anterior fue invalidado.'
              : 'Exclusión eliminada.',
          });
        } catch (err) {
          setBanner({
            type: 'error',
            text: err instanceof ApiError ? err.message : 'No se pudo eliminar la exclusión.',
          });
        }
      },
    );
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setBanner(null);
    try {
      const minNum = Number(budgetMin);
      const maxNum = Number(budgetMax);
      await api.updateSettings(minNum, maxNum, state?.settings.currency ?? 'CRC');
      await loadAdminState();
      setBanner({ type: 'success', text: 'Presupuesto actualizado correctamente.' });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'No se pudo guardar el presupuesto.',
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const executeDraw = async () => {
    setRunningDraw(true);
    setBanner(null);
    try {
      const res = await api.runDraw();
      await loadAdminState();
      setConfettiTrigger((c) => c + 1);
      setBanner({
        type: 'success',
        text: `¡Sorteo realizado con éxito para ${res.participantCount} participantes! Ya puedes compartir los sobres personales.`,
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'No se pudo ejecutar el sorteo.',
      });
    } finally {
      setRunningDraw(false);
    }
  };

  const handleDrawClick = () => {
    if (state?.hasDraw) {
      setConfirmState({
        title: '¿Volver a realizar el sorteo?',
        description:
          'Esto reemplazará las asignaciones actuales por un nuevo sorteo aleatorio. Si ya compartiste los enlaces, las personas verán un nuevo amigo secreto.',
        confirmLabel: 'Sí, volver a sortear',
        danger: true,
        action: executeDraw,
      });
    } else {
      void executeDraw();
    }
  };

  const getFullLink = (relativeLink: string): string => {
    if (typeof window === 'undefined') return relativeLink;
    return `${window.location.origin}${relativeLink}`;
  };

  const handleCopyLink = async (id: string, relativeLink: string) => {
    const fullUrl = getFullLink(relativeLink);
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((current) => (current === id ? null : current));
      }, 2000);
    } catch {
      setBanner({
        type: 'error',
        text: 'No se pudo copiar al portapapeles. Copia el enlace manualmente.',
      });
    }
  };

  const getWhatsAppUrl = (name: string, relativeLink: string): string => {
    const fullUrl = getFullLink(relativeLink);
    const budgetText = state
      ? formatBudgetRange(
          state.settings.budgetMin,
          state.settings.budgetMax,
          state.settings.currency,
        )
      : '';
    const message = `¡Hola ${name}! 🎁 Aquí tienes tu sobre secreto e intransferible para nuestro Amigo Secreto (presupuesto: ${budgetText}). Ábrelo para descubrir a quién le regalas y anotar tu carta de deseos:\n${fullUrl}`;
    return `https://wa.me/?text=${encodeURIComponent(message)}`;
  };

  const toggleGroupMember = (id: string) => {
    setGroupSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  // Vista de carga inicial
  if (authStatus === 'checking') {
    return (
      <div className="relative flex min-h-screen items-center justify-center p-4">
        <AmbientBackdrop />
        <div className="gift-card animate-fade-up flex items-center gap-3.5 px-6 py-4">
          <Loader2 className="h-5 w-5 animate-spin text-rose-600" />
          <span className="text-sm font-semibold text-stone-700 dark:text-slate-200">
            Verificando sesión...
          </span>
        </div>
      </div>
    );
  }

  // Vista de login
  if (authStatus === 'unauthenticated') {
    return (
      <div className="relative min-h-screen overflow-hidden px-4 py-6">
        <AmbientBackdrop />

        <header className="mx-auto flex max-w-md items-center justify-between">
          <BrandMark />
          <ThemeToggle />
        </header>

        <main className="gift-card animate-fade-up mx-auto mt-10 max-w-md p-7 sm:p-9">
          <div className="wax-seal flex h-14 w-14 items-center justify-center rounded-2xl text-amber-950">
            <Lock className="h-6 w-6" />
          </div>

          <h1 className="mt-5 font-display text-3xl font-extrabold tracking-tight text-stone-900 dark:text-white">
            Acceso de organizador
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-stone-600 dark:text-slate-300">
            Ingresa tu clave privada para administrar participantes, exclusiones, presupuesto y
            lanzar el sorteo.
          </p>

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="admin-password"
                className="block text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-slate-300"
              >
                Contraseña
              </label>
              <input
                id="admin-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="input-festive mt-1.5"
              />
            </div>

            {loginError && (
              <div
                role="alert"
                className="animate-pop-in flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-900 dark:border-rose-500/30 dark:bg-rose-950/60 dark:text-rose-200"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                <span>{loginError}</span>
              </div>
            )}

            <button type="submit" disabled={loginLoading} className="btn-festive w-full">
              {loginLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Abriendo panel...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Entrar al panel
                </>
              )}
            </button>
          </form>
        </main>
      </div>
    );
  }

  const participants = state?.participants ?? [];
  const hasDraw = state?.hasDraw ?? false;

  return (
    <div className="relative min-h-screen overflow-x-hidden pb-20">
      <AmbientBackdrop />
      <ConfettiBurst trigger={confettiTrigger} />

      {/* Header pegajoso */}
      <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-[#FCF9F4]/85 backdrop-blur-xl dark:border-slate-800/80 dark:bg-[#090D16]/85">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <BrandMark subtitle={`Panel de organizador · ${participants.length} personas`} />

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="btn-secondary h-10 px-3.5"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Salir</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 pt-6 sm:px-6">
        {/* Tira de resumen rápido */}
        <section className="animate-fade-up grid grid-cols-3 gap-3 sm:gap-4">
          <div className="gift-card px-4 py-3.5 sm:px-5 sm:py-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-slate-400">
              Participantes
            </p>
            <p className="mt-1 font-display text-2xl font-extrabold text-stone-900 sm:text-3xl dark:text-white">
              {participants.length}
            </p>
          </div>

          <div className="gift-card px-4 py-3.5 sm:px-5 sm:py-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-slate-400">
              Exclusiones
            </p>
            <p className="mt-1 font-display text-2xl font-extrabold text-stone-900 sm:text-3xl dark:text-white">
              {displayExclusions.length}
            </p>
          </div>

          <div className="gift-card px-4 py-3.5 sm:px-5 sm:py-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-slate-400">
              Estado
            </p>
            <p
              className={`mt-1 font-display text-lg font-extrabold sm:text-2xl ${
                hasDraw
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              {hasDraw ? 'Sorteado ✦' : 'Pendiente'}
            </p>
          </div>
        </section>

        {/* Banner de aviso */}
        {banner && (
          <div
            role="status"
            className={`animate-pop-in flex items-start justify-between gap-3 rounded-2xl border px-4 py-3.5 text-sm font-medium shadow-sm ${
              banner.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/70 dark:text-emerald-200'
                : banner.type === 'warning'
                  ? 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/70 dark:text-amber-200'
                  : 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-500/30 dark:bg-rose-950/70 dark:text-rose-200'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {banner.type === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <span>{banner.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setBanner(null)}
              aria-label="Cerrar aviso"
              className="rounded-lg p-1 opacity-70 transition hover:opacity-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Grid de los 4 paneles */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* PANEL 1: Participantes */}
          <section
            style={{ animationDelay: '60ms' }}
            className="gift-card gift-card-hover animate-fade-up p-5 sm:p-6"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
                  <Users className="h-4 w-4" />
                </span>
                <h2 className="font-display text-lg font-bold text-stone-900 dark:text-white">
                  1. Participantes
                </h2>
              </div>
              <span className="rounded-full bg-stone-100 px-3 py-0.5 text-xs font-bold text-stone-700 dark:bg-slate-800 dark:text-slate-300">
                {participants.length}
              </span>
            </div>

            <form onSubmit={handleAddParticipants} className="mt-4 space-y-3">
              <div>
                <label
                  htmlFor="new-participants"
                  className="block text-xs font-semibold text-stone-600 dark:text-slate-400"
                >
                  Agregar nombres (separados por coma o salto de línea)
                </label>
                <textarea
                  id="new-participants"
                  rows={2}
                  value={newNames}
                  onChange={(e) => setNewNames(e.target.value)}
                  placeholder="Ej. Laura, Carlos&#10;Sofía"
                  className="input-festive mt-1.5 resize-none py-2.5"
                />
              </div>
              <button
                type="submit"
                disabled={addingParticipants || !newNames.trim()}
                className="btn-secondary"
              >
                {addingParticipants ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
                )}
                Agregar a la lista
              </button>
            </form>

            <div className="mt-5">
              {participants.length === 0 ? (
                <p className="text-sm text-stone-500 dark:text-slate-400">
                  Aún no hay participantes registrados.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {participants.map((p) => (
                    <span
                      key={p.id}
                      className="group inline-flex items-center gap-2 rounded-full border border-stone-200/90 bg-stone-50/90 py-1 pl-2 pr-1.5 text-sm font-semibold text-stone-800 transition hover:border-rose-300 hover:bg-white dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-slate-100"
                    >
                      <span
                        className={`flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br text-[10px] font-bold text-white ${getAvatarGradient(p.name)}`}
                      >
                        {getInitials(p.name)[0]}
                      </span>
                      <span>{p.name}</span>
                      <button
                        type="button"
                        onClick={() => handleDeleteParticipant(p.id, p.name)}
                        aria-label={`Eliminar a ${p.name}`}
                        className="inline-flex h-5 w-5 items-center justify-center rounded-full text-stone-400 transition hover:bg-rose-100 hover:text-rose-700 dark:hover:bg-rose-950 dark:hover:text-rose-300"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* PANEL 2: Exclusiones */}
          <section
            style={{ animationDelay: '120ms' }}
            className="gift-card gift-card-hover animate-fade-up p-5 sm:p-6"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
                  <Ban className="h-4 w-4" />
                </span>
                <h2 className="font-display text-lg font-bold text-stone-900 dark:text-white">
                  2. Exclusiones
                </h2>
              </div>
              <span className="rounded-full bg-stone-100 px-3 py-0.5 text-xs font-bold text-stone-700 dark:bg-slate-800 dark:text-slate-300">
                {displayExclusions.length}
              </span>
            </div>

            <div className="mt-4 inline-flex rounded-2xl border border-stone-200/80 bg-stone-100/90 p-1 dark:border-slate-700/80 dark:bg-slate-800/90">
              <button
                type="button"
                onClick={() => setExclusionMode('pair')}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                  exclusionMode === 'pair'
                    ? 'bg-white text-stone-900 shadow-sm dark:bg-slate-700 dark:text-white'
                    : 'text-stone-600 hover:text-stone-900 dark:text-slate-300'
                }`}
              >
                Pareja (A / B)
              </button>
              <button
                type="button"
                onClick={() => setExclusionMode('group')}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                  exclusionMode === 'group'
                    ? 'bg-white text-stone-900 shadow-sm dark:bg-slate-700 dark:text-white'
                    : 'text-stone-600 hover:text-stone-900 dark:text-slate-300'
                }`}
              >
                Grupo familiar
              </button>
            </div>

            {exclusionMode === 'pair' ? (
              <form onSubmit={handleAddPairExclusion} className="mt-4 space-y-3">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="ex-giver"
                      className="block text-xs font-semibold text-stone-600 dark:text-slate-400"
                    >
                      Persona A
                    </label>
                    <select
                      id="ex-giver"
                      value={giverId}
                      onChange={(e) => setGiverId(e.target.value)}
                      className="input-festive mt-1 py-2.5"
                    >
                      <option value="">Seleccionar...</option>
                      {participants.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="ex-receiver"
                      className="block text-xs font-semibold text-stone-600 dark:text-slate-400"
                    >
                      Persona B
                    </label>
                    <select
                      id="ex-receiver"
                      value={receiverId}
                      onChange={(e) => setReceiverId(e.target.value)}
                      className="input-festive mt-1 py-2.5"
                    >
                      <option value="">Seleccionar...</option>
                      {participants
                        .filter((p) => p.id !== giverId)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                    </select>
                  </div>
                </div>

                <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-stone-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={bidirectional}
                    onChange={(e) => setBidirectional(e.target.checked)}
                    className="h-4 w-4 rounded border-stone-300 text-rose-600 focus:ring-rose-500"
                  />
                  En ambos sentidos (ni A a B, ni B a A)
                </label>

                <button
                  type="submit"
                  disabled={savingExclusion || !giverId || !receiverId || giverId === receiverId}
                  className="btn-secondary"
                >
                  {savingExclusion ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Plus className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
                  )}
                  Agregar exclusión
                </button>
              </form>
            ) : (
              <form onSubmit={handleAddGroupExclusion} className="mt-4 space-y-3">
                <p className="text-xs text-stone-600 dark:text-slate-400">
                  Toca 2 o más integrantes para que nadie del grupo se regale entre sí:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {participants.map((p) => {
                    const selected = groupSelectedIds.includes(p.id);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => toggleGroupMember(p.id)}
                        aria-pressed={selected}
                        className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold transition active:scale-95 ${
                          selected
                            ? 'border-rose-600 bg-rose-600 text-white shadow-sm'
                            : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-rose-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {selected && <Check className="h-3 w-3" />}
                        {p.name}
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="submit"
                    disabled={savingExclusion || groupSelectedIds.length < 2}
                    className="btn-secondary"
                  >
                    {savingExclusion ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Plus className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
                    )}
                    Guardar grupo ({groupSelectedIds.length})
                  </button>
                  {groupSelectedIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setGroupSelectedIds([])}
                      className="text-xs font-semibold text-stone-500 hover:text-stone-800 dark:text-slate-400 dark:hover:text-slate-200"
                    >
                      Limpiar
                    </button>
                  )}
                </div>
              </form>
            )}

            <div className="mt-5 max-h-56 space-y-1.5 overflow-y-auto pr-1">
              {displayExclusions.length === 0 ? (
                <p className="text-sm text-stone-500 dark:text-slate-400">
                  Sin exclusiones configuradas.
                </p>
              ) : (
                displayExclusions.map((item) => (
                  <div
                    key={item.key}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-stone-200/80 bg-stone-50/80 px-3.5 py-2 text-xs transition hover:border-stone-300 dark:border-slate-800 dark:bg-slate-800/60"
                  >
                    <div className="flex items-center gap-2 font-semibold text-stone-800 dark:text-slate-100">
                      <span>{item.giverName}</span>
                      {item.bidirectional ? (
                        <ArrowLeftRight
                          className="h-3.5 w-3.5 text-rose-500"
                          aria-label="en ambos sentidos"
                        />
                      ) : (
                        <ArrowRight
                          className="h-3.5 w-3.5 text-amber-500"
                          aria-label="no puede regalar a"
                        />
                      )}
                      <span>{item.receiverName}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteExclusion(item)}
                      aria-label={`Eliminar exclusión entre ${item.giverName} y ${item.receiverName}`}
                      className="rounded-lg p-1 text-stone-400 transition hover:bg-rose-100 hover:text-rose-700 dark:hover:bg-rose-950 dark:hover:text-rose-300"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* PANEL 3: Presupuesto */}
          <section
            style={{ animationDelay: '180ms' }}
            className="gift-card gift-card-hover animate-fade-up p-5 sm:p-6"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                  <Coins className="h-4 w-4" />
                </span>
                <h2 className="font-display text-lg font-bold text-stone-900 dark:text-white">
                  3. Presupuesto ({state?.settings.currency ?? 'CRC'})
                </h2>
              </div>
            </div>

            {/* Vista previa tipo etiqueta dorada */}
            <div className="mt-4 flex items-center justify-between rounded-2xl border border-amber-200/80 bg-gradient-to-r from-amber-50 to-rose-50/60 px-4 py-3 dark:border-amber-500/20 dark:from-amber-950/30 dark:to-rose-950/20">
              <span className="text-xs font-semibold text-stone-600 dark:text-slate-300">
                Vista previa en tarjetas:
              </span>
              <span className="font-display text-base font-extrabold text-amber-900 dark:text-amber-300">
                {formatBudgetRange(
                  Number(budgetMin) || 0,
                  Number(budgetMax) || 0,
                  state?.settings.currency ?? 'CRC',
                )}
              </span>
            </div>

            {/* Presets rápidos */}
            <div className="mt-3 flex flex-wrap gap-1.5">
              {[
                { label: '₡5k – ₡10k', min: '5000', max: '10000' },
                { label: '₡10k – ₡15k', min: '10000', max: '15000' },
                { label: '₡15k – ₡25k', min: '15000', max: '25000' },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setBudgetMin(preset.min);
                    setBudgetMax(preset.max);
                  }}
                  className="rounded-full border border-stone-200 bg-stone-50 px-3 py-1 text-[11px] font-bold text-stone-600 transition hover:border-amber-300 hover:bg-amber-50 hover:text-amber-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleSaveSettings} className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="budget-min"
                    className="block text-xs font-semibold text-stone-600 dark:text-slate-400"
                  >
                    Mínimo (₡)
                  </label>
                  <input
                    id="budget-min"
                    type="number"
                    min={0}
                    step={500}
                    required
                    value={budgetMin}
                    onChange={(e) => setBudgetMin(e.target.value)}
                    className="input-festive mt-1 py-2.5"
                  />
                </div>
                <div>
                  <label
                    htmlFor="budget-max"
                    className="block text-xs font-semibold text-stone-600 dark:text-slate-400"
                  >
                    Máximo (₡)
                  </label>
                  <input
                    id="budget-max"
                    type="number"
                    min={0}
                    step={500}
                    required
                    value={budgetMax}
                    onChange={(e) => setBudgetMax(e.target.value)}
                    className="input-festive mt-1 py-2.5"
                  />
                </div>
              </div>

              <button type="submit" disabled={savingSettings} className="btn-secondary">
                {savingSettings ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                )}
                Guardar presupuesto
              </button>
            </form>
          </section>

          {/* PANEL 4: Sorteo */}
          <section
            style={{ animationDelay: '240ms' }}
            className="gift-card gift-card-hover animate-fade-up relative overflow-hidden p-5 sm:p-6"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-600 text-white shadow-sm">
                  <Shuffle className="h-4 w-4" />
                </span>
                <h2 className="font-display text-lg font-bold text-stone-900 dark:text-white">
                  4. Sorteo a ciegas
                </h2>
              </div>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
                  hasDraw
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300'
                    : 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300'
                }`}
              >
                <Sparkles className="h-3 w-3" />
                {hasDraw ? 'Sorteo activo' : 'Pendiente'}
              </span>
            </div>

            <div className="mt-4 rounded-2xl border border-stone-200/80 bg-stone-50/90 p-4 text-xs leading-relaxed text-stone-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
              <div className="flex items-start gap-2.5">
                <EyeOff className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                <p>
                  <strong>Garantía sin spoilers:</strong> las parejas de regalo se calculan en el
                  servidor respetando todas las exclusiones y jamás viajan a este panel.
                </p>
              </div>
              {hasDraw && state?.settings.drawnAt && (
                <p className="mt-2.5 border-t border-stone-200/80 pt-2 font-semibold text-emerald-700 dark:border-slate-700 dark:text-emerald-400">
                  ✓ Último sorteo: {formatDateTimeEs(state.settings.drawnAt)}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={handleDrawClick}
              disabled={runningDraw || participants.length < 2}
              className="btn-festive mt-5 w-full py-4 text-base"
            >
              {runningDraw ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  Barajando sobres secretos...
                </>
              ) : (
                <>
                  <Shuffle className="h-5 w-5" />
                  {hasDraw ? 'Volver a realizar sorteo' : '¡Realizar sorteo ahora!'}
                </>
              )}
            </button>
          </section>
        </div>

        {/* Sobres personales */}
        <section
          style={{ animationDelay: '300ms' }}
          className="gift-card animate-fade-up p-5 sm:p-7"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="flex items-center gap-2 font-display text-xl font-bold text-stone-900 dark:text-white">
                <Link2 className="h-5 w-5 text-rose-600 dark:text-rose-400" />
                Sobres personales ({participants.length})
              </h2>
              <p className="mt-0.5 text-xs text-stone-500 dark:text-slate-400">
                Envía cada enlace únicamente a su dueño por WhatsApp o cópialo en un toque.
              </p>
            </div>

            {participants.length > 4 && (
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  type="search"
                  value={linkSearch}
                  onChange={(e) => setLinkSearch(e.target.value)}
                  placeholder="Buscar participante..."
                  aria-label="Buscar participante"
                  className="input-festive py-2 pl-9 pr-3 text-xs"
                />
              </div>
            )}
          </div>

          {participants.length === 0 ? (
            <p className="mt-5 text-sm text-stone-500 dark:text-slate-400">
              Agrega participantes arriba para generar sus sobres personales.
            </p>
          ) : filteredLinks.length === 0 ? (
            <p className="mt-5 text-sm text-stone-500 dark:text-slate-400">
              No hay participantes que coincidan con “{linkSearch}”.
            </p>
          ) : (
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {filteredLinks.map((p) => {
                const isCopied = copiedId === p.id;
                return (
                  <div
                    key={p.id}
                    className="group flex flex-col justify-between gap-3 rounded-2xl border border-stone-200/90 bg-stone-50/70 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-rose-200 hover:bg-white hover:shadow-md dark:border-slate-800 dark:bg-slate-800/50 dark:hover:border-slate-700 dark:hover:bg-slate-800"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br font-display text-sm font-bold text-white shadow-sm ${getAvatarGradient(p.name)}`}
                      >
                        {getInitials(p.name)}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-bold text-stone-900 dark:text-white">
                          {p.name}
                        </p>
                        <p className="truncate font-mono text-[11px] text-stone-400 dark:text-slate-400">
                          {p.link}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 border-t border-dashed border-stone-200/80 pt-3 dark:border-slate-700/70">
                      <button
                        type="button"
                        onClick={() => void handleCopyLink(p.id, p.link)}
                        className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition active:scale-95 ${
                          isCopied
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'border-stone-200 bg-white text-stone-700 hover:border-stone-300 hover:bg-stone-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-700'
                        }`}
                      >
                        {isCopied ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            ¡Copiado!
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            Copiar
                          </>
                        )}
                      </button>

                      <a
                        href={getWhatsAppUrl(p.name, p.link)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-3 py-2 text-xs font-bold text-white shadow-sm shadow-emerald-600/20 transition hover:from-emerald-500 hover:to-teal-500 active:scale-95"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        WhatsApp
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title ?? ''}
        description={confirmState?.description ?? ''}
        confirmLabel={confirmState?.confirmLabel}
        danger={confirmState?.danger}
        busy={confirmBusy}
        onConfirm={() => void handleConfirmProceed()}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}
