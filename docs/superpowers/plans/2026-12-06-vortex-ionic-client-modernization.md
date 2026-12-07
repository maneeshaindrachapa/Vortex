# Vortex Ionic Client Modernization Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Migrate the legacy Ionic client to a supported Ionic Angular/Capacitor toolchain, add meaningful tests across its pages and dependency integrations, and verify Android/browser builds.

**Architecture:** Build the supported client in a temporary `ionic-modern/` workspace while leaving the current `ionic/` app runnable as a reference. Port the existing screens and API contracts in feature slices, test each slice, then switch the modern app into `ionic/` and retain the prior tree as `ionic-legacy/` until its release assets have been reviewed. Keep API calls in the existing provider boundaries, make the API base URL environment-configurable, test HTTP through Angular HTTP testing utilities, and retain only dependencies with verified usage.

**Tech Stack:** Actively supported compatible Ionic Angular, Angular, Capacitor, TypeScript, RxJS, and test-runner versions selected at implementation time; npm lockfile; Angular HTTP testing; Capacitor Android and web.

**Spec:** [2026-12-06-vortex-modernization-design.md](../specs/2026-12-06-vortex-modernization-design.md) and [2026-12-06-vortex-bearer-auth-design.md](../specs/2026-12-06-vortex-bearer-auth-design.md)

## Global Constraints

- **Client direction:** migrate from Ionic 3/Cordova to a currently supported Ionic Angular and Capacitor toolchain. Preserve Android and browser build targets and existing flows; choose exact compatible stable versions during planning and lock them.
- **Deployment:** the client and API can be released together. The current PHP host/runtime is unknown, so identify it before locking the PHP baseline; select a supported version the deployment target can run, or surface host changes as a prerequisite.
- **Testing scope:** cover all first-party application modules and API behavior; test Vortex's integration with each direct dependency. Do not duplicate third-party upstream suites.
- Preserve existing user-visible voting, account, organization, and password-recovery flows and existing data where practical.
- Do not add product features or expand supported platforms beyond Android and browser.
- Keep bearer tokens in memory only; never persist passwords or tokens, and require login after app/browser restart.
- Interpret stored ballot date/time values as UTC, matching the API's server-side voting-window checks.
- Attach the verified session token to every protected API request; clear in-memory session state on logout or 401.
- Release the client together with the PHP API because protected endpoints reject requests without a valid 12-hour bearer token.

## Review Focus

- Missing or invalid account inputs must not issue requests; pin this in `LoginPage` and `SignUpPage` form tests.
- HTTP errors, malformed API responses, and offline conditions must end loading states and show recoverable errors; pin this in provider/page error tests.
- App/browser restart must not restore a session or retain credentials; pin this in authentication lifecycle tests.
- Missing, expired, or revoked API tokens must clear the in-memory session and route the user back to login; pin this in auth-interceptor tests.
- Ballot boundaries (not started, open, closed) and ballots with zero results must render and behave predictably; pin these in voting and results tests.
- Eligible employees may replace a vote while the ballot is open, but retries must not create duplicate voter records; pin this in voting tests.
- Repeated taps or retries must not submit duplicate assignments; pin this in voter-management tests.

---

### Task 1: Select and establish the supported client toolchain

**Files:**
- Create: `ionic-modern/package.json`
- Create: `ionic-modern/package-lock.json`
- Create: `ionic-modern/ionic.config.json`, Angular workspace/TypeScript/lint/test configuration, and Capacitor configuration required by the selected toolchain
- Create: `ionic-modern/src/` app bootstrap and initial test entry
- Leave: existing `ionic/` application and release assets unchanged during migration

**Interfaces:**
- Consumes: the approved Android/browser targets and the API contract inventory from the PHP plan.
- Produces: locked, mutually compatible supported framework versions and repeatable `npm test`, `npm run lint`, and production build scripts in `ionic-modern/`.

- [ ] **Step 1: Verify Android/browser constraints and choose compatible versions**

  Check the supported PHP/API deployment target and current Ionic/Angular/Capacitor compatibility. Pin exact mutually supported stable versions in `package.json`; identify any required Android SDK/JDK versions before changing the project.
- [ ] **Step 2: Scaffold the supported client beside the legacy app**

  Create the modern Angular/Ionic workspace and test runner with Capacitor. Preserve Android/browser targets and avoid bringing unused packages forward; do not change the existing `ionic/` tree yet.
