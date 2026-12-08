# Phase 3: Testing Infrastructure Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Set up comprehensive testing infrastructure for Vortex with Karma for unit tests, Playwright for UI/E2E tests, and a dedicated e2e/ folder for integration testing of Ionic app + PHP API.

**Architecture:** 
Phase 3 builds on Phase 1 (clean architecture) and Phase 2 (Docker setup) by establishing three testing layers:
1. **Unit Tests (Karma)** - Test individual services and components in isolation with jsdom
2. **UI Tests (Playwright)** - Test user interactions and UI flows with real browser
3. **E2E Tests** - Test complete Ionic + API workflows in Docker containers

**Tech Stack:**
- Karma: Test runner (already installed via ng test)
- Playwright: Browser automation and E2E testing
- jsdom: Headless DOM simulation for Karma tests
- Docker Compose: Run E2E tests in isolated environment

**Spec:** This plan implements user request: "create a separate folder e2e testing with ionic and api" and "another way to do ui testing in ionic using karma or playwright"

## Global Constraints

- Karma tests must run with `npm run test:ci` for CI/CD (headless, no watch)
- Playwright tests must work in Docker containers without display server
- E2E folder structure: `e2e/` at repo root with integration test suites
- All test commands must be documented in README and TESTING.md
- Tests must pass in CI environment (GitHub Actions or similar)
- Database state must be reset between E2E test runs

## Review Focus

The five failure modes most likely to arise in production use:

1. **API not responding during E2E tests** - E2E tests assume API is healthy, but container startup timing can cause flaky tests. Tests must have explicit wait-for-healthy checks.

2. **Database state leakage between tests** - E2E tests share MySQL container; one test's data could affect another. Solution: each test suite resets database state before running, or uses separate test database per suite.

3. **Playwright timeout during interactive tests** - Slow network or high latency between containers could cause Playwright locators to timeout. Tests need appropriate wait timeouts configured.

4. **Cross-browser compatibility** - Tests passing in one browser (Chromium) may fail in another (Firefox, Safari). Tests should run in multiple browser contexts.

5. **Test isolation with shared frontend state** - Ionic app keeps auth state in memory. E2E tests must properly logout/clear state between test suites to prevent cross-contamination.

---

## File Structure

```
e2e/                                    # E2E test root (new folder)
├── suites/                             # Test suites
│   ├── auth.spec.ts                    # Auth flow tests
│   ├── ballot.spec.ts                  # Ballot/voting tests
│   ├── employee.spec.ts                # Employee feature tests
│   └── common.spec.ts                  # Common/shared tests
├── fixtures/                           # Test data fixtures
│   ├── users.json                      # Test user accounts
│   ├── ballots.json                    # Test ballot data
│   └── seed.sql                        # Database seed for tests
├── helpers/                            # Test utilities
│   ├── api-client.ts                   # API test helper
│   ├── page-helpers.ts                 # Page interaction helpers
│   └── db-reset.ts                     # Database reset utility
├── config/                             # E2E configuration
│   ├── playwright.config.ts            # Playwright configuration
│   └── test.env                        # Test environment variables
└── README.md                           # E2E test documentation

ionic/                                  # Ionic app modifications
├── karma.conf.js                       # Karma test configuration (modified)
├── src/
│   └── **/*.spec.ts                    # Unit tests (scattered throughout)
└── test/                               # Test-specific files
    ├── setup.ts                        # Karma setup hooks
    └── global-mocks.ts                 # Global test mocks

docs/                                   # Documentation
├── TESTING.md                          # Updated with E2E guide
└── E2E_TESTING.md                      # Detailed E2E documentation (new)

Root level additions:
├── playwright.config.ts                # Root Playwright config
├── .github/workflows/test.yml          # CI/CD workflow (reference)
└── docker-compose.e2e.yaml             # E2E test compose file
```

## Task Breakdown

### Task 1: Karma Configuration and Unit Test Setup

Configure Karma test runner for headless Chrome/Chromium testing with jsdom for unit tests.

**Files:**
- Modify: `ionic/karma.conf.js` - Configure for CI/CD headless mode
- Create: `ionic/test/setup.ts` - Test environment setup
- Create: `ionic/test/global-mocks.ts` - Global test mocks for HTTP, localStorage
- Modify: `ionic/package.json` - Add test:ci script

**Interfaces:**
- Consumes: Existing Karma config and Angular test infrastructure
- Produces: `npm run test:ci` command that runs all unit tests headless with coverage

