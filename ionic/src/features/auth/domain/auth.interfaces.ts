import { Observable } from 'rxjs';
import { User } from './user.model';

export interface IAuthService {
  login(email: string, password: string): Observable<{ token: string; user: User }>;
  signup(userData: Partial<User>): Observable<{ token: string; user: User }>;
  logout(): void;
  getCurrentUser(): Observable<User | null>;
  isAuthenticated(): boolean;
}

export interface ICredentials {
  email: string;
  password: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}
