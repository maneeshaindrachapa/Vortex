import { TestBed } from '@angular/core/testing';
import { provideIonicAngular } from '@ionic/angular';
import { provideRouter, Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { of, Subject, throwError } from 'rxjs';
import { AuthService } from '../../auth/application/auth-service/auth-service';
import { Organization } from '@shared/types/api-types';
import { AdminPage } from './admin';

describe('AdminPage', () => {
  const auth = {
    getUnacceptedOrganizations: vi.fn(),
    acceptOrganization: vi.fn(),
    logout: vi.fn(),
  };
  const organization: Organization = {
    organizationID: 8,
    organizationRegNo: 'R-8',
    organizationName: 'Example Org',
    organizationAddress: '8 Example Street',
    organizationAccepted: 0,
  };

  beforeEach(async () => {
    auth.getUnacceptedOrganizations.mockReset().mockReturnValue(of([organization]));
    auth.acceptOrganization.mockReset().mockReturnValue(of(true));
    auth.logout.mockReset().mockReturnValue(of(true));

    await TestBed.configureTestingModule({
      imports: [AdminPage],
      providers: [
        provideIonicAngular(),
        provideRouter([]),
        { provide: AuthService, useValue: auth },
      ],
    }).compileComponents();
  });

  afterEach(() => vi.restoreAllMocks());

  it('loads pending organizations and represents an empty list', () => {
    auth.getUnacceptedOrganizations.mockReturnValueOnce(of([]));
    const fixture = TestBed.createComponent(AdminPage);
    fixture.detectChanges();

    expect(fixture.componentInstance.organizations).toEqual([]);
    expect(fixture.componentInstance.isLoading).toBe(false);
    expect(fixture.componentInstance.errorMessage).toBe('');
  });

  it('accepts a pending organization and refreshes the list', () => {
    auth.getUnacceptedOrganizations
      .mockReturnValueOnce(of([organization]))
      .mockReturnValueOnce(of([]));
    const fixture = TestBed.createComponent(AdminPage);
    fixture.detectChanges();

    fixture.componentInstance.acceptOrganization(8);

    expect(auth.acceptOrganization).toHaveBeenCalledWith(8);
    expect(auth.getUnacceptedOrganizations).toHaveBeenCalledTimes(2);
    expect(fixture.componentInstance.organizations).toEqual([]);
    expect(fixture.componentInstance.successMessage).toContain('accepted');
  });

  it('rejects invalid IDs, duplicate acceptance, and server authorization errors', () => {
    const fixture = TestBed.createComponent(AdminPage);
    fixture.detectChanges();
    const page = fixture.componentInstance;
    page.acceptOrganization(0);
    expect(auth.acceptOrganization).not.toHaveBeenCalled();

    const pending = new Subject<boolean>();
    auth.acceptOrganization.mockReturnValue(pending);
    page.acceptOrganization(8);
    page.acceptOrganization(8);
    expect(auth.acceptOrganization).toHaveBeenCalledTimes(1);
    pending.error(new HttpErrorResponse({ status: 403, statusText: 'Forbidden' }));
    expect(page.errorMessage).toContain('Unable');
    expect(page.acceptingOrganizationId).toBeNull();
  });

  it('shows a loading error and clears the loading state', () => {
    auth.getUnacceptedOrganizations.mockReturnValue(throwError(() => new Error('offline')));
    const fixture = TestBed.createComponent(AdminPage);
    fixture.detectChanges();

    expect(fixture.componentInstance.errorMessage).toContain('Unable');
    expect(fixture.componentInstance.isLoading).toBe(false);
  });

  it('navigates to profile and logs out through the API', () => {
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const page = TestBed.createComponent(AdminPage).componentInstance;

    page.editProfile();
    page.logout();

    expect(auth.logout).toHaveBeenCalledOnce();
    expect(navigate).toHaveBeenCalledWith('/login');
  });
});
