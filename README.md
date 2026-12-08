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

Serve `api/public/` as the web document root; keep `api/src/`, `api/vendor/`,
`api/tests/`, and environment files outside it. Configure the web server to
rewrite non-file requests to `api/public/index.php` while preserving the
original URL and query string. The API defaults to a root mount; set
`API_BASE_PATH=/vortex/api` for the production `/vortex/api/` mount. Only that
exact path prefix is removed before route matching. The
[`api/public/.htaccess`](./api/public/.htaccess) file is an Apache example;
other supported web servers need an equivalent fallback rewrite.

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
docker compose -f api/compose.test.yaml run --build --rm tests sh -lc 'composer install && composer lint && composer test'
```

The test database guard requires `APP_ENV=test` and a database name ending in
`_test`. The integration suite recreates its fixture schema and must only be
used with the disposable test database.

#### Test Endpoints (Phase 4)

Backend test endpoints (`/test/health.php`, `/test/reset-db.php`, `/test/seed-db.php`, etc.) 
are only active when `APP_ENV=test`. These endpoints enable E2E test database management, allowing tests to reset state between runs and seed fixture data. They are completely disabled in production (`APP_ENV=production`).

See [Test Endpoints Documentation](./docs/testing-endpoints.md) for detailed endpoint specifications, 
security considerations, and E2E integration examples.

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

The API and modern Ionic client must be released together because protected API
calls require bearer tokens. Confirm the production PHP version, PDO MySQL
extension, database compatibility, SMTP settings, CORS origins, HTTPS, and
migration state before deployment. Existing ballot schedule values are
interpreted as UTC; confirm that matches historical schedules before release.

## Ionic client

The supported Ionic Angular/Capacitor application is in [`ionic/`](./ionic/).
The original Ionic 3/Cordova project is retained as an archived reference in
[`ionic-legacy/`](./ionic-legacy/); use the modern project for development.

### Architecture (Clean Architecture - Phase 1 Complete)

The Ionic client has been refactored to use a clean, feature-based layered architecture:

**Folder Structure:**
```
ionic/src/
├── app/                          # App configuration and routing
├── core/                          # Core infrastructure (@core alias)
│   └── http/                      # HTTP client, interceptors, API config
├── shared/                        # Shared utilities (@shared alias)
│   └── types/                     # API type definitions
└── features/                      # Feature modules (@features alias)
    ├── auth/                      # Authentication feature
    │   ├── domain/                # Domain models and interfaces
    │   ├── application/           # Application services
    │   └── presentation/          # Pages and components
    ├── ballot/                    # Voting ballot feature
    ├── employee/                  # Employee management
    ├── admin/                     # Admin panel
    ├── profile/                   # User profile
    └── common/                    # Shared components
```

**Architecture Principles:**
- **Layered Design**: Each feature has domain (models) → application (services) → presentation (UI)
- **Dependency Flow**: Presentation depends on Application, which depends on Domain. Never cross-feature dependencies.
- **Core Infrastructure**: HTTP, auth, and tokens in `core/` - shared across all features
- **Type Safety**: Shared types in `src/shared/types/` for API contracts
- **Path Aliases**: Use @core, @shared, @features for clean imports

**Contributing to the Codebase:**
1. Add features in `src/features/<feature-name>/`
2. Create domain models in `domain/` folder (plain classes with no dependencies)
3. Create application services in `application/` folder (business logic)
4. Create pages/components in `presentation/` folder (UI)
5. Use path aliases: `import { X } from '@features/auth/application/auth-service'`
6. Never import from other features' application/domain layers

For detailed architecture guidelines, see [`docs/architecture.md`](./docs/architecture.md).

### Prerequisites and local configuration

- Node.js 24 or newer and npm 11.19.0 (the version pinned by `packageManager`).
- For Android: JDK 21, Android Studio 2026.1.4 or newer, and Android SDK
  Platform 37. The app uses application ID `io.ionic.starter` to preserve the
  existing Android identity; confirm the release signing identity separately.
- A running PHP API and database for end-to-end use. The development client
  defaults to `http://localhost:8080/`; allow the browser origin
  `http://localhost:4200` in `CORS_ALLOWED_ORIGINS`. The production build uses
  the same-origin path `/vortex/api/`. Update
  [`ionic/src/environments/environment.ts`](./ionic/src/environments/environment.ts)
  or [`environment.prod.ts`](./ionic/src/environments/environment.prod.ts) if
  the deployment uses different API paths. API configuration is provided
  through process/deployment environment variables; `.env` files are not loaded
  automatically.

