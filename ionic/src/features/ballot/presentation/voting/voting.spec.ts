import { HttpErrorResponse } from '@angular/common/http';
import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { provideIonicAngular } from '@ionic/angular';
import { provideRouter } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { Ballot } from '@shared/types/api-types';
import { AuthService } from '../../auth/application/auth-service/auth-service';
import { BallotService } from '../../ballot/application/ballot-service/ballot-service';
import { VotingPage } from './voting';

describe('VotingPage', () => {
  const auth = {
    getUser: vi.fn(() => 'employee-1'),
    getEmployeeVotingBallots: vi.fn(),
  };
  const ballotApi = {
    getVotingOptions: vi.fn(),
    employeeAddVote: vi.fn(),
  };
  const openBallot: Ballot = {
    votingBallotID: 12,
    organizationID: 8,
    votingBallotName: 'Board election',
    votingBallotDescription: 'Choose a chair',
    startDate: '2035-01-01',
    startTime: '10:00:00',
    endDate: '2035-01-01',
    endTime: '11:00:00',
    image: '',
    noOfOptions: 2,
  };
  let location: Location;
  let navigationState: unknown;

  beforeEach(async () => {
    auth.getUser.mockReset().mockReturnValue('employee-1');
    auth.getEmployeeVotingBallots.mockReset().mockReturnValue(of([openBallot]));
    ballotApi.getVotingOptions.mockReset().mockReturnValue(of([
      { votingoptionID: 21, votingBallotID: 12, votingoptionName: 'Candidate One' },
      { votingoptionID: 22, votingBallotID: 12, votingoptionName: 'Candidate Two' },
    ]));
    ballotApi.employeeAddVote.mockReset().mockReturnValue(of(true));
    await TestBed.configureTestingModule({
      imports: [VotingPage],
      providers: [
        provideIonicAngular(),
        provideRouter([]),
        { provide: AuthService, useValue: auth },
        { provide: BallotService, useValue: ballotApi },
      ],
    }).compileComponents();
    location = TestBed.inject(Location);
    navigationState = { ballotId: 12 };
    vi.spyOn(location, 'getState').mockImplementation(() => navigationState);
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2035-01-01T10:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('allows voting at the UTC start boundary but rejects the closed boundary', () => {
    const openFixture = TestBed.createComponent(VotingPage);
    openFixture.detectChanges();
    expect(ballotApi.getVotingOptions).toHaveBeenCalledWith(12);
    expect(openFixture.componentInstance.votingOptions).toHaveLength(2);

    ballotApi.getVotingOptions.mockClear();
    auth.getEmployeeVotingBallots.mockReturnValueOnce(of([{
      ...openBallot,
      endTime: '10:00:00',
    }]));
    const closedFixture = TestBed.createComponent(VotingPage);
    closedFixture.detectChanges();
    expect(ballotApi.getVotingOptions).not.toHaveBeenCalled();
    expect(closedFixture.componentInstance.errorMessage).toContain('closed');
  });

  it('rejects future, unassigned, and invalid navigation ballots before loading options', () => {
    auth.getEmployeeVotingBallots.mockReturnValueOnce(of([{
      ...openBallot,
      startTime: '10:01:00',
    }]));
    const futureFixture = TestBed.createComponent(VotingPage);
    futureFixture.detectChanges();
    expect(ballotApi.getVotingOptions).not.toHaveBeenCalled();
    expect(futureFixture.componentInstance.errorMessage).toContain('not yet open');

    auth.getEmployeeVotingBallots.mockReturnValueOnce(of([]));
    const unassignedFixture = TestBed.createComponent(VotingPage);
    unassignedFixture.detectChanges();
    expect(ballotApi.getVotingOptions).not.toHaveBeenCalled();
    expect(unassignedFixture.componentInstance.errorMessage).toContain('not authorized');

    navigationState = { ballotId: 0 };
    const invalidFixture = TestBed.createComponent(VotingPage);
    invalidFixture.detectChanges();
    expect(auth.getEmployeeVotingBallots).toHaveBeenCalledTimes(2);
    expect(invalidFixture.componentInstance.errorMessage).toContain('valid ballot');
  });

  it('rejects a denied vote without reporting success', () => {
    ballotApi.employeeAddVote.mockReturnValueOnce(
      throwError(() => new HttpErrorResponse({ status: 403, statusText: 'Forbidden' })),
    );
    const fixture = TestBed.createComponent(VotingPage);
    fixture.detectChanges();
    const page = fixture.componentInstance;
    page.voteForm.controls.votingOptionId.setValue(21);

    page.submitVote();
    expect(page.errorMessage).toContain('not authorized');
    expect(page.successMessage).toBe('');
    expect(page.isSubmitting).toBe(false);
    expect(ballotApi.employeeAddVote).toHaveBeenCalledTimes(1);
  });

  it('allows retry after a transient vote submission failure', () => {
    ballotApi.employeeAddVote
      .mockReturnValueOnce(throwError(() => new Error('offline')))
      .mockReturnValueOnce(of(true));
    const fixture = TestBed.createComponent(VotingPage);
    fixture.detectChanges();
    const page = fixture.componentInstance;
    page.voteForm.controls.votingOptionId.setValue(21);

    page.submitVote();
    expect(page.errorMessage).toContain('Unable');

    page.submitVote();
    expect(ballotApi.employeeAddVote).toHaveBeenCalledTimes(2);
    expect(page.successMessage).toContain('vote was saved');
  });

  it('blocks submission if UTC closing passes after the ballot was loaded', () => {
    const fixture = TestBed.createComponent(VotingPage);
    fixture.detectChanges();
    const page = fixture.componentInstance;
    page.voteForm.controls.votingOptionId.setValue(21);

    vi.setSystemTime(new Date('2035-01-01T11:00:00Z'));
    page.submitVote();

    expect(ballotApi.employeeAddVote).not.toHaveBeenCalled();
    expect(page.errorMessage).toContain('no longer accepting');
  });

  it('prevents concurrent duplicate submissions but allows replacement after success', () => {
    const pending = new Subject<boolean>();
    ballotApi.employeeAddVote.mockReturnValue(pending);
    const fixture = TestBed.createComponent(VotingPage);
    fixture.detectChanges();
    const page = fixture.componentInstance;
    page.voteForm.controls.votingOptionId.setValue(21);

    page.submitVote();
    page.submitVote();
    expect(ballotApi.employeeAddVote).toHaveBeenCalledTimes(1);
    pending.next(true);
    pending.complete();

    page.voteForm.controls.votingOptionId.setValue(22);
    page.submitVote();
    expect(ballotApi.employeeAddVote).toHaveBeenLastCalledWith(12, 22);
  });
});
