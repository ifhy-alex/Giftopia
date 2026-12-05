export interface ExclusionRule {
  giverId: string;
  receiverId: string;
}

export interface DrawAssignment {
  giverId: string;
  receiverId: string;
}

export class ImpossibleDrawError extends Error {
  constructor(
    message = 'Exclusiones imposibles: no existe una combinación válida para el sorteo.',
  ) {
    super(message);
    this.name = 'ImpossibleDrawError';
  }
}

function shuffleInPlace<T>(items: T[], rng: () => number): T[] {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = items[i]!;
    items[i] = items[j]!;
    items[j] = tmp;
  }
  return items;
}

/**
 * Ejecuta el sorteo de Amigo Secreto garantizando una permutación válida (sin auto-regalos
 * y respetando todas las exclusiones).
 *
 * Algoritmo:
 * - Backtracking exacto con heurística MRV ("más restringido primero") + orden aleatorio.
 * - Forward checking dual (verifica que ningún dador ni receptor pendiente quede sin opciones).
 * - Siempre encuentra solución si existe; en caso contrario lanza ImpossibleDrawError.
 */
export function runSecretSantaDraw(
  participantIds: readonly string[],
  exclusions: readonly ExclusionRule[],
  rng: () => number = Math.random,
): DrawAssignment[] {
  const uniqueIds = Array.from(new Set(participantIds));
  const n = uniqueIds.length;

  if (n < 2) {
    throw new ImpossibleDrawError(
      'Exclusiones imposibles: se necesitan al menos 2 participantes para realizar el sorteo.',
    );
  }

  const indexById = new Map<string, number>();
  uniqueIds.forEach((id, idx) => indexById.set(id, idx));

  // Matriz de exclusiones (incluye auto-exclusión)
  const excluded: boolean[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => i === j),
  );

  for (const rule of exclusions) {
    const g = indexById.get(rule.giverId);
    const r = indexById.get(rule.receiverId);
    if (g !== undefined && r !== undefined) {
      excluded[g]![r] = true;
    }
  }

  // Listas de adyacencia: receptores permitidos por dador y dadores permitidos por receptor
  const allowedReceivers: number[][] = Array.from({ length: n }, (_, g) => {
    const list: number[] = [];
    for (let r = 0; r < n; r += 1) {
      if (!excluded[g]![r]) {
        list.push(r);
      }
    }
    return list;
  });

  const allowedGivers: number[][] = Array.from({ length: n }, (_, r) => {
    const list: number[] = [];
    for (let g = 0; g < n; g += 1) {
      if (!excluded[g]![r]) {
        list.push(g);
      }
    }
    return list;
  });

  // Verificación rápida de imposibilidad obvia
  for (let i = 0; i < n; i += 1) {
    if (allowedReceivers[i]!.length === 0 || allowedGivers[i]!.length === 0) {
      throw new ImpossibleDrawError();
    }
  }

  const assignedTo = new Int32Array(n).fill(-1);
  const receiverUsed = new Uint8Array(n);
  const giverUsed = new Uint8Array(n);

  // Orden base aleatorio para romper empates en la heurística MRV
  const randomOrder = shuffleInPlace(
    Array.from({ length: n }, (_, i) => i),
    rng,
  );

  const backtrack = (assignedCount: number): boolean => {
    if (assignedCount === n) {
      return true;
    }

    // 1. Elegir el dador pendiente con menos receptores disponibles (MRV)
    //    y validar que ningún dador pendiente tenga 0 opciones.
    let bestGiver = -1;
    let bestCount = n + 1;

    for (let k = 0; k < n; k += 1) {
      const g = randomOrder[k]!;
      if (giverUsed[g]) continue;

      let count = 0;
      const candidates = allowedReceivers[g]!;
      for (let idx = 0; idx < candidates.length; idx += 1) {
        if (!receiverUsed[candidates[idx]!]) {
          count += 1;
        }
      }

      if (count === 0) {
        return false; // Poda inmediata
      }

      if (count < bestCount) {
        bestCount = count;
        bestGiver = g;
        if (count === 1) break;
      }
    }

    // 2. Forward checking dual: verificar que cada receptor pendiente aún tenga >= 1 dador disponible
    for (let r = 0; r < n; r += 1) {
      if (receiverUsed[r]) continue;
      let hasGiver = false;
      const givers = allowedGivers[r]!;
      for (let idx = 0; idx < givers.length; idx += 1) {
        if (!giverUsed[givers[idx]!]) {
          hasGiver = true;
          break;
        }
      }
      if (!hasGiver) {
        return false;
      }
    }

    if (bestGiver === -1) {
      return false;
    }

    // 3. Construir y mezclar aleatoriamente los candidatos del dador elegido
    const candidates: number[] = [];
    for (const r of allowedReceivers[bestGiver]!) {
      if (!receiverUsed[r]) {
        candidates.push(r);
      }
    }
    shuffleInPlace(candidates, rng);

    giverUsed[bestGiver] = 1;
    for (const receiver of candidates) {
      receiverUsed[receiver] = 1;
      assignedTo[bestGiver] = receiver;

      if (backtrack(assignedCount + 1)) {
        return true;
      }

      assignedTo[bestGiver] = -1;
      receiverUsed[receiver] = 0;
    }
    giverUsed[bestGiver] = 0;

    return false;
  };

  const solved = backtrack(0);
  if (!solved) {
    throw new ImpossibleDrawError();
  }

  return uniqueIds.map((giverId, g) => ({
    giverId,
    receiverId: uniqueIds[assignedTo[g]!]!,
  }));
}

/**
 * Valida si un conjunto de asignaciones forma un sorteo correcto.
 */
export function validateDrawAssignments(
  participantIds: readonly string[],
  exclusions: readonly ExclusionRule[],
  assignments: readonly DrawAssignment[],
): boolean {
  if (assignments.length !== participantIds.length) return false;

  const participantSet = new Set(participantIds);
  const givers = new Set<string>();
  const receivers = new Set<string>();
  const excludedSet = new Set(exclusions.map((e) => `${e.giverId}=>${e.receiverId}`));

  for (const { giverId, receiverId } of assignments) {
    if (!participantSet.has(giverId) || !participantSet.has(receiverId)) return false;
    if (giverId === receiverId) return false;
    if (givers.has(giverId) || receivers.has(receiverId)) return false;
    if (excludedSet.has(`${giverId}=>${receiverId}`)) return false;
    givers.add(giverId);
    receivers.add(receiverId);
  }

  return givers.size === participantSet.size && receivers.size === participantSet.size;
}
