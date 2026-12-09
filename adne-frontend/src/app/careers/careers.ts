import { TranslatePipe } from '../core/translate';
import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { type AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize, forkJoin } from 'rxjs';
import { AcademicService, type Course, type Term } from '../core/academic.service';
import { apiErrorMessage } from '../core/api-error';
import { type Degree, type DegreeInput, DegreesService } from '../core/degrees.service';
import { AcademicHeader } from '../layout/academic-header';
import { ImportantDocuments } from './important-documents';

const planUrlMaxLength = 2048;
const nameOrder = new Intl.Collator('es-CR');
const requiredName = [Validators.required, Validators.pattern(/\S/), Validators.maxLength(160)];

function parsePlanUrl(value: string): URL | null {
  const text = value.trim();
  const authority = /^https?:\/\/([^/?#]+)/i.exec(text)?.[1];
  if (!authority || authority.includes('@') || /[\s\\]|%(?![\da-f]{2})/i.test(text)) return null;
  try {
    const url = new URL(text);
    return url.href.length <= planUrlMaxLength ? url : null;
  } catch {
    return null;
  }
}

function validatePlanUrl(control: AbstractControl<string>) {
  return !control.value.trim() || parsePlanUrl(control.value) ? null : { planUrl: true };
}

@Component({
  selector: 'adne-careers',
  imports: [TranslatePipe, AcademicHeader, ImportantDocuments, NgTemplateOutlet, ReactiveFormsModule, RouterLink],
  templateUrl: './careers.html',
  styleUrl: './careers.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CareersPage {
  private readonly service = inject(DegreesService);
  private readonly academics = inject(AcademicService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly editor = viewChild.required<ElementRef<HTMLDialogElement>>('editor');
  private readonly deleteDialog = viewChild.required<ElementRef<HTMLDialogElement>>('deleteDialog');
  private readonly createTrigger = viewChild<ElementRef<HTMLButtonElement>>('createTrigger');
  private readonly degrees = signal<Degree[]>([]);
  private readonly terms = signal<Term[]>([]);
  private readonly courses = signal<Course[]>([]);
  private readonly selectedId = signal<string | null>(null);
  protected readonly loading = signal(false);
  protected readonly loadError = signal('');
  protected readonly saving = signal(false);
  protected readonly deleting = signal(false);
  protected readonly editorError = signal('');
  protected readonly deleteError = signal('');
  protected readonly notice = signal('');
  protected readonly editing = signal<Degree | null>(null);
  protected readonly pendingDeletion = signal<Degree | null>(null);

  protected readonly degreeList = computed(() => [...this.degrees()].sort((a, b) => nameOrder.compare(a.name, b.name)));
  protected readonly selectedDegree = computed(() =>
    this.degreeList().find(degree => degree.id === this.selectedId()) ?? this.degreeList()[0]);
  protected readonly selectedPlan = computed(() => parsePlanUrl(this.selectedDegree()?.studyPlanUrl ?? ''));
  protected readonly courseGroups = computed(() => {
    const degreeId = this.selectedDegree()?.id;
    const linked = this.courses().filter(course => course.degreeId === degreeId);
    const byTerm = new Map<string, Course[]>();
    for (const course of linked) {
      const group = byTerm.get(course.termId);
      if (group) group.push(course);
      else byTerm.set(course.termId, [course]);
    }
    const groups = this.terms().map(term => {
      const courses = byTerm.get(term.id) ?? [];
      byTerm.delete(term.id);
      return { term, courses };
    });
    return {
      active: groups.find(group => !group.term.archived),
      archived: groups.filter(group => group.term.archived && group.courses.length),
      unknown: Array.from(byTerm.values()).flat(),
    };
  });
  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', requiredName],
    institution: ['', requiredName],
    notes: ['', Validators.maxLength(2000)],
    studyPlanUrl: ['', [Validators.maxLength(planUrlMaxLength), validatePlanUrl]],
  });

  constructor() {
    this.load();
  }

  protected load(): void {
    if (this.loading()) return;
    this.loading.set(true);
    this.loadError.set('');
    forkJoin({
      degrees: this.service.listDegrees(),
      terms: this.academics.listTerms(),
      courses: this.academics.listCourses(),
    }).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.loading.set(false)),
    ).subscribe({
      next: ({ degrees, terms, courses }) => {
        this.degrees.set(degrees);
        this.terms.set(terms);
        this.courses.set(courses);
      },
      error: error => this.loadError.set(apiErrorMessage(error, 'No se pudieron cargar tus carreras y cursos.')),
    });
  }

  protected selectDegree(degree: Degree): void {
    this.selectedId.set(degree.id);
  }

  protected invalid(field: keyof DegreeInput): boolean {
    const control = this.form.controls[field];
    return control.touched && control.invalid;
  }

  protected openEditor(degree?: Degree): void {
    this.editing.set(degree ?? null);
    this.editorError.set('');
    this.form.reset({
      name: degree?.name ?? '',
      institution: degree?.institution ?? '',
      notes: degree?.notes ?? '',
      studyPlanUrl: degree?.studyPlanUrl ?? '',
    });
    this.editor().nativeElement.showModal();
  }

  protected closeEditor(event?: Event): void {
    event?.preventDefault();
    if (!this.saving()) this.editor().nativeElement.close();
  }

  protected save(form: HTMLFormElement): void {
    if (this.saving() || !this.editor().nativeElement.open) return;
    this.editorError.set('');
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      form.querySelector<HTMLElement>('input.ng-invalid, textarea.ng-invalid')?.focus();
      return;
    }
    const values = this.form.getRawValue();
    const input: DegreeInput = {
      name: values.name.trim(),
      institution: values.institution.trim(),
      notes: values.notes.trim() || null,
      studyPlanUrl: parsePlanUrl(values.studyPlanUrl)?.href ?? null,
    };
    const degree = this.editing();
    this.saving.set(true);
    this.notice.set('');
    const request = degree ? this.service.updateDegree(degree.id, input) : this.service.createDegree(input);
    request.pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.saving.set(false)),
    ).subscribe({
      next: saved => {
        this.degrees.update(degrees => degree ? degrees.map(item => item.id === saved.id ? saved : item) : [...degrees, saved]);
        this.selectDegree(saved);
        this.editor().nativeElement.close();
        this.notice.set(degree ? 'Se guardaron los cambios de la carrera.' : 'Se creó la carrera.');
      },
      error: error => this.editorError.set(apiErrorMessage(error, 'No se pudo guardar la carrera.')),
    });
  }

  protected openDelete(degree: Degree): void {
    this.pendingDeletion.set(degree);
    this.deleteError.set('');
    this.deleteDialog().nativeElement.showModal();
  }

  protected closeDelete(event?: Event): void {
    event?.preventDefault();
    if (!this.deleting()) this.deleteDialog().nativeElement.close();
  }

  protected confirmDelete(): void {
    const degree = this.pendingDeletion();
    if (!degree || this.deleting() || !this.deleteDialog().nativeElement.open) return;
    this.deleting.set(true);
    this.notice.set('');
    this.deleteError.set('');
    this.service.deleteDegree(degree.id).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.deleting.set(false)),
    ).subscribe({
      next: () => {
        this.deleteDialog().nativeElement.close();
        this.degrees.update(degrees => degrees.filter(item => item.id !== degree.id));
        this.courses.update(courses => courses.filter(course => course.degreeId !== degree.id));
        this.selectedId.set(null);
        this.notice.set('Se eliminó la carrera.');
        this.createTrigger()?.nativeElement.focus();
      },
      error: error => this.deleteError.set(apiErrorMessage(error, 'No se pudo eliminar la carrera.')),
    });
  }
}
