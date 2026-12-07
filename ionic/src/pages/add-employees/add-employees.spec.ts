import { HttpErrorResponse } from '@angular/common/http';
import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { provideIonicAngular } from '@ionic/angular';
import { provideRouter } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { UserSummary } from '../../providers/api-types';
import { EmployeeAddBallotService } from '../../providers/employee-add-ballot/employee-add-ballot';
import { AddEmployeesPage } from './add-employees';

describe('AddEmployeesPage', () => {
  const service = {
    getUsers: vi.fn(),
    getVoters: vi.fn(),
    addUserToBallot: vi.fn(),
    removeUserFromBallot: vi.fn(),
  };
  const candidates: UserSummary[] = [
    { username: 'grace', firstname: 'Grace', lastname: 'Hopper', organizationID: 8 },
    { username: 'ada', firstname: 'Ada', lastname: 'Lovelace', organizationID: 8 },
  ];
  const voters: UserSummary[] = [
    { username: 'ada', firstname: 'Ada', lastname: 'Lovelace', organizationID: 8, votingBallotID: 12 },
  ];
  let location: Location;
  let navigationState: unknown;

  beforeEach(async () => {
    service.getUsers.mockReset().mockReturnValue(of(candidates));
    service.getVoters.mockReset().mockReturnValue(of(voters));
    service.addUserToBallot.mockReset().mockReturnValue(of('0'));
    service.removeUserFromBallot.mockReset().mockReturnValue(of(true));

    await TestBed.configureTestingModule({
      imports: [AddEmployeesPage],
      providers: [
        provideIonicAngular(),
        provideRouter([]),
        { provide: EmployeeAddBallotService, useValue: service },
      ],
    }).compileComponents();
    location = TestBed.inject(Location);
    navigationState = { ballotId: 12, organizationId: 8 };
    vi.spyOn(location, 'getState').mockImplementation(() => navigationState);
  });

  afterEach(() => vi.restoreAllMocks());

  it('loads candidates and existing voters for the selected organization and ballot', () => {
    const fixture = TestBed.createComponent(AddEmployeesPage);
    fixture.detectChanges();
    const page = fixture.componentInstance;

    expect(service.getUsers).toHaveBeenCalledWith(8, 12);
    expect(service.getVoters).toHaveBeenCalledWith(8, 12);
    expect(page.users.map((user) => user.username)).toEqual(['grace']);
    expect(page.addedVoters.map((user) => user.username)).toEqual(['ada']);
  });

  it('rejects invalid navigation IDs without making management requests', () => {
    navigationState = { ballotId: 0, organizationId: 8 };
    const fixture = TestBed.createComponent(AddEmployeesPage);
    fixture.detectChanges();

    expect(service.getUsers).not.toHaveBeenCalled();
    expect(service.getVoters).not.toHaveBeenCalled();
    expect(fixture.componentInstance.errorMessage).toContain('valid');
  });

  it('adds and removes voters using the selected ballot and organization IDs', () => {
    const fixture = TestBed.createComponent(AddEmployeesPage);
    fixture.detectChanges();
    const page = fixture.componentInstance;

    page.addUser('grace');
    expect(service.addUserToBallot).toHaveBeenCalledWith('grace', 12);
    expect(page.successMessage).toContain('added');

    page.removeUser('ada');
    expect(service.removeUserFromBallot).toHaveBeenCalledWith('ada', 8, 12);
    expect(page.successMessage).toContain('removed');
  });

  it('prevents duplicate actions and reports cross-organization denial', () => {
    const pending = new Subject<string>();
    service.addUserToBallot.mockReturnValue(pending);
    const fixture = TestBed.createComponent(AddEmployeesPage);
    fixture.detectChanges();
    const page = fixture.componentInstance;

    page.addUser('grace');
    page.addUser('grace');
    expect(service.addUserToBallot).toHaveBeenCalledTimes(1);

    pending.error(new HttpErrorResponse({ status: 403, statusText: 'Forbidden' }));
    expect(page.errorMessage).toContain('not authorized');
    expect(page.activeAction).toBeNull();
  });

  it('shows a stable empty state and recovers from list request failures', () => {
    service.getUsers.mockReturnValueOnce(of([]));
    service.getVoters.mockReturnValueOnce(of([]));
    const emptyFixture = TestBed.createComponent(AddEmployeesPage);
    emptyFixture.detectChanges();
    expect(emptyFixture.componentInstance.users).toEqual([]);
    expect(emptyFixture.componentInstance.addedVoters).toEqual([]);

    service.getUsers.mockReturnValueOnce(throwError(() => new Error('offline')));
    const failedFixture = TestBed.createComponent(AddEmployeesPage);
    failedFixture.detectChanges();
    expect(failedFixture.componentInstance.errorMessage).toContain('Unable');
    expect(failedFixture.componentInstance.isLoading).toBe(false);
  });
});
