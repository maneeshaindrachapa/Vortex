import { Observable } from 'rxjs';

export interface IProfileService {
  getProfile(): Observable<unknown>;
  updateProfile(profile: unknown): Observable<unknown>;
}
