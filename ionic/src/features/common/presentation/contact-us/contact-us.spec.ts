import { TestBed } from '@angular/core/testing';
import { provideIonicAngular } from '@ionic/angular';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthService } from '../../auth/application/auth-service/auth-service';
import { ContactUsPage } from './contact-us';

describe('ContactUsPage', () => {
  const auth = { registerCompany: vi.fn() };

  beforeEach(async () => {
    auth.registerCompany.mockReturnValue(of('7'));

    await TestBed.configureTestingModule({
      imports: [ContactUsPage],
      providers: [
        provideIonicAngular(),
        provideRouter([]),
        { provide: AuthService, useValue: auth },
      ],
    }).compileComponents();
  });

  afterEach(() => vi.restoreAllMocks());

  it('does not submit incomplete organization registration details', () => {
    const page = TestBed.createComponent(ContactUsPage).componentInstance;

    page.register();

    expect(auth.registerCompany).not.toHaveBeenCalled();
    expect(page.isSubmitting).toBe(false);
  });

  it('submits valid organization registration details and reports success', () => {
    const page = TestBed.createComponent(ContactUsPage).componentInstance;
    page.form.setValue({
      firstname: 'Ada',
      lastname: 'Lovelace',
      email: 'ada@example.test',
      username: 'ada',
      password: 'secret123',
      companyRegNo: 'R-8',
      companyName: 'Example Org',
      address: '8 Example Street',
    });

    page.register();

    expect(auth.registerCompany).toHaveBeenCalledWith({
      firstname: 'Ada',
      lastname: 'Lovelace',
      email: 'ada@example.test',
      username: 'ada',
      password: 'secret123',
      companyRegNo: 'R-8',
      companyName: 'Example Org',
      address: '8 Example Street',
    });
    expect(page.successMessage).toContain('Details are sent');
    expect(page.isSubmitting).toBe(false);
  });

  it('shows a recoverable error and clears loading when registration fails', () => {
    auth.registerCompany.mockReturnValue(throwError(() => new Error('offline')));
    const page = TestBed.createComponent(ContactUsPage).componentInstance;
    page.form.setValue({
      firstname: 'Ada',
      lastname: 'Lovelace',
      email: 'ada@example.test',
      username: 'ada',
      password: 'secret123',
      companyRegNo: 'R-8',
      companyName: 'Example Org',
      address: '8 Example Street',
    });

    page.register();

    expect(page.errorMessage).toContain('Unable');
    expect(page.isSubmitting).toBe(false);
  });
});