The test Compose environment is isolated from production data. See
[`api/compose.test.yaml`](./api/compose.test.yaml) and
[`api/.env.example`](./api/.env.example) for the API test setup and local
configuration variable names.

### Docker setup (Phase 2)

The full Vortex stack (Ionic + PHP API + MySQL) can run in Docker containers for consistent development environments. See [`docs/DOCKER.md`](./docs/DOCKER.md) for complete Docker setup and usage instructions.

**Quick start:**

```sh
# Start all services (Ionic on 4200, API on 8000, MySQL on 3306, Mail UI on 8025)
docker-compose up -d

# Watch logs
docker-compose logs -f

# Stop services
docker-compose down
```

**Using Make for convenience:**

```sh
make -f Makefile.docker start       # Start all services
make -f Makefile.docker docker-logs # Watch logs
make -f Makefile.docker docker-test # Run tests in containers
make -f Makefile.docker stop        # Stop services
make -f Makefile.docker help        # List all commands
```

**Services:**
- **Ionic App** (port 4200): `http://localhost:4200`
- **PHP API** (port 8000): `http://localhost:8000`
- **MySQL** (port 3306): `mysql://root:root@localhost:3306/vortex`
- **MailHog UI** (port 8025): `http://localhost:8025` (email testing)

### Browser development and checks

From the repository root, install the locked client dependencies:

```sh
(cd ionic && npm ci)
```

Start the browser development server in a separate terminal:

```sh
cd ionic && npm start
```

**Running Tests and Quality Checks:**

Lint the codebase:
```sh
(cd ionic && npm run lint)
```

Run unit tests with coverage:
```sh
(cd ionic && npm test -- --watch=false)
```

Run linting, tests, and production build together:
```sh
(cd ionic && npm run lint) && \
(cd ionic && npm test -- --watch=false) && \
(cd ionic && npm run build)
```

**Test Coverage:**
- Linting: ESLint with TypeScript/Angular rules catches type errors and style issues
- Unit Tests: Vitest with jsdom runs component and service tests
- Build Verification: Angular CLI builds for production and reports bundle size

**Current Test Status:**
✅ Linting: All files pass  
⏳ Unit Tests: Framework set up, test infrastructure ready  
⏳ Production Build: Architecture migration complete, module resolution optimization needed

**Testing the Clean Architecture:**

The refactored codebase uses clean architecture principles. To verify it works:

1. **Check the structure:**
   ```sh
   cd ionic && find src/features -type d -name "domain" -o -name "application" -o -name "presentation"
   ```
   This should show organized feature folders with clear layer separation.

2. **Verify imports use path aliases:**
   ```sh
   cd ionic && grep -r "from '@" src/features --include="*.ts" | head -5
   ```
   Should see imports like `from '@features/auth/application/auth-service'`

3. **Check no cross-feature dependencies:**
   ```sh
   cd ionic && grep -r "from '\.\.\/\.\.\/" src/features --include="*.ts" | grep -v "auth/application\|ballot/application" | head
   ```
   Should show minimal cross-feature imports (only where necessary)

4. **Lint the TypeScript:**
   ```sh
   (cd ionic && npm run lint)
   ```
   Should show "All files pass linting."

5. **Run tests to verify service integration:**
   ```sh
   (cd ionic && npm test -- --watch=false)
   ```
   Runs all component and service tests with Vitest.

## Testing

Vortex includes comprehensive testing at multiple levels: unit tests (Vitest) and E2E tests (Playwright).

### Quick Start

**Unit Tests (Vitest):**
```bash
cd ionic
npm run test:ci      # Headless - CI mode
npm test             # Watch mode - re-runs on file changes
```

**E2E Tests (Playwright):**
```bash
# Local (requires services running)
npm test                 # Run all E2E tests
npm run test:debug       # Debug mode
npm run test:ui          # Interactive UI mode

# Docker Compose (fully containerized)
make -f Makefile.e2e e2e-setup    # Start services
make -f Makefile.e2e e2e-test     # Run tests
make -f Makefile.e2e e2e-down     # Stop services
```

### Test Structure

```
Tests:                  Coverage:                    CI/CD:
├── Unit Tests          ├── Services (70%+)          ├── GitHub Actions
│   └── Vitest          ├── Components (fixtures)    ├── Multi-browser E2E
├── E2E Tests           └── Page Objects             └── Docker integration
│   ├── Authentication  
│   ├── Ballot Management
│   ├── Voting Workflows
│   └── Results Analysis
└── Integration         Database Seeding:
    └── API + DB        ├── 10+ test users
                        ├── 5+ ballot scenarios
                        └── Fixture management
```

