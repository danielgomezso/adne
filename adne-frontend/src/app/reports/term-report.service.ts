import { inject, Injectable } from '@angular/core';
import { forkJoin, from, map } from 'rxjs';
import { AcademicService, type Term } from '../core/academic.service';

@Injectable({ providedIn: 'root' })
export class TermReportService {
  private readonly academics = inject(AcademicService);

  download(term: Term) {
    return forkJoin({
      renderer: from(import('./term-report')),
      courses: this.academics.listCourses(term.id),
      evaluations: this.academics.listEvaluations(term.id),
    }).pipe(map(({ renderer, courses, evaluations }) => {
      renderer.createTermReport(term, courses, evaluations).save(`adne-reporte-${term.startDate}.pdf`);
    }));
  }
}
