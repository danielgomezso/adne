import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../environments/environment';

export interface NonAcademicTaskInput {
  title: string;
  description: string | null;
  taskDate: string;
}

export interface NonAcademicTask extends NonAcademicTaskInput {
  id: string;
  createdAt: string;
  updatedAt: string;
}

@Injectable({ providedIn: 'root' })
export class NonAcademicTasksService {
  private readonly http = inject(HttpClient);
  private readonly url = environment.apiUrl + '/non-academic-tasks';

  list() {
    return this.http.get<NonAcademicTask[]>(this.url);
  }

  save(input: NonAcademicTaskInput, id?: string) {
    return id
      ? this.http.put<NonAcademicTask>(this.url + '/' + encodeURIComponent(id), input)
      : this.http.post<NonAcademicTask>(this.url, input);
  }

  delete(id: string) {
    return this.http.delete<void>(this.url + '/' + encodeURIComponent(id));
  }
}
