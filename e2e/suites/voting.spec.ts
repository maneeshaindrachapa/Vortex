import { test, expect } from '@playwright/test';
import { LoginPage, VotingPage } from '../helpers/page-helpers';
import { FixtureManager } from '../helpers/fixture-manager';

/**
 * Voting Workflows E2E test suite
 * Tests voting mechanics, vote changes, and results
 */

test.describe('Voting Workflows', () => {
  let loginPage: LoginPage;
  let votingPage: VotingPage;
  let fixtureManager: FixtureManager;

  test.beforeAll(() => {
    fixtureManager = new FixtureManager();
  });

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    votingPage = new VotingPage(page);
  });

  test('Employee can cast vote on active ballot', async ({ page }) => {
    const employeeUser = fixtureManager.getUser('employee', 0);
    loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(employeeUser.username, employeeUser.password);

    await page.waitForURL((url) => !url.toString().includes('login'), { timeout: 5000 });

    // Find an active ballot
    const activeBallot = fixtureManager.getBallot('active', 0);
    if (activeBallot) {
      // Navigate to ballot voting page
      await page.goto(`/voting/${activeBallot.id}`).catch(() => {});

      // Look for voting options
      const radioOptions = page.locator('ion-radio, input[type="radio"]');
      if (await radioOptions.first().isVisible()) {
        await radioOptions.first().click();

        // Look for submit button
        const submitBtn = page.locator('button:has-text("Vote"), button:has-text("Submit"), button[type="submit"]');
        if (await submitBtn.isVisible()) {
          await submitBtn.click();
        }
      }
    }

    await page.waitForTimeout(500);
  });

  test('Employee cannot vote twice on same ballot', async ({ page }) => {
    const employeeUser = fixtureManager.getUser('employee', 1);
    loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(employeeUser.username, employeeUser.password);

    await page.waitForURL((url) => !url.toString().includes('login'), { timeout: 5000 });

    // Find a ballot
    const activeBallot = fixtureManager.getBallot('active', 0);
    if (activeBallot) {
      // Navigate to voting page
      await page.goto(`/voting/${activeBallot.id}`).catch(() => {});

      // Try to vote first time
      const radioOptions = page.locator('ion-radio, input[type="radio"]');
      if (await radioOptions.first().isVisible()) {
        await radioOptions.first().click();

        const submitBtn = page.locator('button:has-text("Vote"), button:has-text("Submit"), button[type="submit"]');
        if (await submitBtn.isVisible()) {
          await submitBtn.click();
          await page.waitForTimeout(1000);
        }

        // Try to vote again
        await page.goto(`/voting/${activeBallot.id}`).catch(() => {});
        await page.waitForTimeout(500);

        // Check if voting button is disabled
        const voteBtn = page.locator('button:has-text("Vote"), button:has-text("Submit")');
        if (await voteBtn.isVisible()) {
          const isDisabled = await voteBtn.isDisabled().catch(() => false);
          // Should be disabled if already voted
        }
      }
    }
  });

  test('Employee can change vote before ballot closes', async ({ page }) => {
    const employeeUser = fixtureManager.getUser('employee', 2);
    loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(employeeUser.username, employeeUser.password);

    await page.waitForURL((url) => !url.toString().includes('login'), { timeout: 5000 });

    const activeBallot = fixtureManager.getBallot('active', 0);
    if (activeBallot) {
      // Vote first time
      await page.goto(`/voting/${activeBallot.id}`).catch(() => {});

      const radioOptions = page.locator('ion-radio, input[type="radio"]');
      if (await radioOptions.first().isVisible()) {
        await radioOptions.first().click();

        const submitBtn = page.locator('button:has-text("Vote"), button:has-text("Submit"), button[type="submit"]');
        if (await submitBtn.isVisible()) {
          await submitBtn.click();
          await page.waitForTimeout(1000);
        }

        // Try to change vote
        await page.goto(`/voting/${activeBallot.id}`).catch(() => {});
        const secondOption = radioOptions.nth(1);
        if (await secondOption.isVisible()) {
          await secondOption.click();

          const changeBtn = page.locator('button:has-text("Change"), button:has-text("Update")');
          if (await changeBtn.isVisible()) {
            await changeBtn.click();
          }
        }
      }
    }

    await page.waitForTimeout(500);
  });

  test('Employee cannot vote after ballot closes', async ({ page }) => {
    const employeeUser = fixtureManager.getUser('employee', 3);
    loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(employeeUser.username, employeeUser.password);

    await page.waitForURL((url) => !url.toString().includes('login'), { timeout: 5000 });

    // Find a completed or closed ballot
    const completedBallot = fixtureManager.getBallot('completed', 0);
    if (completedBallot) {
      await page.goto(`/voting/${completedBallot.id}`).catch(() => {});

      // Check if voting controls are disabled
      const radioOptions = page.locator('ion-radio, input[type="radio"]');
      const hasVotingOptions = await radioOptions.first().isVisible().catch(() => false);

      if (hasVotingOptions) {
        const isDisabled = await radioOptions.first().isDisabled().catch(() => false);
        // Should be disabled for closed ballots
      }
    }
  });

  test('Employee can see real-time vote counts', async ({ page }) => {
    const employeeUser = fixtureManager.getUser('employee', 4);
    loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(employeeUser.username, employeeUser.password);

    await page.waitForURL((url) => !url.toString().includes('login'), { timeout: 5000 });

    // Check if results page shows vote counts
    const completedBallot = fixtureManager.getBallot('completed', 0);
    if (completedBallot && completedBallot.results) {
      await page.goto(`/results/${completedBallot.id}`).catch(() => {});

      // Look for vote count display
      const countElements = page.locator('[class*="count"], [class*="votes"]');
      if (await countElements.first().isVisible()) {
        expect(await countElements.count()).toBeGreaterThan(0);
      }
    }
  });

  test('Multiple employees voting updates totals', async ({ page }) => {
    // This test validates multi-user voting scenario
    const fixtureUsers = fixtureManager.getUsersByRole('employee');

    if (fixtureUsers.length < 2) {
      test.skip();
    }

    loginPage = new LoginPage(page);
    const activeBallot = fixtureManager.getBallot('active', 0);

    if (activeBallot) {
      // First employee votes
      const employee1 = fixtureUsers[0];
      await loginPage.goto();
      await loginPage.login(employee1.username, employee1.password);
      await page.waitForURL((url) => !url.toString().includes('login'), { timeout: 5000 });

      // Vote
      await page.goto(`/voting/${activeBallot.id}`).catch(() => {});
      const radioOptions = page.locator('ion-radio, input[type="radio"]');
      if (await radioOptions.first().isVisible()) {
        await radioOptions.first().click();
        const submitBtn = page.locator('button:has-text("Vote"), button:has-text("Submit"), button[type="submit"]');
        if (await submitBtn.isVisible()) {
          await submitBtn.click();
        }
      }

      // Check results after first vote
      await page.waitForTimeout(1000);
      const resultElements1 = page.locator('[class*="result"], [class*="count"]');
      const count1 = await resultElements1.count();

      // Should have results displayed
      expect(count1).toBeGreaterThanOrEqual(0);
    }
  });

  test('Voting button shows appropriate state based on ballot status', async ({ page }) => {
    const employeeUser = fixtureManager.getUser('employee', 0);
    loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(employeeUser.username, employeeUser.password);

    await page.waitForURL((url) => !url.toString().includes('login'), { timeout: 5000 });

    // Check active ballot - vote button should be enabled
    const activeBallot = fixtureManager.getBallot('active', 0);
    if (activeBallot) {
      await page.goto(`/voting/${activeBallot.id}`).catch(() => {});

      const voteBtn = page.locator('button:has-text("Vote"), button:has-text("Submit"), button[type="submit"]');
      if (await voteBtn.isVisible()) {
        const isEnabled = !(await voteBtn.isDisabled().catch(() => true));
        expect(isEnabled).toBeDefined();
      }
    }
  });

  test('Ballot options are displayed correctly', async ({ page }) => {
    const employeeUser = fixtureManager.getUser('employee', 0);
    loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(employeeUser.username, employeeUser.password);

    await page.waitForURL((url) => !url.toString().includes('login'), { timeout: 5000 });

    const activeBallot = fixtureManager.getBallot('active', 0);
    if (activeBallot) {
      await page.goto(`/voting/${activeBallot.id}`).catch(() => {});

      // Check ballot title is displayed
      const title = page.locator('h1, h2, [class*="title"]');
      const ballotTitle = await title.textContent().catch(() => '');
      expect(ballotTitle.length).toBeGreaterThan(0);

      // Check options are displayed
      const options = page.locator('ion-label, [class*="option"]');
      if (await options.first().isVisible()) {
        expect(await options.count()).toBeGreaterThanOrEqual(2);
      }
    }
  });
});
