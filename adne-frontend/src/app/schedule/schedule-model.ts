export const weekdays = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
export const hours = Array.from({ length: 15 }, (_, index) => String(index + 7).padStart(2, '0'));
export const scheduleColors = {
  mist: { label: 'Bruma', background: '--color-surface-muted', accent: '--color-teal-deep' },
  aqua: { label: 'Aqua', background: '--color-border-subtle', accent: '--color-teal-mid' },
  cyan: { label: 'Cian', background: '--color-border-subtle', accent: '--color-cyan-bright' },
  teal: { label: 'Turquesa', background: '--color-teal-mid', accent: '--color-teal-deep' },
  bright: { label: 'Cian brillante', background: '--color-cyan-bright', accent: '--color-teal-deep' },
} as const;
export type ScheduleColor = keyof typeof scheduleColors;

export interface ScheduleClass {
  id: string;
  name: string;
  code: string;
  room: string;
  days: number[];
  start: number;
  end: number;
  color: ScheduleColor;
}

export interface ScheduleHeading {
  fullName: string;
  studentNumber: string;
  degree: string;
}

export function scheduleRows(classes: readonly ScheduleClass[]) {
  return hours.map((hour, block) => ({
    hour: `${hour}:00 - ${hour}:50`,
    cells: weekdays.map((_, day) => classes.find(entry =>
      entry.days.includes(day) && entry.start <= block && block <= entry.end)),
  }));
}

export function conflictingDays(candidate: ScheduleClass, classes: readonly ScheduleClass[]): number[] {
  return candidate.days.filter(day => classes.some(entry =>
    entry.id !== candidate.id && entry.days.includes(day) &&
    entry.start <= candidate.end && candidate.start <= entry.end));
}

export function readSchedule(key: string): ScheduleClass[] {
  const stored = localStorage.getItem(key);
  if (stored === null) return [];
  const parsed: unknown = JSON.parse(stored);
  if (!Array.isArray(parsed) || !parsed.every(isScheduleClass)) throw new Error('Invalid schedule');
  return parsed;
}

function isScheduleClass(value: unknown): value is ScheduleClass {
  if (!value || typeof value !== 'object') return false;
  const { id, name, code, room, days, start, end, color } = value as Partial<ScheduleClass>;
  return typeof id === 'string' && typeof name === 'string' && !!name.trim() &&
    typeof code === 'string' && typeof room === 'string' &&
    Array.isArray(days) && days.length > 0 &&
    days.every(day => Number.isInteger(day) && day >= 0 && day < weekdays.length) &&
    typeof start === 'number' && Number.isInteger(start) && start >= 0 &&
    typeof end === 'number' && Number.isInteger(end) && end >= start && end < hours.length &&
    typeof color === 'string' && Object.hasOwn(scheduleColors, color);
}
