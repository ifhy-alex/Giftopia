import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeftRight,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Heart,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  MessageCircle,
  Plus,
  RotateCcw,
  Search,
  Trees,
  Unlock,
  X,
} from 'lucide-react';
import { api, ApiError } from '../api/client';
import { BrandMark } from '../components/BrandMark';
import { ConfettiBurst } from '../components/ConfettiBurst';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { CountUp } from '../components/CountUp';
import { Doodles } from '../components/Doodles';
import { PageShell } from '../components/PageShell';
import { Reveal } from '../components/Reveal';
import { ThemeToggle } from '../components/ThemeToggle';
import type { AdminState } from '../types';
import { avatarClass, initials } from '../utils';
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
  action: () => Promise<void>;
}

interface PanelProps {
  n: string;
  title: string;
  color: string;
  count?: ReactNode;
  delay?: number;
  children: ReactNode;
}

function Panel({ n, title, color, count, delay = 0, children }: PanelProps) {
  return (
    <Reveal delay={delay} className="h-full">
      <section className="card-brut relative h-full overflow-hidden">
        <header
          className={`flex items-center justify-between gap-3 border-b-2 border-ink px-5 py-3 text-coal ${color}`}
        >
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-ink bg-card font-display text-lg font-extrabold text-ink">
              {n}
            </span>
            <h2 className="text-xl font-extrabold leading-none sm:text-2xl">{title}</h2>
          </div>
          {count !== undefined && (
            <span className="rounded-full border-2 border-ink bg-card px-2.5 py-0.5 font-mono text-xs font-bold text-ink">
              {count}
            </span>
          )}
        </header>
        <div className="p-5">{children}</div>
      </section>
    </Reveal>
  );
}

function ShuffleLoader() {
  return (
    <span className="inline-flex items-end gap-1" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <svg
          key={i}
          viewBox="0 0 24 18"
          className="h-5 w-6 animate-bob"
          style={{ animationDelay: `${i * 130}ms` }}
        >
          <rect
            x="1"
            y="1"
            width="22"
            height="16"
            rx="2"
            strokeWidth="2"
            className="fill-card stroke-current"
          />
          <path d="M1 3 L12 11 L23 3" fill="none" strokeWidth="2" className="stroke-current" />
        </svg>
      ))}
    </span>
  );
}

