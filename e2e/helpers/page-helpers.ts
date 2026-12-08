import { expect, type Page } from '@playwright/test';
import { ApiClient, type TestUser } from './api-client';

/**
 * Page helpers for Vortex E2E tests
 * Abstracts Ionic component interactions
 */

export class LoginPage {
  constructor(private page: Page) {}

  async goto() {
    await this.page.goto('/login');
    await this.page.waitForLoadState('networkidle');
  }

  async login(username: string, password: string) {
    await this.page.fill('ion-input[formControlName="username"]', username);
    await this.page.fill('ion-input[formControlName="password"]', password);
    await this.page.click('ion-button[type="submit"]');
    await this.page.waitForURL('**/*-home');
  }

  async getErrorMessage(): Promise<string> {
    const error = this.page.locator('ion-label:has-text("Invalid")');
    return error.textContent() || '';
  }
}

export class ManagerHomePage {
  constructor(private page: Page) {}

  async goto() {
    await this.page.goto('/manager-home');
    await this.page.waitForLoadState('networkidle');
  }

  async getBallotCount(): Promise<number> {
    const ballots = await this.page.locator('ion-card').count();
    return ballots;
  }

  async openBallot(index: number) {
    const ballots = this.page.locator('ion-card');
    await ballots.nth(index).click();
    await this.page.waitForURL('**/voting/**');
  }

  async createBallot(title: string, options: string[]) {
    await this.page.click('ion-button:has-text("Create")');
    await this.page.fill('ion-input[formControlName="title"]', title);

    for (let i = 0; i < options.length; i++) {
      const input = this.page.locator(`ion-input[formControlName="option${i}"]`);
      await input.fill(options[i]);
    }

    await this.page.click('ion-button[type="submit"]');
    await this.page.waitForURL('/manager-home');
  }

  async deleteBallot(index: number) {
    const ballots = this.page.locator('[data-testid="ballot-card"]');
    const deleteBtn = ballots.nth(index).locator('ion-button[color="danger"]');
    await deleteBtn.click();
    await this.page.click('ion-button:has-text("Confirm")');
  }
}

export class VotingPage {
  constructor(private page: Page) {}

  async getCurrentBallotTitle(): Promise<string> {
    const title = this.page.locator('ion-title');
    return title.textContent() || '';
  }

  async selectOption(optionIndex: number) {
    const options = this.page.locator('ion-radio');
    await options.nth(optionIndex).click();
  }

  async submitVote() {
    await this.page.click('ion-button[type="submit"]');
    await this.page.waitForURL('**/results/**');
  }

  async canVote(): Promise<boolean> {
    const submitBtn = this.page.locator('ion-button[type="submit"]');
    return !submitBtn.isDisabled();
  }
}

export class EmployeeHomePage {
  constructor(private page: Page) {}

  async goto() {
    await this.page.goto('/employee-home');
    await this.page.waitForLoadState('networkidle');
  }

  async getAvailableBallots(): Promise<number> {
    const ballots = this.page.locator('[data-testid="ballot-item"]');
    return ballots.count();
  }

  async viewBallot(index: number) {
    const ballots = this.page.locator('[data-testid="ballot-item"]');
    await ballots.nth(index).click();
    await this.page.waitForURL('**/voting/**');
  }

  async getNotificationMessage(): Promise<string | null> {
    const notification = this.page.locator('ion-alert');
    if (await notification.isVisible()) {
      return notification.textContent();
    }
    return null;
  }
}

/**
 * CommonPageHelpers provides shared functionality across all pages
 */
export class CommonPageHelpers {
  constructor(private page: Page) {}

  async logout() {
    // Open menu
    await this.page.click('ion-menu-button');
    await this.page.click('ion-item:has-text("Logout")');

    // Confirm logout if dialog appears
    const confirmBtn = this.page.locator('ion-button:has-text("Yes")');
    if (await confirmBtn.isVisible()) {
      await confirmBtn.click();
    }

    await this.page.waitForURL('/login');
  }

  async getCurrentUrl(): Promise<string> {
    return this.page.url();
  }

  async isAuthenticated(): Promise<boolean> {
    // Check if user is not on login page
    return !this.page.url().includes('/login');
  }

  async waitForApiRequest(urlPattern: string | RegExp) {
    return this.page.waitForResponse((response) =>
      response.url().match(urlPattern) && response.ok()
    );
  }

  async getToastMessage(): Promise<string | null> {
    const toast = this.page.locator('ion-toast');
    if (await toast.isVisible()) {
      return toast.textContent();
    }
    return null;
  }
}
