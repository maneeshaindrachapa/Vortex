# Vortex PHP API Clean Architecture Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the PHP API's runtime implementation behind a clean application boundary in `api/src/`, served through one public front controller, without changing its 29 endpoint contracts.

**Architecture:** Keep domain rules independent of frameworks and I/O; application services depend on repository, mail, and transaction ports; PDO and PHPMailer adapters implement those ports in infrastructure. HTTP controllers and an explicit router adapt the existing URLs to application services, while `api/public/index.php` is the only public PHP entrypoint.

**Tech Stack:** PHP 8.6, Composer PSR-4, PDO/MySQL, PHPMailer, PHPUnit, PHP's built-in server for HTTP contract tests.

**Spec:** [2026-12-07-vortex-php-clean-architecture-design.md](../specs/2026-12-07-vortex-php-clean-architecture-design.md)

## Global Constraints

- Keep the existing PHP 8.6, PDO/MySQL, Composer, and PHPMailer stack.
- Preserve all 29 existing endpoint URLs, methods, authorization policies, request fields, response shapes/statuses, CORS behavior, and error handling.
- Preserve the production `/vortex/api/` mount and root mounting used by tests.
- Serve `api/public/` as the document root; keep application source, Composer dependencies, tests, and environment configuration outside it.
- Do not add a PHP framework, router package, ORM, or other dependency.
- Keep PHPUnit tests in `api/tests/` and Composer-managed dependencies in `api/vendor/`.
- Run API tests only in the isolated PHP 8.6/MySQL 8.4 Docker environment using the `vortex_test` database.

## Review Focus

- **Nested routes and the configured mount path:** a path such as `/vortex/api/EmployeeVotings/getResults.php?x=1` must resolve to the same route as its root-mounted URL. Test both mounts and query-string independence in `EndpointRequestTest`.
- **Unknown paths, unsupported methods, and path traversal:** only registered route/method pairs should dispatch; unknown paths return JSON 404, and a known path with the wrong method returns JSON 405 with `Allow`. Test these cases in `RouterTest`.
- **CORS preflight and authorization:** `OPTIONS` must return 204 before authentication, only echo configured allowed origins, and preserve the `Authorization` allow-header. Keep assertions in `EndpointAuthorizationTest`.
- **Malformed and incomplete JSON:** malformed bodies, missing top-level fields, and missing nested fields return the existing 400 JSON error before database access. Keep assertions in `EndpointRequestTest`.
- **Legacy response bodies and source isolation:** JSON scalars/arrays and existing plain-text responses must retain their shapes; direct requests for `src/`, `vendor/`, tests, and environment files must not expose source. Test response contracts in `EndpointAuthorizationTest` and source isolation in `EndpointRequestTest`.

---

### Task 1: Define Domain Types and Application Ports

