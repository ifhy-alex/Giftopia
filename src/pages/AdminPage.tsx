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
  Gift,
  Link2,
  Loader2,
  Lock,
  LogOut,
  MessageCircle,
  Plus,
  Shuffle,
  Users,
  X,
} from 'lucide-react';
import { api, ApiError } from '../api/client';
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

export function AdminPage() {
  const [authStatus, setAuthStatus] = useState<'checking' | 'unauthenticated' | 'authenticated'>(
    'checking',
  );
  const [state, setState] = useState<AdminState | null>(null);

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

  // Copy feedback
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

  // Agrupa pares bidireccionales A <-> B en una sola entrada visual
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

      // Orden alfabético consistente para pares bidireccionales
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
      setBanner({
        type: 'success',
        text: `¡Sorteo realizado con éxito para ${res.participantCount} participantes! Ya puedes compartir los enlaces personales.`,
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
          'Esto reemplazará las asignaciones actuales por un nuevo sorteo aleatorio. Si ya compartiste los resultados, las personas verán un nuevo amigo secreto.',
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
    const message = `¡Hola ${name}! 🎁 Aquí tienes tu enlace personal y secreto para el Amigo Secreto (presupuesto: ${budgetText}). Ábrelo para ver a quién te tocó regalar y anotar tu regalo deseado:\n${fullUrl}`;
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
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4 dark:bg-slate-950">
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <Loader2 className="h-5 w-5 animate-spin text-rose-600" />
          <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
            Verificando sesión...
          </span>
        </div>
      </div>
    );
  }

  // Vista de login
  if (authStatus === 'unauthenticated') {
    return (
      <div className="min-h-screen bg-gradient-to-b from-rose-50/70 via-slate-50 to-slate-50 px-4 py-6 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900">
        <div className="mx-auto flex max-w-md justify-end">
          <ThemeToggle />
        </div>

        <main className="mx-auto mt-10 max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-600 text-white shadow-md shadow-rose-600/20">
            <Lock className="h-6 w-6" />
          </div>

          <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Panel de administración
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
            Ingresa la contraseña de organizador para gestionar participantes, exclusiones y
            realizar el sorteo.
          </p>

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="admin-password"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200"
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
                placeholder="••••••••"
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-900 transition focus:border-rose-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            {loginError && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{loginError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loginLoading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-60"
            >
              {loginLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Entrando...
                </>
              ) : (
                'Entrar al panel'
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
    <div className="min-h-screen bg-slate-50 pb-16 dark:bg-slate-950">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-600 text-white shadow-sm">
              <Gift className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-base font-bold leading-tight text-slate-900 dark:text-white">
                Amigo Secreto
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Administración · {participants.length} participantes
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Salir</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 pt-6">
        {banner && (
          <div
            role="status"
            className={`flex items-start justify-between gap-3 rounded-2xl border px-4 py-3.5 text-sm ${
              banner.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/60 dark:text-emerald-200'
                : banner.type === 'warning'
                  ? 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/60 dark:text-amber-200'
                  : 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/60 dark:text-rose-200'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {banner.type === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <span>{banner.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setBanner(null)}
              aria-label="Cerrar aviso"
              className="rounded-lg p-0.5 opacity-70 hover:opacity-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Grid principal: 4 paneles */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* PANEL 1: Participantes */}
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                <Users className="h-5 w-5 text-rose-600 dark:text-rose-400" />
                1. Participantes
              </h2>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                {participants.length}
              </span>
            </div>

            <form onSubmit={handleAddParticipants} className="mt-4 space-y-3">
              <div>
                <label
                  htmlFor="new-participants"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  Agregar uno o varios nombres (separados por coma o por línea)
                </label>
                <textarea
                  id="new-participants"
                  rows={2}
                  value={newNames}
                  onChange={(e) => setNewNames(e.target.value)}
                  placeholder="Ej. Laura, Carlos&#10;Sofía"
                  className="mt-1.5 w-full resize-none rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
              <button
                type="submit"
                disabled={addingParticipants || !newNames.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50 dark:bg-rose-600 dark:hover:bg-rose-700"
              >
                {addingParticipants ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                Agregar participantes
              </button>
            </form>

            <div className="mt-5">
              {participants.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Aún no hay participantes registrados.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {participants.map((p) => (
                    <span
                      key={p.id}
                      className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 py-1 pl-3 pr-1.5 text-sm font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    >
                      <span>{p.name}</span>
                      <button
                        type="button"
                        onClick={() => handleDeleteParticipant(p.id, p.name)}
                        aria-label={`Eliminar a ${p.name}`}
                        className="inline-flex h-5 w-5 items-center justify-center rounded-full text-slate-400 transition hover:bg-rose-100 hover:text-rose-700 dark:hover:bg-rose-950 dark:hover:text-rose-300"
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
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                <Ban className="h-5 w-5 text-rose-600 dark:text-rose-400" />
                2. Exclusiones
              </h2>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                {displayExclusions.length}
              </span>
            </div>

            <div className="mt-4 inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setExclusionMode('pair')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  exclusionMode === 'pair'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                }`}
              >
                Individual (A / B)
              </button>
              <button
                type="button"
                onClick={() => setExclusionMode('group')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  exclusionMode === 'group'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                }`}
              >
                Por grupo
              </button>
            </div>

            {exclusionMode === 'pair' ? (
              <form onSubmit={handleAddPairExclusion} className="mt-4 space-y-3">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="ex-giver"
                      className="block text-xs font-medium text-slate-600 dark:text-slate-400"
                    >
                      Persona A
                    </label>
                    <select
                      id="ex-giver"
                      value={giverId}
                      onChange={(e) => setGiverId(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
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
                      className="block text-xs font-medium text-slate-600 dark:text-slate-400"
                    >
                      Persona B
                    </label>
                    <select
                      id="ex-receiver"
                      value={receiverId}
                      onChange={(e) => setReceiverId(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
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

                <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={bidirectional}
                    onChange={(e) => setBidirectional(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                  />
                  En ambos sentidos (ni A a B, ni B a A)
                </label>

                <button
                  type="submit"
                  disabled={savingExclusion || !giverId || !receiverId || giverId === receiverId}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50 dark:bg-rose-600 dark:hover:bg-rose-700"
                >
                  {savingExclusion ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Plus className="h-3.5 w-3.5" />
                  )}
                  Agregar exclusión
                </button>
              </form>
            ) : (
              <form onSubmit={handleAddGroupExclusion} className="mt-4 space-y-3">
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Selecciona 2 o más personas que no pueden regalarse entre sí (se crearán todos los
                  pares en ambos sentidos):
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
                        className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                          selected
                            ? 'border-rose-600 bg-rose-600 text-white'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {p.name}
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={savingExclusion || groupSelectedIds.length < 2}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50 dark:bg-rose-600 dark:hover:bg-rose-700"
                  >
                    {savingExclusion ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" />
                    )}
                    Excluir grupo ({groupSelectedIds.length})
                  </button>
                  {groupSelectedIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setGroupSelectedIds([])}
                      className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                    >
                      Limpiar
                    </button>
                  )}
                </div>
              </form>
            )}

            <div className="mt-5 max-h-56 space-y-1.5 overflow-y-auto pr-1">
              {displayExclusions.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Sin exclusiones configuradas.
                </p>
              ) : (
                displayExclusions.map((item) => (
                  <div
                    key={item.key}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-800/60"
                  >
                    <div className="flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-100">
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
                      className="rounded-lg p-1 text-slate-400 transition hover:bg-rose-100 hover:text-rose-700 dark:hover:bg-rose-950 dark:hover:text-rose-300"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* PANEL 3: Presupuesto */}
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
              <Coins className="h-5 w-5 text-rose-600 dark:text-rose-400" />
              3. Presupuesto ({state?.settings.currency ?? 'CRC'})
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Rango visible en la tarjeta de cada participante:{' '}
              <strong className="text-slate-700 dark:text-slate-200">
                {formatBudgetRange(
                  Number(budgetMin) || 0,
                  Number(budgetMax) || 0,
                  state?.settings.currency ?? 'CRC',
                )}
              </strong>
            </p>

            <form onSubmit={handleSaveSettings} className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="budget-min"
                    className="block text-xs font-medium text-slate-600 dark:text-slate-400"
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
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label
                    htmlFor="budget-max"
                    className="block text-xs font-medium text-slate-600 dark:text-slate-400"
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
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={savingSettings}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50 dark:bg-rose-600 dark:hover:bg-rose-700"
              >
                {savingSettings ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Check className="h-3.5 w-3.5" />
                )}
                Guardar presupuesto
              </button>
            </form>
          </section>

          {/* PANEL 4: Sorteo */}
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                <Shuffle className="h-5 w-5 text-rose-600 dark:text-rose-400" />
                4. Sorteo
              </h2>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  hasDraw
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                    : 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                }`}
              >
                {hasDraw ? 'Sorteo activo' : 'Pendiente'}
              </span>
            </div>

            <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
              <div className="flex items-start gap-2">
                <EyeOff className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                <p>
                  <strong>100 % secreto:</strong> el sorteo se guarda de forma privada y nunca se
                  muestra en este panel. Solo cada participante conoce su resultado desde su enlace
                  personal.
                </p>
              </div>
              {hasDraw && state?.settings.drawnAt && (
                <p className="mt-2 font-medium text-emerald-700 dark:text-emerald-400">
                  Último sorteo realizado: {formatDateTimeEs(state.settings.drawnAt)}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={handleDrawClick}
              disabled={runningDraw || participants.length < 2}
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-rose-600 px-5 py-3 text-sm font-semibold text-white shadow-md shadow-rose-600/20 transition hover:bg-rose-700 disabled:opacity-50"
            >
              {runningDraw ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Ejecutando sorteo...
                </>
              ) : (
                <>
                  <Shuffle className="h-4 w-4" />
                  {hasDraw ? 'Volver a sortear' : 'Realizar sorteo'}
                </>
              )}
            </button>
          </section>
        </div>

        {/* Enlaces personales */}
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                <Link2 className="h-5 w-5 text-rose-600 dark:text-rose-400" />
                Enlaces personales
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Comparte cada enlace únicamente con su dueño. Puedes enviarlos antes o después del
                sorteo.
              </p>
            </div>
          </div>

          {participants.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
              Agrega participantes para generar sus enlaces personales.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
              {participants.map((p) => {
                const isCopied = copiedId === p.id;
                return (
                  <li
                    key={p.id}
                    className="flex flex-col gap-2.5 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">{p.name}</p>
                      <p className="truncate font-mono text-xs text-slate-500 dark:text-slate-400">
                        {p.link}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleCopyLink(p.id, p.link)}
                        className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition sm:flex-none ${
                          isCopied
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                        }`}
                      >
                        {isCopied ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            Copiado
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
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 sm:flex-none"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        WhatsApp
                      </a>
                    </div>
                  </li>
                );
              })}
            </ul>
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
