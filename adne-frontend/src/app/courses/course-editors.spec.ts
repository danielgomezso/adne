import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { environment } from '../../environments/environment';
import type { Term } from '../core/academic.service';
import type { Category, Evaluation } from '../core/courses.service';
import { CourseEditor } from './course-editor';
import { EvaluationEditor } from './evaluation-editor';

const api = environment.apiUrl;
const term: Term = { id: 'term', name: 'Semestre', startDate: '2026-01-01', endDate: '2026-05-31', archived: false };
const category: Category = { id: 'category', courseId: 'course', name: 'Proyecto', weight: 100, expectedCount: null };
const evaluationUrl = api + '/courses/course/categories/category/evaluations';

function prepareDialogs(root: HTMLElement): void {
  for (const dialog of root.querySelectorAll('dialog')) {
    dialog.showModal = () => { dialog.open = true; };
    dialog.close = () => { dialog.open = false; };
  }
}

function setValue(root: HTMLElement, selector: string, value: string, event = 'input'): void {
  const field = root.querySelector<HTMLInputElement | HTMLSelectElement>(selector)!;
  field.value = value;
  field.dispatchEvent(new Event(event, { bubbles: true }));
}

function submit(root: HTMLElement): void {
  root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
}

describe('Course and evaluation editors', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] }));
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('blocks more than 100 percent and sends fixed and open rubrics in one save', () => {
    const fixture = TestBed.createComponent(CourseEditor);
    fixture.componentRef.setInput('degrees', [{ id: 'degree', name: 'Ingeniería', institution: 'Sede', notes: null, studyPlanUrl: null }]);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    prepareDialogs(root);
    fixture.componentInstance.open(term);
    fixture.detectChanges();
    const add = root.querySelector<HTMLButtonElement>('.editor-row .secondary-button')!;
    add.click();
    fixture.detectChanges();
    add.click();
    fixture.detectChanges();
    setValue(root, '#course-name', 'Cálculo');
    setValue(root, '#category-name-0', 'Quices');
    setValue(root, '#category-weight-0', '50');
    setValue(root, '#category-name-1', 'Proyecto');
    setValue(root, '#category-weight-1', '51');
    setValue(root, '#category-mode-1', 'fixed', 'change');
    fixture.detectChanges();
    setValue(root, '#category-count-1', '2');
    submit(root);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectNone(api + '/courses/plan');
    expect(root.querySelector('.weight-total')?.textContent).toContain('supera el 100 %');

    setValue(root, '#category-weight-1', '40');
    fixture.detectChanges();
    expect(root.querySelector('.weight-total')?.textContent).toContain('Falta asignar 10 %');
    submit(root);
    const request = http.expectOne({ method: 'POST', url: api + '/courses/plan' });
    expect(request.request.body).toEqual({
      course: { name: 'Cálculo', termId: 'term', degreeId: 'degree', code: null, passingGrade: null },
      categories: [
        { id: null, category: { name: 'Quices', weight: 50, expectedCount: null } },
        { id: null, category: { name: 'Proyecto', weight: 40, expectedCount: 2 } },
      ],
      removedCategoryIds: [],
    });
    request.flush({ ...request.request.body.course, id: 'course', configuredWeight: 90, passingGrade: 70 });
  });

  it('converts a grade to point cents, preserves zero on edit, and confirms deletion', () => {
    const fixture = TestBed.createComponent(EvaluationEditor);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    prepareDialogs(root);
    fixture.componentInstance.open(term, category);
    fixture.detectChanges();
    setValue(root, '#evaluation-title', 'Primer avance');
    setValue(root, '#evaluation-date', '2026-03-01');
    setValue(root, '#evaluation-total', '25');
    setValue(root, '#evaluation-score-grade', '40.3');
    fixture.detectChanges();
    expect(root.querySelector<HTMLInputElement>('#evaluation-score-points')?.value).toBe('10.08');
    expect(root.querySelector<HTMLInputElement>('#evaluation-score-percentage')?.value).toBe('40.3');
    submit(root);
    const http = TestBed.inject(HttpTestingController);
    const create = http.expectOne({ method: 'POST', url: evaluationUrl });
    expect(create.request.body.earnedPoints).toBe(10.08);
    const saved: Evaluation = { ...create.request.body, id: 'evaluation', categoryId: category.id };
    create.flush(saved);

    fixture.componentInstance.open(term, category, saved);
    fixture.detectChanges();
    setValue(root, '#evaluation-score-percentage', '0');
    submit(root);
    const update = http.expectOne({ method: 'PUT', url: evaluationUrl + '/evaluation' });
    expect(update.request.body.earnedPoints).toBe(0);
    update.flush({ ...saved, earnedPoints: 0 });

    fixture.componentInstance.openDeletion(term, category, saved);
    fixture.detectChanges();
    http.expectNone({ method: 'DELETE', url: evaluationUrl + '/evaluation' });
    root.querySelector<HTMLButtonElement>('.delete-editor .primary-button')!.click();
    http.expectOne({ method: 'DELETE', url: evaluationUrl + '/evaluation' }).flush(null, { status: 204, statusText: 'No Content' });
  });
});
