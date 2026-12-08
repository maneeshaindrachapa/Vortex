import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { apiUrl } from '@core/http/api-url';
import { ApiStatus, BallotDetails, VotingOption } from '@shared/types/api-types';
import { AuthService } from '../../auth/application/auth-service/auth-service';

@Injectable({ providedIn: 'root' })
export class BallotService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  getVotingOptions(votingBallotId: number): Observable<VotingOption[]> {
    return this.http.post<VotingOption[]>(
      apiUrl('EmployeeVotings/getVotingOptions.php'),
      { votingballotID: votingBallotId },
    );
  }

  getResults(votingBallotId: number, votingOptionIds: number[]): Observable<number[]> {
    return this.http.post<number[]>(
      apiUrl('EmployeeVotings/getResults.php'),
      {
        votingballotID: votingBallotId,
        votingoptionIDs: votingOptionIds.map((votingoptionID) => ({ votingoptionID })),
      },
    );
  }

  employeeAddVote(votingBallotId: number, votingOptionId: number): Observable<boolean> {
    return this.http.post<boolean>(
      apiUrl('EmployeeVotings/AddEmployeeVote.php'),
      {
        votingBallotID: votingBallotId,
        username: this.requireUser(),
        votingoptionID: votingOptionId,
      },
    );
  }

  createVotingBallot(
    ballotDetails: BallotDetails,
    noOfOptions: number,
    ballotOptionsContainer: string[],
  ): Observable<boolean> {
    return this.http.post<boolean>(apiUrl('createBallot.php'), {
      username: this.requireUser(),
      ballotName: ballotDetails.ballotName,
      ballotDescription: ballotDetails.ballotDescription,
      startDate: ballotDetails.startDate,
      startTime: ballotDetails.startTime,
      holdingHours: ballotDetails.holdingHours,
      url: ballotDetails.url,
      noOfOptions,
      ballotOptionsContainer,
    });
  }

  checkSecurity(
    votingBallotId: number,
    publicSecurityKey: string,
    privateSecurityKey: string,
  ): Observable<boolean> {
    return this.http.post<boolean>(apiUrl('checkSec.php'), {
      votingballotID: votingBallotId,
      publicSecurityKey,
      privateSecurityKey,
      username: this.requireUser(),
    });
  }

  sendMail(votingBallotId: number): Observable<ApiStatus> {
    return this.http.post<ApiStatus>(apiUrl('sendMail.php'), {
      votingBallotID: votingBallotId,
      username: this.requireUser(),
    });
  }

  removeBallot(votingBallotId: number): Observable<boolean> {
    return this.http.post<boolean>(apiUrl('removeBallot.php'), {
      votingBallotID: votingBallotId,
    });
  }

  private requireUser(): string {
    const username = this.auth.getUser();
    if (username === null) {
      throw new Error('No authenticated user');
    }

    return username;
  }
}
