import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { apiUrl } from '@core/http/api-url';
import { ApiStatus, UserSummary } from '@shared/types/api-types';

@Injectable({ providedIn: 'root' })
export class EmployeeAddBallotService {
  private readonly http = inject(HttpClient);

  getUsers(organizationId: number, ballotId: number): Observable<UserSummary[]> {
    return this.http.post<UserSummary[]>(
      apiUrl('AddUsersToVotingBallot/getUsers.php'),
      { organizationID: organizationId, ballotID: ballotId },
    );
  }

  addUserToBallot(username: string, ballotId: number): Observable<ApiStatus> {
    return this.http.post<ApiStatus>(
      apiUrl('AddUsersToVotingBallot/addUsers.php'),
      { username, ballotID: ballotId },
    );
  }

  removeUserFromBallot(
    username: string,
    organizationId: number,
    ballotId: number,
  ): Observable<boolean> {
    return this.http.post<boolean>(
      apiUrl('AddUsersToVotingBallot/removeVoters.php'),
      { username, organizationID: organizationId, ballotID: ballotId },
    );
  }

  getVoters(organizationId: number, ballotId: number): Observable<UserSummary[]> {
    return this.http.post<UserSummary[]>(
      apiUrl('AddUsersToVotingBallot/getVoters.php'),
      { organizationID: organizationId, ballotID: ballotId },
    );
  }
}
