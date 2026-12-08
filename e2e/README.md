# E2E Testing Guide

## Overview

This directory contains end-to-end (E2E) tests for the Vortex application using Playwright. E2E tests verify complete user workflows across the entire application stack.

## Structure

```
e2e/
├── suites/                      # Test suite files (*spec.ts)
│   ├── auth.spec.ts             # Authentication flows (13 tests)
│   ├── auth-advanced.spec.ts    # Advanced auth (password reset, RBAC) (11 tests)
│   ├── ballot.spec.ts           # Ballot lifecycle (create, edit, publish) (10 tests)
│   ├── voting.spec.ts           # Voting workflows (cast, change vote) (8 tests)
│   ├── results.spec.ts          # Results viewing & analytics (9 tests)
│   ├── fixtures.spec.ts         # Test data validation (12 tests)
│   └── [legacy suites retained]
├── fixtures/                    # Test data and scenarios
│   ├── test-data.json           # Master test users & ballots (10+ users, 5+ ballots)
│   └── scenarios/               # Test scenario fixture sets
│       ├── default.json         # Default user/ballot setup
│       ├── multi-ballot.json    # Multiple concurrent ballots
│       ├── completed-voting.json # Completed voting scenarios
│       └── permission-testing.json # Role-based permission tests
├── helpers/                     # Reusable test utilities
│   ├── api-client.ts            # API request helpers
│   ├── page-helpers.ts          # Page object models
│   ├── fixture-manager.ts       # Test data management (NEW)
│   └── db-reset.ts              # Database seeding & reset
├── config/                      # Configuration files
│   └── (overrides from root)
├── results/                     # Test results
│   ├── html/                    # HTML report
│   ├── results.json             # JSON results
│   └── junit.xml                # JUnit format
└── README.md                    # This file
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
   export SKIP_WEBSERVER=1  # Skip webServer for fixture tests
   ```

### Docker Setup (Phase 3)

For fully containerized testing without local service dependencies:

```bash
# Start E2E services
make -f Makefile.e2e e2e-setup

# Run tests
make -f Makefile.e2e e2e-test

# Stop services
make -f Makefile.e2e e2e-down
```

See [Makefile.e2e](../Makefile.e2e) for 25+ convenience commands.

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

### UI Mode (interactive)
```bash
npx playwright test --ui
```

## Test Results

After running tests, results are available in:
- **HTML Report**: `open e2e/results/html/index.html`
- **JSON Results**: `e2e/results/results.json`
- **JUnit XML**: `e2e/results/junit.xml` (for CI/CD)

## Test Data & Fixtures

### FixtureManager

The `FixtureManager` class provides centralized test data management:

```typescript
import { FixtureManager } from '../helpers/fixture-manager';

test('example', async ({ page }) => {
  const fixtures = new FixtureManager();
  
  // Get test users
  const admin = fixtures.getUser('admin');           // First admin
  const manager = fixtures.getUser('manager', 1);    // Second manager
  const employee = fixtures.getUser('employee', 2);  // Third employee
  
  // Get test ballots
  const activeBallot = fixtures.getBallot('active');      // First active ballot
  const draftBallot = fixtures.getBallot('draft', 0);     // First draft ballot
  
  // Load scenario
  await fixtures.loadScenario('multi-ballot');  // Multi-ballot test scenario
});
```

### Test Data Structure

**Users** (10+ test users):
- **Admin** (2): ada (admin), bob (admin)
- **Manager** (3): carol (manager), david (manager), eva (manager)
- **Employee** (5): frank, grace, henry, ida, jack

Each user has: `username`, `password`, `role`, `department`, `createdAt`

**Ballots** (5+ test ballots):
- **Active**: Open for voting
- **Draft**: Not published
- **Completed**: Voting closed, results available
- **Cancelled**: Cancelled before voting

Each ballot has: `title`, `state`, `options`, `results`, `votes`

**Scenarios** (fixture sets):
- `default.json` - Basic users and ballots
- `multi-ballot.json` - Multiple concurrent ballots
- `completed-voting.json` - Already completed voting scenarios
- `permission-testing.json` - Test different role permissions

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

### Reset Database Between Tests

```typescript
import { DatabaseHelper } from '../helpers/db-reset';

test.beforeEach(async ({ page }) => {
  const db = new DatabaseHelper(page);
  await db.resetDatabase();  // Full reset to empty state
});
```

### Seed with Test Data

