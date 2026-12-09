import { TranslatePipe } from '../core/translate';
import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

@Component({
  selector: 'adne-password-input',
  imports: [TranslatePipe, ReactiveFormsModule],
  template: `
    <div class="input-wrap password-wrap">
      <svg class="leading-icon" aria-hidden="true" viewBox="0 0 24 24">
        <rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>
      </svg>
      <input [id]="inputId()" name="password" [type]="revealed() ? 'text' : 'password'"
        [autocomplete]="autocomplete()" [placeholder]="placeholder()" [formControl]="control()"
        [attr.aria-invalid]="invalid()" [attr.aria-describedby]="description()" required />
      <button type="button" class="password-toggle" (click)="revealed.set(!revealed())"
        [attr.aria-label]="((revealed() ? 'Ocultar contraseña' : 'Mostrar contraseña') | translate)"
        [attr.aria-controls]="inputId()">
        <svg aria-hidden="true" viewBox="0 0 24 24">
          @if (revealed()) {
            <path d="m3 3 18 18M10.5 5.2a11 11 0 0 1 11 6.8 14 14 0 0 1-3.2 4.1M6.5 6.5A15 15 0 0 0 2 12s3.5 7 10 7a11 11 0 0 0 4.3-.9M10 10a3 3 0 0 0 4 4"/>
          } @else {
            <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>
          }
        </svg>
      </button>
    </div>`,
  styleUrl: './auth-form.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PasswordInput {
  readonly inputId = input.required<string>();
  readonly control = input.required<FormControl<string>>();
  readonly autocomplete = input.required<'new-password' | 'current-password'>();
  readonly placeholder = input('');
  readonly invalid = input(false);
  readonly description = input<string | null>(null);
  protected readonly revealed = signal(false);
}
