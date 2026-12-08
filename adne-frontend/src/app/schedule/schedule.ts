import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { forkJoin, of } from 'rxjs';
import { AcademicService, type Course } from '../core/academic.service';
import { AuthService } from '../core/auth.service';
import { DegreesService, type Degree } from '../core/degrees.service';
import type { Profile } from '../core/models';
import { AcademicHeader } from '../layout/academic-header';
import {
  conflictingDays, hours, readSchedule, scheduleColors, scheduleRows, weekdays,
  type ScheduleClass, type ScheduleColor, type ScheduleHeading,
} from './schedule-model';

@Component({
  selector: 'app-schedule',
  imports: [AcademicHeader, FormsModule],
  templateUrl: './schedule.html',
  styleUrl: './schedule.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(window:storage)': 'sync($event)' },
})
export class SchedulePage {
  private readonly auth = inject(AuthService);
  private readonly academics = inject(AcademicService);
  private readonly degreeService = inject(DegreesService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly classes = signal<ScheduleClass[]>([]);
  private storageKey = '';

  protected readonly weekdays = weekdays;
  protected readonly hours = hours;
  protected readonly colors = scheduleColors;
  protected readonly colorChoices = Object.keys(scheduleColors) as ScheduleColor[];
  protected readonly rows = computed(() => scheduleRows(this.classes()));
  protected readonly courses = signal<Course[]>([]);
  protected readonly degrees = signal<Degree[]>([]);
  protected readonly lookupFailure = signal('');
  protected readonly degreeFailure = signal('');
  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly storageFailure = signal('');
  protected readonly formError = signal('');
  protected readonly exportError = signal('');
  protected readonly announcement = signal('');
  protected readonly exporting = signal<'png' | 'pdf' | null>(null);
  protected readonly fullName = signal('');
  protected readonly studentNumber = signal('');
  protected readonly degree = signal<string | null>(null);
  protected readonly heading = computed<ScheduleHeading>(() => ({
    fullName: this.fullName().trim(),
    studentNumber: this.studentNumber().trim(),
    degree: (this.degree() ?? this.degrees()[0]?.name ?? '').trim(),
  }));
  protected draft: ScheduleClass = this.newDraft();
  protected selectedCourse = '';

  constructor() {
    this.load();
  }

  protected load(): void {
    this.state.set('loading');
    const cached = this.auth.profile();
    (cached ? of(cached) : this.auth.loadProfile()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: profile => this.initialize(profile),
      error: () => this.state.set('error'),
    });
  }

  protected sync(event: StorageEvent): void {
    if (this.storageKey && (event.key === this.storageKey || event.key === null)) this.restoreSchedule();
  }

  protected edit(dialog: HTMLDialogElement, entry?: ScheduleClass): void {
    this.draft = entry ? { ...entry, days: [...entry.days] } : this.newDraft();
    this.selectedCourse = '';
    this.formError.set('');
    dialog.showModal();
  }

  protected pickCourse(id: string): void {
    this.selectedCourse = id;
    const course = this.courses().find(item => item.id === id);
    if (course) {
      this.draft.name = course.name;
      this.draft.code = course.code ?? '';
    }
  }

  protected toggleDay(day: number, selected: boolean): void {
    this.draft.days = selected
      ? [...this.draft.days, day].sort((first, second) => first - second)
      : this.draft.days.filter(item => item !== day);
  }

  protected save(dialog: HTMLDialogElement): void {
    const entry = {
      ...this.draft,
      name: this.draft.name.trim(),
      code: this.draft.code.trim(),
      room: this.draft.room.trim(),
    };
    this.formError.set('');
    if (!entry.name || !entry.days.length || entry.end < entry.start) {
      this.formError.set(!entry.name ? 'Escribe el nombre del curso.'
        : !entry.days.length ? 'Selecciona al menos un día.'
        : 'El bloque final debe ser igual o posterior al bloque inicial.');
      return;
    }
    const current = this.restoreSchedule();
    if (!current || !this.entryStillExists(current)) return;
    const conflicts = conflictingDays(entry, current);
    if (conflicts.length) {
      this.formError.set(`Hay un choque de horario en: ${conflicts.map(day => weekdays[day]).join(', ')}.`);
      return;
    }
    const updated = entry.id ? current.map(item => item.id === entry.id ? entry : item)
      : [...current, { ...entry, id: crypto.randomUUID() }];
    if (this.persist(updated)) {
      dialog.close();
      this.announcement.set('La clase se guardó en el horario.');
    }
  }

  protected remove(dialog: HTMLDialogElement): void {
    const current = this.restoreSchedule();
    if (current && this.entryStillExists(current) && this.persist(current.filter(item => item.id !== this.draft.id))) {
      dialog.close();
      this.announcement.set('La clase se eliminó del horario.');
    }
  }

  protected async download(format: 'png' | 'pdf'): Promise<void> {
    if (this.exporting()) return;
    this.exporting.set(format);
    this.exportError.set('');
    try {
      const { downloadSchedule } = await import('./schedule-export');
      await downloadSchedule(format, this.heading(), this.rows());
    } catch {
      this.exportError.set('No pudimos descargar el horario. Inténtalo de nuevo.');
    } finally {
      this.exporting.set(null);
    }
  }

  private initialize(profile: Profile): void {
    this.storageKey = `adne.schedule.v1.${profile.id}`;
    this.fullName.set(profile.fullName);
    this.studentNumber.set(profile.studentNumber);
    this.restoreSchedule();
    this.state.set('ready');
    forkJoin({ terms: this.academics.listTerms(), courses: this.academics.listCourses() })
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: ({ terms, courses }) => {
          const activeTerms = new Set(terms.filter(term => !term.archived).map(term => term.id));
          this.courses.set(courses.filter(course => activeTerms.has(course.termId)));
        },
        error: () => this.lookupFailure.set('No pudimos cargar los cursos activos. Puedes escribir el nombre del curso.'),
      });
    this.degreeService.listDegrees().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: degrees => this.degrees.set(degrees),
      error: () => this.degreeFailure.set('No pudimos cargar tus carreras. Puedes escribir la carrera.'),
    });
  }

  private restoreSchedule(): ScheduleClass[] | null {
    try {
      const entries = readSchedule(this.storageKey);
      this.classes.set(entries);
      this.storageFailure.set('');
      return entries;
    } catch {
      this.storageFailure.set('No pudimos leer el horario guardado en este navegador.');
      return null;
    }
  }

  private entryStillExists(entries: ScheduleClass[]): boolean {
    if (!this.draft.id || entries.some(item => item.id === this.draft.id)) return true;
    this.formError.set('Esta clase ya se eliminó en otra pestaña. Cierra el formulario para continuar.');
    return false;
  }

  private persist(entries: ScheduleClass[]): boolean {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(entries));
      this.classes.set(entries);
      this.storageFailure.set('');
      return true;
    } catch {
      this.formError.set('No pudimos guardar el horario en este navegador.');
      return false;
    }
  }

  private newDraft(): ScheduleClass {
    return { id: '', name: '', code: '', room: '', days: [], start: 0, end: 0, color: 'aqua' };
  }
}
