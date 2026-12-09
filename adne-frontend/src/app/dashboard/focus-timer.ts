import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { TranslatePipe } from '../core/translate';
import { GameAudio } from '../profile/mini-games/game-audio';

const classicPomodoro = { id: 'pomodoro', name: 'Pomodoro clásico', focus: 25, rest: 5, rounds: 4 } as const;
const presets = [
  classicPomodoro,
  { id: 'university', name: 'Bloque universitario', focus: 50, rest: 10, rounds: 4 },
  { id: 'deep-focus', name: 'Sesión profunda', focus: 90, rest: 15, rounds: 4 },
] as const;
const minute = 60_000;
type Mode = typeof presets[number]['id'] | 'custom';
type Phase = 'focus' | 'break' | 'finished';

@Component({
  selector: 'adne-focus-timer',
  imports: [TranslatePipe],
  templateUrl: './focus-timer.html',
  styleUrl: './focus-timer.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FocusTimer {
  private readonly audio = inject(GameAudio);
  private deadline = 0;
  private duration = classicPomodoro.focus * minute;
  private interruptedFocus: { remaining: number; duration: number } | null = null;

  protected readonly presets = presets;
  protected readonly mode = signal<Mode>(classicPomodoro.id);
  protected readonly custom = signal<{ focus: number; rest: number; rounds: number }>({
    focus: classicPomodoro.focus,
    rest: classicPomodoro.rest,
    rounds: classicPomodoro.rounds,
  });
  protected readonly config = computed(() => {
    const mode = this.mode();
    return mode === 'custom' ? this.custom() : presets.find(preset => preset.id === mode) ?? classicPomodoro;
  });
  protected readonly round = signal(1);
  protected readonly phase = signal<Phase>('focus');
  protected readonly running = signal(false);
  protected readonly remaining = signal(this.duration);
  protected readonly time = computed(() => {
    const seconds = Math.ceil(this.remaining() / 1000);
    return [Math.floor(seconds / 60), seconds % 60].map(value => String(value).padStart(2, '0')).join(':');
  });
  protected readonly progress = computed(() => this.duration ? Math.min(1, this.remaining() / this.duration) : 0);

  constructor() {
    const interval = setInterval(() => this.tick(), 200);
    inject(DestroyRef).onDestroy(() => clearInterval(interval));
  }

  protected selectMode(value: string): void {
    const mode = value === 'custom' ? value : presets.find(preset => preset.id === value)?.id;
    if (!mode || mode === this.mode()) return;
    this.mode.set(mode);
    this.reset();
  }

  protected setCustom(field: 'focus' | 'rest' | 'rounds', input: HTMLInputElement): void {
    const previous = this.custom()[field];
    const value = input.validity.valid && Number.isInteger(input.valueAsNumber) ? input.valueAsNumber : previous;
    input.value = String(value);
    if (value === previous) return;
    this.custom.update(config => ({ ...config, [field]: value }));
    this.reset();
  }

  protected start(): void {
    if (this.running()) return;
    if (this.phase() === 'finished') this.reset();
    this.audio.unlock();
    this.deadline = Date.now() + this.remaining();
    this.running.set(true);
  }

  protected pause(): void {
    this.tick();
    this.running.set(false);
  }

  protected reset(): void {
    this.running.set(false);
    this.interruptedFocus = null;
    this.round.set(1);
    this.setPhase('focus', this.config().focus * minute);
  }

  protected takeBreak(): void {
    this.tick();
    if (this.phase() !== 'focus') return;
    this.interruptedFocus = { remaining: this.remaining(), duration: this.duration };
    this.setPhase('break', this.config().rest * minute);
    this.start();
  }

  protected addBreakMinute(): void {
    this.tick();
    if (this.phase() !== 'break') return;
    this.duration += minute;
    this.deadline += minute;
    this.remaining.update(remaining => remaining + minute);
  }

  private setPhase(phase: Phase, remaining: number, duration = remaining): void {
    this.duration = duration;
    this.deadline = Date.now() + remaining;
    this.phase.set(phase);
    this.remaining.set(remaining);
  }

  private tick(): void {
    if (!this.running()) return;
    const remaining = Math.max(0, this.deadline - Date.now());
    this.remaining.set(remaining);
    if (remaining) return;

    this.audio.play('focusComplete');
    if (this.phase() === 'focus') {
      this.setPhase('break', this.config().rest * minute);
    } else if (this.interruptedFocus) {
      const { remaining, duration } = this.interruptedFocus;
      this.interruptedFocus = null;
      this.setPhase('focus', remaining, duration);
    } else if (this.round() < this.config().rounds) {
      this.round.update(round => round + 1);
      this.setPhase('focus', this.config().focus * minute);
    } else {
      this.running.set(false);
      this.setPhase('finished', 0);
    }
  }
}
