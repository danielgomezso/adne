import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../environments/environment';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';
import type { AuthSession } from './models';

describe('Authentication', () => {
  const navigate = vi.fn().mockResolvedValue(true);
  let service: AuthService;
  let http: HttpTestingController;
  let client: HttpClient;

  beforeEach(() => {
    vi.useFakeTimers();
    sessionStorage.clear();
    navigate.mockClear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: Router, useValue: { navigateByUrl: navigate } },
      ],
    });
    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
    client = TestBed.inject(HttpClient);
  });

  afterEach(() => {
    http.verify();
    sessionStorage.clear();
    vi.useRealTimers();
  });

  function signIn(token = 'test-token'): AuthSession {
    const session: AuthSession = {
      accessToken: token,
      tokenType: 'Bearer',
      expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
      profile: {
        id: 'student-1', fullName: 'Test student', studentNumber: 'DEMO-001',
        email: 'demo@adne.example', nationalId: null, defaultPassingGrade: 70, demo: true,
      },
    };
    service.loginDemo().subscribe();
    const request = http.expectOne(environment.apiUrl + '/auth/login');
    expect(request.request.body.identifier).toBe('DEMO-001');
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush(session);
    return session;
  }

  it('adds the token only to protected ADNE API requests', () => {
    const session = signIn();
    const apiOrigin = new URL(environment.apiUrl).origin;
    for (const url of ['https://another.example/api/profile', apiOrigin + '/api-other/profile',
      environment.apiUrl + '/health']) {
      client.get(url).subscribe();
      const request = http.expectOne(url);
      expect(request.request.headers.has('Authorization')).toBe(false);
      request.flush({});
    }

    service.loadProfile().subscribe();
    const profile = http.expectOne(environment.apiUrl + '/profile');
    expect(profile.request.headers.get('Authorization')).toBe('Bearer test-token');
    profile.flush(session.profile);
    expect(service.profile()).toEqual(session.profile);
  });

  it('clears expired sessions and returns to the login page', () => {
    signIn();
    vi.advanceTimersByTime(3_600_001);
    expect(service.accessToken()).toBeNull();
    expect(service.profile()).toBeNull();
    expect(sessionStorage.getItem('adne.session')).toBeNull();
    expect(navigate).toHaveBeenCalledWith('/login', { replaceUrl: true });
  });

  it('applies a successful reset without putting its outcome behind a second request', () => {
    const { profile } = signIn();
    const edited = { ...profile, nationalId: '123456789', defaultPassingGrade: 80 };
    service.updateProfile(edited).subscribe();
    http.expectOne(environment.apiUrl + '/profile').flush(edited);

    service.resetAccount().subscribe();
    const reset = http.expectOne(environment.apiUrl + '/profile/reset');
    expect(reset.request.body).toEqual({ confirmed: true });
    reset.flush(null, { status: 204, statusText: 'No Content' });
    http.expectNone(environment.apiUrl + '/profile');
    expect(service.profile()).toEqual({ ...edited, nationalId: null, defaultPassingGrade: 70 });
  });

  it('retains a replacement session if an earlier request finishes with 401', () => {
    signIn();
    service.loadProfile().subscribe({ error: () => undefined });
    const previousRequest = http.expectOne(environment.apiUrl + '/profile');
    signIn('replacement-token');
    previousRequest.flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(service.accessToken()).toBe('replacement-token');
    expect(navigate).not.toHaveBeenCalled();

    service.loadProfile().subscribe({ error: () => undefined });
    http.expectOne(environment.apiUrl + '/profile').flush(null, { status: 401, statusText: 'Unauthorized' });
    expect(service.isAuthenticated()).toBe(false);
    expect(navigate).toHaveBeenCalledWith('/login', { replaceUrl: true });
  });
});
