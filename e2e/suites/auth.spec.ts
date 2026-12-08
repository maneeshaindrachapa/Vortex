import { test, expect } from '@playwright/test';
import { LoginPage } from '../helpers/page-helpers';

/**
 * Authentication E2E test suite
 * Tests login/logout flows and permission guards
 */

test.describe('Authentication', () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    await loginPage.goto();
  });

  test('logs in with valid credentials', async ({ page }) => {
    await loginPage.login('ada', 'secret');

    // Verify redirected to manager home
    expect(page.url()).toContain('manager-home');
    expect(page.locator('ion-title')).toContainText('Manager');
  });

  test('shows error with invalid credentials', async ({ page }) => {
    await loginPage.login('invalid', 'wrong');

    // Should stay on login page
    expect(page.url()).toContain('login');

    // Should show error message
    const error = await loginPage.getErrorMessage();
    expect(error.length).toBeGreaterThan(0);
  });

  test('redirects unauthenticated users to login', async ({ page }) => {
    // Try to access protected route
    await page.goto('/manager-home');

    // Should redirect to login
    expect(page.url()).toContain('login');
  });

  test('logs out successfully', async ({ page }) => {
    // First login
    await loginPage.login('ada', 'secret');
    expect(page.url()).toContain('manager-home');

    // Then logout via menu
    await page.click('ion-menu-button');
    await page.click('ion-item:has-text("Logout")');

    // Should return to login
    await page.waitForURL('**/login');
    expect(page.url()).toContain('login');
  });

  test('prevents access to manager features for employees', async ({ page }) => {
    // Login as employee
    await loginPage.login('john', 'password123');

    // Should land on employee-home not manager-home
    await page.waitForURL('**/employee-home');
    expect(page.url()).toContain('employee-home');

    // Trying to access manager page should redirect
    await page.goto('/manager-home');
    expect(page.url()).toContain('employee-home');
  });
});