### Documentation

- **[Complete Testing Guide](./docs/testing-guide.md)** - Comprehensive testing documentation
- **[E2E README](./e2e/README.md)** - E2E-specific details and best practices
- **[Unit Test Configuration](./ionic/vitest.config.ts)** - Vitest setup
- **[Playwright Configuration](./playwright.config.ts)** - E2E configuration

### Test Files

- **Unit Tests**: `ionic/src/**/*.spec.ts` (25+ test files)
- **E2E Tests**:
  - `e2e/suites/auth.spec.ts` - Authentication (13 tests)
  - `e2e/suites/auth-advanced.spec.ts` - Password reset & RBAC (11 tests)
  - `e2e/suites/ballot.spec.ts` - Ballot management (10 tests)
  - `e2e/suites/voting.spec.ts` - Voting workflows (8 tests)
  - `e2e/suites/results.spec.ts` - Results viewing (9 tests)
  - `e2e/suites/fixtures.spec.ts` - Test data validation (12 tests)
- **Test Helpers**:
  - `e2e/helpers/page-helpers.ts` - Page Object Models
  - `e2e/helpers/fixture-manager.ts` - Test data management
  - `e2e/helpers/api-client.ts` - API testing utilities
  - `e2e/helpers/db-reset.ts` - Database management

### CI/CD Integration

Automated testing on every push and PR:

```bash
# GitHub Actions workflows
.github/workflows/unit-tests.yml   # Unit tests (Node 18, 20)
.github/workflows/e2e-tests.yml    # E2E tests (Chromium, Firefox, WebKit)
```

**Architecture Documentation:**

For comprehensive architecture details, design decisions, and contribution guidelines:
- [`docs/architecture.md`](./docs/architecture.md) - Complete architecture guide
- [`docs/testing-guide.md`](./docs/testing-guide.md) - Complete testing guide  
- [`docs/superpowers/plans/2026-12-07-ionic-clean-architecture-phase1.md`](./docs/superpowers/plans/) - Implementation plan

The production web assets are written to `ionic/dist/ionic-modern/browser`.
The current build succeeds but emits an Angular initial-bundle warning
(973.84 kB raw against the configured 500 kB warning budget); keep this visible
when reviewing release performance.

### Android sync and build

After building the web app, synchronize the native project and build a debug
APK:

```sh
(cd ionic && npx cap sync android)
(cd ionic/android && ./gradlew assembleDebug)
```

The debug APK is written under
`ionic/android/app/build/outputs/apk/debug/`. Android sync and Capacitor doctor
have passed, but the Gradle APK build was not verified in this environment
because Java could not validate the certificate chain while downloading the
Gradle wrapper distribution. Verify an APK build on a host with a working
Gradle trust chain and Android SDK before release.

### Direct client dependencies

The direct packages are pinned in [`ionic/package.json`](./ionic/package.json)
and locked by `ionic/package-lock.json`. Their application integration is
covered by the client suite:

| Packages | Application use and integration check |
| --- | --- |
| `@angular/common`, `@angular/compiler`, `@angular/core`, `@angular/forms`, `@angular/platform-browser`, `@angular/router`, `@ionic/angular` | UI, routing, and forms; exercised by standalone page tests and the production build. |
| `rxjs`, `tslib` | Provider request flows and runtime helpers; exercised by API provider and page tests. |
| `chart.js` | Ballot result charts; checked by the chart-controller integration test and results-page data/rendering tests. |
| `@capacitor/core`, `@capacitor/android`, `@capacitor/cli`, `@capacitor/splash-screen`, `@capacitor/status-bar` | Android shell, sync, and native lifecycle; checked by Capacitor sync/doctor and `PlatformLifecycleService` tests. |
| `@angular/build`, `@angular/cli`, `@angular/compiler-cli` | Browser build, dev server, and Angular compilation; exercised by the client build and start commands. |
| `@eslint/js`, `angular-eslint`, `eslint`, `typescript-eslint`, `typescript` | TypeScript and template linting; exercised by `npm run lint` and Angular compilation. |
| `vitest`, `jsdom` | Unit-test runner and browser-like test environment; exercised by `npm test -- --watch=false`. |
| `@playwright/test` | E2E test runner and browser automation; exercised by `npm test` with Chromium, Firefox, WebKit. |
| `docker-compose` | Test containerization; exercised by `make -f Makefile.e2e` commands. |
