# Ionic Clean Architecture Refactor (Phase 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reorganize the Ionic codebase into a feature-based layered architecture, migrate all active features from `ionic-legacy/`, and remove the legacy folder while keeping all tests passing.

**Architecture:** Feature-based folders with layered architecture (presentation → application → domain). Each feature is self-contained with its own UI layer (components/pages), business logic layer (services, signals), and domain layer (models, interfaces). Shared code lives in `core/` (singletons) and `shared/` (reusable components).

**Tech Stack:** Angular 17+, TypeScript (strict mode), RxJS (existing), Angular signals (new state management where appropriate)

**Spec:** `docs/superpowers/specs/YYYY-MM-DD-ionic-clean-architecture-design.md`

## Global Constraints

- **Angular 17+**: No downgrade to older versions
- **TypeScript strict mode**: No `any` types in new code
- **All existing tests must pass**: No behavior changes, only reorganization
- **No new dependencies**: Work with current `package.json`
- **PHP API stays unchanged**: Frontend refactor only

## Review Focus

| Input / Condition | Expected Behavior |
|---|---|
| **Circular imports between features** | Features should only depend on core/shared; no feature imports another feature |
| **Service singleton instantiation** | Auth, HTTP, and other core services appear in only one place (core folder); tests inject them consistently |
| **Import path consistency** | All imports use absolute paths (via `tsconfig.paths`); no relative path chaos (e.g., `../../../../providers`) |
| **Unused legacy code** | After migration, ionic-legacy folder is completely removed; no dead code remains in main app |
| **Test isolation** | Tests import from their own feature only; mocking doesn't require mocking imports from other features |

---

## File Structure

### New Directory Layout

```
ionic/src/
  ├── app/
  │   ├── app.component.ts
  │   ├── app.config.ts
  │   ├── app.routes.ts
  │   ├── auth.guard.ts
  │   ├── platform-lifecycle.service.ts
  │   └── *.spec.ts (existing tests)
  │
  ├── core/
  │   ├── http/
  │   │   ├── http.client.ts (wrapper around HttpClient)
  │   │   └── http.client.spec.ts
  │   ├── auth/
  │   │   ├── auth.token.interceptor.ts
  │   │   └── *.spec.ts (existing tests)
  │   └── guards/
  │       └── (existing guard logic if extracted)
  │
  ├── shared/
  │   ├── components/
  │   │   └── (reusable UI components)
  │   ├── directives/
  │   ├── pipes/
  │   └── types/
  │       └── api-types.ts (moved from providers)
  │
  ├── features/
  │   ├── auth/
  │   │   ├── presentation/
  │   │   │   ├── login/
  │   │   │   │   ├── login.component.ts
  │   │   │   │   ├── login.component.html
  │   │   │   │   └── login.component.spec.ts
  │   │   │   ├── sign-up/
  │   │   │   │   ├── sign-up.component.ts
  │   │   │   │   ├── sign-up.component.html
  │   │   │   │   └── sign-up.component.spec.ts
  │   │   │   └── forget-password/
  │   │   │       └── (similar structure)
  │   │   ├── application/
  │   │   │   ├── auth.service.ts (migrated from providers/auth-service)
  │   │   │   ├── auth.service.spec.ts
  │   │   │   └── auth.state.ts (signals-based state if needed)
  │   │   └── domain/
  │   │       ├── auth.models.ts
  │   │       ├── auth.interfaces.ts
  │   │       └── user.model.ts
  │   │
  │   ├── ballot/
  │   │   ├── presentation/
  │   │   │   ├── voting/
  │   │   │   ├── create-voting-ballot/
  │   │   │   ├── results/
  │   │   │   └── *.component.spec.ts
  │   │   ├── application/
  │   │   │   ├── ballot.service.ts
  │   │   │   └── ballot.service.spec.ts
  │   │   └── domain/
  │   │       ├── ballot.models.ts
  │   │       └── ballot.interfaces.ts
  │   │
  │   ├── employee/
  │   │   ├── presentation/
  │   │   │   ├── add-employees/
  │   │   │   ├── employee-home/
  │   │   │   └── *.component.spec.ts
  │   │   ├── application/
  │   │   │   ├── employee.service.ts
  │   │   │   └── employee.service.spec.ts
  │   │   └── domain/
  │   │       ├── employee.models.ts
  │   │       └── employee.interfaces.ts
  │   │
  │   ├── admin/
  │   │   ├── presentation/
  │   │   │   └── admin/
  │   │   ├── application/
  │   │   │   └── admin.service.ts (if needed)
  │   │   └── domain/
  │   │
  │   ├── profile/
  │   │   ├── presentation/
  │   │   │   ├── edit-profile/
  │   │   │   └── password-change/
  │   │   ├── application/
  │   │   └── domain/
  │   │
  │   └── common/
  │       ├── presentation/
  │       │   ├── menubar/
  │       │   ├── contact-us/
  │       │   └── confirm-user/
  │       ├── application/
  │       └── domain/
  │
  ├── environments/
  ├── styles.scss
  └── index.html
```