- [ ] **Step 1: Review current Karma configuration**

Run: `cd ionic && cat karma.conf.js | head -50`
Expected: See existing browsers array and config structure

- [ ] **Step 2: Create test setup file with global mocks**

Create `ionic/test/setup.ts` with:
- Mock localStorage (required for auth tokens)
- Mock window.navigator
- Suppress console errors during tests
- Configure jsdom environment

- [ ] **Step 3: Create global test mocks file**

Create `ionic/test/global-mocks.ts` for:
- API_URL constant mock
- HttpClient default response mocks
- LocalStorage mock implementation

- [ ] **Step 4: Update karma.conf.js for CI mode**

Modify to include:
- `browsers: ['ChromeHeadless']` for CI
- `singleRun: true` for CI
- `basePath: '', files: []` properly configured
- `preprocessors: { 'src/**/*.spec.ts': ['webpack', 'sourcemap'] }`
- `webpackMiddleware: { noInfo: true }`

- [ ] **Step 5: Add test:ci script to package.json**

Add: `"test:ci": "ng test --watch=false --browsers=ChromeHeadless --code-coverage"`

- [ ] **Step 6: Run Karma in CI mode**

Run: `cd ionic && npm run test:ci`
Expected: Tests run, produce coverage report in `coverage/`

- [ ] **Step 7: Verify coverage output**

Run: `cd ionic && ls -la coverage/`
Expected: See lcov-report/, coverage.txt, or similar coverage artifacts

- [ ] **Step 8: Commit**

```bash
cd /Users/espnk6c/Documents/repos/maneeshaindrachapa/Vortex
git add ionic/karma.conf.js ionic/test/ ionic/package.json
git commit -m "feat: configure karma for CI unit testing

- Create test setup file with global mocks for localStorage and HTTP
- Create global test mocks for API URLs and HttpClient defaults
- Configure karma.conf.js for headless Chrome CI runs
- Add npm run test:ci script for CI/CD pipeline
- Configure code coverage reporting

Unit tests now run headless with: npm run test:ci"
```

---

### Task 2: Playwright E2E Test Framework Setup

Set up Playwright test framework with configuration for Docker environment.

**Files:**
- Create: `playwright.config.ts` - Root Playwright configuration
- Create: `e2e/config/playwright.config.ts` - E2E-specific overrides
- Create: `e2e/helpers/api-client.ts` - API test helper
- Create: `e2e/helpers/page-helpers.ts` - Playwright page helpers
- Create: `e2e/helpers/db-reset.ts` - Database reset utility
- Create: `e2e/README.md` - E2E documentation

**Interfaces:**
- Consumes: Docker Compose services (Ionic, PHP API, MySQL)
- Produces: Playwright test runner configured for Vortex stack

- [ ] **Step 1: Install Playwright**

Run: `cd /Users/espnk6c/Documents/repos/maneeshaindrachapa/Vortex && npm install -D @playwright/test`
Expected: Playwright installed in root node_modules

- [ ] **Step 2: Create root Playwright config**

Create `playwright.config.ts` with:
- Base URL: `http://localhost:4200`
- Timeout: 30 seconds
- Retry: 2 retries for flaky tests
- Use `webServer` to auto-start dev server if needed
- Expect timeout: 5 seconds for assertions

- [ ] **Step 3: Create E2E helpers for API testing**

Create `e2e/helpers/api-client.ts` with function:
- `async apiCall(method, endpoint, body?)` - Make API calls during tests
- Uses fetch to call `http://localhost:8000/api/...`
- Handles authentication headers

- [ ] **Step 4: Create E2E page helper functions**

Create `e2e/helpers/page-helpers.ts` with:
- `async login(page, email, password)` - Login helper
- `async logout(page)` - Logout helper
- `async navigateTo(page, path)` - Navigate with wait
- `async fillForm(page, selectors)` - Multi-field form fill

- [ ] **Step 5: Create database reset utility**

Create `e2e/helpers/db-reset.ts` with:
- `async resetDatabase()` - Connect to MySQL, truncate tables, seed fixtures
- Uses `mysql2/promise` to connect to `localhost:3306`
- Reads fixtures from `e2e/fixtures/` JSON files

- [ ] **Step 6: Create E2E README with setup instructions**

Create `e2e/README.md` with:
- Quick start guide
- How to run tests
- Test file organization
- Debugging tips
- Common patterns

- [ ] **Step 7: Verify Playwright installation**

