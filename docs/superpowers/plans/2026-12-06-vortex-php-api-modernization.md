# Vortex PHP API Modernization Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Modernize the PHP API onto a supported PHP/Composer baseline, preserve its voting/account behavior, and provide repeatable API tests and setup documentation.

**Architecture:** Keep the existing PHP endpoint paths as thin HTTP adapters while moving request parsing, database access, validation, and domain behavior into testable application code. Use parameterized MySQL access, a safe legacy-password rehash path, PHPUnit tests, and a test-only MySQL schema; use PHPMailer through the application Composer manifest.

**Tech Stack:** PHP 8.6 CLI in Docker, Composer, a compatible PHPUnit release, PDO/MySQL, MySQL 8.4 test container, PHPMailer.

**Spec:** [2026-12-06-vortex-modernization-design.md](../specs/2026-12-06-vortex-modernization-design.md) and [2026-12-06-vortex-bearer-auth-design.md](../specs/2026-12-06-vortex-bearer-auth-design.md)

## Global Constraints

- **Deployment:** the client and API can be released together. The current PHP host/runtime is unknown, so confirm it supports PHP 8.6 before release or surface a host upgrade as a prerequisite.
- **Testing scope:** cover all first-party application modules and API behavior; test Vortex's integration with each direct dependency. Do not duplicate third-party upstream suites.
- **Secrets/data:** use local or disposable test configuration and fixtures. Never require production secrets or data to run tests.
- Run PHP and MySQL tests in disposable Docker containers; do not install PHP or Composer on the host. Pin the test PHP baseline to actively supported PHP 8.6 and record any deployment-host incompatibility as a prerequisite.
- Preserve existing user-visible voting, account, organization, and password-recovery flows and existing data where practical.
- Keep endpoint paths and response contracts stable unless an intentional coordinated change is covered by tests and documentation.
- Store only SHA-256 hashes of 256-bit opaque bearer tokens; tokens expire after 12 hours, are revoked on logout, and are held in client memory only.
- Every private endpoint derives the caller from a verified bearer token; re-read current account role, acceptance, and organization state for each request.
- Authorization uses least privilege: employees act only as themselves, managers only within their organization, and administrators only approve organizations; no role has a blanket ownership bypass.
- Release API and client together; protected endpoints return generic 401/403 responses and CORS origins come from deployment configuration.
- Interpret ballot date/time columns as UTC for creation, display, and server-side voting-window enforcement.

## Review Focus

- Malformed, missing, or non-object JSON must return a consistent client error without reaching the database; pin this in `JsonRequestTest::testRejectsInvalidJson`.
- SQL metacharacters in request values must remain data and never change query intent; pin this in repository integration tests using quote-bearing usernames and ballot fields.
- Existing MD5 password records must remain usable and be upgraded after successful login; pin this in `AuthenticationEndpointTest::testLegacyPasswordIsRehashedAfterSuccessfulLogin`.
- Missing, malformed, expired, or revoked bearer tokens must be rejected; pin this in token/authentication tests.
- Cross-user and cross-organization operations must return 403 without mutation; pin these in account, organization, and voting endpoint tests.
- Ballot windows use UTC boundaries, and an eligible employee may replace their vote while the ballot is open but not after it closes; pin this in voting endpoint tests.
- A changed role, rejected account, or changed organization membership must take effect on the next request; pin this in `TokenServiceTest`.
- Duplicate and otherwise invalid account, organization, voter, and ballot operations must not mutate records; pin these cases in account and voting endpoint tests.
- Database and mail transport failures must not produce success-shaped responses or expose credentials/stack traces; pin this in API error and mail transport tests.

---

### Task 1: Establish the PHP baseline and test harness

**Files:**
- Create: `api/composer.json`
- Create: `api/phpunit.xml`
- Create: `api/.env.example`
- Create: `api/.gitignore`
- Create: `api/.dockerignore`
- Create: `api/Dockerfile.test`
- Create: `api/compose.test.yaml`
- Create: `api/tests/Support/DatabaseTestCase.php`
- Create: `api/tests/Unit/Support/DatabaseTestCaseTest.php`
- Create: `api/tests/fixtures/schema.sql`
- Modify: `api/PHPMailer/composer.json` and `api/PHPMailer/composer.lock` only as needed to move the dependency into the root manifest

