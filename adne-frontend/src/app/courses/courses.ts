import { AppPreferences } from '../core/preferences';
import { TranslatePipe, Translator } from '../core/translate';
import { afterRenderEffect, ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { CourseProgressChart } from './course-progress-chart';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, finalize, forkJoin, map, of, startWith, switchMap } from 'rxjs';
import { formatDate } from '../core/academic-dates';
import { AcademicService, type Course, type Term } from '../core/academic.service';
import { apiErrorMessage } from '../core/api-error';
import { type Category, CoursesService, type Evaluation } from '../core/courses.service';
import { type Degree, DegreesService } from '../core/degrees.service';
import { AcademicHeader } from '../layout/academic-header';
import { TermReportService } from '../reports/term-report.service';
import { CourseEditor } from './course-editor';
import { calculateProgress, evaluationWeight, formatNumber, formatResult, type GradingGroup, scoreScales, type ScoreScale, sumWeights } from './course-grades';
import { EvaluationEditor } from './evaluation-editor';

type DetailState =
  | { id: string; status: 'loading' }
  | { id: string; status: 'ready'; groups: GradingGroup[] }
  | { id: string; status: 'error'; message: string };

@Component({
  selector: 'adne-courses',
  imports: [TranslatePipe, AcademicHeader, CourseEditor, CourseProgressChart, EvaluationEditor, ReactiveFormsModule, RouterLink],
  templateUrl: './courses.html',
  styleUrl: './courses.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CoursesPage {
  private readonly translator = inject(Translator);
  private readonly academics = inject(AcademicService);
  private readonly service = inject(CoursesService);
  private readonly degreeService = inject(DegreesService);
  private readonly reports = inject(TermReportService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly courseEditor = viewChild.required(CourseEditor);
  private readonly evaluationEditor = viewChild.required(EvaluationEditor);
  private readonly courseHeading = viewChild<ElementRef<HTMLHeadingElement>>('courseHeading');
  private readonly pageHeading = viewChild.required<ElementRef<HTMLHeadingElement>>('pageHeading');
  private readonly deleteDialog = viewChild.required<ElementRef<HTMLDialogElement>>('deleteDialog');
  protected readonly requestedId = toSignal(this.route.queryParamMap.pipe(map(params => params.get('course'))));
  private readonly attempt = signal(0);
  private readonly courses = signal<Course[]>([]);
  private readonly terms = signal<Term[]>([]);

  protected readonly degrees = signal<Degree[]>([]);
  private readonly preferences = inject(AppPreferences);
  protected readonly formatDate = (key: string) => formatDate(key, this.preferences.locale());
  protected readonly formatNumber = (value: number) => formatNumber(value, this.preferences.locale());
  protected readonly formatResult = (evaluation: Parameters<typeof formatResult>[0], scale: ScoreScale) =>
    formatResult(evaluation, scale, this.preferences.locale(), this.translator.text('Pendiente de calificar'));
  protected readonly evaluationWeight = evaluationWeight;
  protected readonly scales = scoreScales;
  protected readonly scaleControl = new FormControl<ScoreScale>('percentage', { nonNullable: true });
  protected readonly scale = toSignal(this.scaleControl.valueChanges, { initialValue: this.scaleControl.value });
  protected readonly loading = signal(false);
  protected readonly loadError = signal('');
  protected readonly notice = signal('');
  protected readonly noticeParameters = signal<Record<string, string>>({});
  protected readonly pendingDeletion = signal<Course | null>(null);
  protected readonly deleting = signal(false);
  protected readonly deleteError = signal('');
  protected readonly downloading = signal(false);
  protected readonly reportError = signal('');
  protected readonly activeTerm = computed(() => this.terms().find(term => !term.archived));
  protected readonly termsById = computed(() => new Map(this.terms().map(term => [term.id, term])));
  protected readonly degreesById = computed(() => new Map(this.degrees().map(degree => [degree.id, degree])));
  protected readonly listedCourses = computed(() => {
    const activeId = this.activeTerm()?.id;
    const courses = this.courses();
    return [...courses.filter(course => course.termId === activeId), ...courses.filter(course => course.termId !== activeId)];
  });
  protected readonly selectedCourse = computed(() =>
    this.courses().find(course => course.id === this.requestedId()));
  protected readonly selectedTerm = computed(() => this.termsById().get(this.selectedCourse()?.termId ?? ''));
  protected readonly reportTerm = computed(() => this.selectedTerm() ?? this.activeTerm() ?? this.terms()[0]);
  private readonly selection = computed(() => ({
    course: this.selectedCourse(), attempt: this.attempt(),
  }));
  private readonly detailRequest = toSignal(toObservable(this.selection).pipe(
    switchMap(({ course }) => course ? this.loadDetails(course).pipe(
      map((groups): DetailState => ({ id: course.id, status: 'ready', groups })),
      startWith({ id: course.id, status: 'loading' } as const),
      catchError(error => of<DetailState>({
        id: course.id, status: 'error', message: apiErrorMessage(error, 'No se pudieron cargar los rubros y las evaluaciones.'),
      })),
    ) : of(null)),
  ));
  protected readonly detail = computed(() => {
    const request = this.detailRequest();
    return request?.id === this.selectedCourse()?.id ? request : null;
  });
  protected readonly progress = computed(() => {
    const detail = this.detail();
    const course = this.selectedCourse();
    return course && detail?.status === 'ready' ? calculateProgress(detail.groups, course.passingGrade) : null;
  });
  protected readonly assignedWeight = computed(() => {
    const detail = this.detail();
    return detail?.status === 'ready' ? sumWeights(detail.groups.map(group => group.category.weight)) : 0;
  });

  constructor() {
    this.load();
    afterRenderEffect(() => this.courseHeading()?.nativeElement.focus());
  }

  protected load(): void {
    if (this.loading()) return;
    this.loading.set(true);
    this.loadError.set('');
    forkJoin({
      courses: this.academics.listCourses(),
      degrees: this.degreeService.listDegrees(),
      terms: this.academics.listTerms(),
    }).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.loading.set(false)),
    ).subscribe({
      next: ({ courses, degrees, terms }) => {
        this.courses.set(courses);
        this.degrees.set(degrees);
        this.terms.set(terms);
      },
      error: error => this.loadError.set(apiErrorMessage(error, 'No se pudieron cargar tus cursos.')),
    });
  }

  protected reloadDetails(): void {
    this.attempt.update(attempt => attempt + 1);
  }

  protected openCourseEditor(): void {
    const term = this.activeTerm();
    if (!term || !this.degrees().length) return;
    this.courseEditor().open(term);
  }

  protected editCourse(course: Course, groups: readonly GradingGroup[]): void {
    const term = this.selectedTerm();
    if (term && !term.archived) this.courseEditor().open(term, course, groups);
  }

  protected courseSaved(saved: Course): void {
    const exists = this.courses().some(course => course.id === saved.id);
    this.courses.update(courses => exists ? courses.map(course => course.id === saved.id ? saved : course) : [...courses, saved]);
    this.notice.set(exists ? 'Se guardaron los cambios del curso.' : 'Se creó el curso.');
    void this.router.navigate([], { relativeTo: this.route, queryParams: { course: saved.id } });
  }

  protected openDelete(course: Course): void {
    const term = this.selectedTerm();
    if (!term || term.archived) return;
    this.pendingDeletion.set(course);
    this.deleteError.set('');
    this.deleteDialog().nativeElement.showModal();
  }

  protected closeDelete(event?: Event): void {
    event?.preventDefault();
    if (!this.deleting()) this.deleteDialog().nativeElement.close();
  }

  protected confirmDelete(): void {
    const course = this.pendingDeletion();
    const dialog = this.deleteDialog().nativeElement;
    if (!course || !dialog.open || this.deleting()) return;
    this.deleting.set(true);
    this.deleteError.set('');
    this.service.deleteCourse(course.id).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.deleting.set(false)),
    ).subscribe({
      next: () => {
        dialog.close();
        this.courses.update(courses => courses.filter(item => item.id !== course.id));
        this.noticeParameters.set({ name: course.name });
        this.notice.set('Se eliminó el curso {name}.');
        this.pageHeading().nativeElement.focus();
        void this.router.navigate(['/courses'], { replaceUrl: true });
      },
      error: error => this.deleteError.set(apiErrorMessage(error, 'No se pudo eliminar el curso.')),
    });
  }

  protected editEvaluation(category: Category, evaluation?: Evaluation): void {
    const term = this.selectedTerm();
    const detail = this.detail();
    if (!term || term.archived || detail?.status !== 'ready') return;
    const group = detail.groups.find(group => group.category.id === category.id);
    if (!evaluation && category.expectedCount !== null && (group?.evaluations.length ?? 0) >= category.expectedCount) return;
    this.evaluationEditor().open(term, category, evaluation);
  }

  protected deleteEvaluation(category: Category, evaluation: Evaluation): void {
    const term = this.selectedTerm();
    if (term && !term.archived) this.evaluationEditor().openDeletion(term, category, evaluation);
  }

  protected downloadReport(term: Term): void {
    if (this.downloading()) return;
    this.downloading.set(true);
    this.reportError.set('');
    this.reports.download(term).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.downloading.set(false)),
    ).subscribe({
      error: error => this.reportError.set(apiErrorMessage(error, 'No se pudo descargar el reporte.')),
    });
  }

  private loadDetails(course: Course) {
    return forkJoin({
      categories: this.service.listCategories(course.id),
      evaluations: this.academics.listEvaluations(course.termId),
    }).pipe(map(({ categories, evaluations }): GradingGroup[] => {
      const byCategory = new Map<string, Evaluation[]>();
      for (const evaluation of evaluations) {
        if (evaluation.courseId !== course.id) continue;
        const entries = byCategory.get(evaluation.categoryId);
        if (entries) entries.push(evaluation);
        else byCategory.set(evaluation.categoryId, [evaluation]);
      }
      return categories.map(category => ({ category, evaluations: byCategory.get(category.id) ?? [] }));
    }));
  }
}
