import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it } from 'vitest';
import { environment } from '../../environments/environment';
import { AuthService } from '../core/auth.service';
import type { CalendarEntry, CalendarTask, Course, Term } from '../core/academic.service';
import { DashboardPage } from './dashboard';

const api = environment.apiUrl;
const endedTerm: Term = {
  id: 'term', name: 'Primer semestre', startDate: '2024-01-01', endDate: '2024-02-29', archived: false,
};
const course: Course = {
  id: 'course', termId: 'term', degreeId: 'degree', name: 'Cálculo', code: 'MAT101', passingGrade: 70, configuredWeight: 100,
};

function setup() {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
      { provide: AuthService, useValue: { profile: signal({ fullName: 'Daniela Mora' }) } },
    ],
  });
  const fixture = TestBed.createComponent(DashboardPage);
  const http = TestBed.inject(HttpTestingController);
  const root = fixture.nativeElement as HTMLElement;
  const refresh = () => fixture.detectChanges();
  refresh();
  http.expectOne(api + '/non-academic-tasks').flush([]);
  return { http, root, refresh };
}

function loadCalendar(http: HttpTestingController, evaluations: CalendarEntry[], tasks: CalendarTask[] = []) {
  http.expectOne({ url: api + '/terms/term/evaluations', method: 'GET' }).flush(evaluations);
  http.expectOne({ url: api + '/terms/term/tasks', method: 'GET' }).flush(tasks);
  http.expectOne({ url: api + '/courses?termId=term', method: 'GET' }).flush([course]);
}

