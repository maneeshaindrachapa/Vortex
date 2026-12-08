# Test Endpoints Documentation

## Overview

Test endpoints are special API routes that provide database management capabilities for E2E testing. They enable test suites to reset database state between test runs, seed fixture data, and clean up test artifacts.

**SECURITY WARNING:** These endpoints are **only** active when `APP_ENV=test`. They are completely disabled in production (`APP_ENV=production`). Test endpoints throw a RuntimeException and return error responses if invoked outside the test environment.

## Architecture

Test endpoints are implemented in a dedicated `TestController` with environment guards on every public method. Supporting services (`TestDatabaseService`, `FixtureSeeder`) handle database operations:

```
API Request → Router → TestController → guardTestEnvironment() → Service Method
                                            ↓ (throws if APP_ENV ≠ test)
                                          Error Response (403/401)
```

All endpoints require `APP_ENV=test` to execute successfully.

## Endpoints

### 1. Health Check

**Endpoint:** `GET /test/health.php`

**Purpose:** Verify test environment is active and database is connected

**Response (Success):**
```json
{
  "status": "ok",
  "database": "connected",
  "environment": "test",
  "timestamp": "2024-01-15 10:30:45"
}
```

**Response (Wrong Environment):**
```json
{
  "status": "error",
  "message": "Test endpoints are only available in test environment. Current APP_ENV: production"
}
```

**Example:**
```bash
curl http://localhost:8080/test/health.php
```

---

### 2. Reset Database

**Endpoint:** `POST /test/reset-db.php`

**Purpose:** Completely reset the database to empty state by:
1. Disabling foreign key checks
2. Dropping all tables (users, organizations, ballots, votes, ballot_voters, password_recovery, api_tokens)
3. Re-enabling foreign key checks
4. Recreating schema from `api/db/schema.sql`

**Response (Success):**
```json
{
  "status": "success",
  "message": "Database reset complete",
  "tables_cleared": 7
}
```

**Response (Error):**
```json
{
  "status": "error",
  "message": "Database reset failed: [error details]"
}
```

**Example:**
```bash
curl -X POST http://localhost:8080/test/reset-db.php
```

**Use Case:** Called at the start of each E2E test suite to ensure a clean database

---

### 3. Seed Database

**Endpoint:** `POST /test/seed-db.php`

**Purpose:** Populate database with fixture data for testing

**Request Body:**
```json
{
  "users": [
    {
      "id": 1,
      "username": "testuser",
      "password": "hashed_password",
      "role": "employee",
      "department": "Engineering",
      "active": 1,
      "created_at": "2024-01-15 10:00:00"
    }
  ],
  "ballots": [
    {
      "id": 1,
      "title": "2024 Board Election",
      "state": "active",
      "created_at": "2024-01-15 10:00:00",
      "updated_at": "2024-01-15 10:00:00"
    }
  ]
}
```

**Response (Success):**
```json
{
  "status": "success",
  "message": "Fixture data seeded",
  "users_created": 5,
  "ballots_created": 2
}
```

**Response (Error):**
```json
{
  "status": "error",
  "message": "Fixture seeding failed: [error details]"
}
```

**Example:**
```bash
curl -X POST http://localhost:8080/test/seed-db.php \
  -H "Content-Type: application/json" \
  -d '{
    "users": [{"id": 1, "username": "admin", "password": "hash", "role": "manager"}],
    "ballots": [{"id": 1, "title": "Test", "state": "active"}]
  }'
```

**Use Case:** Called after reset to populate the database with test data for a specific test scenario

---

### 4. Clear Votes

**Endpoint:** `POST /test/clear-votes.php`

**Purpose:** Delete all votes while preserving users and ballots

**Response (Success):**
```json
{
  "status": "success",
  "message": "Votes cleared",
  "votes_deleted": 42
}
```

**Response (Error):**
```json
{
  "status": "error",
  "message": "Failed to clear votes: [error details]"
}
```

**Example:**
```bash
curl -X POST http://localhost:8080/test/clear-votes.php
```

**Use Case:** Reset voting state between individual test cases while keeping users and ballots intact

---

### 5. Delete Ballots

**Endpoint:** `POST /test/delete-ballots.php`

**Purpose:** Delete all ballots and their associated votes

**Deletion order:**
1. Delete all votes (cascade)
2. Delete all ballot_voters associations
3. Delete all ballots

**Response (Success):**
```json
{
  "status": "success",
  "message": "Ballots deleted",
  "ballots_deleted": 10
}
```

**Response (Error):**
```json
{
  "status": "error",
  "message": "Failed to delete ballots: [error details]"
}
```

**Example:**
```bash
curl -X POST http://localhost:8080/test/delete-ballots.php
```