- [ ] **Step 3: Install the locked dependencies**

  Run: `cd ionic-modern && npm install`
  Expected: a checked-in lockfile is created and all selected packages install without peer-dependency overrides or ignored conflicts.
- [ ] **Step 4: Verify a minimal build/test entry**

  Run: `cd ionic-modern && npm test -- --watch=false && npm run build`
  Expected: the new runner discovers its initial first-party specs and the empty app shell compiles; the existing `ionic/` app remains runnable as the migration reference.
- [ ] **Step 5: Commit the client foundation**

  ```bash
  git add ionic-modern
  git commit -m "Upgrade Ionic client toolchain"
  ```

### Task 2: Modernize API providers and pin provider contracts

**Files:**
- Create/modify: `ionic-modern/src/environments/environment.ts`, `ionic-modern/src/environments/environment.prod.ts`
- Create/modify: `ionic-modern/src/providers/auth-service/auth-service.ts`
- Create: `ionic-modern/src/providers/auth-service/auth-token.service.ts`, `ionic-modern/src/providers/auth-service/auth-token.interceptor.ts`
- Create/modify: `ionic-modern/src/providers/ballot-service/ballot-service.ts`
- Create/modify: `ionic-modern/src/providers/employee-add-ballot/employee-add-ballot.ts`
- Create/modify: `ionic-modern/src/providers/forget-password/forget-password.ts`
- Create: matching `*.spec.ts` files under each `ionic-modern/src/providers/` directory

**Interfaces:**
- Consumes: the endpoint paths and response/request shapes verified by the PHP plan.
- Produces: typed provider methods using the supported Angular HTTP client, with base URL supplied by `ionic-modern`'s `environment.apiBaseUrl`; `AuthTokenService` exposes in-memory `setToken(string)`, `getToken(): string | null`, and `clear(): void`, and the HTTP interceptor attaches `Authorization: Bearer ...` only to protected API requests.

- [ ] **Step 1: Write failing provider tests**

  Use the supported HTTP testing utility to assert URL, method, JSON body, parsed response, error propagation, bearer-header attachment for protected calls, no token header on public login/recovery calls, and in-memory-only token storage.
- [ ] **Step 2: Run focused provider tests and verify failure**

  Run: `cd ionic-modern && npm test -- --watch=false --include='src/providers/**/*.spec.ts'`
  Expected: FAIL against hard-coded URLs, legacy `Http`, and untyped responses.
- [ ] **Step 3: Implement typed providers and environment URL**

  Remove embedded deployment URLs, use `HttpClient`, preserve tested endpoint contracts, and store the access token only in `AuthTokenService`. Maintain an explicit public-route allowlist for `login.php`, `signup.php`, `registerCompany.php`, `organizationsLog.php`, and `forgetpassword/*`; attach the token only to other requests under `apiBaseUrl`. Do not persist or log passwords/tokens.
- [ ] **Step 4: Run focused provider tests and verify success**

  Run: `cd ionic-modern && npm test -- --watch=false --include='src/providers/**/*.spec.ts'`
  Expected: PASS, including network/HTTP error propagation, exact endpoint payloads, and token-header/session-storage behavior.

### Task 3: Migrate application bootstrap, navigation, and platform lifecycle

**Files:**
- Modify: `ionic-modern/src/app/app.component.ts`, app templates/styles/module or standalone configuration required by the selected toolchain
- Modify: `ionic-modern/src/main.ts`, `ionic-modern/src/index.html`, and required polyfills
- Modify: `ionic-modern/ionic.config.json`, web manifest, and Capacitor Android configuration
- Create/modify: Android platform files required by the selected toolchain
- Modify: `ionic-modern/src/app/app.spec.ts`

**Interfaces:**
- Consumes: the modern framework configuration and tested providers.
- Produces: supported app bootstrap, route/navigation setup, in-memory session initialization, and native lifecycle integration for Android and browser.

- [ ] **Step 1: Write failing bootstrap/lifecycle tests**

  Assert the initial screen is login, authentication/navigation transitions select the expected pages, and platform-ready behavior invokes status bar/splash handling safely when native plugins are present or absent.
