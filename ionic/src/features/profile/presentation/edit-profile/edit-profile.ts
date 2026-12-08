import { Component, inject, OnInit } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { IonButton, IonContent, IonHeader, IonInput, IonItem, IonTitle, IonToolbar } from '@ionic/angular';
import { finalize } from 'rxjs';
import { AuthService } from '../../auth/application/auth-service/auth-service';

@Component({
  imports: [
    ReactiveFormsModule,
    IonButton,
    IonContent,
    IonHeader,
    IonInput,
    IonItem,
    IonTitle,
    IonToolbar,
  ],
  selector: 'app-edit-profile-page',
  standalone: true,
  styleUrl: './edit-profile.scss',
  templateUrl: './edit-profile.html',
})
export class EditProfilePage implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private username: string | null = this.auth.getUser();

  readonly profileForm = new FormGroup({
    firstname: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    lastname: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
  });
  readonly passwordForm = new FormGroup({
    currentPassword: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    newPassword: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(8)] }),
    confirmPassword: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  }, { validators: this.passwordsMatch });
  errorMessage = '';
  isLoading = false;
  successMessage = '';

  ngOnInit(): void {
    this.loadProfile();
  }

  loadProfile(): void {
    this.username = this.auth.getUser();
    if (this.username === null) {
      this.errorMessage = 'Sign in again to edit your profile.';
      return;
    }

    this.isLoading = true;
    this.auth.getUserDetails(this.username).pipe(
      finalize(() => {
        this.isLoading = false;
      }),
    ).subscribe({
      next: (user) => {
        this.profileForm.setValue({
          firstname: user.firstname,
          lastname: user.lastname,
          email: user.email,
        });
      },
      error: () => {
        this.errorMessage = 'Unable to load your profile. Please try again.';
      },
    });
  }

  saveProfile(): void {
    if (this.profileForm.invalid || this.isLoading || this.username === null) {
      this.profileForm.markAllAsTouched();
      return;
    }

    this.errorMessage = '';
    this.successMessage = '';
    this.isLoading = true;
    this.auth.editProfile(this.username, this.profileForm.getRawValue()).pipe(
      finalize(() => {
        this.isLoading = false;
      }),
    ).subscribe({
      next: (status) => {
        const result = String(status);
        if (result === '0') {
          this.successMessage = 'Profile updated.';
        } else {
          this.errorMessage = result === '1'
            ? 'Invalid first name.'
            : result === '2'
              ? 'Invalid last name.'
              : 'Invalid email address.';
        }
      },
      error: () => {
        this.errorMessage = 'Unable to update your profile. Please try again.';
      },
    });
  }

  changePassword(): void {
    if (this.passwordForm.invalid || this.isLoading || this.username === null) {
      this.passwordForm.markAllAsTouched();
      this.errorMessage = this.passwordForm.hasError('passwordMismatch')
        ? 'New passwords do not match.'
        : 'Enter your current password and a new password of at least eight characters.';
      return;
    }

    const { currentPassword, newPassword } = this.passwordForm.getRawValue();
    this.errorMessage = '';
    this.successMessage = '';
    this.isLoading = true;
    this.auth.changePassword(this.username, { currentPassword, newPassword }).pipe(
      finalize(() => {
        this.isLoading = false;
      }),
    ).subscribe({
      next: (status) => {
        if (String(status) === '1') {
          this.successMessage = 'Password changed successfully.';
          this.passwordForm.reset({ currentPassword: '', newPassword: '', confirmPassword: '' });
        } else {
          this.errorMessage = 'The current password is invalid.';
        }
      },
      error: () => {
        this.errorMessage = 'Unable to change your password. Please try again.';
      },
    });
  }

  logout(): void {
    if (this.isLoading) {
      return;
    }

    this.errorMessage = '';
    this.isLoading = true;
    this.auth.logout().pipe(
      finalize(() => {
        this.isLoading = false;
      }),
    ).subscribe({
      next: () => {
        void this.router.navigateByUrl('/login');
      },
      error: () => {
        void this.router.navigateByUrl('/login', {
          state: { message: 'The server did not confirm logout; the local session was cleared.' },
        });
      },
    });
  }

  private passwordsMatch(control: AbstractControl): ValidationErrors | null {
    const newPassword = control.get('newPassword')?.value;
    const confirmPassword = control.get('confirmPassword')?.value;
    return newPassword === confirmPassword ? null : { passwordMismatch: true };
  }
}
