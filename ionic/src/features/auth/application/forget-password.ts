import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { apiUrl } from '@core/http/api-url';

@Injectable({ providedIn: 'root' })
export class PasswordRecoveryService {
  private readonly http = inject(HttpClient);

  sendEmail(email: string): Observable<string> {
    return this.http.post<string>(
      apiUrl('forgetpassword/forgetpassword.php'),
      { email },
    );
  }

  checkCode(email: string, code: string): Observable<string> {
    return this.http.post<string>(
      apiUrl('forgetpassword/checkCode.php'),
      { email, code },
    );
  }

  changePassword(email: string, code: string, password: string): Observable<boolean> {
    return this.http.post<boolean>(
      apiUrl('forgetpassword/changePassword.php'),
      { email, code, password },
    );
  }
}
