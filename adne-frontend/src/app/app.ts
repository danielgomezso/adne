import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { HealthService } from './core/health.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: `
    @if (showBanner() && health.status() !== 'ready') {
      <aside class="connection-banner" aria-live="polite">
        @if (health.status() === 'connecting') {
          <span class="connecting-dot" aria-hidden="true"></span>
          <span>Conectando con el servidor en la nube, esto puede tardar hasta 50 segundos la primera vez...</span>
        } @else {
          <span>No se pudo conectar con el servidor.</span>
          <button type="button" (click)="health.retry()">Reintentar conexión</button>
        }
      </aside>
    }
    <router-outlet />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly health = inject(HealthService);
  protected readonly showBanner = signal(false);

  constructor() {
    this.health.start();
    const timer = setTimeout(() => this.showBanner.set(true), 1200);
    inject(DestroyRef).onDestroy(() => clearTimeout(timer));
  }
}
