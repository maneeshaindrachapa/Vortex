import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { authTokenInterceptor } from '../../../core/http/auth-token.interceptor';
import { AuthTokenService } from '../../auth/application/auth-token.service';
import { apiUrl } from '../../../core/http/api-url';
import { EmployeeAddBallotService } from './employee-add-ballot';

describe('EmployeeAddBallotService', () => {
  let service: EmployeeAddBallotService;
  let http: HttpTestingController;
  let tokens: AuthTokenService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authTokenInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
        EmployeeAddBallotService,
        AuthTokenService,
      ],
    }).compileComponents();

    service = TestBed.inject(EmployeeAddBallotService);
    http = TestBed.inject(HttpTestingController);
    tokens = TestBed.inject(AuthTokenService);
  });

  afterEach(() => http.verify());

  it('preserves the voter management endpoint paths and request payloads', () => {
    tokens.setToken('manager-token');
    const cases: {
      url: string;
      body: unknown;
      run: () => void;
      response: object | string | number | boolean | null;
    }[] = [
      {
        url: 'AddUsersToVotingBallot/getUsers.php',
        body: { organizationID: 8, ballotID: 12 },
        run: () => service.getUsers(8, 12).subscribe(),
        response: [],
      },
      {
        url: 'AddUsersToVotingBallot/addUsers.php',
        body: { username: 'grace', ballotID: 12 },
        run: () => service.addUserToBallot('grace', 12).subscribe(),
        response: '0',
      },
      {
        url: 'AddUsersToVotingBallot/removeVoters.php',
        body: { username: 'grace', organizationID: 8, ballotID: 12 },
        run: () => service.removeUserFromBallot('grace', 8, 12).subscribe(),
        response: true,
      },
      {
        url: 'AddUsersToVotingBallot/getVoters.php',
        body: { organizationID: 8, ballotID: 12 },
        run: () => service.getVoters(8, 12).subscribe(),
        response: [],
      },
    ];

    for (const testCase of cases) {
      testCase.run();
      const request = http.expectOne(apiUrl(testCase.url));
      expect(request.request.method).toBe('POST');
      expect(request.request.body).toEqual(testCase.body);
      expect(request.request.headers.get('Authorization')).toBe('Bearer manager-token');
      request.flush(testCase.response);
    }
  });
});