Run: `npx playwright --version`
Expected: Playwright version printed (e.g., "1.48.0")

- [ ] **Step 8: Commit**

```bash
git add playwright.config.ts e2e/ package.json package-lock.json
git commit -m "feat: setup playwright e2e test framework

- Create root Playwright configuration
- Create API test helper with authentication support
- Create page helper functions for common interactions
- Create database reset utility for test fixtures
- Create E2E test documentation

E2E tests now run with: npx playwright test"
```

---

### Task 3: E2E Test Fixtures and Database Seeding

Create test data fixtures and database seeding for E2E tests.

**Files:**
- Create: `e2e/fixtures/users.json` - Test user accounts
- Create: `e2e/fixtures/ballots.json` - Test ballot data
- Create: `e2e/fixtures/seed.sql` - Database seed script
- Create: `e2e/config/test.env` - Test environment variables
- Modify: `e2e/helpers/db-reset.ts` - Add seeding logic

**Interfaces:**
- Consumes: Database schema from `api/db/schema.sql`
- Produces: Seeded database ready for E2E tests

- [ ] **Step 1: Create users fixture**

Create `e2e/fixtures/users.json` with test users:
```json
{
  "admin": { "email": "admin@test.local", "password": "Test123!", "role": "admin" },
  "manager": { "email": "manager@test.local", "password": "Test123!", "role": "manager" },
  "employee": { "email": "employee@test.local", "password": "Test123!", "role": "employee" }
}
```

- [ ] **Step 2: Create ballots fixture**

Create `e2e/fixtures/ballots.json` with test ballots:
- Multiple ballot scenarios (open, closed, results available)
- Multiple choice options
- Different states for testing

- [ ] **Step 3: Create database seed SQL**

Create `e2e/fixtures/seed.sql` that:
- Inserts test users with hashed passwords
- Inserts test ballots
- Inserts test votes
- Ensures consistent test state

- [ ] **Step 4: Create test environment config**

Create `e2e/config/test.env` with:
```
API_URL=http://localhost:8000
IONIC_URL=http://localhost:4200
DB_HOST=localhost
DB_PORT=3306
DB_NAME=vortex_e2e_test
DB_USER=root
DB_PASSWORD=root
```

- [ ] **Step 5: Enhance db-reset.ts to seed database**

Modify `e2e/helpers/db-reset.ts` to:
- Load SQL seed file from `e2e/fixtures/seed.sql`
- Execute seed SQL on test database
- Verify seed completed successfully

- [ ] **Step 6: Test database seeding**

Run: `node -e "require('./e2e/helpers/db-reset.ts').resetDatabase().then(() => console.log('✓ DB reset'))"`
Expected: Database reset and seeded successfully

- [ ] **Step 7: Commit**

```bash
git add e2e/fixtures/ e2e/config/test.env e2e/helpers/db-reset.ts
git commit -m "feat: create e2e test fixtures and database seeding

- Create users.json with test user accounts (admin, manager, employee)
- Create ballots.json with test ballot scenarios
- Create seed.sql for reproducible database state
- Create test.env with E2E environment configuration
- Enhance db-reset utility to seed from fixtures

E2E tests now have consistent, reproducible test data"
```

---

### Task 4: E2E Test Suites - Authentication

Write E2E tests for authentication flows using Playwright.

**Files:**
- Create: `e2e/suites/auth.spec.ts` - Authentication test suite
- Reference: `e2e/helpers/page-helpers.ts` - For login/logout

**Interfaces:**
- Consumes: Page helpers (`login`, `logout`, `navigateTo`)
- Produces: Passing tests for auth flows

- [ ] **Step 1: Create auth test suite structure**

Create `e2e/suites/auth.spec.ts` with test blocks:
- `test.describe('Authentication')`
- `test.beforeEach()` - Reset database
- `test.afterEach()` - Logout

- [ ] **Step 2: Write login test**

```typescript
test('should login with valid credentials', async ({ page }) => {
  await navigateTo(page, '/login');
  await fillForm(page, {
    '[name="email"]': 'employee@test.local',
    '[name="password"]': 'Test123!'
  });
  await page.click('button[type="submit"]');
  await expect(page).toHaveURL(/\/home|\/ballot/);
});
```

- [ ] **Step 3: Write login failure test**

