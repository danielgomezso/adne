import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, inject, output, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { apiErrorMessage } from '../core/api-error';
import { NonAcademicTasksService, type NonAcademicTask } from '../core/non-academic-tasks.service';
import { TranslatePipe } from '../core/translate';

@Component({
  selector: 'adne-non-academic-task-editor',
  imports: [TranslatePipe, ReactiveFormsModule],
  templateUrl: './non-academic-task-editor.html',
  styleUrl: '../courses/course-dialog.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NonAcademicTaskEditor {
  readonly saved = output<NonAcademicTask>();
  readonly deleted = output<string>();

  private readonly tasks = inject(NonAcademicTasksService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly editor = viewChild.required<ElementRef<HTMLDialogElement>>('editor');
  private readonly deletion = viewChild.required<ElementRef<HTMLDialogElement>>('deletion');

  protected readonly task = signal<NonAcademicTask | undefined>(undefined);
  protected readonly pending = signal(false);
  protected readonly submitted = signal(false);
  protected readonly error = signal('');
  protected readonly form = inject(NonNullableFormBuilder).group({
    title: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(160)]],
    description: ['', Validators.maxLength(2000)],
    taskDate: ['', [Validators.required, Validators.pattern(/^(?!0000)\d{4}-\d{2}-\d{2}$/)]],
  });

  open(date: string, task?: NonAcademicTask): void {
    if (this.pending()) return;
    this.task.set(task);
    this.submitted.set(false);
    this.error.set('');
    this.form.reset({ title: task?.title ?? '', description: task?.description ?? '', taskDate: date });
    this.editor().nativeElement.showModal();
  }

  openDeletion(task: NonAcademicTask): void {
    if (this.pending()) return;
    this.task.set(task);
    this.error.set('');
    this.deletion().nativeElement.showModal();
  }

  protected close(dialog: HTMLDialogElement, event?: Event): void {
    event?.preventDefault();
    if (!this.pending()) dialog.close();
  }

  protected save(): void {
    const dialog = this.editor().nativeElement;
    if (this.pending() || !dialog.open) return;
    this.submitted.set(true);
    this.error.set('');
    if (this.form.invalid) return;

    const { title, description, taskDate } = this.form.getRawValue();
    this.pending.set(true);
    this.tasks.save({ title: title.trim(), description: description.trim() || null, taskDate }, this.task()?.id)
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.pending.set(false)))
      .subscribe({
        next: task => {
          dialog.close();
          this.saved.emit(task);
        },
        error: error => this.error.set(apiErrorMessage(error, 'Could not save the task.')),
      });
  }

  protected confirmDelete(): void {
    const task = this.task();
    const dialog = this.deletion().nativeElement;
    if (!task || this.pending() || !dialog.open) return;
    this.error.set('');
    this.pending.set(true);
    this.tasks.delete(task.id)
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.pending.set(false)))
      .subscribe({
        next: () => {
          dialog.close();
          this.deleted.emit(task.id);
        },
        error: error => this.error.set(apiErrorMessage(error, 'Could not delete the task.')),
      });
  }
}
