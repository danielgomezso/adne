import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../environments/environment';
import type { Course } from './academic.service';

export interface CourseInput {
  name: string;
  code: string | null;
  degreeId: string;
  termId: string;
  passingGrade: number | null;
}

export interface CategoryInput {
  name: string;
  weight: number;
  expectedCount: number | null;
}

export interface Category extends CategoryInput {
  id: string;
  courseId: string;
}

export interface CoursePlanInput {
  course: CourseInput;
  categories: { id: string | null; category: CategoryInput }[];
  removedCategoryIds: string[];
}

export interface EvaluationInput {
  title: string;
  dueDate: string;
  totalPoints: number;
  earnedPoints: number | null;
  notes?: string | null;
}

export interface Evaluation extends EvaluationInput {
  id: string;
  categoryId: string;
}

@Injectable({ providedIn: 'root' })
export class CoursesService {
  private readonly http = inject(HttpClient);
  private readonly url = environment.apiUrl + '/courses';

  savePlan(input: CoursePlanInput, courseId?: string) {
    return courseId === undefined
      ? this.http.post<Course>(this.url + '/plan', input)
      : this.http.put<Course>(this.courseUrl(courseId) + '/plan', input);
  }

  deleteCourse(courseId: string) {
    return this.http.delete<void>(this.courseUrl(courseId));
  }

  listCategories(courseId: string) {
    return this.http.get<Category[]>(this.courseUrl(courseId) + '/categories');
  }

  saveEvaluation(courseId: string, categoryId: string, input: EvaluationInput, evaluationId?: string) {
    const url = this.evaluationsUrl(courseId, categoryId);
    return evaluationId === undefined
      ? this.http.post<Evaluation>(url, input)
      : this.http.put<Evaluation>(url + '/' + encodeURIComponent(evaluationId), input);
  }

  deleteEvaluation(courseId: string, categoryId: string, evaluationId: string) {
    return this.http.delete<void>(this.evaluationsUrl(courseId, categoryId) + '/' + encodeURIComponent(evaluationId));
  }

  private courseUrl(courseId: string): string {
    return this.url + '/' + encodeURIComponent(courseId);
  }

  private evaluationsUrl(courseId: string, categoryId: string): string {
    return this.courseUrl(courseId) + '/categories/' + encodeURIComponent(categoryId) + '/evaluations';
  }
}
