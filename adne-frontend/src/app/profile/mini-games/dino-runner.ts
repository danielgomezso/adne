import { TranslatePipe } from '../../core/translate';
import {
  ChangeDetectionStrategy, Component, ElementRef, NgZone, afterNextRender, computed, inject, input, signal, viewChild,
  type OnDestroy,
} from '@angular/core';
import { GameAudio } from './game-audio';

interface Rectangle { x: number; y: number; width: number; height: number; }
interface Obstacle extends Rectangle { airborne: boolean; }

const height = 250;
const floor = 214;
const playerX = 70;
const jumpKeys = [' ', 'ArrowUp'];

@Component({
  imports: [TranslatePipe],
  selector: 'adne-dino-runner',
  templateUrl: './dino-runner.html',
  styleUrl: './dino-runner.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(window:blur)': 'releaseDuck()' },
})
export class DinoRunner implements OnDestroy {
  readonly studentId = input.required<string>();
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly zone = inject(NgZone);
  private readonly audio = inject(GameAudio);
  private context: CanvasRenderingContext2D | null = null;
  private resizeObserver?: ResizeObserver;
  private trackWidth = 720;
  private frame?: number;
  private previousTime?: number;
  private elapsed = 0;
  private distance = 0;
  private lift = 0;
  private velocity = 0;
  private nextObstacle = 0;
  private obstacles: Obstacle[] = [];
  private duckKey = false;
  private palette = { deep: '', mid: '', accent: '', surface: '' };

  protected readonly phase = signal<'idle' | 'playing' | 'ended'>('idle');
  protected readonly score = signal(0);
  protected readonly best = signal(0);
  protected readonly newRecord = signal(false);
  protected readonly touchDuck = signal(false);
  protected readonly scoreText = computed(() => String(this.score()).padStart(5, '0'));
  protected readonly bestText = computed(() => String(this.best()).padStart(5, '0'));
  protected readonly unavailable = signal(false);

  constructor() {
    afterNextRender(() => {
      const canvas = this.canvas().nativeElement;
      const tokens = getComputedStyle(canvas);
      this.palette = {
        deep: tokens.getPropertyValue('--color-teal-deep').trim(),
        mid: tokens.getPropertyValue('--color-teal-mid').trim(),
        accent: tokens.getPropertyValue('--color-cyan-bright').trim(),
        surface: tokens.getPropertyValue('--color-surface-muted').trim(),
      };
      this.context = typeof CanvasRenderingContext2D === 'undefined' ? null : canvas.getContext('2d');
      this.unavailable.set(!this.context);
      if (this.context) {
        this.resizeTrack();
        this.zone.runOutsideAngular(() => {
          this.resizeObserver = new ResizeObserver(() => this.resizeTrack());
          this.resizeObserver.observe(canvas);
        });
      }
      this.best.set(this.readBest());
    });
  }

  ngOnDestroy(): void {
    if (this.frame !== undefined) cancelAnimationFrame(this.frame);
    this.resizeObserver?.disconnect();
  }

  protected start(): void {
    if (!this.context || this.phase() === 'playing') return;
    this.audio.unlock();
    this.elapsed = 0;
    this.distance = 0;
    this.lift = 0;
    this.velocity = 0;
    this.nextObstacle = 1.1;
    this.previousTime = undefined;
    this.obstacles = [];
    this.duckKey = false;
    this.touchDuck.set(false);
    this.score.set(0);
    this.phase.set('playing');
    this.canvas().nativeElement.focus({ preventScroll: true });
    this.zone.runOutsideAngular(() => { this.frame = requestAnimationFrame(this.tick); });
  }

  protected tapTrack(event: PointerEvent): void {
    if (this.phase() !== 'playing' || event.button !== 0) return;
    event.preventDefault();
    this.canvas().nativeElement.focus({ preventScroll: true });
    this.jump();
  }

  private jump(): void {
    if (this.phase() !== 'playing' || this.lift > 0 || this.velocity > 0 || this.duckKey) return;
    this.touchDuck.set(false);
    this.velocity = 590;
    this.audio.unlock();
    this.audio.play('jump');
  }

  protected handleKey(event: KeyboardEvent): void {
    if (this.phase() !== 'playing' || (!jumpKeys.includes(event.key) && event.key !== 'ArrowDown')) return;
    event.preventDefault();
    if (event.key === 'ArrowDown') {
      this.duckKey = true;
    } else if (!event.repeat) {
      this.jump();
    }
  }

  protected releaseKey(event: KeyboardEvent): void {
    if (this.phase() === 'playing' && event.key === 'ArrowDown') {
      event.preventDefault();
      this.releaseDuck();
    }
  }

  protected releaseDuck(): void {
    this.duckKey = false;
  }

  protected toggleDuck(): void {
    this.touchDuck.update(value => !value);
    this.canvas().nativeElement.focus({ preventScroll: true });
  }

  private resizeTrack(): void {
    const canvas = this.canvas().nativeElement;
    const context = this.context;
    const bounds = canvas.getBoundingClientRect();
    if (!context || !bounds.width || !bounds.height) return;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = Math.round(bounds.width * pixelRatio);
    canvas.height = Math.round(bounds.height * pixelRatio);
    const scale = canvas.height / height;
    this.trackWidth = canvas.width / scale;
    context.setTransform(scale, 0, 0, scale, 0, 0);
    this.draw(context);
  }

