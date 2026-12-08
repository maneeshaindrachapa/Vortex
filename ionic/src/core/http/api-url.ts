import { environment } from '../../environments/environment';

export const apiBaseUrl = `${environment.apiBaseUrl.replace(/\/+$/, '')}/`;

export function apiUrl(path: string): string {
  return `${apiBaseUrl}${path.replace(/^\/+/, '')}`;
}