**Interfaces:**
- Consumes: the deployed host/runtime details and MySQL schema discovery from the baseline inventory.
- Produces: `composer test` and `composer lint` in a PHP 8.6 test container plus a test-only MySQL 8.4 configuration; test setup refuses to run against a production database.

- [ ] **Step 1: Confirm the hosting/runtime and inventory current PHP behavior**

  Inspect available deployment configuration without using production credentials. Record the PHP version/extensions, database engine/version, schema source, and current endpoint inputs/responses. The local PHP CLI and Composer are absent; the existing client URL does not identify a usable PHP runtime or schema. Use PHP 8.6 for the disposable test container and record host compatibility as an unresolved deployment prerequisite.

- [ ] **Step 2: Add the Composer and PHPUnit test harness**

  Create the application-level Composer manifest and lockfile, PSR-4 autoloading for first-party code, and a PHPUnit development dependency compatible with PHP 8.6. Add `test` and `lint` scripts. Add `Dockerfile.test` based on `php:8.6-cli` with `pdo_mysql` and Composer. In `compose.test.yaml`, define a `tests` service mounting `api/` at `/app` and a `mysql` service on `mysql:8.4`; set `DB_HOST=mysql`, `DB_NAME=vortex_test`, and test-only credentials. Add only placeholders/configuration names to `.env.example`; do not include secret values.

- [ ] **Step 3: Run dependency setup and baseline syntax checks**

  Run: `docker compose -f api/compose.test.yaml run --build --rm tests composer install`
  Run: `docker compose -f api/compose.test.yaml run --rm tests composer lint`
  Expected: dependencies install from the lockfile and all existing first-party PHP files pass syntax checks; record any baseline failures without masking them.

- [ ] **Step 4: Write the failing database safety tests**

  Add `DatabaseTestCaseTest::testRejectsProductionDatabase` and `DatabaseTestCaseTest::testRequiresTestEnvironmentMarker`. Run: `docker compose -f api/compose.test.yaml run --build --rm tests composer test -- --filter DatabaseTestCaseTest`. Expected: FAIL because the safe database configuration guard does not exist.

- [ ] **Step 5: Implement the isolated test database and guard**

  Implement `DatabaseTestCase::assertSafeConnectionConfig(array $config): void`; require `APP_ENV=test` and a database name ending in `_test` before setup. Create `tests/fixtures/schema.sql` from a verified schema source where available, or repository endpoint usage when no export exists. Configure Compose with test-only credentials.
- [ ] **Step 6: Run the safety tests to verify success**

  Run: `docker compose -f api/compose.test.yaml run --rm tests composer test -- --filter DatabaseTestCaseTest`
  Expected: tests prove the disposable MySQL database initializes and a production-marked or missing test marker is rejected before any destructive operation.

### Task 2: Characterize endpoint contracts and request handling

**Files:**
- Create: `api/src/Http/JsonRequest.php`
- Create: `api/src/Http/JsonResponse.php`
- Create: `api/tests/Unit/Http/JsonRequestTest.php`
- Create: `api/tests/Contract/EndpointInventoryTest.php`
- Modify: all first-party endpoint scripts under `api/` to call the shared request/response boundary

**Interfaces:**
- Consumes: Composer autoloading and the isolated test harness from Task 1.
- Produces: `JsonRequest::fromGlobals(): array`, which rejects invalid JSON with a typed client error; `JsonResponse::send(array $body, int $status = 200): void`, which emits JSON and an HTTP status.

- [ ] **Step 1: Write failing request and endpoint inventory tests**

  Test valid JSON objects; malformed JSON, empty bodies, arrays/scalars, and missing required fields; and assert every first-party API endpoint path is present in the inventory test.
- [ ] **Step 2: Run the focused tests and verify failure**

  Run: `docker compose -f api/compose.test.yaml run --build --rm tests composer test -- --filter 'JsonRequestTest|EndpointInventoryTest'`
  Expected: FAIL because the shared request boundary and endpoint contract inventory do not yet exist.
- [ ] **Step 3: Implement the shared JSON request/response boundary**

  Keep endpoint-specific validation in the domain layer. Return a consistent JSON error/status for malformed input and never echo database or exception details to clients.
