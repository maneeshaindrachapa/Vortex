import { Component, inject, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { IonButton, IonContent, IonHeader, IonItem, IonList, IonSpinner, IonTitle, IonToolbar } from '@ionic/angular';
import { finalize } from 'rxjs';
import { Organization } from '@shared/types/api-types';
import { AuthService } from '../../auth/application/auth-service/auth-service';

@Component({
  imports: [IonButton, IonContent, IonHeader, IonItem, IonList, IonSpinner, IonTitle, IonToolbar],
  selector: 'app-admin-page',
  standalone: true,
  styleUrl: './admin.scss',
  templateUrl: './admin.html',
})
export class AdminPage implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  organizations: Organization[] = [];
  acceptingOrganizationId: number | null = null;
  errorMessage = '';
  isLoading = false;
  isLoggingOut = false;
  successMessage = '';

  ngOnInit(): void {
    this.loadOrganizations();
  }

  loadOrganizations(): void {
    this.errorMessage = '';
    this.isLoading = true;
    this.auth.getUnacceptedOrganizations().pipe(
      finalize(() => {
        this.isLoading = false;
      }),
    ).subscribe({
      next: (organizations) => {
        this.organizations = organizations;
      },
      error: () => {
        this.errorMessage = 'Unable to load pending organizations. Please try again.';
      },
    });
  }

  acceptOrganization(value: number | string): void {
    const organizationId = Number(value);
    if (!Number.isSafeInteger(organizationId) || organizationId < 1) {
      this.errorMessage = 'Select a valid organization.';
      return;
    }
    if (this.acceptingOrganizationId !== null) {
      return;
    }

    this.errorMessage = '';
    this.successMessage = '';
    this.acceptingOrganizationId = organizationId;
    this.auth.acceptOrganization(organizationId).pipe(
      finalize(() => {
        this.acceptingOrganizationId = null;
      }),
    ).subscribe({
      next: (accepted) => {
        if (!accepted) {
          this.errorMessage = 'The organization could not be accepted.';
          return;
        }

        this.successMessage = 'Organization accepted.';
        this.loadOrganizations();
      },
      error: () => {
        this.errorMessage = 'Unable to accept this organization. Please verify your access and try again.';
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
        if (loggedOut) {
          void this.router.navigateByUrl('/login');
        } else {
          void this.router.navigateByUrl('/login', {
            state: { message: 'The server did not confirm logout; the local session was cleared.' },
          });
        }
      },
      error: () => {
        void this.router.navigateByUrl('/login', {
          state: { message: 'The server did not confirm logout; the local session was cleared.' },
        });
      },
    });
  }
}
