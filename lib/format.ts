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
