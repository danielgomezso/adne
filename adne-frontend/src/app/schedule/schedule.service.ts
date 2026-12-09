import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map } from 'rxjs';
import { environment } from '../../environments/environment';
import { hours, type ScheduleClass } from './schedule-model';

interface ScheduleInput {
  courseName: string;
  courseCode: string | null;
  classroom: string | null;
  daysOfWeek: number[];
  startTime: string;
  endTime: string;
  colorHex: string;
}

interface ScheduleEntry extends ScheduleInput {
  id: string;
}

@Injectable({ providedIn: 'root' })
export class ScheduleService {
  private readonly http = inject(HttpClient);
  private readonly url = environment.apiUrl + '/schedule';

  list() {
    return this.http.get<ScheduleEntry[]>(this.url).pipe(map(entries => entries.map(fromEntry)));
  }

  create(entry: ScheduleClass) {
    return this.http.post<ScheduleEntry>(this.url, toInput(entry), { params: { id: entry.id } }).pipe(map(fromEntry));
  }

  update(entry: ScheduleClass) {
    return this.http.put<ScheduleEntry>(this.entryUrl(entry.id), toInput(entry)).pipe(map(fromEntry));
  }

  delete(id: string) {
    return this.http.delete<void>(this.entryUrl(id));
  }

  private entryUrl(id: string): string {
    return `${this.url}/${encodeURIComponent(id)}`;
  }
}

function toInput(entry: ScheduleClass): ScheduleInput {
  return {
    courseName: entry.name,
    courseCode: entry.code || null,
    classroom: entry.room || null,
    daysOfWeek: entry.days.map(day => day + 1),
    startTime: hours[entry.start] + ':00',
    endTime: hours[entry.end] + ':50',
    colorHex: entry.color,
  };
}

function fromEntry(entry: ScheduleEntry): ScheduleClass {
  return {
    id: entry.id,
    name: entry.courseName,
    code: entry.courseCode ?? '',
    room: entry.classroom ?? '',
    days: entry.daysOfWeek.map(day => day - 1),
    start: hours.indexOf(entry.startTime.slice(0, 2)),
    end: hours.indexOf(entry.endTime.slice(0, 2)),
    color: entry.colorHex,
  };
}
