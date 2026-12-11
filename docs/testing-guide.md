# Testing Guide - Vortex

Comprehensive guide for running unit tests, E2E tests, and integration testing in the Vortex project.

## Quick Start

### Unit Tests (Vitest)

```bash
cd ionic
npm run test:ci      # Headless - CI mode
npm test             # Watch mode - re-runs on file changes
npm run test:coverage # With coverage report
```

### E2E Tests (Playwright)

```bash
# Option 1: Local development (services run externally)
npm test                 # Run all E2E tests
npm run test:debug       # Debug mode
npm run test:ui          # Interactive UI mode

# Option 2: Docker Compose (fully containerized)
make -f Makefile.e2e e2e-setup    # Start all services
make -f Makefile.e2e e2e-test     # Run tests
make -f Makefile.e2e e2e-down     # Stop services
```

## Architecture Overview

### Testing Stack

```
┌─────────────────────────────────────────────────────────┐
│                   Test Automation Layer                │
├─────────────────────────────────────────────────────────┤
│  CI/CD (GitHub Actions)                                 │
│  ├── Unit Tests (Vitest + Coverage)                     │
│  └── E2E Tests (Playwright + Multi-browser)             │
├─────────────────────────────────────────────────────────┤
│  Local Development                                       │
│  ├── Watch Mode (auto re-run on changes)                │
│  ├── Debug Mode (interactive debugging)                 │
│  └── UI Mode (visual test runner)                       │
├─────────────────────────────────────────────────────────┤
│  Test Infrastructure                                    │
│  ├── Vitest Config (jsdom, path aliases)                │
│  ├── Playwright Config (multi-browser, reporters)       │
│  ├── Page Object Models (reusable page interactions)    │
│  ├── Fixture Manager (test data management)             │
│  └── Database Helper (state management)                 │
├─────────────────────────────────────────────────────────┤
│  SUT (System Under Test)                                │
│  ├── Angular Ionic Application (port 4200)              │
│  ├── PHP API Backend (port 8080)                        │
│  └── SQLite Database (test-data/test.db)                │
└─────────────────────────────────────────────────────────┘
```

## Unit Testing (Vitest)

### Configuration

**File:** `ionic/vitest.config.ts`

- **Environment:** jsdom (browser-like DOM)
- **Coverage:** v8 provider, 70%+ target
- **Path Aliases:** @features/, @core/, @shared/
- **Globals:** TestBed initialization, localStorage mocks

### Running Unit Tests

```bash
cd ionic

# Headless (CI mode)
npm run test:ci

# Watch mode (development)
npm test

# With coverage report
npm test -- --coverage

# Single file
npm test -- src/features/auth/auth.spec.ts

# Single test
npm test -- --grep "should validate email"
```

### Test File Structure

```typescript
import { TestBed } from '@angular/core/testing';
import { MyService } from './my-service';

describe('MyService', () => {
  let service: MyService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [MyService],
    });
    service = TestBed.inject(MyService);
  });

  it('should create service', () => {
    expect(service).toBeTruthy();
  });
});
```

### Coverage Reports

```bash
cd ionic
npm test -- --coverage

# View HTML report
open coverage/index.html
```

**Coverage targets:**
- Statements: 70%
- Branches: 65%
- Functions: 70%
- Lines: 70%

## E2E Testing (Playwright)

### Configuration

**File:** `playwright.config.ts`

- **Browsers:** Chromium, Firefox, WebKit
- **Base URL:** http://localhost:4200
- **Reporters:** HTML, JSON, JUnit (for CI)
- **Screenshots/Video:** On failure
- **Retries:** 2 (CI only)

### Running E2E Tests

```bash
# Option 1: Local development (Ionic server + API running locally)
# Terminal 1: Start API
cd api && php -S localhost:8080

# Terminal 2: Start Ionic app
cd ionic && npm run dev

# Terminal 3: Run E2E tests
npm test                 # Run all E2E tests
npm run test:debug       # Debug mode
npm run test:ui          # Interactive UI mode

# Option 2: Docker Compose (fully containerized - recommended for CI)
make -f Makefile.e2e e2e-setup    # Start all services
npm test                          # Run tests (services running in Docker)
make -f Makefile.e2e e2e-down     # Stop services

# Option 3: Docker + tests via Make (fully automated)
make -f Makefile.e2e e2e-ci       # Build, start services, run tests
```