**Files:**
- Move: `api/src/Auth/AuthenticatedPrincipal.php` to `api/src/Domain/Auth/AuthenticatedPrincipal.php`
- Move: `api/src/Auth/AuthorizationException.php` to `api/src/Domain/Auth/AuthorizationException.php`
- Create: `api/src/Domain/Validation.php`
- Create: `api/src/Application/Port/UserRepository.php`
- Create: `api/src/Application/Port/OrganizationRepository.php`
- Create: `api/src/Application/Port/BallotRepository.php`
- Create: `api/src/Application/Port/PasswordRecoveryRepository.php`
- Create: `api/src/Application/Port/TokenRepository.php`
- Create: `api/src/Application/Port/MailTransport.php`
- Create: `api/src/Application/Port/TransactionManager.php`
- Create: `api/src/Infrastructure/Database/PdoTransactionManager.php`
- Modify: `api/src/Repository/UserRepository.php`
- Modify: `api/src/Repository/OrganizationRepository.php`
- Modify: `api/src/Repository/BallotRepository.php`
- Modify: `api/src/Repository/PasswordRecoveryRepository.php`
- Modify: `api/src/Auth/TokenRepository.php`
- Modify: `api/src/Mail/MailTransport.php`
- Modify: `api/src/ApiFactory.php`
- Modify: `api/src/Service/AuthenticationService.php`
- Modify: `api/src/Service/OrganizationService.php`
- Modify: `api/src/Service/BallotService.php`
- Modify: `api/src/Service/PasswordRecoveryService.php`
- Modify: `api/src/Service/SecurityKeyMailService.php`
- Modify: `api/src/Auth/RequestAuthenticator.php`
- Modify: `api/src/Auth/TokenService.php`
- Modify: `api/bootstrap.php`
- Modify: `api/tests/Unit/ValidationTest.php`
- Modify: `api/tests/Unit/PasswordRecoveryTest.php`
- Modify: `api/tests/Integration/OrganizationEndpointTest.php`
- Modify: `api/tests/Integration/BallotEndpointTest.php`
- Modify: `api/tests/Integration/VotingEndpointTest.php`
- Modify: `api/tests/Integration/MailEndpointTest.php`
- Modify: `api/tests/Integration/TokenServiceTest.php`
- Create: `api/tests/Integration/TransactionManagerTest.php`

**Interfaces:**
- Produces: `Vortex\Api\Application\Port\TransactionManager::run(callable $operation): mixed`; it commits when the callback returns, rolls back and rethrows on exceptions.
- Produces: Application repository and mail interfaces with the same public method signatures and return types as the corresponding existing concrete classes. Existing implementations adopt these interfaces without changing SQL or behavior.
- Produces: `Vortex\Api\Domain\Auth\AuthenticatedPrincipal`, `Vortex\Api\Domain\Auth\AuthorizationException`, and `Vortex\Api\Domain\Validation`; preserve their public fields, methods, status codes, and validation rules.

- [ ] **Step 1: Add focused tests for transaction outcomes and the namespaced validation class**

Add `testRunCommitsAndReturnsCallbackValue` and `testRunRollsBackAndRethrowsCallbackException` to `TransactionManagerTest`. Use the disposable `user` fixture table to assert the committed row remains and the row written before a thrown exception is absent. Update `ValidationTest` to import `Vortex\Api\Domain\Validation` and retain its existing field, email, password, name, address, and telephone assertions.

- [ ] **Step 2: Run the focused tests and verify the new types are missing**

Run from the repository root:

```sh
docker compose -f api/compose.test.yaml run --build --rm tests sh -lc 'vendor/bin/phpunit tests/Unit/ValidationTest.php tests/Integration/TransactionManagerTest.php'
```

Expected: FAIL because the namespaced validation class, transaction interface, and adapter do not yet exist.

- [ ] **Step 3: Add the ports and adapters**

Create the five repository interfaces by copying the existing signatures from `api/src/Repository/*.php` and `api/src/Auth/TokenRepository.php`; create the mail interface with `send(string $to, string $subject, string $body): void`. Add `PdoTransactionManager::run(callable $operation): mixed`, preserving callback return values and propagating exceptions after rollback. Make current repository implementations implement their matching ports. Make the current `api/src/Mail/MailTransport.php` interface extend the application port so existing service constructors continue to work until their migration. Move `AuthenticatedPrincipal` and `AuthorizationException` into `Domain/Auth`, update all source, bootstrap, and test imports, and move `Validation` into `Domain` with its existing rules. Remove the `ApiFactory` include of `Validations.php`.

- [ ] **Step 4: Run the full API suite and lint after the namespace migration**

Run:

```sh
docker compose -f api/compose.test.yaml run --build --rm tests sh -lc 'composer lint && composer test'
```

Expected: PASS with no SQL or endpoint behavior changes, and transaction rollback verified.

### Task 2: Move Authentication and Organization Use Cases Inward

