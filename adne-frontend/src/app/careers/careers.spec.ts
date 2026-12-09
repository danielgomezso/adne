import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it } from 'vitest';
import { environment } from '../../environments/environment';
import type { Course, Term } from '../core/academic.service';
import { AuthService } from '../core/auth.service';
import type { Degree } from '../core/degrees.service';
import { CareersPage } from './careers';

const api = environment.apiUrl;
const degree: Degree = {
  id: 'engineering', name: 'Ingeniería', institution: 'Sede Central', notes: 'Modalidad presencial',
  studyPlanUrl: 'https://universidad.example/ingenieria',
};
const secondDegree: Degree = {
  id: 'design', name: 'Diseño', institution: 'Sede Norte', notes: null, studyPlanUrl: null,
};
const terms: Term[] = [
  { id: 'active', name: 'Segundo semestre', startDate: '2026-07-01', endDate: '2026-11-30', archived: false },
  { id: 'history', name: 'Primer semestre', startDate: '2026-02-01', endDate: '2026-06-30', archived: true },
];

function setup(degrees: Degree[], courses: Course[] = []) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
      { provide: AuthService, useValue: {} },
    ],
  });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(CareersPage);
  const root = fixture.nativeElement as HTMLElement;
  const refresh = () => fixture.detectChanges();
  http.expectOne({ method: 'GET', url: api + '/degrees' }).flush(degrees);
  http.expectOne({ method: 'GET', url: api + '/terms' }).flush(terms);
  http.expectOne({ method: 'GET', url: api + '/courses' }).flush(courses);
  refresh();
  for (const dialog of root.querySelectorAll('dialog')) {
    dialog.showModal = () => { dialog.open = true; };
    dialog.close = () => { dialog.open = false; };
  }
  const click = (selector: string) => {
    root.querySelector<HTMLButtonElement>(selector)!.click();
    refresh();
  };
  const fill = (id: string, value: string) => {
    const field = root.querySelector<HTMLInputElement | HTMLTextAreaElement>('#degree-' + id)!;
    field.value = value;
    field.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const submit = () => {
    root.querySelector('.career-dialog form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    refresh();
  };
  return { http, root, refresh, click, fill, submit };
}

describe('Careers and study plans', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('groups only courses in the selected degree using the archived status from the API', () => {
    const courses: Course[] = [
      { id: '1', degreeId: degree.id, termId: 'active', name: 'Cálculo', code: 'MAT-101', passingGrade: 70, configuredWeight: 100 },
      { id: '2', degreeId: degree.id, termId: 'history', name: 'Álgebra', code: 'MAT-001', passingGrade: 70, configuredWeight: 100 },
      { id: '3', degreeId: secondDegree.id, termId: 'active', name: 'Ilustración', code: null, passingGrade: 70, configuredWeight: 100 },
    ];
    const { root, click } = setup([degree, secondDegree], courses);
    expect(root.querySelector('.active-section')?.textContent).toContain('Ilustración');
    click('.degree-list li:nth-child(2) button');
    expect(root.querySelector('.active-section')?.textContent).toContain('Cálculo');
    expect(root.querySelector('.active-section')?.textContent).not.toContain('Ilustración');
    expect(root.querySelector('.history-section')?.textContent).toContain('Álgebra');
    expect(root.querySelector('.history-section')?.textContent).toContain('Primer semestre');
    expect(root.querySelector<HTMLButtonElement>('.degree-heading button:last-child')?.disabled).toBe(false);
    const plan = root.querySelector<HTMLAnchorElement>('.study-plan a')!;
    expect(plan.href).toBe(degree.studyPlanUrl);
    expect(plan.target).toBe('_blank');
    expect(plan.relList.contains('noopener')).toBe(true);
  });

  it('validates the external URL and persists create and update requests', () => {
    const { http, root, refresh, click, fill, submit } = setup([]);
    click('.page-heading button');
    fill('name', '  Ingeniería  ');
    fill('institution', degree.institution);
    fill('notes', degree.notes!);

    for (const invalidUrl of ['javascript:alert(1)', 'https://user:secret@universidad.example/plan', '/plan', 'https:///plan']) {
      fill('plan', invalidUrl);
      submit();
      http.expectNone({ method: 'POST', url: api + '/degrees' });
      expect(root.querySelector('#plan-error')).not.toBeNull();
    }

    fill('plan', degree.studyPlanUrl!);
    submit();
    const create = http.expectOne({ method: 'POST', url: api + '/degrees' });
    const { id, ...input } = degree;
    expect(create.request.body).toEqual(input);
    create.flush(degree);
    refresh();
    expect(root.querySelector('#degree-heading')?.textContent).toBe(degree.name);

    click('.degree-heading button:first-child');
    fill('institution', 'Sede Oeste');
    fill('plan', '');
    submit();
    const update = http.expectOne({ method: 'PUT', url: api + '/degrees/' + id });
    expect(update.request.body).toEqual({ ...input, institution: 'Sede Oeste', studyPlanUrl: null });
    update.flush({ ...update.request.body, id });
    refresh();
    expect(root.querySelector('.degree-heading p')?.textContent).toBe('Sede Oeste');
    expect(root.querySelector('.study-plan a')).toBeNull();
  });

  it('warns about linked courses and keeps the degree until its deletion succeeds', () => {
    const { http, root, refresh, click } = setup([secondDegree], [
      { id: '1', degreeId: secondDegree.id, termId: 'history', name: 'Ilustración', code: null, passingGrade: 70, configuredWeight: 100 },
    ]);
    const deleteUrl = api + '/degrees/' + secondDegree.id;
    click('.degree-heading button:last-child');
    expect(root.querySelector('#delete-description')?.textContent).toContain('incluidos los archivados');
    click('.delete-dialog .secondary-button');
    http.expectNone({ method: 'DELETE', url: deleteUrl });

    click('.degree-heading button:last-child');
    click('.delete-dialog .primary-button');
    http.expectOne({ method: 'DELETE', url: deleteUrl }).flush(
      { detail: 'Error temporal.' }, { status: 503, statusText: 'Service Unavailable' },
    );
    refresh();
    expect(root.querySelector('.delete-dialog [role="alert"]')?.textContent).toContain('Error temporal');
    expect(root.querySelector('#degree-heading')?.textContent).toBe(secondDegree.name);

    click('.delete-dialog .primary-button');
    http.expectOne({ method: 'DELETE', url: deleteUrl }).flush(null, { status: 204, statusText: 'No Content' });
    refresh();
    expect(root.querySelector('#empty-heading')?.textContent).toContain('Aún no tienes carreras');
    expect(root.querySelector('.notice')?.textContent).toContain('Se eliminó');
  });
});