- [ ] **Step 4: Convert endpoint scripts to thin adapters and pin contracts**

  Preserve endpoint paths. Record required method, input fields, success response shape, and error behavior for each endpoint in test fixtures. Cover all endpoints: root account/organization/ballot scripts, `AddUsersToVotingBallot/*`, `EmployeeVotings/*`, and `forgetpassword/*`.
- [ ] **Step 5: Run the focused tests and verify success**

  Run: `docker compose -f api/compose.test.yaml run --rm tests composer test -- --filter 'JsonRequestTest|EndpointInventoryTest'`
  Expected: PASS for all listed request edge cases and all endpoint paths.

### Task 3: Replace unsafe database and validation access

**Files:**
- Create: `api/src/Database/ConnectionFactory.php`
- Create: `api/src/Repository/UserRepository.php`
- Create: `api/src/Repository/OrganizationRepository.php`
- Create: `api/src/Repository/BallotRepository.php`
- Create: `api/tests/Unit/ValidationTest.php`
- Create: `api/tests/Integration/RepositoryTest.php`
- Modify: `api/DbConfig.php`, `api/Crud.php`, `api/Validations.php`, and endpoint scripts using them

**Interfaces:**
- Consumes: `JsonRequest`, `JsonResponse`, and the test database from earlier tasks.
- Produces: `ConnectionFactory::createFromEnvironment(): PDO`; repositories accept `PDO` in their constructors and use prepared statements for every query value.

- [ ] **Step 1: Write failing validation and repository tests**

  Cover required fields, valid/invalid email, password confirmation/length, and the existing name/address/telephone rules. Repository tests must prove quotes and SQL metacharacters are stored/searched literally and cannot broaden a query.
- [ ] **Step 2: Run tests to verify failure**

  Run: `docker compose -f api/compose.test.yaml run --rm tests composer test -- --filter 'ValidationTest|RepositoryTest'`
  Expected: FAIL against the current unparameterized `Crud` implementation.
- [ ] **Step 3: Implement environment-based PDO connection and parameterized repositories**

  Read connection values only from environment configuration, surface connection failures explicitly, and remove direct SQL interpolation. Keep the existing MySQL schema and domain meanings; do not run migrations against production from tests.
- [ ] **Step 4: Run tests to verify success**

  Run: `docker compose -f api/compose.test.yaml run --rm tests composer test -- --filter 'ValidationTest|RepositoryTest'`
  Expected: PASS, including quote-bearing values and isolated fixture CRUD.

### Task 4: Modernize authentication, profile, and organization endpoints

**Files:**
- Create: `api/src/Auth/AuthenticatedPrincipal.php`, `api/src/Auth/AuthorizationException.php`, `api/src/Auth/TokenRepository.php`, `api/src/Auth/TokenService.php`, `api/src/Auth/RequestAuthenticator.php`
- Create: `api/src/Service/AuthenticationService.php`
- Create: `api/src/Service/OrganizationService.php`
- Create: `api/src/ApiFactory.php`
- Create: `api/migrations/001_create_api_tokens.sql`
- Create: `api/logout.php`
- Create: `api/tests/Integration/TokenServiceTest.php`
- Create: `api/tests/Integration/AuthenticationEndpointTest.php`
- Create: `api/tests/Integration/OrganizationEndpointTest.php`
- Create: `api/tests/Contract/EndpointAuthorizationTest.php`
- Modify: `api/tests/Contract/EndpointRequestTest.php`
- Modify: `api/src/Repository/UserRepository.php`, `api/src/Repository/OrganizationRepository.php`, `api/bootstrap.php`, `api/tests/fixtures/schema.sql`, `api/tests/fixtures/endpoint-contracts.php`, `api/.env.example`, `api/login.php`, `api/signup.php`, `api/registerCompany.php`, `api/editProfile.php`, `api/getUserDetails.php`, `api/acceptUser.php`, `api/acceptOrganization.php`, `api/getUnacceptedUsers.php`, `api/getUnacceptedOrganizations.php`, `api/organizationsLog.php`, `api/getRequestNo.php`

