import { Injectable, signal } from '@angular/core';

const preferenceKey = 'adne.games.muted';
const effects = {
  focusComplete: { wave: 'sine', notes: [[523, 0.12], [659, 0.18]] },
  jump: { wave: 'square', notes: [[330, 0.035], [495, 0.065]] },
  milestone: { wave: 'triangle', notes: [[660, 0.075], [880, 0.12]] },
  crash: { wave: 'sawtooth', notes: [[130, 0.085], [72, 0.13]] },
  win: { wave: 'triangle', notes: [[392, 0.09], [494, 0.09], [587, 0.09], [784, 0.17]] },
  loss: { wave: 'triangle', notes: [[392, 0.1], [294, 0.1], [196, 0.17]] },
  draw: { wave: 'triangle', notes: [[392, 0.1], [392, 0.14]] },
} as const;

@Injectable({ providedIn: 'root' })
export class GameAudio {
  private readonly preference = signal(readMutePreference());
  private context?: AudioContext;
  private output?: GainNode;
  readonly muted = this.preference.asReadonly();

  toggle(): void {
    const muted = !this.muted();
    this.preference.set(muted);
    try {
      localStorage.setItem(preferenceKey, String(muted));
    } catch {}
    if (this.output && this.context) {
      this.output.gain.setTargetAtTime(muted ? 0 : 0.25, this.context.currentTime, 0.01);
    }
    this.unlock();
  }

  unlock(): void {
    if (this.muted() || typeof AudioContext === 'undefined') return;
    try {
      if (!this.context) {
        const context = new AudioContext();
        this.output = context.createGain();
        this.output.gain.value = 0.25;
        this.output.connect(context.destination);
        this.context = context;
      }
      if (this.context.state !== 'running') void this.context.resume().catch(() => {});
    } catch {}
  }

  play(effect: keyof typeof effects, delay = 0): void {
    const { context, output } = this;
    if (!context || !output || this.muted()) return;
    const { notes, wave } = effects[effect];
    let start = context.currentTime + delay;
    for (const [frequency, duration] of notes) {
      const end = start + duration;
      const oscillator = context.createOscillator();
      const volume = context.createGain();
      oscillator.type = wave;
      oscillator.frequency.value = frequency;
      volume.gain.setValueAtTime(0.001, start);
      volume.gain.exponentialRampToValueAtTime(0.3, start + 0.008);
      volume.gain.exponentialRampToValueAtTime(0.001, end);
      oscillator.connect(volume).connect(output);
      oscillator.onended = () => {
        oscillator.disconnect();
        volume.disconnect();
      };
      oscillator.start(start);
      oscillator.stop(end);
      start = end + 0.025;
    }
  }
}

function readMutePreference(): boolean {
  try {
    return localStorage.getItem(preferenceKey) === 'true';
  } catch {
    return false;
  }
}