- [ ] **Step 2: Run focused tests and verify failure**

  Run: `cd ionic-modern && npm test -- --watch=false`
  Expected: FAIL for the new app's unimplemented route/lifecycle assertions.
- [ ] **Step 3: Implement supported bootstrap and navigation**

  Use the selected Ionic Angular router/bootstrap conventions and Capacitor platform checks. Preserve browser operation when Android-only native services are unavailable.
- [ ] **Step 4: Run focused tests and verify success**

  Run: `cd ionic-modern && npm test -- --watch=false`
  Expected: PASS for initial route and native/browser lifecycle cases.

### Task 4: Migrate account and help flows

**Files:**
- Create/modify: source, template, style, route, and test files under `ionic-modern/src/pages/login/`, `sign-up/`, `forgetpassword/`, `password-change/`, `confirm-user/`, `edit-profile/`, and `contact-us/`
- Port and strengthen the matching existing specs from `ionic/src/pages/` into those modern page directories

**Interfaces:**
- Consumes: tested authentication and password recovery providers plus app navigation.
- Produces: supported pages preserving the existing account flows and clear loading, success, and error states.

- [ ] **Step 1: Replace weak/skipped account-flow assertions with behavior tests**

  Test invalid input does not call providers; successful login stores only the returned access token in memory; no password/token survives app restart; logout revokes then clears the token; 401 returns to login; rejected login/reset and network failures show errors and clear loading indicators.
- [ ] **Step 2: Run focused account page tests and verify failures**

  Run: `cd ionic-modern && npm test -- --watch=false`
  Expected: FAIL for the new account-flow assertions before the feature pages are ported.
- [ ] **Step 3: Migrate the account pages and templates**

  Replace legacy page decorators/navigation/modal/form APIs with the selected Ionic Angular patterns. Keep existing labels, fields, and user-visible outcomes; update test doubles to typed services.
- [ ] **Step 4: Run focused account page tests and verify success**

  Run: `cd ionic-modern && npm test -- --watch=false`
  Expected: PASS for validation, token-only login, logout/401 handling, restart behavior, and error/loading states.

### Task 5: Migrate organization and voter-management flows

**Files:**
- Create/modify: source, template, style, route, and test files under `ionic-modern/src/pages/admin/`, `manager-home/`, `employee-home/`, `menubar/`, and `add-employees/`
- Port and strengthen the matching existing specs from `ionic/src/pages/` into those modern page directories, including renaming `manger-home.spec.ts` to `manager-home.spec.ts`
- Create: `ionic-modern/src/pages/menubar/menubar.spec.ts`

**Interfaces:**
- Consumes: tested authentication and employee-add-ballot providers.
- Produces: supported admin, manager, employee, and voter-management flows with authorization-aware navigation and stable empty/error states.

- [ ] **Step 1: Write failing organization/voter behavior tests**

  Cover accepted/unaccepted organizations and users, manager/employee/admin navigation, bearer-authenticated management calls, cross-organization denial, adding/removing voters, empty lists, invalid IDs, request failure, and duplicate action prevention.
- [ ] **Step 2: Run focused tests and verify failure**

  Run: `cd ionic-modern && npm test -- --watch=false`
  Expected: FAIL for the new organization/voter assertions before those features are ported.
- [ ] **Step 3: Migrate organization and voter pages**

  Replace Ionic 3 components/APIs while preserving role-specific screens, API calls, and current menu/navigation behavior.
- [ ] **Step 4: Run focused tests and verify success**

  Run: `cd ionic-modern && npm test -- --watch=false`
  Expected: PASS for list states, role-specific operations, navigation, and authorization failures.

### Task 6: Migrate ballot creation, voting, and results

**Files:**
- Create/modify: source, template, style, route, and test files under `ionic-modern/src/pages/create-voting-ballot/`, `voting/`, and `results/`
- Port and strengthen the matching existing specs from `ionic/src/pages/` into those modern page directories
- Modify: `ionic-modern/src/providers/ballot-service/ballot-service.ts` only if contract tests require a coordinated adjustment

**Interfaces:**
- Consumes: tested ballot provider, in-memory bearer interceptor, and the PHP plan's verified ballot/vote/result/authorization contracts.
- Produces: supported ballot lifecycle and results screens, including chart data from the retained chart dependency.

