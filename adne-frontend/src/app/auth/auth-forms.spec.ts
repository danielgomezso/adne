import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, Subject } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '../core/auth.service';
import { LoginPage } from './login';
import { RegisterPage } from './register';

function fillInput(root: HTMLElement, selector: string, value: string): void {
  const input = root.querySelector<HTMLInputElement>(selector)!;
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('Student authentication forms', () => {
  it('opens a demo without credentials and suppresses double submissions', () => {
    const response = new Subject<void>();
    const auth = { loginDemo: vi.fn(() => response), login: vi.fn() };
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: auth }],
    });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(LoginPage);
    fixture.detectChanges();
    const demo = fixture.nativeElement.querySelector('.demo-button') as HTMLButtonElement;

    demo.click();
    demo.click();
    fixture.detectChanges();
    expect(demo.disabled).toBe(true);
    expect(auth.loginDemo).toHaveBeenCalledOnce();
    expect(auth.login).not.toHaveBeenCalled();
    response.next();
    response.complete();
    expect(navigate).toHaveBeenCalledWith('/dashboard', { replaceUrl: true });
  });

  it('validates the password byte limit and sends the default passing grade', () => {
    const register = vi.fn(() => of(null));
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: { register } }],
    });
    vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(RegisterPage);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    const form = root.querySelector('form')!;
    fillInput(root, '#full-name', 'Daniela Mora');
    fillInput(root, '#student-number', 'A12345');
    fillInput(root, '#register-email', 'daniela@example.edu');
    fillInput(root, '#register-password', 'é'.repeat(37));
    form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    fixture.detectChanges();
    expect(register).not.toHaveBeenCalled();
    expect(root.querySelector('#register-password-error')?.textContent).toContain('72 bytes');

    fillInput(root, '#register-password', 'Student12345');
    form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    expect(register).toHaveBeenCalledWith({
      fullName: 'Daniela Mora', studentNumber: 'A12345', email: 'daniela@example.edu',
      password: 'Student12345', defaultPassingGrade: 70,
    });
  });
});