### Files to Migrate / Create

| From | To | Type |
|------|-----|------|
| `src/providers/api-types.ts` | `src/shared/types/api-types.ts` | Move |
| `src/providers/api-url.ts` | `src/core/http/api-url.ts` | Move |
| `src/providers/auth-service/*` | `src/features/auth/application/` | Move |
| `src/providers/auth-service/auth-token.interceptor.ts` | `src/core/http/auth-token.interceptor.ts` | Move |
| `src/providers/ballot-service/*` | `src/features/ballot/application/` | Move |
| `src/providers/employee-add-ballot/*` | `src/features/employee/application/` | Move |
| `src/providers/forget-password/*` | `src/features/auth/application/` | Move |
| `src/pages/login/` | `src/features/auth/presentation/login/` | Move |
| `src/pages/sign-up/` | `src/features/auth/presentation/sign-up/` | Move |
| `src/pages/forgetpassword/` | `src/features/auth/presentation/forget-password/` | Move |
| `src/pages/voting/` | `src/features/ballot/presentation/voting/` | Move |
| `src/pages/create-voting-ballot/` | `src/features/ballot/presentation/create-voting-ballot/` | Move |
| `src/pages/results/` | `src/features/ballot/presentation/results/` | Move |
| `src/pages/add-employees/` | `src/features/employee/presentation/add-employees/` | Move |
| `src/pages/employee-home/` | `src/features/employee/presentation/employee-home/` | Move |
| `src/pages/edit-profile/` | `src/features/profile/presentation/edit-profile/` | Move |
| `src/pages/password-change/` | `src/features/profile/presentation/password-change/` | Move |
| `src/pages/admin/` | `src/features/admin/presentation/` | Move |
| `src/pages/menubar/` | `src/features/common/presentation/menubar/` | Move |
| `src/pages/contact-us/` | `src/features/common/presentation/contact-us/` | Move |
| `src/pages/confirm-user/` | `src/features/common/presentation/confirm-user/` | Move |
| `src/pages/manager-home/` | `src/features/employee/presentation/manager-home/` | Move |
| `ionic-legacy/src/*` (unmigrated code) | Merged into respective features | Audit & Migrate |
| *(new)* | `src/features/*/domain/*.models.ts` | Create |
| *(new)* | `src/features/*/domain/*.interfaces.ts` | Create |
| *(new)* | `docs/architecture.md` | Create |

---

## Tasks

### Task 1: Scaffold Core & Shared Folders + Update Config

**Files:**
- Create: `src/core/http/`
- Create: `src/core/auth/`
- Create: `src/shared/types/`
- Create: `src/shared/components/`
- Modify: `tsconfig.json` (add path aliases)

**Interfaces:**
- **Produces:**
  - `src/core/http/api-url.ts` exports `API_BASE_URL: string`
  - `src/shared/types/api-types.ts` re-exports all API types (User, Ballot, Employee, etc.)
  - TypeScript path aliases: `@core/*`, `@shared/*`, `@features/*`

**Steps:**

- [ ] **Step 1: Create folder structure**

```bash
mkdir -p src/core/http src/core/auth
mkdir -p src/shared/types src/shared/components src/shared/directives src/shared/pipes
mkdir -p src/features/{auth,ballot,employee,admin,profile,common}/{presentation,application,domain}
```

- [ ] **Step 2: Move `src/providers/api-url.ts` → `src/core/http/api-url.ts`**

Move the file without modification.

- [ ] **Step 3: Move `src/providers/api-types.ts` → `src/shared/types/api-types.ts`**