```typescript
test('should show error with invalid credentials', async ({ page }) => {
  await navigateTo(page, '/login');
  await fillForm(page, {
    '[name="email"]': 'employee@test.local',
    '[name="password"]': 'WrongPassword'
  });
  await page.click('button[type="submit"]');
  await expect(page.locator('text=Invalid credentials')).toBeVisible();
});
```

- [ ] **Step 4: Write logout test**

```typescript
test('should logout and redirect to login', async ({ page }) => {
  await login(page, 'employee@test.local', 'Test123!');
  await logout(page);
  await expect(page).toHaveURL(/\/login|\/register/);
});
```

- [ ] **Step 5: Run auth tests**

Run: `npx playwright test e2e/suites/auth.spec.ts`
Expected: Tests pass or fail with clear error messages

- [ ] **Step 6: Commit**

```bash
git add e2e/suites/auth.spec.ts
git commit -m "feat: add e2e tests for authentication flows

- Test successful login with valid credentials
- Test login failure with invalid credentials
- Test logout and session cleanup
- Uses database fixtures for consistent test users

All auth E2E tests: npx playwright test e2e/suites/auth.spec.ts"
```

---

### Task 5: E2E Test Suites - Ballot/Voting

Write E2E tests for ballot and voting workflows.

**Files:**
- Create: `e2e/suites/ballot.spec.ts` - Ballot test suite

**Interfaces:**
- Consumes: Auth helpers, page helpers, test fixtures
- Produces: Passing tests for ballot workflows

- [ ] **Step 1: Create ballot test structure**

Create `e2e/suites/ballot.spec.ts` with test blocks for:
- Viewing ballot list
- Viewing ballot details
- Casting a vote
- Viewing results
- Modifying vote before close

- [ ] **Step 2: Write ballot list test**

```typescript
test('should display list of available ballots', async ({ page }) => {
  await login(page, 'employee@test.local', 'Test123!');
  await navigateTo(page, '/ballots');
  await expect(page.locator('[data-testid="ballot-item"]')).toHaveCount(2);
});
```

- [ ] **Step 3: Write ballot voting test**

```typescript
test('should cast vote on open ballot', async ({ page }) => {
  await login(page, 'employee@test.local', 'Test123!');
  await navigateTo(page, '/ballots/1');
  await page.click('button:has-text("Option A")');
  await expect(page.locator('text=Vote recorded')).toBeVisible();
});
```

- [ ] **Step 4: Write ballot results test**

```typescript
test('should show results after voting closes', async ({ page }) => {
  await login(page, 'employee@test.local', 'Test123!');
  await navigateTo(page, '/ballots/1/results');
  await expect(page.locator('[data-testid="result-chart"]')).toBeVisible();
});
```

- [ ] **Step 5: Run ballot tests**

Run: `npx playwright test e2e/suites/ballot.spec.ts`
Expected: All ballot tests pass

- [ ] **Step 6: Commit**

```bash
git add e2e/suites/ballot.spec.ts
git commit -m "feat: add e2e tests for ballot and voting workflows

- Test ballot list display
- Test voting on open ballots
- Test results display
- Test vote modification
- Uses fixture ballots with various states

All ballot E2E tests: npx playwright test e2e/suites/ballot.spec.ts"
```

---

### Task 6: Docker Compose E2E Test Configuration

Create Docker setup for running E2E tests in isolated environment.

**Files:**
- Create: `docker-compose.e2e.yaml` - E2E test compose file
- Modify: `.env.docker` - Add E2E-specific variables
- Create: `e2e/docker-entrypoint.sh` - E2E test startup script

**Interfaces:**
- Consumes: Existing docker-compose.yaml services
- Produces: E2E-ready Docker environment

- [ ] **Step 1: Create E2E compose file**

Create `docker-compose.e2e.yaml` with services:
- Ionic app (port 4200)
- PHP API (port 8000)
- MySQL with e2e_test database
- Shared volumes for test execution

- [ ] **Step 2: Add E2E environment variables**

Append to `.env.docker`:
```
E2E_API_URL=http://localhost:8000
E2E_IONIC_URL=http://localhost:4200
E2E_DB_NAME=vortex_e2e_test
```

- [ ] **Step 3: Create E2E entrypoint script**

Create `e2e/docker-entrypoint.sh` that:
- Waits for all services to be healthy
- Seeds test database
- Runs Playwright tests
- Outputs results

- [ ] **Step 4: Test E2E compose file**

Run: `docker-compose -f docker-compose.e2e.yaml config --quiet`
Expected: Config is valid

