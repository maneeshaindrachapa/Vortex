# Phase 4: Backend Testing Infrastructure Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement test endpoints on the PHP API backend to enable E2E tests to manage database state, unblocking complete end-to-end testing in Docker.

**Architecture:** A dedicated TestController with environment guards restricts test endpoints to test/dev environments. Services handle schema recreation, fixture seeding, and data cleanup. Routes are added to ApiFactory's router with `/test/` prefix. All endpoints validate `APP_ENV=test` before executing.

**Tech Stack:** PHP 8.6, PDO/MySQL, existing clean architecture (domain → application → infrastructure)

**Spec:** This plan implements the backend test endpoints assumed by Phase 3 E2E tests (fixtures.spec.ts, auth.spec.ts, ballot.spec.ts, voting.spec.ts, results.spec.ts). E2E DatabaseHelper calls these endpoints; they must succeed for E2E tests to manage state between test runs.

## Global Constraints

- PHP 8.6+, MySQL 8.0+, PDO required
- Test endpoints only active when `APP_ENV=test` (guarded, no production risk)
- Must not modify production database schema
- Database structure must match schema in `api/db/schema.sql`
- All endpoints return JSON response with status and message
- Existing clean architecture patterns must be followed

## Review Focus

1. **Environment guard bypass** - Test endpoints accessible despite APP_ENV=test guard if environment not properly validated
2. **Database consistency** - Schema recreation fails to load full schema (constraints, indices missing)
3. **Race conditions** - Multiple parallel test runs interfere with database state if not properly isolated
4. **Fixture data integrity** - Seeded test data doesn't match expected schema or test assertions fail
5. **Incomplete cleanup** - Test artifacts (ballots, users, votes) persist between runs if cleanup is incomplete

---

## Task 1: Create TestController with Environment Guards

**Files:**
- Create: `api/src/Http/Controller/TestController.php`
- Modify: `api/src/Bootstrap/ApiFactory.php` (add test controller routes)
- Test: Manual test of endpoints with and without APP_ENV

**Interfaces:**
- Consumes: ApiFactory database connection, RequestAuthenticator (for compatibility)
- Produces: TestController with methods: health(), resetDatabase(), seedDatabase(), clearVotes(), deleteBallots()

- [ ] **Step 1: Create TestController.php with environment guard**

Create `api/src/Http/Controller/TestController.php` with:
- Constructor accepting PDO connection
- Private method `guardTestEnvironment()` checking `getenv('APP_ENV') === 'test'` - throw if not
- Public method `health()` returning `['status' => 'ok', 'database' => 'connected']` after guard
- Other stub methods (resetDatabase, seedDatabase, etc.) calling guard then returning placeholder response

- [ ] **Step 2: Register test routes in ApiFactory**

Modify `api/src/Bootstrap/ApiFactory.php`:
- Add static TestController factory method
- Register routes in router with `/test/` prefix: `test/health.php`, `test/reset-db.php`, `test/seed-db.php`, `test/clear-votes.php`, `test/delete-ballots.php`

- [ ] **Step 3: Test health endpoint manually**

Run:
```bash
curl http://localhost:8080/test/health.php
```
Expected: `{"status":"ok","database":"connected"}`

Run with wrong environment:
```bash
APP_ENV=production php -r 'putenv("APP_ENV=production"); include "api/public/index.php";'
# (or test via PHP CLI)
curl http://localhost:8080/test/health.php
```
Expected: Error response or 403

- [ ] **Step 4: Commit**

```bash
git add api/src/Http/Controller/TestController.php api/src/Bootstrap/ApiFactory.php
git commit -m "feat(test-endpoints): Add TestController with environment guard"
```

## Task 2: Implement Database Reset Endpoint

**Files:**
- Create: `api/src/Application/Service/TestDatabaseService.php`
- Modify: `api/src/Http/Controller/TestController.php` (add resetDatabase method)
- Test: Verify reset.php endpoint returns success, database is empty