  private readonly tick = (time: number): void => {
    const context = this.context;
    if (!context || this.phase() !== 'playing') return;
    const delta = Math.min((time - (this.previousTime ?? time)) / 1000, 0.034);
    this.previousTime = time;
    this.elapsed += delta;
    const speed = Math.min(310 + this.elapsed * 10, 650);
    this.distance += speed * delta;
    const score = Math.floor(this.distance / 15);
    if (score !== this.score()) {
      if (Math.floor(score / 100) > Math.floor(this.score() / 100)) this.audio.play('milestone');
      this.score.set(score);
    }

    if (delta > 0 && (this.lift > 0 || this.velocity > 0)) {
      this.lift = Math.max(0, this.lift + this.velocity * delta);
      this.velocity = this.lift === 0 ? 0 : this.velocity - 1750 * delta;
    }
    if (this.elapsed >= this.nextObstacle) {
      this.spawnObstacle();
      this.nextObstacle = this.elapsed + 0.94 + Math.random() * 0.63;
    }
    for (const obstacle of this.obstacles) obstacle.x -= speed * delta;
    this.obstacles = this.obstacles.filter(obstacle => obstacle.x + obstacle.width > 0);
    const player = this.playerBounds();
    this.draw(context);
    if (this.obstacles.some(obstacle => overlaps(player, obstacle))) {
      this.zone.run(() => this.finish());
      return;
    }
    this.frame = requestAnimationFrame(this.tick);
  };

  private playerBounds(): Rectangle {
    const crouched = (this.duckKey || this.touchDuck()) && this.lift === 0;
    const bodyHeight = crouched ? 22 : 46;
    return { x: playerX, y: floor - this.lift - bodyHeight, width: crouched ? 52 : 39, height: bodyHeight };
  }

  private spawnObstacle(): void {
    const airborne = this.elapsed > 12 && Math.random() < .32;
    const obstacleHeight = airborne ? 17 : 24 + Math.floor(Math.random() * 22);
    this.obstacles.push({
      x: this.trackWidth + 8, y: floor - obstacleHeight - (airborne ? 33 : 0),
      width: airborne ? 42 : 19 + Math.floor(Math.random() * 10), height: obstacleHeight, airborne,
    });
  }

  private draw(context: CanvasRenderingContext2D): void {
    const { deep, mid, accent, surface } = this.palette;
    context.fillStyle = surface;
    context.fillRect(0, 0, this.trackWidth, height);
    context.fillStyle = deep;
    context.fillRect(0, floor, this.trackWidth, 2);
    context.fillStyle = mid;
    for (let x = -(this.distance % 92); x < this.trackWidth; x += 92) context.fillRect(x, floor + 11, 14, 2);
    for (const item of this.obstacles) this.drawObstacle(context, item);

    const { x, y, width: bodyWidth, height: bodyHeight } = this.playerBounds();
    context.fillStyle = deep;
    context.beginPath();
    context.roundRect(x + 3, y + bodyHeight - 24, bodyWidth - 10, 20, 6);
    context.fill();
    context.beginPath();
    context.roundRect(x + bodyWidth - 24, y, 24, 19, 4);
    context.fill();
    context.beginPath();
    context.moveTo(x + 11, y + bodyHeight - 17);
    context.lineTo(x - 12, y + bodyHeight - 25);
    context.lineTo(x + 5, y + bodyHeight - 7);
    context.fill();
    context.fillRect(x + bodyWidth - 20, y + 14, 11, bodyHeight - 20);
    const stride = this.phase() === 'playing' && this.lift === 0 ? Math.floor(this.distance / 23) % 2 : 0;
    context.fillRect(x + 11, y + bodyHeight - 7, 7, 7 - stride * 3);
    context.fillRect(x + 22, y + bodyHeight - 7, 7, 4 + stride * 3);
    context.fillStyle = accent;
    context.fillRect(x + bodyWidth - 10, y + 5, 4, 4);
  }

  private drawObstacle(context: CanvasRenderingContext2D, item: Obstacle): void {
    context.fillStyle = this.palette.deep;
    context.beginPath();
    context.roundRect(item.x, item.y, item.width, item.height, item.airborne ? 8 : 4);
    context.fill();
    context.fillStyle = item.airborne ? this.palette.accent : this.palette.mid;
    if (item.airborne) {
      context.fillRect(item.x + 7, item.y + 6, item.width - 14, 3);
    } else {
      context.fillRect(item.x + 5, item.y + 6, 3, item.height - 9);
      context.fillRect(item.x + 12, item.y + 10, 3, item.height - 13);
    }
  }

  private finish(): void {
    const previousBest = Math.max(this.best(), this.readBest());
    const best = Math.max(this.score(), previousBest);
    this.newRecord.set(best > previousBest);
    this.audio.play('crash');
    this.audio.play(this.newRecord() ? 'win' : 'loss', 0.27);
    this.best.set(best);
    try {
      localStorage.setItem(this.storageKey(), String(best));
    } catch {}
    this.touchDuck.set(false);
    this.phase.set('ended');
    this.frame = undefined;
  }

  private readBest(): number {
    try {
      const stored = Number(localStorage.getItem(this.storageKey()));
      return Number.isSafeInteger(stored) && stored >= 0 ? stored : 0;
    } catch {
      return 0;
    }
  }

  private storageKey(): string {
    return `adne.dino.best.${this.studentId()}`;
  }
}

function overlaps(first: Rectangle, second: Rectangle): boolean {
  const inset = 4;
  return first.x + inset < second.x + second.width && first.x + first.width - inset > second.x &&
    first.y + inset < second.y + second.height && first.y + first.height - inset > second.y;
}
