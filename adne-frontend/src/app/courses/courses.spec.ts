import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { expect, it, vi } from 'vitest';
import { environment } from '../../environments/environment';
import { AuthService } from '../core/auth.service';
import { CoursesPage } from './courses';

it('loads details only after opening a course and returns to the cards after confirmed deletion', async () => {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([{ path: 'courses', component: CoursesPage }]), provideHttpClient(), provideHttpClientTesting(),
      { provide: AuthService, useValue: {} },
    ],
  });
  const canvas = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  try {
    const harness = await RouterTestingHarness.create('/courses');
    const http = TestBed.inject(HttpTestingController);
    const api = environment.apiUrl;
    const course = {
      id: 'calculus', name: 'Cálculo', code: 'MAT101', termId: 'term', degreeId: 'degree',
      passingGrade: 70, configuredWeight: 0,
    };
    http.expectOne(api + '/courses').flush([course, { ...course, id: 'algebra', name: 'Álgebra' }]);
    http.expectOne(api + '/degrees').flush([{ id: 'degree', name: 'Ingeniería' }]);
    http.expectOne(api + '/terms').flush([{ id: 'term', name: 'Primer ciclo', archived: false }]);
    harness.detectChanges();

    const root = harness.routeNativeElement!;
    const cards = root.querySelectorAll<HTMLAnchorElement>('.course-card');
    expect(cards).toHaveLength(2);
    expect(root.querySelector('.course-detail')).toBeNull();
    http.expectNone(api + '/courses/calculus/categories');
    http.expectNone(api + '/terms/term/evaluations');

    await harness.navigateByUrl(cards[0].getAttribute('href')!);
    http.expectOne(api + '/courses/calculus/categories').flush([]);
    http.expectOne(api + '/terms/term/evaluations').flush([]);
    harness.detectChanges();
    expect(root.querySelector('#course-heading')?.textContent).toBe('Cálculo');
    expect(root.querySelector('.course-directory')).toBeNull();

    const dialog = root.querySelector<HTMLDialogElement>('.delete-dialog')!;
    dialog.showModal = () => { dialog.open = true; };
    dialog.close = () => { dialog.open = false; };
    const clickDelete = () => Array.from(root.querySelectorAll<HTMLButtonElement>('.detail-heading button'))
      .find(button => button.textContent?.trim() === 'Eliminar curso')!.click();
    clickDelete();
    harness.detectChanges();
    expect(dialog.open).toBe(true);
    expect(dialog.textContent).toContain('Esta acción es permanente');
    dialog.querySelector<HTMLButtonElement>('.secondary-button')!.click();
    http.expectNone({ method: 'DELETE', url: api + '/courses/calculus' });

    clickDelete();
    dialog.querySelector<HTMLButtonElement>('.primary-button')!.click();
    http.expectOne({ method: 'DELETE', url: api + '/courses/calculus' }).flush(null, { status: 204, statusText: 'No Content' });
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(TestBed.inject(Router).url).toBe('/courses');
    expect(root.querySelectorAll('.course-card')).toHaveLength(1);
    expect(root.querySelector('.course-card')?.textContent).toContain('Álgebra');
    expect(root.querySelector('.notice')?.textContent).toContain('Se eliminó el curso Cálculo.');
    http.verify();
  } finally {
    canvas.mockRestore();
  }
});