**Interfaces:**
- Consumes: shared request/response, repositories, and validation rules.
- Produces: immutable `AuthenticatedPrincipal(username: string, type: int, organizationId: ?int, accepted: bool)`; `TokenRepository::create(string $hash, string $username, DateTimeImmutable $expiresAt): void`, `findActivePrincipalByHash(string $hash): ?AuthenticatedPrincipal`, `revoke(string $hash): void`, and `revokeForUser(string $username): void`; `TokenService::issue(string $username): string`, `authenticate(string $rawToken): AuthenticatedPrincipal`, `revoke(string $rawToken): void`, and `revokeForUser(string $username): void`; `RequestAuthenticator::requirePrincipal(): AuthenticatedPrincipal`; `UserRepository::updatePasswordHash(string $username, string $hash): void`, `emailUsedByAnotherUser(string $email, string $username): bool`, `updateProfile(string $username, array $details): void`, `setAccepted(string $username, bool $accepted): void`, `listPendingByOrganization(int $organizationId): array`, `countPendingByOrganization(int $organizationId): int`, `listUsernamesByOrganization(int $organizationId): array`, and `acceptPendingByOrganization(int $organizationId): void`; `OrganizationRepository::findById(int $organizationId): ?array`, `listAccepted(): array`, `listPending(): array`, and `markAccepted(int $organizationId): void`; `AuthenticationService::login(string $username, string $password): array|string`, `registerUser(array $request): string`, `registerCompany(array $request): string`, `getUserDetails(AuthenticatedPrincipal $actor): array`, and `updateProfile(AuthenticatedPrincipal $actor, array $details): string`; and `OrganizationService::getPendingUsers(AuthenticatedPrincipal $actor): array`, `getPendingUserCount(AuthenticatedPrincipal $actor): int`, `getPendingOrganizations(AuthenticatedPrincipal $actor): array`, `acceptUser(AuthenticatedPrincipal $actor, string $targetUsername): bool`, and `acceptOrganization(AuthenticatedPrincipal $actor, int $organizationId): bool`.

- [ ] **Step 1: Write failing account and organization flow tests**

  Cover token issue/verification/revocation/expiry, current-role and accepted-state reload, successful and rejected login, legacy MD5 rehash, signup/company-registration validation and duplicates, profile update/read, manager acceptance within the same organization, and administrator-only organization approval. Add `logout.php` (POST with an empty JSON object) and auth-policy entries for every endpoint to the contract inventory; assert account/organization routes reject missing tokens, public routes remain public, login never returns a password hash, and rejected/cross-organization operations leave rows unchanged.
- [ ] **Step 2: Run focused tests and verify failure**

  Run: `docker compose -f api/compose.test.yaml run --rm tests composer test -- --filter 'TokenServiceTest|AuthenticationEndpointTest|OrganizationEndpointTest|EndpointAuthorizationTest'`
  Expected: FAIL because token storage, token issuance, and server-verified authorization do not exist.
- [ ] **Step 3: Implement service logic and thin endpoint adapters**

  Add the token table with a 64-character hash key, username, UTC creation/expiry timestamps, nullable revocation timestamp, and expiry index. Generate URL-safe tokens from 32 random bytes, persist only SHA-256, use a 12-hour absolute lifetime, and resolve the current accepted user and role on every request. Map missing/invalid tokens to 401 and insufficient role/ownership to 403 without leaking details. Read comma-separated allowed origins from `CORS_ALLOWED_ORIGINS`, allow `Authorization`, and return 204 for unauthenticated `OPTIONS` preflight. Use `password_hash` for new passwords; on successful legacy MD5 login, verify and immediately replace it. Return safe user fields plus the access token; never return stored password values. Revoke tokens on logout and when services change account status or organization membership. Protect account and organization routes according to the authorization matrix; keep only the explicitly public routes unauthenticated.
- [ ] **Step 4: Run focused tests and verify success**

  Run: `docker compose -f api/compose.test.yaml run --rm tests composer test -- --filter 'TokenServiceTest|AuthenticationEndpointTest|OrganizationEndpointTest|EndpointAuthorizationTest'`
  Expected: PASS for legacy password migration, token expiry/revocation, safe login responses, and role/ownership denial without mutation.

### Task 5: Modernize ballot, voter, and results endpoints