- [ ] **Step 1: Write failing ballot/vote/result behavior tests**

  Cover ballot form validation, UTC start/open/closed time boundaries, security-key rejection, bearer-authenticated requests, cross-user vote denial, a single vote row per assigned employee, vote replacement while open, API failure/retry behavior, and zero-vote/empty-result chart rendering.
- [ ] **Step 2: Run focused tests and verify failure**

  Run: `cd ionic-modern && npm test -- --watch=false`
  Expected: FAIL for the new ballot/vote/result assertions before those features are ported.
- [ ] **Step 3: Migrate ballot and results pages**

  Replace deprecated APIs and parse stored ballot dates/times as UTC, matching the PHP API's contract. Keep vote replacement available until the ballot closes and make empty/error states explicit.
- [ ] **Step 4: Run focused tests and verify success**

  Run: `cd ionic-modern && npm test -- --watch=false`
  Expected: PASS for lifecycle boundaries, invalid keys, single submission, and empty results.

### Task 7: Verify retained dependency integrations and remove obsolete packages

**Files:**
- Modify: `ionic-modern/package.json`, `ionic-modern/package-lock.json`, Capacitor config, and platform plugin configuration
- Modify: `ionic-modern/src/app/` and `ionic-modern/src/pages/results/results.ts` plus their specs as required
- Remove: unused Cordova plugins, obsolete scripts, and packages only after usage inventory and replacement checks

**Interfaces:**
- Consumes: migrated pages/providers and the locked supported toolchain.
- Produces: a minimal dependency set where every retained direct dependency has a documented use and focused integration check.

- [ ] **Step 1: Inventory every direct dependency**

  For each direct package, map it to an import/runtime integration or mark it unused. Add focused tests for in-memory session set/clear, HTTP behavior, chart rendering, and native status/splash behavior; test only packages Vortex directly uses.
- [ ] **Step 2: Remove unused/obsolete packages and regenerate lockfile**

  Remove unreferenced Cordova/Ionic 3-era dependencies and commands; keep only verified replacements. Do not add upstream dependency test suites.
- [ ] **Step 3: Run dependency checks and platform builds**

  Run: `cd ionic-modern && npm ci && npm run lint && npm test -- --watch=false && npm run build`
  Run: `cd ionic-modern && npx cap sync android && npx cap doctor`
  Expected: clean locked install, all tests/lint/build checks pass, and Capacitor reports a valid Android setup. Build the Android project with the documented SDK/JDK.

### Task 8: Complete cross-stack verification and the root README

**Files:**
- Modify: `README.md`
- Move: `ionic/` to `ionic-legacy/` and `ionic-modern/` to `ionic/` after the modern app passes verification
- Modify: client/API contract tests and config only if verification exposes a mismatch

**Interfaces:**
- Consumes: PHP API plan's tested endpoint contracts and the migrated client.
- Produces: the supported client at the existing `ionic/` path, the old project retained as `ionic-legacy/`, and complete verified setup, test, build, Android/browser, configuration, and release instructions for both halves of Vortex.

- [ ] **Step 1: Add the client and end-to-end README sections**

  Document Node/npm and Android prerequisites, environment API URL setup, browser start/build, Android sync/build, test/lint commands, PHP/API setup links, and known deployment prerequisites. Verify every command from the repository root or label its working directory.
- [ ] **Step 2: Run the full coordinated validation**

  Run: `cd api && composer install && composer lint && composer test`
  Run: `cd ionic-modern && npm ci && npm run lint && npm test -- --watch=false && npm run build`
  Run: `cd ionic-modern && npx cap sync android`
  Expected: all automated suites and browser production build pass; Android sync succeeds; critical login/token/logout, account recovery, organization, voter, ballot, vote, and results paths pass smoke checks against the isolated test API/database.
- [ ] **Step 3: Switch the verified client into the supported path**

  Use `git mv ionic ionic-legacy` and `git mv ionic-modern ionic`. Preserve the legacy tree and its release assets; do not copy any signing material into the new client. Re-run the client test/build commands from `ionic/`.

- [ ] **Step 4: Verify README commands and commit**

  Run each documented setup/test/build command from a clean dependency state. Then:

  ```bash
  git add README.md ionic ionic-legacy
  git commit -m "Modernize Ionic client and verify app flows"
  ```
