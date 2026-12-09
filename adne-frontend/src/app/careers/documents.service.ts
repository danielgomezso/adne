import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../environments/environment';

export const documentTypes = {
  WEB_LINK: 'Enlace web',
  NOTE: 'Texto / Nota',
  STUDY_PLAN: 'Plan de estudios',
  PROCEDURE: 'Trámite / Reglamento',
  OTHER: 'Otro',
} as const;

export type DocumentType = keyof typeof documentTypes;

export interface DocumentInput {
  title: string;
  documentType: DocumentType;
  content: string;
}

export interface ImportantDocument extends DocumentInput {
  id: string;
  createdAt: string;
  updatedAt: string;
}

@Injectable({ providedIn: 'root' })
export class DocumentsService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/documents`;

  list() {
    return this.http.get<ImportantDocument[]>(this.url);
  }

  save(input: DocumentInput, id?: string) {
    return id
      ? this.http.put<ImportantDocument>(`${this.url}/${id}`, input)
      : this.http.post<ImportantDocument>(this.url, input);
  }

  delete(id: string) {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
