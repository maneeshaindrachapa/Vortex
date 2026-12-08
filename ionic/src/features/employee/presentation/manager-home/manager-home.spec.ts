import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { AlertController, provideIonicAngular } from '@ionic/angular';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { Ballot } from '@shared/types/api-types';
import { AuthService } from '../../auth/application/auth-service/auth-service';
import { BallotService } from '../../ballot/application/ballot-service/ballot-service';
import { ManagerHomePage } from './manager-home';

describe('ManagerHomePage', () => {
  const auth = {
    getVotingBallots: vi.fn(),
    logout: vi.fn(),
  };
  const ballots: Ballot[] = [
    {
      votingBallotID: 12,
      organizationID: 8,
      votingBallotName: 'Current election',
      votingBallotDescription: 'Choose a chair',
      startDate: '2000-01-01',
      startTime: '00:00:00',
      endDate: '2999-01-01',
      endTime: '00:00:00',
      image: '',
      noOfOptions: 2,
    },
    {
      votingBallotID: 13,
      organizationID: 8,
      votingBallotName: 'Finished election',
      votingBallotDescription: 'Choose a treasurer',
      startDate: '2000-01-01',
      startTime: '00:00:00',
      endDate: '2000-02-01',
      endTime: '00:00:00',
      image: '',
      noOfOptions: 2,
    },
  ];
  const ballotService = { removeBallot: vi.fn() };
  const alertController = { create: vi.fn() };

  beforeEach(async () => {
    auth.getVotingBallots.mockReset().mockReturnValue(of(ballots));
    auth.logout.mockReset().mockReturnValue(of(true));
    ballotService.removeBallot.mockReset().mockReturnValue(of(true));
    alertController.create.mockReset().mockResolvedValue({
      present: vi.fn(),
      onDidDismiss: vi.fn().mockResolvedValue({ role: 'cancel' }),
    });

    await TestBed.configureTestingModule({
      imports: [ManagerHomePage],
      providers: [
        provideIonicAngular(),
        provideRouter([]),
        { provide: AuthService, useValue: auth },
        { provide: BallotService, useValue: ballotService },
        { provide: AlertController, useValue: alertController },
      ],
    }).compileComponents();
  });

  afterEach(() => vi.restoreAllMocks());

  it('loads ballots and enables actions only while a ballot is open', () => {
    const fixture = TestBed.createComponent(ManagerHomePage);
    fixture.detectChanges();
    const page = fixture.componentInstance;

    expect(page.items).toHaveLength(2);
    expect(page.items[0].addEmployees).toBe(true);
    expect(page.items[0].viewResults).toBe(false);
    expect(page.items[1].addEmployees).toBe(false);
    expect(page.items[1].viewResults).toBe(true);
  });

  it('shows stable empty and recoverable error states', () => {
    auth.getVotingBallots.mockReturnValueOnce(of([]));
    const emptyFixture = TestBed.createComponent(ManagerHomePage);
    emptyFixture.detectChanges();
    expect(emptyFixture.componentInstance.items).toEqual([]);
    expect(emptyFixture.componentInstance.errorMessage).toBe('');

    auth.getVotingBallots.mockReturnValueOnce(throwError(() => new Error('offline')));
    const failedFixture = TestBed.createComponent(ManagerHomePage);
    failedFixture.detectChanges();
    expect(failedFixture.componentInstance.errorMessage).toContain('Unable');
    expect(failedFixture.componentInstance.isLoading).toBe(false);
  });

  it('filters ballots and passes validated IDs when opening voter management', () => {
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(ManagerHomePage);
    fixture.detectChanges();
    const page = fixture.componentInstance;

    page.search('current');
    expect(page.items.map((item) => item.votingBallotName)).toEqual(['Current election']);

    page.addEmployees(12, 8);

    expect(navigate).toHaveBeenCalledWith('/add-employees', {
      state: { ballotId: 12, organizationId: 8 },
    });
  });

  it('reports a cross-organization deletion denial without hiding the ballot', async () => {
    const alert = {
      present: vi.fn(),
      onDidDismiss: vi.fn().mockResolvedValue({ role: 'confirm' }),
    };
    alertController.create.mockResolvedValue(alert);
    ballotService.removeBallot.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 403, statusText: 'Forbidden' })),
    );
    const fixture = TestBed.createComponent(ManagerHomePage);
    fixture.detectChanges();

    await fixture.componentInstance.removeBallot(12);

    expect(ballotService.removeBallot).toHaveBeenCalledWith(12);
    expect(fixture.componentInstance.items).toHaveLength(2);
    expect(fixture.componentInstance.errorMessage).toContain('not authorized');
    expect(fixture.componentInstance.isRemoving).toBe(false);
  });

  it('does not open voter management with invalid IDs', () => {
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const page = TestBed.createComponent(ManagerHomePage).componentInstance;

    page.addEmployees(0, 8);

    expect(navigate).not.toHaveBeenCalled();
    expect(page.errorMessage).toContain('valid');
  });
});
