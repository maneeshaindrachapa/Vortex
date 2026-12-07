import { Location } from '@angular/common';
import { Component, inject, OnInit } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { IonButton, IonContent, IonHeader, IonInput, IonItem, IonSpinner, IonTitle, IonToolbar } from '@ionic/angular';
import { finalize } from 'rxjs';
import { AuthService } from '../../providers/auth-service/auth-service';

@Component({
  imports: [
    ReactiveFormsModule,
    IonButton,
    IonContent,
    IonHeader,
    IonInput,
    IonItem,
    IonSpinner,
    IonTitle,
    IonToolbar,
  ],
  selector: 'app-login-page',
  standalone: true,
  styleUrl: './login.scss',
  templateUrl: './login.html',
})
export class LoginPage implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly location = inject(Location);
  private readonly router = inject(Router);

  readonly form = new FormGroup({
    username: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });
  errorMessage = '';
  isLoading = false;

  ngOnInit(): void {
    const state = this.location.getState();
    if (typeof state === 'object' && state !== null && 'message' in state) {
      const message = (state as { message?: unknown }).message;
      if (typeof message === 'string') {
        this.errorMessage = message;
      }
    }
  }

  createAccount(): void {
    void this.router.navigateByUrl('/sign-up');
  }

  forgetPassword(): void {
    void this.router.navigateByUrl('/forgetpassword');
  }

  contactUs(): void {
    void this.router.navigateByUrl('/contact-us');
  }

  submit(): void {
    if (this.form.invalid || this.isLoading) {
      this.form.markAllAsTouched();
      return;
    }

    this.errorMessage = '';
    this.isLoading = true;
    this.auth.login(this.form.getRawValue()).pipe(
      finalize(() => {
        this.isLoading = false;
      }),
    ).subscribe({
      next: (result) => {
        if (typeof result === 'string') {
          this.errorMessage = result === '-1'
            ? 'Access denied for this account.'
            : 'Invalid credentials.';
          return;
        }

        const destination = result.type === 1
          ? '/employee-home'
          : result.type === 2
            ? '/menubar'
            : result.type === 3
              ? '/admin'
              : null;

        if (destination === null) {
          this.errorMessage = 'This account has an unsupported role.';
          return;
        }

        this.form.controls.password.reset();
        void this.router.navigateByUrl(destination);
      },
      error: () => {
        this.errorMessage = 'Unable to connect to Vortex. Please try again.';
      },
    });
  }
}