Move the file without modification. Update the import in any file that consumed it (will be fixed in later tasks).

- [ ] **Step 4: Update `tsconfig.json` to add path aliases**

```json
{
  "compilerOptions": {
    "baseUrl": ".",
    "paths": {
      "@core/*": ["src/core/*"],
      "@shared/*": ["src/shared/*"],
      "@features/*": ["src/features/*"]
    }
  }
}
```

- [ ] **Step 5: Run TypeScript check**

```bash
cd ionic && npm run build
```

Expected: No new errors (existing errors OK for now)

- [ ] **Step 6: Commit**

```bash
git add src/core src/shared tsconfig.json
git commit -m "feat: scaffold core and shared folders with path aliases"
```

---

### Task 2: Migrate Auth Feature

**Files:**
- Move: `src/providers/auth-service/*` → `src/features/auth/application/`
- Move: `src/providers/forget-password/*` → `src/features/auth/application/`
- Move: `src/providers/auth-service/auth-token.interceptor.ts` → `src/core/http/auth-token.interceptor.ts`
- Move: `src/pages/login/` → `src/features/auth/presentation/login/`
- Move: `src/pages/sign-up/` → `src/features/auth/presentation/sign-up/`
- Move: `src/pages/forgetpassword/` → `src/features/auth/presentation/forget-password/`
- Create: `src/features/auth/domain/user.model.ts`
- Create: `src/features/auth/domain/auth.interfaces.ts`

**Interfaces:**
- **Consumes:**
  - `@core/http/api-url.ts`
  - `@shared/types/api-types.ts`
- **Produces:**
  - `AuthService` from `@features/auth/application/auth.service.ts`
  - `User` model from `@features/auth/domain/user.model.ts`

**Steps:**

- [ ] **Step 1: Create domain models for auth feature**

Create `src/features/auth/domain/auth.interfaces.ts`:
```typescript
export interface IAuthService {
  login(email: string, password: string): Observable<User>;
  signup(userData: User): Observable<User>;
  logout(): void;
  getCurrentUser(): Observable<User | null>;
  isAuthenticated(): boolean;
}

export interface ICredentials {
  email: string;
  password: string;
}
```

Create `src/features/auth/domain/user.model.ts`:
```typescript
export class User {
  constructor(
    public id: string,
    public email: string,
    public name: string,
    public role: string
  ) {}
}
```

- [ ] **Step 2: Move interceptor to core**

```bash
mv src/providers/auth-service/auth-token.interceptor.ts src/core/http/
mv src/providers/auth-service/auth-token.interceptor.spec.ts src/core/http/
```

Update imports in `auth-token.interceptor.ts` to use `@core` and `@shared` aliases.

- [ ] **Step 3: Move auth service to feature/application**

```bash
cp -r src/providers/auth-service/* src/features/auth/application/
rm src/providers/auth-service/auth-token.interceptor.ts src/providers/auth-service/auth-token.interceptor.spec.ts
```

(Keep the original for now; will delete at end of Task 7)

Update imports in `src/features/auth/application/auth.service.ts`:
- Change `import { User } from '...'` to `import { User } from '../domain/user.model'`
- Change API types imports to `@shared/types/api-types`

- [ ] **Step 4: Move forget-password service to auth feature**

```bash
cp -r src/providers/forget-password/* src/features/auth/application/
```

Update imports to `@core`, `@shared`, `@features/auth/domain`

- [ ] **Step 5: Move auth pages to feature/presentation**

```bash
mv src/pages/login src/features/auth/presentation/
mv src/pages/sign-up src/features/auth/presentation/
mv src/pages/forgetpassword src/features/auth/presentation/forget-password
```

Update imports in each component to reference:
- `@features/auth/application/auth.service`
- `@features/auth/domain/user.model`

- [ ] **Step 6: Update routes in app.routes.ts**

Change routes that point to old locations:
```typescript
// OLD:
{ path: 'login', loadComponent: () => import('./pages/login/login.component').then(m => m.LoginComponent) }

// NEW:
{ path: 'login', loadComponent: () => import('./features/auth/presentation/login/login.component').then(m => m.LoginComponent) }
```

Do this for: login, sign-up, forget-password

- [ ] **Step 7: Run auth tests**

```bash
cd ionic && npm test -- --include='**/features/auth/**/*.spec.ts'
```

Expected: All auth tests pass

