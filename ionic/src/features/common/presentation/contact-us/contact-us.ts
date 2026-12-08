import { Component, inject } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { IonButton, IonContent, IonHeader, IonInput, IonItem, IonTitle, IonToolbar } from '@ionic/angular';
import { finalize } from 'rxjs';
import { ApiStatus } from '@shared/types/api-types';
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
  selector: 'app-contact-us-page',
  standalone: true,
  styleUrl: './contact-us.scss',
  templateUrl: './contact-us.html',
})
export class ContactUsPage {
  private readonly auth = inject(AuthService);

  readonly form = new FormGroup({
    firstname: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    lastname: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
    username: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(8)] }),
    companyRegNo: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    companyName: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    address: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });
  errorMessage = '';
  helpVisible = false;
  isSubmitting = false;
  successMessage = '';

  register(): void {
    if (this.form.invalid || this.isSubmitting) {
      this.form.markAllAsTouched();
      return;
    }

    this.errorMessage = '';
    this.successMessage = '';
    this.isSubmitting = true;
    this.auth.registerCompany(this.form.getRawValue()).pipe(
      finalize(() => {
        this.isSubmitting = false;
      }),
    ).subscribe({
      next: (status) => {
        const message = this.registrationMessage(status);
        if (String(status) === '7') {
          this.successMessage = message;
          this.form.reset({
            firstname: '',
            lastname: '',
            email: '',
            username: '',
            password: '',
            companyRegNo: '',
            companyName: '',
            address: '',
          });
        } else {
          this.errorMessage = message;
        }
      },
      error: () => {
        this.errorMessage = 'Unable to send the organization details. Please try again.';
      },
    });
  }

  toggleHelp(): void {
    this.helpVisible = !this.helpVisible;
  }

  private registrationMessage(status: ApiStatus): string {
    const messages: Record<string, string> = {
      '1': 'Invalid first name.',
      '2': 'Invalid last name.',
      '3': 'Invalid email address.',
      '4': 'This username is already in use.',
      '5': 'This email is already in use.',
      '6': 'The organization is already registered.',
      '7': 'Details are sent for organization approval.',
      '8': 'The registration details are incomplete or invalid.',
    };
    return messages[String(status)] ?? 'There was a problem sending the organization details.';
  }
}
