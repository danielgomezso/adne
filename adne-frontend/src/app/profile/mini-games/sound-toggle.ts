import { TranslatePipe } from '../../core/translate';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { GameAudio } from './game-audio';

@Component({
  imports: [TranslatePipe, ],
  selector: 'adne-sound-toggle',
  template: `
    <button class="secondary-button" type="button" (click)="audio.toggle()">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 9h4l5-4v14l-5-4H3z" />
        @if (audio.muted()) {
          <path d="m16 9 5 6m0-6-5 6" />
        } @else {
          <path d="M16 9a4 4 0 0 1 0 6m2.5-8a7 7 0 0 1 0 10" />
        }
      </svg>
      {{ (audio.muted() ? 'Activar sonido' : 'Silenciar sonido') | translate }}
    </button>
  `,
  styles: `
    button { display: inline-flex; align-items: center; gap: var(--space-2); min-height: 2.75rem; }
    svg { width: 1.25rem; height: 1.25rem; fill: none; stroke: currentColor; stroke-width: 1.75; stroke-linecap: round; stroke-linejoin: round; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SoundToggle {
  protected readonly audio = inject(GameAudio);
}
