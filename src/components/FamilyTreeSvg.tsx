import { CheckCircle2, KeyRound, Lock, Sparkles } from 'lucide-react';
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
  roleHint?: string;
  isCurrentUser: boolean;
  onSelectAvailable: (p: TreeParticipantNode) => void;
  onSelectClaimed: (p: TreeParticipantNode) => void;
  onGoToMine?: () => void;
}

function PersonNodeCard({
  person,
  palette,
  roleHint,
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
        className="group relative flex w-full items-center gap-3 rounded-2xl border-2 border-ink bg-mustard p-3 text-left text-coal shadow-brut-sm transition-all hover:-translate-y-0.5 hover:shadow-brut active:translate-y-0.5"
      >
        <span
          style={{ backgroundColor: palette.badgeBg }}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-ink font-display text-sm font-extrabold text-white"
        >
          {initials(person.name)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="truncate font-display text-base font-extrabold leading-tight">
              {person.name}
            </span>
            {roleHint && (
              <span className="rounded border border-coal/30 bg-card/70 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase">
                {roleHint}
              </span>
            )}
          </span>
          <span className="mt-1 inline-flex items-center gap-1 font-mono text-[11px] font-bold uppercase text-coal">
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
        className="group relative flex w-full items-center gap-3 rounded-2xl border-2 border-ink/50 bg-stone-200/85 p-3 text-left text-stone-600 transition-all hover:border-ink hover:bg-stone-200 active:scale-[0.99] dark:border-white/25 dark:bg-zinc-800/85 dark:text-zinc-400 dark:hover:bg-zinc-800"
      >
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-ink/40 bg-stone-300 text-stone-600 dark:border-white/25 dark:bg-zinc-700 dark:text-zinc-300">
          <Lock className="h-4 w-4" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="truncate font-display text-base font-bold leading-tight">
              {person.name}
            </span>
            <span className="rounded bg-stone-300/90 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-stone-700 dark:bg-zinc-700 dark:text-zinc-300">
              ocupado
            </span>
          </span>
          <span className="mt-1 inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-wide text-cobalt underline decoration-2 underline-offset-2 dark:text-mustard">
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
      className="group relative flex w-full items-center gap-3 rounded-2xl border-2 border-ink bg-card p-3 text-left text-ink shadow-brut-sm transition-all duration-150 hover:-translate-y-0.5 hover:shadow-brut active:translate-y-0.5 active:shadow-none"
    >
      <span
        style={{ backgroundColor: palette.badgeBg }}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-ink font-display text-sm font-extrabold text-white transition-transform group-hover:scale-105"
      >
        {initials(person.name)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate font-display text-lg font-extrabold leading-tight">
            {person.name}
          </span>
          {roleHint && (
            <span className="rounded border border-ink/30 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-ink/70">
              {roleHint}
            </span>
          )}
        </span>
        <span
          style={{ color: palette.stroke }}
          className="mt-0.5 inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-wider dark:!text-mustard"
        >
          <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
          Libre · tocar para elegir
        </span>
      </span>
    </button>
  );
}

/**
 * Árbol genealógico vertical con conectores SVG propios:
 * - Raíz superior: Elida junto a Álvaro (pareja).
 * - Doble tronco SVG vertical: línea continua desde Elida (sangre) + línea PUNTEADA tenue desde Álvaro (simbólica).
 * - 5 ramas familiares ordenadas de mayor a menor (Kattia, Ericka, Karen+Leo, Andrea, Natalie+Rodrigo),
 *   cada una con su propio color e hijos conectados mediante trazos SVG.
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
  const tree = buildStructuredFamilyTree(participants, relationships, couples);
  const { matriarch, stepPartner } = tree.roots;

  return (
    <div className="space-y-8">
      {/* Leyenda visual rápida */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl border-2 border-ink bg-card px-4 py-2.5 text-xs font-semibold shadow-brut-sm">
        <span className="inline-flex items-center gap-2">
          <svg width="26" height="8" aria-hidden="true">
            <line x1="0" y1="4" x2="26" y2="4" stroke="currentColor" strokeWidth="3" />
          </svg>
          Vínculo directo
        </span>
        {stepPartner && (
          <span className="inline-flex items-center gap-2 text-ink/75">
            <svg width="26" height="8" aria-hidden="true">
              <line
                x1="0"
                y1="4"
                x2="26"
                y2="4"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeDasharray="4 4"
                opacity="0.6"
              />
            </svg>
            Conexión simbólica ({stepPartner.name})
          </span>
        )}
        <span className="inline-flex items-center gap-1.5 text-ink/75">
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          Gris = ya elegido (recuperable con código)
        </span>
      </div>

      {/* 1. Raíz del árbol (Elida + Álvaro) */}
      {matriarch && (
        <div className="relative">
          <div className="card-brut relative overflow-hidden p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-ink bg-mustard px-3 py-0.5 font-mono text-[11px] font-bold uppercase text-coal">
                ★ Raíz de la familia
              </span>
              {stepPartner && (
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-ink/55">
                  pareja
                </span>
              )}
            </div>

            <div className="grid items-center gap-3 sm:grid-cols-[1fr_auto_1fr]">
              <PersonNodeCard
                person={matriarch}
                palette={ROOT_PALETTE}
                roleHint="mamá"
                isCurrentUser={currentSessionParticipantId === matriarch.id}
                onSelectAvailable={onSelectAvailable}
                onSelectClaimed={onSelectClaimed}
                onGoToMine={onGoToMine}
              />

              {stepPartner && (
                <>
                  {/* Conector SVG de pareja entre Elida y Álvaro */}
                  <div className="flex items-center justify-center py-0.5 sm:px-1" aria-hidden="true">
                    <svg className="h-7 w-16 sm:h-8 sm:w-12" viewBox="0 0 48 32" fill="none">
                      <line
                        x1="2"
                        y1="16"
                        x2="46"
                        y2="16"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        strokeDasharray="4 3"
                      />
                      <circle
                        cx="24"
                        cy="16"
                        r="10"
                        className="fill-bubble stroke-ink"
                        strokeWidth="2"
                      />
                      <text
                        x="24"
                        y="20"
                        textAnchor="middle"
                        fontSize="11"
                        fontWeight="bold"
                        fill="#1B1A17"
                      >
                        ♥
                      </text>
                    </svg>
                  </div>

                  <PersonNodeCard
                    person={stepPartner}
                    palette={ROOT_PALETTE}
                    roleHint="pareja"
                    isCurrentUser={currentSessionParticipantId === stepPartner.id}
                    onSelectAvailable={onSelectAvailable}
                    onSelectClaimed={onSelectClaimed}
                    onGoToMine={onGoToMine}
                  />
                </>
              )}
            </div>
          </div>

          {/* Conector SVG troncal de bajada hacia las ramas */}
          {tree.branches.length > 0 && (
            <div className="relative pl-7 pt-2 sm:pl-11">
              {/* Tronco SVG continuo a la izquierda: línea sólida de Elida + línea punteada tenue de Álvaro */}
              <svg
                aria-hidden="true"
                className="pointer-events-none absolute bottom-8 left-2 top-0 w-6 sm:left-4 sm:w-7"
                preserveAspectRatio="none"
              >
                {/* Línea de sangre (Elida) */}
                <line
                  x1="6"
                  y1="0"
                  x2="6"
                  y2="100%"
                  stroke="currentColor"
                  strokeWidth="3"
                />
                {/* Línea simbólica punteada tenue (Álvaro) */}
                {stepPartner && (
                  <line
                    x1="15"
                    y1="0"
                    x2="15"
                    y2="100%"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeDasharray="5 5"
                    opacity="0.38"
                  />
                )}
              </svg>

              {/* Ramas familiares (en orden de mayor a menor: Kattia, Ericka, Karen, Andrea, Natalie) */}
              <div className="space-y-5 pt-3">
                {tree.branches.map((branch, idx) => (
                  <div key={branch.id} className="relative">
                    {/* Codo SVG horizontal desde el tronco hacia la rama */}
                    <svg
                      aria-hidden="true"
                      className="pointer-events-none absolute -left-5 top-6 h-7 w-6 sm:-left-7 sm:w-8"
                      viewBox="0 0 32 28"
                      fill="none"
                    >
                      <path
                        d="M 2 2 Q 2 14 14 14 L 32 14"
                        stroke={branch.palette.stroke}
                        strokeWidth="3"
                        fill="none"
                      />
                      {stepPartner && branch.hasStepLinkFromRoot && (
                        <path
                          d="M 11 2 Q 11 21 20 21 L 32 21"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeDasharray="4 4"
                          opacity="0.38"
                          fill="none"
                        />
                      )}
                    </svg>

                    <section
                      aria-label={`Rama familiar ${branch.primaryMember.name}`}
                      className="card-brut overflow-hidden"
                    >
                      {/* Encabezado con el color propio de cada rama familiar */}
                      <div
                        style={{ backgroundColor: branch.palette.bg }}
                        className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-ink px-4 py-2 text-coal"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            style={{ backgroundColor: branch.palette.badgeBg }}
                            className="inline-flex h-6 w-6 items-center justify-center rounded-full border-2 border-ink font-mono text-xs font-bold text-white"
                          >
                            {idx + 1}
                          </span>
                          <h3 className="font-display text-base font-extrabold">
                            Rama {branch.primaryMember.name}
                            {branch.partner ? ` y ${branch.partner.name}` : ''}
                          </h3>
                        </div>
                        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-coal/75">
                          {branch.children.length === 0
                            ? 'sin hijos'
                            : branch.children.length === 1
                              ? '1 hijo/a'
                              : `${branch.children.length} hijos`}
                        </span>
                      </div>

                      <div className="p-4">
                        {/* Generación 1: Hija + Pareja (si aplica) */}
                        <div
                          className={
                            branch.partner
                              ? 'grid items-center gap-2.5 sm:grid-cols-[1fr_auto_1fr]'
                              : 'max-w-md'
                          }
                        >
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
                            <>
                              <div
                                className="flex items-center justify-center py-0.5"
                                aria-hidden="true"
                              >
                                <svg className="h-6 w-12" viewBox="0 0 44 24" fill="none">
                                  <line
                                    x1="2"
                                    y1="12"
                                    x2="42"
                                    y2="12"
                                    stroke={branch.palette.stroke}
                                    strokeWidth="2.5"
                                  />
                                  <circle
                                    cx="22"
                                    cy="12"
                                    r="8.5"
                                    className="fill-card stroke-ink"
                                    strokeWidth="2"
                                  />
                                  <text
                                    x="22"
                                    y="15.5"
                                    textAnchor="middle"
                                    fontSize="10"
                                    fontWeight="bold"
                                    fill={branch.palette.stroke}
                                  >
                                    ♥
                                  </text>
                                </svg>
                              </div>

                              <PersonNodeCard
                                person={branch.partner}
                                palette={branch.palette}
                                roleHint="pareja"
                                isCurrentUser={currentSessionParticipantId === branch.partner.id}
                                onSelectAvailable={onSelectAvailable}
                                onSelectClaimed={onSelectClaimed}
                                onGoToMine={onGoToMine}
                              />
                            </>
                          )}
                        </div>

                        {/* Generación 2: Nietos/as conectados con ramas SVG */}
                        {branch.children.length > 0 && (
                          <div className="relative mt-3 pl-6 sm:pl-9">
                            <svg
                              aria-hidden="true"
                              className="pointer-events-none absolute bottom-6 left-2 top-0 w-5 sm:left-3.5"
                              preserveAspectRatio="none"
                            >
                              <line
                                x1="4"
                                y1="0"
                                x2="4"
                                y2="100%"
                                stroke={branch.palette.stroke}
                                strokeWidth="2.5"
                              />
                            </svg>

                            <div className="grid gap-2.5 pt-2 sm:grid-cols-2">
                              {branch.children.map((child) => (
                                <div key={child.id} className="relative">
                                  <svg
                                    aria-hidden="true"
                                    className="pointer-events-none absolute -left-4 top-6 h-4 w-4 sm:-left-5 sm:w-5"
                                    viewBox="0 0 20 14"
                                    fill="none"
                                  >
                                    <path
                                      d="M 0 2 L 20 2"
                                      stroke={branch.palette.stroke}
                                      strokeWidth="2.5"
                                    />
                                  </svg>
                                  <PersonNodeCard
                                    person={child}
                                    palette={branch.palette}
                                    isCurrentUser={currentSessionParticipantId === child.id}
                                    onSelectAvailable={onSelectAvailable}
                                    onSelectClaimed={onSelectClaimed}
                                    onGoToMine={onGoToMine}
                                  />
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </section>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Vista panorámica horizontal adicional en pantallas grandes (árbol clásico de izquierda a derecha) */}
      {matriarch && tree.branches.length > 0 && (
        <details className="card-brut hidden overflow-hidden lg:block">
          <summary className="cursor-pointer select-none border-b-2 border-ink bg-card px-5 py-3 font-display text-sm font-extrabold uppercase tracking-wide hover:bg-mustard/30">
            Ver mapa panorámico de las 5 ramas (izquierda a derecha, de mayor a menor)
          </summary>
          <div className="overflow-x-auto p-6">
            <div className="min-w-[920px]">
              {/* Nivel 0: Elida + Álvaro centrados */}
              <div className="mx-auto flex max-w-md items-center justify-center gap-3 rounded-2xl border-2 border-ink bg-mustard/50 p-3 text-coal">
                <span className="font-display text-base font-extrabold">{matriarch.name}</span>
                {stepPartner && (
                  <>
                    <span className="rounded-full border border-ink bg-bubble px-2 py-0.5 text-xs font-bold">
                      ♥
                    </span>
                    <span className="font-display text-base font-bold">{stepPartner.name}</span>
                  </>
                )}
              </div>

              {/* Bus SVG horizontal hacia las 5 ramas en orden exacto */}
              <svg
                aria-hidden="true"
                className="h-14 w-full"
                viewBox="0 0 1000 56"
                preserveAspectRatio="none"
              >
                {/* Bajada sólida desde Elida */}
                <line x1="494" y1="0" x2="494" y2="26" stroke="currentColor" strokeWidth="3" />
                <line x1="100" y1="26" x2="900" y2="26" stroke="currentColor" strokeWidth="3" />
                {/* Bajada punteada tenue desde Álvaro */}
                {stepPartner && (
                  <>
                    <line
                      x1="508"
                      y1="0"
                      x2="508"
                      y2="34"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeDasharray="5 5"
                      opacity="0.4"
                    />
                    <line
                      x1="100"
                      y1="34"
                      x2="900"
                      y2="34"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeDasharray="5 5"
                      opacity="0.4"
                    />
                  </>
                )}
                {tree.branches.map((b, i) => {
                  const count = tree.branches.length;
                  const x =
                    count === 1 ? 500 : Math.round(100 + (i * 800) / Math.max(1, count - 1));
                  return (
                    <line
                      key={b.id}
                      x1={x}
                      y1="26"
                      x2={x}
                      y2="56"
                      stroke={b.palette.stroke}
                      strokeWidth="3"
                    />
                  );
                })}
              </svg>

              {/* Columnas de izquierda a derecha */}
              <div
                className="grid gap-3"
                style={{
                  gridTemplateColumns: `repeat(${tree.branches.length}, minmax(0, 1fr))`,
                }}
              >
                {tree.branches.map((b) => (
                  <div
                    key={b.id}
                    className="flex flex-col items-center rounded-2xl border-2 border-ink bg-card p-3 text-center"
                  >
                    <span
                      style={{ backgroundColor: b.palette.bg }}
                      className="w-full rounded-xl border border-ink px-2 py-1.5 font-display text-sm font-extrabold text-coal"
                    >
                      {b.primaryMember.name}
                      {b.partner ? ` ♥ ${b.partner.name}` : ''}
                    </span>
                    {b.children.length > 0 && (
                      <>
                        <svg width="12" height="18" aria-hidden="true">
                          <line
                            x1="6"
                            y1="0"
                            x2="6"
                            y2="18"
                            stroke={b.palette.stroke}
                            strokeWidth="2.5"
                          />
                        </svg>
                        <div className="w-full space-y-1.5">
                          {b.children.map((ch) => (
                            <div
                              key={ch.id}
                              className={`rounded-lg border border-ink px-2 py-1 text-xs font-bold ${
                                ch.claimed
                                  ? 'bg-stone-200 text-stone-500 dark:bg-zinc-800 dark:text-zinc-400'
                                  : 'bg-paper text-ink'
                              }`}
                            >
                              {ch.claimed ? '🔒 ' : ''}
                              {ch.name}
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </details>
      )}

      {/* Integrantes adicionales aún no conectados al árbol */}
      {tree.unlinked.length > 0 && (
        <section className="card-brut p-4 sm:p-5">
          <h3 className="font-display text-lg font-extrabold">Otros integrantes</h3>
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
  );
}
