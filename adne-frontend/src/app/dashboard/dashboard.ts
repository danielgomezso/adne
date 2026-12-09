import { AppPreferences } from '../core/preferences';
import { TranslatePipe } from '../core/translate';
import { FocusTimer } from './focus-timer';
import { ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { catchError, finalize, forkJoin, map, of, startWith, switchMap, timer } from 'rxjs';
import { formatDate, localDateKey } from '../core/academic-dates';
import { AcademicService, type CalendarEntry, type CalendarTask, type Course, type Term } from '../core/academic.service';
import { apiErrorMessage } from '../core/api-error';
import { AuthService } from '../core/auth.service';
import { EvaluationEditor } from '../courses/evaluation-editor';
import { AcademicHeader } from '../layout/academic-header';
import { TermReportService } from '../reports/term-report.service';
import { AcademicCalendar } from './academic-calendar';
import { CalendarTaskEditor } from './calendar-task-editor';
import { NonAcademicTasksService, type NonAcademicTask } from '../core/non-academic-tasks.service';
import { NonAcademicTaskEditor } from './non-academic-task-editor';
import { dailyQuote } from './daily-quote';

type TermDetails = { courses: Course[]; evaluations: CalendarEntry[]; tasks: CalendarTask[] };
type DetailState =
  | { id: string; status: 'loading' }
  | { id: string; status: 'ready'; data: TermDetails }
  | { id: string; status: 'error'; message: string };

@Component({
  selector: 'adne-dashboard',
  imports: [TranslatePipe, FocusTimer, AcademicCalendar, AcademicHeader, CalendarTaskEditor, EvaluationEditor, NonAcademicTaskEditor, ReactiveFormsModule],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardPage {
  private readonly academics = inject(AcademicService);
  private readonly personalTaskService = inject(NonAcademicTasksService);
  private readonly reports = inject(TermReportService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly archiveDialog = viewChild.required<ElementRef<HTMLDialogElement>>('archiveDialog');
  private readonly historyPanel = viewChild<ElementRef<HTMLDetailsElement>>('historyPanel');
  private readonly historyHeading = viewChild<ElementRef<HTMLHeadingElement>>('historyHeading');
  private readonly calendarHeading = viewChild<ElementRef<HTMLHeadingElement>>('calendarHeading');
  private readonly calendar = viewChild(AcademicCalendar);
  private readonly terms = signal<Term[]>([]);
  private readonly selectedId = signal<string | null>(null);
  private readonly detailAttempt = signal(0);
  private readonly detailAttempts = toObservable(this.detailAttempt);
  private readonly now = toSignal(timer(0, 30_000).pipe(map(() => new Date())), { initialValue: new Date() });

  private readonly preferences = inject(AppPreferences);
  protected readonly formatDate = (key: string) => formatDate(key, this.preferences.locale());
  protected readonly today = computed(() => localDateKey(this.now()));
  protected readonly quote = computed(() => dailyQuote(this.today()));
  protected readonly firstName = computed(() => this.auth.profile()?.fullName.trim().split(/\s+/)[0]);
  protected readonly activeTerm = computed(() => this.terms().find(term => !term.archived));
  protected readonly archivedTerms = computed(() => this.terms().filter(term => term.archived));
  protected readonly selectedTerm = computed(() =>
    this.terms().find(term => term.id === this.selectedId()) ?? this.activeTerm() ?? this.archivedTerms()[0]);
  private readonly selectedTermId = computed(() => this.selectedTerm()?.id);
  private readonly detailRequest = toSignal(toObservable(this.selectedTermId).pipe(
    switchMap(id => id ? this.detailAttempts.pipe(
      switchMap(() => this.loadDetails(id).pipe(
        map((data): DetailState => ({ id, status: 'ready', data })),
        catchError(error => of<DetailState>({
          id, status: 'error', message: apiErrorMessage(error, 'No se pudieron cargar los cursos ni el calendario.'),
        })),
      )),
      startWith({ id, status: 'loading' } as const),
    ) : of(null)),
  ));
  protected readonly details = computed(() => {
    const request = this.detailRequest();
    return request?.id === this.selectedTermId() ? request : null;
  });
  protected readonly canClose = computed(() => {
    const term = this.activeTerm();
    return !!term && term.endDate <= this.today() && term.endDate <= this.now().toISOString().slice(0, 10);
  });
  protected readonly personalTasks = signal<NonAcademicTask[]>([]);
  protected readonly personalTaskError = signal(false);
  protected readonly loadingPersonalTasks = signal(false);
  protected readonly loadingTerms = signal(false);
  protected readonly loadError = signal('');
  protected readonly formError = signal('');
  protected readonly archiveError = signal('');
  protected readonly reportError = signal('');
  protected readonly notice = signal('');
  protected readonly saving = signal(false);
  protected readonly archiving = signal(false);
  protected readonly downloading = signal(false);
  protected readonly termForm = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(120)]],
    startDate: ['', [Validators.required, Validators.pattern(/^(?!0000)\d{4}-\d{2}-\d{2}$/)]],
    endDate: ['', [Validators.required, Validators.pattern(/^(?!0000)\d{4}-\d{2}-\d{2}$/)]],
  });

  constructor() {
    if (!this.auth.profile()) {
      this.auth.loadProfile().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ error: () => undefined });
    }
    this.loadTerms();
    this.loadPersonalTasks();
  }

  protected loadTerms(): void {
    if (this.loadingTerms()) return;
    this.loadingTerms.set(true);
    this.loadError.set('');
    this.academics.listTerms().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.loadingTerms.set(false)),
    ).subscribe({
      next: terms => {
        this.terms.set(terms);
        this.fillForm(this.activeTerm());
      },
      error: error => this.loadError.set(apiErrorMessage(error, 'No se pudieron cargar tus ciclos lectivos.')),
    });
  }

  protected loadPersonalTasks(): void {
    if (this.loadingPersonalTasks()) return;
    this.personalTaskError.set(false);
    this.loadingPersonalTasks.set(true);
    this.personalTaskService.list().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.loadingPersonalTasks.set(false)),
    ).subscribe({
      next: tasks => this.personalTasks.set(tasks),
      error: () => this.personalTaskError.set(true),
    });
  }

  protected savePersonalTask(task: NonAcademicTask): void {
    this.personalTasks.update(tasks => [...tasks.filter(item => item.id !== task.id), task]);
    this.calendar()?.selectDay(task.taskDate);
  }

  protected removePersonalTask(id: string): void {
    this.personalTasks.update(tasks => tasks.filter(task => task.id !== id));
  }

  protected showTerm(id: string): void {
    this.selectTerm(id);
    this.calendarHeading()?.nativeElement.focus();
  }

  protected retryDetails(): void {
    this.detailAttempt.update(attempt => attempt + 1);
  }

  protected refreshCalendar(date: string | undefined): void {
    if (date) this.calendar()?.selectDay(date);
    this.retryDetails();
  }

  protected saveTerm(form: HTMLFormElement): void {
    if (this.saving() || this.archiving()) return;
    this.formError.set('');
    this.notice.set('');
    if (this.termForm.invalid) {
      this.formError.set('Ingresa el nombre del ciclo y completa ambas fechas.');
      form.querySelector<HTMLInputElement>('input.ng-invalid')?.focus();
      return;
    }
    const { name, startDate, endDate } = this.termForm.getRawValue();
    if (endDate < startDate) {
      this.formError.set('La fecha de fin debe ser igual o posterior a la fecha de inicio.');
      form.querySelector<HTMLInputElement>('#term-end')?.focus();
      return;
    }
    const term = this.activeTerm();
    const input = { name: name.trim(), startDate, endDate };
    this.saving.set(true);
    const request = term ? this.academics.updateTerm(term.id, input) : this.academics.createTerm(input);
    request.pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.saving.set(false))).subscribe({
      next: saved => {
        this.terms.update(terms => term ? terms.map(item => item.id === saved.id ? saved : item) : [saved, ...terms]);
        this.fillForm(saved);
        this.selectTerm(saved.id);
        this.notice.set(term ? 'Se guardaron los cambios del ciclo.' : 'Se creó el ciclo lectivo.');
      },
      error: error => this.formError.set(apiErrorMessage(error, 'No se pudo guardar el ciclo lectivo.')),
    });
  }

  protected openArchive(): void {
    if (this.saving() || !this.canClose()) return;
    this.archiveError.set('');
    this.archiveDialog().nativeElement.showModal();
  }

  protected cancelArchive(event?: Event): void {
    event?.preventDefault();
    if (!this.archiving()) this.archiveDialog().nativeElement.close();
  }

  protected archiveTerm(): void {
    const term = this.activeTerm();
    if (!term || !this.canClose() || this.archiving()) return;
    this.archiving.set(true);
    this.archiveError.set('');
    this.academics.archiveTerm(term.id).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.archiving.set(false)),
    ).subscribe({
      next: archived => {
        this.archiveDialog().nativeElement.close();
        this.terms.update(terms => terms.map(item => item.id === archived.id ? archived : item));
        this.selectTerm(archived.id);
        this.fillForm();
        this.formError.set('');
        this.notice.set('Ciclo archivado. Sus cursos están en el historial de solo lectura.');
        const history = this.historyPanel();
        if (history) history.nativeElement.open = true;
        this.historyHeading()?.nativeElement.focus();
      },
      error: error => this.archiveError.set(apiErrorMessage(error, 'No se pudo archivar el ciclo lectivo.')),
    });
  }

  protected downloadReport(term: Term): void {
    if (this.downloading() || this.saving()) return;
    this.downloading.set(true);
    this.reportError.set('');
    this.reports.download(term).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.downloading.set(false)),
    ).subscribe({
      error: error => this.reportError.set(apiErrorMessage(error, 'No se pudo descargar el reporte. Inténtalo de nuevo.')),
    });
  }

  private selectTerm(id: string): void {
    this.selectedId.set(id);
    this.reportError.set('');
  }

  private loadDetails(id: string) {
    return forkJoin({
      courses: this.academics.listCourses(id),
      evaluations: this.academics.listEvaluations(id),
      tasks: this.academics.listCalendarTasks(id),
    });
  }

  private fillForm(term?: Term): void {
    this.termForm.reset({ name: term?.name ?? '', startDate: term?.startDate ?? '', endDate: term?.endDate ?? '' });
  }
}