export function AdminPage() {
  const [authStatus, setAuthStatus] = useState<'checking' | 'unauthenticated' | 'authenticated'>(
    'checking',
  );
  const [state, setState] = useState<AdminState | null>(null);
  const [confetti, setConfetti] = useState(0);
  const loadedOnce = useRef(false);

  // Login
  const [password, setPassword] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Aviso global
  const [banner, setBanner] = useState<{
    type: 'success' | 'error' | 'warning';
    text: string;
  } | null>(null);

  // Enlace universal
  const [copiedUniversal, setCopiedUniversal] = useState(false);

  // Participantes
  const [newNames, setNewNames] = useState('');
  const [addingParticipants, setAddingParticipants] = useState(false);

  // Árbol (relaciones y parejas)
  const [treeTab, setTreeTab] = useState<'rel' | 'couple'>('rel');
  const [relParentId, setRelParentId] = useState('');
  const [relChildId, setRelChildId] = useState('');
  const [relOrder, setRelOrder] = useState('1');
  const [coupleAId, setCoupleAId] = useState('');
  const [coupleBId, setCoupleBId] = useState('');
  const [savingTreeEdge, setSavingTreeEdge] = useState(false);

  // Exclusiones
  const [exclusionMode, setExclusionMode] = useState<'pair' | 'group'>('pair');
  const [giverId, setGiverId] = useState('');
  const [receiverId, setReceiverId] = useState('');
  const [bidirectional, setBidirectional] = useState(true);
  const [groupSelectedIds, setGroupSelectedIds] = useState<string[]>([]);
  const [savingExclusion, setSavingExclusion] = useState(false);

  // Presupuesto y fecha del intercambio
  const [budgetMin, setBudgetMin] = useState('10000');
  const [budgetMax, setBudgetMax] = useState('15000');
  const [eventDate, setEventDate] = useState('2026-12-24');
  const [eventLabel, setEventLabel] = useState('Intercambio de Navidad');
  const [savingSettings, setSavingSettings] = useState(false);

  // Sorteo y claims
  const [runningDraw, setRunningDraw] = useState(false);
  const [claimSearch, setClaimSearch] = useState('');

  // Modal de código regenerado (entrega privada al familiar)
  const [regeneratedModal, setRegeneratedModal] = useState<{
    participantId: string;
    participantName: string;
    recoveryCode: string;
  } | null>(null);
  const [copiedRegen, setCopiedRegen] = useState<'code' | 'link' | null>(null);

  // Confirmación
  const [confirmState, setConfirmState] = useState<PendingConfirm | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const loadAdminState = useCallback(async () => {
    try {
      const data = await api.getAdminState();
      loadedOnce.current = true;
      setState(data);
      setBudgetMin(String(data.settings.budgetMin));
      setBudgetMax(String(data.settings.budgetMax));
      setEventDate(data.settings.eventDate || '2026-12-24');
      setEventLabel(data.settings.eventLabel || 'Intercambio de Navidad');
      setAuthStatus('authenticated');
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setAuthStatus('unauthenticated');
        setState(null);
        return;
      }
      const msg = err instanceof ApiError ? err.message : 'No se pudo conectar con el servidor.';
      if (!loadedOnce.current) {
        setLoginError(msg);
        setAuthStatus('unauthenticated');
      } else {
        setBanner({ type: 'error', text: msg });
      }
    }
  }, []);

  useEffect(() => {
    void loadAdminState();
  }, [loadAdminState]);

  const participantById = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of state?.participants ?? []) map.set(p.id, p.name);
    return map;
  }, [state?.participants]);

  const claimByParticipantId = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of state?.claims ?? []) map.set(c.participantId, c.claimedAt);
    return map;
  }, [state?.claims]);

  const displayExclusions = useMemo<DisplayExclusion[]>(() => {
    if (!state) return [];
    const directed = new Set(state.exclusions.map((e) => `${e.giverId}=>${e.receiverId}`));
    const handled = new Set<string>();
    const list: DisplayExclusion[] = [];

    for (const ex of state.exclusions) {
      const forward = `${ex.giverId}=>${ex.receiverId}`;
      const reverse = `${ex.receiverId}=>${ex.giverId}`;
      if (handled.has(forward)) continue;

      const both = directed.has(reverse);
      handled.add(forward);
      if (both) handled.add(reverse);

      const gName = participantById.get(ex.giverId) ?? '?';
      const rName = participantById.get(ex.receiverId) ?? '?';

      if (both && gName.localeCompare(rName, 'es') > 0) {
        list.push({
          key: reverse,
          giverId: ex.receiverId,
          receiverId: ex.giverId,
          giverName: rName,
          receiverName: gName,
          bidirectional: true,
        });
      } else {
        list.push({
          key: forward,
          giverId: ex.giverId,
          receiverId: ex.receiverId,
          giverName: gName,
          receiverName: rName,
          bidirectional: both,
        });
      }
    }

    return list.sort((a, b) =>
      `${a.giverName} ${a.receiverName}`.localeCompare(`${b.giverName} ${b.receiverName}`, 'es'),
    );
  }, [state, participantById]);

  const filteredParticipantsForClaims = useMemo(() => {
    const list = state?.participants ?? [];
    const q = claimSearch.trim().toLocaleLowerCase('es');
    const filtered = q ? list.filter((p) => p.name.toLocaleLowerCase('es').includes(q)) : list;
    // Mostrar primero los ya reclamados
    return [...filtered].sort((a, b) => {
      const aClaimed = claimByParticipantId.has(a.id) ? 0 : 1;
      const bClaimed = claimByParticipantId.has(b.id) ? 0 : 1;
      if (aClaimed !== bClaimed) return aClaimed - bClaimed;
      return a.name.localeCompare(b.name, 'es');
    });
  }, [state?.participants, claimSearch, claimByParticipantId]);

  const withDrawInvalidationConfirm = (what: string, action: () => Promise<void>) => {
    if (state?.hasDraw) {
      setConfirmState({
        title: '¿Invalidar el sorteo?',
        description: `Ya hay un sorteo activo. Al ${what}, las asignaciones actuales se borrarán y tendrás que volver a sortear.`,
        confirmLabel: 'Sí, continuar',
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
      loadedOnce.current = false;
      setAuthStatus('unauthenticated');
      setState(null);
      setBanner(null);
    }
  };

  const universalUrl =
    typeof window === 'undefined' ? '/' : `${window.location.origin}/`;

  const copyUniversalLink = async () => {
    try {
      await navigator.clipboard.writeText(universalUrl);
      setCopiedUniversal(true);
      window.setTimeout(() => setCopiedUniversal(false), 2000);
    } catch {
      setBanner({ type: 'error', text: 'No se pudo copiar el enlace.' });
    }
  };

  const universalWhatsAppUrl = () => {
    const budget = state
      ? formatBudgetRange(
          state.settings.budgetMin,
          state.settings.budgetMax,
          state.settings.currency,
        )
      : '';
    const msg = `🎁 ¡Bienvenidos a nuestro Giftopia (Amigo Secreto familiar)! Presupuesto: ${budget}.\n\nEntra al enlace familiar, toca tu nombre para bloquearlo y escribe el regalo que deseas:\n${universalUrl}`;
    return `https://wa.me/?text=${encodeURIComponent(msg)}`;
  };

  const handleAddParticipants = (e: FormEvent) => {
    e.preventDefault();
    if (!newNames.trim()) return;

    withDrawInvalidationConfirm('agregar participantes', async () => {
      setAddingParticipants(true);
      setBanner(null);
      try {
        const res = await api.addParticipants(newNames);
        setNewNames('');
        await loadAdminState();

        const parts: string[] = [];
        if (res.added.length > 0) {
          parts.push(
            res.added.length === 1
              ? 'Se agregó 1 participante.'
              : `Se agregaron ${res.added.length} participantes.`,
          );
        }
        if (res.skipped.length > 0) parts.push(`Ya existían: ${res.skipped.join(', ')}.`);
        if (res.drawInvalidated) parts.push('El sorteo anterior fue invalidado.');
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
    withDrawInvalidationConfirm(`eliminar a ${name}`, async () => {
      setBanner(null);
      try {
        const res = await api.deleteParticipant(id);
        setGroupSelectedIds((prev) => prev.filter((item) => item !== id));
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
          text: err instanceof ApiError ? err.message : 'No se pudo eliminar al participante.',
        });
      }
    });
  };

  const handleAddRelationship = async (e: FormEvent) => {
    e.preventDefault();
    if (!relParentId || !relChildId || relParentId === relChildId) return;
    setSavingTreeEdge(true);
    setBanner(null);
    try {
      await api.addRelationship(relParentId, relChildId, 'parent', Number(relOrder) || 0);
      setRelChildId('');
      await loadAdminState();
      setBanner({ type: 'success', text: 'Relación del árbol guardada.' });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'No se pudo guardar la relación.',
      });
    } finally {
      setSavingTreeEdge(false);
    }
  };

  const handleDeleteRelationship = async (parentId: string, childId: string) => {
    setBanner(null);
    try {
      await api.deleteRelationship(parentId, childId);
      await loadAdminState();
      setBanner({ type: 'success', text: 'Relación eliminada del árbol.' });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'No se pudo eliminar la relación.',
      });
    }
  };

  const handleAddCouple = async (e: FormEvent) => {
    e.preventDefault();
    if (!coupleAId || !coupleBId || coupleAId === coupleBId) return;
    setSavingTreeEdge(true);
    setBanner(null);
    try {
      await api.addCouple(coupleAId, coupleBId);
      setCoupleAId('');
      setCoupleBId('');
      await loadAdminState();
      setBanner({ type: 'success', text: 'Pareja agregada al árbol.' });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'No se pudo guardar la pareja.',
      });
    } finally {
      setSavingTreeEdge(false);
    }
  };

  const handleDeleteCouple = async (aId: string, bId: string) => {
    setBanner(null);
    try {
      await api.deleteCouple(aId, bId);
      await loadAdminState();
      setBanner({ type: 'success', text: 'Pareja eliminada del árbol.' });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'No se pudo eliminar la pareja.',
      });
    }
  };

  const handleAddPairExclusion = (e: FormEvent) => {
    e.preventDefault();
    if (!giverId || !receiverId || giverId === receiverId) return;

    withDrawInvalidationConfirm('agregar esta exclusión', async () => {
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
            : 'Exclusión agregada.',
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

    withDrawInvalidationConfirm('agregar este grupo', async () => {
      setSavingExclusion(true);
      setBanner(null);
      try {
        const res = await api.addGroupExclusion(groupSelectedIds);
        setGroupSelectedIds([]);
        await loadAdminState();
        setBanner({
          type: res.drawInvalidated ? 'warning' : 'success',
          text: res.drawInvalidated
            ? `Grupo guardado (${res.count} reglas). El sorteo anterior fue invalidado.`
            : `Grupo guardado (${res.count} reglas).`,
        });
      } catch (err) {
        setBanner({
          type: 'error',
          text: err instanceof ApiError ? err.message : 'No se pudo guardar el grupo.',
        });
      } finally {
        setSavingExclusion(false);
      }
    });
  };

  const handleDeleteExclusion = (item: DisplayExclusion) => {
    withDrawInvalidationConfirm(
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
      await api.updateSettings(
        Number(budgetMin),
        Number(budgetMax),
        state?.settings.currency ?? 'CRC',
        eventDate,
        eventLabel,
      );
      await loadAdminState();
      setBanner({ type: 'success', text: 'Presupuesto y fecha del intercambio actualizados.' });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'No se pudieron guardar los ajustes.',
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
      setConfetti((c) => c + 1);
      setBanner({
        type: 'success',
        text: `¡Sorteo ejecutado para ${res.participantCount} integrantes! Cada quien ya puede ver su amigo secreto en /yo.`,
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
    if (state?.hasDraw) return;
    setConfirmState({
      title: '¿Realizar el sorteo oficial?',
      description:
        'El sorteo oficial solo se realiza UNA única vez y después quedará bloqueado para que nadie cambie por accidente a quién le tocó quién. ¿Confirmas que todos los participantes y exclusiones están listos?',
      confirmLabel: 'Sí, hacer el sorteo oficial',
      action: executeDraw,
    });
  };

  const handleResetAllClick = () => {
    setConfirmState({
      title: '¿Reiniciar sorteo y personas bloqueadas?',
      description:
        'Esto borrará el sorteo actual y liberará TODOS los nombres bloqueados (cerrando las sesiones actuales para empezar de cero). La lista de participantes, familias, deseos y exclusiones se conservan.',
      confirmLabel: 'Sí, reiniciar sorteo y bloqueos',
      action: async () => {
        setBanner(null);
        try {
          await api.resetAll();
          await loadAdminState();
          setBanner({
            type: 'warning',
            text: 'Sorteo reiniciado y todas las personas quedaron libres nuevamente.',
          });
        } catch (err) {
          setBanner({
            type: 'error',
            text: err instanceof ApiError ? err.message : 'No se pudo reiniciar.',
          });
        }
      },
    });
  };

  const handleReleaseClick = (participantId: string, name: string) => {
    setConfirmState({
      title: `¿Liberar a ${name}?`,
      description: `Se cerrará la sesión actual de ${name} y su tarjeta volverá a quedar libre en el árbol familiar para que pueda elegirse de nuevo. (Sus deseos y el sorteo se conservan).`,
      confirmLabel: `Sí, liberar a ${name}`,
      action: async () => {
        setBanner(null);
        try {
          await api.releaseParticipant(participantId);
          await loadAdminState();
          setBanner({ type: 'warning', text: `${name} quedó libre nuevamente en el árbol.` });
        } catch (err) {
          setBanner({
            type: 'error',
            text: err instanceof ApiError ? err.message : 'No se pudo liberar el nombre.',
          });
        }
      },
    });
  };

  const handleRegenerateClick = (participantId: string, name: string) => {
    setConfirmState({
      title: `¿Regenerar código de ${name}?`,
      description: `El código de recuperación anterior de ${name} dejará de funcionar y se generará uno nuevo de 6 caracteres para que se lo entregues en privado.`,
      confirmLabel: 'Sí, generar nuevo código',
      action: async () => {
        setBanner(null);
        try {
          const res = await api.regenerateCode(participantId);
          setRegeneratedModal({
            participantId: res.participantId,
            participantName: res.participantName,
            recoveryCode: res.recoveryCode,
          });
        } catch (err) {
          setBanner({
            type: 'error',
            text: err instanceof ApiError ? err.message : 'No se pudo regenerar el código.',
          });
        }
      },
    });
  };

  const copyRegenValue = async (text: string, type: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedRegen(type);
      window.setTimeout(() => setCopiedRegen((c) => (c === type ? null : c)), 2000);
    } catch {
      // ignore
    }
  };

  const toggleGroupMember = (id: string) => {
    setGroupSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  if (authStatus === 'checking') {
    return (
      <div className="relative flex min-h-screen items-center justify-center p-4">
        <Doodles />
        <div className="card-brut flex animate-pop items-center gap-3 px-6 py-4">
          <Loader2 className="h-5 w-5 animate-spin text-tomato" aria-hidden="true" />
          <span className="font-display text-lg font-extrabold">Verificando sesión...</span>
        </div>
      </div>
    );
  }

  if (authStatus === 'unauthenticated') {
    return (
      <PageShell>
        <main className="mx-auto max-w-md px-4 pb-16 pt-6">
          <div className="card-brut relative animate-rise p-7 pt-9 shadow-brut-xl sm:p-9 sm:pt-10">
            <span className="tape left-1/2 -ml-10 -top-3 -rotate-2" />
            <div className="flex h-14 w-14 -rotate-6 items-center justify-center rounded-full border-2 border-ink bg-mustard text-coal shadow-brut-sm">
              <Lock className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="mt-5 text-5xl font-extrabold leading-[0.95] tracking-tight">
              Panel del <span className="mark">organizador</span>
            </h1>
            <p className="mt-3 text-sm font-medium text-ink/70">
              Administra el árbol familiar, exclusiones, presupuesto, sorteo y códigos de
              recuperación sin ver los resultados.
            </p>

            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              <div>
                <label htmlFor="admin-password" className="label">
                  Contraseña
                </label>
                <input
                  id="admin-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••"
                  className="field mt-1.5"
                />
              </div>

              {loginError && (
                <div
                  role="alert"
                  className="flex animate-pop items-center gap-2 rounded-xl border-2 border-ink bg-bubble px-4 py-3 text-sm font-bold text-coal"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {loginError}
                </div>
              )}

              <button type="submit" disabled={loginLoading} className="btn btn-tomato w-full">
                {loginLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Entrando...
                  </>
                ) : (
                  <>
                    Entrar
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </form>
          </div>
        </main>
      </PageShell>
    );
  }

  const participants = state?.participants ?? [];
  const relationships = state?.relationships ?? [];
  const couples = state?.couples ?? [];
  const claims = state?.claims ?? [];
  const hasDraw = state?.hasDraw ?? false;
  const bannerColor =
    banner?.type === 'success'
      ? 'bg-mint'
      : banner?.type === 'warning'
        ? 'bg-mustard'
        : 'bg-bubble';

  return (
    <div className="relative min-h-screen overflow-x-clip pb-24">
      <Doodles />
      <ConfettiBurst trigger={confetti} />

      <header className="sticky top-0 z-30 border-b-2 border-ink bg-paper/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <BrandMark subtitle="panel del organizador" to="/?arbol=1" />
          <div className="flex items-center gap-2">
            <Link to="/?arbol=1" className="btn btn-card btn-sm hidden sm:inline-flex">
              <Trees className="h-3.5 w-3.5" aria-hidden="true" />
              Árbol
            </Link>
            <Link to="/demo" className="btn btn-card btn-sm hidden md:inline-flex">
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              Demo /yo
            </Link>
            <ThemeToggle />
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="btn btn-card btn-sm"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Salir</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-8 px-4 pt-6 sm:px-6">
        {/* Tarjeta del ENLACE UNIVERSAL FAMILIAR */}
        <section className="card-brut animate-rise bg-[#DDF3E4] p-5 text-coal sm:p-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <span className="label text-[#2F855A]">Enlace universal para toda la familia</span>
              <h1 className="mt-1 text-2xl font-extrabold leading-tight sm:text-3xl">
                Comparte este único enlace en el grupo familiar
              </h1>
              <p className="mt-1 font-mono text-xs font-bold break-all text-coal/80">
                {universalUrl}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => void copyUniversalLink()}
                className="btn btn-card btn-sm"
              >
                {copiedUniversal ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    ¡Copiado!
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Copiar enlace
                  </>
                )}
              </button>
              <a
                href={universalWhatsAppUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-mustard btn-sm"
              >
                <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                Enviar al grupo WhatsApp
              </a>
            </div>
          </div>
        </section>

        {/* Resumen */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-5">
          <div className="card-brut -rotate-1 bg-mustard p-4 text-coal">
            <p className="label !text-[10px]">reclamados</p>
            <p className="mt-1 font-display text-4xl font-extrabold leading-none sm:text-5xl">
              {claims.length}/{participants.length}
            </p>
          </div>
          <div className="card-brut rotate-1 bg-mint p-4 text-coal">
            <p className="label !text-[10px]">deseos listos</p>
            <p className="mt-1 font-display text-4xl font-extrabold leading-none sm:text-5xl">
              {participants.filter((p) => p.hasWish).length}/{participants.length}
            </p>
          </div>
          <div className="card-brut -rotate-1 bg-bubble p-4 text-coal">
            <p className="label !text-[10px]">exclusiones</p>
            <p className="mt-1 font-display text-4xl font-extrabold leading-none sm:text-5xl">
              <CountUp value={displayExclusions.length} />
            </p>
          </div>
          <div className="card-brut rotate-1 bg-card p-4 text-ink">
            <p className="label !text-[10px]">sorteo</p>
            <p className="mt-1 font-display text-2xl font-extrabold leading-none sm:text-3xl">
              {hasDraw ? 'Activo ✦' : 'Pendiente'}
            </p>
          </div>
        </section>

        {banner && (
          <div
            role="status"
            className={`flex animate-pop items-start justify-between gap-3 rounded-xl border-2 border-ink px-4 py-3 text-sm font-bold text-coal shadow-brut-sm ${bannerColor}`}
          >
            <div className="flex items-start gap-2.5">
              {banner.type === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>{banner.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setBanner(null)}
              aria-label="Cerrar aviso"
              className="shrink-0 rounded-md p-0.5"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="grid items-start gap-6 lg:grid-cols-2">
          {/* 1. Participantes */}
          <Panel n="1" title="Participantes" color="bg-mustard" count={participants.length}>
            {hasDraw ? (
              <p className="rounded-xl border-2 border-dashed border-ink/35 bg-paper/60 px-3.5 py-2.5 text-xs font-bold text-ink/75 dark:bg-black/20">
                🔒 Lista bloqueada porque el sorteo oficial ya fue realizado.
              </p>
            ) : (
              <form onSubmit={handleAddParticipants} className="space-y-3">
                <div>
                  <label htmlFor="new-participants" className="label">
                    Agregar nombres (coma o salto de línea)
                  </label>
                  <textarea
                    id="new-participants"
                    rows={2}
                    value={newNames}
                    onChange={(e) => setNewNames(e.target.value)}
                    placeholder={'Laura, Carlos\nSofía'}
                    className="field mt-1.5 resize-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={addingParticipants || !newNames.trim()}
                  className="btn btn-card btn-sm"
                >
                  {addingParticipants ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  Agregar a la familia
                </button>
              </form>
            )}

            <div className="mt-5">
              {participants.length === 0 ? (
                <p className="text-sm font-medium text-ink/60">Aún no hay participantes.</p>
              ) : (
                <ul className="flex flex-wrap gap-2">
                  {participants.map((p) => (
                    <li key={p.id} className="chip gap-2 py-1 pl-1.5 pr-2.5">
                      <span
                        className={`flex h-6 w-6 items-center justify-center rounded-full border-2 border-ink font-display text-[10px] font-extrabold ${avatarClass(p.name)}`}
                      >
                        {initials(p.name)}
                      </span>
                      {p.name}
                      {!hasDraw && (
                        <button
                          type="button"
                          onClick={() => handleDeleteParticipant(p.id, p.name)}
                          aria-label={`Eliminar a ${p.name}`}
                          className="-mr-1 flex h-5 w-5 items-center justify-center rounded-full text-ink/50 transition hover:bg-tomato hover:text-white"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Panel>

          {/* 2. Árbol y Relaciones */}
          <Panel
            n="2"
            title="Árbol y relaciones"
            color="bg-[#DDF3E4]"
            count={`${relationships.length} + ${couples.length}♥`}
            delay={70}
          >
            <div className="inline-flex rounded-xl border-2 border-ink bg-card p-1">
              <button
                type="button"
                onClick={() => setTreeTab('rel')}
                className={`rounded-lg px-3 py-1.5 font-display text-xs font-extrabold uppercase transition-colors ${
                  treeTab === 'rel' ? 'bg-mustard text-coal' : 'text-ink/60 hover:text-ink'
                }`}
              >
                Padres / Hijos
              </button>
              <button
                type="button"
                onClick={() => setTreeTab('couple')}
                className={`rounded-lg px-3 py-1.5 font-display text-xs font-extrabold uppercase transition-colors ${
                  treeTab === 'couple' ? 'bg-mustard text-coal' : 'text-ink/60 hover:text-ink'
                }`}
              >
                Parejas ({couples.length})
              </button>
            </div>

            {treeTab === 'rel' ? (
              <>
                <form onSubmit={handleAddRelationship} className="mt-4 space-y-3">
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <div>
                      <label htmlFor="rel-parent" className="label">
                        Mamá / Papá
                      </label>
                      <select
                        id="rel-parent"
                        value={relParentId}
                        onChange={(e) => setRelParentId(e.target.value)}
                        className="field mt-1"
                      >
                        <option value="">Elegir...</option>
                        {participants.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="rel-child" className="label">
                        Hijo / Hija
                      </label>
                      <select
                        id="rel-child"
                        value={relChildId}
                        onChange={(e) => setRelChildId(e.target.value)}
                        className="field mt-1"
                      >
                        <option value="">Elegir...</option>
                        {participants
                          .filter((p) => p.id !== relParentId)
                          .map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="rel-order" className="label">
                      Orden de familia
                    </label>
                    <input
                      id="rel-order"
                      type="number"
                      min={0}
                      max={99}
                      value={relOrder}
                      onChange={(e) => setRelOrder(e.target.value)}
                      className="field mt-1"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={savingTreeEdge || !relParentId || !relChildId}
                    className="btn btn-card btn-sm"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Guardar vínculo
                  </button>
                </form>

                <ul className="mt-4 max-h-48 space-y-1.5 overflow-y-auto pr-1">
                  {relationships.map((r) => {
                    const pName = participantById.get(r.parentId) ?? '?';
                    const cName = participantById.get(r.childId) ?? '?';
                    return (
                      <li
                        key={`${r.parentId}-${r.childId}`}
                        className="flex items-center justify-between gap-2 rounded-lg border-2 border-ink bg-card px-3 py-1.5 text-xs font-bold"
                      >
                        <span className="truncate font-mono">
                          {pName} → {cName}{' '}
                          <span className="text-ink/50">#{r.sortOrder}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleDeleteRelationship(r.parentId, r.childId)}
                          aria-label={`Eliminar vínculo ${pName} a ${cName}`}
                          className="rounded p-1 text-ink/50 hover:bg-tomato hover:text-white"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </>
            ) : (
              <>
                <form onSubmit={handleAddCouple} className="mt-4 space-y-3">
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <div>
                      <label htmlFor="couple-a" className="label">
                        Integrante A
                      </label>
                      <select
                        id="couple-a"
                        value={coupleAId}
                        onChange={(e) => setCoupleAId(e.target.value)}
                        className="field mt-1"
                      >
                        <option value="">Elegir...</option>
                        {participants.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="couple-b" className="label">
                        Integrante B
                      </label>
                      <select
                        id="couple-b"
                        value={coupleBId}
                        onChange={(e) => setCoupleBId(e.target.value)}
                        className="field mt-1"
                      >
                        <option value="">Elegir...</option>
                        {participants
                          .filter((p) => p.id !== coupleAId)
                          .map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                      </select>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={savingTreeEdge || !coupleAId || !coupleBId}
                    className="btn btn-card btn-sm"
                  >
                    <Heart className="h-3.5 w-3.5 text-tomato" aria-hidden="true" />
                    Unir pareja
                  </button>
                </form>

                <ul className="mt-4 space-y-1.5">
                  {couples.map((c) => {
                    const aName = participantById.get(c.aId) ?? '?';
                    const bName = participantById.get(c.bId) ?? '?';
                    return (
                      <li
                        key={`${c.aId}-${c.bId}`}
                        className="flex items-center justify-between gap-2 rounded-lg border-2 border-ink bg-card px-3 py-1.5 text-xs font-bold"
                      >
                        <span className="font-mono">
                          {aName} ♥ {bName}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleDeleteCouple(c.aId, c.bId)}
                          aria-label={`Eliminar pareja ${aName} y ${bName}`}
                          className="rounded p-1 text-ink/50 hover:bg-tomato hover:text-white"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </Panel>

          {/* 3. Exclusiones */}
          <Panel
            n="3"
            title="Exclusiones"
            color="bg-mint"
            count={displayExclusions.length}
            delay={90}
          >
            {hasDraw ? (
              <p className="rounded-xl border-2 border-dashed border-ink/35 bg-paper/60 px-3.5 py-2.5 text-xs font-bold text-ink/75 dark:bg-black/20">
                🔒 Exclusiones bloqueadas porque el sorteo oficial ya fue realizado.
              </p>
            ) : (
              <>
                <div className="inline-flex rounded-xl border-2 border-ink bg-card p-1">
                  {(
                    [
                      ['pair', 'Pareja A / B'],
                      ['group', 'Grupo'],
                    ] as const
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setExclusionMode(mode)}
                      aria-pressed={exclusionMode === mode}
                      className={`rounded-lg px-3.5 py-1.5 font-display text-xs font-extrabold uppercase tracking-wide transition-colors ${
                        exclusionMode === mode ? 'bg-mustard text-coal' : 'text-ink/60 hover:text-ink'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {exclusionMode === 'pair' ? (
                  <form onSubmit={handleAddPairExclusion} className="mt-4 space-y-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label htmlFor="ex-giver" className="label">
                          Persona A
                        </label>
                        <select
                          id="ex-giver"
                          value={giverId}
                          onChange={(e) => setGiverId(e.target.value)}
                          className="field mt-1.5"
                        >
                          <option value="">Elegir...</option>
                          {participants.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="ex-receiver" className="label">
                          Persona B
                        </label>
                        <select
                          id="ex-receiver"
                          value={receiverId}
                          onChange={(e) => setReceiverId(e.target.value)}
                          className="field mt-1.5"
                        >
                          <option value="">Elegir...</option>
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

                    <label className="flex cursor-pointer items-center gap-2.5 text-sm font-bold">
                      <input
                        type="checkbox"
                        checked={bidirectional}
                        onChange={(e) => setBidirectional(e.target.checked)}
                        className="h-5 w-5 rounded border-2 border-ink accent-tomato"
                      />
                      En ambos sentidos
                    </label>

                    <button
                      type="submit"
                      disabled={savingExclusion || !giverId || !receiverId || giverId === receiverId}
                      className="btn btn-card btn-sm"
                    >
                      {savingExclusion ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      Agregar exclusión
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleAddGroupExclusion} className="mt-4 space-y-3">
                    <p className="text-sm font-medium text-ink/70">
                      Toca a 2 o más personas que no pueden regalarse entre sí:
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
                            className={`chip text-xs transition-all active:scale-95 ${
                              selected ? 'bg-tomato text-white' : 'hover:bg-mustard hover:text-coal'
                            }`}
                          >
                            {selected && <Check className="h-3 w-3" aria-hidden="true" />}
                            {p.name}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="submit"
                        disabled={savingExclusion || groupSelectedIds.length < 2}
                        className="btn btn-card btn-sm"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        Guardar grupo ({groupSelectedIds.length})
                      </button>
                      {groupSelectedIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setGroupSelectedIds([])}
                          className="text-xs font-bold underline"
                        >
                          limpiar
                        </button>
                      )}
                    </div>
                  </form>
                )}
              </>
            )}

            <ul className="mt-5 max-h-52 space-y-1.5 overflow-y-auto pr-1">
              {displayExclusions.length === 0 ? (
                <li className="text-sm font-medium text-ink/60">Sin exclusiones.</li>
              ) : (
                displayExclusions.map((item) => (
                  <li
                    key={item.key}
                    className="flex items-center justify-between gap-2 rounded-lg border-2 border-ink bg-card px-3 py-1.5"
                  >
                    <span className="flex min-w-0 items-center gap-2 font-mono text-xs font-bold">
                      <span className="truncate">{item.giverName}</span>
                      {item.bidirectional ? (
                        <ArrowLeftRight
                          className="h-3.5 w-3.5 shrink-0 text-tomato"
                          aria-label="en ambos sentidos"
                        />
                      ) : (
                        <ArrowRight
                          className="h-3.5 w-3.5 shrink-0 text-cobalt"
                          aria-label="no puede regalar a"
                        />
                      )}
                      <span className="truncate">{item.receiverName}</span>
                    </span>
                    {!hasDraw && (
                      <button
                        type="button"
                        onClick={() => handleDeleteExclusion(item)}
                        aria-label={`Eliminar exclusión entre ${item.giverName} y ${item.receiverName}`}
                        className="shrink-0 rounded-md p-1 text-ink/50 hover:bg-tomato hover:text-white"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </li>
                ))
              )}
            </ul>
          </Panel>

          {/* 4. Presupuesto y Sorteo */}
          <div className="space-y-6">
            <Panel
              n="4"
              title={`Presupuesto y fecha`}
              color="bg-bubble"
              delay={60}
            >
              <div className="flex justify-center py-1">
                <span className="relative inline-flex max-w-full -rotate-1 items-center whitespace-nowrap border-2 border-ink bg-mustard py-2.5 pl-8 pr-4 font-display text-2xl font-extrabold text-coal shadow-brut [clip-path:polygon(16px_0,100%_0,100%_100%,16px_100%,0_50%)]">
                  <span
                    aria-hidden="true"
                    className="absolute left-3 top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full border-2 border-ink bg-paper"
                  />
                  {formatBudgetRange(
                    Number(budgetMin) || 0,
                    Number(budgetMax) || 0,
                    state?.settings.currency ?? 'CRC',
                  )}
                </span>
              </div>

              <form onSubmit={handleSaveSettings} className="mt-4 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="budget-min" className="label">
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
                      className="field mt-1"
                    />
                  </div>
                  <div>
                    <label htmlFor="budget-max" className="label">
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
                      className="field mt-1"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="event-date" className="label">
                      Fecha del intercambio
                    </label>
                    <input
                      id="event-date"
                      type="date"
                      required
                      value={eventDate}
                      onChange={(e) => setEventDate(e.target.value)}
                      className="field mt-1"
                    />
                  </div>
                  <div>
                    <label htmlFor="event-label" className="label">
                      Nombre del evento
                    </label>
                    <input
                      id="event-label"
                      type="text"
                      maxLength={80}
                      value={eventLabel}
                      onChange={(e) => setEventLabel(e.target.value)}
                      placeholder="Intercambio de Navidad"
                      className="field mt-1"
                    />
                  </div>
                </div>

                <button type="submit" disabled={savingSettings} className="btn btn-card btn-sm">
                  {savingSettings ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  Guardar ajustes
                </button>
              </form>
            </Panel>

            <Panel n="5" title="Sorteo a ciegas" color="bg-cobalt text-white" delay={120}>
              <p className="flex items-start gap-2.5 text-sm font-medium leading-relaxed text-ink/80">
                <EyeOff className="mt-0.5 h-4 w-4 shrink-0 text-tomato" aria-hidden="true" />
                <span>
                  El organizador <strong>jamás</strong> recibe las asignaciones. Cada familiar las
                  descubre en su propio navegador (`/yo`).
                </span>
              </p>

              {hasDraw && (
                <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
                  <span className="inline-block animate-stamp rounded-md border-[3px] border-tomato px-2.5 py-1 font-display text-base font-extrabold uppercase tracking-widest text-tomato">
                    sorteado
                  </span>
                  {state?.settings.drawnAt && (
                    <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-ink/60">
                      {formatDateTimeEs(state.settings.drawnAt)}
                    </span>
                  )}
                </div>
              )}

              {hasDraw ? (
                <div className="mt-5 flex items-center justify-center gap-2 rounded-xl border-2 border-ink bg-mint px-4 py-3.5 font-display text-sm font-extrabold uppercase tracking-wide text-coal">
                  <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Sorteo único completado y protegido
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleDrawClick}
                  disabled={runningDraw || participants.length < 2}
                  className="btn btn-tomato mt-5 w-full py-3.5 text-base"
                >
                  {runningDraw ? (
                    <>
                      <ShuffleLoader />
                      Barajando...
                    </>
                  ) : (
                    '¡Realizar sorteo oficial (1 sola vez)!'
                  )}
                </button>
              )}
              <button
                type="button"
                disabled={!hasDraw && claims.length === 0}
                onClick={handleResetAllClick}
                className="btn btn-card btn-sm mt-3 w-full text-tomato"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reiniciar sorteo y personas bloqueadas
              </button>
            </Panel>
          </div>
        </div>

        {/* 6. Gestión de identidades reclamadas y progreso de deseos */}
        <Reveal>
          <section className="card-brut p-5 sm:p-7">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-3xl font-extrabold leading-none tracking-tight sm:text-4xl">
                  Identidades y <span className="font-hand text-4xl font-bold text-tomato">deseos</span>
                </h2>
                <p className="mt-1.5 text-sm font-medium text-ink/70">
                  Mira quién ya eligió su nombre y quién ya anotó su deseo (sin spoilers). También
                  puedes <strong>Liberar</strong> o <strong>Regenerar código</strong>.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {participants.some((p) => !p.hasWish) && (
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(
                      `🎁 ¡Recordatorio familiar de Giftopia! Aún faltan por anotar su regalo deseado: ${participants
                        .filter((p) => !p.hasWish)
                        .map((p) => p.name)
                        .join(', ')}.\n\nEntren aquí para ayudarle a su amigo secreto:\n${universalUrl}`,
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-mustard btn-sm"
                  >
                    <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    Recordar deseos pendientes
                  </a>
                )}

                {participants.length > 4 && (
                  <div className="relative w-full sm:w-56">
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/50"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={claimSearch}
                      onChange={(e) => setClaimSearch(e.target.value)}
                      placeholder="Buscar familiar..."
                      aria-label="Buscar familiar"
                      className="field py-2 pl-9 text-sm"
                    />
                  </div>
                )}
              </div>
            </div>

            <ul className="mt-6 grid gap-4 sm:grid-cols-2">
              {filteredParticipantsForClaims.map((p) => {
                const claimedAt = claimByParticipantId.get(p.id);
                const isClaimed = Boolean(claimedAt);

                return (
                  <li
                    key={p.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border-2 border-ink bg-card p-4 shadow-brut-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-ink font-display text-sm font-extrabold ${avatarClass(p.name)}`}
                        >
                          {initials(p.name)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-display text-lg font-extrabold leading-tight">
                            {p.name}
                          </p>
                          <p className="font-mono text-[11px] text-ink/60">
                            {isClaimed && claimedAt
                              ? `Reclamado: ${formatDateTimeEs(claimedAt)}`
                              : 'Sin reclamar aún'}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span
                          className={`rounded-full border-2 border-ink px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-coal ${
                            isClaimed ? 'bg-mint' : 'bg-mustard/60'
                          }`}
                        >
                          {isClaimed ? 'bloqueado' : 'libre'}
                        </span>
                        <span
                          className={`rounded-full border border-ink/50 px-2 py-0.5 font-mono text-[9px] font-bold uppercase ${
                            p.hasWish
                              ? 'bg-[#DDF3E4] text-[#2F855A]'
                              : 'bg-stone-200 text-stone-600 dark:bg-zinc-800 dark:text-zinc-400'
                          }`}
                        >
                          {p.hasWish ? '✓ deseo listo' : '⏳ falta deseo'}
                        </span>
                      </div>
                    </div>

                    {isClaimed && (
                      <div className="flex flex-wrap gap-2 border-t-2 border-dashed border-ink/25 pt-3">
                        <button
                          type="button"
                          onClick={() => handleRegenerateClick(p.id, p.name)}
                          className="btn btn-sm btn-mustard flex-1"
                        >
                          <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                          Regenerar código
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReleaseClick(p.id, p.name)}
                          className="btn btn-sm btn-card flex-1"
                        >
                          <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                          Liberar
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        </Reveal>
      </main>

      {/* Modal con nuevo código regenerado para entregar en privado */}
      {regeneratedModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-coal/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="regen-modal-title"
        >
          <div className="card-brut relative w-full max-w-md animate-pop bg-card p-6 pt-8 text-ink shadow-brut-xl">
            <span className="tape left-1/2 -ml-10 -top-3 rotate-2" />
            <button
              type="button"
              onClick={() => setRegeneratedModal(null)}
              aria-label="Cerrar"
              className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-lg border-2 border-ink bg-card text-ink"
            >
              <X className="h-4 w-4" />
            </button>

            <span className="label text-tomato">Entrega privada</span>
            <h2 id="regen-modal-title" className="mt-1 text-2xl font-extrabold">
              Nuevo código para {regeneratedModal.participantName}
            </h2>
            <p className="mt-2 text-xs font-medium text-ink/75">
              Envíaselo únicamente a {regeneratedModal.participantName} por mensaje directo. Su
              código anterior quedó invalidado.
            </p>

            <div className="mt-4 flex justify-center gap-1.5">
              {regeneratedModal.recoveryCode.split('').map((ch, idx) => (
                <span
                  key={`${ch}-${idx}`}
                  className="flex h-12 w-10 items-center justify-center rounded-xl border-2 border-ink bg-mustard font-mono text-2xl font-bold text-coal shadow-brut-sm"
                >
                  {ch}
                </span>
              ))}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void copyRegenValue(regeneratedModal.recoveryCode, 'code')}
                className="btn btn-sm btn-card"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                {copiedRegen === 'code' ? '¡Copiado!' : 'Copiar código'}
              </button>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(
                  `Hola ${regeneratedModal.participantName} 🎁 Aquí tienes tu nuevo código de recuperación de Giftopia: ${regeneratedModal.recoveryCode}\nEnlace directo: ${universalUrl.replace(/\/$/, '')}/r/${regeneratedModal.participantId}#${regeneratedModal.recoveryCode}`,
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-sm btn-mint"
              >
                <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                Enviar WhatsApp
              </a>
            </div>

            <button
              type="button"
              onClick={() =>
                void copyRegenValue(
                  `${universalUrl.replace(/\/$/, '')}/r/${regeneratedModal.participantId}#${regeneratedModal.recoveryCode}`,
                  'link',
                )
              }
              className="mt-2.5 w-full rounded-xl border-2 border-dashed border-ink/50 px-3 py-2 font-mono text-[11px] font-bold"
            >
              {copiedRegen === 'link'
                ? '✓ Enlace /r/...#CÓDIGO copiado'
                : 'Copiar enlace directo /r/...#CÓDIGO'}
            </button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title ?? ''}
        description={confirmState?.description ?? ''}
        confirmLabel={confirmState?.confirmLabel}
        busy={confirmBusy}
        onConfirm={() => void handleConfirmProceed()}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}
