import { ChangeDetectionStrategy, Component, computed, input, linkedSignal } from '@angular/core';
import type { CalendarEntry, Term } from '../core/academic.service';
import { calendarDate, formatDay, formatMonth, formatPoints } from '../core/academic-dates';

interface CalendarDay {
  key: string;
  number: number;
  label: string;
  inTerm: boolean;
  evaluationCount: number;
}

const firstMonth = '0001-01-01';
const lastMonth = '9999-12-01';

@Component({
  selector: 'adne-academic-calendar',
  templateUrl: './academic-calendar.html',
  styleUrl: './academic-calendar.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AcademicCalendar {
  readonly term = input.required<Term>();
  readonly evaluations = input.required<readonly CalendarEntry[]>();
  readonly today = input.required<string>();

  protected readonly weekdays = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
  protected readonly formatDay = formatDay;
  protected readonly formatPoints = formatPoints;
  private readonly selection = linkedSignal({
    source: this.term,
    computation: (term, previous): { month: string; day: string | null } => {
      if (previous?.source.id === term.id) return previous.value;
      const today = this.today();
      const day = today < term.startDate ? term.startDate : today > term.endDate ? term.endDate : today;
      return { month: day.slice(0, 7) + '-01', day };
    },
  });
  protected readonly month = computed(() => this.selection().month);
  protected readonly selectedDay = computed(() => this.selection().day);
  protected readonly monthLabel = computed(() => formatMonth(this.month()));
  protected readonly canGoBack = computed(() => this.month() > firstMonth);
  protected readonly canGoForward = computed(() => this.month() < lastMonth);

  private readonly evaluationsByDate = computed(() => {
    const byDate = new Map<string, CalendarEntry[]>();
    for (const evaluation of this.evaluations()) {
      const entries = byDate.get(evaluation.dueDate);
      if (entries) entries.push(evaluation);
      else byDate.set(evaluation.dueDate, [evaluation]);
    }
    return byDate;
  });

  protected readonly selectedEvaluations = computed(() => this.evaluationsByDate().get(this.selectedDay() ?? '') ?? []);
  protected readonly weeks = computed(() => {
    const date = calendarDate(this.month());
    const month = date.getUTCMonth();
    const offset = (date.getUTCDay() + 6) % 7;
    const days: (CalendarDay | null)[] = Array<null>(offset).fill(null);
    const { startDate, endDate } = this.term();
    const evaluations = this.evaluationsByDate();
    while (date.getUTCMonth() === month) {
      const key = date.toISOString().slice(0, 10);
      const evaluationCount = evaluations.get(key)?.length ?? 0;
      const label = formatDay(key);
      days.push({
        key,
        number: date.getUTCDate(),
        inTerm: key >= startDate && key <= endDate,
        evaluationCount,
        label: evaluationCount
          ? `${label}, ${evaluationCount} ${evaluationCount === 1 ? 'evaluación' : 'evaluaciones'}`
          : label,
      });
      date.setUTCDate(date.getUTCDate() + 1);
    }
    while (days.length % 7) days.push(null);
    return Array.from({ length: days.length / 7 }, (_, index) => days.slice(index * 7, index * 7 + 7));
  });

  protected moveMonth(offset: -1 | 1): void {
    if (offset < 0 ? !this.canGoBack() : !this.canGoForward()) return;
    const date = calendarDate(this.month());
    date.setUTCMonth(date.getUTCMonth() + offset);
    this.selection.set({ month: date.toISOString().slice(0, 10), day: null });
  }

  protected selectDay(key: string): void {
    this.selection.update(selection => ({ ...selection, day: key }));
  }
}
