import { useMemo, useState } from 'react';
import { CheckCircle2, KeyRound, Lock, Search, Sparkles, Users } from 'lucide-react';
import {
  ROOT_PALETTE,
  buildStructuredFamilyTree,
  type BranchPalette,
  type TreeCoupleEdge,
  type TreeParticipantNode,
  type TreeRelationshipEdge,
} from '../../lib/tree-layout';
import { initials } from '../utils';

interface FamilyTreeSvgProps {
  participants: TreeParticipantNode[];
  relationships: TreeRelationshipEdge[];
  couples: TreeCoupleEdge[];
  currentSessionParticipantId?: string | null;
  onSelectAvailable: (person: TreeParticipantNode) => void;
  onSelectClaimed: (person: TreeParticipantNode) => void;
  onGoToMine?: () => void;
}

interface PersonNodeCardProps {
  person: TreeParticipantNode;
  palette: BranchPalette;
  isCurrentUser: boolean;
  onSelectAvailable: (p: TreeParticipantNode) => void;
  onSelectClaimed: (p: TreeParticipantNode) => void;
  onGoToMine?: () => void;
}

function PersonNodeCard({
  person,
  palette,
  isCurrentUser,
  onSelectAvailable,
  onSelectClaimed,
  onGoToMine,
}: PersonNodeCardProps) {
  if (isCurrentUser) {
    return (
      <button
        type="button"
        onClick={onGoToMine}
        className="group relative flex w-full items-center gap-3 rounded-xl border-2 border-ink bg-mustard p-3 text-left text-coal shadow-brut-sm transition-all hover:-translate-y-0.5 hover:shadow-brut active:translate-y-0.5"
      >
        <span
          style={{ backgroundColor: palette.badgeBg }}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-ink font-display text-sm font-extrabold text-white"
        >
          {initials(person.name)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-display text-base font-extrabold leading-tight">
            {person.name}
          </span>
          <span className="mt-0.5 inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase text-coal">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ¡Eres tú! Ver mi sobre →
          </span>
        </span>
      </button>
    );
  }

  if (person.claimed) {
    return (
      <button
        type="button"
        onClick={() => onSelectClaimed(person)}
        className="group relative flex w-full items-center gap-3 rounded-xl border-2 border-ink/40 bg-stone-200/85 p-3 text-left text-stone-600 transition-all hover:border-ink hover:bg-stone-200 active:scale-[0.99] dark:border-white/20 dark:bg-zinc-800/85 dark:text-zinc-400 dark:hover:bg-zinc-800"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-ink/35 bg-stone-300 text-stone-600 dark:border-white/20 dark:bg-zinc-700 dark:text-zinc-300">
          <Lock className="h-4 w-4" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="truncate font-display text-base font-bold leading-tight">
              {person.name}
            </span>
            <span className="rounded bg-stone-300 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-stone-700 dark:bg-zinc-700 dark:text-zinc-300">
              ocupado
            </span>
          </span>
          <span className="mt-0.5 inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-wide text-cobalt underline decoration-2 underline-offset-2 dark:text-mustard">
            <KeyRound className="h-3 w-3 shrink-0" aria-hidden="true" />
            Ya soy yo: ingresar mi código
          </span>
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onSelectAvailable(person)}
      className="group relative flex w-full items-center gap-3 rounded-xl border-2 border-ink bg-card p-3 text-left text-ink shadow-brut-sm transition-all duration-150 hover:-translate-y-0.5 hover:shadow-brut active:translate-y-0.5 active:shadow-none"
    >
      <span
        style={{ backgroundColor: palette.badgeBg }}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-ink font-display text-sm font-extrabold text-white transition-transform group-hover:scale-105"
      >
        {initials(person.name)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-display text-lg font-extrabold leading-tight">
          {person.name}
        </span>
        <span
          style={{ color: palette.stroke }}
          className="mt-0.5 inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-wider dark:!text-mustard"
        >
          <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
          Disponible · tocar
        </span>
      </span>
    </button>
  );
}

/**
 * Selector familiar limpio por núcleos de familia (sin líneas cruzadas ni trazos confusos)
 * + opción de lista alfabética A-Z y buscador rápido.
 */
export function FamilyTreeSvg({
  participants,
  relationships,
  couples,
  currentSessionParticipantId,
  onSelectAvailable,
  onSelectClaimed,
  onGoToMine,
}: FamilyTreeSvgProps) {
  const [viewMode, setViewMode] = useState<'families' | 'az'>('families');
  const [search, setSearch] = useState('');

  const tree = useMemo(
    () => buildStructuredFamilyTree(participants, relationships, couples),
    [participants, relationships, couples],
  );

  // Mapa para colorear cada persona con el color de su familia también en la vista A-Z
  const paletteByPersonId = useMemo(() => {
    const map = new Map<string, BranchPalette>();
    if (tree.roots.matriarch) map.set(tree.roots.matriarch.id, ROOT_PALETTE);
    if (tree.roots.partner) map.set(tree.roots.partner.id, ROOT_PALETTE);
    for (const b of tree.branches) {
      map.set(b.primaryMember.id, b.palette);
      if (b.partner) map.set(b.partner.id, b.palette);
      for (const ch of b.children) {
        map.set(ch.id, b.palette);
      }
    }
    return map;
  }, [tree]);

  const sortedParticipants = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('es');
    const filtered = q
      ? participants.filter((p) => p.name.toLocaleLowerCase('es').includes(q))
      : participants;
    return [...filtered].sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }, [participants, search]);

  const showAzList = viewMode === 'az' || search.trim().length > 0;
  const { matriarch, partner } = tree.roots;

  return (
    <div className="space-y-6">
      {/* Barra de vista y búsqueda rápida */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex self-start rounded-xl border-2 border-ink bg-card p-1 shadow-brut-sm">
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setViewMode('families');
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 font-display text-xs font-extrabold uppercase tracking-wide transition-colors ${
              !showAzList ? 'bg-mustard text-coal' : 'text-ink/65 hover:text-ink'
            }`}
          >
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            Por familias
          </button>
          <button
            type="button"
            onClick={() => setViewMode('az')}
            className={`rounded-lg px-3.5 py-1.5 font-display text-xs font-extrabold uppercase tracking-wide transition-colors ${
              showAzList ? 'bg-mustard text-coal' : 'text-ink/65 hover:text-ink'
            }`}
          >
            Lista A–Z ({participants.length})
          </button>
        </div>

        <div className="relative w-full sm:w-64">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/50"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar mi nombre..."
            aria-label="Buscar mi nombre"
            className="field py-2 pl-9 text-sm"
          />
        </div>
      </div>

      {showAzList ? (
        /* VISTA LISTA A-Z */
        sortedParticipants.length === 0 ? (
          <div className="card-brut p-8 text-center">
            <p className="font-display text-lg font-extrabold">
              Nadie coincide con “{search}”.
            </p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {sortedParticipants.map((p) => (
              <PersonNodeCard
                key={p.id}
                person={p}
                palette={paletteByPersonId.get(p.id) ?? ROOT_PALETTE}
                isCurrentUser={currentSessionParticipantId === p.id}
                onSelectAvailable={onSelectAvailable}
                onSelectClaimed={onSelectClaimed}
                onGoToMine={onGoToMine}
              />
            ))}
          </div>
        )
      ) : (
        /* VISTA POR NÚCLEOS FAMILIARES (limpia, sin líneas confusas) */
        <div className="space-y-6">
          {/* Tarjeta superior: Elida y Álvaro */}
          {matriarch && (
            <section
              aria-label={partner ? `${matriarch.name} y ${partner.name}` : matriarch.name}
              className="card-brut overflow-hidden"
            >
              <header
                style={{ backgroundColor: ROOT_PALETTE.bg }}
                className="flex items-center justify-between border-b-2 border-ink px-4 py-2.5 text-coal"
              >
                <h3 className="font-display text-base font-extrabold uppercase tracking-wide">
                  ★ {matriarch.name}
                  {partner ? ` y ${partner.name}` : ''}
                </h3>
                <span className="font-mono text-[10px] font-bold uppercase text-coal/75">
                  cabeza de familia
                </span>
              </header>

              <div className="grid gap-3 p-4 sm:grid-cols-2">
                <PersonNodeCard
                  person={matriarch}
                  palette={ROOT_PALETTE}
                  isCurrentUser={currentSessionParticipantId === matriarch.id}
                  onSelectAvailable={onSelectAvailable}
                  onSelectClaimed={onSelectClaimed}
                  onGoToMine={onGoToMine}
                />
                {partner && (
                  <PersonNodeCard
                    person={partner}
                    palette={ROOT_PALETTE}
                    isCurrentUser={currentSessionParticipantId === partner.id}
                    onSelectAvailable={onSelectAvailable}
                    onSelectClaimed={onSelectClaimed}
                    onGoToMine={onGoToMine}
                  />
                )}
              </div>
            </section>
          )}

          {/* Tarjetas de cada núcleo familiar */}
          {tree.branches.length > 0 && (
            <div className="grid items-start gap-5 md:grid-cols-2">
              {tree.branches.map((branch) => {
                const familyTitle = branch.partner
                  ? `Familia ${branch.primaryMember.name} y ${branch.partner.name}`
                  : branch.children.length > 0
                    ? `Familia de ${branch.primaryMember.name}`
                    : branch.primaryMember.name;

                return (
                  <section
                    key={branch.id}
                    aria-label={familyTitle}
                    className="card-brut overflow-hidden"
                  >
                    <header
                      style={{ backgroundColor: branch.palette.bg }}
                      className="flex items-center justify-between gap-2 border-b-2 border-ink px-4 py-2.5 text-coal"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          style={{ backgroundColor: branch.palette.badgeBg }}
                          className="h-3.5 w-3.5 rounded-full border-2 border-ink"
                          aria-hidden="true"
                        />
                        <h3 className="font-display text-base font-extrabold">{familyTitle}</h3>
                      </div>
                    </header>

                    <div className="space-y-4 p-4">
                      {/* Papás / Cabeza de esta familia */}
                      <div className="space-y-2.5">
                        <PersonNodeCard
                          person={branch.primaryMember}
                          palette={branch.palette}
                          isCurrentUser={
                            currentSessionParticipantId === branch.primaryMember.id
                          }
                          onSelectAvailable={onSelectAvailable}
                          onSelectClaimed={onSelectClaimed}
                          onGoToMine={onGoToMine}
                        />

                        {branch.partner && (
                          <PersonNodeCard
                            person={branch.partner}
                            palette={branch.palette}
                            isCurrentUser={currentSessionParticipantId === branch.partner.id}
                            onSelectAvailable={onSelectAvailable}
                            onSelectClaimed={onSelectClaimed}
                            onGoToMine={onGoToMine}
                          />
                        )}
                      </div>

                      {/* Hijos dentro de la misma tarjeta familiar */}
                      {branch.children.length > 0 && (
                        <div className="rounded-xl border-2 border-dashed border-ink/25 bg-paper/60 p-3 dark:bg-black/20">
                          <p className="mb-2 font-mono text-[10px] font-bold uppercase tracking-widest text-ink/60">
                            {branch.children.length === 1 ? 'Hijo / Hija' : 'Hijos'}
                          </p>
                          <div className="space-y-2">
                            {branch.children.map((child) => (
                              <PersonNodeCard
                                key={child.id}
                                person={child}
                                palette={branch.palette}
                                isCurrentUser={currentSessionParticipantId === child.id}
                                onSelectAvailable={onSelectAvailable}
                                onSelectClaimed={onSelectClaimed}
                                onGoToMine={onGoToMine}
                              />
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </section>
                );
              })}
            </div>
          )}

          {/* Otros integrantes sin asignar a una familia */}
          {tree.unlinked.length > 0 && (
            <section className="card-brut p-4 sm:p-5">
              <h3 className="font-display text-base font-extrabold uppercase">
                Otros participantes
              </h3>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                {tree.unlinked.map((p) => (
                  <PersonNodeCard
                    key={p.id}
                    person={p}
                    palette={ROOT_PALETTE}
                    isCurrentUser={currentSessionParticipantId === p.id}
                    onSelectAvailable={onSelectAvailable}
                    onSelectClaimed={onSelectClaimed}
                    onGoToMine={onGoToMine}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
