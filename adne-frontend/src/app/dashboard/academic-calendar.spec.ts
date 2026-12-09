import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { expect, it } from 'vitest';
import { costaRicaHolidays } from '../core/costa-rica-holidays';
import { AcademicCalendar } from './academic-calendar';

it('matches the official 2026 and 2027 dates for national holidays', () => {
  const fixed = ['01-01', '04-11', '05-01', '07-25', '08-02', '08-15', '08-31', '09-15', '12-01', '12-25'];
  for (const [year, movable] of [['2026', ['04-02', '04-03']], ['2027', ['03-25', '03-26']]] as const) {
    const dates = [...fixed, ...movable].map(date => `${year}-${date}`).sort();
    expect([...costaRicaHolidays(year).keys()].sort()).toEqual(dates);
  }
});

it('shows all markers when a holiday, evaluation and task fall on the same day', () => {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(AcademicCalendar);
  const { componentRef, nativeElement } = fixture;
  const root = nativeElement as HTMLElement;
  componentRef.setInput('term', {
    id: 'term', name: 'Primer ciclo', startDate: '2027-03-20', endDate: '2027-03-31', archived: false,
  });
  componentRef.setInput('today', '2027-03-25');
  componentRef.setInput('hasCourses', true);
  componentRef.setInput('evaluations', [{
    id: 'evaluation', courseId: 'course', courseName: 'Historia', categoryId: 'category',
    categoryName: 'Exámenes', title: 'Parcial', dueDate: '2027-03-25', totalPoints: 100, earnedPoints: null,
  }]);
  componentRef.setInput('tasks', [{ id: 'task', title: 'Leer capítulo 2', dueDate: '2027-03-25' }]);
  componentRef.setInput('personalTasks', [{
    id: 'personal', title: 'Cita', description: 'Llevar la cédula.\nConfirmar la hora.',
    taskDate: '2027-03-25', createdAt: '', updatedAt: '',
  }]);
  fixture.detectChanges();

  const today = root.querySelector<HTMLButtonElement>('.day[aria-current="date"]')!;
  expect(today.parentElement?.classList.contains('in-term')).toBe(true);
  expect(today.getAttribute('aria-pressed')).toBe('true');
  expect(today.getAttribute('aria-label')).toContain('feriado: Jueves Santo, 1 evaluación, 1 tarea no evaluada');
  expect(today.querySelector('.day-markers')?.textContent?.replace(/\s/g, '')).toBe('FET◆');
  expect(Array.from(root.querySelectorAll('.legend li'), item => item.textContent.trim())).toEqual([
    'Hoy', 'F Feriado nacional de Costa Rica', 'E Evaluación', 'T Tarea no evaluada',
    '◆ Tarea no académica', 'Inicio o fin de ciclo',
  ]);
  expect(root.querySelector('.entry-notes')?.textContent).toContain('Confirmar la hora.');
  expect(root.querySelector('a[href="/courses"]')?.textContent).toContain('Académico');
  expect(root.querySelector('.holiday-detail')?.textContent).toContain('Jueves Santo');

  root.querySelector<HTMLButtonElement>('.day[aria-label*="19 de marzo"]')!.click();
  fixture.detectChanges();
  expect(today.getAttribute('aria-pressed')).toBe('false');
  expect(root.querySelector('.day[aria-pressed="true"]')?.parentElement?.classList.contains('in-term')).toBe(false);
  expect(root.querySelector('.day-actions')).toBeNull();

  root.querySelector<HTMLButtonElement>('[aria-label="Mes siguiente"]')!.click();
  fixture.detectChanges();
  root.querySelector<HTMLButtonElement>('.today-button')!.click();
  fixture.detectChanges();
  expect(root.querySelector('.day[aria-current="date"]')?.getAttribute('aria-pressed')).toBe('true');
});
