import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it } from 'vitest';
import { environment } from '../../environments/environment';
import { AuthService } from '../core/auth.service';
import type { Term } from '../core/academic.service';
import { DashboardPage } from './dashboard';

const api = environment.apiUrl;
const endedTerm: Term = {
  id: 'term', name: 'Primer semestre', startDate: '2024-01-01', endDate: '2024-02-29', archived: false,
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
  return { http, root, refresh };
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
    http.expectOne({ url: api + '/terms/term/evaluations', method: 'GET' }).flush([
      {
        id: 'evaluation', courseId: 'course', courseName: 'Cálculo', categoryId: 'category',
        categoryName: 'Exámenes', title: 'Primer parcial', dueDate: '2024-02-29', totalPoints: 40, earnedPoints: 0,
      },
    ]);
    http.expectOne({ url: api + '/courses?termId=term', method: 'GET' }).flush([
      { id: 'course', termId: 'term', degreeId: 'degree', name: 'Cálculo', code: 'MAT101', passingGrade: 70, configuredWeight: 100 },
    ]);
    refresh();
    expect(root.querySelector('h1')?.textContent).toContain('¡Hola, Daniela!');
    expect(root.querySelector('.day-detail')?.textContent).toContain('0 / 40 pts');

    root.querySelector<HTMLButtonElement>('[aria-label="Mes anterior"]')!.click();
    refresh();
    expect(root.querySelector('#calendar-month')?.textContent).toContain('enero');
    root.querySelector<HTMLButtonElement>('[aria-label="Mes siguiente"]')!.click();
    refresh();
    root.querySelector<HTMLButtonElement>('.day[aria-label$="1 evaluación"]')!.click();
    refresh();
    expect(root.querySelector('.day-detail')?.textContent).toContain('Primer parcial');

    const dialog = root.querySelector('dialog')!;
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
    expect(root.querySelector('.archived-courses')?.textContent).toContain('MAT101');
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
    const submit = () => root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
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
    http.expectOne(api + '/courses?termId=new-term').flush([]);
    refresh();
    expect(root.querySelector('#cycle-heading')?.textContent).toContain('Ciclo activo');
    expect(root.querySelector('.closing-banner')).toBeNull();
  });
});