**Use Case:** Clean up all ballot-related data while keeping user data

---

## Typical Test Workflow

1. **Setup:** Call `POST /test/reset-db.php` to clear database
2. **Seed:** Call `POST /test/seed-db.php` with fixture data for the test
3. **Run Tests:** Execute test suite
4. **Teardown:** Call `POST /test/clear-votes.php` or `POST /test/delete-ballots.php` as needed
5. **Next Test:** Repeat from step 2 with different fixture data

## E2E Integration

The E2E test suite uses these endpoints via `DatabaseHelper` class in `e2e/helpers/db-reset.ts`:

```typescript
// Reset database to clean state
await DatabaseHelper.resetDatabase();

// Seed with specific fixture data
await DatabaseHelper.seedWithScenario('voting_scenario_1');

// Clear just the votes
await DatabaseHelper.clearVotes();

// Delete ballots and votes
await DatabaseHelper.deleteBallots();

// Verify connectivity
const health = await DatabaseHelper.healthCheck();
```

## Security Considerations

### Environment Guard

Every test endpoint validates the environment before executing:

```php
private function guardTestEnvironment(): void {
    if (getenv('APP_ENV') !== 'test') {
        throw new RuntimeException('Test endpoints are only available in test environment');
    }
}
```

### Production Safety

- **NEVER expose test endpoints in production** - set `APP_ENV=production` in production deployments
- If `APP_ENV=production`, all test endpoints return error responses
- Schema files and test-specific code are packaged with the application but are only active when explicitly enabled

### Docker Configuration

In Docker Compose:

```yaml
# test/e2e environment
e2e_api:
  environment:
    APP_ENV: test  # Enables test endpoints

# production environment  
api:
  environment:
    APP_ENV: production  # Disables test endpoints
```

## Troubleshooting

### "Test endpoints are only available in test environment"

**Problem:** You're calling test endpoints with `APP_ENV` not set to `test`

**Solution:** 
```bash
# Verify environment variable
echo $APP_ENV

# Set for local development
export APP_ENV=test

# Or in Docker
docker compose -f docker-compose.e2e.yaml up
```

### "Schema file not found"

**Problem:** `resetDatabase()` cannot find `api/db/schema.sql`

**Solution:** Verify the file exists and check the path in TestDatabaseService.php

### Database locked or connection refused

**Problem:** MySQL service not running or not accessible

**Solution:**
```bash
# Check MySQL is running
docker ps | grep mysql

# Or restart services
docker compose restart mysql
```

### Foreign key constraint errors during seed

**Problem:** Fixture data has invalid references

**Solution:** Ensure fixture data respects foreign key constraints (e.g., user IDs exist before inserting votes)

## Testing Endpoints Locally

Test endpoints without running the full Docker stack:

```bash
# 1. Start services
docker compose -f docker-compose.e2e.yaml up -d

# 2. Wait for MySQL
sleep 5

# 3. Test health endpoint
curl http://localhost:8080/test/health.php

# 4. Reset database
curl -X POST http://localhost:8080/test/reset-db.php

# 5. Seed data
curl -X POST http://localhost:8080/test/seed-db.php \
  -H "Content-Type: application/json" \
  -d '{
    "users": [
      {
        "id": 1,
        "username": "employee1",
        "password": "'"$(php -r 'echo password_hash(\"pass\", PASSWORD_BCRYPT);')"'",
        "role": "employee",
        "department": "Engineering",
        "active": 1
      }
    ],
    "ballots": []
  }'

# 6. Verify data
docker compose -f docker-compose.e2e.yaml exec -T mysql \
  mysql -u root -proot vortex_test -e "SELECT COUNT(*) as users FROM users;"
```

## Implementation Details

### File Structure

```
api/src/
├── Http/Controller/
│   └── TestController.php           # Test endpoints handlers
├── Application/Service/
│   ├── TestDatabaseService.php      # Database operations
│   └── FixtureSeeder.php            # Fixture data loading
└── Bootstrap/
    └── ApiFactory.php               # Route registration
```

### Route Registration

Routes are registered in `ApiFactory.router()`:

```php
'test/health.php' => ['GET' => static fn () => $test()->health()],
'test/reset-db.php' => ['POST' => static fn () => $test()->resetDatabase()],
'test/seed-db.php' => ['POST' => static fn () => $test()->seedDatabase()],
'test/clear-votes.php' => ['POST' => static fn () => $test()->clearVotes()],
'test/delete-ballots.php' => ['POST' => static fn () => $test()->deleteBallots()],
```

## Related Documentation

- [E2E Testing Guide](../e2e-testing.md)
- [Docker Compose Setup](../docker-setup.md)
- [API Architecture](../api-architecture.md)
- [Database Schema](../../db/schema.sql)
