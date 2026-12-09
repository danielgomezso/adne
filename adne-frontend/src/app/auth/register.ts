import { TranslatePipe } from '../core/translate';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { apiErrorMessage } from '../core/api-error';
import { AuthService } from '../core/auth.service';
import { continueToAccount, focusInvalidField } from './auth-flow';
import { PasswordInput } from './password-input';

function passwordLengthInBytes(control: AbstractControl<string>) {
  return new TextEncoder().encode(control.value).length > 72 ? { byteLimit: true } : null;
}

@Component({
  selector: 'adne-register',
  imports: [TranslatePipe, PasswordInput, ReactiveFormsModule, RouterLink],
  templateUrl: './register.html',
  styleUrl: './auth-form.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RegisterPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly pending = signal(false);
  protected readonly error = signal('');
  protected readonly form = inject(NonNullableFormBuilder).group({
    fullName: ['', [Validators.required, Validators.maxLength(160), Validators.pattern(/\S/)]],
    studentNumber: ['', [Validators.required, Validators.pattern(/^[a-z\d][a-z\d._-]{0,39}$/i)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
    password: ['', [Validators.required, Validators.minLength(8), Validators.pattern(/\S/), passwordLengthInBytes]],
    defaultPassingGrade: [70, [Validators.required, Validators.min(0), Validators.max(100), Validators.pattern(/^\d+(?:\.\d{1,2})?$/)]],
  });
  protected readonly fields = this.form.controls;

  protected invalid(field: keyof typeof this.fields): boolean {
    return this.fields[field].touched && this.fields[field].invalid;
  }

  protected submit(element: HTMLFormElement): void {
    if (this.pending()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      focusInvalidField(element);
      return;
    }
    const values = this.form.getRawValue();
    this.pending.set(true);
    this.error.set('');
    this.auth.register({
      ...values, fullName: values.fullName.trim(), email: values.email.trim(), studentNumber: values.studentNumber.trim(),
    }).pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.pending.set(false))).subscribe({
      next: () => continueToAccount(this.router, this.route),
      error: (error: unknown) => this.error.set(apiErrorMessage(error, 'No se pudo crear la cuenta. Inténtalo de nuevo.')),
    });
  }
}
