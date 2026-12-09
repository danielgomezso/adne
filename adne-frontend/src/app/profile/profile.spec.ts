import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of, Subject } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '../core/auth.service';
import type { Profile } from '../core/models';
import { ProfilePage } from './profile';

const student: Profile = {
  id: 'student-id', fullName: 'Daniela Mora', email: 'daniela@example.edu',
  studentNumber: 'ST-001', nationalId: '123456', defaultPassingGrade: 85, demo: false,
};

describe('Student profile', () => {
  it('keeps the academic navigation visible and marks the profile link as current', async () => {
    const logout = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'profile', component: ProfilePage }]),
        { provide: AuthService, useValue: { profile: signal(student), loadProfile: () => of(student), logout } },
      ],
    });
    const harness = await RouterTestingHarness.create('/profile');
    const nav = harness.routeNativeElement?.querySelector('nav[aria-label="Navegación principal"]');
    expect(Array.from(nav?.querySelectorAll('a') ?? [], link => link.getAttribute('href')))
      .toEqual(['/dashboard', '/careers', '/courses', '/schedule', '/profile']);
    expect(nav?.querySelector('a[aria-current="page"]')?.textContent).toBe('Mi perfil');
    const logoutButton = harness.routeNativeElement?.querySelector<HTMLButtonElement>('.logout-button');
    expect(logoutButton?.textContent?.trim()).toBe('Cerrar sesión');
    logoutButton?.click();
    expect(logout).toHaveBeenCalledOnce();
  });

  it('retains cached data and pending edits when a refresh fails or is retried', () => {
    const refresh = new Subject<Profile>();
    const loadProfile = vi.fn().mockReturnValueOnce(refresh).mockReturnValueOnce(of(student));
    const updated = { ...student, fullName: 'Daniela Mora Solís' };
    const updateProfile = vi.fn(() => of(updated));
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: { profile: signal(student), loadProfile, updateProfile } }],
    });
    const fixture = TestBed.createComponent(ProfilePage);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    const name = root.querySelector<HTMLInputElement>('#profile-name')!;
    expect(name.value).toBe(student.fullName);
    name.value = updated.fullName;
    name.dispatchEvent(new Event('input', { bubbles: true }));
    refresh.error(new Error('Unavailable'));
    fixture.detectChanges();
    expect(root.querySelector('[role="alert"]')?.textContent).toContain('últimos datos');
    root.querySelector<HTMLButtonElement>('.refresh-notice button')!.click();
    fixture.detectChanges();
    expect(loadProfile).toHaveBeenCalledTimes(2);
    expect(name.value).toBe(updated.fullName);
    root.querySelector('form.editor-card')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    expect(updateProfile).toHaveBeenCalledWith({
      fullName: updated.fullName, email: student.email, studentNumber: student.studentNumber,
      nationalId: student.nationalId, defaultPassingGrade: 85,
    });
    fixture.detectChanges();
    expect(root.querySelector('.save-status')?.textContent).toContain('Se guardaron los cambios');
  });

  it('requires explicit confirmation to reset and returns focus when the dialog closes', () => {
    const response = new Subject<Profile>();
    const resetAccount = vi.fn(() => response);
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: { profile: signal(student), loadProfile: () => of(student), resetAccount } }],
    });
    const fixture = TestBed.createComponent(ProfilePage);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    const trigger = root.querySelector<HTMLButtonElement>('.danger-card button')!;
    const dialog = root.querySelector<HTMLDialogElement>('.reset-dialog')!;
    dialog.showModal = () => { dialog.open = true; };
    dialog.close = () => { dialog.open = false; dialog.dispatchEvent(new Event('close')); };
    const restoreFocus = vi.spyOn(trigger, 'focus');
    trigger.click();
    expect(dialog.open).toBe(true);
    dialog.querySelector<HTMLButtonElement>('[autofocus]')!.click();
    expect(dialog.open).toBe(false);
    expect(restoreFocus).toHaveBeenCalled();
    expect(resetAccount).not.toHaveBeenCalled();

    trigger.click();
    const confirm = dialog.querySelector<HTMLButtonElement>('.confirm-button')!;
    confirm.click();
    confirm.click();
    expect(resetAccount).toHaveBeenCalledOnce();
    response.next({ ...student, nationalId: null, defaultPassingGrade: 70 });
    response.complete();
    fixture.detectChanges();
    expect(dialog.open).toBe(false);
    expect(root.querySelector('#profile-id')).toBeNull();
    expect(root.querySelector<HTMLInputElement>('#profile-number')?.value).toBe(student.studentNumber);
    expect(root.querySelector<HTMLInputElement>('#profile-grade')?.value).toBe('70');
    expect(root.querySelector('.save-status')?.textContent).toContain('Se reiniciaron');
  });
});