### Additional E2E Test Commands

```bash
# Run tests on specific browser
npm test -- --project=chromium
npm test -- --project=firefox
npm test -- --project=webkit

# Run specific test file
npm test -- e2e/suites/auth.spec.ts

# Run specific test by name
npm test -- --grep "logs in with valid credentials"

# Run with visible browser (headed mode)
npm run test:headed

# Run in debug mode (pauses at breakpoints)
npm run test:debug

# Run in UI mode (visual dashboard)
npm run test:ui

# Run in watch mode (re-runs on file changes)
npm run test:watch

# View HTML test report
npm run test:report

# Skip webserver auto-start (if services already running)
SKIP_WEBSERVER=1 npm test
```

### Test File Structure

```typescript
import { test, expect } from '@playwright/test';
import { LoginPage } from '../helpers/page-helpers';
import { FixtureManager } from '../helpers/fixture-manager';

test.describe('Authentication', () => {
  let loginPage: LoginPage;
  let fixtureManager: FixtureManager;

  test.beforeAll(() => {
    fixtureManager = new FixtureManager();
  });

  test('logs in successfully', async ({ page }) => {
    loginPage = new LoginPage(page);
    const user = fixtureManager.getUser('manager', 0);
    
    await loginPage.goto();
    await loginPage.login(user.username, user.password);
    
    expect(page.url()).not.toContain('login');
  });
});
```

## Page Object Model Pattern

Page Objects encapsulate UI interactions for reusability and maintainability.

### LoginPage Example

```typescript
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
```

### Benefits

- **Reusability:** Use same page object across multiple tests
- **Maintainability:** UI changes only require updates in one place
- **Readability:** Tests read like business scenarios
- **Abstraction:** Test logic separated from implementation details

## Test Fixtures and Data Management

### Fixture Manager

The `FixtureManager` provides consistent test data across all tests.

```typescript
const fixtureManager = new FixtureManager();

// Get specific user by role and index
const admin = fixtureManager.getUser('admin', 0);
const manager = fixtureManager.getUser('manager', 0);
const employee = fixtureManager.getUser('employee', 0);

// Get ballot by state
const activeBallot = fixtureManager.getBallot('active', 0);
const draftBallot = fixtureManager.getBallot('draft', 0);
const completedBallot = fixtureManager.getBallot('completed', 0);

// Load scenario
const scenario = await fixtureManager.loadScenario('default');
// scenario.users, scenario.ballots, scenario.votes
```

### Test Data

**File:** `e2e/fixtures/test-data.json`

Contains:
- **10+ test users** with different roles (admin, manager, employee)
- **5+ ballots** in different states (draft, active, completed, cancelled)
- **Vote data** showing voting patterns
- **User credentials** for login testing

### Scenarios

Scenario-specific fixture sets in `e2e/fixtures/scenarios/`:

- `default.json` - Basic scenario with 1 active ballot
- `multi-ballot.json` - Multiple concurrent ballots
- `completed-voting.json` - Ballots with results
- `permission-testing.json` - Users with restricted access

```typescript
const scenario = await fixtureManager.loadScenario('multi-ballot');
await dbHelper.seedWithScenario('multi-ballot');
```

## Docker Compose E2E Setup

### Services

```
docker-compose.e2e.yaml
├── api-e2e          (PHP API on port 8080)
├── ionic-e2e        (Angular app on port 4200)
└── db-init          (Database initialization)
```

### Quick Start

```bash
# Start all services
make -f Makefile.e2e e2e-setup

# Check status
make -f Makefile.e2e e2e-status

# Run tests
make -f Makefile.e2e e2e-test

# View logs
make -f Makefile.e2e e2e-logs

# Stop services
make -f Makefile.e2e e2e-down

# Clean up (removes volumes)
make -f Makefile.e2e e2e-clean
```

### Available Commands

```bash
make -f Makefile.e2e help-e2e    # Show all E2E commands
make -f Makefile.e2e e2e-setup   # Build and start services
make -f Makefile.e2e e2e-test    # Run test suite
make -f Makefile.e2e e2e-logs    # Stream service logs
make -f Makefile.e2e e2e-down    # Stop services
make -f Makefile.e2e e2e-restart # Restart services
make -f Makefile.e2e e2e-clean   # Remove all containers/volumes
```

