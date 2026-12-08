# Vortex Ionic Clean Architecture Guide

## Overview

This document describes the clean architecture pattern used in the Vortex Ionic application. The codebase is organized using a **feature-based layered architecture** that improves testability, maintainability, and scalability.

## Directory Structure

```
ionic/src/
├── app/                          # App root, routing, guards
├── core/                         # Singleton services & app-wide infrastructure
│   └── http/                     # HTTP client configuration, interceptors
├── shared/                       # Reusable components, directives, pipes
│   ├── components/               # Shared UI components
│   ├── directives/              # Shared Angular directives
│   ├── pipes/                   # Shared Angular pipes
│   └── types/                   # Shared interfaces and types (api-types.ts)
└── features/                     # Feature modules (auth, ballot, employee, etc.)
    └── {feature}/
        ├── presentation/        # UI layer (components, pages)
        ├── application/         # Business logic (services, state management)
        └── domain/             # Data models and interfaces
```

## Layer Responsibilities

### Presentation Layer (`presentation/`)
- **Purpose:** Render UI and handle user interactions
- **Contains:** Angular components, pages
- **Rules:**
  - No direct HTTP calls—delegate to application services
  - No business logic—keep components focused on rendering
  - Inject application services via dependency injection
  - Import from: `@features/{feature}/application`, `@shared`

**Example:**
```typescript
// src/features/auth/presentation/login/login.ts
export class LoginPage {
  private readonly auth = inject(AuthService);
  
  login(email: string, password: string) {
    this.auth.login(email, password).subscribe(/* ... */);
  }
}
```

### Application Layer (`application/`)
- **Purpose:** Manage business logic and API orchestration
- **Contains:** Services, state management (signals, services)
- **Rules:**
  - Inject domain models from the same feature
  - Call HTTP via core services (HttpClient via interceptors)
  - Provide singletons via `providedIn: 'root'`
  - Import from: `@core`, `@shared/types`, same feature's domain

**Example:**
```typescript
// src/features/auth/application/auth.service.ts
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  
  login(credentials: LoginCredentials): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(apiUrl('login.php'), credentials);
  }
}
```

### Domain Layer (`domain/`)
- **Purpose:** Define pure data models and contracts
- **Contains:** Models (classes), interfaces
- **Rules:**
  - No dependencies (except other domain types)
  - No business logic—just structure
  - Import from: nothing (domain is a leaf)

**Example:**
```typescript
// src/features/auth/domain/user.model.ts
export class User {
  constructor(
    public id: string,
    public email: string,
    public name: string,
    public role: string
  ) {}
}

// src/features/auth/domain/auth.interfaces.ts
export interface IAuthService {
  login(email: string, password: string): Observable<{ token: string; user: User }>;
}
```

### Core Layer (`core/`)
- **Purpose:** App-wide singleton services
- **Contains:**
  - `http/`: HTTP client configuration, auth token interceptor
  - `auth/`: Auth token storage and retrieval
  - `guards/`: Route guards

**Example:**
```typescript
// src/core/http/api-url.ts
export const API_BASE_URL = 'http://localhost:8080/';

export function apiUrl(endpoint: string): string {
  return API_BASE_URL + endpoint;
}

// src/core/http/auth-token.interceptor.ts
export const authTokenInterceptor: HttpInterceptorFn = (request, next) => {
  // Add auth token to requests
};
```

### Shared Layer (`shared/`)
- **Purpose:** Reusable utilities and types
- **Contains:**
  - `components/`: Reusable Angular components (modals, inputs, etc.)
  - `directives/`: Reusable directives
  - `pipes/`: Reusable pipes
  - `types/`: Shared API types and interfaces

---

## Dependency Flow (Allowed Imports)

```
Presentation → Application → Domain
                  ↓
              Core, Shared
                  ↓
              (Nothing imports from Presentation or Application)
```

**Rules:**
- ✅ Presentation can import from Application, Core, Shared
- ✅ Application can import from Domain, Core, Shared
- ✅ Domain imports from nothing (domain is standalone)
- ✅ Core imports from Core (singletons can depend on each other)
- ✅ Shared imports from Shared
- ❌ **No feature imports another feature**
- ❌ No Application or Domain imports Presentation

---

## Path Aliases

All imports use absolute path aliases defined in `tsconfig.app.json`:

```typescript
import { AuthService } from '@features/auth/application/auth.service';
import { User } from '@features/auth/domain/user.model';
import { apiUrl } from '@core/http/api-url';
import { Organization } from '@shared/types/api-types';
```

**Available Aliases:**
- `@core/*` → `src/core/*`
- `@shared/*` → `src/shared/*`
- `@features/*` → `src/features/*`

**Avoid relative paths** (`../../`, `../`) — they lead to circular dependency issues and are harder to refactor.

---

## Feature Structure: Auth Example

