import { describe, expect, it } from 'vitest';
import { normalizeColor, readLegacySchedule, scheduleRows, scheduleTextColor, type ScheduleClass } from './schedule-model';

const lecture: ScheduleClass = {
  id: '34a61482-f8e0-4ce7-9a8d-ca37e8af2ecc', name: 'Programming', code: 'IF-4001', room: 'Lab 02',
  days: [0, 2], start: 0, end: 1, color: '#E1F3F5',
};

describe('University schedule', () => {
  it('covers all six days and displays a multi-block class in every occupied cell', () => {
    const rows = scheduleRows([lecture]);
    expect(rows).toHaveLength(15);
    expect(rows[0]).toEqual({
      hour: '07:00 - 07:50', cells: [lecture, undefined, lecture, undefined, undefined, undefined],
    });
    expect(rows[1].cells).toEqual(rows[0].cells);
    expect(rows[2].cells.every(cell => !cell)).toBe(true);
    expect(rows[14].hour).toBe('21:00 - 21:50');
  });

  it('uses white, deep teal or black to meet AA contrast across the color range', () => {
    expect(scheduleTextColor('#201060')).toBe('#FFFFFF');
    expect(scheduleTextColor('#E1F3F5')).toBe('#033E44');
    expect(scheduleTextColor('#808080')).toBe('#000000');
    expect(normalizeColor(' 27e0f5 ')).toBe('#27E0F5');
    expect(normalizeColor('#ABC')).toBeNull();
  });

  it('maps the saved palette to hex while preserving the original ID and selected days', () => {
    const stored = JSON.stringify([{ ...lecture, color: 'aqua' }]);
    expect(readLegacySchedule(stored, { aqua: '#E1F3F5' })).toEqual([lecture]);
  });
});