**Files:**
- Move: `api/src/Service/AuthenticationService.php` to `api/src/Application/Service/AuthenticationService.php`
- Move: `api/src/Service/OrganizationService.php` to `api/src/Application/Service/OrganizationService.php`
- Modify: `api/src/ApiFactory.php`
- Modify: `api/organizationsLog.php`
- Test: `api/tests/Integration/AuthenticationEndpointTest.php`
- Test: `api/tests/Integration/OrganizationEndpointTest.php`
- Test: `api/tests/Contract/EndpointAuthorizationTest.php`

**Interfaces:**
- Consumes: the application ports from Task 1 and existing `Vortex\Api\Auth\TokenService`.
- Produces: application services with their current public operation signatures. Constructors depend on application ports, `Validation`, and `TransactionManager`, not PDO or concrete persistence classes.
- Produces: `OrganizationService::listAcceptedOrganizations(): array`, the application operation used by the public approved-organization endpoint.

- [ ] **Step 1: Add the approved-organization application test**

Add `testApprovedOrganizationListingIsAvailableThroughOrganizationService` to `OrganizationEndpointTest`. Assert that `ApiFactory::organizationService()->listAcceptedOrganizations()` returns the expected approved organizations. Keep the existing empty-list endpoint contract assertion in `EndpointAuthorizationTest`.

- [ ] **Step 2: Run the focused endpoint tests and verify the new service method is missing**

Run:

```sh
docker compose -f api/compose.test.yaml run --build --rm tests sh -lc 'vendor/bin/phpunit tests/Integration/AuthenticationEndpointTest.php tests/Integration/OrganizationEndpointTest.php tests/Contract/EndpointAuthorizationTest.php'
```

Expected: FAIL only for the new application operation before implementation.

- [ ] **Step 3: Move and refactor the two application services**

Move both service classes under `Application/Service`, update namespaces and imports, and inject the corresponding application ports. Replace direct PDO transaction management in company registration and organization approval with `TransactionManager::run`. Add `listAcceptedOrganizations()` to `OrganizationService` and update `organizationsLog.php` to call it instead of accessing the repository through `ApiFactory`.

- [ ] **Step 4: Run authentication, organization, and contract tests**

Run the same command from Step 2.

Expected: PASS with registration codes, user/profile responses, authorization outcomes, organization approval transaction behavior, and public organization-list response unchanged.

### Task 3: Move Ballot, Recovery, Mail, and Token Use Cases Inward

**Files:**
- Move: `api/src/Service/BallotService.php` to `api/src/Application/Service/BallotService.php`
- Move: `api/src/Service/PasswordRecoveryService.php` to `api/src/Application/Service/PasswordRecoveryService.php`
- Move: `api/src/Service/SecurityKeyMailService.php` to `api/src/Application/Service/SecurityKeyMailService.php`
- Move: `api/src/Auth/TokenService.php` to `api/src/Application/Auth/TokenService.php`
- Modify: `api/src/ApiFactory.php`
- Modify: `api/src/Auth/RequestAuthenticator.php`
- Test: `api/tests/Integration/BallotEndpointTest.php`
- Test: `api/tests/Integration/VotingEndpointTest.php`
- Test: `api/tests/Integration/MailEndpointTest.php`
- Test: `api/tests/Integration/TokenServiceTest.php`
- Test: `api/tests/Unit/PasswordRecoveryTest.php`

**Interfaces:**
- Consumes: Task 1 application repository, mail, and transaction ports; Task 2 application-service patterns.
- Produces: ballot, recovery, security-mail, and token services under `Vortex\Api\Application`, all depending on ports rather than PDO or infrastructure implementations. Operation signatures and public behavior remain unchanged.

- [ ] **Step 1: Run the existing service suites as behavior characterization**

Run the existing ballot, voting, mail, token, and recovery tests before moving these classes. They characterize transaction rollback, authorization, token behavior, and mail-failure behavior that the refactor must preserve.

- [ ] **Step 2: Verify the characterization suite passes before refactoring**

Run:

