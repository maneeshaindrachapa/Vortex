import { HttpErrorResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from './auth-service';
import { authTokenInterceptor } from '../../../core/http/auth-token.interceptor';
import { AuthTokenService } from './auth-token.service';
import { apiUrl } from '../../../core/http/api-url';

describe('AuthService', () => {
  let service: AuthService;
  let http: HttpTestingController;
  let tokens: AuthTokenService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authTokenInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
        AuthService,
        AuthTokenService,
      ],
    }).compileComponents();

    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
    tokens = TestBed.inject(AuthTokenService);
  });

  afterEach(() => http.verify());

  it('posts login credentials publicly and keeps only the returned token in memory', () => {
    const response = {
      username: 'ada',
      firstname: 'Ada',
      lastname: 'Lovelace',
      email: 'ada@example.test',
      type: 2,
      organizationID: 8,
      accepted: 1,
      accessToken: 'opaque-token',
    };
    let result: unknown;

    service.login({ username: 'ada', password: 'secret' }).subscribe((value) => {
      result = value;
    });

    const request = http.expectOne(apiUrl('login.php'));
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ username: 'ada', password: 'secret' });
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush(response);

    expect(result).toEqual(response);
    expect(tokens.getToken()).toBe('opaque-token');
    expect(service.getUser()).toBe('ada');
  });

  it('does not store a token when login is rejected', () => {
    let result: unknown;

    service.login({ username: 'ada', password: 'wrong' }).subscribe((value) => {
      result = value;
    });

    http.expectOne(apiUrl('login.php')).flush('-2');

    expect(result).toBe('-2');
    expect(tokens.getToken()).toBeNull();
    expect(service.getUser()).toBeNull();
  });

  it('keeps the authenticated role in memory and clears it on logout', () => {
    service.login({ username: 'ada', password: 'secret' }).subscribe();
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

    expect(service.getUserType()).toBe(2);

    service.logout().subscribe();
    http.expectOne(apiUrl('logout.php')).flush(true);

    expect(service.getUserType()).toBeNull();
  });

  it('rejects malformed login objects without installing a token', () => {
    let actualError: unknown;

    service.login({ username: 'ada', password: 'secret' }).subscribe({
      error: (error: unknown) => {
        actualError = error;
      },
    .compileComponents();
  });

    http.expectOne(apiUrl('login.php')).flush({
      username: 'ada',
      accessToken: 'opaque-token',
    .compileComponents();
  });

    expect(actualError).toBeInstanceOf(Error);
    expect(tokens.getToken()).toBeNull();
    expect(service.getUser()).toBeNull();
  });

  it('preserves public registration and organization request contracts', () => {
    const registration = {
      username: 'ada',
      firstname: 'Ada',
      lastname: 'Lovelace',
      password: 'secret',
      email: 'ada@example.test',
      organizationID: 8,
    };
    service.register(registration).subscribe();
    const userRegistration = http.expectOne(apiUrl('signup.php'));
    expect(userRegistration.request.method).toBe('POST');
    expect(userRegistration.request.body).toEqual(registration);
    expect(userRegistration.request.headers.has('Authorization')).toBe(false);
    userRegistration.flush('4');

    service.registerCompany({
      ...registration,
      companyRegNo: 'R-8',
      companyName: 'Example Org',
      address: '8 Example Street',
    }).subscribe();
    const companyRegistration = http.expectOne(apiUrl('registerCompany.php'));
    expect(companyRegistration.request.body).toEqual({
      username: 'ada',
      firstname: 'Ada',
      lastname: 'Lovelace',
      password: 'secret',
      email: 'ada@example.test',
      organizationRegNo: 'R-8',
      organizationName: 'Example Org',
      organizationAddress: '8 Example Street',
    });
    expect(companyRegistration.request.headers.has('Authorization')).toBe(false);
    companyRegistration.flush('7');

    service.loadOrganizations().subscribe();
    const organizations = http.expectOne(apiUrl('organizationsLog.php'));
    expect(organizations.request.method).toBe('GET');
    expect(organizations.request.headers.has('Authorization')).toBe(false);
    organizations.flush([]);
  });

  it('uses the verified endpoint paths and request bodies for protected account operations', () => {
    service.setUser('ada');
    const profile = { firstname: 'Ada', lastname: 'Lovelace', email: 'ada@example.test' };
    const passwordDetails = { currentPassword: 'old-secret', newPassword: 'new-secret' };
    const cases: {
      url: string;
      body: unknown;
      run: () => void;
    }[] = [
      { url: 'getVotingBallots.php', body: { username: 'ada' }, run: () => service.getVotingBallots().subscribe() },
      {
        url: 'EmployeeVotings/getEmployeeVotingBallots.php',
        body: { username: 'grace' },
        run: () => service.getEmployeeVotingBallots('grace').subscribe(),
      },
      { url: 'getUserDetails.php', body: { username: 'ada' }, run: () => service.getUserDetails('ada').subscribe() },
      {
        url: 'editProfile.php',
        body: { username: 'ada', userDetails: profile },
        run: () => service.editProfile('ada', profile).subscribe(),
      },
      {
        url: 'changePassword.php',
        body: { username: 'ada', passwordDetails },
        run: () => service.changePassword('ada', passwordDetails).subscribe(),
      },
      { url: 'getRequestNo.php', body: { username: 'ada' }, run: () => service.getRequestNo('ada').subscribe() },
      {
        url: 'getUnacceptedUsers.php',
        body: { username: 'ada' },
        run: () => service.getUnacceptedUsers('ada').subscribe(),
      },
      { url: 'acceptUser.php', body: { username: 'grace' }, run: () => service.acceptUser('grace').subscribe() },
      {
        url: 'getUnacceptedOrganizations.php',
        body: null,
        run: () => service.getUnacceptedOrganizations().subscribe(),
      },
      {
        url: 'acceptOrganization.php',
        body: { oraganizationID: 8 },
        run: () => service.acceptOrganization(8).subscribe(),
      },
    ];

    for (const testCase of cases) {
      testCase.run();
      const request = http.expectOne(apiUrl(testCase.url));
      expect(request.request.method).toBe(testCase.url === 'getUnacceptedOrganizations.php' ? 'GET' : 'POST');
      if (testCase.body !== null) {
        expect(request.request.body).toEqual(testCase.body);
      }
      request.flush([]);
    }
  });

  it('clears the in-memory session after calling the protected logout endpoint', () => {
    tokens.setToken('opaque-token');
    service.setUser('ada');
    let completed = false;

    service.logout().subscribe(() => {
      completed = true;
    });

    const request = http.expectOne(apiUrl('logout.php'));
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({});
    expect(request.request.headers.get('Authorization')).toBe('Bearer opaque-token');
    request.flush(true);

    expect(completed).toBe(true);
    expect(tokens.getToken()).toBeNull();
    expect(service.getUser()).toBeNull();
  });

  it('propagates server errors instead of converting them into successful data', () => {
    let actualError: HttpErrorResponse | undefined;

    service.getUserDetails('ada').subscribe({
      error: (error: HttpErrorResponse) => {
        actualError = error;
      },
    });

    http.expectOne(apiUrl('getUserDetails.php')).flush(
      { error: 'Unavailable' },
      { status: 500, statusText: 'Server Error' },
    );

    expect(actualError?.status).toBe(500);
  });
});
