import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../auth/application/auth-service';
import { authTokenInterceptor } from '../../../core/http/auth-token.interceptor';
import { AuthTokenService } from '../../auth/application/auth-token.service';
import { apiUrl } from '../../../core/http/api-url';
import { BallotService } from './ballot-service';

describe('BallotService', () => {
  let service: BallotService;
  let auth: AuthService;
  let tokens: AuthTokenService;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authTokenInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
        BallotService,
        AuthService,
        AuthTokenService,
      ],
    }).compileComponents();

    service = TestBed.inject(BallotService);
    auth = TestBed.inject(AuthService);
    tokens = TestBed.inject(AuthTokenService);
    http = TestBed.inject(HttpTestingController);
    auth.setUser('ada');
    tokens.setToken('opaque-token');
  });

  afterEach(() => http.verify());

  it('preserves ballot endpoint paths and JSON payloads', () => {
    const ballot = {
      ballotName: 'Board election',
      ballotDescription: 'Choose a chair',
      startDate: '2026-12-07',
      startTime: '09:00:00',
      holdingHours: 2,
      url: '',
    };
    const cases: {
      url: string;
      body: unknown;
      run: () => void;
      response: object | string | number | boolean | null;
    }[] = [
      {
        url: 'EmployeeVotings/getVotingOptions.php',
        body: { votingballotID: 12 },
        run: () => service.getVotingOptions(12).subscribe(),
        response: [],
      },
      {
        url: 'EmployeeVotings/getResults.php',
        body: {
          votingballotID: 12,
          votingoptionIDs: [{ votingoptionID: 21 }, { votingoptionID: 22 }],
        },
        run: () => service.getResults(12, [21, 22]).subscribe(),
        response: [3, 5],
      },
      {
        url: 'EmployeeVotings/AddEmployeeVote.php',
        body: { votingBallotID: 12, username: 'ada', votingoptionID: 21 },
        run: () => service.employeeAddVote(12, 21).subscribe(),
        response: true,
      },
      {
        url: 'createBallot.php',
        body: {
          username: 'ada',
          ballotName: ballot.ballotName,
          ballotDescription: ballot.ballotDescription,
          startDate: ballot.startDate,
          startTime: ballot.startTime,
          holdingHours: ballot.holdingHours,
          url: ballot.url,
          noOfOptions: 2,
          ballotOptionsContainer: ['Option A', 'Option B'],
        },
        run: () => service.createVotingBallot(ballot, 2, ['Option A', 'Option B']).subscribe(),
        response: true,
      },
      {
        url: 'checkSec.php',
        body: {
          votingballotID: 12,
          publicSecurityKey: 'public-key',
          privateSecurityKey: 'private-key',
          username: 'ada',
        },
        run: () => service.checkSecurity(12, 'public-key', 'private-key').subscribe(),
        response: true,
      },
      {
        url: 'sendMail.php',
        body: { votingBallotID: 12, username: 'ada' },
        run: () => service.sendMail(12).subscribe(),
        response: true,
      },
      {
        url: 'removeBallot.php',
        body: { votingBallotID: 12 },
        run: () => service.removeBallot(12).subscribe(),
        response: true,
      },
    ];

    for (const testCase of cases) {
      testCase.run();
      const request = http.expectOne(apiUrl(testCase.url));
      expect(request.request.method).toBe('POST');
      expect(request.request.body).toEqual(testCase.body);
      request.flush(testCase.response);
    }
  });

  it('rejects username-dependent operations before login instead of sending an empty username', () => {
    auth.setUser(null);

    expect(() => service.employeeAddVote(12, 21)).toThrowError('No authenticated user');
    http.expectNone(apiUrl('EmployeeVotings/AddEmployeeVote.php'));
  });

  it('attaches the in-memory bearer token to vote requests', () => {
    service.employeeAddVote(12, 21).subscribe();

    const request = http.expectOne(apiUrl('EmployeeVotings/AddEmployeeVote.php'));
    expect(request.request.headers.get('Authorization')).toBe('Bearer opaque-token');
    request.flush(true);
  });
});
