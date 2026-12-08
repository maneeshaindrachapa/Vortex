import { Page } from '@playwright/test';

/**
 * Database reset utility for E2E tests
 * Resets test database to clean state between test suites
 */

const API_BASE_URL = process.env['API_URL'] || 'http://localhost:8080';

export interface DbResetOptions {
  preserveUsers?: boolean;
  preserveBallots?: boolean;
}

/**
 * DatabaseHelper provides test database management
 */
export class DatabaseHelper {
  constructor(private page: Page) {}

  /**
   * Reset entire database to initial state
   * Note: Requires backend API endpoint for database reset
   */
  async resetDatabase(options: DbResetOptions = {}) {
    try {
      const response = await this.page.request.post(`${API_BASE_URL}/test/reset-db.php`, {
        data: {
          preserveUsers: options.preserveUsers || false,
          preserveBallots: options.preserveBallots || false,
        },
      });

      if (!response.ok()) {
        throw new Error(`Database reset failed: ${response.status()}`);
      }

      return response.json();
    } catch (error) {
      console.error('Failed to reset database:', error);
      throw error;
    }
  }

  /**
   * Seed database with test data
   */
  async seedTestData(fixtureFile: string) {
    try {
      const response = await this.page.request.post(`${API_BASE_URL}/test/seed-db.php`, {
        data: {
          fixture: fixtureFile,
        },
      });

      if (!response.ok()) {
        throw new Error(`Database seeding failed: ${response.status()}`);
      }

      return response.json();
    } catch (error) {
      console.error('Failed to seed database:', error);
      throw error;
    }
  }

  /**
   * Clear all votes while preserving ballots and users
   */
  async clearVotes() {
    try {
      const response = await this.page.request.post(`${API_BASE_URL}/test/clear-votes.php`);

      if (!response.ok()) {
        throw new Error(`Clear votes failed: ${response.status()}`);
      }

      return response.json();
    } catch (error) {
      console.error('Failed to clear votes:', error);
      throw error;
    }
  }

  /**
   * Delete all ballots (keeps users)
   */
  async deleteBallots() {
    try {
      const response = await this.page.request.post(`${API_BASE_URL}/test/delete-ballots.php`);

      if (!response.ok()) {
        throw new Error(`Delete ballots failed: ${response.status()}`);
      }

      return response.json();
    } catch (error) {
      console.error('Failed to delete ballots:', error);
      throw error;
    }
  }

  /**
   * Check database health (verify connection and schema)
   */
  async healthCheck(): Promise<boolean> {
    try {
      const response = await this.page.request.get(`${API_BASE_URL}/test/health.php`);
      return response.ok();
    } catch (error) {
      console.error('Database health check failed:', error);
      return false;
    }
  }
}

/**
 * GlobalSetup for Playwright
 * Run once before all test suites
 */
export async function globalSetup(page: Page) {
  const dbHelper = new DatabaseHelper(page);

  // Verify database is accessible
  const isHealthy = await dbHelper.healthCheck();
  if (!isHealthy) {
    throw new Error('Database is not accessible before test run');
  }

  // Reset database to clean state
  await dbHelper.resetDatabase();

  console.log('Database reset complete');
}

/**
 * GlobalTeardown for Playwright
 * Run once after all test suites
 */
export async function globalTeardown(page: Page) {
  const dbHelper = new DatabaseHelper(page);

  // Optional: Clean up after all tests
  // Uncomment to reset after test run
  // await dbHelper.resetDatabase();

  console.log('Test run complete');
}
