import { Component, inject, OnInit } from '@angular/core';
import { IonButton, IonContent, IonHeader, IonItem, IonTitle, IonToolbar } from '@ionic/angular';
import { finalize } from 'rxjs';
import { UserSummary } from '@shared/types/api-types';
import { AuthService } from '../../auth/application/auth-service/auth-service';

@Component({
  imports: [IonButton, IonContent, IonHeader, IonItem, IonTitle, IonToolbar],
  selector: 'app-confirm-user-page',
  standalone: true,
  styleUrl: './confirm-user.scss',
  templateUrl: './confirm-user.html',
})
export class ConfirmUserPage implements OnInit {
  private readonly auth = inject(AuthService);

  users: UserSummary[] = [];
  acceptingUsername: string | null = null;
  errorMessage = '';
  isLoading = false;
  successMessage = '';

  ngOnInit(): void {
    this.loadUsers();
  }

  loadUsers(): void {
    const username = this.auth.getUser();
    if (username === null) {
      this.errorMessage = 'Sign in again to view user requests.';
      return;
    }

    this.errorMessage = '';
    this.isLoading = true;
    this.auth.getUnacceptedUsers(username).pipe(
      finalize(() => {
        this.isLoading = false;
      }),
    ).subscribe({
      next: (users) => {
        this.users = users;
      },
      error: () => {
        this.errorMessage = 'Unable to load user requests. Please try again.';
      },
    });
  }

  acceptUser(username: string): void {
    if (this.acceptingUsername !== null) {
      return;
    }

    this.errorMessage = '';
    this.successMessage = '';
    this.acceptingUsername = username;
    this.auth.acceptUser(username).pipe(
      finalize(() => {
        this.acceptingUsername = null;
      }),
    ).subscribe({
      next: (accepted) => {
        if (!accepted) {
          this.errorMessage = 'The user request could not be accepted.';
          return;
        }

        this.successMessage = 'User accepted to the organization.';
        this.loadUsers();
      },
      error: () => {
        this.errorMessage = 'Unable to accept the user. Please try again.';
      },
    });
  }
}
