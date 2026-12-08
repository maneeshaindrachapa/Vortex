import { TestBed } from '@angular/core/testing';
import { provideIonicAngular } from '@ionic/angular';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { BallotService } from '../../ballot/application/ballot-service/ballot-service';
import { CreateVotingBallotPage } from './create-voting-ballot';

describe('CreateVotingBallotPage', () => {
  const ballotApi = { createVotingBallot: vi.fn() };
  let router: Router;

  beforeEach(async () => {
    ballotApi.createVotingBallot.mockReset().mockReturnValue(of(true));
    await TestBed.configureTestingModule({
      imports: [CreateVotingBallotPage],
      providers: [
        provideIonicAngular(),
        provideRouter([]),
        { provide: BallotService, useValue: ballotApi },
      ],
    }).compileComponents();
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2035-01-01T10:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  function fillValidForm(page: CreateVotingBallotPage, startTime = '10:30'): void {
    page.ballotForm.setValue({
      ballotName: '  Board election  ',
      ballotDescription: '  Choose a chair  ',
      startDate: '2035-01-01',
      startTime,
      holdingHours: 12,
      url: 'https://example.test/ballot.png',
      noOfOptions: 2,
    });
    page.setOptionCount(2);
    page.optionNames.at(0).setValue('  Candidate One  ');
    page.optionNames.at(1).setValue(' Candidate Two ');
  }

  it('does not send an incomplete ballot or one scheduled in the past by UTC time', () => {
    const fixture = TestBed.createComponent(CreateVotingBallotPage);
    const page = fixture.componentInstance;

    page.createBallot();
    fillValidForm(page, '09:59');
    page.createBallot();

    expect(ballotApi.createVotingBallot).not.toHaveBeenCalled();
    expect(page.errorMessage).toContain('future');
  });

  it('submits trimmed options and UTC schedule values after validation', () => {
    const fixture = TestBed.createComponent(CreateVotingBallotPage);
    const page = fixture.componentInstance;
    fillValidForm(page);

    page.createBallot();

    expect(ballotApi.createVotingBallot).toHaveBeenCalledWith(
      {
        ballotName: 'Board election',
        ballotDescription: 'Choose a chair',
        startDate: '2035-01-01',
        startTime: '10:30:00',
        holdingHours: 12,
        url: 'https://example.test/ballot.png',
      },
      2,
      ['Candidate One', 'Candidate Two'],
    );
    expect(router.navigateByUrl).toHaveBeenCalledWith('/manager-home');
  });

  it('releases the submit lock and permits retry after an API failure', () => {
    ballotApi.createVotingBallot
      .mockReturnValueOnce(throwError(() => new Error('offline')))
      .mockReturnValueOnce(of(true));
    const fixture = TestBed.createComponent(CreateVotingBallotPage);
    const page = fixture.componentInstance;
    fillValidForm(page);

    page.createBallot();
    expect(page.isSubmitting).toBe(false);
    expect(page.errorMessage).toContain('Unable');

    page.createBallot();
    expect(ballotApi.createVotingBallot).toHaveBeenCalledTimes(2);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/manager-home');
  });
});
