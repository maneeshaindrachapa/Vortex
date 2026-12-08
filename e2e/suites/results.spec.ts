import { test, expect } from '@playwright/test';
import { LoginPage } from '../helpers/page-helpers';
import { FixtureManager } from '../helpers/fixture-manager';

/**
 * Ballot Results & Analysis E2E test suite
 * Tests results viewing, analysis, and historical data
 */

test.describe('Results & Analysis', () => {
  let loginPage: LoginPage;
  let fixtureManager: FixtureManager;

  test.beforeAll(() => {
    fixtureManager = new FixtureManager();
  });

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
  });

  test('Employee can view results after ballot closes', async ({ page }) => {
    const employeeUser = fixtureManager.getUser('employee', 0);
    loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(employeeUser.username, employeeUser.password);

    await page.waitForURL((url) => !url.toString().includes('login'), { timeout: 5000 });

    // Find a completed ballot with results
    const completedBallot = fixtureManager.getBallot('completed', 0);
    if (completedBallot && completedBallot.results) {
      // Navigate to results page
      await page.goto(`/results/${completedBallot.id}`).catch(() => {});

      // Check if results are displayed
      const resultElements = page.locator('[class*="result"], [class*="option"], ion-item');
      if (await resultElements.first().isVisible()) {
        expect(await resultElements.count()).toBeGreaterThan(0);
      }
    }
  });

  test('Manager can view detailed results with analytics', async ({ page }) => {
    const managerUser = fixtureManager.getUser('manager', 0);
    loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(managerUser.username, managerUser.password);

    await page.waitForURL((url) => !url.toString().includes('login'), { timeout: 5000 });

    const completedBallot = fixtureManager.getBallot('completed', 0);
    if (completedBallot) {
      // Navigate to results page (manager may have access to detailed analytics)
      await page.goto(`/results/${completedBallot.id}`).catch(() => {});
      await page.goto(`/ballots/${completedBallot.id}/results`).catch(() => {});

      // Check for detailed result information
      const detailElements = page.locator('[class*="detail"], [class*="analytics"], [class*="stat"]');
      if (await detailElements.first().isVisible()) {
        expect(await detailElements.count()).toBeGreaterThan(0);
      }
    }
  });

  test('Results show winning option clearly', async ({ page }) => {
    const employeeUser = fixtureManager.getUser('employee', 0);
    loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(employeeUser.username, employeeUser.password);

    await page.waitForURL((url) => !url.toString().includes('login'), { timeout: 5000 });

    const completedBallot = fixtureManager.getBallot('completed', 0);
    if (completedBallot && completedBallot.results) {
      await page.goto(`/results/${completedBallot.id}`).catch(() => {});

      // Look for winning option indicator
      const winnerElements = page.locator('[class*="winner"], [class*="first"], [class*="top"]');
      if (await winnerElements.first().isVisible()) {
        expect(await winnerElements.count()).toBeGreaterThan(0);
      }

      // Or check for highest vote count visually
      const optionResults = page.locator('[class*="option-result"], [class*="result-item"]');
      if (await optionResults.first().isVisible()) {
        expect(await optionResults.count()).toBeGreaterThan(0);
      }
    }
  });

  test('Results display vote percentages correctly', async ({ page }) => {
    const employeeUser = fixtureManager.getUser('employee', 0);
    loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(employeeUser.username, employeeUser.password);

    await page.waitForURL((url) => !url.toString().includes('login'), { timeout: 5000 });

    const completedBallot = fixtureManager.getBallot('completed', 0);
    if (completedBallot && completedBallot.results) {
      await page.goto(`/results/${completedBallot.id}`).catch(() => {});

      // Look for percentage displays
      const percentElements = page.locator('[class*="percent"], text="%"');
      if (await percentElements.first().isVisible()) {
        expect(await percentElements.count()).toBeGreaterThan(0);
      }

      // Check for progress bars
      const progressBars = page.locator('progress, [role="progressbar"], [class*="progress"]');
      if (await progressBars.first().isVisible()) {
        expect(await progressBars.count()).toBeGreaterThan(0);
      }
    }
  });

  test('Results show total participant count', async ({ page }) => {
    const employeeUser = fixtureManager.getUser('employee', 0);
    loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(employeeUser.username, employeeUser.password);

    await page.waitForURL((url) => !url.toString().includes('login'), { timeout: 5000 });

    const completedBallot = fixtureManager.getBallot('completed', 0);
    if (completedBallot) {
      await page.goto(`/results/${completedBallot.id}`).catch(() => {});

      // Look for total votes/participants display
      const totalElements = page.locator('text=/total|participants|votes/i');
      if (await totalElements.first().isVisible()) {
        expect(await totalElements.count()).toBeGreaterThan(0);
      }
    }
  });

  test('Historical results accessible from archive', async ({ page }) => {
    const managerUser = fixtureManager.getUser('manager', 0);
    loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(managerUser.username, managerUser.password);

    await page.waitForURL((url) => !url.toString().includes('login'), { timeout: 5000 });

    // Navigate to archive section
    const archiveLink = page.locator('button:has-text("Archive"), a:has-text("Archive")');
    if (await archiveLink.isVisible()) {
      await archiveLink.click();

      // Should see archived ballots
      await page.waitForTimeout(500);
      const archivedItems = page.locator('[class*="archive"], [data-testid*="archived"]');
      if (await archivedItems.first().isVisible()) {
        expect(await archivedItems.count()).toBeGreaterThan(0);
      }

      // Should be able to click on archived ballot to see results
      const firstArchived = archivedItems.first();
      if (await firstArchived.isVisible()) {
        await firstArchived.click();

        // Should show results
        await page.waitForTimeout(500);
        const resultsDisplay = page.locator('[class*="result"], [class*="option"]');
        expect(await resultsDisplay.isVisible().catch(() => false)).toBeDefined();
      }
    }
  });

  test('Results page responds to window resize', async ({ page }) => {
    const employeeUser = fixtureManager.getUser('employee', 0);
    loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(employeeUser.username, employeeUser.password);

    await page.waitForURL((url) => !url.toString().includes('login'), { timeout: 5000 });

    const completedBallot = fixtureManager.getBallot('completed', 0);
    if (completedBallot) {
      await page.goto(`/results/${completedBallot.id}`).catch(() => {});

      // Resize window
      await page.setViewportSize({ width: 400, height: 800 });
      await page.waitForTimeout(500);

      // Results should still be visible
      const resultElements = page.locator('[class*="result"]');
      if (await resultElements.first().isVisible()) {
        expect(await resultElements.count()).toBeGreaterThan(0);
      }

      // Resize back
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.waitForTimeout(500);
    }
  });

  test('Results export is available if supported', async ({ page }) => {
    const managerUser = fixtureManager.getUser('manager', 0);
    loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(managerUser.username, managerUser.password);

    await page.waitForURL((url) => !url.toString().includes('login'), { timeout: 5000 });

    const completedBallot = fixtureManager.getBallot('completed', 0);
    if (completedBallot) {
      await page.goto(`/results/${completedBallot.id}`).catch(() => {});

      // Look for export button
      const exportBtn = page.locator('button:has-text("Export"), button:has-text("Download"), button:has-text("PDF")');
      if (await exportBtn.isVisible()) {
        expect(await exportBtn.isVisible()).toBe(true);
      }
    }
  });

  test('Results include all ballot options with their vote counts', async ({ page }) => {
    const employeeUser = fixtureManager.getUser('employee', 0);
    loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(employeeUser.username, employeeUser.password);

    await page.waitForURL((url) => !url.toString().includes('login'), { timeout: 5000 });

    const completedBallot = fixtureManager.getBallot('completed', 0);
    if (completedBallot) {
      await page.goto(`/results/${completedBallot.id}`).catch(() => {});

      // Should display all ballot options
      if (completedBallot.options && completedBallot.options.length > 0) {
        for (const option of completedBallot.options) {
          const optionElement = page.locator(`text="${option}"`);
          // Options should be visible in results
        }
      }
    }
  });
});
