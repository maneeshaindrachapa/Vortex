import { Component, inject, OnInit } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { IonButton, IonContent, IonHeader, IonInput, IonItem, IonSelect, IonSelectOption, IonSpinner, IonTitle, IonToolbar } from '@ionic/angular';
import { finalize } from 'rxjs';
import { Organization } from '../../providers/api-types';
import { AuthService } from '../../providers/auth-service/auth-service';

@Component({
  imports: [
    ReactiveFormsModule,
    IonButton,
    IonContent,
    IonHeader,
    IonInput,
    IonItem,
    IonSelect,
    IonSelectOption,
    IonSpinner,
    IonTitle,
    IonToolbar,
  ],
  selector: 'app-sign-up-page',
  standalone: true,
  styleUrl: './sign-up.scss',
  templateUrl: './sign-up.html',
})
export class SignUpPage implements OnInit {
  private readonly auth = inject(AuthService);

  readonly form = new FormGroup({
    firstname: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    lastname: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
    username: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(8)] }),
    organizationID: new FormControl<number | null>(null, {
      validators: [Validators.required, Validators.min(1)],
    }),
  });
  organizations: Organization[] = [];
  errorMessage = '';
  isLoadingOrganizations = false;
  isSubmitting = false;
  successMessage = '';

  ngOnInit(): void {
    this.loadOrganizations();
  }

  loadOrganizations(): void {
    this.isLoadingOrganizations = true;
    this.auth.loadOrganizations().pipe(
      finalize(() => {
        this.isLoadingOrganizations = false;
      }),
    ).subscribe({
      next: (organizations) => {
        this.organizations = organizations;
      },
      error: () => {
        this.errorMessage = 'Unable to load organizations. Please try again.';
      },
    });
  }

  register(): void {
    if (this.form.invalid || this.isSubmitting) {
      this.form.markAllAsTouched();
      return;
    }

    const values = this.form.getRawValue();
    const organizationID = Number(values.organizationID);
    if (!Number.isSafeInteger(organizationID) || organizationID < 1) {
      this.errorMessage = 'Select an organization to continue.';
      return;
    }

    this.errorMessage = '';
    this.successMessage = '';
    this.isSubmitting = true;
    this.auth.register({ ...values, organizationID }).pipe(
      finalize(() => {
        this.isSubmitting = false;
      }),
    ).subscribe({
      next: (status) => {
        const result = String(status);
        if (result === '4') {
          this.successMessage = 'Account created. It is awaiting organization approval.';
          this.form.reset({ firstname: '', lastname: '', email: '', username: '', password: '', organizationID: null });
          return;
        }

        this.errorMessage = this.registrationError(result);
      },
      error: () => {
        this.errorMessage = 'Unable to create the account. Please try again.';
      },
    });
  }

  private registrationError(status: string): string {
    const messages: Record<string, string> = {
      '1': 'Invalid first name.',
      '2': 'Invalid last name.',
      '3': 'Invalid email address.',
      '5': 'This username is already used.',
      '6': 'This email is already used.',
    };
    return messages[status] ?? 'There was a problem creating the account.';
  }
}
