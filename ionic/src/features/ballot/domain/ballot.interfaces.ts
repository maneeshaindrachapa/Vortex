import { Observable } from 'rxjs';
import { Ballot, BallotResult } from './ballot.models';

export interface IBallotService {
  createBallot(ballot: Partial<Ballot>): Observable<Ballot>;
  getBallots(): Observable<Ballot[]>;
  getBallot(id: string): Observable<Ballot>;
  castVote(ballotId: string, optionId: string): Observable<boolean>;
  getResults(ballotId: string): Observable<BallotResult>;
  closeBallot(id: string): Observable<boolean>;
}
