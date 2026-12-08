import { Location } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { IonButton, IonContent, IonHeader, IonInput, IonItem, IonSpinner, IonTitle, IonToolbar } from '@ionic/angular';
import { finalize } from 'rxjs';
import { PasswordRecoveryService } from '../../auth/application/forget-password/forget-password';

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
  selector: 'app-password-change-page',
  standalone: true,
  styleUrl: './password-change.scss',
  templateUrl: './password-change.html',
})
export class PasswordChangePage {
  private readonly recovery = inject(PasswordRecoveryService);
  private readonly router = inject(Router);
  private readonly email = this.recoveryEmail();

  readonly codeForm = new FormGroup({
    code: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/^\d{6}$/)],
    }),
  });
  readonly passwordForm = new FormGroup({
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(8)],
    }),
  });
  codeVerified = false;
  errorMessage = '';
  isLoading = false;
  successMessage = '';

  verifyCode(): void {
    if (this.isLoading) {
      return;
    }
    if (!this.email) {
      this.errorMessage = 'Restart the password recovery process to continue.';
      return;
    }
    if (this.codeForm.invalid) {
      this.codeForm.markAllAsTouched();
      this.errorMessage = 'Enter the six-digit recovery code.';
      return;
    }

    this.errorMessage = '';
    this.isLoading = true;
    this.recovery.checkCode(this.email, this.codeForm.controls.code.value).pipe(
      finalize(() => {
        this.isLoading = false;
      }),
    ).subscribe({
      next: (status) => {
        if (status === '0') {
          this.codeVerified = true;
          return;
        }
        this.errorMessage = status === '1'
          ? 'The recovery code has expired. Request a new code.'
          : 'The six-digit recovery code is incorrect.';
      },
      error: () => {
        this.errorMessage = 'Unable to verify the recovery code. Please try again.';
      },
    });
  }

  changePassword(): void {
    if (this.isLoading) {
      return;
    }
    if (!this.codeVerified || !this.email || this.codeForm.invalid || this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      this.errorMessage = 'Verify the recovery code and enter a password of at least eight characters.';
      return;
    }

    this.errorMessage = '';
    this.successMessage = '';
    this.isLoading = true;
    this.recovery.changePassword(
      this.email,
      this.codeForm.controls.code.value,
      this.passwordForm.controls.password.value,
    ).pipe(
      finalize(() => {
        this.isLoading = false;
      }),
    ).subscribe({
      next: (changed) => {
        if (!changed) {
          this.errorMessage = 'The password could not be changed. Verify the code and try again.';
          return;
        }

        this.successMessage = 'Password changed successfully.';
        this.passwordForm.reset({ password: '' });
        void this.router.navigateByUrl('/login');
      },
      error: () => {
        this.errorMessage = 'Unable to change the password. Please try again.';
      },
    });
  }

  private recoveryEmail(): string {
    const state = inject(Location).getState();
    if (typeof state !== 'object' || state === null || !('email' in state)) {
      return '';
    }

    return typeof state.email === 'string' ? state.email : '';
  }
}
