import { ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, inject, output, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { localDateKey } from '../core/academic-dates';
import type { Term } from '../core/academic.service';
import { apiErrorMessage } from '../core/api-error';
import { type Category, CoursesService, type Evaluation, type EvaluationInput } from '../core/courses.service';
import { fromPoints, roundToCents, scoreScales, type ScoreScale, toPoints } from './course-grades';

const scorePattern = /^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/;

interface EvaluationContext {
  term: Term;
  category: Category;
  evaluation?: Evaluation;
}

@Component({
  selector: 'adne-evaluation-editor',
  imports: [ReactiveFormsModule],
  templateUrl: './evaluation-editor.html',
  styleUrl: './course-dialog.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EvaluationEditor {
  readonly changed = output<void>();
  private readonly service = inject(CoursesService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly deletion = viewChild.required<ElementRef<HTMLDialogElement>>('deletion');
  protected readonly context = signal<EvaluationContext | null>(null);
  protected readonly pending = signal(false);
  protected readonly error = signal('');
  protected readonly submitted = signal(false);
  protected readonly scales = scoreScales;
  protected readonly score = signal<{ scale: ScoreScale; text: string }>({ scale: 'points', text: '' });
  protected readonly form = inject(NonNullableFormBuilder).group({
    title: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(160)]],
    dueDate: ['', [Validators.required, Validators.pattern(/^(?!0000)\d{4}-\d{2}-\d{2}$/)]],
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
    if (term.archived || this.pending()) return;
    this.context.set({ term, category, evaluation });
    this.error.set('');
    this.submitted.set(false);
    const today = localDateKey(new Date());
    const dueDate = today < term.startDate ? term.startDate : today > term.endDate ? term.endDate : today;
    this.form.reset({
      title: evaluation?.title ?? '',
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
    if (this.form.invalid || this.dateInvalid() || this.scoreError()) return;

    const { title, dueDate, totalPoints } = this.form.getRawValue();
    const score = this.score();
    const input: EvaluationInput = {
      title: title.trim(), dueDate, totalPoints: totalPoints!,
      earnedPoints: score.text ? toPoints(Number(score.text), score.scale, totalPoints!) : null,
    };
    this.pending.set(true);
    this.service.saveEvaluation(context.category.courseId, context.category.id, input, context.evaluation?.id).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.pending.set(false)),
    ).subscribe({
      next: () => {
        dialog.close();
        this.changed.emit();
      },
      error: error => this.error.set(apiErrorMessage(error, 'No se pudo guardar la evaluación.')),
    });
  }

  protected confirmDelete(): void {
    const context = this.context();
    const dialog = this.deletion().nativeElement;
    if (!context?.evaluation || this.pending() || !dialog.open) return;
    this.pending.set(true);
    this.error.set('');
    this.service.deleteEvaluation(context.category.courseId, context.category.id, context.evaluation.id).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.pending.set(false)),
    ).subscribe({
      next: () => {
        dialog.close();
        this.changed.emit();
      },
      error: error => this.error.set(apiErrorMessage(error, 'No se pudo eliminar la evaluación.')),
    });
  }
}