**Interfaces:**
- Consumes: PDO database connection, database schema from `api/db/schema.sql`
- Produces: TestDatabaseService.resetDatabase(PDO): array with 'status', 'message', 'tables_cleared'

- [ ] **Step 1: Create TestDatabaseService.php**

Create `api/src/Application/Service/TestDatabaseService.php` with:
- Constructor accepting PDO connection
- Public method `resetDatabase(options: array): array` that:
  - Disables foreign key checks (`SET FOREIGN_KEY_CHECKS=0`)
  - Drops all existing tables matching schema (users, organizations, ballots, votes, password_recovery, api_tokens)
  - Re-runs schema creation by parsing and executing `api/db/schema.sql`
  - Re-enables foreign key checks
  - Returns `['status' => 'success', 'message' => 'Database reset complete', 'tables_cleared' => 6]`

- [ ] **Step 2: Implement TestController.resetDatabase() method**

In TestController, add `resetDatabase()` method:
- Call `guardTestEnvironment()`
- Call `$this->testDatabaseService->resetDatabase([])`
- Catch exceptions, return error JSON with 500 status
- Return success JSON with 200 status

- [ ] **Step 3: Test endpoint and verify database state**

Run:
```bash
curl -X POST http://localhost:8080/test/reset-db.php
```
Expected: `{"status":"success","message":"Database reset complete","tables_cleared":6}`

Verify empty database:
```bash
mysql -u root -proot vortex_test -e "SELECT COUNT(*) as user_count FROM users;"
```
Expected: 0

- [ ] **Step 4: Commit**

```bash
git add api/src/Application/Service/TestDatabaseService.php api/src/Http/Controller/TestController.php
git commit -m "feat(test-endpoints): Implement database reset endpoint"
```

## Task 3: Implement Database Seeding Endpoint

**Files:**
- Create: `api/src/Application/Service/FixtureSeeder.php`
- Modify: `api/src/Http/Controller/TestController.php` (add seedDatabase method)
- Test: Verify seed endpoint loads fixture data, users and ballots are created

**Interfaces:**
- Consumes: PDO database connection, fixture JSON structure from `e2e/fixtures/test-data.json`
- Produces: FixtureSeeder.seedFromFixture(PDO, array): array with 'status', 'users_created', 'ballots_created'

- [ ] **Step 1: Create FixtureSeeder.php**

Create `api/src/Application/Service/FixtureSeeder.php` with:
- Constructor accepting PDO connection
- Public method `seedFromFixture(fixtureData: array): array` that:
  - Accepts array with 'users' and 'ballots' keys from JSON fixture
  - Inserts users into `users` table with id, username, password (hashed), role, department, active, created_at
  - Inserts ballots into `ballots` table with id, title, state, created_at, etc.
  - Returns `['status' => 'success', 'users_created' => count, 'ballots_created' => count]`

- [ ] **Step 2: Implement TestController.seedDatabase() method**

In TestController, add `seedDatabase()` method:
- Read JSON POST body with 'users' and 'ballots' arrays
- Call `guardTestEnvironment()`
- Call `$this->fixtureSeeder->seedFromFixture($body)`
- Return JSON response with counts

- [ ] **Step 3: Create test fixture JSON for endpoint testing**

Create minimal fixture in temporary file for testing. Run:
```bash
curl -X POST http://localhost:8080/test/seed-db.php \
  -H "Content-Type: application/json" \
  -d '{
    "users": [{"id": 1, "username": "test", "password": "hashed", "role": "employee"}],
    "ballots": [{"id": 1, "title": "Test", "state": "active"}]
  }'
```
Expected: `{"status":"success","users_created":1,"ballots_created":1}`

Verify data inserted:
```bash
mysql -u root -proot vortex_test -e "SELECT COUNT(*) FROM users; SELECT COUNT(*) FROM ballots;"
```
Expected: 1, 1

