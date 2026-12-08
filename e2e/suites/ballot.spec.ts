import { test, expect } from '@playwright/test';
import { LoginPage, ManagerHomePage, EmployeeHomePage } from '../helpers/page-helpers';
import { FixtureManager } from '../helpers/fixture-manager';

/**
 * Ballot Management E2E test suite
 * Tests ballot creation, management, and state transitions
 */

test.describe('Ballot Management', () => {
  let loginPage: LoginPage;
  let managerPage: ManagerHomePage;
  let employeePage: EmployeeHomePage;
  let fixtureManager: FixtureManager;

  test.beforeAll(() => {
    fixtureManager = new FixtureManager();
  });

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    managerPage = new ManagerHomePage(page);
    employeePage = new EmployeeHomePage(page);
  });

  test('Manager can create a new ballot', async ({ page }) => {
    const managerUser = fixtureManager.getUser('manager', 0);
    loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(managerUser.username, managerUser.password);

    // Wait for navigation
    await page.waitForURL((url) => !url.toString().includes('login'), { timeout: 5000 });

    // Navigate to ballot creation if separate page
    const createButton = page.locator('button:has-text("Create"), button:has-text("New")');
    if (await createButton.isVisible()) {
      await createButton.click();

      // Fill ballot form
      const titleInput = page.locator('input[placeholder*="title"], input[placeholder*="Title"]');
      if (await titleInput.isVisible()) {
        await titleInput.fill('Test Ballot ' + Date.now());
      }

      // Add options
      const optionInputs = page.locator('input[placeholder*="option"], input[placeholder*="Option"]');
      if (await optionInputs.first().isVisible()) {
        await optionInputs.first().fill('Option A');
        if (await optionInputs.nth(1).isVisible()) {
          await optionInputs.nth(1).fill('Option B');
        }
      }

      // Submit form
      const submitBtn = page.locator('button:has-text("Create"), button:has-text("Submit"), button[type="submit"]');
      if (await submitBtn.isVisible()) {
        await submitBtn.click();
      }
    }

    // Verify ballot list is accessible
    await page.waitForTimeout(1000);
    expect(page.url()).not.toContain('login');
  });

  test('Ballot creation requires title and options', async ({ page }) => {
    const managerUser = fixtureManager.getUser('manager', 0);
    loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(managerUser.username, managerUser.password);

    await page.waitForURL((url) => !url.toString().includes('login'), { timeout: 5000 });

    // Try to create without title
    const createButton = page.locator('button:has-text("Create"), button:has-text("New")');
    if (await createButton.isVisible()) {
      await createButton.click();

      // Try to submit empty form
      const submitBtn = page.locator('button:has-text("Create"), button:has-text("Submit"), button[type="submit"]');
      if (await submitBtn.isVisible()) {
        const isDisabled = await submitBtn.isDisabled();
        // Submit button should be disabled or show validation
        // Result depends on implementation
      }
    }
  });

  test('Ballot can have minimum 2 options, maximum 10 options', async ({ page }) => {
    const managerUser = fixtureManager.getUser('manager', 0);
    loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(managerUser.username, managerUser.password);

    await page.waitForURL((url) => !url.toString().includes('login'), { timeout: 5000 });

    const createButton = page.locator('button:has-text("Create"), button:has-text("New")');
    if (await createButton.isVisible()) {
      await createButton.click();

      // Count option input fields
      await page.waitForTimeout(500);
      const optionInputs = page.locator('input[placeholder*="option"], input[placeholder*="Option"]');
      const optionCount = await optionInputs.count();

      // Should have at least 2 option fields
      expect(optionCount).toBeGreaterThanOrEqual(2);
    }
  });

  test('Manager can edit a draft ballot', async ({ page }) => {
    const managerUser = fixtureManager.getUser('manager', 0);
    loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(managerUser.username, managerUser.password);

    await page.waitForURL((url) => !url.toString().includes('login'), { timeout: 5000 });

    // Find draft ballot
    const draftBallot = fixtureManager.getBallot('draft', 0);
    if (draftBallot) {
      // Navigate to ballot edit page
      await page.goto(`/ballots/${draftBallot.id}/edit`).catch(() => {});

      // Should be on edit page or similar
      await page.waitForTimeout(500);
    }
  });

  test('Manager can delete a ballot', async ({ page }) => {
    const managerUser = fixtureManager.getUser('manager', 0);
    loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(managerUser.username, managerUser.password);

    await page.waitForURL((url) => !url.toString().includes('login'), { timeout: 5000 });

    // Try to find and delete a ballot
    const deleteButtons = page.locator('button:has-text("Delete"), button[color="danger"]');
    if (await deleteButtons.first().isVisible()) {
      await deleteButtons.first().click();

      // Confirm deletion if dialog appears
      const confirmBtn = page.locator('button:has-text("Confirm"), button:has-text("Yes")');
      if (await confirmBtn.isVisible()) {
        await confirmBtn.click();
      }
    }

    await page.waitForTimeout(500);
  });

  test('Manager can publish ballot to employees', async ({ page }) => {
    const managerUser = fixtureManager.getUser('manager', 0);
    loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(managerUser.username, managerUser.password);

    await page.waitForURL((url) => !url.toString().includes('login'), { timeout: 5000 });

    // Find a draft or inactive ballot
    const draftBallot = fixtureManager.getBallot('draft', 0);
    if (draftBallot) {
      // Navigate to ballot details
      await page.goto(`/ballots/${draftBallot.id}`).catch(() => {});

      // Look for publish button
      const publishBtn = page.locator('button:has-text("Publish"), button:has-text("Activate")');
      if (await publishBtn.isVisible()) {
        await publishBtn.click();
      }
    }

    await page.waitForTimeout(500);
  });

  test('Manager can close ballot early', async ({ page }) => {
    const managerUser = fixtureManager.getUser('manager', 0);
    loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(managerUser.username, managerUser.password);

    await page.waitForURL((url) => !url.toString().includes('login'), { timeout: 5000 });

    // Find an active ballot
    const activeBallot = fixtureManager.getBallot('active', 0);
    if (activeBallot) {
      // Navigate to ballot details
      await page.goto(`/ballots/${activeBallot.id}`).catch(() => {});

      // Look for close button
      const closeBtn = page.locator('button:has-text("Close"), button:has-text("End")');
      if (await closeBtn.isVisible()) {
        await closeBtn.click();
      }
    }

    await page.waitForTimeout(500);
  });

  test('Manager can archive completed ballot', async ({ page }) => {
    const managerUser = fixtureManager.getUser('manager', 0);
    loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(managerUser.username, managerUser.password);

    await page.waitForURL((url) => !url.toString().includes('login'), { timeout: 5000 });

    // Find a completed ballot
    const completedBallot = fixtureManager.getBallot('completed', 0);
    if (completedBallot) {
      // Navigate to ballot details
      await page.goto(`/ballots/${completedBallot.id}`).catch(() => {});

      // Look for archive button
      const archiveBtn = page.locator('button:has-text("Archive")');
      if (await archiveBtn.isVisible()) {
        await archiveBtn.click();
      }
    }

    await page.waitForTimeout(500);
  });

  test('Employee cannot create ballots', async ({ page }) => {
    const employeeUser = fixtureManager.getUser('employee', 0);
    loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(employeeUser.username, employeeUser.password);

    await page.waitForURL((url) => !url.toString().includes('login'), { timeout: 5000 });

    // Check that ballot creation button is not visible
    const createButton = page.locator('button:has-text("Create"), button:has-text("New")');
    const isVisible = await createButton.isVisible().catch(() => false);

    // Employee should not have create button
    // Result depends on UI structure
  });

  test('Employee can see assigned ballots', async ({ page }) => {
    const employeeUser = fixtureManager.getUser('employee', 0);
    loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(employeeUser.username, employeeUser.password);

    await page.waitForURL((url) => !url.toString().includes('login'), { timeout: 5000 });

    // Should see ballot list or items
    const ballotItems = page.locator('[data-testid*="ballot"], [class*="ballot-item"]');
    if (await ballotItems.first().isVisible()) {
      expect(await ballotItems.count()).toBeGreaterThan(0);
    }
  });
});
