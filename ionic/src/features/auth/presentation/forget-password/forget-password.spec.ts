import { TestBed } from '@angular/core/testing';
import { provideIonicAngular } from '@ionic/angular';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { of, throwError } from 'rxjs';
import { PasswordRecoveryService } from '../../application/forget-password';
import { ForgetPasswordPage } from './forget-password';

describe('ForgetPasswordPage', () => {
  const recovery = { sendEmail: vi.fn() };

  beforeEach(async () => {
    recovery.sendEmail.mockReturnValue(of('0'));

    await TestBed.configureTestingModule({
      imports: [ForgetPasswordPage],
      providers: [
        provideIonicAngular(),
        provideRouter([]),
        { provide: PasswordRecoveryService, useValue: recovery },
      ],
    }).compileComponents();
  });

  afterEach(() => vi.restoreAllMocks());

  it('requires a valid email before requesting a recovery code', () => {
    const page = TestBed.createComponent(ForgetPasswordPage).componentInstance;

    page.sendEmail();

    expect(recovery.sendEmail).not.toHaveBeenCalled();
    expect(page.isLoading).toBe(false);
  });

  it('navigates to code verification after a reset email is accepted', () => {
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const page = TestBed.createComponent(ForgetPasswordPage).componentInstance;
    page.form.setValue({ email: 'ada@example.test' });

    page.sendEmail();

    expect(recovery.sendEmail).toHaveBeenCalledWith('ada@example.test');
    expect(navigate).toHaveBeenCalledWith('/password-change', {
      state: { email: 'ada@example.test' },
    });
    expect(page.isLoading).toBe(false);
  });

  it('shows service and network errors and clears the loading state', () => {
    const page = TestBed.createComponent(ForgetPasswordPage).componentInstance;
    page.form.setValue({ email: 'ada@example.test' });
    recovery.sendEmail.mockReturnValueOnce(of('-1'));

    page.sendEmail();

    expect(page.errorMessage).toContain('could not');
    expect(page.isLoading).toBe(false);

    recovery.sendEmail.mockReturnValueOnce(throwError(() => new Error('offline')));
    page.sendEmail();

    expect(page.errorMessage).toContain('Unable');
    expect(page.isLoading).toBe(false);
  });
});
