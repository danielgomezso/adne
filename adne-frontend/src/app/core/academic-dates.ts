export function localDateKey(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function calendarDate(key: string): Date {
  return new Date(key + 'T00:00:00Z');
}

export function formatDate(key: string, locale = 'es-CR'): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(calendarDate(key));
}

export function formatDay(key: string, locale = 'es-CR'): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'full', timeZone: 'UTC' }).format(calendarDate(key));
}

export function formatMonth(key: string, locale = 'es-CR'): string {
  return new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(calendarDate(key));
}

export function formatPoints(earned: number | null, total: number, locale = 'es-CR', pending = 'Pendiente de calificar'): string {
  const pointsFormat = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  return earned === null
    ? `${pending} · ${pointsFormat.format(total)} pts`
    : `${pointsFormat.format(earned)} / ${pointsFormat.format(total)} pts`;
}
