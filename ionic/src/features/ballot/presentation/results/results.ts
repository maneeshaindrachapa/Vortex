import { HttpErrorResponse } from '@angular/common/http';
import { Location } from '@angular/common';
import { AfterViewInit, Component, ElementRef, OnDestroy, OnInit, ViewChild, inject } from '@angular/core';
import { IonButton, IonCard, IonCardContent, IonCardHeader, IonContent, IonHeader, IonText, IonTitle, IonToolbar } from '@ionic/angular';
import Chart from 'chart.js/auto';
import { EMPTY, Observable, finalize, switchMap, throwError } from 'rxjs';
import { Ballot, VotingOption } from '@shared/types/api-types';
import { AuthService } from '../../auth/application/auth-service/auth-service';
import { BallotService } from '../application/ballot-service/ballot-service';

@Component({
  imports: [IonButton, IonCard, IonCardContent, IonCardHeader, IonContent, IonHeader, IonText, IonTitle, IonToolbar],
  selector: 'app-results-page',
  standalone: true,
  styleUrl: './results.scss',
  templateUrl: './results.html',
})
export class ResultsPage implements OnInit, AfterViewInit, OnDestroy {
  private readonly auth = inject(AuthService);
  private readonly ballotApi = inject(BallotService);
  private readonly location = inject(Location);
  private ballotId: number | null = null;
  private charts: Chart[] = [];
  private viewReady = false;

  @ViewChild('barCanvas') private barCanvas?: ElementRef<HTMLCanvasElement>;
  @ViewChild('doughnutCanvas') private doughnutCanvas?: ElementRef<HTMLCanvasElement>;
  @ViewChild('pieCanvas') private pieCanvas?: ElementRef<HTMLCanvasElement>;

  errorMessage = '';
  isLoading = false;
  isEmpty = false;
  options: VotingOption[] = [];
  resultCounts: number[] = [];

  ngOnInit(): void {
    this.ballotId = this.stateId(this.location.getState());
    this.loadResults();
  }

  ngAfterViewInit(): void {
    this.viewReady = true;
    this.renderCharts();
  }

  ngOnDestroy(): void {
    this.destroyCharts();
  }

  loadResults(): void {
    if (this.isLoading) {
      return;
    }
    if (this.ballotId === null) {
      this.errorMessage = 'A valid ballot is required to view results.';
      return;
    }
    const ballotId = this.ballotId;

    const ballots = this.availableBallots();
    if (ballots === null) {
      return;
    }

    this.errorMessage = '';
    this.isEmpty = false;
    this.options = [];
    this.resultCounts = [];
    this.destroyCharts();
    this.isLoading = true;

    ballots.pipe(
      switchMap((listed) => {
        const ballot = listed.find((candidate) => Number(candidate.votingBallotID) === ballotId);
        if (ballot === undefined) {
          return throwError(() => new Error('ballot-not-authorized'));
        }
        if (!this.hasEnded(ballot)) {
          return throwError(() => new Error('ballot-not-ended'));
        }

        return this.ballotApi.getVotingOptions(ballotId).pipe(
          switchMap((options) => {
            this.options = options;
            if (options.length === 0) {
              this.isEmpty = true;
              return EMPTY;
            }

            return this.ballotApi.getResults(ballotId, options.map((option) => Number(option.votingoptionID))).pipe(
              switchMap((counts) => this.validCounts(counts, options.length)
                ? [counts]
                : throwError(() => new Error('invalid-result-counts'))),
            );
          }),
        );
      }),
      finalize(() => {
        this.isLoading = false;
        this.renderCharts();
      }),
    ).subscribe({
      next: (counts) => {
        this.resultCounts = counts;
        this.renderCharts();
      },
      error: (error: unknown) => {
        this.errorMessage = this.accessError(error);
      },
    });
  }

  private availableBallots(): Observable<Ballot[]> | null {
    const userType = this.auth.getUserType();
    if (userType === 2) {
      return this.auth.getVotingBallots();
    }
    if (userType === 1) {
      const username = this.auth.getUser();
      if (username !== null) {
        return this.auth.getEmployeeVotingBallots(username);
      }
    }

    this.errorMessage = 'Sign in with an authorized account to view results.';
    return null;
  }

  private hasEnded(ballot: Ballot): boolean {
    const end = Date.parse(`${ballot.endDate}T${ballot.endTime}Z`);
    return Number.isFinite(end) && end <= Date.now();
  }

  private validCounts(counts: number[], optionCount: number): boolean {
    return Array.isArray(counts)
      && counts.length === optionCount
      && counts.every((count) => Number.isSafeInteger(count) && count >= 0);
  }

  private accessError(error: unknown): string {
    if (error instanceof HttpErrorResponse && error.status === 403) {
      return 'You are not authorized to view these results.';
    }
    if (error instanceof Error && error.message === 'ballot-not-authorized') {
      return 'You are not authorized to view this ballot.';
    }
    if (error instanceof Error && error.message === 'ballot-not-ended') {
      return 'Results are available only after the ballot has ended.';
    }
    return 'Unable to load results. Please retry.';
  }

  private renderCharts(): void {
    if (!this.viewReady || this.isLoading || this.errorMessage || this.isEmpty || this.options.length === 0) {
      return;
    }
    const barCanvas = this.barCanvas?.nativeElement;
    const doughnutCanvas = this.doughnutCanvas?.nativeElement;
    const pieCanvas = this.pieCanvas?.nativeElement;
    if (barCanvas === undefined || doughnutCanvas === undefined || pieCanvas === undefined) {
      return;
    }

    this.destroyCharts();
    const labels = this.options.map((option) => option.votingoptionName);
    const backgroundPalette = [
      'rgba(199, 0, 57, 0.4)',
      'rgba(26, 82, 118, 0.4)',
      'rgba(241, 196, 15, 0.4)',
      'rgba(29, 131, 72, 0.4)',
      'rgba(81, 90, 90, 0.4)',
      'rgba(125, 60, 152, 0.4)',
    ];
    const borderPalette = [
      'rgba(199, 0, 57, 1)',
      'rgba(26, 82, 118, 1)',
      'rgba(241, 196, 15, 1)',
      'rgba(29, 131, 72, 1)',
      'rgba(81, 90, 90, 1)',
      'rgba(125, 60, 152, 1)',
    ];
    const fills = labels.map((_, index) => backgroundPalette[index % backgroundPalette.length]);
    const borders = labels.map((_, index) => borderPalette[index % borderPalette.length]);
    const values = [...this.resultCounts];

    this.charts = [
      new Chart(barCanvas, {
        type: 'bar',
        data: {
          labels,
          datasets: [{ label: 'Votes', data: values, backgroundColor: fills, borderColor: borders, borderWidth: 1 }],
        },
        options: { responsive: true, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } },
      }),
      new Chart(doughnutCanvas, {
        type: 'doughnut',
        data: { labels, datasets: [{ label: 'Votes', data: values, backgroundColor: fills }] },
        options: { responsive: true },
      }),
      new Chart(pieCanvas, {
        type: 'pie',
        data: { labels, datasets: [{ label: 'Votes', data: values, backgroundColor: fills }] },
        options: { responsive: true },
      }),
    ];
  }

  private destroyCharts(): void {
    for (const chart of this.charts) {
      chart.destroy();
    }
    this.charts = [];
  }

  private stateId(state: unknown): number | null {
    if (typeof state !== 'object' || state === null || !('ballotId' in state)) {
      return null;
    }
    const value = state.ballotId;
    if (typeof value !== 'number' && typeof value !== 'string') {
      return null;
    }
    const id = Number(value);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  }
}
