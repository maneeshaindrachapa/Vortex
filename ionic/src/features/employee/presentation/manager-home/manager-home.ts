import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import {
  AlertController,
  IonButton,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardTitle,
  IonContent,
  IonHeader,
  IonImg,
  IonItem,
  IonList,
  IonMenuButton,
  IonSearchbar,
  IonSpinner,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { finalize } from 'rxjs';
import { Ballot } from '@shared/types/api-types';
import { AuthService } from '../../auth/application/auth-service/auth-service';
import { BallotService } from '../../ballot/application/ballot-service/ballot-service';

interface ManagerBallot extends Ballot {
  addEmployees: boolean;
  viewResults: boolean;
}

@Component({
  imports: [
    IonButton,
    IonCard,
    IonCardContent,
    IonCardHeader,
    IonCardTitle,
    IonContent,
    IonHeader,
    IonImg,
    IonItem,
    IonList,
    IonMenuButton,
    IonSearchbar,
    IonSpinner,
    IonTitle,
    IonToolbar,
  ],
  selector: 'app-manager-home-page',
  standalone: true,
  styleUrl: './manager-home.scss',
  templateUrl: './manager-home.html',
})
export class ManagerHomePage implements OnInit {
  private readonly alerts = inject(AlertController);
  private readonly auth = inject(AuthService);
  private readonly ballotsApi = inject(BallotService);
  private readonly router = inject(Router);

  ballots: ManagerBallot[] = [];
  items: ManagerBallot[] = [];
  errorMessage = '';
  isLoading = false;
  isLoggingOut = false;
  isRemoving = false;
  successMessage = '';

  ngOnInit(): void {
    this.loadBallots();
  }

  loadBallots(): void {
    this.errorMessage = '';
    this.isLoading = true;
    this.auth.getVotingBallots().pipe(
      finalize(() => {
        this.isLoading = false;
      }),
    ).subscribe({
      next: (ballots) => {
        this.ballots = ballots.map((ballot) => {
          const addEmployees = this.isOpen(ballot);
          return { ...ballot, addEmployees, viewResults: !addEmployees };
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

  addEmployees(ballotValue: number | string, organizationValue: number | string): void {
    const ballotId = this.validId(ballotValue);
    const organizationId = this.validId(organizationValue);
    if (ballotId === null || organizationId === null) {
      this.errorMessage = 'A valid ballot and organization are required to manage voters.';
      return;
    }

    void this.router.navigateByUrl('/add-employees', {
      state: { ballotId, organizationId },
    });
  }

  viewResults(ballotValue: number | string): void {
    const ballotId = this.validId(ballotValue);
    if (ballotId === null) {
      this.errorMessage = 'A valid ballot is required to view results.';
      return;
    }

    void this.router.navigateByUrl('/results', { state: { ballotId } });
  }

  async removeBallot(ballotValue: number | string): Promise<void> {
    const ballotId = this.validId(ballotValue);
    if (ballotId === null) {
      this.errorMessage = 'A valid ballot is required to delete it.';
      return;
    }
    if (this.isRemoving) {
      return;
    }

    this.errorMessage = '';
    this.isRemoving = true;
    try {
      const alert = await this.alerts.create({
        header: 'Delete Voting Ballot',
        message: 'Delete this ballot and all voting records related to it?',
        buttons: [
          { text: 'Cancel', role: 'cancel' },
          { text: 'Delete', role: 'confirm' },
        ],
      });
      await alert.present();
      const { role } = await alert.onDidDismiss();
      if (role !== 'confirm') {
        this.isRemoving = false;
        return;
      }
    } catch {
      this.isRemoving = false;
      this.errorMessage = 'Unable to confirm ballot deletion.';
      return;
    }

    this.ballotsApi.removeBallot(ballotId).pipe(
      finalize(() => {
        this.isRemoving = false;
      }),
    ).subscribe({
      next: (removed) => {
        if (!removed) {
          this.errorMessage = 'The ballot could not be deleted.';
          return;
        }

        this.successMessage = 'Voting ballot deleted.';
        this.loadBallots();
      },
      error: (error: unknown) => {
        this.errorMessage = error instanceof HttpErrorResponse && error.status === 403
          ? 'You are not authorized to delete this ballot.'
          : 'Unable to delete this ballot. Please try again.';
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

  private isOpen(ballot: Ballot): boolean {
    const start = Date.parse(`${ballot.startDate}T${ballot.startTime}Z`);
    const end = Date.parse(`${ballot.endDate}T${ballot.endTime}Z`);
    const now = Date.now();
    return Number.isFinite(start) && Number.isFinite(end) && start <= now && now < end;
  }

  private validId(value: number | string): number | null {
    const id = Number(value);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  }
}
