import { Location } from '@angular/common';
import { TestBed, describe, it, beforeEach, afterEach, expect } from '@angular/core/testing';
import { vi } from 'vitest';
import { provideIonicAngular } from '@ionic/angular';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { PasswordRecoveryService } from '@features/auth/application/forget-password';
import { PasswordChangePage } from './password-change';

describe('PasswordChangePage', () => {
  const recovery = {
    checkCode: vi.fn(),
    changePassword: vi.fn(),
  };

  beforeEach(async () => {
    recovery.checkCode.mockReturnValue(of('0'));
    recovery.changePassword.mockReturnValue(of(true));

    await TestBed.configureTestingModule({
      imports: [PasswordChangePage],
      providers: [
        provideIonicAngular(),
        provideRouter([]),
        { provide: PasswordRecoveryService, useValue: recovery },
      ],
    }).compileComponents();

    vi.spyOn(TestBed.inject(Location), 'getState').mockReturnValue({
      email: 'ada@example.test',
    });
  });

  afterEach(() => vi.restoreAllMocks());

  it('does not verify a malformed code', () => {
    const page = TestBed.createComponent(PasswordChangePage).componentInstance;

    page.verifyCode();

    expect(recovery.checkCode).not.toHaveBeenCalled();
    expect(page.isLoading).toBe(false);
  });

  it('accepts a valid code and enables password reset', () => {
    const page = TestBed.createComponent(PasswordChangePage).componentInstance;
    page.codeForm.setValue({ code: '001234' });

    page.verifyCode();

    expect(recovery.checkCode).toHaveBeenCalledWith('ada@example.test', '001234');
    expect(page.codeVerified).toBe(true);
    expect(page.isLoading).toBe(false);
  });

  it('submits the verified code with the new password and returns to login', () => {
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const page = TestBed.createComponent(PasswordChangePage).componentInstance;
    page.codeVerified = true;
    page.codeForm.setValue({ code: '001234' });
    page.passwordForm.setValue({ password: 'newsecret123' });

    page.changePassword();

    expect(recovery.changePassword).toHaveBeenCalledWith(
      'ada@example.test',
      '001234',
      'newsecret123',
    );
    expect(navigate).toHaveBeenCalledWith('/login');
    expect(page.isLoading).toBe(false);
  });

  it('shows network errors and clears loading state during code verification', () => {
    recovery.checkCode.mockReturnValue(throwError(() => new Error('offline')));
    const page = TestBed.createComponent(PasswordChangePage).componentInstance;
    page.codeForm.setValue({ code: '123456' });

    page.verifyCode();

    expect(page.errorMessage).toContain('Unable');
    expect(page.isLoading).toBe(false);
  });
});
