# Vortex

Vortex is a mobile voting application with a PHP/MySQL API and an Ionic client.
The API is being modernized in stages, with repeatable tests for application-owned
behavior and its direct integrations.

## PHP API

The API source is in [`api/`](./api/). It uses PHP 8.6, PDO/MySQL, Composer,
prepared statements, and JSON request/response contracts. The deployment host's
PHP and MySQL versions are not documented in this repository; verify that the
host supports the runtime and extensions below before deploying.

### Local configuration

Copy [`api/.env.example`](./api/.env.example) as a reference and provide its
values through your local process manager or deployment environment. The API
does not automatically load `.env` files.

Configure database access with `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and
`DB_PASSWORD`. Mail delivery uses `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`,
`SMTP_PASSWORD`, `SMTP_ENCRYPTION` (`tls` or `ssl`), `SMTP_FROM_ADDRESS`, and
`SMTP_FROM_NAME`. Set `CORS_ALLOWED_ORIGINS` to a comma-separated list of
trusted client origins; do not use `*` for production.

Never commit database or SMTP credentials. The legacy API contained an SMTP
credential that has been removed from the source; rotate it with the mail
provider before deployment.

### Tests and lint

Install Docker with Compose. The test Compose file starts PHP 8.6 and a
disposable MySQL 8.4 database named `vortex_test`; test configuration is supplied
by Compose and does not use a production database.

From the repository root:

```sh
docker compose -f api/compose.test.yaml run --build --rm tests composer install
docker compose -f api/compose.test.yaml run --rm tests composer lint
docker compose -f api/compose.test.yaml run --rm tests composer test
```

The test database guard requires `APP_ENV=test` and a database name ending in
`_test`. The integration suite recreates its fixture schema and must only be
used with the disposable test database.

### Authentication and API behavior

- Login returns an opaque bearer token; the API stores only its SHA-256 hash.
- Tokens expire after 12 hours and are revoked by logout. The coordinated
  client migration keeps the token in memory only, so restarting the app
  requires logging in again.
- Send protected requests with `Authorization: Bearer <token>`. Missing or
  invalid tokens receive `401`; authenticated requests without the required
  role or resource ownership receive `403`.
- Public routes include login, registration, approved-organization listing,
  and password recovery. A recovery password change must include the valid
  one-time code.
- Employee ballot, vote, result, and security-key access is restricted to the
  employee's current organization and voter assignment. Managers are scoped to
  their own organization; administrator access is limited to organization
  approval.
- Ballot dates and times are interpreted as UTC. Employees may replace their
  vote while a ballot is open. Managers may view their own ballot options and
  results only outside the open voting interval.
- CORS preflight is unauthenticated, while allowed origins and the
  `Authorization` header are configured by the API.

### Database migration and release

Apply [`api/migrations/001_create_api_tokens.sql`](./api/migrations/001_create_api_tokens.sql)
to the existing application database before releasing the authenticated API.
This migration is additive. The production schema is not tracked here, so
verify the deployed schema, take a backup, and review the migration against that
schema before applying it.

The API and Ionic client must be released together: protected API calls now
require bearer tokens, while the Ionic source still needs its coordinated
authentication and password-recovery migration. Confirm the production PHP
version, PDO MySQL extension, database compatibility, SMTP settings, CORS
origins, HTTPS, and migration state before deployment.

## Ionic client

The legacy Ionic application is in [`ionic/`](./ionic/). Its modernization is
planned separately from the API work; see the implementation plans in
[`docs/superpowers/plans/`](./docs/superpowers/plans/).
