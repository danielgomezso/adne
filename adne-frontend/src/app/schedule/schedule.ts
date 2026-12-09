import { TranslatePipe } from '../core/translate';
import { ChangeDetectionStrategy, Component, DestroyRef, DOCUMENT, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { catchError, concatMap, endWith, finalize, forkJoin, from, ignoreElements, of, tap } from 'rxjs';
import { AcademicService, type Course } from '../core/academic.service';
import { apiErrorMessage } from '../core/api-error';
import { AuthService } from '../core/auth.service';
import { DegreesService, type Degree } from '../core/degrees.service';
import type { Profile } from '../core/models';
import { AcademicHeader } from '../layout/academic-header';
import {
  hours, normalizeColor, readLegacySchedule, scheduleColorSuggestions, scheduleRows, scheduleTextColor, weekdays,
  type ScheduleClass, type ScheduleHeading,
} from './schedule-model';
import { ScheduleService } from './schedule.service';

@Component({
  selector: 'app-schedule',
  imports: [TranslatePipe, AcademicHeader, FormsModule],
  templateUrl: './schedule.html',
  styleUrl: './schedule.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SchedulePage {
  private readonly auth = inject(AuthService);
  private readonly academics = inject(AcademicService);
  private readonly degreeService = inject(DegreesService);
  private readonly schedules = inject(ScheduleService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly classes = signal<ScheduleClass[]>([]);
  private readonly tokens = getComputedStyle(inject(DOCUMENT).documentElement);

  protected readonly weekdays = weekdays;
  protected readonly hours = hours;
  protected readonly colorChoices = scheduleColorSuggestions.map(({ label, token }) => ({
    label, hex: this.readColor(token),
  }));
  protected readonly textColor = scheduleTextColor;
  protected readonly rows = computed(() => scheduleRows(this.classes()));
  protected readonly courses = signal<Course[]>([]);
  protected readonly degrees = signal<Degree[]>([]);
  protected readonly lookupFailure = signal('');
  protected readonly degreeFailure = signal('');
  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly importFailure = signal('');
  protected readonly formError = signal('');
  protected readonly exportError = signal('');
  protected readonly announcement = signal('');
  protected readonly exporting = signal<'png' | 'pdf' | null>(null);
  protected readonly saving = signal(false);
  protected readonly fullName = signal('');
  protected readonly studentNumber = signal('');
  protected readonly degree = signal<string | null>(null);
  protected readonly heading = computed<ScheduleHeading>(() => ({
    fullName: this.fullName().trim(),
    studentNumber: this.studentNumber().trim(),
    degree: (this.degree() ?? this.degrees()[0]?.name ?? '').trim(),
  }));
  protected draft: ScheduleClass = this.newDraft();
  protected colorInput = this.draft.color;
  protected colorInvalid = false;
  protected selectedCourse = '';
  private pendingId = '';

  constructor() {
    this.load();
  }

  protected load(): void {
    this.state.set('loading');
    const cached = this.auth.profile();
    forkJoin({ profile: cached ? of(cached) : this.auth.loadProfile(), entries: this.schedules.list() }).pipe(
      concatMap(({ profile, entries }) => {
        this.classes.set(entries);
        this.initialize(profile);
        return this.importLegacy(profile.id);
      }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: () => this.state.set('ready'),
      error: () => this.state.set('error'),
    });
  }

  protected edit(dialog: HTMLDialogElement, entry?: ScheduleClass): void {
    this.draft = entry ? { ...entry, days: [...entry.days] } : this.newDraft();
    this.setColor(this.draft.color);
    this.pendingId = '';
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

  protected setColor(value: string): void {
    this.colorInput = value;
    const normalized = normalizeColor(value);
    this.colorInvalid = normalized === null;
    if (normalized) this.draft.color = normalized;
  }

  protected cancel(event: Event): void {
    if (this.saving()) event.preventDefault();
  }

  protected save(dialog: HTMLDialogElement): void {
    if (this.saving()) return;
    const entry = {
      ...this.draft,
      name: this.draft.name.trim(),
      code: this.draft.code.trim(),
      room: this.draft.room.trim(),
    };
    this.formError.set('');
    if (!entry.name || !entry.days.length || entry.end < entry.start || this.colorInvalid) {
      this.formError.set(!entry.name ? 'Escribe el nombre del curso.'
        : !entry.days.length ? 'Selecciona al menos un día.'
        : entry.end < entry.start ? 'El bloque final debe ser igual o posterior al bloque inicial.'
        : 'Escribe un código HEX de seis dígitos, por ejemplo #033E44.');
      return;
    }
    if (!entry.id) this.pendingId ||= crypto.randomUUID();
    const request = entry.id ? this.schedules.update(entry) : this.schedules.create({ ...entry, id: this.pendingId });
    this.saving.set(true);
    request.pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.saving.set(false))).subscribe({
      next: saved => {
        this.applySavedClass(saved);
        dialog.close();
        this.announcement.set('La clase se guardó en el horario.');
      },
      error: error => this.formError.set(apiErrorMessage(error, 'No pudimos guardar la clase. Inténtalo de nuevo.')),
    });
  }

  protected remove(dialog: HTMLDialogElement): void {
    if (this.saving()) return;
    const { id } = this.draft;
    this.formError.set('');
    this.saving.set(true);
    this.schedules.delete(id).pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.saving.set(false))).subscribe({
      next: () => {
        this.classes.update(current => current.filter(item => item.id !== id));
        dialog.close();
        this.announcement.set('La clase se eliminó del horario.');
      },
      error: error => this.formError.set(apiErrorMessage(error, 'No pudimos eliminar la clase. Inténtalo de nuevo.')),
    });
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
    this.fullName.set(profile.fullName);
    this.studentNumber.set(profile.studentNumber);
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

  private importLegacy(studentId: string) {
    this.importFailure.set('');
    const key = `adne.schedule.v1.${studentId}`;
    const failure = 'Algunas clases de este navegador siguen pendientes de importar. Si hay cruces, ajusta el horario y vuelve a intentar.';
    let entries: ScheduleClass[];
    try {
      const aqua = this.readColor('--color-border-subtle');
      entries = readLegacySchedule(localStorage.getItem(key), {
        mist: this.readColor('--color-surface-muted'), aqua, cyan: aqua,
        teal: this.readColor('--color-teal-mid'), bright: this.readColor('--color-cyan-bright'),
      });
    } catch {
      this.importFailure.set('No pudimos leer las clases guardadas en este navegador.');
      return of(undefined);
    }
    return from(entries).pipe(
      concatMap(entry => this.schedules.create(entry).pipe(
        tap(saved => {
          this.applySavedClass(saved);
          this.clearLegacyEntry(key, entry.id);
        }),
        catchError(() => {
          this.importFailure.set(failure);
          return of(null);
        }),
      )),
      ignoreElements(),
      endWith(undefined),
    );
  }

  private clearLegacyEntry(key: string, id: string): void {
    const stored = localStorage.getItem(key);
    if (stored === null) return;
    const remaining = (JSON.parse(stored) as { id: string }[]).filter(item => item.id !== id);
    if (remaining.length) localStorage.setItem(key, JSON.stringify(remaining));
    else localStorage.removeItem(key);
  }

  private applySavedClass(saved: ScheduleClass): void {
    this.classes.update(current => [...current.filter(item => item.id !== saved.id), saved]);
  }

  private readColor(token: string): string {
    return this.tokens.getPropertyValue(token).trim().toUpperCase();
  }

  private newDraft(): ScheduleClass {
    return { id: '', name: '', code: '', room: '', days: [], start: 0, end: 0, color: this.readColor('--color-border-subtle') };
  }
}
