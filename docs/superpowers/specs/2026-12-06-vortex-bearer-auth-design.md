# Vortex API Bearer Authentication Design

**Status:** Approved

## Intent

Protect private account, organization, ballot, voter, and results operations with server-verified caller identity. The current API accepts a target username or ID from the request body without authenticating the caller, while the Ionic app stores passwords for automatic login. The coordinated API/client release will replace that pattern with bearer-token authentication and stop persisting passwords.

## Goals

- Require authentication for every private API endpoint and derive the caller from a verified token, never from a caller-supplied actor field.
- Enforce account-role and resource-ownership rules in services: type `1` is an employee, type `2` a manager, and type `3` an administrator.
- Keep existing user data and login flows usable; migrate successful legacy MD5 password matches to `password_hash`.
- Revoke sessions on logout and expire tokens after 12 hours.
- Keep the client token in memory only. Do not persist the token or password; restarting the app requires login.
- Add repeatable tests for login, token validation/expiry/revocation, role and ownership checks, and rejected operations leaving database rows unchanged.

## Non-goals

- Add refresh tokens or persistent auto-login.
- Replace the existing account model or redesign the Ionic UI.
- Treat a username or role sent by the client as authentication.
- Change voting rules beyond enforcing authenticated identity and resource ownership.

## Approaches

1. **Opaque, revocable bearer tokens — selected.** Generate a cryptographically random token, return it once, and store only its SHA-256 hash with the user, creation/expiry timestamps, and revocation state. Each protected request resolves the token server-side. This supports immediate logout/revocation without adding a token library.
2. **Signed stateless tokens.** Verify a signature and expiry without a token-table lookup. This requires signing-key lifecycle/rotation and cannot revoke an individual token before expiry without adding server-side state.

The opaque model is selected because the API needs explicit logout and role/ownership checks, and the existing stack already uses MySQL without an authentication framework.

## API behavior

- `login.php` returns the existing safe user fields plus an `accessToken`; it never returns the stored password value. Pending accounts retain their legacy rejection status.
- Protected requests use `Authorization: Bearer <token>`. Missing, invalid, expired, or revoked tokens return a generic `401`; an authenticated caller lacking the required role or ownership returns a generic `403`.
- Add a logout endpoint that revokes the presented token. Logout clears the in-memory token client-side.
- Public endpoints remain limited to login, user/company registration, approved-organization listing, and password recovery/code verification. All other endpoint paths require a valid token.
- The server derives the principal from the token. User-specific operations must match that principal; manager actions are limited to their organization; organization approval requires an administrator.
- The client attaches the token to protected calls. On `401`, it clears the token and requires login. Passwords and tokens are not stored across app restarts.
- CORS allows the `Authorization` header, responds to `OPTIONS` preflight without authentication, and uses configured allowed origins rather than a wildcard. Production origin configuration is a release prerequisite.

## Authorization matrix

- **Public:** login, user/company registration, the approved-organization list, and password recovery/code verification. A recovery password change is public only when it presents a valid, unexpired recovery code.
- **Employee (type `1`):** read/update their own profile, change their own password, access ballots/options/results for which they are an eligible voter, submit only their own vote, and request their own ballot security keys.
- **Manager (type `2`):** read/update their own profile, change their own password, view pending-user counts and requests for their organization, accept employees belonging to that organization, create/remove ballots or manage voter assignments only within that organization, and view options/results for their own ballots while voting is not open.
- **Administrator (type `3`):** list and approve organizations. Administrator status does not grant blanket access to user accounts, ballots, or votes.
- Request-body usernames and organization IDs are selectors only; services compare them with the authenticated principal and database ownership. The authenticated principal, not the body, determines the acting user.

On each authenticated request, resolve the token to the current user record and current role/acceptance state. A missing, rejected, or deleted account is denied immediately; role and organization changes take effect immediately, and account/status-changing services revoke that user's active tokens in the same transaction. Administrators do not bypass resource-ownership checks except for the explicit organization-approval operations above.

## Storage and rollout

Add an `api_token` table containing a token hash, username, creation time, expiry time, and nullable revocation time, with an index for expiry cleanup. Do not store raw tokens. The migration is additive and must be applied before the API release; tests use only the disposable schema.

Release the API and Ionic client together. Existing callers without a bearer token will receive `401`, so the API cannot be deployed independently ahead of the updated client. Configure database access and allowed browser origins in the deployment environment. The production database schema and hosting runtime are not tracked and must be verified before release.

## Testing

Tests use the isolated MySQL fixture and never send email or contact production services. They cover successful/rejected login, legacy-hash upgrade, token issuance and revocation, expired/invalid tokens, missing authorization, role/ownership denial, no mutation on rejected actions, and client request headers/session clearing.

## Builder decisions

- Use URL-safe random tokens with at least 256 bits of entropy and store a SHA-256 hash.
- Use a 12-hour absolute lifetime without refresh tokens; users log in again after expiry or app restart.
- Use UTC timestamps for token creation and expiry.
- Leave production CORS origins unset in examples; deployment must set its actual client origin(s).
- Re-read the user's current acceptance, role, and organization state on every request; do not cache authorization in the token.
- Do not give administrators a general ownership bypass; their elevated permission is limited to organization approval.
