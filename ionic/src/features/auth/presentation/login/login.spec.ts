import { TestBed } from '@angular/core/testing';
import { provideIonicAngular } from '@ionic/angular';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthService } from '../../auth/application/auth-service/auth-service';
import { LoginPage } from './login';

describe('LoginPage', () => {
  const auth = { login: vi.fn() };

  beforeEach(async () => {
    auth.login.mockReset();
    auth.login.mockReturnValue(of({
      username: 'ada',
      firstname: 'Ada',
      lastname: 'Lovelace',
      email: 'ada@example.test',
      type: 2,
      organizationID: 8,
      accepted: 1,
      accessToken: 'opaque-token',
    }));

    await TestBed.configureTestingModule({
      imports: [LoginPage],
      providers: [
        provideIonicAngular(),
        provideRouter([]),
        { provide: AuthService, useValue: auth },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it('does not call login when required credentials are invalid', () => {
    const page = TestBed.createComponent(LoginPage).componentInstance;

    page.submit();

    expect(auth.login).not.toHaveBeenCalled();
    expect(page.isLoading).toBe(false);
  });

  it('routes managers after successful login without persisting credentials', () => {
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const page = TestBed.createComponent(LoginPage).componentInstance;
    page.form.setValue({ username: 'ada', password: 'secret' });

    page.submit();

    expect(auth.login).toHaveBeenCalledWith({ username: 'ada', password: 'secret' });
    expect(navigate).toHaveBeenCalledWith('/menubar');
    expect(page.isLoading).toBe(false);
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });

  it('routes employee and administrator accounts to their own home pages', () => {
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const page = TestBed.createComponent(LoginPage).componentInstance;
    page.form.setValue({ username: 'ada', password: 'secret' });

    auth.login.mockReturnValueOnce(of({
      username: 'ada',
      firstname: 'Ada',
      lastname: 'Lovelace',
      email: 'ada@example.test',
      type: 1,
      organizationID: 8,
      accepted: 1,
      accessToken: 'employee-token',
    }));
    page.submit();
    expect(navigate).toHaveBeenLastCalledWith('/employee-home');

    page.form.controls.password.setValue('secret');
    auth.login.mockReturnValueOnce(of({
      username: 'admin',
      firstname: 'Admin',
      lastname: 'User',
      email: 'admin@example.test',
      type: 3,
      organizationID: null,
      accepted: 1,
      accessToken: 'admin-token',
    }));
    page.submit();
    expect(navigate).toHaveBeenLastCalledWith('/admin');
  });

  it('shows rejected-login and network errors and clears loading state', () => {
    const page = TestBed.createComponent(LoginPage).componentInstance;
    page.form.setValue({ username: 'ada', password: 'wrong' });
    auth.login.mockReturnValueOnce(of('-2'));

    page.submit();

    expect(page.errorMessage).toContain('credentials');
    expect(page.isLoading).toBe(false);

    auth.login.mockReturnValueOnce(throwError(() => new Error('offline')));
    page.submit();

    expect(page.errorMessage).toContain('connect');
    expect(page.isLoading).toBe(false);
  });
});
