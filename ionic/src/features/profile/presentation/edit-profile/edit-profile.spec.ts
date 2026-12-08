import { TestBed } from '@angular/core/testing';
import { provideIonicAngular } from '@ionic/angular';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthService } from '../../auth/application/auth-service/auth-service';
import { EditProfilePage } from './edit-profile';

describe('EditProfilePage', () => {
  const auth = {
    getUser: vi.fn(),
    getUserDetails: vi.fn(),
    editProfile: vi.fn(),
    changePassword: vi.fn(),
    logout: vi.fn(),
  };

  beforeEach(async () => {
    auth.getUser.mockReturnValue('ada');
    auth.getUserDetails.mockReturnValue(of({
      username: 'ada',
      firstname: 'Ada',
      lastname: 'Lovelace',
      email: 'ada@example.test',
    }));
    auth.editProfile.mockReturnValue(of('0'));
    auth.changePassword.mockReturnValue(of('1'));
    auth.logout.mockReturnValue(of(true));

    await TestBed.configureTestingModule({
      imports: [EditProfilePage],
      providers: [
        provideIonicAngular(),
        provideRouter([]),
        { provide: AuthService, useValue: auth },
      ],
    }).compileComponents();
  });

  afterEach(() => vi.restoreAllMocks());

  it('loads the signed-in user details into the profile form', () => {
    const fixture = TestBed.createComponent(EditProfilePage);
    fixture.detectChanges();

    expect(auth.getUserDetails).toHaveBeenCalledWith('ada');
    expect(fixture.componentInstance.profileForm.value).toEqual({
      firstname: 'Ada',
      lastname: 'Lovelace',
      email: 'ada@example.test',
    });
  });

  it('does not submit invalid profile data', () => {
    const page = TestBed.createComponent(EditProfilePage).componentInstance;

    page.saveProfile();

    expect(auth.editProfile).not.toHaveBeenCalled();
    expect(page.isLoading).toBe(false);
  });

  it('updates profile data and validates password confirmation', () => {
    const page = TestBed.createComponent(EditProfilePage).componentInstance;
    page.profileForm.setValue({
      firstname: 'Ada',
      lastname: 'Lovelace',
      email: 'ada@example.test',
    });

    page.saveProfile();

    expect(auth.editProfile).toHaveBeenCalledWith('ada', {
      firstname: 'Ada',
      lastname: 'Lovelace',
      email: 'ada@example.test',
    });
    expect(page.successMessage).toContain('Profile updated');

    page.passwordForm.setValue({
      currentPassword: 'old-secret',
      newPassword: 'new-secret123',
      confirmPassword: 'different-secret',
    });
    page.changePassword();

    expect(auth.changePassword).not.toHaveBeenCalled();
    expect(page.errorMessage).toContain('do not match');
  });

  it('logs out through the API before navigating to login', () => {
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const page = TestBed.createComponent(EditProfilePage).componentInstance;

    page.logout();

    expect(auth.logout).toHaveBeenCalledOnce();
    expect(navigate).toHaveBeenCalledWith('/login');
  });

  it('shows a recoverable profile-load error', () => {
    auth.getUserDetails.mockReturnValue(throwError(() => new Error('offline')));
    const fixture = TestBed.createComponent(EditProfilePage);
    fixture.detectChanges();

    expect(fixture.componentInstance.errorMessage).toContain('Unable');
    expect(fixture.componentInstance.isLoading).toBe(false);
  });
});
