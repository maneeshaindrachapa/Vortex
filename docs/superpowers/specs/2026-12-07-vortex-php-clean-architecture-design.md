# Vortex PHP API Clean Architecture Design

**Status:** Approved

## Intent

Restructure the PHP API so its application code has clear boundaries and can
evolve independently of HTTP routing, database access, and mail delivery. The
user's stated goal is to use clean architecture. Keep the existing Ionic client
working against the same API URLs and preserve current request, response, and
authorization behavior.

## Current state

- Composer maps `Vortex\Api\` to `api/src/`, which already contains HTTP helpers,
  authentication, services, repositories, database setup, and mail adapters.
- Twenty-nine HTTP endpoints are separate PHP scripts at the API root and in
  `AddUsersToVotingBallot/`, `EmployeeVotings/`, and `forgetpassword/`.
  They parse requests, call services, and send responses.
- `bootstrap.php` currently configures CORS, preflight handling, and exception
  responses. The legacy `Crud.php`, `DbConfig.php`, and `Validations.php` also
  remain at the API root; `Validation` is used by application code, while
  `Crud` and `DbConfig` are only directly exercised by their legacy integration
  test.
- Endpoint contract tests assert that each route exists, accepts its declared
  method and inputs, and preserves response and authorization behavior. The
  current tests run PHP's built-in server with `api/` as its document root.
- The production client uses the same-origin path `/vortex/api/`. The owner
  confirms the deployment can serve `api/public/` as its document root and
  rewrite the existing endpoint URLs to the front controller; the specific
  web-server product/configuration is not documented.

## Goals

- Put first-party runtime/application code and route definitions under
  `api/src/`, organized by inward-facing dependencies:
  - **Domain:** business rules and validation that do not depend on HTTP, PDO,
    or mail.
  - **Application:** use cases and ports for persistence and external effects.
  - **Infrastructure:** PDO-backed persistence and PHPMailer implementations.
  - **HTTP:** the explicit route table, request/response adapters, controllers,
    and exception-to-response mapping.
- Keep dependency construction in one composition root under `src/`; HTTP
  handlers must not open database connections or instantiate infrastructure
  adapters directly.
- Replace the many executable endpoint scripts with a single minimal
  `api/public/index.php` entrypoint. Keep application source, Composer
  dependencies, tests, and environment configuration outside the web document
  root.
- Preserve all 29 existing endpoint URLs, methods, authorization policies,
  request fields, response shapes/statuses, CORS behavior, and error handling.
- Add explicit not-found and unsupported-method behavior for requests that do
  not match the route table.
- Keep focused unit, integration, and HTTP contract tests for the new structure.
- Document the public document root and rewrite/front-controller requirements
  for deployment.

## Non-goals

- Change product behavior, API payloads, authorization rules, data schema, or
  the Ionic client.
- Introduce a PHP framework, router package, ORM, or other new dependency.
- Move PHPUnit tests or Composer-managed third-party code into `src/`.
- Change password handling, database design, voting rules, or mail content.
- Retain generic legacy `Crud`/`DbConfig` utilities if they have no production
  callers; repository behavior remains covered through repository/application
  tests.

## Anti-goals

- Expose `src/`, `vendor/`, tests, or environment files as web-accessible paths.
- Keep a second executable PHP file for every endpoint after introducing the
  front controller.
- Let the router or controllers contain business rules or persistence logic.
- Change an endpoint contract silently as part of file moves.
- Add broad abstractions that are not needed by the existing API.

## Constraints and decisions

- **Selected approach:** one front controller in `api/public/`, with an
  explicit route table and HTTP adapters under `api/src/Http/`. Web-server
  rewrites must send the existing `.php` endpoint paths to the front
  controller without changing the externally visible URLs.
- **Public entrypoint exception:** application/runtime implementation and route
  definitions move under `src/`; `public/index.php` remains outside it because
  the web server needs a public PHP entrypoint. This keeps the source tree
  outside the document root. PHPUnit code remains in `tests/`, and Composer
  dependencies remain in `vendor/`.
- **Layering:** dependencies point inward. Domain code has no infrastructure or
  HTTP dependencies; application use cases depend on ports; infrastructure
  implements those ports; HTTP adapts requests and responses and invokes
  application use cases. Keep the existing PHP 8.6, PDO/MySQL, Composer, and
  PHPMailer stack.
- **Routing:** dispatch only explicitly registered paths and methods. Preserve
  nested route paths and the existing `/vortex/api/` production mount as well
  as the root mount used by tests. Query strings do not affect route matching.
- **Legacy helpers:** move the used `Validation` behavior into the appropriate
  namespaced source layer without changing its rules. Remove `Crud` and
  `DbConfig` from runtime only after confirming they have no application
  callers; do not retain them solely for a test-only API.
- **Deployment:** serve `api/public/` as the document root and configure
  fallback rewrites to `index.php`. The owner confirms the host can support
  this. The web-server product/configuration is unknown, so document the
  required behavior and a clearly labeled configuration example; verify the
  resulting configuration in the deployment environment.

## Approaches considered

1. **Keep one thin PHP adapter at each endpoint URL.** This is the least
   disruptive deployment change, but leaves many runtime PHP files outside
   `src/` and preserves endpoint-specific executable scripts.
2. **Use one public front controller — selected.** A single public entrypoint
   rewrites existing endpoint URLs to a route table and handlers in `src/`.
   This centralizes the HTTP boundary, keeps the source tree private, and
   preserves client compatibility. It requires the web document root and
   rewrite configuration to change.

The front controller is selected because it best meets the clean-architecture
goal while maintaining the current client contract. Putting the executable
entrypoint itself inside `src/` would compromise the boundary between private
application code and the web document root.

## Validation expectations

- The route table and contract fixture agree on all 29 current paths, methods,
  authorization policies, and declared input/response behavior.
- HTTP tests run through the new public front controller and verify malformed
  JSON, missing fields, authentication, CORS/preflight, and public endpoint
  behavior.
- Unknown paths and unsupported methods return deliberate 404 and 405
  responses, respectively, without reaching application use cases.
- Existing unit and database integration tests pass after moving the
  application code and retiring unused legacy helpers.
- `composer lint` and `composer test` pass in the isolated PHP 8.6/MySQL 8.4
  Docker test environment.
- A request to an existing endpoint URL works both at the API root and under
  `/vortex/api/`; direct requests for `src/`, `vendor/`, tests, and environment
  files are not served.
- The README documents how to configure the document root and rewrites. Verify
  the selected web-server configuration in the deployment environment.

## Left to the builder

- Choose the smallest controller and use-case boundaries that fit the current
  services; do not split classes merely to match folder names.
- Decide the precise names and placement of migrated classes while preserving
  the Composer PSR-4 namespace.
- Select route normalization and not-found/method-not-allowed response bodies
  consistent with the API's existing error conventions.
- Use the PHP built-in server's router mode for contract tests, and keep test
  startup/teardown isolated and deterministic.
- Provide rewrite documentation suited to the known project mount; do not
  invent server-specific production configuration beyond a clearly labeled
  example.
