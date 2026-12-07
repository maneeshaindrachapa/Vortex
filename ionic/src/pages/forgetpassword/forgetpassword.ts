import { Component, inject } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { IonButton, IonContent, IonHeader, IonInput, IonItem, IonSpinner, IonTitle, IonToolbar } from '@ionic/angular';
import { finalize } from 'rxjs';
import { PasswordRecoveryService } from '../../providers/forget-password/forget-password';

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
  selector: 'app-forget-password-page',
  standalone: true,
  styleUrl: './forgetpassword.scss',
  templateUrl: './forgetpassword.html',
})
export class ForgetPasswordPage {
  private readonly recovery = inject(PasswordRecoveryService);
  private readonly router = inject(Router);

  readonly form = new FormGroup({
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
  });
  errorMessage = '';
  isLoading = false;

  sendEmail(): void {
    if (this.form.invalid || this.isLoading) {
      this.form.markAllAsTouched();
      return;
    }

    const email = this.form.controls.email.value;
    this.errorMessage = '';
    this.isLoading = true;
    this.recovery.sendEmail(email).pipe(
      finalize(() => {
        this.isLoading = false;
      }),
    ).subscribe({
      next: (status) => {
        if (status !== '0') {
          this.errorMessage = 'The password reset request could not be completed.';
          return;
        }

        void this.router.navigateByUrl('/password-change', { state: { email } });
      },
      error: () => {
        this.errorMessage = 'Unable to send the recovery email. Please try again.';
      },
    });
  }
}
