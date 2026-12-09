import { TranslatePipe } from '../../core/translate';
import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { DinoRunner } from './dino-runner';
import { BoardGame } from './board-game';
import { SoundToggle } from './sound-toggle';

const games = [
  { id: 'runner', name: 'Dino Runner' },
  { id: 'tic-tac-toe', name: 'Gato' },
  { id: 'connect-four', name: '4 en Raya' },
] as const;

@Component({
  selector: 'adne-mini-games',
  imports: [TranslatePipe, DinoRunner, BoardGame, SoundToggle],
  templateUrl: './mini-games.html',
  styleUrl: './mini-games.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MiniGames {
  readonly studentId = input.required<string>();
  protected readonly games = games;
  protected readonly active = signal(0);

  protected moveTab(event: KeyboardEvent, index: number): void {
    const last = games.length - 1;
    let next: number;
    switch (event.key) {
      case 'ArrowRight': next = index === last ? 0 : index + 1; break;
      case 'ArrowLeft': next = index === 0 ? last : index - 1; break;
      case 'Home': next = 0; break;
      case 'End': next = last; break;
      default: return;
    }
    event.preventDefault();
    this.active.set(next);
    (event.currentTarget as HTMLElement).parentElement?.querySelectorAll('button')[next]?.focus();
  }
}
