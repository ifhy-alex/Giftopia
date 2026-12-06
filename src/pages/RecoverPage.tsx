import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, ArrowRight, KeyRound, Loader2, Trees } from 'lucide-react';
import { api, ApiError } from '../api/client';
import { PageShell } from '../components/PageShell';

/**
 * Ruta /r/:participantId#CODE
 * Prellena el código desde el fragmento `#` de la URL para que NUNCA viaje a los logs del servidor.
 */
export function RecoverPage() {
  const { participantId } = useParams<{ participantId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const hashValue = window.location.hash.replace(/^#/, '').trim().toUpperCase();
    if (hashValue) {
      setCode(hashValue);
    }
  }, []);

  const treeQuery = useQuery({
    queryKey: ['tree'],
    queryFn: () => api.getTree(),
  });

  const personName =
    treeQuery.data?.participants.find((p) => p.id === participantId)?.name ?? null;

  const recoverMutation = useMutation({
    mutationFn: () => {
      if (!participantId) throw new Error('Enlace incompleto.');
      return api.recover(participantId, code);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['me'] });
      await queryClient.invalidateQueries({ queryKey: ['tree'] });
      navigate('/yo', { replace: true });
    },
    onError: (err) => {
      setError(err instanceof ApiError ? err.message : 'No se pudo recuperar la sesión.');
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    recoverMutation.mutate();
  };

  return (
    <PageShell
      subtitle="recuperar sesión"
      actions={
        <Link to="/?arbol=1" className="btn btn-card btn-sm">
          <Trees className="h-3.5 w-3.5" aria-hidden="true" />
          Árbol
        </Link>
      }
    >
      <main className="mx-auto max-w-md px-4 pb-20 pt-8">
        <div className="card-brut relative animate-rise p-6 pt-8 shadow-brut-xl sm:p-8">
          <span className="tape left-1/2 -ml-10 -top-3 -rotate-2" />

          <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-ink bg-mustard px-3 py-1 font-mono text-[10px] font-bold uppercase text-coal">
            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
            Recuperación privada
          </div>

          <h1 className="mt-4 text-4xl font-extrabold leading-tight">
            {personName ? `Recuperar sesión de ${personName}` : 'Recuperar mi sesión'}
          </h1>
          <p className="mt-2 text-sm font-medium text-ink/75">
            Confirma tu código de 6 caracteres para abrir tu sobre secreto en este navegador. Tus
            demás dispositivos seguirán activos.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="hash-code-input" className="label">
                Código de recuperación
              </label>
              <input
                id="hash-code-input"
                type="text"
                required
                maxLength={10}
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="EJ: 7K9M3P"
                className="field mt-1.5 text-center font-mono text-2xl font-bold uppercase tracking-[0.25em]"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl border-2 border-ink bg-bubble px-4 py-3 text-xs font-bold text-coal"
              >
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={recoverMutation.isPending || code.trim().length < 6}
              className="btn btn-tomato w-full text-base"
            >
              {recoverMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Validando código...
                </>
              ) : (
                <>
                  Recuperar y abrir mi sobre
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
