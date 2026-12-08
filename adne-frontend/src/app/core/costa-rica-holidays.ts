import { calendarDate } from './academic-dates';

// Feriados nacionales recurrentes del artículo 148 del Código de Trabajo.
const fixedHolidays = [
  ['01-01', 'Año Nuevo'],
  ['04-11', 'Día de Juan Santamaría'],
  ['05-01', 'Día Internacional del Trabajo'],
  ['07-25', 'Anexión del Partido de Nicoya'],
  ['08-02', 'Día de la Virgen de los Ángeles'],
  ['08-15', 'Día de la Madre'],
  ['08-31', 'Día de la Persona Negra y la Cultura Afrocostarricense'],
  ['09-15', 'Día de la Independencia'],
  ['12-01', 'Día de la Abolición del Ejército'],
  ['12-25', 'Navidad'],
] as const;

export function costaRicaHolidays(yearKey: string): ReadonlyMap<string, readonly string[]> {
  const holidays = new Map<string, readonly string[]>(
    fixedHolidays.map(([date, name]) => [`${yearKey}-${date}`, [name]]),
  );
  const easter = easterSunday(yearKey);
  for (const [offset, name] of [[-3, 'Jueves Santo'], [-2, 'Viernes Santo']] as const) {
    const date = new Date(easter);
    date.setUTCDate(date.getUTCDate() + offset);
    const key = date.toISOString().slice(0, 10);
    holidays.set(key, [...(holidays.get(key) ?? []), name]);
  }
  return holidays;
}

function easterSunday(yearKey: string): Date {
  // Cómputo gregoriano de Meeus, Jones y Butcher.
  const year = Number(yearKey);
  const goldenYear = year % 19;
  const century = Math.floor(year / 100);
  const yearOfCentury = year % 100;
  const leapCenturies = Math.floor(century / 4);
  const lunarCorrection = Math.floor((century - Math.floor((century + 8) / 25) + 1) / 3);
  const epact = (19 * goldenYear + century - leapCenturies - lunarCorrection + 15) % 30;
  const weekday = (32 + 2 * (century % 4) + 2 * Math.floor(yearOfCentury / 4) - epact - yearOfCentury % 4) % 7;
  const correction = Math.floor((goldenYear + 11 * epact + 22 * weekday) / 451);
  const dateNumber = epact + weekday - 7 * correction + 114;
  const month = String(Math.floor(dateNumber / 31)).padStart(2, '0');
  const day = String(dateNumber % 31 + 1).padStart(2, '0');
  return calendarDate(`${yearKey}-${month}-${day}`);
}