```sh
docker compose -f api/compose.test.yaml run --build --rm tests sh -lc 'vendor/bin/phpunit tests/Integration/BallotEndpointTest.php tests/Integration/VotingEndpointTest.php tests/Integration/MailEndpointTest.php tests/Integration/TokenServiceTest.php tests/Unit/PasswordRecoveryTest.php'
```

Expected: PASS on the current implementation; record this as the baseline for the refactor.

- [ ] **Step 3: Move the remaining application services and use the ports**

Move the four classes to the listed `Application` locations. Replace PDO transaction blocks in ballot creation/removal, recovery, and security-key mail with `TransactionManager::run`, retaining rollback behavior and exception propagation. Inject `TokenRepository` into the moved `TokenService`; update `RequestAuthenticator` and `ApiFactory` imports without changing token semantics.

- [ ] **Step 4: Run the focused service suites**

Run the same command from Step 2.

Expected: PASS; existing authorization, vote, recovery-code, password-hash, token, and mail-failure assertions remain unchanged.

### Task 4: Isolate PDO and Mail Implementations in Infrastructure

**Files:**
- Move: `api/src/Repository/UserRepository.php` to `api/src/Infrastructure/Persistence/UserRepository.php`
- Move: `api/src/Repository/OrganizationRepository.php` to `api/src/Infrastructure/Persistence/OrganizationRepository.php`
- Move: `api/src/Repository/BallotRepository.php` to `api/src/Infrastructure/Persistence/BallotRepository.php`
- Move: `api/src/Repository/PasswordRecoveryRepository.php` to `api/src/Infrastructure/Persistence/PasswordRecoveryRepository.php`
- Move: `api/src/Auth/TokenRepository.php` to `api/src/Infrastructure/Persistence/TokenRepository.php`
- Move: `api/src/Database/ConnectionFactory.php` to `api/src/Infrastructure/Database/ConnectionFactory.php`
- Move: `api/src/Mail/PhpMailerTransport.php` to `api/src/Infrastructure/Mail/PhpMailerTransport.php`
- Delete: `api/src/Mail/MailTransport.php`
- Modify: `api/src/ApiFactory.php`
- Modify: `api/tests/Integration/RepositoryTest.php`
- Modify: `api/tests/Integration/TokenServiceTest.php`
- Delete: `api/Crud.php`
- Delete: `api/DbConfig.php`
- Delete: `api/tests/Integration/CrudTest.php`

**Interfaces:**
- Consumes: Application ports from Task 1 and application services from Tasks 2–3.
- Produces: PDO-backed repository classes and PHPMailer adapter in `Infrastructure`, implementing their application ports. `ApiFactory` remains the temporary composition root until Task 6 moves it to `Bootstrap`.

- [ ] **Step 1: Verify the legacy generic CRUD helper has no runtime callers**

Use the existing test that loads `Crud.php` as the only direct caller characterization; confirm no API source references `Crud` or `DbConfig`. Keep the existing repository integration tests that cover literal SQL metacharacters and parameter binding.

- [ ] **Step 2: Move implementations behind their ports**

Move the concrete classes into `Infrastructure`, update namespaces and constructor wiring in `ApiFactory`, and update integration-test imports. Remove the old `MailTransport` compatibility interface after `PhpMailerTransport` implements the application port directly. Remove `Crud`, `DbConfig`, and `CrudTest` because their only use is the legacy generic helper; production code already uses focused repositories.

- [ ] **Step 3: Run persistence, token, and application integration tests**

Run:

```sh
docker compose -f api/compose.test.yaml run --build --rm tests sh -lc 'vendor/bin/phpunit tests/Integration/RepositoryTest.php tests/Integration/TokenServiceTest.php tests/Integration/AuthenticationEndpointTest.php tests/Integration/OrganizationEndpointTest.php tests/Integration/BallotEndpointTest.php tests/Integration/VotingEndpointTest.php tests/Integration/MailEndpointTest.php tests/Unit/PasswordRecoveryTest.php'
```

