# Task 4 Report: Isolate PDO and Mail Implementations in Infrastructure

## Status

Implementation and verification complete. Commit details are provided in the completion summary.

## Implementation

- Moved the User, Organization, Ballot, Password Recovery, and Token PDO repositories to `Vortex\Api\Infrastructure\Persistence`; all continue implementing the corresponding `Application\Port` interfaces.
- Moved `ConnectionFactory` to `Vortex\Api\Infrastructure\Database`.
- Moved `PhpMailerTransport` to `Vortex\Api\Infrastructure\Mail` and made it implement `Application\Port\MailTransport` directly. Deleted the compatibility `Vortex\Api\Mail\MailTransport` interface.
- Updated `ApiFactory` to compose the infrastructure adapters while exposing repository and mail application ports.
- Updated tests to import the new adapter namespaces and the application mail port.
- Preserved repository integration coverage for literal SQL metacharacters and parameter binding.

## Legacy Helper Removal

Before deletion, searched API source and confirmed there were no runtime references to `Crud` or `DbConfig`. `CrudTest.php` was the only direct test caller loading `Crud.php`; `Crud.php` itself required `DbConfig.php`. The endpoint inventory test only listed the two legacy filenames in its exclusions. Deleted `Crud.php`, `DbConfig.php`, and `CrudTest.php`, then removed the stale inventory exclusions.

## Verification

All API tests were run using `api/compose.test.yaml` in the isolated PHP 8.6/MySQL environment configured for `vortex_test`.

The required focused command was first run as a baseline: PASS, 44 tests / 145 assertions. After updating test imports to the new namespaces but before moving the adapters, the same command failed as expected with 44 class-not-found errors. Following implementation, it passed: 44 tests / 145 assertions.

```sh
docker compose -f api/compose.test.yaml run --build --rm tests sh -lc 'vendor/bin/phpunit tests/Integration/RepositoryTest.php tests/Integration/TokenServiceTest.php tests/Integration/AuthenticationEndpointTest.php tests/Integration/OrganizationEndpointTest.php tests/Integration/BallotEndpointTest.php tests/Integration/VotingEndpointTest.php tests/Integration/MailEndpointTest.php tests/Unit/PasswordRecoveryTest.php'
```

The required full lint and test command passed. Lint reported no syntax errors; PHPUnit passed 70 tests / 510 assertions. The suite has three fewer tests and six fewer assertions than the prior 73/516 baseline because the three-test legacy `CrudTest.php` was intentionally removed.

```sh
docker compose -f api/compose.test.yaml run --build --rm tests sh -lc 'composer lint && composer test'
```

`git diff --check` passed. A source scan found no `PDO` or `Infrastructure` imports under `api/src/Application` and no stale legacy adapter namespaces or `Crud`/`DbConfig` references under API source/tests.

## Concerns

None identified. The task changes adapter location and composition only; endpoint contracts and repository behavior were unchanged.
