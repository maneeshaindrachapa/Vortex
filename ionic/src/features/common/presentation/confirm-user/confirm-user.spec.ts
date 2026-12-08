import { TestBed } from '@angular/core/testing';
import { provideIonicAngular } from '@ionic/angular';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthService } from '../../auth/application/auth-service/auth-service';
import { ConfirmUserPage } from './confirm-user';

describe('ConfirmUserPage', () => {
  const auth = {
    getUser: vi.fn(),
    getUnacceptedUsers: vi.fn(),
    acceptUser: vi.fn(),
  };

  beforeEach(async () => {
    auth.getUser.mockReturnValue('manager');
    auth.getUnacceptedUsers.mockReturnValue(of([
      {
        username: 'grace',
        firstname: 'Grace',
        lastname: 'Hopper',
        organizationID: 8,
      },
    ]));
    auth.acceptUser.mockReturnValue(of(true));

    await TestBed.configureTestingModule({
      imports: [ConfirmUserPage],
      providers: [
        provideIonicAngular(),
        provideRouter([]),
        { provide: AuthService, useValue: auth },
      ],
    }).compileComponents();
  });

  afterEach(() => vi.restoreAllMocks());

  it('loads pending users for the authenticated manager', () => {
    const fixture = TestBed.createComponent(ConfirmUserPage);
    fixture.detectChanges();

    expect(auth.getUnacceptedUsers).toHaveBeenCalledWith('manager');
    expect(fixture.componentInstance.users).toHaveLength(1);
    expect(fixture.componentInstance.isLoading).toBe(false);
  });

  it('accepts a selected user and refreshes the pending list', () => {
    const page = TestBed.createComponent(ConfirmUserPage).componentInstance;

    page.acceptUser('grace');

    expect(auth.acceptUser).toHaveBeenCalledWith('grace');
    expect(auth.getUnacceptedUsers).toHaveBeenCalled();
    expect(page.successMessage).toContain('accepted');
    expect(page.isLoading).toBe(false);
  });

  it('shows recoverable list errors and always clears loading state', () => {
    auth.getUnacceptedUsers.mockReturnValue(throwError(() => new Error('offline')));
    const fixture = TestBed.createComponent(ConfirmUserPage);
    fixture.detectChanges();

    expect(fixture.componentInstance.errorMessage).toContain('Unable');
    expect(fixture.componentInstance.isLoading).toBe(false);
  });
});
