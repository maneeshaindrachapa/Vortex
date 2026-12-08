import { Component, inject, OnInit } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import {
  IonButton,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardTitle,
  IonContent,
  IonHeader,
  IonImg,
  IonInput,
  IonItem,
  IonList,
  IonSearchbar,
  IonSpinner,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { finalize } from 'rxjs';
import { ApiStatus, Ballot } from '@shared/types/api-types';
import { AuthService } from '../../auth/application/auth-service/auth-service';
import { BallotService } from '../../ballot/application/ballot-service/ballot-service';

interface EmployeeBallot extends Ballot {
  vote: boolean;
  viewResults: boolean;
}

@Component({
  imports: [
    ReactiveFormsModule,
    IonButton,
    IonCard,
    IonCardContent,
    IonCardHeader,
    IonCardTitle,
    IonContent,
    IonHeader,
    IonImg,
    IonInput,
    IonItem,
    IonList,
    IonSearchbar,
    IonSpinner,
    IonTitle,
    IonToolbar,
  ],
  selector: 'app-employee-home-page',
  standalone: true,
  styleUrl: './employee-home.scss',
  templateUrl: './employee-home.html',
})
export class EmployeeHomePage implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly ballotsApi = inject(BallotService);
  private readonly router = inject(Router);
  private username: string | null = null;

  ballots: EmployeeBallot[] = [];
  items: EmployeeBallot[] = [];
  errorMessage = '';
  isLoading = false;
  isLoggingOut = false;
  resultBallotId: number | null = null;
  successMessage = '';
  readonly securityForm = new FormGroup({
    publicSecurityKey: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    privateSecurityKey: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  ngOnInit(): void {
    this.loadBallots();
  }

  loadBallots(): void {
    this.username = this.auth.getUser();
    if (this.username === null) {
      this.errorMessage = 'Sign in again to view your voting ballots.';
      return;
    }

    this.errorMessage = '';
    this.isLoading = true;
    this.auth.getEmployeeVotingBallots(this.username).pipe(
      finalize(() => {
        this.isLoading = false;
      }),
    ).subscribe({
      next: (ballots) => {
        this.ballots = ballots.map((ballot) => {
          const vote = this.isOpen(ballot);
          return { ...ballot, vote, viewResults: !vote };
        });
        this.items = [...this.ballots];
      },
      error: () => {
        this.ballots = [];
        this.items = [];
        this.errorMessage = 'Unable to load voting ballots. Please try again.';
      },
    });
  }

  search(value: string): void {
    const query = value.trim().toLocaleLowerCase();
    this.items = query
      ? this.ballots.filter((ballot) => ballot.votingBallotName.toLocaleLowerCase().includes(query))
      : [...this.ballots];
  }

  vote(value: number | string): void {
    const ballot = this.findBallot(value);
    if (ballot === null || !ballot.vote) {
      this.errorMessage = 'This ballot is not currently accepting votes.';
      return;
    }

    void this.router.navigateByUrl('/voting', {
      state: { ballotId: Number(ballot.votingBallotID) },
    });
  }

  sendKeys(value: number | string): void {
    const ballot = this.findBallot(value);
    if (ballot === null || !ballot.viewResults) {
      this.errorMessage = 'Results are available only after voting has ended.';
      return;
    }
    if (this.isLoading) {
      return;
    }

    const ballotId = Number(ballot.votingBallotID);
    this.errorMessage = '';
    this.successMessage = '';
    this.isLoading = true;
    this.ballotsApi.sendMail(ballotId).pipe(
      finalize(() => {
        this.isLoading = false;
      }),
    ).subscribe({
      next: (status) => {
        if (!this.isSuccessfulStatus(status)) {
          this.errorMessage = 'Unable to send the result security keys.';
          return;
        }

        this.resultBallotId = ballotId;
        this.successMessage = 'Security keys were sent to your email.';
      },
      error: () => {
        this.errorMessage = 'Unable to send the result security keys. Please try again.';
      },
    });
  }

  verifyResults(): void {
    if (this.resultBallotId === null || this.securityForm.invalid || this.isLoading) {
      this.securityForm.markAllAsTouched();
      this.errorMessage = 'Enter both security keys to view results.';
      return;
    }

    const ballotId = this.resultBallotId;
    const { publicSecurityKey, privateSecurityKey } = this.securityForm.getRawValue();
    this.errorMessage = '';
    this.isLoading = true;
    this.ballotsApi.checkSecurity(ballotId, publicSecurityKey, privateSecurityKey).pipe(
      finalize(() => {
        this.isLoading = false;
        this.securityForm.reset({ publicSecurityKey: '', privateSecurityKey: '' });
      }),
    ).subscribe({
      next: (verified) => {
        this.resultBallotId = null;
        if (!verified) {
          this.errorMessage = 'The security keys are invalid.';
          return;
        }

        void this.router.navigateByUrl('/results', { state: { ballotId } });
      },
      error: () => {
        this.resultBallotId = null;
        this.errorMessage = 'Unable to verify the security keys. Please try again.';
      },
    });
  }

  editProfile(): void {
    void this.router.navigateByUrl('/edit-profile');
  }

  logout(): void {
    if (this.isLoggingOut) {
      return;
    }

    this.isLoggingOut = true;
    this.auth.logout().pipe(
      finalize(() => {
        this.isLoggingOut = false;
      }),
    ).subscribe({
      next: (loggedOut) => {
        void this.router.navigateByUrl('/login', loggedOut
          ? undefined
          : { state: { message: 'The server did not confirm logout; the local session was cleared.' } });
      },
      error: () => {
        void this.router.navigateByUrl('/login', {
          state: { message: 'The server did not confirm logout; the local session was cleared.' },
        });
      },
    });
  }

  private findBallot(value: number | string): EmployeeBallot | null {
    const id = Number(value);
    if (!Number.isSafeInteger(id) || id < 1) {
      this.errorMessage = 'A valid ballot is required.';
      return null;
    }

    return this.items.find((ballot) => Number(ballot.votingBallotID) === id) ?? null;
  }

  private isOpen(ballot: Ballot): boolean {
    const start = Date.parse(`${ballot.startDate}T${ballot.startTime}Z`);
    const end = Date.parse(`${ballot.endDate}T${ballot.endTime}Z`);
    const now = Date.now();
    return Number.isFinite(start) && Number.isFinite(end) && start <= now && now < end;
  }

  private isSuccessfulStatus(status: ApiStatus): boolean {
    return status === true || status === 1 || status === '1';
  }
}
