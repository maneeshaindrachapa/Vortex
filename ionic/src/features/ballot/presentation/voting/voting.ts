import { HttpErrorResponse } from '@angular/common/http';
import { Location } from '@angular/common';
import { Component, inject, OnInit } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  AlertController,
  IonButton,
  IonContent,
  IonHeader,
  IonItem,
  IonLabel,
  IonRadio,
  IonRadioGroup,
  IonText,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { finalize } from 'rxjs';
import { Ballot, VotingOption } from '@shared/types/api-types';
import { AuthService } from '../../auth/application/auth-service/auth-service';
import { BallotService } from '../application/ballot-service/ballot-service';

@Component({
  imports: [
    ReactiveFormsModule,
    IonButton,
    IonContent,
    IonHeader,
    IonItem,
    IonLabel,
    IonRadio,
    IonRadioGroup,
    IonText,
    IonTitle,
    IonToolbar,
  ],
  selector: 'app-voting-page',
  standalone: true,
  styleUrl: './voting.scss',
  templateUrl: './voting.html',
})
export class VotingPage implements OnInit {
  private readonly alerts = inject(AlertController);
  private readonly auth = inject(AuthService);
  private readonly ballotApi = inject(BallotService);
  private readonly location = inject(Location);
  private ballotId: number | null = null;
  private ballot: Ballot | null = null;

  readonly voteForm = new FormGroup({
    votingOptionId: new FormControl<number | string | null>(null, Validators.required),
  });
  errorMessage = '';
  isLoading = false;
  isSubmitting = false;
  successMessage = '';
  votingOptions: VotingOption[] = [];

  ngOnInit(): void {
    this.ballotId = this.stateId(this.location.getState());
    this.loadBallot();
  }

  loadBallot(): void {
    if (this.ballotId === null) {
      this.errorMessage = 'A valid ballot is required to vote.';
      return;
    }
    const username = this.auth.getUser();
    if (username === null) {
      this.errorMessage = 'Sign in again to vote.';
      return;
    }

    this.errorMessage = '';
    this.isLoading = true;
    this.auth.getEmployeeVotingBallots(username).pipe(
      finalize(() => {
        this.isLoading = false;
      }),
    ).subscribe({
      next: (ballots) => {
        const ballot = ballots.find((candidate) => Number(candidate.votingBallotID) === this.ballotId);
        if (ballot === undefined) {
          this.errorMessage = 'You are not authorized to vote on this ballot.';
          return;
        }
        if (!this.isOpen(ballot)) {
          this.errorMessage = this.hasStarted(ballot)
            ? 'This ballot is closed and no longer accepting votes.'
            : 'This ballot is not yet open for voting.';
          return;
        }

        this.ballot = ballot;
        this.loadOptions();
      },
      error: (error: unknown) => {
        this.errorMessage = error instanceof HttpErrorResponse && error.status === 403
          ? 'You are not authorized to vote on this ballot.'
          : 'Unable to load this ballot. Please try again.';
      },
    });
  }

  submitVote(): void {
    if (this.isSubmitting || this.isLoading) {
      return;
    }
    if (this.ballotId === null || this.ballot === null || !this.isOpen(this.ballot)) {
      this.errorMessage = 'This ballot is no longer accepting votes.';
      return;
    }

    const selected = this.voteForm.controls.votingOptionId.value;
    const option = this.votingOptions.find((candidate) => String(candidate.votingoptionID) === String(selected));
    if (this.voteForm.invalid || option === undefined) {
      this.voteForm.markAllAsTouched();
      this.errorMessage = 'Select a valid option before voting.';
      return;
    }

    this.errorMessage = '';
    this.successMessage = '';
    this.isSubmitting = true;
    this.ballotApi.employeeAddVote(this.ballotId, Number(option.votingoptionID)).pipe(
      finalize(() => {
        this.isSubmitting = false;
      }),
    ).subscribe({
      next: (saved) => {
        if (!saved) {
          this.errorMessage = 'Your vote could not be saved. Please try again.';
          return;
        }

        this.successMessage = 'Your vote was saved. You may replace it until the ballot closes.';
      },
      error: (error: unknown) => {
        this.errorMessage = error instanceof HttpErrorResponse && error.status === 403
          ? 'You are not authorized to vote on this ballot.'
          : 'Unable to save your vote. Please try again.';
      },
    });
  }

  async help(): Promise<void> {
    const alert = await this.alerts.create({
      header: 'Help - Voting',
      message: 'Select an option and submit your vote. You may replace your vote until this ballot closes.',
      buttons: ['OK'],
    });
    await alert.present();
  }

  private loadOptions(): void {
    if (this.ballotId === null) {
      return;
    }
    this.isLoading = true;
    this.ballotApi.getVotingOptions(this.ballotId).pipe(
      finalize(() => {
        this.isLoading = false;
      }),
    ).subscribe({
      next: (options) => {
        this.votingOptions = options;
        if (options.length === 0) {
          this.errorMessage = 'No voting options are available for this ballot.';
        }
      },
      error: (error: unknown) => {
        this.errorMessage = error instanceof HttpErrorResponse && error.status === 403
          ? 'You are not authorized to view this ballot.'
          : 'Unable to load voting options. Please retry.';
      },
    });
  }

  private stateId(state: unknown): number | null {
    if (typeof state !== 'object' || state === null || !('ballotId' in state)) {
      return null;
    }
    const value = state.ballotId;
    if (typeof value !== 'number' && typeof value !== 'string') {
      return null;
    }
    const id = Number(value);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  }

  private isOpen(ballot: Ballot): boolean {
    const start = Date.parse(`${ballot.startDate}T${ballot.startTime}Z`);
    const end = Date.parse(`${ballot.endDate}T${ballot.endTime}Z`);
    const now = Date.now();
    return Number.isFinite(start) && Number.isFinite(end) && start <= now && now < end;
  }

  private hasStarted(ballot: Ballot): boolean {
    const start = Date.parse(`${ballot.startDate}T${ballot.startTime}Z`);
    return Number.isFinite(start) && start <= Date.now();
  }
}
