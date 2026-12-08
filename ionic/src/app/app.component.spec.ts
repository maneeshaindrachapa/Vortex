import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { vi, describe, it, beforeEach, afterEach, expect } from 'vitest';
import { provideIonicAngular } from '@ionic/angular';
import { provideRouter, Router } from '@angular/router';
import { apiUrl } from '../providers/api-url';
import { AuthService } from '@features/auth/application/auth-service';
import { authTokenInterceptor } from '@features/auth/application/auth-token.service';
import { AuthTokenService } from '@features/auth/application/auth-token.service';
import { AppComponent } from './app.component';
import { routes } from './app.routes';
import { PlatformLifecycleService } from './platform-lifecycle.service';

describe('AppComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideIonicAngular(),
        provideHttpClient(withInterceptors([authTokenInterceptor])),
        provideHttpClientTesting(),
        provideRouter(routes),
      ],
    }).compileComponents();
  });

  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    vi.restoreAllMocks();
  });

  it('shows the login screen when the app opens at its root route', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    const router = TestBed.inject(Router);
    fixture.detectChanges();

    await router.navigateByUrl('/');
    await fixture.whenStable();
    fixture.detectChanges();

    expect(router.url).toBe('/login');
    expect(fixture.nativeElement.textContent).toContain('Login');
  });

  it('routes unauthenticated visits to protected pages back to login', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    const router = TestBed.inject(Router);
    fixture.detectChanges();

    await router.navigateByUrl('/manager-home');

    expect(router.url).toBe('/login');
  });

  it('rejects a token-only session without an in-memory role for restricted routes', async () => {
    TestBed.inject(AuthTokenService).setToken('opaque-token');
    const fixture = TestBed.createComponent(AppComponent);
    const router = TestBed.inject(Router);
    fixture.detectChanges();

    await router.navigateByUrl('/manager-home');

    expect(router.url).toBe('/login');
  });

  it('loads the authorized manager page using the role returned at login', async () => {
    const auth = TestBed.inject(AuthService);
    const http = TestBed.inject(HttpTestingController);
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

    const fixture = TestBed.createComponent(AppComponent);
    const router = TestBed.inject(Router);
    fixture.detectChanges();

    await router.navigateByUrl('/manager-home');
    const ballots = http.expectOne(apiUrl('getVotingBallots.php'));
    expect(ballots.request.headers.get('Authorization')).toBe('Bearer opaque-token');
    ballots.flush([]);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(router.url).toBe('/manager-home');
    expect(fixture.nativeElement.textContent).toContain('Manager | Home');
  });

  it('initializes platform lifecycle handling when the app starts', () => {
    const lifecycle = TestBed.inject(PlatformLifecycleService);
    const initialize = vi.spyOn(lifecycle, 'initialize').mockResolvedValue(undefined);

    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    expect(initialize).toHaveBeenCalledOnce();
  });
});