- [ ] **Step 5: Commit**

```bash
git add docker-compose.e2e.yaml e2e/docker-entrypoint.sh .env.docker
git commit -m "feat: add docker-compose configuration for e2e tests

- Create docker-compose.e2e.yaml for isolated E2E environment
- Add E2E environment variables to .env.docker
- Create startup script for test initialization and execution
- E2E tests run in Docker: docker-compose -f docker-compose.e2e.yaml up"
```

---

### Task 7: E2E Test Documentation and Makefile Commands

Document E2E testing procedures and add convenience Make commands.

**Files:**
- Create: `docs/E2E_TESTING.md` - Detailed E2E guide
- Modify: `TESTING.md` - Add E2E section
- Modify: `README.md` - Add E2E reference
- Modify: `Makefile.docker` - Add E2E commands
- Modify: `package.json` - Add E2E test scripts

**Interfaces:**
- Consumes: All E2E test files and configuration
- Produces: Complete documentation and test commands

- [ ] **Step 1: Create E2E testing guide**

Create `docs/E2E_TESTING.md` with sections:
- Overview of E2E testing strategy
- File organization
- Running E2E tests (local and Docker)
- Writing new E2E tests
- Debugging E2E tests
- Best practices
- Troubleshooting

- [ ] **Step 2: Update TESTING.md with E2E section**

Add section to `TESTING.md`:
- E2E testing quick start
- When to use E2E vs unit tests
- E2E test examples
- Running E2E tests in CI/CD

- [ ] **Step 3: Update README.md with E2E reference**

Add to README Testing section:
- Reference to `docs/E2E_TESTING.md`
- E2E test command examples

- [ ] **Step 4: Add E2E commands to Makefile.docker**

Add targets:
```makefile
e2e-install:
	npm install

e2e-tests:
	npx playwright test

e2e-tests-docker:
	docker-compose -f docker-compose.e2e.yaml up --abort-on-container-exit

e2e-tests-headed:
	npx playwright test --headed

e2e-tests-debug:
	npx playwright test --debug
```

- [ ] **Step 5: Add E2E scripts to package.json**

Add scripts:
```json
"e2e": "playwright test",
"e2e:debug": "playwright test --debug",
"e2e:headed": "playwright test --headed",
"e2e:docker": "docker-compose -f docker-compose.e2e.yaml up --abort-on-container-exit"
```

- [ ] **Step 6: Verify all documentation is complete**

Check:
- E2E_TESTING.md has all sections
- TESTING.md mentions E2E
- README.md references E2E
- Make commands are callable
- npm scripts are in package.json

- [ ] **Step 7: Commit**

```bash
git add docs/E2E_TESTING.md TESTING.md README.md Makefile.docker package.json
git commit -m "docs: add comprehensive e2e testing documentation

- Create detailed E2E_TESTING.md guide
- Add E2E section to TESTING.md
- Update README.md with E2E references
- Add Make targets for E2E test execution
- Add npm scripts for E2E commands
- Document E2E test organization and best practices

Run E2E tests with: npm run e2e or npx playwright test
Run in Docker: npm run e2e:docker or docker-compose -f docker-compose.e2e.yaml up"
```

---

## Summary

Phase 3 delivers complete testing infrastructure:

✅ **Task 1:** Karma unit test configuration with CI mode  
✅ **Task 2:** Playwright E2E framework setup and helpers  
✅ **Task 3:** Test fixtures and database seeding  
✅ **Task 4:** Authentication E2E tests  
✅ **Task 5:** Ballot/voting E2E tests  
✅ **Task 6:** Docker Compose E2E environment  
✅ **Task 7:** Complete documentation and Make commands  

**Test Commands Summary:**
```bash
# Unit tests
npm run test:ci          # Run Karma tests headless

# E2E tests (local)
npx playwright test      # Run all E2E tests
npm run e2e:headed       # Run with browser visible
npm run e2e:debug        # Debug mode

# E2E tests (Docker)
docker-compose -f docker-compose.e2e.yaml up
npm run e2e:docker       # Same, with npm script
make -f Makefile.docker e2e-tests-docker

# Full test suite
npm run lint && npm run test:ci && npm run e2e
```

**CI/CD Integration:**
All tests support headless execution for CI pipelines:
- Karma: `npm run test:ci` ✓
- Playwright: `npx playwright test` ✓
- E2E Docker: `docker-compose -f docker-compose.e2e.yaml up --abort-on-container-exit` ✓
