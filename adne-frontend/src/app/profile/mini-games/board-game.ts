import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

type Player = 'X' | 'O';
type Grid = (Player | null)[][];
const directions = [[0, 1], [1, 0], [1, 1], [1, -1]];

@Component({
  selector: 'adne-board-game',
  templateUrl: './board-game.html',
  styleUrl: './board-game.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BoardGame {
  readonly kind = input.required<'tic-tac-toe' | 'connect-four'>();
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
    if (outcome === 'draw') return 'Empate.';
    return outcome ? `Ganó ${outcome}.` : `Turno de ${this.turn()}.`;
  });

  protected play(rowNumber: number, column: number): void {
    const previous = this.board();
    if (this.outcome() || rowNumber < 0 || previous[rowNumber][column]) return;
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
    } else {
      this.turn.set(player === 'X' ? 'O' : 'X');
    }
  }

  protected drop(column: number): void {
    const cells = this.columns()[column];
    for (let row = cells.length - 1; row >= 0; row--) {
      if (cells[row] === null) {
        this.play(row, column);
        return;
      }
    }
  }

  protected describeColumn(column: (Player | null)[], index: number): string {
    return `Columna ${index + 1}, de arriba a abajo: ${column.map(mark => mark ?? 'vacía').join(', ')}`;
  }

  protected restart(): void {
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
