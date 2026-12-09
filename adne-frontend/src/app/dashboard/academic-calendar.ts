import { RouterLink } from '@angular/router';
import type { NonAcademicTask } from '../core/non-academic-tasks.service';
import { AppPreferences } from '../core/preferences';
import { TranslatePipe, Translator } from '../core/translate';
import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, output } from '@angular/core';
import type { CalendarEntry, CalendarTask, Term } from '../core/academic.service';
import { calendarDate, formatDay, formatMonth, formatPoints } from '../core/academic-dates';
import { costaRicaHolidays } from '../core/costa-rica-holidays';

interface CalendarDay {
  key: string;
  number: number;
  label: string;
  inTerm: boolean;
  hasHoliday: boolean;
  hasEvaluations: boolean;
  hasTasks: boolean;
  hasPersonalTasks: boolean;
  isTermBoundary: boolean;
}

const firstMonth = '0001-01-01';
const lastMonth = '9999-12-01';

@Component({
  imports: [RouterLink, TranslatePipe],
  selector: 'adne-academic-calendar',
  templateUrl: './academic-calendar.html',
  styleUrl: './academic-calendar.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AcademicCalendar {
  readonly term = input<Term>();
  readonly evaluations = input.required<readonly CalendarEntry[]>();
  readonly tasks = input.required<readonly CalendarTask[]>();
  readonly personalTasksLoading = input(false);
  readonly personalTasks = input<readonly NonAcademicTask[]>([]);
  readonly addPersonalTask = output<string>();
  readonly editPersonalTask = output<NonAcademicTask>();
  readonly deletePersonalTask = output<NonAcademicTask>();
  readonly hasCourses = input.required<boolean>();
  readonly today = input.required<string>();
  readonly addEvaluation = output<string>();
  readonly addTask = output<string>();

  protected readonly weekdays = computed(() => {
    const locale = this.preferences.locale();
    const full = new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' });
    const short = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' });
    return Array.from({ length: 7 }, (_, index) => {
      const day = new Date(Date.UTC(2025, 0, 6 + index));
      return { name: full.format(day), short: short.format(day) };
    });
  });
  private readonly preferences = inject(AppPreferences);
  private readonly translator = inject(Translator);
  protected readonly formatDay = (key: string) => formatDay(key, this.preferences.locale());
  protected readonly formatPoints = (earned: number | null, total: number) =>
    formatPoints(earned, total, this.preferences.locale(), this.translator.text('Pendiente de calificar'));
  protected readonly formatGrade = (earned: number, total: number) =>
    new Intl.NumberFormat(this.preferences.locale(), { style: 'percent', maximumFractionDigits: 2 }).format(earned / total);
  private readonly selection = linkedSignal({
    source: this.term,
    computation: (term, previous): { month: string; day: string | null } => {
      if (previous && previous.source?.id === term?.id) return previous.value;
      const today = this.today();
      const day = !term ? today
        : today < term.startDate ? term.startDate : today > term.endDate ? term.endDate : today;
      return { month: day.slice(0, 7) + '-01', day };
    },
  });
  protected readonly month = computed(() => this.selection().month);
  protected readonly selectedDay = computed(() => this.selection().day);
  protected readonly monthLabel = computed(() => formatMonth(this.month(), this.preferences.locale()));
  private readonly year = computed(() => this.month().slice(0, 4));
  private readonly holidays = computed(() => costaRicaHolidays(this.year()));
  protected readonly selectedHolidays = computed(() => this.holidays().get(this.selectedDay() ?? '') ?? []);
  protected readonly canGoBack = computed(() => this.month() > firstMonth);
  protected readonly canGoForward = computed(() => this.month() < lastMonth);
  protected readonly canAdd = computed(() => {
    const day = this.selectedDay();
    const term = this.term();
    return day !== null && !!term && !term.archived && day >= term.startDate && day <= term.endDate;
  });

  private readonly entriesByDate = computed(() => {
    const byDate = new Map<string, (CalendarEntry | CalendarTask)[]>();
    for (const entry of [...this.evaluations(), ...this.tasks()]) {
      const entries = byDate.get(entry.dueDate);
      if (entries) entries.push(entry);
      else byDate.set(entry.dueDate, [entry]);
    }
    return byDate;
  });

  private readonly personalTasksByDate = computed(() => {
    const byDate = new Map<string, NonAcademicTask[]>();
    for (const task of this.personalTasks()) {
      const entries = byDate.get(task.taskDate);
      if (entries) entries.push(task);
      else byDate.set(task.taskDate, [task]);
    }
    return byDate;
  });

  protected readonly selectedPersonalTasks = computed(() => this.personalTasksByDate().get(this.selectedDay() ?? '') ?? []);
  protected readonly selectedEntries = computed(() => this.entriesByDate().get(this.selectedDay() ?? '') ?? []);
  protected readonly weeks = computed(() => {
    const date = calendarDate(this.month());
    const month = date.getUTCMonth();
    const offset = (date.getUTCDay() + 6) % 7;
    const days: (CalendarDay | null)[] = Array<null>(offset).fill(null);
    const term = this.term();
    const entriesByDate = this.entriesByDate();
    const holidays = this.holidays();
    while (date.getUTCMonth() === month) {
      const key = date.toISOString().slice(0, 10);
      const entries = entriesByDate.get(key) ?? [];
      const evaluationCount = entries.filter(entry => 'courseName' in entry).length;
      const taskCount = entries.length - evaluationCount;
      const holidayNames = holidays.get(key);
      const inTerm = !!term && key >= term.startDate && key <= term.endDate;
      const isTermBoundary = key === term?.startDate || key === term?.endDate;
      const personalCount = this.personalTasksByDate().get(key)?.length ?? 0;
      const label = [this.formatDay(key)];
      if (key === term?.startDate) label.push(this.translator.text('Term start'));
      if (key === term?.endDate) label.push(this.translator.text('Term end'));
      if (personalCount) label.push(this.translator.text(personalCount === 1 ? '{count} non-academic task' : '{count} non-academic tasks', { count: personalCount }));
      if (inTerm) label.push(this.translator.text('dentro del periodo lectivo'));
      if (holidayNames) label.push(...holidayNames.map(name => this.translator.text('feriado: {name}', { name: this.translator.text(name) })));
      if (evaluationCount) label.push(this.translator.text(evaluationCount === 1 ? '{count} evaluación' : '{count} evaluaciones', { count: evaluationCount }));
      if (taskCount) label.push(this.translator.text(taskCount === 1 ? '{count} tarea no evaluada' : '{count} tareas no evaluadas', { count: taskCount }));
      days.push({
        key,
        number: date.getUTCDate(),
        inTerm,
        hasHoliday: !!holidayNames,
        hasEvaluations: evaluationCount > 0,
        hasTasks: taskCount > 0,
        hasPersonalTasks: personalCount > 0,
        isTermBoundary,
        label: label.join(', '),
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

  protected newPersonalTask(menu: HTMLDetailsElement, trigger: HTMLElement): void {
    menu.open = false;
    trigger.focus();
    this.addPersonalTask.emit(this.selectedDay() ?? this.month());
  }

  protected closeAddMenu(event: Event, menu: HTMLDetailsElement, trigger: HTMLElement): void {
    if (!menu.open) return;
    event.preventDefault();
    menu.open = false;
    trigger.focus();
  }

  selectDay(key: string): void {
    this.selection.set({ month: key.slice(0, 7) + '-01', day: key });
  }
}
