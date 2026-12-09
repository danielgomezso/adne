import { TranslatePipe, Translator } from '../../core/translate';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { GameAudio } from './game-audio';

type Player = 'X' | 'O';
type Grid = (Player | null)[][];
const directions = [[0, 1], [1, 0], [1, 1], [1, -1]];

@Component({
  imports: [TranslatePipe],
  selector: 'adne-board-game',
  templateUrl: './board-game.html',
  styleUrl: './board-game.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BoardGame {
  private readonly translator = inject(Translator);
  readonly kind = input.required<'tic-tac-toe' | 'connect-four'>();
  private readonly audio = inject(GameAudio);
  private fallTimer?: ReturnType<typeof setTimeout>;
  protected readonly fallDuration = 300;
  protected readonly falling = signal<{ row: number; column: number; player: Player } | null>(null);
  protected readonly ticTacToe = computed(() => this.kind() === 'tic-tac-toe');
  private readonly startingGrid = computed<Grid>(() => Array.from(
    { length: this.ticTacToe() ? 3 : 6 }, () => Array<Player | null>(this.ticTacToe() ? 3 : 7).fill(null),
  ));
  private readonly moves = signal<Grid | null>(null);
  protected readonly board = computed(() => this.moves() ?? this.startingGrid());
  protected readonly columns = computed(() => this.board()[0].map((_, column) => this.board().map(row => row[column])));
  protected readonly turn = signal<Player>('X');
  protected readonly outcome = signal<Player | 'draw' | null>(null);
  protected readonly wins = signal({ X: 0, O: 0, draw: 0 });
  protected readonly status = computed(() => {
    const outcome = this.outcome();
    if (outcome === 'draw') return this.translator.text('Empate.');
    return outcome ? this.translator.text('Ganó {player}.', { player: outcome })
      : this.translator.text('Turno de {player}.', { player: this.turn() });
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.fallTimer));
  }

  protected play(rowNumber: number, column: number): void {
    const previous = this.board();
    if (this.outcome() || rowNumber < 0 || previous[rowNumber][column]) return;
    this.audio.unlock();
    const player = this.turn();
    const next = previous.map(row => [...row]);
    next[rowNumber][column] = player;
    this.moves.set(next);
    const target = this.ticTacToe() ? 3 : 4;
    const won = directions.some(([down, across]) =>
      1 + this.count(next, player, rowNumber, column, down, across) +
        this.count(next, player, rowNumber, column, -down, -across) >= target);
    if (won || next.every(row => row.every(Boolean))) {
      const outcome = won ? player : 'draw';
      this.outcome.set(outcome);
      this.wins.update(score => ({ ...score, [outcome]: score[outcome] + 1 }));
      this.audio.play(won ? 'win' : 'draw');
    } else {
      this.turn.set(player === 'X' ? 'O' : 'X');
    }
  }

  protected drop(column: number): void {
    if (this.outcome() || this.falling()) return;
    const row = this.columns()[column].lastIndexOf(null);
    if (row < 0) return;
    this.audio.unlock();
    this.falling.set({ row, column, player: this.turn() });
    this.fallTimer = setTimeout(() => this.land(), this.fallDuration + 50);
  }

  protected land(): void {
    const move = this.falling();
    if (!move) return;
    clearTimeout(this.fallTimer);
    this.play(move.row, move.column);
    this.falling.set(null);
  }

  protected describeColumn(column: (Player | null)[], index: number): string {
    return this.translator.text('Columna {column}, de arriba a abajo: {contents}', {
      column: index + 1, contents: column.map(mark => mark ?? this.translator.text('vacía')).join(', '),
    });
  }

  protected restart(): void {
    if (this.falling()) return;
    this.moves.set(null);
    this.turn.set('X');
    this.outcome.set(null);
  }

  private count(grid: Grid, player: Player, row: number, column: number, down: number, across: number): number {
    let matches = 0;
    for (let offset = 1; grid[row + offset * down]?.[column + offset * across] === player; offset++) {
      matches++;
    }
    return matches;
  }
}
