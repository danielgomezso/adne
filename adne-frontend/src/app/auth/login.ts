import { TranslatePipe } from '../core/translate';
import { LoginDinosaur } from './login-dinosaur';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { apiErrorMessage } from '../core/api-error';
import { AuthService } from '../core/auth.service';
import { continueToAccount, focusInvalidField } from './auth-flow';
import { PasswordInput } from './password-input';

@Component({
  selector: 'adne-login',
  imports: [TranslatePipe, LoginDinosaur, PasswordInput, ReactiveFormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrl: './auth-form.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly route = inject(ActivatedRoute);
  protected readonly pending = signal<'login' | 'demo' | null>(null);
  protected readonly error = signal('');
  protected readonly form = inject(NonNullableFormBuilder).group({
    identifier: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(254)]],
    password: ['', [Validators.required, Validators.maxLength(72)]],
  });
  protected readonly fields = this.form.controls;

  protected submit(element: HTMLFormElement): void {
    if (this.pending()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      focusInvalidField(element);
      return;
    }
    this.signIn('login');
  }

  protected signIn(mode: 'login' | 'demo'): void {
    if (this.pending()) return;
    const { identifier, password } = this.form.getRawValue();
    const request = mode === 'demo' ? this.auth.loginDemo() : this.auth.login(identifier.trim(), password);
    this.pending.set(mode);
    this.error.set('');
    request.pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.pending.set(null))).subscribe({
      next: () => continueToAccount(this.router, this.route),
      error: (error: unknown) => this.error.set(apiErrorMessage(error, 'No se pudo iniciar sesión. Inténtalo de nuevo.')),
    });
  }
}
