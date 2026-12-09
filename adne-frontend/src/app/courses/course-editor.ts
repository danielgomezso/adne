import { TranslatePipe } from '../core/translate';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormArray, FormControl, FormGroup, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize, map } from 'rxjs';
import type { Course, Term } from '../core/academic.service';
import { apiErrorMessage } from '../core/api-error';
import { type CoursePlanInput, CoursesService } from '../core/courses.service';
import type { Degree } from '../core/degrees.service';
import { formatNumber, type GradingGroup, sumWeights } from './course-grades';

const decimal = Validators.pattern(/^\d+(?:\.\d{1,2})?$/);

function categoryForm(group?: GradingGroup) {
  const category = group?.category;
  return new FormGroup({
    id: new FormControl(category?.id ?? null),
    registered: new FormControl(group?.evaluations.length ?? 0, { nonNullable: true }),
    name: new FormControl(category?.name ?? '', {
      nonNullable: true, validators: [Validators.required, Validators.pattern(/\S/), Validators.maxLength(120)],
    }),
    weight: new FormControl(category?.weight ?? null, {
      validators: [Validators.required, Validators.min(.01), Validators.max(100), decimal],
    }),
    mode: new FormControl<'fixed' | 'open'>(category?.expectedCount == null ? 'open' : 'fixed', { nonNullable: true }),
    count: new FormControl(category?.expectedCount ?? null),
  });
}

@Component({
  selector: 'adne-course-editor',
  imports: [TranslatePipe, ReactiveFormsModule],
  templateUrl: './course-editor.html',
  styleUrl: './course-dialog.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CourseEditor {
  readonly degrees = input.required<readonly Degree[]>();
  readonly saved = output<Course>();
  private readonly service = inject(CoursesService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private originalGroups: readonly GradingGroup[] = [];
  protected readonly term = signal<Term | null>(null);
  protected readonly editing = signal<Course | null>(null);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly submitted = signal(false);
  protected readonly formatNumber = formatNumber;
  protected readonly categories = new FormArray<ReturnType<typeof categoryForm>>([]);
  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(160)]],
    code: ['', Validators.maxLength(40)],
    degreeId: ['', Validators.required],
    passingGrade: new FormControl<number | null>(null, [Validators.min(0), Validators.max(100), decimal]),
    categories: this.categories,
  });
  protected readonly weightTotal = toSignal(this.categories.valueChanges.pipe(
    map(() => sumWeights(this.categories.getRawValue().map(row => row.weight ?? 0))),
  ), { initialValue: 0 });

  open(term: Term, course?: Course, groups: readonly GradingGroup[] = []): void {
    if (term.archived || this.saving()) return;
    this.term.set(term);
    this.editing.set(course ?? null);
    this.originalGroups = groups;
    this.error.set('');
    this.submitted.set(false);
    this.categories.clear();
    for (const group of groups) this.categories.push(categoryForm(group));
    this.form.patchValue({
      name: course?.name ?? '',
      code: course?.code ?? '',
      degreeId: course?.degreeId ?? this.degrees()[0]?.id ?? '',
      passingGrade: course?.passingGrade ?? null,
    });
    this.form.markAsPristine();
    this.form.markAsUntouched();
    this.dialog().nativeElement.showModal();
  }

  protected addCategory(): void {
    this.categories.push(categoryForm());
  }

  protected removeCategory(index: number): void {
    if (this.categories.at(index).controls.registered.value === 0) this.categories.removeAt(index);
  }

  protected countInvalid(index: number): boolean {
    const { mode, count, registered } = this.categories.at(index).getRawValue();
    return mode === 'fixed' && (count === null || !Number.isInteger(count)
      || count < Math.max(1, registered) || count > 2_147_483_647);
  }

  protected close(event?: Event): void {
    event?.preventDefault();
    if (!this.saving()) this.dialog().nativeElement.close();
  }

  protected save(): void {
    const term = this.term();
    if (!term || this.saving() || !this.dialog().nativeElement.open) return;
    this.error.set('');
    this.submitted.set(true);
    if (this.form.invalid || this.weightTotal() > 100 || this.categories.controls.some((_, index) => this.countInvalid(index))) {
      this.form.markAllAsTouched();
      this.error.set('Revisa los campos y la ponderación de los rubros.');
      return;
    }

    const { name, code, degreeId, passingGrade, categories } = this.form.getRawValue();
    const previous = new Map(this.originalGroups.map(group => [group.category.id, group.category]));
    const retainedIds = new Set(categories.map(row => row.id));
    const input: CoursePlanInput = {
      course: { name: name.trim(), code: code.trim() || null, degreeId, passingGrade, termId: term.id },
      removedCategoryIds: [...previous.keys()].filter(id => !retainedIds.has(id)),
      categories: categories.map(row => ({
        id: row.id,
        category: { name: row.name.trim(), weight: row.weight!, expectedCount: row.mode === 'fixed' ? row.count : null },
      })).filter(({ id, category }) => {
        const old = id === null ? undefined : previous.get(id);
        return !old || old.name !== category.name || old.weight !== category.weight || old.expectedCount !== category.expectedCount;
      }),
    };
    this.saving.set(true);
    this.service.savePlan(input, this.editing()?.id).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.saving.set(false)),
    ).subscribe({
      next: course => {
        this.dialog().nativeElement.close();
        this.saved.emit(course);
      },
      error: error => this.error.set(apiErrorMessage(error, 'No se pudo guardar el curso.')),
    });
  }
}
