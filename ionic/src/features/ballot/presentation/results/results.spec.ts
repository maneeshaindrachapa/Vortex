import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { provideIonicAngular } from '@ionic/angular';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { Ballot } from '@shared/types/api-types';
import { AuthService } from '../../auth/application/auth-service/auth-service';
import { BallotService } from '../../ballot/application/ballot-service/ballot-service';
import { ResultsPage } from './results';

const chartSpy = vi.hoisted(() => ({ create: vi.fn(), destroy: vi.fn() }));
vi.mock('chart.js/auto', () => ({
  default: class {
    constructor(context: unknown, config: unknown) {
      chartSpy.create(context, config);
    }

    destroy(): void {
      chartSpy.destroy();
    }
  },
}));

describe('ResultsPage', () => {
  const ballot: Ballot = {
    votingBallotID: 12,
    organizationID: 8,
    votingBallotName: 'Board election',
    votingBallotDescription: 'Choose a chair',
    startDate: '2035-01-01',
    startTime: '09:00:00',
    endDate: '2035-01-01',
    endTime: '10:00:00',
    image: '',
    noOfOptions: 2,
  };
  const auth = {
    getUser: vi.fn(() => 'employee-1'),
    getUserType: vi.fn(() => 1),
    getEmployeeVotingBallots: vi.fn(),
    getVotingBallots: vi.fn(),
  };
  const ballotApi = {
    getVotingOptions: vi.fn(),
    getResults: vi.fn(),
  };
  let location: Location;
  let navigationState: unknown;

  beforeEach(async () => {
    auth.getUser.mockReset().mockReturnValue('employee-1');
    auth.getUserType.mockReset().mockReturnValue(1);
    auth.getEmployeeVotingBallots.mockReset().mockReturnValue(of([ballot]));
    auth.getVotingBallots.mockReset().mockReturnValue(of([ballot]));
    ballotApi.getVotingOptions.mockReset().mockReturnValue(of([
      { votingoptionID: 21, votingBallotID: 12, votingoptionName: 'Candidate One' },
      { votingoptionID: 22, votingBallotID: 12, votingoptionName: 'Candidate Two' },
    ]));
    ballotApi.getResults.mockReset().mockReturnValue(of([0, 0]));
    chartSpy.create.mockReset();
    chartSpy.destroy.mockReset();
    await TestBed.configureTestingModule({
      imports: [ResultsPage],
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

  it('renders all three charts with zero-vote counts after the UTC close boundary', () => {
    const fixture = TestBed.createComponent(ResultsPage);
    fixture.detectChanges();

    expect(ballotApi.getResults).toHaveBeenCalledWith(12, [21, 22]);
    expect(chartSpy.create).toHaveBeenCalledTimes(3);
    expect(chartSpy.create.mock.calls[0][1]).toMatchObject({
      type: 'bar',
      data: { labels: ['Candidate One', 'Candidate Two'], datasets: [{ data: [0, 0] }] },
    });
    expect(chartSpy.create.mock.calls[1][1]).toMatchObject({ type: 'doughnut' });
    expect(chartSpy.create.mock.calls[2][1]).toMatchObject({ type: 'pie' });
  });

  it('does not request results before closing or for another user\'s ballot', () => {
    auth.getEmployeeVotingBallots.mockReturnValueOnce(of([{
      ...ballot,
      endTime: '10:01:00',
    }]));
    const openFixture = TestBed.createComponent(ResultsPage);
    openFixture.detectChanges();
    expect(ballotApi.getVotingOptions).not.toHaveBeenCalled();
    expect(openFixture.componentInstance.errorMessage).toContain('only after');

    auth.getEmployeeVotingBallots.mockReturnValueOnce(of([]));
    const unassignedFixture = TestBed.createComponent(ResultsPage);
    unassignedFixture.detectChanges();
    expect(ballotApi.getVotingOptions).not.toHaveBeenCalled();
    expect(unassignedFixture.componentInstance.errorMessage).toContain('not authorized');
  });

  it('shows an explicit empty state without creating charts when a ballot has no options', () => {
    ballotApi.getVotingOptions.mockReturnValueOnce(of([]));
    const fixture = TestBed.createComponent(ResultsPage);
    fixture.detectChanges();

    expect(ballotApi.getResults).not.toHaveBeenCalled();
    expect(chartSpy.create).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('No results are available');
  });

  it('ends loading and permits retry after result retrieval fails', () => {
    ballotApi.getResults
      .mockReturnValueOnce(throwError(() => new Error('offline')))
      .mockReturnValueOnce(of([1, 2]));
    const fixture = TestBed.createComponent(ResultsPage);
    fixture.detectChanges();
    const page = fixture.componentInstance;

    expect(page.isLoading).toBe(false);
    expect(page.errorMessage).toContain('Unable');

    page.loadResults();
    expect(ballotApi.getResults).toHaveBeenCalledTimes(2);
    expect(chartSpy.create).toHaveBeenCalledTimes(3);
  });
});
