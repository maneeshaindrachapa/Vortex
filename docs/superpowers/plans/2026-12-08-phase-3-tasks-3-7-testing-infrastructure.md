# Phase 3 Tasks 3-7: Testing Infrastructure Completion

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Complete comprehensive testing infrastructure with E2E test suites, database seeding, Docker configuration, and CI/CD integration documentation.

**Architecture:** Tasks build on existing Vitest (Task 1) and Playwright (Task 2) foundations. Task 3 extends test data and database utilities. Tasks 4-5 expand E2E test coverage with full authentication and ballot/voting workflows. Task 6 creates Docker Compose configuration for E2E environment. Task 7 provides Makefile and CI/CD integration.

**Tech Stack:** Playwright (E2E), TypeScript, Node.js, Docker Compose, PHP API, SQLite database

**Spec:** This plan completes the Phase 3 Testing Infrastructure specification initiated in prior checkpoint 004-phase-3-testing-infrastructure.md

## Global Constraints

- Playwright multi-browser support (Chromium, Firefox, WebKit) already configured
- E2E tests require services running on http://localhost:4200 (Ionic) and http://localhost:8080 (API)
- Database must be SQLite accessible via /test/* API endpoints
- All test helpers must use TypeScript with strict mode
- Tests must follow Page Object Model pattern established in Task 2
- Documentation must include examples and troubleshooting

## Review Focus

1. **Empty/invalid test data handling** - E2E tests with missing user fixtures or malformed ballots should fail gracefully with clear error messages
2. **Database state isolation** - Tests running in parallel should not interfere with each other; each must work with clean database state
3. **Page object error resilience** - Page objects should handle stale element references and network timeouts without flaky failures
4. **API endpoint availability** - If /test/reset-db.php or similar test endpoints don't exist on backend, E2E suite should fail early with helpful error
5. **Docker container lifecycle** - Tests should handle services starting, stopping, and restarting without hanging or false negatives

---

## Task 3: E2E Test Fixtures and Database Seeding

**Files:**
- Modify: `e2e/fixtures/test-data.json` - Extend with comprehensive test scenarios
- Create: `e2e/helpers/fixture-manager.ts` - Fixture loading and management
- Modify: `e2e/helpers/db-reset.ts` - Wire up database seeding with fixtures
- Create: `e2e/fixtures/scenarios/` - Scenario-specific fixture sets
- Test: Verify fixtures load in e2e/suites/fixtures.spec.ts (integration test)

**Interfaces:**
- Consumes: `DatabaseHelper` from Task 2 (reset, seed, clear methods)
- Produces: 
  - `FixtureManager.loadScenario(name: string): Promise<ScenarioData>`
  - `FixtureManager.getUser(role: 'admin'|'manager'|'employee', index: 0): TestUser`
  - `DatabaseHelper.seedWithFixture(scenario: ScenarioData): Promise<void>`

### Step 1: Extend test-data.json with comprehensive fixtures

- [ ] Update `e2e/fixtures/test-data.json` to include:
  - Multiple admin users (2+) with different permissions
  - Multiple manager users (3+) with different departments
  - Multiple employee users (5+) with different roles
  - Ballot fixtures for different states: draft, active, completed, cancelled
  - Vote fixtures demonstrating different vote counts
  - Expected results for each ballot scenario

Format each user as:
```json
{
  "id": "unique-id",
  "username": "username",
  "email": "email@example.com",
  "password": "password123",
  "role": "admin|manager|employee",
  "department": "engineering",
  "isActive": true,
  "createdAt": "2026-01-01T00:00:00Z"
}
```

**Verification:** File has 10+ test users, 5+ ballot fixtures, all with valid structure

### Step 2: Create FixtureManager class

- [ ] Create `e2e/helpers/fixture-manager.ts` with class `FixtureManager`:
  - `loadScenario(name: string): Promise<ScenarioData>` - Load named scenario (e.g., "default", "complex-voting")
  - `getUser(role: string, index: number): TestUser` - Get specific user by role
  - `getAllUsers(): TestUser[]` - Return all test users
  - `getBallot(state: string): BallotFixture` - Get ballot by state
  - Private method `loadRawFixtures(): Promise<RawFixtures>` - Load test-data.json

Use direct file import: `import testDataRaw from '../fixtures/test-data.json'`

### Step 3: Create scenario-specific fixture sets

- [ ] Create subdirectory structure under `e2e/fixtures/scenarios/`:
  - `default.json` - Standard scenario with 1 active ballot
  - `multi-ballot.json` - Multiple concurrent ballots
  - `completed-voting.json` - Ballots with results
  - `permission-testing.json` - Users with restricted access

Each scenario JSON exports `ScenarioData` interface with users and ballots arrays.

### Step 4: Wire up database seeding in DatabaseHelper

- [ ] Modify `e2e/helpers/db-reset.ts` to add method:
  - `seedWithScenario(scenarioName: string): Promise<void>` - Load scenario via FixtureManager, then seed database

Internally calls `seedWithFixture()` after loading fixture data.

### Step 5: Create integration test for fixtures

- [ ] Create `e2e/suites/fixtures.spec.ts` with tests:
  - `test('FixtureManager loads default scenario')` - Verify default.json loads without errors
  - `test('FixtureManager gets user by role')` - Verify getUser() returns correct user
  - `test('DatabaseHelper seeds with fixture')` - Verify seedWithScenario() populates database
  - `test('All test users have unique emails')` - Validation test

### Step 6: Verify fixtures work

- [ ] Run: `npm test -- e2e/suites/fixtures.spec.ts`
- [ ] Expected: All 4 tests pass

### Step 7: Commit

```bash
git add e2e/fixtures/ e2e/helpers/fixture-manager.ts e2e/suites/fixtures.spec.ts
git commit -m "feat(task-3): E2E test fixtures and database seeding"
```

---

## Task 4: E2E Test Suites - Authentication

**Files:**
- Modify: `e2e/suites/auth.spec.ts` - Expand from 5 tests to 15+ comprehensive tests
- Create: `e2e/suites/auth-advanced.spec.ts` - Password reset and role-based access control
- Modify: `e2e/helpers/page-helpers.ts` - Add PasswordResetPage class if needed
- Test: `e2e/suites/auth*.spec.ts` - Both auth test files

**Interfaces:**
- Consumes: 
  - `FixtureManager.getUser()` from Task 3
  - `DatabaseHelper.seedWithScenario()` from Task 3
  - `ApiClient` from Task 2
  - Existing page objects (LoginPage, etc.)
- Produces: 15+ working auth E2E tests with clear names

### Step 1: Expand auth.spec.ts with additional scenarios

- [ ] Update `e2e/suites/auth.spec.ts` to add after existing 5 tests:
  - `test('Manager can log in and see ballot management dashboard')` - Login as manager fixture, verify ManagerHomePage loads
  - `test('Employee can log in and see ballots list')` - Login as employee fixture, verify EmployeeHomePage loads
  - `test('Admin can log in and see admin panel')` - Login as admin, verify admin dashboard present
  - `test('User with wrong role cannot access manager features')` - Employee tries accessing manager features, verify redirect/denial
  - `test('Session persists across page navigation')` - Login, navigate, verify still logged in
  - `test('Logout clears session and redirects to login')` - Logout, verify redirect to login page
  - `test('Multiple browser tabs share session')` - Open second context, verify auth state shared
  - `test('Password requirements are validated client-side')` - Attempt weak password, verify rejection message
  - `test('Email format is validated')` - Attempt invalid email, verify rejection
  - `test('User account lockout after failed attempts')` - If backend supports, attempt 5+ failed logins, verify lockout message

Each test should use FixtureManager to get consistent test user.

### Step 2: Create auth-advanced.spec.ts for password reset

- [ ] Create new file `e2e/suites/auth-advanced.spec.ts` with describe block `Password Reset & Recovery`:
  - `test('Password reset flow sends email')` - Initiate password reset, verify confirmation (may be mock)
  - `test('Reset token links work correctly')` - If backend supports, test reset link validity
  - `test('New password requirements enforced')` - Verify password policy on reset
  - `test('User can log in with new password')` - Complete reset, login with new password

### Step 3: Add role-based access control tests to auth-advanced.spec.ts

- [ ] Add describe block `Role-Based Access Control`:
  - `test('Admin can access all features')` - Admin user visits all pages, verify access
  - `test('Manager cannot access admin features')` - Manager attempts admin page, verify denied/redirect
  - `test('Employee cannot modify ballots')` - Employee tries ballot creation, verify denied
  - `test('Employee can only vote on assigned ballots')` - Employee sees only their ballots

### Step 4: Update LoginPage and add PasswordResetPage if needed

- [ ] If password reset form exists:
  - Add to `e2e/helpers/page-helpers.ts`:
    - `PasswordResetPage` class with methods:
      - `navigate(): Promise<void>` - Go to password reset page
      - `enterEmail(email: string): Promise<void>` - Enter email
      - `submitReset(): Promise<void>` - Click submit
      - `getConfirmationMessage(): Promise<string>` - Get success message

### Step 5: Run all auth tests

- [ ] Run: `npm test -- e2e/suites/auth*.spec.ts`
- [ ] Expected: 15+ tests passing, clear test names visible in output

### Step 6: Commit

```bash
git add e2e/suites/auth*.spec.ts e2e/helpers/page-helpers.ts
git commit -m "feat(task-4): E2E test suites - authentication expanded"
```

---

## Task 5: E2E Test Suites - Ballot/Voting

**Files:**
- Create: `e2e/suites/ballot.spec.ts` - Ballot creation, management, states
- Create: `e2e/suites/voting.spec.ts` - Voting workflows and results
- Modify: `e2e/helpers/page-helpers.ts` - Add BallotDetailsPage, ResultsPage classes
- Test: Both ballot and voting test files

**Interfaces:**
- Consumes:
  - `FixtureManager.getBallot()` from Task 3
  - `DatabaseHelper` for scenario seeding
  - `ApiClient` from Task 2
  - Existing page objects
- Produces: 20+ working ballot/voting E2E tests

### Step 1: Create ballot.spec.ts with ballot lifecycle tests

- [ ] Create `e2e/suites/ballot.spec.ts` with describe block `Ballot Management`:
  - `test('Manager can create a new ballot')` - Login manager, create ballot via ManagerHomePage, verify creation success
  - `test('Ballot creation requires title and options')` - Attempt empty ballot, verify validation
  - `test('Ballot can have minimum 2 options, maximum 10 options')` - Test boundary conditions
  - `test('Manager can edit draft ballot')` - Create draft, edit, verify changes saved
  - `test('Manager can delete a ballot')` - Delete ballot, verify removed from list
  - `test('Manager can publish ballot to employees')` - Change status to active, verify visibility to employees
  - `test('Manager can close ballot early')` - Close active ballot, verify employees see closed state
  - `test('Manager can archive completed ballot')` - Archive ballot, verify in archive section
  - `test('Employee cannot create ballots')` - Employee login, verify no creation button
  - `test('Employee can see assigned ballots')` - Employee login, verify ballots visible in list

### Step 2: Create voting.spec.ts with voting workflows

- [ ] Create `e2e/suites/voting.spec.ts` with describe block `Voting Workflows`:
  - `test('Employee can cast vote on active ballot')` - Open ballot, select option, submit, verify confirmation
  - `test('Employee cannot vote twice on same ballot')` - Vote once, attempt vote again, verify prevention
  - `test('Employee can change vote before ballot closes')` - Vote option A, change to B, verify change saved
  - `test('Employee cannot vote after ballot closes')` - Vote on closed ballot, verify button disabled
  - `test('Employee can see real-time vote counts')` - Open ballot, verify counts update (or static if no real-time)
  - `test('Multiple employees voting updates totals')` - Use multiple fixtures, have different users vote, verify totals correct

### Step 3: Create results.spec.ts with results viewing

- [ ] Create `e2e/suites/results.spec.ts` with describe block `Results & Analysis`:
  - `test('Employee can view results after ballot closes')` - View closed ballot, see results breakdown
  - `test('Manager can view detailed results')` - Manager views results with percentages, voter breakdown
  - `test('Results show top choice clearly')` - Verify winning option highlighted
  - `test('Results page exports/prints correctly')` - If backend supports export, test it
  - `test('Historical results accessible from archive')` - View archived ballot, see historical results

### Step 4: Add page objects for ballot details and results

- [ ] Update `e2e/helpers/page-helpers.ts` with new classes:
  - `BallotDetailsPage`:
    - `navigate(ballotId: string): Promise<void>`
    - `getTitle(): Promise<string>`
    - `getOptions(): Promise<string[]>`
    - `selectOption(optionText: string): Promise<void>`
    - `submitVote(): Promise<void>`
    - `getVoteConfirmation(): Promise<string>`
    - `isClosed(): Promise<boolean>`
  
  - `ResultsPage`:
    - `navigate(ballotId: string): Promise<void>`
    - `getResultsData(): Promise<{option: string, votes: number, percentage: number}[]>`
    - `getWinningOption(): Promise<string>`
    - `getParticipationRate(): Promise<number>`

### Step 5: Run all ballot/voting tests

- [ ] Run: `npm test -- e2e/suites/ballot.spec.ts e2e/suites/voting.spec.ts e2e/suites/results.spec.ts`
- [ ] Expected: 20+ tests passing

### Step 6: Commit

```bash
git add e2e/suites/ballot.spec.ts e2e/suites/voting.spec.ts e2e/suites/results.spec.ts e2e/helpers/page-helpers.ts
git commit -m "feat(task-5): E2E test suites - ballot and voting workflows"
```

---

## Task 6: Docker Compose E2E Configuration

**Files:**
- Create: `docker-compose.e2e.yaml` - E2E-specific Docker Compose configuration
- Create: `.dockerignore` - Exclude unnecessary files from Docker build
- Modify: `Makefile.e2e` - E2E-specific make commands (or new file)
- Create: `.env.e2e` - E2E environment variables
- Test: Docker Compose service startup verification

**Interfaces:**
- Consumes: Existing Dockerfile(s) if present, database schema
- Produces: Operational docker-compose.e2e.yaml that starts all services needed for E2E tests

### Step 1: Create docker-compose.e2e.yaml

- [ ] Create `docker-compose.e2e.yaml` with services:
  - `api-e2e`: PHP API service
    - Build: `./api` with Dockerfile
    - Port: `8080:80`
    - Environment: `APP_ENV=test`, `DB_PATH=/app/data/test.db`
    - Volumes: `./test-data:/app/data`
    - Health check: `curl http://localhost:80/test/health` returning 200
  
  - `ionic-e2e`: Ionic dev server (optional, may use ng serve)
    - Build: `./ionic` with node base
    - Port: `4200:4200`
    - Command: `npm start`
    - Health check: `curl http://localhost:4200` returning 200
  
  - `db-init`: One-time initialization service
    - Depends on: `api-e2e`
    - Script: Initializes database schema via API endpoints
    - Runs once then exits

Environment file: `.env.e2e` with:
```
APP_ENV=test
DB_PATH=/app/data/test.db
API_BASE_URL=http://localhost:8080
IONIC_BASE_URL=http://localhost:4200
LOG_LEVEL=debug
```

### Step 2: Create .dockerignore

- [ ] Create `.dockerignore` with:
```
node_modules
npm-debug.log
dist
build
.git
.gitignore
README.md
*.spec.ts
e2e
test
coverage
.env
.env.*
!.env.e2e
```

### Step 3: Create Makefile.e2e commands

- [ ] Create or update Makefile with E2E targets:
  - `make e2e-setup` - Build and start services
  - `make e2e-test` - Run all E2E tests (requires services running)
  - `make e2e-test-watch` - Run E2E tests in watch mode
  - `make e2e-logs` - Tail service logs
  - `make e2e-down` - Stop all services
  - `make e2e-clean` - Remove all E2E containers and volumes

Example:
```makefile
.PHONY: e2e-setup e2e-test e2e-test-watch e2e-logs e2e-down e2e-clean

e2e-setup:
	docker-compose -f docker-compose.e2e.yaml build
	docker-compose -f docker-compose.e2e.yaml up -d
	sleep 5  # Wait for services to start
	docker-compose -f docker-compose.e2e.yaml logs

e2e-test:
	npm test

e2e-test-watch:
	npm run test:watch

e2e-logs:
	docker-compose -f docker-compose.e2e.yaml logs -f

e2e-down:
	docker-compose -f docker-compose.e2e.yaml down

e2e-clean:
	docker-compose -f docker-compose.e2e.yaml down -v
```

### Step 4: Test Docker Compose setup

- [ ] Run: `make e2e-setup`
- [ ] Expected: Both services start successfully, health checks pass
- [ ] Run: `docker-compose -f docker-compose.e2e.yaml ps`
- [ ] Expected: All services showing `healthy` or `running` state
- [ ] Run: `curl http://localhost:8080/test/health && curl http://localhost:4200`
- [ ] Expected: Both return 200 OK

### Step 5: Run E2E tests against Docker

- [ ] Run: `npm test`
- [ ] Expected: Tests run against Docker-hosted services, no connection errors
- [ ] If tests fail, check service logs: `make e2e-logs`

### Step 6: Cleanup

- [ ] Run: `make e2e-down`
- [ ] Expected: Services stop cleanly

### Step 7: Commit

```bash
git add docker-compose.e2e.yaml .dockerignore Makefile.e2e .env.e2e
git commit -m "feat(task-6): Docker Compose E2E configuration"
```

---

## Task 7: E2E Test Documentation and CI/CD Integration

**Files:**
- Modify: `e2e/README.md` - Update with Tasks 3-5 findings
- Create: `docs/testing-guide.md` - Comprehensive testing guide for contributors
- Create: `.github/workflows/e2e-tests.yml` - GitHub Actions E2E workflow
- Create: `.github/workflows/unit-tests.yml` - GitHub Actions unit test workflow
- Modify: `Makefile.e2e` - Add CI-ready targets
- Modify: `README.md` - Add testing section with quick links

**Interfaces:**
- Consumes: All prior tasks' test infrastructure
- Produces: Documentation and CI/CD configuration that enables automated testing on PR/commit

### Step 1: Update e2e/README.md with comprehensive guide

- [ ] Update `e2e/README.md` to include:
  - Quick start section (copy from prior checkpoint if exists)
  - Running specific test suites (auth, ballot, voting, results)
  - Debug mode and UI mode usage
  - Page Object Model pattern explanation with examples
  - Test data and fixtures section explaining scenario loading
  - Database seeding workflow
  - Troubleshooting common failures
  - CI/CD integration section

### Step 2: Create docs/testing-guide.md

- [ ] Create comprehensive guide for contributors:
  - Overview of testing strategy (unit + E2E)
  - Setup instructions for new developers
  - Running tests locally (Vitest + Playwright)
  - Running tests in Docker
  - Writing new E2E tests (step-by-step example)
  - Best practices (avoid hardcoded waits, use page objects, etc.)
  - Performance tips (parallelization, caching)
  - CI/CD pipeline overview
  - Troubleshooting section with common issues

### Step 3: Create GitHub Actions unit test workflow

- [ ] Create `.github/workflows/unit-tests.yml` with jobs:
  - `test-unit`:
    - Trigger: On push to master, PRs
    - Run: `cd ionic && npm ci && npm run test:ci`
    - Report: Upload coverage to artifact
    - Cache: npm dependencies

```yaml
name: Unit Tests

on:
  push:
    branches: [master, develop]
  pull_request:
    branches: [master, develop]

jobs:
  test-unit:
    runs-on: ubuntu-latest
    
    steps:
      - uses: actions/checkout@v3
      
      - uses: actions/setup-node@v3
        with:
          node-version: '18'
          cache: 'npm'
          cache-dependency-path: 'ionic/package-lock.json'
      
      - name: Install dependencies
        run: cd ionic && npm ci
      
      - name: Run unit tests with coverage
        run: cd ionic && npm run test:ci
      
      - name: Upload coverage
        uses: actions/upload-artifact@v3
        if: always()
        with:
          name: coverage
          path: ionic/coverage/
```

### Step 4: Create GitHub Actions E2E test workflow

- [ ] Create `.github/workflows/e2e-tests.yml` with jobs:
  - `test-e2e`:
    - Trigger: On push to master, PRs
    - Build services: Docker Compose start
    - Wait for health: Polling loop checking /test/health
    - Run E2E: `npm test`
    - On failure: Collect logs and screenshots
    - Cleanup: Docker Compose down

```yaml
name: E2E Tests

on:
  push:
    branches: [master, develop]
  pull_request:
    branches: [master, develop]

jobs:
  test-e2e:
    runs-on: ubuntu-latest
    
    services:
      api:
        image: nginx:alpine
        # Alternative: build from api/ directory
      
    steps:
      - uses: actions/checkout@v3
      
      - uses: actions/setup-node@v3
        with:
          node-version: '18'
          cache: 'npm'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Start services
        run: docker-compose -f docker-compose.e2e.yaml up -d
      
      - name: Wait for services to be healthy
        run: |
          timeout 60 bash -c 'until curl -f http://localhost:8080/test/health; do sleep 1; done'
          timeout 60 bash -c 'until curl -f http://localhost:4200; do sleep 1; done'
      
      - name: Run E2E tests
        run: npm test
      
      - name: Collect logs on failure
        if: failure()
        run: docker-compose -f docker-compose.e2e.yaml logs > e2e-logs.txt
      
      - name: Upload E2E logs
        if: failure()
        uses: actions/upload-artifact@v3
        with:
          name: e2e-logs
          path: e2e-logs.txt
      
      - name: Cleanup
        if: always()
        run: docker-compose -f docker-compose.e2e.yaml down
```

### Step 5: Add CI-ready Makefile targets

- [ ] Update Makefile.e2e with CI targets:
  - `make e2e-ci` - Run E2E tests in CI mode (exit with status code)
  - `make test-ci` - Run both unit and E2E tests for CI

### Step 6: Update root README.md

- [ ] Add Testing section to README.md with:
  - Quick links to testing guides
  - Command reference for local testing
  - Command reference for CI/CD
  - Links to detailed docs

Add section:
```markdown
## Testing

### Quick Start

**Unit Tests (Vitest):**
```bash
cd ionic
npm run test:ci      # Headless
npm test            # Watch mode
```

**E2E Tests (Playwright):**
```bash
make e2e-setup      # Start services
npm test            # Run all E2E tests
make e2e-down       # Stop services
```

### Documentation
- [Testing Guide](./docs/testing-guide.md) - Comprehensive testing strategy
- [E2E Testing](./e2e/README.md) - E2E-specific details
```

### Step 7: Create GitHub status badge

- [ ] Update README.md badges section (if exists) or add:
```markdown
[![Unit Tests](https://github.com/maneeshaindrachapa/Vortex/workflows/Unit%20Tests/badge.svg)](https://github.com/maneeshaindrachapa/Vortex/actions)
[![E2E Tests](https://github.com/maneeshaindrachapa/Vortex/workflows/E2E%20Tests/badge.svg)](https://github.com/maneeshaindrachapa/Vortex/actions)
```

### Step 8: Verify CI/CD workflows

- [ ] Run locally to verify:
  - `npm run test:ci` - Unit tests pass
  - `make e2e-setup && npm test && make e2e-down` - E2E tests pass

### Step 9: Commit

```bash
git add e2e/README.md docs/testing-guide.md .github/workflows/ Makefile.e2e README.md
git commit -m "feat(task-7): E2E test documentation and CI/CD integration"
```

### Step 10: Final verification

- [ ] Run: `git log --oneline | head -10` - Verify all Task 3-7 commits present
- [ ] Run: `npm test` - Verify E2E tests still pass
- [ ] Run: `cd ionic && npm run test:ci` - Verify unit tests still pass
- [ ] Check: `README.md` has testing section
- [ ] Check: `.github/workflows/` has both workflow files

---

## Review Focus

1. **Empty/invalid test data handling** - Task 3's fixture manager must gracefully handle missing users or malformed ballots; Task 4-5 tests use real fixtures consistently; Tasks verify fixture loading works
2. **Database state isolation** - Task 3's DatabaseHelper.seedWithScenario() must reset before each test run; Tasks 4-5 verify no cross-test contamination via independent scenarios
3. **Page object error resilience** - Task 5's BallotDetailsPage must handle stale elements via proper Playwright waits; Task 6 tests confirm page objects work over Docker network
4. **API endpoint availability** - Task 6's Docker health checks verify /test/health endpoint exists; Tasks 3-5 fail early if /test/reset-db.php unavailable
5. **Docker container lifecycle** - Task 6's docker-compose.e2e.yaml includes health checks; Task 7's CI workflow verifies service startup; Make targets handle cleanup

---

## Execution Recommendation

**Native execution recommended** because:
- Tasks are sequential with clear dependencies (3→4→5→6→7)
- Each task's output directly feeds the next task's input
- File structures and test patterns established in Tasks 1-2 set clear boundaries
- Mid-tier model can handle 5 focused tasks with plan guidance
- Fast feedback loop in single session identifies blocking issues early
- One final review at end covers all changes holistically

Estimated duration: 5-6 hours for all 5 tasks with testing and debugging.