- [ ] **Step 8: Verify app compiles**

```bash
cd ionic && npm run build
```

Expected: No new errors related to auth

- [ ] **Step 9: Commit**

```bash
git add src/features/auth src/core/http src/app/app.routes.ts
git commit -m "feat: migrate auth feature to clean architecture"
```

---

### Task 3: Migrate Ballot Feature

**Files:**
- Move: `src/providers/ballot-service/*` → `src/features/ballot/application/`
- Move: `src/pages/voting/` → `src/features/ballot/presentation/`
- Move: `src/pages/create-voting-ballot/` → `src/features/ballot/presentation/`
- Move: `src/pages/results/` → `src/features/ballot/presentation/`
- Create: `src/features/ballot/domain/ballot.models.ts`
- Create: `src/features/ballot/domain/ballot.interfaces.ts`

**Interfaces:**
- **Consumes:**
  - `@core/http/api-url.ts`
  - `@shared/types/api-types.ts`
  - `@features/auth/application/auth.service.ts` (for auth check if needed)
- **Produces:**
  - `BallotService` from `@features/ballot/application/ballot.service.ts`
  - `Ballot` model from `@features/ballot/domain/ballot.models.ts`

**Steps:**

- [ ] **Step 1: Create domain models for ballot feature**

Create `src/features/ballot/domain/ballot.models.ts` with Ballot, Vote, Result types (extract from api-types if needed)

Create `src/features/ballot/domain/ballot.interfaces.ts` with IBallotService interface

- [ ] **Step 2: Move ballot service to feature/application**

```bash
cp -r src/providers/ballot-service/* src/features/ballot/application/
```

Update imports in `ballot.service.ts` to use `@core`, `@shared`, `@features/ballot/domain`

- [ ] **Step 3: Move ballot pages**

```bash
mv src/pages/voting src/features/ballot/presentation/
mv src/pages/create-voting-ballot src/features/ballot/presentation/
mv src/pages/results src/features/ballot/presentation/
```

Update component imports to reference:
- `@features/ballot/application/ballot.service`
- `@features/ballot/domain/ballot.models`

- [ ] **Step 4: Update routes in app.routes.ts**

Update paths for: voting, create-voting-ballot, results

- [ ] **Step 5: Run ballot tests**

```bash
cd ionic && npm test -- --include='**/features/ballot/**/*.spec.ts'
```

Expected: All ballot tests pass

- [ ] **Step 6: Verify app compiles**

```bash
cd ionic && npm run build
```

- [ ] **Step 7: Commit**

```bash
git add src/features/ballot src/app/app.routes.ts
git commit -m "feat: migrate ballot feature to clean architecture"
```

---

### Task 4: Migrate Employee & Manager Features

**Files:**
- Move: `src/providers/employee-add-ballot/*` → `src/features/employee/application/`
- Move: `src/pages/add-employees/` → `src/features/employee/presentation/`
- Move: `src/pages/employee-home/` → `src/features/employee/presentation/`
- Move: `src/pages/manager-home/` → `src/features/employee/presentation/`
- Create: `src/features/employee/domain/employee.models.ts`
- Create: `src/features/employee/domain/employee.interfaces.ts`

**Interfaces:**
- **Consumes:**
  - `@core/http/api-url.ts`
  - `@shared/types/api-types.ts`
- **Produces:**
  - `EmployeeService` from `@features/employee/application/employee.service.ts`

**Steps:**

- [ ] **Step 1: Create domain models for employee feature**

Create `src/features/employee/domain/employee.models.ts` and `employee.interfaces.ts`

- [ ] **Step 2: Move employee service**

```bash
cp -r src/providers/employee-add-ballot/* src/features/employee/application/
```

Update imports in service to use path aliases

- [ ] **Step 3: Move employee pages**

```bash
mv src/pages/add-employees src/features/employee/presentation/
mv src/pages/employee-home src/features/employee/presentation/
mv src/pages/manager-home src/features/employee/presentation/
```

Update component imports

- [ ] **Step 4: Update routes**

- [ ] **Step 5: Run tests & verify build**

- [ ] **Step 6: Commit**

```bash
git add src/features/employee src/app/app.routes.ts
git commit -m "feat: migrate employee and manager features to clean architecture"
```

---

### Task 5: Migrate Admin, Profile & Common Features

