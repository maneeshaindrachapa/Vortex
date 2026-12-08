import { Component, inject, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import {
  IonContent,
  IonHeader,
  IonItem,
  IonList,
  IonMenu,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { finalize } from 'rxjs';
import { ManagerHomePage } from '../../../employee/presentation/manager-home/manager-home';
import { AuthService } from '../../../auth/application/auth-service';

const managerPages: Record<string, string> = {
  'create-voting-ballot': '/create-voting-ballot',
  'edit-profile': '/edit-profile',
  'confirm-user': '/confirm-user',
};

@Component({
  imports: [
    IonContent,
    IonHeader,
    IonItem,
    IonList,
    IonMenu,
    IonTitle,
    IonToolbar,
    ManagerHomePage,
  ],
  selector: 'app-menubar-page',
  standalone: true,
  styleUrl: './menubar.scss',
  templateUrl: './menubar.html',
})
export class MenubarPage implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  errorMessage = '';
  isLoading = false;
  requests = 0;
  username: string | null = null;

  ngOnInit(): void {
    this.refreshRequests();
  }

  refreshRequests(): void {
    this.username = this.auth.getUser();
    if (this.username === null) {
      this.errorMessage = 'Sign in again to view manager requests.';
      return;
    }

    this.errorMessage = '';
    this.isLoading = true;
    this.auth.getRequestNo(this.username).pipe(
      finalize(() => {
        this.isLoading = false;
      }),
    ).subscribe({
      next: (requests) => {
        this.requests = requests;
      },
      error: () => {
        this.errorMessage = 'Unable to load pending user requests.';
      },
    });
  }

  menuOpened(): void {
    this.refreshRequests();
  }

  menuClosed(): void {
    this.refreshRequests();
  }

  openPage(pageName: string): void {
    const destination = managerPages[pageName];
    if (destination === undefined) {
      this.errorMessage = 'That manager page is not available.';
      return;
    }

    this.errorMessage = '';
    void this.router.navigateByUrl(destination);
  }
}
