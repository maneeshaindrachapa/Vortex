import { HttpErrorResponse } from '@angular/common/http';
import { Location } from '@angular/common';
import { Component, inject, OnInit } from '@angular/core';
import { IonButton, IonContent, IonHeader, IonItem, IonList, IonSearchbar, IonSpinner, IonTitle, IonToolbar } from '@ionic/angular';
import { forkJoin, finalize } from 'rxjs';
import { UserSummary } from '../../providers/api-types';
import { EmployeeAddBallotService } from '../../providers/employee-add-ballot/employee-add-ballot';

@Component({
  imports: [IonButton, IonContent, IonHeader, IonItem, IonList, IonSearchbar, IonSpinner, IonTitle, IonToolbar],
  selector: 'app-add-employees-page',
  standalone: true,
  styleUrl: './add-employees.scss',
  templateUrl: './add-employees.html',
})
export class AddEmployeesPage implements OnInit {
  private readonly location = inject(Location);
  private readonly service = inject(EmployeeAddBallotService);
  private ballotId: number | null = null;
  private organizationId: number | null = null;

  users: UserSummary[] = [];
  items: UserSummary[] = [];
  addedVoters: UserSummary[] = [];
  activeAction: string | null = null;
  errorMessage = '';
  isLoading = false;
  successMessage = '';

  ngOnInit(): void {
    const state = this.location.getState();
    const ballotId = this.stateId(state, 'ballotId');
    const organizationId = this.stateId(state, 'organizationId');
    if (ballotId === null || organizationId === null) {
      this.errorMessage = 'A valid ballot and organization are required to manage voters.';
      return;
    }

    this.ballotId = ballotId;
    this.organizationId = organizationId;
    this.loadUsers();
  }

  loadUsers(): void {
    if (this.ballotId === null || this.organizationId === null) {
      this.errorMessage = 'A valid ballot and organization are required to manage voters.';
      return;
    }

    this.errorMessage = '';
    this.isLoading = true;
    forkJoin({
      users: this.service.getUsers(this.organizationId, this.ballotId),
      voters: this.service.getVoters(this.organizationId, this.ballotId),
    }).pipe(
      finalize(() => {
        this.isLoading = false;
      }),
    ).subscribe({
      next: ({ users, voters }) => {
        this.addedVoters = voters.filter((user) => Number(user.organizationID) === this.organizationId);
        const assignedUsernames = new Set(this.addedVoters.map((user) => user.username));
        this.users = users.filter((user) =>
          Number(user.organizationID) === this.organizationId && !assignedUsernames.has(user.username));
        this.items = [...this.users];
      },
      error: () => {
        this.users = [];
        this.items = [];
        this.addedVoters = [];
        this.errorMessage = 'Unable to load voters. Verify your organization access and try again.';
      },
    });
  }

  search(value: string): void {
    const query = value.trim().toLocaleLowerCase();
    this.items = query
      ? this.users.filter((user) =>
        `${user.firstname} ${user.lastname}`.toLocaleLowerCase().includes(query))
      : [...this.users];
  }

  addUser(username: string): void {
    if (this.activeAction !== null) {
      return;
    }
    if (this.ballotId === null || !this.users.some((user) => user.username === username)) {
      this.errorMessage = 'Select a valid user to add.';
      return;
    }

    this.errorMessage = '';
    this.successMessage = '';
    this.activeAction = `add:${username}`;
    this.service.addUserToBallot(username, this.ballotId).pipe(
      finalize(() => {
        this.activeAction = null;
      }),
    ).subscribe({
      next: (status) => {
        if (String(status) === '0') {
          this.successMessage = 'User added to the voting ballot.';
          this.loadUsers();
        } else if (String(status) === '1') {
          this.errorMessage = 'This user is already on the voting ballot.';
        } else {
          this.errorMessage = 'The user could not be added to this ballot.';
        }
      },
      error: (error: unknown) => {
        this.errorMessage = this.actionError(error, 'add');
      },
    });
  }

  removeUser(username: string): void {
    if (this.activeAction !== null) {
      return;
    }
    if (this.ballotId === null || this.organizationId === null
      || !this.addedVoters.some((user) => user.username === username)) {
      this.errorMessage = 'Select a valid voter to remove.';
      return;
    }

    this.errorMessage = '';
    this.successMessage = '';
    this.activeAction = `remove:${username}`;
    this.service.removeUserFromBallot(username, this.organizationId, this.ballotId).pipe(
      finalize(() => {
        this.activeAction = null;
      }),
    ).subscribe({
      next: (removed) => {
        if (!removed) {
          this.errorMessage = 'The voter could not be removed from this ballot.';
          return;
        }

        this.successMessage = 'User removed from the voting ballot.';
        this.loadUsers();
      },
      error: (error: unknown) => {
        this.errorMessage = this.actionError(error, 'remove');
      },
    });
  }

  private stateId(state: unknown, key: 'ballotId' | 'organizationId'): number | null {
    if (typeof state !== 'object' || state === null || !(key in state)) {
      return null;
    }

    const value = (state as Record<typeof key, unknown>)[key];
    if (typeof value !== 'number' && typeof value !== 'string') {
      return null;
    }

    const id = Number(value);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  }

  private actionError(error: unknown, action: 'add' | 'remove'): string {
    if (error instanceof HttpErrorResponse && error.status === 403) {
      return 'You are not authorized to manage voters for this organization.';
    }

    return `Unable to ${action} this voter. Please try again.`;
  }
}