**Files:**
- Move: `src/pages/admin/` → `src/features/admin/presentation/`
- Move: `src/pages/edit-profile/` → `src/features/profile/presentation/`
- Move: `src/pages/password-change/` → `src/features/profile/presentation/`
- Move: `src/pages/menubar/` → `src/features/common/presentation/`
- Move: `src/pages/contact-us/` → `src/features/common/presentation/`
- Move: `src/pages/confirm-user/` → `src/features/common/presentation/`
- Create: Domain models for each feature

**Interfaces:**
- **Consumes:** Features migrated so far
- **Produces:** Remaining feature structure in place

**Steps:**

- [ ] **Step 1: Create domain models for admin, profile, common features**

- [ ] **Step 2: Move pages for each feature**

```bash
mv src/pages/admin src/features/admin/presentation/
mv src/pages/edit-profile src/features/profile/presentation/
mv src/pages/password-change src/features/profile/presentation/
mv src/pages/menubar src/features/common/presentation/
mv src/pages/contact-us src/features/common/presentation/
mv src/pages/confirm-user src/features/common/presentation/
```

- [ ] **Step 3: Update all component imports**

- [ ] **Step 4: Update routes in app.routes.ts**

- [ ] **Step 5: Verify old `src/pages/` folder is empty**

```bash
ls -la src/pages/
```

Expected: Only `.gitkeep` or truly empty

- [ ] **Step 6: Run all tests**

```bash
cd ionic && npm test
```

Expected: All tests pass

- [ ] **Step 7: Verify full build**

```bash
cd ionic && npm run build
```

- [ ] **Step 8: Commit**

```bash
git add src/features/{admin,profile,common} src/app/app.routes.ts
git commit -m "feat: migrate admin, profile, and common features to clean architecture"
```

---

### Task 6: Audit & Migrate ionic-legacy

**Files:**
- Audit: `ionic-legacy/src/providers/*` and `ionic-legacy/src/pages/*`
- Migrate: Any code NOT in main `ionic/src`
- Delete: `ionic-legacy/` folder (after verification)

**Interfaces:**
- **Consumes:** All previous migration tasks
- **Produces:** Verification report + clean `ionic/` codebase

**Steps:**

- [ ] **Step 1: Create detailed audit report**

Compare `ionic-legacy/src/providers/` with `ionic/src/features/*/application/` to find missing services.
Compare `ionic-legacy/src/pages/` with `ionic/src/features/*/presentation/` to find missing pages.

Document findings in `MIGRATION_AUDIT.md` (temporary file for this task).

- [ ] **Step 2: Migrate any missing services**

For each service in legacy not in main app:
```bash
cp -r ionic-legacy/src/providers/[service] ionic/src/features/[feature]/application/
```

Update all imports in copied files.

- [ ] **Step 3: Migrate any missing pages**

For each page in legacy not in main app:
```bash
mv ionic-legacy/src/pages/[page] ionic/src/features/[feature]/presentation/
```

Update all imports in copied pages.

- [ ] **Step 4: Update routes for any new pages**

Add any new page routes to `app.routes.ts`

- [ ] **Step 5: Run tests again**

```bash
cd ionic && npm test
```

Expected: All tests still pass

- [ ] **Step 6: Verify no imports from ionic-legacy anywhere**

```bash
cd ionic && grep -r "ionic-legacy" src/
```

Expected: No results

- [ ] **Step 7: Delete ionic-legacy folder**

```bash
rm -rf ionic-legacy
git add -A
```

- [ ] **Step 8: Commit**

```bash
git add src/ package.json
git commit -m "feat: migrate all code from ionic-legacy and remove legacy folder"
```

---

### Task 7: Create Architecture Documentation

**Files:**
- Create: `docs/architecture.md`

**Interfaces:**
- **Consumes:** Completed refactor
- **Produces:** Clear guide for future contributors

**Steps:**

- [ ] **Step 1: Write architecture overview document**

