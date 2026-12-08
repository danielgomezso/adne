import { describe, expect, it } from 'vitest';
import { conflictingDays, scheduleRows, type ScheduleClass } from './schedule-model';

const lecture: ScheduleClass = {
  id: 'lecture', name: 'Programming', code: 'IF-4001', room: 'Lab 02',
  days: [0, 2], start: 0, end: 1, color: 'aqua',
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

  it('detects overlaps at either endpoint, only on shared days, and ignores the class being edited', () => {
    const candidate = { ...lecture, id: 'other', days: [1, 2], start: 1, end: 2 };
    expect(conflictingDays(candidate, [lecture])).toEqual([2]);
    expect(conflictingDays({ ...candidate, start: 2 }, [lecture])).toEqual([]);
    expect(conflictingDays({ ...candidate, id: lecture.id }, [lecture])).toEqual([]);
  });
});
