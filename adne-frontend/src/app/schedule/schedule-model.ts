export const weekdays = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
export const hours = Array.from({ length: 15 }, (_, index) => String(index + 7).padStart(2, '0'));
export const scheduleColorSuggestions = [
  { label: 'Bruma', token: '--color-surface-muted' },
  { label: 'Aqua', token: '--color-border-subtle' },
  { label: 'Turquesa', token: '--color-teal-mid' },
  { label: 'Cian brillante', token: '--color-cyan-bright' },
  { label: 'Verde azulado oscuro', token: '--color-teal-deep' },
];

const hexPattern = /^#[\da-f]{6}$/i;
const deepTeal = '#033E44';
const deepTealLuminance = luminance(deepTeal);

export interface ScheduleClass {
  id: string;
  name: string;
  code: string;
  room: string;
  days: number[];
  start: number;
  end: number;
  color: string;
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

export function normalizeColor(value: string): string | null {
  const trimmed = value.trim();
  const hex = trimmed.startsWith('#') ? trimmed : '#' + trimmed;
  return hexPattern.test(hex) ? hex.toUpperCase() : null;
}

export function scheduleTextColor(background: string): string {
  const light = luminance(background);
  if (1.05 / (light + 0.05) >= 4.5) return '#FFFFFF';
  return (light + 0.05) / (deepTealLuminance + 0.05) >= 4.5 ? deepTeal : '#000000';
}

function luminance(hex: string): number {
  const linear = (index: number) => {
    const channel = parseInt(hex.slice(index, index + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(1) + 0.7152 * linear(3) + 0.0722 * linear(5);
}

export function readLegacySchedule(stored: string | null, colors: Readonly<Record<string, string>>): ScheduleClass[] {
  if (stored === null) return [];
  const parsed: unknown = JSON.parse(stored);
  if (!Array.isArray(parsed) || !parsed.every(entry => isLegacyClass(entry) && Object.hasOwn(colors, entry.color))) {
    throw new Error('Invalid schedule');
  }
  return parsed.map(entry => ({ ...entry, color: colors[entry.color] }));
}

function isLegacyClass(value: unknown): value is ScheduleClass {
  if (!value || typeof value !== 'object') return false;
  const { id, name, code, room, days, start, end, color } = value as Partial<ScheduleClass>;
  return typeof id === 'string' && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id) &&
    typeof name === 'string' && !!name.trim() &&
    typeof code === 'string' && typeof room === 'string' &&
    Array.isArray(days) && days.length > 0 &&
    days.every(day => Number.isInteger(day) && day >= 0 && day < weekdays.length) &&
    typeof start === 'number' && Number.isInteger(start) && start >= 0 &&
    typeof end === 'number' && Number.isInteger(end) && end >= start && end < hours.length &&
    typeof color === 'string';
}