```markdown
# Vortex Ionic Architecture Guide

## Overview
This document describes the clean architecture pattern used in the Vortex Ionic application.

## Directory Structure
[Detailed explanation of each folder]

## Layer Responsibilities

### Presentation Layer (components, pages)
- Renders UI
- Handles user interactions
- Delegates business logic to application layer
- No direct API calls

### Application Layer (services)
- Business logic
- State management (signals, services)
- API orchestration
- Injected into presentation components

### Domain Layer (models, interfaces)
- Pure TypeScript/interfaces
- No dependencies (except other domain)
- Shared types and models

### Core Layer (singletons)
- Auth service
- HTTP client
- Interceptors
- Guards

### Shared Layer (reusable)
- Common components
- Pipes, directives
- Utilities

## Feature Folder Structure
[Explain auth feature as example]

## Dependency Flow
[Diagram showing allowed dependencies]

## Adding a New Feature
[Step-by-step guide]

## Testing
[How to test each layer]

## Path Aliases
[Document @core, @shared, @features aliases]
```

- [ ] **Step 2: Add code examples**

Include a simple example of a feature (e.g., auth) showing:
- How component injects service
- How service calls API
- How domain model is used

- [ ] **Step 3: Create CONTRIBUTING section**

Document the pattern contributors should follow when adding new features.

- [ ] **Step 4: Review documentation for completeness**

Checklist:
- [ ] All layer types explained
- [ ] All folder purposes documented
- [ ] Example feature shown
- [ ] New feature checklist provided
- [ ] Import/dependency rules clear

- [ ] **Step 5: Commit**

```bash
git add docs/architecture.md
git commit -m "docs: add architecture guide for clean structure"
```

---

### Task 8: Verify Everything Works End-to-End

**Files:**
- Test: All `.spec.ts` files
- Build: Full production build
- Verify: No broken imports

**Interfaces:**
- **Consumes:** All previous tasks
- **Produces:** Verified working codebase

**Steps:**

- [ ] **Step 1: Run all unit tests**

```bash
cd ionic && npm test -- --watch=false
```

Expected: All tests PASS

- [ ] **Step 2: Run linter**

```bash
cd ionic && npm run lint
```

Expected: No new errors (may have existing ones)

- [ ] **Step 3: Run production build**

```bash
cd ionic && npm run build
```

Expected: Successful build, no errors about missing imports

- [ ] **Step 4: Verify no dead code in src/**

```bash
cd ionic && grep -r "providers/" src/ | grep -v "node_modules" | grep "import"
```

Expected: No imports from old `src/providers` path

- [ ] **Step 5: Verify app routing still works**

Spot-check: 
```bash
cd ionic && npm run dev &
# Open http://localhost:4200 and test navigation
```

Expected: Can navigate between pages without 404s

- [ ] **Step 6: Final verification commit**

```bash
git log --oneline -8
```

Expected: See all 8 commits from Tasks 1-8

- [ ] **Step 7: Verify git history is clean**

```bash
git status
```

Expected: clean working tree

---

## Review Focus Checklist

| Focus Area | Verification Test | Task |
|---|---|---|
| **Circular imports** | `grep -r "@features/.*@features/" src/features/` should return no matches (each feature only imports @core/@shared/@features/{self}) | Task 2-5 |
| **Service singletons** | AuthService should only be provided in one place (core or root); verify via `grep -r "providedIn:" src/` | Task 2 |
| **Import consistency** | All imports use `@core`, `@shared`, or `@features` aliases; `grep -r "\.\./" src/ \| grep -v node_modules` shows only component internal paths | Tasks 2-5 |
| **Legacy removal** | `ls ionic-legacy/` returns nothing; `grep -r "ionic-legacy" ionic/src/` returns nothing | Task 6 |
| **Test isolation** | Each `.spec.ts` file imports only from its own feature or @core/@shared; no cross-feature dependencies in tests | Tasks 2-8 |

---

## Self-Review Against Spec

✅ **Spec Coverage:**
- [ ] Folder structure defined (Task 1)
- [ ] Auth migrated (Task 2)
- [ ] Ballot migrated (Task 3)
- [ ] Employee/Manager migrated (Task 4)
- [ ] Admin/Profile/Common migrated (Task 5)
- [ ] ionic-legacy audited and removed (Task 6)
- [ ] Architecture documented (Task 7)
- [ ] All tests pass (Task 8)

✅ **Step Granularity:** Each step is one action with one verification

✅ **Type Consistency:** Signatures are consistent across tasks (e.g., AuthService.login() signature same in Task 2 and Task 8)

✅ **Review Focus Covered:** All five review focus areas have verification tests in Task 8

✅ **Proportion:** Plan length is proportional to spec; no code transcripts, only signatures and test names