describe('Academic dashboard', () => {
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    sessionStorage.removeItem('adne.dashboard.dailyQuote');
  });

  it('shows evaluation details and moves a finished cycle into read-only history after confirmation', () => {
    const { http, root, refresh } = setup();
    http.expectOne({ url: api + '/terms', method: 'GET' }).flush([endedTerm]);
    refresh();
    loadCalendar(http, [
      {
        id: 'evaluation', courseId: 'course', courseName: 'Cálculo', categoryId: 'category',
        categoryName: 'Exámenes', title: 'Primer parcial', dueDate: '2024-02-29', totalPoints: 40, earnedPoints: 0,
      },
    ]);
    refresh();
    expect(root.querySelector('h1')?.textContent).toContain('¡Hola, Daniela!');
    expect(root.querySelector('.day-detail')?.textContent).toContain('0 / 40 pts');
    const panels = Array.from(root.querySelectorAll<HTMLDetailsElement>('.cycle-disclosure'));
    expect(panels.map(panel => panel.open)).toEqual([false, false]);

    root.querySelector<HTMLButtonElement>('[aria-label="Mes anterior"]')!.click();
    refresh();
    expect(root.querySelector('#calendar-month')?.textContent).toContain('enero');
    root.querySelector<HTMLButtonElement>('[aria-label="Mes siguiente"]')!.click();
    refresh();
    root.querySelector<HTMLButtonElement>('.day[aria-label$="1 evaluación"]')!.click();
    refresh();
    expect(root.querySelector('.day-detail')?.textContent).toContain('Primer parcial');

    const dialog = root.querySelector<HTMLDialogElement>('.archive-dialog')!;
    dialog.showModal = () => { dialog.open = true; };
    dialog.close = () => { dialog.open = false; };
    root.querySelector<HTMLButtonElement>('.closing-banner .primary-button')!.click();
    expect(dialog.open).toBe(true);
    http.expectNone(api + '/terms/term/archive');
    dialog.querySelector<HTMLButtonElement>('.primary-button')!.click();
    http.expectOne({ url: api + '/terms/term/archive', method: 'POST' }).flush({ ...endedTerm, archived: true });
    refresh();

    expect(dialog.open).toBe(false);
    expect(root.querySelector('.closing-banner')).toBeNull();
    expect(root.querySelector('.history-term')?.textContent).toContain(endedTerm.name);
    expect(panels.map(panel => panel.open)).toEqual([false, true]);
    expect(root.querySelector('.archived-courses')?.textContent).toContain('MAT101');
    expect(root.querySelector('.day-actions')).toBeNull();
    expect(root.querySelector('.cycle-form')?.textContent).toContain('Crear ciclo');
  });

  it('rejects a reversed date range and creates a cycle using date-only values', () => {
    const { http, root, refresh } = setup();
    http.expectOne(api + '/terms').flush([]);
    refresh();
    const fill = (id: string, value: string) => {
      const field = root.querySelector<HTMLInputElement>('#term-' + id)!;
      field.value = value;
      field.dispatchEvent(new Event('input', { bubbles: true }));
    };
    const submit = () => root.querySelector('form.cycle-form')!.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    fill('name', '  Segundo semestre  ');
    fill('start', '2099-07-01');
    fill('end', '2099-06-15');
    submit();
    refresh();
    http.expectNone({ url: api + '/terms', method: 'POST' });
    expect(root.querySelector('.form-error')?.textContent).toContain('igual o posterior');
    fill('end', '2099-12-15');
    submit();
    const request = http.expectOne({ url: api + '/terms', method: 'POST' });
    expect(request.request.body).toEqual({ name: 'Segundo semestre', startDate: '2099-07-01', endDate: '2099-12-15' });
    request.flush({ ...request.request.body, id: 'new-term', archived: false });
    refresh();
    http.expectOne(api + '/terms/new-term/evaluations').flush([]);
    http.expectOne(api + '/terms/new-term/tasks').flush([]);
    http.expectOne(api + '/courses?termId=new-term').flush([]);
    refresh();
    expect(root.querySelector('#cycle-heading')?.textContent).toContain('Ciclo activo');
    expect(root.querySelector('.closing-banner')).toBeNull();
    expect(root.querySelector('.day-actions')?.textContent).toContain('Agregar tarea no evaluada');
    expect(root.querySelector('.day-actions')?.textContent).not.toContain('Agregar evaluación');
  });

  it('creates assessments and ungraded tasks from a selected calendar day', () => {
    const { http, root, refresh } = setup();
    http.expectOne(api + '/terms').flush([endedTerm]);
    refresh();
    loadCalendar(http, []);
    refresh();
    root.querySelector<HTMLButtonElement>('[aria-label="Mes anterior"]')!.click();
    refresh();
    const day = root.querySelector<HTMLButtonElement>('.day[aria-label*="15 de enero"]')!;
    day.click();
    refresh();

    const clickAction = (label: string) => {
      const button = Array.from(root.querySelectorAll<HTMLButtonElement>('.day-actions button'))
        .find(item => item.textContent?.trim() === label)!;
      button.click();
      refresh();
    };
    const prepareDialog = (selector: string) => {
      const dialog = root.querySelector<HTMLDialogElement>(selector)!;
      dialog.showModal = () => { dialog.open = true; };
      dialog.close = () => { dialog.open = false; };
      return dialog;
    };
    const enter = (selector: string, value: string, event = 'input') => {
      const field = root.querySelector<HTMLInputElement | HTMLSelectElement>(selector)!;
      field.value = value;
      field.dispatchEvent(new Event(event, { bubbles: true }));
    };
    const submit = (dialog: HTMLDialogElement) =>
      dialog.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));

    const evaluationDialog = prepareDialog('dialog[aria-labelledby="evaluation-editor-title"]');
    clickAction('Agregar evaluación');
    expect(evaluationDialog.open).toBe(true);
    expect(evaluationDialog.querySelector<HTMLInputElement>('#evaluation-date')?.value).toBe('2024-01-15');
    enter('#evaluation-course', course.id, 'change');
    http.expectOne(api + '/courses/course/categories').flush([
      { id: 'category', courseId: 'course', name: 'Exámenes', weight: 100, expectedCount: null },
    ]);
    refresh();
    enter('#evaluation-category', 'category', 'change');
    enter('#evaluation-title', 'Primer parcial');
    enter('#evaluation-total', '40');
    submit(evaluationDialog);
    const evaluation = http.expectOne({ method: 'POST', url: api + '/courses/course/categories/category/evaluations' });
    expect(evaluation.request.body).toEqual({ title: 'Primer parcial', dueDate: '2024-01-15', totalPoints: 40, earnedPoints: null, notes: null });
    const savedEvaluation = {
      ...evaluation.request.body, id: 'evaluation', categoryId: 'category', courseId: course.id,
      courseName: course.name, categoryName: 'Exámenes',
    };
    evaluation.flush(savedEvaluation);
    refresh();
    loadCalendar(http, [savedEvaluation]);
    refresh();
    expect(evaluationDialog.open).toBe(false);
    expect(root.querySelector('.day-detail')?.textContent).toContain('Pendiente de calificar');

    const taskDialog = prepareDialog('dialog[aria-labelledby="calendar-task-title"]');
    clickAction('Agregar tarea no evaluada');
    expect(taskDialog.open).toBe(true);
    expect(taskDialog.querySelector<HTMLInputElement>('#calendar-task-date')?.value).toBe('2024-01-15');
    enter('#calendar-task-name', '  Leer capítulo 2  ');
    submit(taskDialog);
    const task = http.expectOne({ method: 'POST', url: api + '/terms/term/tasks' });
    expect(task.request.body).toEqual({ title: 'Leer capítulo 2', dueDate: '2024-01-15' });
    const savedTask = { ...task.request.body, id: 'task' };
    task.flush(savedTask);
    refresh();
    loadCalendar(http, [savedEvaluation], [savedTask]);
    refresh();

    expect(taskDialog.open).toBe(false);
    expect(root.querySelector('.day[aria-pressed="true"]')?.getAttribute('aria-label')).toContain('1 evaluación, 1 tarea no evaluada');
    const entries = root.querySelector('.entry-list');
    expect(entries?.textContent).toContain('Leer capítulo 2');
    expect(entries?.textContent).toContain('Tarea no evaluada');
    expect(entries?.querySelectorAll('.evaluation-points')).toHaveLength(1);
  });
});
