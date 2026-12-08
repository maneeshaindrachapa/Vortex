import { TestBed } from '@angular/core/testing';
import { provideIonicAngular } from '@ionic/angular';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthService } from '../../auth/application/auth-service/auth-service';
import { SignUpPage } from './sign-up';

describe('SignUpPage', () => {
  const auth = {
    loadOrganizations: vi.fn(),
    register: vi.fn(),
  };

  beforeEach(async () => {
    auth.loadOrganizations.mockReturnValue(of([
      {
        organizationID: 8,
        organizationRegNo: 'R-8',
        organizationName: 'Example Org',
        organizationAddress: '8 Example Street',
        organizationAccepted: 1,
      },
    ]));
    auth.register.mockReturnValue(of('4'));

    await TestBed.configureTestingModule({
      imports: [SignUpPage],
      providers: [
        provideIonicAngular(),
        provideRouter([]),
        { provide: AuthService, useValue: auth },
      ],
    }).compileComponents();
  });

  afterEach(() => vi.restoreAllMocks());

  it('loads the organization choices and rejects invalid input without a registration request', () => {
    const fixture = TestBed.createComponent(SignUpPage);
    const page = fixture.componentInstance;
    fixture.detectChanges();

    expect(auth.loadOrganizations).toHaveBeenCalledOnce();
    expect(page.organizations).toHaveLength(1);

    page.register();

    expect(auth.register).not.toHaveBeenCalled();
    expect(page.isSubmitting).toBe(false);
  });

  it('registers a valid account and reports a successful result', () => {
    const page = TestBed.createComponent(SignUpPage).componentInstance;
    page.form.setValue({
      firstname: 'Ada',
      lastname: 'Lovelace',
      email: 'ada@example.test',
      username: 'ada',
      password: 'secret123',
      organizationID: 8,
    });

    page.register();

    expect(auth.register).toHaveBeenCalledWith({
      firstname: 'Ada',
      lastname: 'Lovelace',
      email: 'ada@example.test',
      username: 'ada',
      password: 'secret123',
      organizationID: 8,
    });
    expect(page.successMessage).toContain('Account created');
    expect(page.isSubmitting).toBe(false);
  });

  it('shows a recoverable error and clears loading after a network failure', () => {
    const page = TestBed.createComponent(SignUpPage).componentInstance;
    page.form.setValue({
      firstname: 'Ada',
      lastname: 'Lovelace',
      email: 'ada@example.test',
      username: 'ada',
      password: 'secret123',
      organizationID: 8,
    });
    auth.register.mockReturnValue(throwError(() => new Error('offline')));

    page.register();

    expect(page.errorMessage).toContain('Unable');
    expect(page.isSubmitting).toBe(false);
  });
});
