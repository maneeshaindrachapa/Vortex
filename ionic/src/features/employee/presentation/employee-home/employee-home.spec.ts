import { TestBed } from '@angular/core/testing';
import { provideIonicAngular } from '@ionic/angular';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { Ballot } from '@shared/types/api-types';
import { AuthService } from '../../auth/application/auth-service/auth-service';
import { BallotService } from '../../ballot/application/ballot-service/ballot-service';
import { EmployeeHomePage } from './employee-home';

describe('EmployeeHomePage', () => {
  const auth = {
    getUser: vi.fn(),
    getEmployeeVotingBallots: vi.fn(),
    logout: vi.fn(),
  };
  const ballots: Ballot[] = [
    {
      votingBallotID: 21,
      organizationID: 8,
      votingBallotName: 'Open ballot',
      votingBallotDescription: 'Select an option',
      startDate: '2000-01-01',
      startTime: '00:00:00',
      endDate: '2999-01-01',
      endTime: '00:00:00',
      image: '',
      noOfOptions: 2,
    },
    {
      votingBallotID: 22,
      organizationID: 8,
      votingBallotName: 'Closed ballot',
      votingBallotDescription: 'Voting has ended',
      startDate: '2000-01-01',
      startTime: '00:00:00',
      endDate: '2000-02-01',
      endTime: '00:00:00',
      image: '',
      noOfOptions: 2,
    },
  ];
  const ballotService = {
    sendMail: vi.fn(),
    checkSecurity: vi.fn(),
  };

  beforeEach(async () => {
    auth.getUser.mockReset().mockReturnValue('ada');
    auth.getEmployeeVotingBallots.mockReset().mockReturnValue(of(ballots));
    auth.logout.mockReset().mockReturnValue(of(true));
    ballotService.sendMail.mockReset().mockReturnValue(of('1'));
    ballotService.checkSecurity.mockReset().mockReturnValue(of(true));

    await TestBed.configureTestingModule({
      imports: [EmployeeHomePage],
      providers: [
        provideIonicAngular(),
        provideRouter([]),
        { provide: AuthService, useValue: auth },
        { provide: BallotService, useValue: ballotService },
      ],
    }).compileComponents();
  });

  afterEach(() => vi.restoreAllMocks());

  it('loads the signed-in employee ballots and marks voting availability', () => {
    const fixture = TestBed.createComponent(EmployeeHomePage);
    fixture.detectChanges();
    const page = fixture.componentInstance;

    expect(auth.getEmployeeVotingBallots).toHaveBeenCalledWith('ada');
    expect(page.items[0].vote).toBe(true);
    expect(page.items[1].vote).toBe(false);
  });

  it('provides stable empty and failure states', () => {
    auth.getEmployeeVotingBallots.mockReturnValueOnce(of([]));
    const emptyFixture = TestBed.createComponent(EmployeeHomePage);
    emptyFixture.detectChanges();
    expect(emptyFixture.componentInstance.items).toEqual([]);

    auth.getEmployeeVotingBallots.mockReturnValueOnce(throwError(() => new Error('offline')));
    const failedFixture = TestBed.createComponent(EmployeeHomePage);
    failedFixture.detectChanges();
    expect(failedFixture.componentInstance.errorMessage).toContain('Unable');
    expect(failedFixture.componentInstance.isLoading).toBe(false);
  });

  it('navigates to voting with the selected ballot ID', () => {
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(EmployeeHomePage);
    fixture.detectChanges();
    const page = fixture.componentInstance;

    page.vote(21);

    expect(navigate).toHaveBeenCalledWith('/voting', { state: { ballotId: 21 } });
  });

  it('sends result keys and navigates only after the server verifies them', () => {
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(EmployeeHomePage);
    fixture.detectChanges();
    const page = fixture.componentInstance;
    page.resultBallotId = 22;
    page.securityForm.setValue({ publicSecurityKey: 'public', privateSecurityKey: 'private' });

    page.sendKeys(22);
    expect(ballotService.sendMail).toHaveBeenCalledWith(22);
    page.verifyResults();

    expect(ballotService.checkSecurity).toHaveBeenCalledWith(22, 'public', 'private');
    expect(navigate).toHaveBeenCalledWith('/results', { state: { ballotId: 22 } });
  });

  it('does not navigate on invalid security keys and reports request errors', () => {
    const fixture = TestBed.createComponent(EmployeeHomePage);
    fixture.detectChanges();
    const page = fixture.componentInstance;
    page.resultBallotId = 22;
    page.securityForm.setValue({ publicSecurityKey: 'invalid-public', privateSecurityKey: 'invalid-private' });
    ballotService.checkSecurity.mockReturnValueOnce(of(false));

    page.verifyResults();

    expect(page.errorMessage).toContain('invalid');

    ballotService.sendMail.mockReturnValueOnce(throwError(() => new Error('offline')));
    page.sendKeys(22);
    expect(page.errorMessage).toContain('Unable');
    expect(page.isLoading).toBe(false);
  });
});