Expected: PASS, with no application service importing PDO or concrete Infrastructure classes.

### Task 5: Add HTTP Controllers and an Explicit Route Table

**Files:**
- Create: `api/src/Http/Controller/AuthenticationController.php`
- Create: `api/src/Http/Controller/OrganizationController.php`
- Create: `api/src/Http/Controller/BallotController.php`
- Create: `api/src/Http/Controller/PasswordRecoveryController.php`
- Create: `api/src/Http/Controller/SessionController.php`
- Create: `api/src/Http/Router.php`
- Create: `api/src/Http/Kernel.php`
- Move: `api/src/Auth/RequestAuthenticator.php` to `api/src/Http/RequestAuthenticator.php`
- Modify: `api/src/ApiFactory.php`
- Modify: `api/tests/Contract/EndpointInventoryTest.php`
- Create: `api/tests/Unit/Http/RouterTest.php`

**Interfaces:**
- Produces: `Router::__construct(array $routes)`, `Router::dispatch(string $method, string $path): void`, and `Router::routeDefinitions(): array`. Its route table keys are the existing relative URL paths and HTTP methods; values are controller callables.
- Produces: `Kernel::handle(string $method, string $path): void`, which handles CORS/preflight, exception mapping, and route dispatch.
- Produces: controller methods that parse the existing request fields with `JsonRequest`, invoke application services, and preserve `JsonResponse` JSON/text behavior.

- [ ] **Step 1: Add route-dispatch tests**

Add `RouterTest` cases proving a registered method/path invokes only its handler, an unknown path returns `{"error":"Not found"}` with 404, a known path with an unsupported method returns `{"error":"Method not allowed"}` with 405 and an `Allow` header, and raw or encoded traversal paths do not dispatch a registered route.

- [ ] **Step 2: Run the router tests and verify the router is missing**

Run:

```sh
docker compose -f api/compose.test.yaml run --build --rm tests sh -lc 'vendor/bin/phpunit tests/Unit/Http/RouterTest.php'
```

Expected: FAIL because `Router` and its behavior do not yet exist.

- [ ] **Step 3: Implement the HTTP controllers, route table, and kernel**

Create controllers grouped as follows: authentication (login, signup, company registration, user details, profile update); organization (approved/pending listings, counts, user/organization acceptance); ballot (manager ballots, creation/removal, voter assignments/lists, employee ballots/votes/options/results/security, security-key mail); password recovery (authenticated password change and the three recovery routes); session (logout). Register exactly the 29 path/method pairs from `tests/fixtures/endpoint-contracts.php`. Move CORS, OPTIONS, and exception mapping from the old bootstrap into `Kernel`; keep authorization and business rules in application services.

- [ ] **Step 4: Change endpoint inventory tests to compare route definitions to contracts**

Update `EndpointInventoryTest` to assert that the registered path/method pairs match every fixture entry exactly once; do not infer routes by walking PHP files.

- [ ] **Step 5: Run router and current HTTP contract tests**

Run:

```sh
docker compose -f api/compose.test.yaml run --build --rm tests sh -lc 'vendor/bin/phpunit tests/Unit/Http/RouterTest.php tests/Contract/EndpointInventoryTest.php'
```

Expected: PASS for route inventory, registered dispatch, unknown paths, traversal paths, and method handling. Existing HTTP tests continue to exercise the still-existing scripts until Task 6.

### Task 6: Install the Public Front Controller and Remove Endpoint Scripts

