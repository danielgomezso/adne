import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../environments/environment';

export interface TermInput {
  name: string;
  startDate: string;
  endDate: string;
}

export interface Term extends TermInput {
  id: string;
  archived: boolean;
}

export interface CalendarEntry {
  id: string;
  courseId: string;
  courseName: string;
  categoryId: string;
  categoryName: string;
  title: string;
  dueDate: string;
  totalPoints: number;
  earnedPoints: number | null;
  notes?: string | null;
}

export interface CalendarTaskInput {
  title: string;
  dueDate: string;
}

export interface CalendarTask extends CalendarTaskInput {
  id: string;
}

export interface Course {
  id: string;
  degreeId: string;
  termId: string;
  name: string;
  code: string | null;
  passingGrade: number;
  configuredWeight: number;
}

@Injectable({ providedIn: 'root' })
export class AcademicService {
  private readonly http = inject(HttpClient);
  private readonly termsUrl = environment.apiUrl + '/terms';

  listTerms() {
    return this.http.get<Term[]>(this.termsUrl);
  }

  createTerm(input: TermInput) {
    return this.http.post<Term>(this.termsUrl, input);
  }

  updateTerm(id: string, input: TermInput) {
    return this.http.put<Term>(this.termUrl(id), input);
  }

  archiveTerm(id: string) {
    return this.http.post<Term>(this.termUrl(id) + '/archive', null);
  }

  listEvaluations(termId: string) {
    return this.http.get<CalendarEntry[]>(this.termUrl(termId) + '/evaluations');
  }

  listCalendarTasks(termId: string) {
    return this.http.get<CalendarTask[]>(this.termUrl(termId) + '/tasks');
  }

  createCalendarTask(termId: string, input: CalendarTaskInput) {
    return this.http.post<CalendarTask>(this.termUrl(termId) + '/tasks', input);
  }

  listCourses(termId?: string) {
    return this.http.get<Course[]>(environment.apiUrl + '/courses', { params: termId === undefined ? {} : { termId } });
  }

  private termUrl(id: string): string {
    return this.termsUrl + '/' + encodeURIComponent(id);
  }
}
