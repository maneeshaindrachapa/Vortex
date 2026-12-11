import { TestBed } from '@angular/core/testing';
import { describe, it, beforeEach, expect } from 'vitest';
import { AuthTokenService } from './auth-token.service';

describe('AuthTokenService', () => {
  let service: AuthTokenService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [AuthTokenService],
    }).compileComponents();
    service = TestBed.inject(AuthTokenService);
  });

  it('keeps the access token in memory and clears it on request', () => {
    service.setToken('opaque-token');

    expect(service.getToken()).toBe('opaque-token');
    expect(window.localStorage.getItem('accessToken')).toBeNull();
    expect(window.sessionStorage.getItem('accessToken')).toBeNull();

    service.clear();

    expect(service.getToken()).toBeNull();
  });
});
