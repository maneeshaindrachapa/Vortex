import { TestBed } from '@angular/core/testing';
import { provideIonicAngular } from '@ionic/angular';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthService } from '../../auth/application/auth-service/auth-service';
import { BallotService } from '../../ballot/application/ballot-service/ballot-service';
import { MenubarPage } from './menubar';

describe('MenubarPage', () => {
  const auth = {
    getUser: vi.fn(),
    getRequestNo: vi.fn(),
    getVotingBallots: vi.fn(),
  };
  const ballotService = { removeBallot: vi.fn() };

  beforeEach(async () => {
    auth.getUser.mockReset().mockReturnValue('ada');
    auth.getRequestNo.mockReset().mockReturnValue(of(3));
    auth.getVotingBallots.mockReset().mockReturnValue(of([]));
    ballotService.removeBallot.mockReset().mockReturnValue(of(true));

    await TestBed.configureTestingModule({
      imports: [MenubarPage],
      providers: [
        provideIonicAngular(),
        provideRouter([]),
        { provide: AuthService, useValue: auth },
        { provide: BallotService, useValue: ballotService },
      ],
    }).compileComponents();
  });

  afterEach(() => vi.restoreAllMocks());

  it('loads user request counts and refreshes them when the menu opens', () => {
    const fixture = TestBed.createComponent(MenubarPage);
    fixture.detectChanges();

    expect(auth.getRequestNo).toHaveBeenCalledWith('ada');
    expect(fixture.componentInstance.requests).toBe(3);

    fixture.componentInstance.menuOpened();
    expect(auth.getRequestNo).toHaveBeenCalledTimes(2);
  });

  it('navigates only to supported manager destinations', () => {
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const page = TestBed.createComponent(MenubarPage).componentInstance;

    page.openPage('confirm-user');
    expect(navigate).toHaveBeenCalledWith('/confirm-user');

    page.openPage('admin');
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(page.errorMessage).toContain('not available');
  });

  it('surfaces a request-count network error', () => {
    auth.getRequestNo.mockReturnValue(throwError(() => new Error('offline')));
    const fixture = TestBed.createComponent(MenubarPage);
    fixture.detectChanges();

    expect(fixture.componentInstance.errorMessage).toContain('Unable');
  });
});