**Files:**
- Create: `api/src/Service/BallotService.php`
- Create: `api/tests/Integration/BallotEndpointTest.php`
- Create: `api/tests/Integration/VotingEndpointTest.php`
- Modify: `api/src/Repository/BallotRepository.php`
- Modify: `api/createBallot.php`, `api/getVotingBallots.php`, `api/removeBallot.php`, `api/checkSec.php`
- Modify: `api/AddUsersToVotingBallot/addUsers.php`, `api/AddUsersToVotingBallot/getUsers.php`, `api/AddUsersToVotingBallot/getVoters.php`, `api/AddUsersToVotingBallot/removeVoters.php`
- Modify: `api/EmployeeVotings/AddEmployeeVote.php`, `api/EmployeeVotings/getEmployeeVotingBallots.php`, `api/EmployeeVotings/getResults.php`, `api/EmployeeVotings/getVotingOptions.php`
- Modify: `api/tests/Contract/EndpointAuthorizationTest.php`, `api/tests/fixtures/endpoint-contracts.php`

**Interfaces:**
- Consumes: parameterized repositories, `RequestAuthenticator`, and the account/organization authorization matrix.
- Produces: `BallotRepository` prepared methods for ballot, option, eligible-user, voter-assignment, vote, result-count, and security-key operations; `BallotService::createBallot(AuthenticatedPrincipal, array): bool`, `listManagerBallots(AuthenticatedPrincipal): array`, `listEmployeeBallots(AuthenticatedPrincipal): array`, `removeBallot(AuthenticatedPrincipal, int): bool`, `assignVoter(AuthenticatedPrincipal, int, string): bool`, `removeVoter(AuthenticatedPrincipal, int, string): bool`, `listUsers(AuthenticatedPrincipal, int, int): array`, `listVoters(AuthenticatedPrincipal, int, int): array`, `submitVote(AuthenticatedPrincipal, int, int): bool`, `optionsForBallot(AuthenticatedPrincipal, int): array`, `resultsForBallot(AuthenticatedPrincipal, int, array): array`, and `checkSecurity(AuthenticatedPrincipal, int, string, string): bool`; every private route requires a current token principal.

- [ ] **Step 1: Write failing ballot and voting contract tests**

  Cover missing/invalid tokens, ballot creation/retrieval, no eligible voters, duplicate voter assignment, cross-organization manager access, employee access to another user's ballot, open/closed UTC boundaries, vote replacement without duplicate voter rows, invalid security keys, empty results, and correct counts. Assert every rejected operation leaves ballot/voter rows unchanged; managers may view their own ballot options/results only outside its open window.
- [ ] **Step 2: Run focused tests and verify failure**

  Run: `docker compose -f api/compose.test.yaml run --rm tests composer test -- --filter 'BallotEndpointTest|VotingEndpointTest'`
  Expected: FAIL against current endpoint implementations.
- [ ] **Step 3: Implement ballot and voting services/adapters**

  Use prepared repository methods and call `RequestAuthenticator::requirePrincipal()` after JSON validation (for GET routes, before database reads). Verify managers own the referenced organization and employees are the eligible caller for requested ballots/votes; ignore or cross-check body-supplied actor IDs. Interpret stored start/end date and time in UTC, preserve the ability to replace an employee's vote while a ballot is open, and reject votes outside the open interval.
- [ ] **Step 4: Run focused tests and verify success**

  Run: `docker compose -f api/compose.test.yaml run --rm tests composer test -- --filter 'BallotEndpointTest|VotingEndpointTest'`
  Expected: PASS for every defined flow and no unauthorized mutation.

### Task 6: Modernize password recovery and mail integration

**Files:**
- Create: `api/src/Service/PasswordRecoveryService.php`
- Create: `api/src/Mail/MailTransport.php`
- Create: `api/src/Mail/PhpMailerTransport.php`
- Create: `api/tests/Unit/PasswordRecoveryTest.php`
- Create: `api/tests/Integration/MailEndpointTest.php`
- Modify: `api/forgetpassword/forgetpassword.php`, `api/forgetpassword/checkCode.php`, `api/forgetpassword/changePassword.php`, `api/changePassword.php`, `api/sendMail.php`
- Modify: `api/composer.json` and `api/composer.lock`
- Modify: `api/tests/Contract/EndpointAuthorizationTest.php`, `api/tests/fixtures/endpoint-contracts.php`
- Remove after migration: `api/PHPMailer/composer.json`, `api/PHPMailer/composer.lock`, `api/PHPMailer/vendor/`