**Files:**
- Create: `api/public/index.php`
- Create: `api/public/.htaccess`
- Move: `api/src/ApiFactory.php` to `api/src/Bootstrap/ApiFactory.php`
- Delete: `api/login.php`, `api/signup.php`, `api/registerCompany.php`, `api/organizationsLog.php`, `api/getVotingBallots.php`, `api/getUserDetails.php`, `api/editProfile.php`, `api/changePassword.php`, `api/getRequestNo.php`, `api/getUnacceptedUsers.php`, `api/acceptUser.php`, `api/getUnacceptedOrganizations.php`, `api/acceptOrganization.php`, `api/checkSec.php`, `api/sendMail.php`, `api/removeBallot.php`, `api/createBallot.php`, and `api/logout.php`
- Delete: `api/AddUsersToVotingBallot/addUsers.php`, `api/AddUsersToVotingBallot/getUsers.php`, `api/AddUsersToVotingBallot/getVoters.php`, `api/AddUsersToVotingBallot/removeVoters.php`
- Delete: `api/EmployeeVotings/AddEmployeeVote.php`, `api/EmployeeVotings/getEmployeeVotingBallots.php`, `api/EmployeeVotings/getResults.php`, `api/EmployeeVotings/getVotingOptions.php`
- Delete: `api/forgetpassword/forgetpassword.php`, `api/forgetpassword/checkCode.php`, `api/forgetpassword/changePassword.php`
- Delete: `api/bootstrap.php`
- Modify: `api/.env.example`
- Modify: `api/tests/Contract/EndpointRequestTest.php`
- Modify: `api/tests/Contract/EndpointAuthorizationTest.php`
- Modify: `README.md`

**Interfaces:**
- Consumes: `Kernel`, `Router`, and `Bootstrap\ApiFactory` from Task 5.
- Produces: `api/public/index.php` as the only public PHP entrypoint; it loads Composer autoloading, constructs the kernel, and dispatches the original request path/method.
- Produces: explicit optional `API_BASE_PATH` normalization so the same route works at the root and under `/vortex/api/`; route matching ignores query strings and accepts only registered route paths.

- [ ] **Step 1: Reconfigure the HTTP contract tests to use `api/public/`**

Update the built-in server startup in request and authorization tests to use `api/public/` as the document root and `api/public/index.php` as the router script. Set `API_BASE_PATH=/vortex/api` for the test server. For every contract path, send a malformed POST at both the root mount and `/vortex/api/` with a query string; expect 400 for POST routes and 405 for GET-only routes, proving every path resolves before handler execution. Add direct-request assertions for `/src/`, `/vendor/`, `/tests/`, and `/.env.example` returning 404. In `EndpointAuthorizationTest`, also assert login retains its JSON-string response and invalid user/company registration retains its plain-text status response and content type.

- [ ] **Step 2: Run the contract tests and verify the new public boundary is missing**

Run:

```sh
docker compose -f api/compose.test.yaml run --build --rm tests sh -lc 'vendor/bin/phpunit tests/Contract'
```

Expected: FAIL because the public document root/front controller and the new deployment-path test setup are not yet present.

- [ ] **Step 3: Add the front controller and rewrite**

Move `ApiFactory` to `Vortex\Api\Bootstrap\ApiFactory`, update its consumers, create `public/index.php`, and add an Apache `.htaccess` rewrite that sends non-file requests to the front controller while preserving the original URL and query string. Read `API_BASE_PATH` from the process environment, defaulting to the empty root mount; when configured as `/vortex/api`, strip only that exact path prefix before route lookup. Keep source, vendor, tests, and environment files outside `public/`.

- [ ] **Step 4: Remove old executable routes and update documentation**

Delete the endpoint scripts and old `bootstrap.php` after confirming the route table serves every contract path. Add `API_BASE_PATH=/vortex/api` to `.env.example` as the production mount example. Update the README to require `api/public/` as document root, describe the rewrite/fallback requirement and `API_BASE_PATH`, and label the Apache `.htaccess` behavior as an example for other supported web servers.

- [ ] **Step 5: Run the complete PHP lint and test suite**

Run from the repository root:

```sh
docker compose -f api/compose.test.yaml run --build --rm tests sh -lc 'composer lint && composer test'
```

Expected: PASS on PHP 8.6/MySQL 8.4; all 29 route contracts and application tests pass, and lint covers first-party source, public entrypoint, and tests.
