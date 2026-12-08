import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../environments/environment';
import { HealthService } from './health.service';

describe('HealthService', () => {
  const url = environment.apiUrl + '/health';
  let service: HealthService;
  let http: HttpTestingController;

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(HealthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
  });

  it('waits for a cold start beyond one minute without duplicating an in-flight request', () => {
    service.start();
    vi.advanceTimersByTime(0);
    const probe = http.expectOne(url);
    service.start();
    vi.advanceTimersByTime(65_000);
    http.expectNone(url);
    expect(service.status()).toBe('connecting');
    probe.flush({ status: 'UP' });
    expect(service.status()).toBe('ready');
    vi.advanceTimersByTime(10_000);
    http.expectNone(url);
  });

  it('supports retry after the health deadline and transient database unavailability', () => {
    service.start();
    vi.advanceTimersByTime(0);
    const first = http.expectOne(url);
    vi.advanceTimersByTime(125_000);
    expect(first.cancelled).toBe(true);
    expect(service.status()).toBe('unavailable');

    service.retry();
    vi.advanceTimersByTime(0);
    http.expectOne(url).flush({ status: 'DOWN' }, { status: 503, statusText: 'Unavailable' });
    vi.advanceTimersByTime(5_000);
    http.expectOne(url).flush({ status: 'UP' });
    expect(service.status()).toBe('ready');
  });
});
