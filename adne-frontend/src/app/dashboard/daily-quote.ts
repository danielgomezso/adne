const quotes = [
  'Cada sesión de estudio suma, incluso las más cortas.',
  'Date tiempo para aprender. La constancia hace la diferencia.',
  'Resolver una duda hoy te abre camino para mañana.',
  'Avanza a tu ritmo y reconoce lo que ya aprendiste.',
  'Una meta pequeña y clara te ayuda a empezar.',
];

const storageKey = 'adne.dashboard.dailyQuote';

export function dailyQuote(day: string): string {
  const dayNumber = Date.parse(day) / 86_400_000;
  const quote = quotes[((dayNumber % quotes.length) + quotes.length) % quotes.length];
  try {
    const stored = sessionStorage.getItem(storageKey);
    if (stored?.startsWith(day + '|')) return stored.slice(day.length + 1);
    sessionStorage.setItem(storageKey, day + '|' + quote);
  } catch {
    return quote;
  }
  return quote;
}