```
src/features/auth/
├── presentation/
│   ├── login/
│   │   ├── login.ts
│   │   ├── login.html
│   │   ├── login.scss
│   │   └── login.spec.ts
│   ├── sign-up/
│   └── forget-password/
├── application/
│   ├── auth.service.ts           # Business logic
│   ├── auth.service.spec.ts
│   ├── auth-token.service.ts     # Token storage
│   ├── forget-password.ts        # Password recovery
│   └── *.spec.ts                 # Service tests
└── domain/
    ├── user.model.ts             # User data model
    ├── auth.interfaces.ts        # Service contracts
    └── auth.models.ts            # Auth-specific types
```

---

## Adding a New Feature

### Step 1: Create the folder structure
```bash
mkdir -p src/features/{feature-name}/{presentation,application,domain}
```

### Step 2: Define domain models and interfaces
```typescript
// src/features/{feature}/domain/{feature}.models.ts
export class MyModel {
  constructor(public id: string, public name: string) {}
}

// src/features/{feature}/domain/{feature}.interfaces.ts
export interface IMyService {
  getAll(): Observable<MyModel[]>;
  getById(id: string): Observable<MyModel>;
}
```

### Step 3: Create application service
```typescript
// src/features/{feature}/application/{feature}.service.ts
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { apiUrl } from '@core/http/api-url';
import { MyModel } from '../domain/{feature}.models';

@Injectable({ providedIn: 'root' })
export class MyService {
  private readonly http = inject(HttpClient);
  
  getAll(): Observable<MyModel[]> {
    return this.http.get<MyModel[]>(apiUrl('my-endpoint.php'));
  }
}
```

### Step 4: Create presentation components
```typescript
// src/features/{feature}/presentation/{page}/{page}.ts
import { Component, inject } from '@angular/core';
import { MyService } from '../../application/{feature}.service';

@Component({
  selector: 'app-my-page',
  standalone: true,
  templateUrl: './my-page.html',
  styleUrl: './my-page.scss',
})
export class MyPage {
  private readonly service = inject(MyService);
  items$ = this.service.getAll();
}
```

### Step 5: Add routes
```typescript
// src/app/app.routes.ts
{ 
  path: 'my-feature', 
  loadComponent: () => import('@features/{feature}/presentation/{page}/{page}')
    .then(m => m.MyPage)
}
```

---

## Testing Strategy

### Unit Tests (Service Layer)
Test business logic in isolation—mock HTTP calls:

```typescript
// src/features/auth/application/auth.service.spec.ts
describe('AuthService', () => {
  it('should login with valid credentials', () => {
    const http = jasmine.createSpyObj('HttpClient', ['post']);
    const service = new AuthService(http);
    
    service.login({ username: 'user', password: 'pass' }).subscribe(result => {
      expect(result.token).toBeDefined();
    });
  });
});
```

### Component Tests (Presentation Layer)
Test UI behavior—mock services:

```typescript
// src/features/auth/presentation/login/login.spec.ts
describe('LoginPage', () => {
  it('should call auth.login on form submit', () => {
    const authService = jasmine.createSpyObj('AuthService', ['login']);
    // ... test component interaction
  });
});
```

### E2E Tests (Integration)
Test full workflows with API and UI (see `e2e/` folder).

---

## Common Mistakes to Avoid

❌ **Circular imports:**
- Feature A imports Feature B → Feature B imports Feature A
- **Fix:** Move shared code to `@core` or `@shared`

❌ **Presentation calling HTTP directly:**
- Component directly uses `HttpClient`
- **Fix:** Create a service in application layer

❌ **Service importing components:**
- Application service imports a presentation component
- **Fix:** Keep services independent; pass data through models

❌ **Relative paths:**
- `import { X } from '../../../providers/X'`
- **Fix:** Use absolute path aliases: `import { X } from '@features/auth/application'`

❌ **Multiple service instances:**
- Service provided in multiple places without `providedIn: 'root'`
- **Fix:** Always use `@Injectable({ providedIn: 'root' })`

---

## Shared Types

API response types live in `@shared/types/api-types.ts`:

```typescript
// src/shared/types/api-types.ts
export interface LoginResponse {
  token: string;
  username: string;
  email: string;
}

export interface Ballot {
  id: string;
  title: string;
  // ...
}
```

This avoids duplicating types across features and provides a single source of truth for API contracts.

---

## Migration Notes (Phase 1)

This refactor reorganized the Vortex codebase from:
- ✗ All pages in `src/pages/`
- ✗ All services in `src/providers/`
- ✗ No clear separation of concerns

To:
- ✓ Feature-based organization (auth, ballot, employee, admin, profile, common)
- ✓ Layered architecture (presentation → application → domain)
- ✓ Clean dependency flow (no circular imports)
- ✓ Absolute path aliases for consistency
- ✓ `ionic-legacy/` folder removed

All tests continue to pass. No behavior changed—only organization.

---

## Resources

- [Angular Architecture Guide](https://angular.dev/guide/styleguide)
- [Clean Architecture](https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html)
- [Ionic Best Practices](https://ionicframework.com/docs/faq/basics)
- [RxJS Documentation](https://rxjs.dev/)
