import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { apiUrl } from '../core/http/api-url';
import { AuthService } from '../features/auth/application/auth-service';
import { authTokenInterceptor } from '../core/http/auth-token.interceptor';
import { AuthTokenService } from '../features/auth/application/auth-token.service';
import { authGuard } from './auth.guard';

@Component({ standalone: true, template: '' })
class GuardTestPage {}

describe('authGuard', () => {
  let auth: AuthService;
  let http: HttpTestingController;
  let router: Router;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authTokenInterceptor])),
        provideHttpClientTesting(),
        provideRouter([
          { path: 'admin', component: GuardTestPage, canActivate: [authGuard], data: { roles: [3] } },
          { path: 'manager-home', component: GuardTestPage, canActivate: [authGuard], data: { roles: [2] } },
          { path: 'menubar', component: GuardTestPage },
          { path: 'login', component: GuardTestPage },
        ]),
      ],
    }).compileComponents();
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => http.verify());

  it('allows the matching role and redirects a manager away from administrator routes', async () => {
    auth.login({ username: 'ada', password: 'secret' }).subscribe();
    http.expectOne(apiUrl('login.php')).flush({
      username: 'ada',
      firstname: 'Ada',
      lastname: 'Lovelace',
      email: 'ada@example.test',
      type: 2,
      organizationID: 8,
      accepted: 1,
      accessToken: 'opaque-token',
    });

    await router.navigateByUrl('/admin');
    expect(router.url).toBe('/menubar');

    await router.navigateByUrl('/manager-home');
    expect(router.url).toBe('/manager-home');
  });

  it('redirects an authenticated session with no role to login for restricted routes', async () => {
    TestBed.inject(AuthTokenService).setToken('opaque-token');
    auth.setUser('ada');

    await router.navigateByUrl('/manager-home');

    expect(router.url).toBe('/login');
  });
});
