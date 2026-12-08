# E2E Testing Guide

## Overview

This directory contains end-to-end (E2E) tests for the Vortex application using Playwright. E2E tests verify complete user workflows across the entire application stack.

## Structure

```
e2e/
├── suites/              # Test suite files (*spec.ts)
│   ├── auth.spec.ts     # Authentication flows
│   ├── ballot.spec.ts   # Ballot/voting workflows
│   ├── employee.spec.ts # Employee features
│   └── common.spec.ts   # Common shared features
├── fixtures/            # Test data and mocks
│   └── test-data.json   # Test user and ballot data
├── helpers/             # Reusable test utilities
│   ├── api-client.ts    # API request helpers
│   ├── page-helpers.ts  # Page object models
│   └── db-reset.ts      # Database management
├── config/              # Configuration files
│   └── (overrides from root)
├── results/             # Test results
│   ├── html/           # HTML report
│   ├── results.json    # JSON results
│   └── junit.xml       # JUnit format
└── README.md           # This file
```

## Setup

### Prerequisites

1. **Services running**:
   - Ionic app: `npm run dev` (from ionic/)
   - PHP API: Running on `http://localhost:8080`
   - MySQL: Accessible to PHP API

2. **Dependencies installed**:
   ```bash
   npm install -D @playwright/test
   ```

3. **Environment variables** (optional):
   ```bash
   export API_URL=http://localhost:8080
   export PLAYWRIGHT_DEBUG=1
   ```

## Running Tests

### All tests
```bash
npx playwright test
```

### Specific test file
```bash
npx playwright test e2e/suites/auth.spec.ts
```

### Specific test
```bash
npx playwright test -g "logs in with valid credentials"
```

### Watch mode (re-run on file changes)
```bash
npx playwright test --watch
```

### Debug mode (opens Inspector)
```bash
npx playwright test --debug
```

### Headed mode (see browser)
```bash
npx playwright test --headed
```

### Specific browser
```bash
npx playwright test --project=chromium
npx playwright test --project=firefox
npx playwright test --project=webkit
```

## Test Results

After running tests, results are available in:
- **HTML Report**: `open e2e/results/html/index.html`
- **JSON Results**: `e2e/results/results.json`
- **JUnit XML**: `e2e/results/junit.xml` (for CI/CD)

## Page Object Models

Tests use Page Object Models to encapsulate page interactions:

```typescript
import { LoginPage } from '../helpers/page-helpers';

test('example', async ({ page }) => {
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.login('username', 'password');
  // Page object handles all UI interaction
});
```

Available page objects:
- `LoginPage` - Login form
- `ManagerHomePage` - Manager dashboard
- `EmployeeHomePage` - Employee dashboard
- `VotingPage` - Ballot voting
- `CommonPageHelpers` - Shared utilities

## API Testing

Use `ApiClient` to test APIs directly:

```typescript
import { ApiClient } from '../helpers/api-client';

test('example', async ({ page }) => {
  const api = new ApiClient(page);
  const token = await api.login({ username: 'ada', password: 'secret', type: 2 });
  const ballots = await api.getVotingBallots(token);
  // ...
});
```

## Database Management

Reset database between tests:

```typescript
import { DatabaseHelper } from '../helpers/db-reset';

test.beforeEach(async ({ page }) => {
  const db = new DatabaseHelper(page);
  await db.resetDatabase();
});
```

Available methods:
- `resetDatabase()` - Full reset
- `seedTestData(fixture)` - Load test data
- `clearVotes()` - Clear votes only
- `deleteBallots()` - Delete all ballots
- `healthCheck()` - Verify database

## Best Practices

### 1. Use meaningful test names
```typescript
// Good
test('logs in with valid credentials and navigates to manager home', ...)

// Bad
test('login test', ...)
```

### 2. Keep tests independent
- Reset database before each test
- Don't depend on test execution order
- Clean up resources after tests

### 3. Use wait assertions
```typescript
// Good
await expect(page.locator('button')).toBeVisible();
await page.waitForURL('**/manager-home');

// Bad
await page.waitForTimeout(5000); // Hard-coded waits
```

### 4. Test real workflows
```typescript
// Good - tests complete user journey
test('manager creates ballot and employee votes', ...)

// Bad - tests isolated UI only
test('button renders', ...)
```

### 5. Use data-testid attributes
```typescript
// In component: <div data-testid="ballot-card">
// In test: page.locator('[data-testid="ballot-card"]')
```

## Troubleshooting

### Tests timing out
- Increase timeout in playwright.config.ts
- Check if Ionic dev server is running
- Verify API is responding

### Element not found
- Use `page.pause()` to debug
- Check if element is visible/hidden
- Verify page has loaded

### Database errors
- Ensure MySQL is running
- Check API_URL environment variable
- Verify test endpoints exist on API

### Cross-browser failures
- Test locally in headed mode: `--headed --project=chromium`
- Check for browser-specific CSS/behavior
- Use `page.evaluate()` for browser-specific code

## CI/CD Integration

For GitHub Actions:

```yaml
- name: Run E2E tests
  run: |
    npm run dev &  # Start dev server
    sleep 5
    npx playwright test
```

Results are automatically published to `e2e/results/junit.xml`.

## Resources

- [Playwright Docs](https://playwright.dev/)
- [Best Practices](https://playwright.dev/docs/best-practices)
- [Inspector](https://playwright.dev/docs/inspector)
- [Debugging](https://playwright.dev/docs/debug)
