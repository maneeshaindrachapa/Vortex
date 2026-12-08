import { expect, type Page } from '@playwright/test';

/**
 * API client helper for Vortex E2E tests
 * Abstracts HTTP requests to backend API
 */

const API_BASE_URL = process.env['API_URL'] || 'http://localhost:8080';

export interface TestUser {
  username: string;
  password: string;
  type: number;
}

/**
 * ApiClient provides typed helpers for API interactions
 * Used by page helpers and test suites
 */
export class ApiClient {
  constructor(private page: Page) {}

  /**
   * Perform login via API
   * Returns auth token for use in subsequent requests
   */
  async login(user: TestUser): Promise<string> {
    const response = await this.page.request.post(`${API_BASE_URL}/login.php`, {
      data: {
        username: user.username,
        password: user.password,
      },
    });

    expect(response.ok()).toBeTruthy();
    const data = await response.json();
    return data.accessToken;
  }

  /**
   * Perform logout via API
   */
  async logout(token: string): Promise<void> {
    const response = await this.page.request.post(`${API_BASE_URL}/logout.php`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    expect(response.ok()).toBeTruthy();
  }

  /**
   * Fetch voting ballots
   */
  async getVotingBallots(token: string) {
    const response = await this.page.request.get(`${API_BASE_URL}/getVotingBallots.php`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    expect(response.ok()).toBeTruthy();
    return response.json();
  }

  /**
   * Create a new voting ballot
   */
  async createBallot(token: string, ballotData: Record<string, unknown>) {
    const response = await this.page.request.post(`${API_BASE_URL}/addBallot.php`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      data: ballotData,
    });

    expect(response.ok()).toBeTruthy();
    return response.json();
  }

  /**
   * Submit vote via API
   */
  async submitVote(token: string, ballotId: number, choice: string) {
    const response = await this.page.request.post(`${API_BASE_URL}/submitBallot.php`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      data: {
        ballotID: ballotId,
        choice,
      },
    });

    expect(response.ok()).toBeTruthy();
    return response.json();
  }
}
