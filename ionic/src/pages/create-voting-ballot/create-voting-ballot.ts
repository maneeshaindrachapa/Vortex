import { Component, inject } from '@angular/core';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { IonButton, IonContent, IonHeader, IonInput, IonItem, IonText, IonTitle, IonToolbar } from '@ionic/angular';
import { finalize } from 'rxjs';
import { BallotDetails } from '../../providers/api-types';
import { BallotService } from '../../providers/ballot-service/ballot-service';

const nonBlank: ValidatorFn = (control): ValidationErrors | null =>
  typeof control.value === 'string' && control.value.trim().length > 0 ? null : { blank: true };

const twelveHourStep: ValidatorFn = (control): ValidationErrors | null => {
  const hours = Number(control.value);
  return Number.isInteger(hours) && hours >= 12 && hours % 12 === 0 ? null : { step: 12 };
};

@Component({
  imports: [ReactiveFormsModule, IonButton, IonContent, IonHeader, IonInput, IonItem, IonText, IonTitle, IonToolbar],
  selector: 'app-create-voting-ballot-page',
  standalone: true,
  styleUrl: './create-voting-ballot.scss',
  templateUrl: './create-voting-ballot.html',
})
export class CreateVotingBallotPage {
  private readonly ballotApi = inject(BallotService);
  private readonly router = inject(Router);

  readonly minStartDate = new Date().toISOString().slice(0, 10);
  readonly optionNames = new FormArray<FormControl<string>>([]);
  readonly ballotForm = new FormGroup({
    ballotName: new FormControl('', { nonNullable: true, validators: [Validators.required, nonBlank] }),
    ballotDescription: new FormControl('', { nonNullable: true, validators: [Validators.required, nonBlank] }),
    startDate: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    startTime: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    holdingHours: new FormControl<number | string>(12, { nonNullable: true, validators: [Validators.required, twelveHourStep] }),
    url: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/^https?:\/\/\S+$/i)],
    }),
    noOfOptions: new FormControl<number | string>(1, {
      nonNullable: true,
      validators: [Validators.required, Validators.min(1), Validators.max(5)],
    }),
  });

  errorMessage = '';
  isSubmitting = false;
  successMessage = '';

  constructor() {
    this.setOptionCount(1);
  }

  setOptionCount(value: number | string | null | undefined): void {
    const count = Number(value);
    if (!Number.isInteger(count) || count < 1 || count > 5) {
      this.optionNames.clear();
      return;
    }

    while (this.optionNames.length < count) {
      this.optionNames.push(new FormControl('', { nonNullable: true, validators: [Validators.required, nonBlank] }));
    }
    while (this.optionNames.length > count) {
      this.optionNames.removeAt(this.optionNames.length - 1);
    }
  }

  createBallot(): void {
    if (this.isSubmitting) {
      return;
    }

    const scheduledStart = this.utcTimestamp(
      this.ballotForm.controls.startDate.value,
      this.ballotForm.controls.startTime.value,
    );
    if (this.ballotForm.invalid || this.optionNames.invalid || this.optionNames.length !== Number(this.ballotForm.controls.noOfOptions.value)) {
      this.ballotForm.markAllAsTouched();
      this.optionNames.markAllAsTouched();
      this.errorMessage = 'Complete every ballot field and option before submitting.';
      return;
    }
    if (scheduledStart === null || scheduledStart <= Date.now()) {
      this.errorMessage = 'Choose a valid ballot start time in the future (UTC).';
      return;
    }

    const values = this.ballotForm.getRawValue();
    const details: BallotDetails = {
      ballotName: values.ballotName.trim(),
      ballotDescription: values.ballotDescription.trim(),
      startDate: values.startDate,
      startTime: values.startTime.length === 5 ? `${values.startTime}:00` : values.startTime,
      holdingHours: Number(values.holdingHours),
      url: values.url.trim(),
    };
    const options = this.optionNames.controls.map((control) => control.value.trim());

    this.errorMessage = '';
    this.successMessage = '';
    this.isSubmitting = true;
    this.ballotApi.createVotingBallot(details, options.length, options).pipe(
      finalize(() => {
        this.isSubmitting = false;
      }),
    ).subscribe({
      next: (created) => {
        if (!created) {
          this.errorMessage = 'The ballot could not be created. Please review the details and retry.';
          return;
        }

        this.successMessage = 'Voting ballot created.';
        void this.router.navigateByUrl('/manager-home');
      },
      error: () => {
        this.errorMessage = 'Unable to create the ballot. Please try again.';
      },
    });
  }

  private utcTimestamp(date: string, time: string): number | null {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}(?::\d{2})?$/.test(time)) {
      return null;
    }

    const normalizedTime = time.length === 5 ? `${time}:00` : time;
    const timestamp = Date.parse(`${date}T${normalizedTime}Z`);
    if (!Number.isFinite(timestamp)) {
      return null;
    }

    const parsed = new Date(timestamp).toISOString();
    return parsed.slice(0, 10) === date && parsed.slice(11, 19) === normalizedTime ? timestamp : null;
  }
}