## Best Practices

### Writing Tests

1. **One assertion per test concept**
   ```typescript
   test('logs in and verifies redirect', async ({ page }) => {
     // Test one behavior
     await loginPage.login(user.username, user.password);
     expect(page.url()).not.toContain('login');
   });
   ```

2. **Use Page Objects**
   ```typescript
   // ✓ Good
   await loginPage.login(user.username, user.password);

   // ✗ Bad
   await page.fill('input#username', user.username);
   await page.fill('input#password', user.password);
   ```

3. **Use fixtures for consistent test data**
   ```typescript
   // ✓ Good
   const user = fixtureManager.getUser('manager', 0);

   // ✗ Bad
   const user = { username: 'jane', password: 'password123' };
   ```

4. **Wait for state, not arbitrary delays**
   ```typescript
   // ✓ Good
   await page.waitForURL('**/manager-home');

   // ✗ Bad
   await page.waitForTimeout(1000);
   ```

5. **Use descriptive test names**
   ```typescript
   // ✓ Good
   test('Manager can create ballot and publish to employees', async () => {});

   // ✗ Bad
   test('test ballot creation', async () => {});
   ```

### Running Tests

1. **Local development**: Use watch mode
   ```bash
   npm test   # Runs in watch mode, re-runs on file changes
   ```

2. **Before commit**: Run headless
   ```bash
   npm run test:ci   # Mimics CI environment
   ```

3. **CI/CD pipelines**: Use Docker
   ```bash
   make -f Makefile.e2e e2e-ci   # Full containerized run
   ```

## Troubleshooting

### Common Issues

**Tests failing with "Cannot find element"**
- Check element locators are correct
- Verify app is running on correct URL
- Use `npm run test:debug` to inspect UI
- Check for stale element references

**Tests timing out**
- Increase wait timeouts in `playwright.config.ts`
- Check API health: `curl http://localhost:8080/test/health.php`
- Verify network connectivity between services
- Check Docker logs: `docker-compose logs api-e2e`

**Database state issues**
- Reset database: `make -f Makefile.e2e e2e-db-reset`
- Clear test data: `rm -rf test-data/*`
- Restart services: `make -f Makefile.e2e e2e-restart`

**Playwright browser issues**
- Reinstall browsers: `npx playwright install`
- Check available disk space
- Try single browser: `npm test -- --project=chromium`

### Debug Tips

1. **Visual debugging**
   ```bash
   npm run test:ui
   ```

2. **Step through tests**
   ```bash
   npm run test:debug
   ```

3. **View test report**
   ```bash
   npm run test:report
   ```

4. **Check screenshots/videos**
   ```bash
   ls e2e/results/
   # Failed tests have screenshots and videos
   ```

## CI/CD Integration

### GitHub Actions Workflows

Located in `.github/workflows/`:

- `unit-tests.yml` - Runs Vitest on every push/PR
- `e2e-tests.yml` - Runs Playwright E2E tests

### Running in CI

```bash
# Unit tests
cd ionic && npm run test:ci

# E2E tests (requires Docker)
docker-compose -f docker-compose.e2e.yaml build
docker-compose -f docker-compose.e2e.yaml up -d
npm test
docker-compose -f docker-compose.e2e.yaml down
```

## Performance Tips

1. **Run tests in parallel**
   - E2E tests run in parallel by default
   - Vitest uses multiple workers

2. **Filter tests during development**
   ```bash
   npm test -- --grep "authentication"   # Specific test suite
   ```

3. **Use headed mode for fast feedback**
   ```bash
   npm run test:headed   # See browser in real-time
   ```

4. **Cache dependencies**
   ```bash
   npm ci   # Uses package-lock.json for reproducible installs
   ```

## Resources

- [Vitest Documentation](https://vitest.dev/)
- [Playwright Documentation](https://playwright.dev/)
- [Angular Testing Guide](https://angular.io/guide/testing)
- [E2E Testing Best Practices](./e2e/README.md)

## Support

For issues or questions:
1. Check [E2E README](./e2e/README.md) for specific E2E guidance
2. Review test examples in existing test files
3. Run tests in debug mode for deeper insight
4. Check Docker logs for backend issues

---

**Last Updated:** December 8, 2026
**Version:** 1.0
