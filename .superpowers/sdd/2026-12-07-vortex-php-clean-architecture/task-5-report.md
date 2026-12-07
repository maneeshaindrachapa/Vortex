# Task 5 Report — HTTP Controllers and Explicit Route Table

## Status

Complete. The HTTP adapter layer, explicit route table, kernel, and route inventory checks are implemented. The legacy endpoint scripts remain in place for Task 6.

## Implementation

- Added the five HTTP controllers, `Router`, and `Kernel`.
- Moved `RequestAuthenticator` from `Auth` to `Http` and updated its composition-root reference.
- Registered the 29 path/method pairs from `endpoint-contracts.php` in `ApiFactory`; controller construction is deferred until dispatch so route inventory and preflight do not require a database connection.
- Updated `EndpointInventoryTest` to compare registered path/method pairs with the fixture and reject duplicate pairs.
- Delegated legacy bootstrap CORS, OPTIONS, and exception mapping to `Kernel` while keeping the existing scripts operational.
- Router dispatch rejects raw and URL-encoded traversal paths, returns the specified JSON 404/405 responses, and emits the `Allow` header for unsupported methods.

## Test-first evidence

The required Router test file was added and run before production Router code:

```text
docker compose -f api/compose.test.yaml run --build --rm tests sh -lc \
  'vendor/bin/phpunit tests/Unit/Http/RouterTest.php'
```

RED: expected failure because `Vortex\Api\Http\Router` did not exist — 4 errors, all `Class "Vortex\Api\Http\Router" not found`.

GREEN after implementation:

```text
vendor/bin/phpunit tests/Unit/Http/RouterTest.php tests/Contract/EndpointInventoryTest.php
OK (6 tests, 162 assertions)
```

Additional Kernel tests first exposed that preflight used the global method instead of `handle()`'s method argument and that factory route construction eagerly required database configuration. Both were corrected. The combined Kernel, Router, and inventory tests then passed: 10 tests, 169 assertions.

## Final verification

Focused route/inventory command:

```text
docker compose -f api/compose.test.yaml run --build --rm tests sh -lc \
  'vendor/bin/phpunit tests/Unit/Http/RouterTest.php tests/Contract/EndpointInventoryTest.php'
OK (6 tests, 162 assertions)
```

Full isolated PHP 8.6 / MySQL 8.4 suite:

```text
docker compose -f api/compose.test.yaml run --build --rm tests sh -lc \
  'composer lint && composer test'
PHP lint: no syntax errors
PHPUnit: OK (78 tests, 533 assertions)
```

The Docker Compose test service uses the required `vortex_test` database.

## Scope and follow-up

No dependency or framework was added. Existing endpoint scripts and their URLs remain unchanged. The production `/vortex/api/` and test root mounts are not altered in Task 5; Task 6 must connect the new kernel to the front controller and verify both mounts.

Commit: see the Task 5 completion response.