```typescript
test.beforeEach(async ({ page }) => {
  const db = new DatabaseHelper(page);
  await db.seedWithScenario('multi-ballot');  // Load specific scenario
});
```

Available methods:
- `resetDatabase()` - Full reset to empty state
- `seedWithScenario(name)` - Load specific scenario (default, multi-ballot, completed-voting, permission-testing)
- `seedTestData(fixture)` - Load custom test data
- `clearVotes()` - Clear votes only
- `deleteBallots()` - Delete all ballots
- `healthCheck()` - Verify database connectivity

## Test Suites Overview

### Authentication (24 tests total)

**auth.spec.ts** (13 tests):
- Login with valid/invalid credentials
- Session token validation
- Logout and session cleanup
- Role-based redirects (admin, manager, employee)
- Password validation rules

**auth-advanced.spec.ts** (11 tests):
- Password reset workflow
- Role-based access control (RBAC)
- Permission enforcement
- Cross-role navigation blocking

### Ballot Management (10 tests)

**ballot.spec.ts**:
- Create new ballot
- Edit draft ballot
- Publish ballot
- Close active ballot
- Archive completed ballot
- Delete draft ballot
- Duplicate ballot

### Voting Workflows (8 tests)

**voting.spec.ts**:
- Cast vote on active ballot
- Change vote while voting open
- Prevent vote after voting closed
- Submission confirmation
- Vote count accuracy

### Results Viewing (9 tests)

**results.spec.ts**:
- View results when voting closed
- Results not visible while voting open
- Chart rendering
- Percentage calculations
- Result breakdown by department

### Test Data Validation (12 tests)

**fixtures.spec.ts**:
- Fixture loading validation
- Scenario switching
- Data consistency checks
- User/ballot lookup verification
- Database seeding validation

## Best Practices

### 1. Use meaningful test names
```typescript
// Good
test('logs in with valid credentials and navigates to manager home', ...)

// Bad
test('login test', ...)
```

### 2. Keep tests independent
- Reset database before each test using `test.beforeEach()`
- Load appropriate scenarios for each test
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

### 6. Use FixtureManager for consistent test data
```typescript
// Good - reusable, consistent
const fixtures = new FixtureManager();
const admin = fixtures.getUser('admin');

// Bad - hardcoded, fragile
const admin = { username: 'ada', password: 'secret' };
```

## Troubleshooting

### Tests timing out
- Increase timeout in playwright.config.ts
- Check if Ionic dev server is running
- Verify API is responding
- Use `--headed` to watch test execution

### Element not found
- Use `page.pause()` to debug
- Check if element is visible/hidden
- Verify page has loaded with `page.waitForLoadState()`
- Check data-testid attributes in components

### Database errors
- Ensure MySQL is running
- Check API_URL environment variable
- Verify test API endpoints exist on backend
- Run `make -f Makefile.e2e e2e-setup` for Docker setup

### Docker Compose errors
- Check service health: `docker-compose -f docker-compose.e2e.yaml ps`
- View logs: `docker-compose -f docker-compose.e2e.yaml logs`
- Ensure ports 4200, 8080, 3306 are available
- Try: `make -f Makefile.e2e e2e-down && make -f Makefile.e2e e2e-setup`

### Cross-browser failures
- Test locally in headed mode: `--headed --project=chromium`
- Check for browser-specific CSS/behavior
- Use `page.evaluate()` for browser-specific code
- Review differences in webkit (Safari) vs Chromium

## CI/CD Integration

Automated testing via GitHub Actions:

```yaml
# .github/workflows/e2e-tests.yml
- name: Run E2E tests
  run: |
    docker-compose -f docker-compose.e2e.yaml up -d
    sleep 10
    npx playwright test --project=chromium
```

Results are automatically:
- Published to `e2e/results/junit.xml` (JUnit format)
- Uploaded as artifacts (HTML report, logs)
- Reported in GitHub Actions summary

**Local simulation of CI:**
```bash
make -f Makefile.e2e e2e-setup
make -f Makefile.e2e e2e-test
make -f Makefile.e2e e2e-down
```

## Resources

- [Playwright Docs](https://playwright.dev/)
- [Best Practices](https://playwright.dev/docs/best-practices)
- [Inspector](https://playwright.dev/docs/inspector)
- [Debugging](https://playwright.dev/docs/debug)
- [Testing Guide](../docs/testing-guide.md) - Comprehensive testing documentation
