import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable } from 'rxjs';
import { authTokenInterceptor } from '../../../core/http/auth-token.interceptor';
import { apiUrl } from '../../../core/http/api-url';
import { PasswordRecoveryService } from './forget-password';

describe('PasswordRecoveryService', () => {
  let service: PasswordRecoveryService;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authTokenInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
        PasswordRecoveryService,
      ],
    }).compileComponents();

    service = TestBed.inject(PasswordRecoveryService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('keeps password recovery requests public and includes the verified code when resetting', () => {
    let requestStatus: string | undefined;
    const resetRequest: Observable<string> = service.sendEmail('ada@example.test');
    resetRequest.subscribe((status) => {
      requestStatus = status;
    });
    const send = http.expectOne(apiUrl('forgetpassword/forgetpassword.php'));
    expect(send.request.method).toBe('POST');
    expect(send.request.body).toEqual({ email: 'ada@example.test' });
    expect(send.request.headers.has('Authorization')).toBe(false);
    send.flush('0');
    expect(requestStatus).toBe('0');

    service.checkCode('ada@example.test', '123456').subscribe();
    const verify = http.expectOne(apiUrl('forgetpassword/checkCode.php'));
    expect(verify.request.body).toEqual({ email: 'ada@example.test', code: '123456' });
    expect(verify.request.headers.has('Authorization')).toBe(false);
    verify.flush('0');

    service.changePassword('ada@example.test', '123456', 'new-secret').subscribe();
    const change = http.expectOne(apiUrl('forgetpassword/changePassword.php'));
    expect(change.request.body).toEqual({
      email: 'ada@example.test',
      code: '123456',
      password: 'new-secret',
    });
    expect(change.request.headers.has('Authorization')).toBe(false);
    change.flush(true);
  });

  it('propagates password recovery HTTP errors', () => {
    let status: number | undefined;

    service.sendEmail('ada@example.test').subscribe({
      error: (error: { status: number }) => {
        status = error.status;
      },
    });
    http.expectOne(apiUrl('forgetpassword/forgetpassword.php')).flush(
      { error: 'Unavailable' },
      { status: 503, statusText: 'Service Unavailable' },
    );

    expect(status).toBe(503);
  });
});
