import { HttpClient } from '@angular/common/http';
import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, exhaustMap, filter, map, of, Subscription, take, timeout, timer } from 'rxjs';
import { environment } from '../../environments/environment';

type HealthStatus = 'connecting' | 'ready' | 'unavailable';

@Injectable({ providedIn: 'root' })
export class HealthService {
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);
  private readonly state = signal<HealthStatus>('connecting');
  private check?: Subscription;
  readonly status = this.state.asReadonly();

  start(): void {
    if (!this.check) this.retry();
  }

  retry(): void {
    this.check?.unsubscribe();
    this.state.set('connecting');
    this.check = timer(0, 5_000).pipe(
      exhaustMap(() => this.http.get<{ status: string }>(environment.apiUrl + '/health', { timeout: 90_000 }).pipe(
        map(response => response?.status === 'UP'),
        catchError(() => of(false)),
      )),
      filter(healthy => healthy),
      take(1),
      timeout({ first: 125_000 }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: () => this.state.set('ready'),
      error: () => this.state.set('unavailable'),
    });
  }
}
