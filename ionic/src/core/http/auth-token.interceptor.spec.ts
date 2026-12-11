import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { apiUrl } from './api-url';
import { AuthService } from '../../features/auth/application/auth-service';
import { authTokenInterceptor } from './auth-token.interceptor';
import { AuthTokenService } from '../../features/auth/application/auth-token.service';

describe('authTokenInterceptor', () => {
  let http: HttpClient;
  let controller: HttpTestingController;
  let tokens: AuthTokenService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authTokenInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    }).compileComponents();

    http = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
    tokens = TestBed.inject(AuthTokenService);
  });

  afterEach(() => controller.verify());

  it('adds a bearer token only to protected requests under the configured API base URL', () => {
    tokens.setToken('opaque-token');

    http.get(apiUrl('getUserDetails.php')).subscribe();
    const protectedRequest = controller.expectOne(apiUrl('getUserDetails.php'));
    expect(protectedRequest.request.headers.get('Authorization')).toBe('Bearer opaque-token');
    protectedRequest.flush({});

    http.get('https://outside.example.test/data').subscribe();
    const externalRequest = controller.expectOne('https://outside.example.test/data');
    expect(externalRequest.request.headers.has('Authorization')).toBe(false);
    externalRequest.flush({});
  });

  it('leaves login, registration, organization listing, and password recovery public', () => {
    tokens.setToken('opaque-token');
    const publicPaths = [
      'login.php',
      'signup.php',
      'registerCompany.php',
      'organizationsLog.php',
      'forgetpassword/forgetpassword.php',
      'forgetpassword/checkCode.php',
      'forgetpassword/changePassword.php',
    ];

    for (const path of publicPaths) {
      http.get(apiUrl(path)).subscribe();
      const request = controller.expectOne(apiUrl(path));
      expect(request.request.headers.has('Authorization')).toBe(false);
      request.flush({});
    }
  });

  it('allows protected requests without a token to reach the API without an authorization header', () => {
    http.get(apiUrl('getUserDetails.php')).subscribe();
    const request = controller.expectOne(apiUrl('getUserDetails.php'));

    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush({});
  });

  it('clears an invalid session and routes to login on a protected 401 response', () => {
    tokens.setToken('revoked-token');
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    http.get(apiUrl('getUserDetails.php')).subscribe({ error: () => undefined });
    controller.expectOne(apiUrl('getUserDetails.php')).flush(
      { error: 'Unauthorized' },
      { status: 401, statusText: 'Unauthorized' },
    );

    expect(tokens.getToken()).toBeNull();
    expect(navigateSpy).toHaveBeenCalledWith('/login');
  });

  it('does not expose stale user or role data after a protected 401 clears the token', () => {
    const auth = TestBed.inject(AuthService);
    auth.login({ username: 'ada', password: 'secret' }).subscribe();
    controller.expectOne(apiUrl('login.php')).flush({
      username: 'ada',
      firstname: 'Ada',
      lastname: 'Lovelace',
      email: 'ada@example.test',
      type: 2,
      organizationID: 8,
      accepted: 1,
      accessToken: 'opaque-token',
    });
    const router = TestBed.inject(Router);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    http.get(apiUrl('getUserDetails.php')).subscribe({ error: () => undefined });
    controller.expectOne(apiUrl('getUserDetails.php')).flush(
      { error: 'Unauthorized' },
      { status: 401, statusText: 'Unauthorized' },
    );

    expect(auth.getUser()).toBeNull();
    expect(auth.getUserType()).toBeNull();
  });

  it('propagates non-authentication HTTP errors without clearing the session', () => {
    tokens.setToken('opaque-token');
    let status: number | undefined;

    http.get(apiUrl('getUserDetails.php')).subscribe({
      error: (error: { status: number }) => {
        status = error.status;
      },
    });
    controller.expectOne(apiUrl('getUserDetails.php')).flush(
      { error: 'Unavailable' },
      { status: 503, statusText: 'Service Unavailable' },
    );

    expect(status).toBe(503);
    expect(tokens.getToken()).toBe('opaque-token');
  });
});
