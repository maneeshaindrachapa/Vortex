# Vortex Modernization Design

**Status:** Approved

## Intent

Vortex is an older project the owner wants to bring up to current standards and verify end to end. Modernize the Ionic client and PHP API in stages, add meaningful tests for Vortex-owned code and its use of dependencies, and make the repository usable through an accurate root `README.md`.

## Current state

- The client is an Ionic 3 / Angular 5 / Cordova application with Angular CLI-era build and Karma/Jasmine test configuration. It includes page specs, but some are skipped or make weak assertions.
- The backend is a set of standalone PHP endpoint scripts. It has no application-level Composer manifest or PHP test harness. PHPMailer has a separate Composer manifest and committed vendor files.
- The PHP login endpoint builds a SQL query from request values and compares MD5 password hashes. This behavior needs a safe migration that does not strand existing accounts.
- The repository has no root README. The Ionic project is configured for Android and browser; preserve these targets unless baseline discovery finds a concrete blocker.

## Goals

- Move the client and API onto actively supported, compatible toolchains and dependencies.
- Preserve existing user-visible voting, account, organization, and password-recovery flows and existing data where practical.
- Add repeatable tests for Vortex-owned client modules, PHP application logic, and API behavior, plus focused integration/compatibility checks for every dependency Vortex directly uses.
- Document prerequisites, configuration, local development, tests, builds, and release/deployment steps in a root README.
- Make the migration reviewable and verifiable in small stages.

## Non-goals

- Rebuild the product or redesign its user experience.
- Replace PHP or introduce an unrelated frontend framework.
- Write or maintain the upstream test suites of third-party packages.
- Add new product features or expand supported platforms beyond the currently configured Android and browser targets.
- Run tests against production data or commit credentials, signing secrets, or environment-specific configuration.

## Anti-goals

- A dependency-version-only update that leaves the app on unsupported foundations.
- A rewrite that silently changes API behavior, voting rules, or existing-account access.
- Tests that only assert components can be instantiated while leaving important behavior unverified.
- README instructions that depend on private credentials or undocumented manual steps.

## Constraints and decisions

- **Selected approach:** staged client and API modernization. Retain the PHP API and Ionic product behavior while moving each to maintained foundations.
- **Client direction:** migrate from Ionic 3/Cordova to a currently supported Ionic Angular and Capacitor toolchain. Preserve Android and browser build targets and existing flows; choose exact compatible stable versions during planning and lock them.
- **API direction:** modernize the PHP application and dependency management with Composer, preserve endpoint paths and response contracts during the client transition where practical, and replace unsafe legacy data handling without requiring users to lose existing accounts. Use actively supported PHP 8.6 for isolated Docker tests.
- **Deployment:** the client and API can be released together. The current PHP host/runtime is unknown; confirm it supports PHP 8.6 before release or treat a host upgrade as a prerequisite.
- **Testing scope:** cover all first-party application modules and API behavior; test Vortex's integration with each direct dependency. Do not duplicate third-party upstream suites.
- **Compatibility:** introduce contract characterization before changing implementations. Because the client and API can be released together, coordinated contract changes are acceptable when tested on both sides and documented.
- **Ballot timezone:** interpret stored ballot dates/times as UTC in both API and client, including existing records. Treat confirmation of existing schedule semantics as a deployment prerequisite because the legacy database stores no timezone.
- **Secrets/data:** use local or disposable test configuration and fixtures. Never require production secrets or data to run tests.

## Approaches considered

1. **Incremental in-place updates:** keep Ionic 3/Cordova and the existing endpoint layout, updating dependencies in place. This minimizes initial structural change, but retains an obsolete client architecture and makes a truly current baseline difficult.
2. **Staged client and API modernization — selected:** migrate the client to supported Ionic Angular/Capacitor and modernize the PHP API with Composer and tests, maintaining behavior and contracts where practical. This balances supportability with regression control.
3. **Rebuild both sides:** replace the client and redesign the API. This offers a clean slate but adds unnecessary scope and risks breaking existing behavior and data without evidence that a product rewrite is needed.

## Delivery stages

1. **Baseline and inventory:** establish current build/test status; inventory client flows, endpoint inputs/outputs, direct dependencies, and Android/browser requirements; identify the PHP host/runtime and database prerequisites. Record current behavior before refactoring.
2. **PHP foundation:** introduce application-level Composer tooling and a supported PHP baseline; add focused unit and API/contract tests; separate request handling from testable logic as needed; use parameterized database operations and standard password hashing. Preserve existing account access through a safe legacy-hash transition. Keep endpoint compatibility while the client is migrated.
3. **Client foundation:** migrate the app to supported Ionic Angular/Capacitor tooling in bounded feature slices. Replace deprecated framework APIs and dependencies, keeping the existing user flows and Android/browser targets. Add meaningful tests around providers, page behavior, navigation, and API integration.
4. **Integration and cleanup:** verify cross-stack contracts and dependency integrations, remove obsolete tooling and unused dependencies where evidence supports removal, and run the complete client and PHP checks plus production builds.
5. **Documentation and handoff:** write the root README with verified setup, configuration, database/test fixture setup, commands, build/release steps, and known limitations. Ensure each documented command matches the final toolchain.

## Validation expectations

- A clean setup can install locked dependencies and run the documented checks without production credentials.
- All first-party automated tests pass for the client and PHP API; integration checks cover each direct dependency actually used.
- Android and browser production builds succeed, and critical account, organization, ballot creation, voter, and voting/result flows pass appropriate automated or documented smoke checks.
- Existing API consumers remain compatible during migration, or any contract change is explicit and validated on both sides.
- Existing account records remain usable through the password-hash transition.
- The root README's setup, test, build, and release instructions have been run and verified.

## Left to the builder

- Confirm the deployment host supports PHP 8.6; if it does not, surface a host upgrade as a prerequisite rather than weakening the test baseline to an unsupported version.
- Select exact actively supported stable Ionic, Angular, Capacitor, and test-runner versions based on compatibility at implementation time; lock all dependencies.
- Choose the least disruptive test database and isolated fixture strategy after confirming the deployed database engine and schema.
- Decide which obsolete packages can be removed based on actual use, documenting any necessary replacement.
- Determine a realistic migration slice order from the baseline inventory and preserve deployability between stages.
