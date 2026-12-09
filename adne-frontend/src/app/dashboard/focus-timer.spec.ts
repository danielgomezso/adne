import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { FocusTimer } from './focus-timer';

describe('Focus timer', () => {
  it('opens with Classic Pomodoro selected and uses its 25-minute focus and 5-minute break', () => {
    const fixture = TestBed.createComponent(FocusTimer);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    const mode = root.querySelector<HTMLSelectElement>('#focus-mode')!;
    const clock = root.querySelector('[role="timer"]')!;

    expect(mode.value).toBe('pomodoro');
    expect(clock.textContent).toBe('25:00');

    const takeBreak = Array.from(root.querySelectorAll('button'))
      .find(button => button.textContent?.trim() === 'Tomar pausa')!;
    takeBreak.click();
    fixture.detectChanges();
    expect(clock.textContent).toBe('05:00');

    mode.value = 'university';
    mode.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(mode.value).toBe('university');
    expect(clock.textContent).toBe('50:00');
  });
});