- [ ] **Step 4: Commit**

```bash
git add api/src/Application/Service/FixtureSeeder.php api/src/Http/Controller/TestController.php
git commit -m "feat(test-endpoints): Implement database seeding endpoint"
```

## Task 4: Implement Utility Endpoints (Clear Votes, Delete Ballots)

**Files:**
- Modify: `api/src/Application/Service/TestDatabaseService.php` (add utility methods)
- Modify: `api/src/Http/Controller/TestController.php` (add utility methods)
- Test: Verify clear and delete endpoints work correctly

**Interfaces:**
- Consumes: TestDatabaseService methods clearVotes(), deleteBallots()
- Produces: TestController methods clearVotes(), deleteBallots() returning JSON status

- [ ] **Step 1: Add clearVotes method to TestDatabaseService**

Add to TestDatabaseService:
- Public method `clearVotes(options: array): array` that:
  - Executes `DELETE FROM votes WHERE 1=1`
  - Returns count of deleted rows
  - Returns `['status' => 'success', 'votes_deleted' => count]`

- [ ] **Step 2: Add deleteBallots method to TestDatabaseService**

Add to TestDatabaseService:
- Public method `deleteBallots(options: array): array` that:
  - First deletes all votes (cascading)
  - Then executes `DELETE FROM ballots WHERE 1=1`
  - Returns `['status' => 'success', 'ballots_deleted' => count]`

- [ ] **Step 3: Implement TestController utility methods**

Add to TestController:
- `clearVotes()` - calls service, returns JSON
- `deleteBallots()` - calls service, returns JSON

- [ ] **Step 4: Test endpoints**

Run:
```bash
curl -X POST http://localhost:8080/test/clear-votes.php
curl -X POST http://localhost:8080/test/delete-ballots.php
```
Expected: `{"status":"success","votes_deleted":0}` and `{"status":"success","ballots_deleted":0}`

- [ ] **Step 5: Commit**

```bash
git add api/src/Application/Service/TestDatabaseService.php api/src/Http/Controller/TestController.php
git commit -m "feat(test-endpoints): Implement utility endpoints (clear votes, delete ballots)"
```

## Task 5: Integration Testing with E2E Suite

**Files:**
- Modify: `e2e/helpers/db-reset.ts` (verify endpoint calls, adjust if needed)
- Test: Run actual E2E fixture tests against backend endpoints

**Interfaces:**
- Consumes: All test endpoints from Tasks 1-4
- Produces: Verified integration between E2E tests and backend endpoints

- [ ] **Step 1: Verify endpoint signatures in db-reset.ts match implementation**

Review `e2e/helpers/db-reset.ts` - confirm:
- resetDatabase() sends POST to `/test/reset-db.php` with optional JSON body
- seedWithScenario() sends POST to `/test/seed-db.php` with users/ballots arrays
- healthCheck() sends GET to `/test/health.php`
- Other endpoints match implementation

- [ ] **Step 2: Run health check and reset against test database**

Start services:
```bash
docker-compose -f docker-compose.e2e.yaml up -d
sleep 10
```

Run curl test:
```bash
curl http://localhost:8080/test/health.php
curl -X POST http://localhost:8080/test/reset-db.php
```
Expected: Both return success

- [ ] **Step 3: Run fixture test suite**

Run:
```bash
npx playwright test e2e/suites/fixtures.spec.ts
```
Expected: All 12 fixture tests pass (or show clear errors if endpoint signature mismatch)

- [ ] **Step 4: Document any adjustments needed in db-reset.ts**

If endpoint signatures needed adjustment, update db-reset.ts and re-run tests.

- [ ] **Step 5: Commit integration verification**

```bash
git add e2e/helpers/db-reset.ts
git commit -m "test: verify E2E integration with backend test endpoints"
```

## Task 6: Documentation and Production Safety

