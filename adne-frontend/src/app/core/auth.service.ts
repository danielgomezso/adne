import { HttpClient } from '@angular/common/http';
import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { map, of, switchMap, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import type { AuthSession, Profile, ProfileInput, RegisterInput } from './models';

type Credentials = Pick<AuthSession, 'accessToken' | 'expiresAt'>;
const sessionKey = 'adne.session';

function restoreCredentials(): Credentials | null {
  try {
    const stored = sessionStorage.getItem(sessionKey);
    if (!stored) return null;
    const value = JSON.parse(stored);
    if (typeof value?.accessToken === 'string' && value.accessToken &&
        typeof value.expiresAt === 'string' && Date.parse(value.expiresAt) > Date.now()) {
      return { accessToken: value.accessToken, expiresAt: value.expiresAt };
    }
    sessionStorage.removeItem(sessionKey);
  } catch {
    // Browsers can disable tab storage. The session still works in memory.
  }
  return null;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly credentials = signal<Credentials | null>(restoreCredentials());
  private readonly currentProfile = signal<Profile | null>(null);
  private expiryTimer?: ReturnType<typeof setTimeout>;

  readonly profile = this.currentProfile.asReadonly();
  readonly isAuthenticated = computed(() => this.credentials() !== null);

  constructor() {
    this.scheduleExpiry();
    inject(DestroyRef).onDestroy(() => clearTimeout(this.expiryTimer));
  }

  login(identifier: string, password: string) {
    return this.http.post<AuthSession>(environment.apiUrl + '/auth/login', { identifier, password }).pipe(
      tap(session => this.accept(session)),
    );
  }

  loginDemo() {
    return this.login('DEMO-001', 'AdneDemo2026!');
  }

  register(input: RegisterInput) {
    return this.http.post<AuthSession>(environment.apiUrl + '/auth/register', input).pipe(
      tap(session => this.accept(session)),
    );
  }

  loadProfile() {
    const token = this.accessToken();
    return this.http.get<Profile>(environment.apiUrl + '/profile').pipe(
      tap(profile => this.updateCachedProfile(token, profile)),
    );
  }

  updateProfile(input: ProfileInput) {
    const token = this.accessToken();
    return this.http.put<Profile>(environment.apiUrl + '/profile', input).pipe(
      tap(profile => this.updateCachedProfile(token, profile)),
    );
  }

  resetAccount() {
    const token = this.accessToken();
    const profile = this.currentProfile();
    const current = profile ? of(profile) : this.loadProfile();
    return current.pipe(
      switchMap(previous => this.http.post<void>(environment.apiUrl + '/profile/reset', { confirmed: true }).pipe(
        map((): Profile => ({ ...previous, nationalId: null, defaultPassingGrade: 70 })),
      )),
      tap(updated => this.updateCachedProfile(token, updated)),
    );
  }

  accessToken(): string | null {
    const value = this.credentials();
    if (value && Date.parse(value.expiresAt) > Date.now()) return value.accessToken;
    if (value) this.logout();
    return null;
  }

  logout(): void {
    this.clear();
    void this.router.navigateByUrl('/login', { replaceUrl: true });
  }

  private updateCachedProfile(token: string | null, profile: Profile): void {
    if (token && this.accessToken() === token) this.currentProfile.set(profile);
  }

  private accept(session: AuthSession): void {
    const credentials = { accessToken: session.accessToken, expiresAt: session.expiresAt };
    this.credentials.set(credentials);
    this.currentProfile.set(session.profile);
    try {
      sessionStorage.setItem(sessionKey, JSON.stringify(credentials));
    } catch {
      // Tab storage is optional.
    }
    this.scheduleExpiry();
  }

  private scheduleExpiry(): void {
    clearTimeout(this.expiryTimer);
    const credentials = this.credentials();
    if (credentials) {
      this.expiryTimer = setTimeout(() => this.logout(), Date.parse(credentials.expiresAt) - Date.now());
    }
  }

  private clear(): void {
    clearTimeout(this.expiryTimer);
    this.credentials.set(null);
    this.currentProfile.set(null);
    try {
      sessionStorage.removeItem(sessionKey);
    } catch {
      // In-memory credentials have already been cleared.
    }
  }
}
