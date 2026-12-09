import { TranslatePipe } from '../core/translate';
import { ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, inject, output, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize, type Subscription } from 'rxjs';
import { localDateKey } from '../core/academic-dates';
import type { Course, Term } from '../core/academic.service';
import { apiErrorMessage } from '../core/api-error';
import { type Category, CoursesService, type Evaluation, type EvaluationInput } from '../core/courses.service';
import { fromPoints, roundToCents, scoreScales, type ScoreScale, toPoints } from './course-grades';

const scorePattern = /^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/;

type EvaluationContext = { term: Term } & (
  | { category: Category; evaluation?: Evaluation; courses?: never }
  | { courses: readonly Course[]; category?: never; evaluation?: never }
);

@Component({
  selector: 'adne-evaluation-editor',
  imports: [TranslatePipe, ReactiveFormsModule],
  templateUrl: './evaluation-editor.html',
  styleUrl: './course-dialog.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EvaluationEditor {
  readonly changed = output<string | undefined>();
  private readonly service = inject(CoursesService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly deletion = viewChild.required<ElementRef<HTMLDialogElement>>('deletion');
  private categoryRequest?: Subscription;
  protected readonly context = signal<EvaluationContext | null>(null);
  protected readonly courseId = signal('');
  protected readonly categoryId = signal('');
  protected readonly categories = signal<Category[]>([]);
  protected readonly loadingCategories = signal(false);
  protected readonly categoryError = signal('');
  protected readonly pending = signal(false);
  protected readonly error = signal('');
  protected readonly submitted = signal(false);
  protected readonly scales = scoreScales;
  protected readonly score = signal<{ scale: ScoreScale; text: string }>({ scale: 'points', text: '' });
  protected readonly form = inject(NonNullableFormBuilder).group({
    title: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(160)]],
    dueDate: ['', [Validators.required, Validators.pattern(/^(?!0000)\d{4}-\d{2}-\d{2}$/)]],
    notes: ['', Validators.maxLength(1000)],
    totalPoints: new FormControl<number | null>(null, [
      Validators.required, Validators.min(.01), Validators.max(99_999_999.99), Validators.pattern(scorePattern),
    ]),
  });
  private readonly total = toSignal(this.form.controls.totalPoints.valueChanges, { initialValue: null });
  protected readonly scoreError = computed(() => {
    const { scale, text } = this.score();
    if (!text) return '';
    if (!scorePattern.test(text)) return 'Ingresa un valor positivo o cero con hasta dos decimales.';
    const limit = scale === 'points' ? this.total() : 100;
    return limit !== null && Number(text) > limit ? 'El resultado supera el máximo de la evaluación.' : '';
  });

  open(term: Term, category: Category, evaluation?: Evaluation): void {
    const today = localDateKey(new Date());
    const dueDate = today < term.startDate ? term.startDate : today > term.endDate ? term.endDate : today;
    this.openForm({ term, category, evaluation }, dueDate);
  }

  openFromCalendar(term: Term, courses: readonly Course[], dueDate: string): void {
    this.openForm({ term, courses }, dueDate);
  }

  private openForm(context: EvaluationContext, dueDate: string): void {
    if (context.term.archived || this.pending()) return;
    this.context.set(context);
    this.selectCourse('');
    this.error.set('');
    this.submitted.set(false);
    const { evaluation } = context;
    this.form.reset({
      title: evaluation?.title ?? '',
      notes: evaluation?.notes ?? '',
      dueDate: evaluation?.dueDate ?? dueDate,
      totalPoints: evaluation?.totalPoints ?? null,
    });
    this.score.set({ scale: 'points', text: evaluation?.earnedPoints?.toString() ?? '' });
    this.dialog().nativeElement.showModal();
  }

  openDeletion(term: Term, category: Category, evaluation: Evaluation): void {
    if (term.archived || this.pending()) return;
    this.context.set({ term, category, evaluation });
    this.error.set('');
    this.deletion().nativeElement.showModal();
  }

  protected selectCourse(id: string): void {
    this.categoryRequest?.unsubscribe();
    this.courseId.set(id);
    this.categoryId.set('');
    this.categories.set([]);
    this.categoryError.set('');
    this.loadingCategories.set(!!id);
    if (!id) return;
    this.categoryRequest = this.service.listCategories(id).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.loadingCategories.set(false)),
    ).subscribe({
      next: categories => this.categories.set(categories),
      error: error => this.categoryError.set(apiErrorMessage(error, 'No se pudieron cargar los rubros.')),
    });
  }

  protected scoreFor(scale: ScoreScale): string {
    const source = this.score();
    if (source.scale === scale) return source.text;
    if (!source.text || this.scoreError()) return '';
    if (source.scale !== 'points' && scale !== 'points') return source.text;
    const total = this.total();
    if (!total || this.form.controls.totalPoints.invalid) return '';
    const converted = fromPoints(toPoints(Number(source.text), source.scale, total), scale, total);
    return String(roundToCents(converted));
  }

  protected setScore(scale: ScoreScale, text: string): void {
    this.score.set({ scale, text });
  }

  protected close(dialog: HTMLDialogElement, event?: Event): void {
    event?.preventDefault();
    if (!this.pending()) dialog.close();
  }

  protected dateInvalid(): boolean {
    const term = this.context()?.term;
    const { dueDate } = this.form.controls;
    return dueDate.invalid || !!term && (dueDate.value < term.startDate || dueDate.value > term.endDate);
  }

  protected save(): void {
    const context = this.context();
    const dialog = this.dialog().nativeElement;
    if (!context || this.pending() || !dialog.open) return;
    this.submitted.set(true);
    this.error.set('');
    const category = context.category ?? this.categories().find(item => item.id === this.categoryId());
    if (!category || this.form.invalid || this.dateInvalid() || this.scoreError()) return;

    const { title, dueDate, totalPoints, notes } = this.form.getRawValue();
    const score = this.score();
    const input: EvaluationInput = {
      title: title.trim(), dueDate, totalPoints: totalPoints!, notes: notes.trim() || null,
      earnedPoints: score.text ? toPoints(Number(score.text), score.scale, totalPoints!) : null,
    };
    this.pending.set(true);
    this.service.saveEvaluation(category.courseId, category.id, input, context.evaluation?.id).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.pending.set(false)),
    ).subscribe({
      next: saved => {
        dialog.close();
        this.changed.emit(saved.dueDate);
      },
      error: error => this.error.set(apiErrorMessage(error, 'No se pudo guardar la evaluación.')),
    });
  }

  protected confirmDelete(): void {
    const context = this.context();
    const dialog = this.deletion().nativeElement;
    if (!context?.category || !context.evaluation || this.pending() || !dialog.open) return;
    this.pending.set(true);
    this.error.set('');
    this.service.deleteEvaluation(context.category.courseId, context.category.id, context.evaluation.id).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.pending.set(false)),
    ).subscribe({
      next: () => {
        dialog.close();
        this.changed.emit(undefined);
      },
      error: error => this.error.set(apiErrorMessage(error, 'No se pudo eliminar la evaluación.')),
    });
  }
}
