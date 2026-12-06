export function formatCurrency(amount: number, currency = 'CRC'): string {
  const formattedNumber = Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

  if (currency.toUpperCase() === 'CRC') {
    return `₡${formattedNumber}`;
  }

  return `${currency} ${formattedNumber}`;
}

export function formatBudgetRange(min: number, max: number, currency = 'CRC'): string {
  if (min === max) {
    return formatCurrency(min, currency);
  }
  return `${formatCurrency(min, currency)} a ${formatCurrency(max, currency)}`;
}

export function formatDateTimeEs(isoDate: string): string {
  try {
    return new Intl.DateTimeFormat('es-CR', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(isoDate));
  } catch {
    return isoDate;
  }
}

export function formatRelativeAgoEs(timestampMs: number, nowMs = Date.now()): string {
  if (!timestampMs) return 'recién';
  const diffSec = Math.max(0, Math.floor((nowMs - timestampMs) / 1000));
  if (diffSec < 8) return 'hace unos segundos';
  if (diffSec < 60) return `hace ${diffSec} s`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `hace ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  return `hace ${diffHours} h`;
}

export interface CountdownInfo {
  formattedDate: string;
  badgeText: string;
  daysLeft: number;
}

export function getEventCountdownEs(eventDateIso: string, now = new Date()): CountdownInfo {
  const parts = eventDateIso.split('-').map(Number);
  const year = parts[0] ?? 2026;
  const month = (parts[1] ?? 12) - 1;
  const day = parts[2] ?? 24;

  const targetLocalMidnight = new Date(year, month, day);
  const todayLocalMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const diffDays = Math.round(
    (targetLocalMidnight.getTime() - todayLocalMidnight.getTime()) / (1000 * 60 * 60 * 24),
  );

  const formattedDate = new Intl.DateTimeFormat('es-CR', {
    day: 'numeric',
    month: 'long',
  }).format(targetLocalMidnight);

  let badgeText: string;
  if (diffDays > 1) {
    badgeText = `Faltan ${diffDays} días`;
  } else if (diffDays === 1) {
    badgeText = '¡Es mañana!';
  } else if (diffDays === 0) {
    badgeText = '¡Es hoy!';
  } else {
    badgeText = 'Intercambio realizado';
  }

  return { formattedDate, badgeText, daysLeft: diffDays };
}