**Interfaces:**
- Consumes: account services, token authentication, parameterized repositories, and application Composer autoloading.
- Produces: `PasswordRecoveryService::requestReset(string $email): bool`, `verifyCode(string $email, string $code): string`, and `completeReset(string $email, string $code, string $newPassword): bool`; `MailTransport::send(string $to, string $subject, string $body): void`; production uses PHPMailer, tests inject a recording fake. Public recovery password changes require the verified code in the completion request; authenticated password changes use the caller's current password. Both store `password_hash` output.

- [ ] **Step 1: Write failing password and mail tests**

  Cover valid/invalid recovery codes, expired/missing reset requests, missing/invalid bearer tokens on authenticated password changes, current-password mismatch, successful reset, authorization on security-key mail operations, and mail transport failure. Recovery-code endpoints remain public only when the one-time code is checked; assert no real email is sent and no SMTP credentials appear in responses/log assertions.
- [ ] **Step 2: Run focused tests and verify failure**

  Run: `docker compose -f api/compose.test.yaml run --build --rm tests composer test -- --filter 'PasswordRecoveryTest|MailEndpointTest'`
  Expected: FAIL before the transport abstraction and secure password storage are implemented.
- [ ] **Step 3: Implement password recovery and PHPMailer adapter**

  Move PHPMailer to the application Composer manifest, read SMTP configuration from environment variables, inject `MailTransport`, and keep transport exceptions visible to server-side logs while returning a safe API error. Apply `RequestAuthenticator::requirePrincipal()` to private password-change and security-key mail operations; leave only one-time-code recovery endpoints public and require the code in the recovery completion request.
- [ ] **Step 4: Run focused tests and verify success**

  Run: `docker compose -f api/compose.test.yaml run --rm tests composer test -- --filter 'PasswordRecoveryTest|MailEndpointTest'`
  Expected: PASS without network email delivery.
- [ ] **Step 5: Remove vendored dependency only after replacement verification**

  Run: `docker compose -f api/compose.test.yaml run --build --rm tests composer install --no-dev`
  Run: `docker compose -f api/compose.test.yaml run --rm tests php -r "require 'vendor/autoload.php'; exit(class_exists(\\PHPMailer\\PHPMailer\\PHPMailer::class) ? 0 : 1);"`
  Run: `docker compose -f api/compose.test.yaml run --rm tests composer install`
  Run: `docker compose -f api/compose.test.yaml run --rm tests composer test`
  Expected: production autoloading resolves PHPMailer without development dependencies, then the restored development install passes the full PHP suite without the committed nested vendor tree.

### Task 7: Document and verify the PHP API

**Files:**
- Create: `README.md`
- Modify: `api/composer.json`, `api/phpunit.xml`, and any API test/config files needed for reproducible checks

**Interfaces:**
- Consumes: verified PHP runtime, test DB, Composer commands, endpoint/auth contract inventory, token schema migration, and environment variable names.
- Produces: root README API section with setup, local configuration, test/lint commands, endpoint/auth overview, session behavior, migration, and deployment prerequisites.

- [ ] **Step 1: Add documented commands and configuration**

  Include PHP deployment compatibility discovered in Task 1, Docker prerequisites, safe DB/SMTP/CORS environment-variable names, disposable MySQL setup, token-table migration, memory-only 12-hour token behavior, coordinated API/client release, and the `docker compose -f api/compose.test.yaml ...` install/test/lint commands. Do not include production credentials.
- [ ] **Step 2: Run the documented PHP workflow from a clean setup**

  Run: `docker compose -f api/compose.test.yaml run --build --rm tests composer install`
  Run: `docker compose -f api/compose.test.yaml run --rm tests composer lint`
  Run: `docker compose -f api/compose.test.yaml run --rm tests composer test`
  Expected: all syntax checks, unit tests, and isolated MySQL integration tests pass.
- [ ] **Step 3: Commit the independently working API modernization**

  ```bash
  git add api README.md
  git commit -m "Modernize PHP API and add tests"
  ```
