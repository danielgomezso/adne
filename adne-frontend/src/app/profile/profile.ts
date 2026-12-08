import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Subscription } from 'rxjs';
import { apiErrorMessage } from '../core/api-error';
import { AuthService } from '../core/auth.service';
import { Profile, ProfileInput } from '../core/models';
import { AcademicHeader } from '../layout/academic-header';
import { MiniGames } from './mini-games/mini-games';

@Component({
  selector: 'app-profile',
  imports: [AcademicHeader, MiniGames, ReactiveFormsModule],
  templateUrl: './profile.html',
  styleUrl: './profile.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfilePage {
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly profile = this.auth.profile;
  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly refreshing = signal(false);
  protected readonly loadFailure = signal('');
  protected readonly busy = signal<'save' | 'reset' | null>(null);
  protected readonly feedback = signal('');
  protected readonly failure = signal('');
  protected readonly resetFailure = signal('');
  protected readonly initials = computed(() => {
    const words = this.profile()?.fullName.trim().split(/\s+/) ?? [];
    return [words[0], words.length > 1 ? words[words.length - 1] : '']
      .map(word => Array.from(word ?? '')[0] ?? '').join('').toLocaleUpperCase('es');
  });

  protected readonly form = inject(FormBuilder).nonNullable.group({
    fullName: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(160)]],
    studentNumber: ['', [Validators.required, Validators.pattern(/^[a-z\d][a-z\d._-]{0,39}$/i)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
    nationalId: ['', Validators.maxLength(40)],
    defaultPassingGrade: [70, [
      Validators.required, Validators.min(0), Validators.max(100), Validators.pattern(/^\d{1,3}(\.\d{1,2})?$/),
    ]],
  });
  private readonly editor = viewChild<ElementRef<HTMLFormElement>>('editor');
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('resetDialog');
  private readonly resetTrigger = viewChild<ElementRef<HTMLButtonElement>>('resetTrigger');
  private refreshRequest?: Subscription;

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.feedback.set('');
      this.failure.set('');
    });
    this.load();
  }

  protected load(): void {
    if (this.refreshing() || this.busy()) return;
    const cached = this.profile();
    if (this.state() !== 'ready') {
      if (cached) this.fill(cached);
      this.state.set(cached ? 'ready' : 'loading');
    }
    this.refreshing.set(true);
    this.loadFailure.set('');
    this.refreshRequest = this.auth.loadProfile().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: profile => {
        if (this.form.pristine) this.fill(profile);
        this.state.set('ready');
        this.refreshing.set(false);
      },
      error: error => {
        this.refreshing.set(false);
        this.loadFailure.set(apiErrorMessage(error, 'No pudimos actualizar tu perfil.'));
        if (!this.profile()) this.state.set('error');
      },
    });
  }

  protected invalid(field: keyof ProfileInput): boolean {
    const control = this.form.controls[field];
    return control.invalid && control.touched;
  }

  protected save(): void {
    if (this.busy() || this.state() !== 'ready') return;
    this.feedback.set('');
    this.failure.set('');
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.editor()?.nativeElement.querySelector<HTMLInputElement>('input.ng-invalid')?.focus();
      return;
    }
    const data = this.form.getRawValue();
    const input: ProfileInput = {
      fullName: data.fullName.trim(),
      studentNumber: data.studentNumber.trim(),
      email: data.email.trim(),
      nationalId: data.nationalId.trim() || null,
      defaultPassingGrade: data.defaultPassingGrade,
    };
    this.stopRefresh();
    this.busy.set('save');
    this.auth.updateProfile(input).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: profile => {
        this.fill(profile);
        this.busy.set(null);
        this.feedback.set('Se guardaron los cambios en tu perfil.');
      },
      error: error => {
        this.busy.set(null);
        this.failure.set(apiErrorMessage(error, 'No pudimos guardar los cambios. Inténtalo de nuevo.'));
      },
    });
  }

  protected openReset(): void {
    if (this.busy()) return;
    this.resetFailure.set('');
    this.dialog().nativeElement.showModal();
  }

  protected cancelReset(event?: Event): void {
    event?.preventDefault();
    if (!this.busy()) this.dialog().nativeElement.close();
  }

  protected returnFocus(): void {
    this.resetTrigger()?.nativeElement.focus();
  }

  protected reset(): void {
    if (this.busy() || !this.dialog().nativeElement.open) return;
    this.stopRefresh();
    this.busy.set('reset');
    this.resetFailure.set('');
    this.auth.resetAccount().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: profile => {
        this.fill(profile);
        this.busy.set(null);
        this.failure.set('');
        this.feedback.set('Se reiniciaron tus datos académicos y preferencias.');
        this.dialog().nativeElement.close();
      },
      error: error => {
        this.busy.set(null);
        this.resetFailure.set(apiErrorMessage(error, 'No pudimos completar el reinicio. Revisa tu conexión.'));
      },
    });
  }

  private stopRefresh(): void {
    this.refreshRequest?.unsubscribe();
    this.refreshing.set(false);
    this.loadFailure.set('');
  }

  private fill(profile: Profile): void {
    this.form.reset({
      fullName: profile.fullName,
      studentNumber: profile.studentNumber,
      email: profile.email,
      nationalId: profile.nationalId ?? '',
      defaultPassingGrade: profile.defaultPassingGrade,
    }, { emitEvent: false });
  }
}
