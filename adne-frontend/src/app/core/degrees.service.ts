import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../environments/environment';

export interface DegreeInput {
  name: string;
  institution: string;
  notes: string | null;
  studyPlanUrl: string | null;
}

export interface Degree extends DegreeInput {
  id: string;
}

@Injectable({ providedIn: 'root' })
export class DegreesService {
  private readonly http = inject(HttpClient);
  private readonly url = environment.apiUrl + '/degrees';

  listDegrees() {
    return this.http.get<Degree[]>(this.url);
  }

  createDegree(input: DegreeInput) {
    return this.http.post<Degree>(this.url, input);
  }

  updateDegree(id: string, input: DegreeInput) {
    return this.http.put<Degree>(this.degreeUrl(id), input);
  }

  deleteDegree(id: string) {
    return this.http.delete<void>(this.degreeUrl(id));
  }

  private degreeUrl(id: string): string {
    return this.url + '/' + encodeURIComponent(id);
  }
}
