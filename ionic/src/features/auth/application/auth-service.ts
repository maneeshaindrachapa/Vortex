import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable, finalize, map } from 'rxjs';
import { apiUrl } from '@core/http/api-url';
import {
  ApiStatus,
  Ballot,
  LoginResponse,
  Organization,
  PasswordDetails,
  UserDetails,
  UserProfile,
  UserSummary,
} from '@shared/types/api-types';
import { AuthTokenService } from './auth-token.service';

export interface LoginCredentials {
  username: string;
  password: string;
}

export interface UserRegistration {
  username: string;
  firstname: string;
  lastname: string;
  password: string;
  email: string;
  organizationID: number;
}

export interface CompanyRegistration {
  username: string;
  firstname: string;
  lastname: string;
  password: string;
  email: string;
  companyRegNo: string;
  companyName: string;
  address: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly tokens = inject(AuthTokenService);
  private username: string | null = null;
  private userType: number | null = null;

  setUser(username: string | null): void {
    this.username = username;
  }

  getUser(): string | null {
    return this.tokens.getToken() === null ? null : this.username;
  }

  getUserType(): number | null {
    return this.tokens.getToken() === null ? null : this.userType;
  }

  login(credentials: LoginCredentials): Observable<LoginResponse | string> {
    return this.http.post<unknown>(apiUrl('login.php'), {
      username: credentials.username,
      password: credentials.password,
    }).pipe(
      map((response) => {
        if (typeof response === 'string') {
          this.clearSession();
          return response;
        }

        if (!this.isLoginResponse(response)) {
          throw new Error('Invalid login response');
        }

        this.tokens.setToken(response.accessToken);
        this.username = response.username;
        this.userType = response.type;
        return response;
      }),
    );
  }

  register(credentials: UserRegistration): Observable<ApiStatus> {
    return this.http.post<ApiStatus>(apiUrl('signup.php'), credentials);
  }

  registerCompany(credentials: CompanyRegistration): Observable<ApiStatus> {
    return this.http.post<ApiStatus>(apiUrl('registerCompany.php'), {
      username: credentials.username,
      firstname: credentials.firstname,
      lastname: credentials.lastname,
      password: credentials.password,
      email: credentials.email,
      organizationRegNo: credentials.companyRegNo,
      organizationName: credentials.companyName,
      organizationAddress: credentials.address,
    });
  }

  loadOrganizations(): Observable<Organization[]> {
    return this.http.get<Organization[]>(apiUrl('organizationsLog.php'));
  }

  getVotingBallots(): Observable<Ballot[]> {
    return this.http.post<Ballot[]>(apiUrl('getVotingBallots.php'), {
      username: this.requireUser(),
    });
  }

  getEmployeeVotingBallots(username: string): Observable<Ballot[]> {
    return this.http.post<Ballot[]>(
      apiUrl('EmployeeVotings/getEmployeeVotingBallots.php'),
      { username },
    );
  }

  getUserDetails(username: string): Observable<UserDetails> {
    return this.http.post<UserDetails>(apiUrl('getUserDetails.php'), { username });
  }

  editProfile(username: string, userDetails: UserProfile): Observable<ApiStatus> {
    return this.http.post<ApiStatus>(apiUrl('editProfile.php'), { username, userDetails });
  }

  changePassword(username: string, passwordDetails: PasswordDetails): Observable<ApiStatus> {
    return this.http.post<ApiStatus>(apiUrl('changePassword.php'), { username, passwordDetails });
  }

  getRequestNo(username: string): Observable<number> {
    return this.http.post<number>(apiUrl('getRequestNo.php'), { username });
  }

  getUnacceptedUsers(username: string): Observable<UserSummary[]> {
    return this.http.post<UserSummary[]>(apiUrl('getUnacceptedUsers.php'), { username });
  }

  acceptUser(username: string): Observable<boolean> {
    return this.http.post<boolean>(apiUrl('acceptUser.php'), { username });
  }

  getUnacceptedOrganizations(): Observable<Organization[]> {
    return this.http.get<Organization[]>(apiUrl('getUnacceptedOrganizations.php'));
  }

  acceptOrganization(organizationId: number): Observable<boolean> {
    return this.http.post<boolean>(apiUrl('acceptOrganization.php'), {
      oraganizationID: organizationId,
    });
  }

  logout(): Observable<boolean> {
    return this.http.post<boolean>(apiUrl('logout.php'), {}).pipe(
      finalize(() => this.clearSession()),
    );
  }

  private requireUser(): string {
    if (this.username === null) {
      throw new Error('No authenticated user');
    }

    return this.username;
  }

  private clearSession(): void {
    this.tokens.clear();
    this.username = null;
    this.userType = null;
  }

  private isLoginResponse(response: unknown): response is LoginResponse {
    if (typeof response !== 'object' || response === null) {
      return false;
    }

    const login = response as Partial<LoginResponse>;
    return typeof login.username === 'string'
      && typeof login.firstname === 'string'
      && typeof login.lastname === 'string'
      && typeof login.email === 'string'
      && typeof login.type === 'number'
      && (typeof login.organizationID === 'number' || login.organizationID === null)
      && typeof login.accepted === 'number'
      && typeof login.accessToken === 'string'
      && login.accessToken.length > 0;
  }
}
