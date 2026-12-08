const dateFormat = new Intl.DateTimeFormat('es-CR', { dateStyle: 'long', timeZone: 'UTC' });
const dayFormat = new Intl.DateTimeFormat('es-CR', { dateStyle: 'full', timeZone: 'UTC' });
const monthFormat = new Intl.DateTimeFormat('es-CR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const pointsFormat = new Intl.NumberFormat('es-CR', { maximumFractionDigits: 2 });

export function localDateKey(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function calendarDate(key: string): Date {
  return new Date(key + 'T00:00:00Z');
}

export function formatDate(key: string): string {
  return dateFormat.format(calendarDate(key));
}

export function formatDay(key: string): string {
  return dayFormat.format(calendarDate(key));
}

export function formatMonth(key: string): string {
  return monthFormat.format(calendarDate(key));
}

export function formatPoints(earned: number | null, total: number): string {
  return earned === null
    ? `Pendiente de calificar · ${pointsFormat.format(total)} pts`
    : `${pointsFormat.format(earned)} / ${pointsFormat.format(total)} pts`;
}
