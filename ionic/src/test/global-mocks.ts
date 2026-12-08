import { vi } from 'vitest';

/**
 * Global test mocks for Vortex Ionic application
 * Mocks HTTP client and API-related functionality
 */

// Mock API URL configuration
export const API_URL_TEST = 'http://localhost:8080/api/';
export const API_BASE_URL_TEST = 'http://localhost:8080/';

// Mock HttpClient interceptor environment
export interface MockEnvironment {
  apiBaseUrl: string;
  production: boolean;
}

export const mockEnvironment: MockEnvironment = {
  apiBaseUrl: API_BASE_URL_TEST,
  production: false,
};

// Mock HTTP response helpers
export function createMockHttpResponse<T>(data: T, status = 200) {
  return {
    status,
    statusText: status === 200 ? 'OK' : 'Error',
    headers: { 'content-type': 'application/json' },
    body: data,
  };
}

// Mock local storage helper
export function setMockLocalStorage(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value));
}

export function getMockLocalStorage(key: string): unknown {
  const value = localStorage.getItem(key);
  return value ? JSON.parse(value) : null;
}

export function clearMockLocalStorage() {
  localStorage.clear();
}

// Mock auth token for testing
export const MOCK_AUTH_TOKEN = 'test-token-' + Math.random().toString(36).substr(2, 9);

export function setMockAuthToken(token = MOCK_AUTH_TOKEN) {
  setMockLocalStorage('auth_token', token);
}

export function getMockAuthToken() {
  return getMockLocalStorage('auth_token');
}

// Mock user object
export interface MockUser {
  id: string;
  email: string;
  name: string;
  role: string;
}

export const mockUser: MockUser = {
  id: '1',
  email: 'test@example.com',
  name: 'Test User',
  role: 'employee',
};

// Mock fetch for API calls
export function mockFetch(response: unknown, status = 200) {
  globalThis.fetch = vi.fn(() =>
    Promise.resolve({
      ok: status >= 200 && status < 300,
      status,
      statusText: status === 200 ? 'OK' : 'Error',
      json: () => Promise.resolve(response),
      text: () => Promise.resolve(JSON.stringify(response)),
      headers: new Map([['content-type', 'application/json']]),
    } as unknown as Response)
  );
}

// Reset all mocks
export function resetAllMocks() {
  vi.clearAllMocks();
  clearMockLocalStorage();
  localStorage.clear();
  sessionStorage.clear();
}
