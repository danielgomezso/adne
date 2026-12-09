import { TranslatePipe } from './core/translate';
import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { HealthService } from './core/health.service';

@Component({
  selector: 'app-root',
  imports: [TranslatePipe, RouterOutlet],
  template: `
    @if (showBanner() && health.status() !== 'ready') {
      <aside class="connection-banner" aria-live="polite">
        @if (health.status() === 'connecting') {
          <span class="connecting-dot" aria-hidden="true"></span>
          @if (extendedWait()) {
            <span>{{ 'El servidor sigue iniciándose. La conexión se volverá a comprobar automáticamente.' | translate }}</span>
          } @else {
            <span>{{ 'Conectando con el servidor en la nube, esto puede tardar hasta 50 segundos la primera vez...' | translate }}</span>
          }
        } @else {
          <span>{{ 'No se pudo conectar con el servidor.' | translate }}</span>
          <button type="button" (click)="health.retry()">{{ 'Reintentar conexión' | translate }}</button>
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
  protected readonly extendedWait = signal(false);

  constructor() {
    this.health.start();
    effect(onCleanup => {
      const status = this.health.status();
      this.showBanner.set(status === 'unavailable');
      this.extendedWait.set(false);
      if (status !== 'connecting') return;
      const banner = setTimeout(() => this.showBanner.set(true), 1200);
      const delay = setTimeout(() => this.extendedWait.set(true), 50_000);
      onCleanup(() => { clearTimeout(banner); clearTimeout(delay); });
    });
  }
}