**Files:**
- Create: `docs/testing-endpoints.md` (documentation for test endpoints)
- Modify: `README.md` (add note about test endpoints requiring APP_ENV=test)
- Modify: `api/tests/Feature/TestEndpointsTest.php` (feature tests for endpoints)
- Test: Verify documentation is accurate, production safety verified

**Interfaces:**
- Consumes: All test endpoints from Tasks 1-5
- Produces: Documentation, feature tests, verification that endpoints only work in test mode

- [ ] **Step 1: Create testing-endpoints.md documentation**

Create `docs/testing-endpoints.md` documenting:
- Test endpoints purpose and security model
- Each endpoint: URL, method, params, response format
- Example curl requests for each endpoint
- Warning: endpoints only active when APP_ENV=test
- How E2E tests use endpoints

- [ ] **Step 2: Create feature tests for test endpoints**

Create `api/tests/Feature/TestEndpointsTest.php` with tests:
- Test health endpoint returns 200 when APP_ENV=test
- Test health endpoint returns error when APP_ENV!=test
- Test reset endpoint clears database
- Test seed endpoint creates fixtures
- Test clear/delete endpoints work correctly

- [ ] **Step 3: Run feature tests**

Run:
```bash
docker compose -f api/compose.test.yaml run --build --rm tests sh -lc 'composer test'
```
Expected: All test endpoint tests pass, no production safety issues

- [ ] **Step 4: Update README.md**

Add note to README.md Testing section:
```markdown
**Test Endpoints (Phase 4)**: Backend test endpoints (/test/health.php, /test/reset-db.php, etc.) 
are only active when APP_ENV=test. These endpoints enable E2E test database management. 
They are completely disabled in production (APP_ENV=production).
```

- [ ] **Step 5: Commit documentation and tests**

```bash
git add docs/testing-endpoints.md api/tests/Feature/TestEndpointsTest.php README.md
git commit -m "docs: add test endpoint documentation and feature tests"
```

## Task 7: Final Verification and CI/CD Integration

**Files:**
- Modify: `.github/workflows/e2e-tests.yml` (verify endpoint setup)
- Test: Run full E2E test suite against Docker containers

**Interfaces:**
- Consumes: Docker Compose environment from Phase 3, test endpoints from Tasks 1-6
- Produces: Verified end-to-end E2E test execution with database management

- [ ] **Step 1: Verify Docker Compose includes database initialization**

Review `docker-compose.e2e.yaml` and `api/Dockerfile` to ensure:
- API container can run test endpoints
- Database is initialized with proper schema
- APP_ENV=test is set in test environment

- [ ] **Step 2: Run full E2E test suite locally**

Run:
```bash
make -f Makefile.e2e e2e-setup
sleep 10
npx playwright test e2e/suites/
```
Expected: All E2E tests pass with database management working

- [ ] **Step 3: Verify GitHub Actions E2E workflow works**

Locally simulate CI:
```bash
docker-compose -f docker-compose.e2e.yaml up -d
npx playwright test --project=chromium
```
Expected: All tests pass

- [ ] **Step 4: Document any CI/CD adjustments needed**

If workflow needs adjustments, update `.github/workflows/e2e-tests.yml` and test.

- [ ] **Step 5: Final commit**

```bash
git add .github/workflows/e2e-tests.yml
git commit -m "ci: verify E2E test workflow with backend endpoints"
```

---

## Execution Summary

**Recommended Execution:** Native (inline) - all tasks are sequential with clear dependencies. TestController is built incrementally (health → reset → seed → utility → integration → docs), making inline execution efficient.

**Task Dependencies:**
- Task 1 (TestController) → Task 2 (Reset) → Task 3 (Seed) → Task 4 (Utilities)
- Task 5 (Integration) depends on Tasks 1-4
- Task 6 (Documentation) depends on Tasks 1-5
- Task 7 (Verification) depends on Tasks 1-6

**Total Effort:** 4-6 hours for complete implementation with testing
