import { TranslatePipe } from '../core/translate';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, inject, output, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { AcademicService, type Term } from '../core/academic.service';
import { apiErrorMessage } from '../core/api-error';

@Component({
  selector: 'adne-calendar-task-editor',
  imports: [TranslatePipe, ReactiveFormsModule],
  templateUrl: './calendar-task-editor.html',
  styleUrl: '../courses/course-dialog.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CalendarTaskEditor {
  readonly saved = output<string>();
  private readonly academics = inject(AcademicService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  protected readonly term = signal<Term | null>(null);
  protected readonly pending = signal(false);
  protected readonly submitted = signal(false);
  protected readonly error = signal('');
  protected readonly form = inject(NonNullableFormBuilder).group({
    title: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(160)]],
    dueDate: ['', [Validators.required, Validators.pattern(/^(?!0000)\d{4}-\d{2}-\d{2}$/)]],
  });

  open(term: Term, dueDate: string): void {
    if (term.archived || this.pending()) return;
    this.term.set(term);
    this.form.reset({ title: '', dueDate });
    this.submitted.set(false);
    this.error.set('');
    this.dialog().nativeElement.showModal();
  }

  protected close(event?: Event): void {
    event?.preventDefault();
    if (!this.pending()) this.dialog().nativeElement.close();
  }

  protected dateInvalid(): boolean {
    const term = this.term();
    const date = this.form.controls.dueDate;
    return date.invalid || !!term && (date.value < term.startDate || date.value > term.endDate);
  }

  protected save(): void {
    const term = this.term();
    const dialog = this.dialog().nativeElement;
    if (!term || this.pending() || !dialog.open) return;
    this.submitted.set(true);
    this.error.set('');
    if (this.form.invalid || this.dateInvalid()) return;
    const { title, dueDate } = this.form.getRawValue();
    this.pending.set(true);
    this.academics.createCalendarTask(term.id, { title: title.trim(), dueDate }).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.pending.set(false)),
    ).subscribe({
      next: task => {
        dialog.close();
        this.saved.emit(task.dueDate);
      },
      error: error => this.error.set(apiErrorMessage(error, 'No se pudo guardar la tarea.')),
    });
  }
}
