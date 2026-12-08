# Testing Guide - Vortex Ionic Clean Architecture

## Overview

The Ionic application has been refactored using clean architecture principles. This document provides instructions for testing the refactored codebase.

## Quick Start Testing

### 1. Install Dependencies

```bash
cd ionic && npm ci
```

### 2. Run All Quality Checks

```bash
# Lint the codebase
npm run lint

# Run unit tests
npm test -- --watch=false

# Build for production
npm run build
```

## Verifying Clean Architecture

### 1. Check Folder Structure

```bash
cd ionic && find src/features -type d \( -name "domain" -o -name "application" -o -name "presentation" \) | sort
```

**Expected output:** Each feature folder has clean separation:
```
src/features/admin/domain
src/features/admin/application
src/features/admin/presentation
src/features/auth/domain
src/features/auth/application
src/features/auth/presentation
...
```

### 2. Verify Path Aliases Are Used

```bash
cd ionic && grep -r "from '@\(core\|shared\|features\)" src/features --include="*.ts" | wc -l
```

**Expected:** High number of imports using path aliases instead of relative paths.

### 3. Check Layer Separation

**Domain layers (models only, no dependencies):**
```bash
cd ionic && grep -r "Injectable\|inject\|HttpClient" src/features/*/domain --include="*.ts"
```

**Expected:** No results (domain should have no dependencies)

**Application layers (services with business logic):**
```bash
cd ionic && grep -r "@Injectable" src/features/*/application --include="*.ts" | head -5
```

**Expected:** Services decorated with `@Injectable({ providedIn: 'root' })`

**Presentation layers (pages and components):**
```bash
cd ionic && grep -r "@Component" src/features/*/presentation --include="*.ts" | head -5
```

**Expected:** Angular components in presentation layer

### 4. Cross-Feature Dependencies Check

```bash
cd ionic && grep -r "from '\.\.\/\.\.\/[a-z-]*\/\(domain\|application\)" src/features --include="*.ts"
```

**Expected:** Minimal cross-feature imports (only where necessary).

**Good imports:**
- `from '@features/auth/application/auth-service'` - Using path alias ✅
- `from '../../auth/application/auth-service/auth-service'` - Only for required services ✅

**Bad imports (should not exist):**
- `from '../../../auth/domain/user.model'` - Don't import domain from other features ❌

## Development Workflow

### Local Development Server

```bash
cd ionic && npm start
```

The app runs on `http://localhost:4200` with hot reload.

### Watch Mode for Tests

```bash
cd ionic && npm test
```

Runs tests in watch mode - re-runs on file changes.

### Incremental Build

```bash
cd ionic && npm run build
```

Builds the production bundle.


## Troubleshooting

### "Cannot find module" errors

**Cause:** Module resolution issues with cross-feature imports

**Solution:** Ensure imports use full paths:
```typescript
// ✅ Correct
import { AuthService } from '../../auth/application/auth-service/auth-service';

// ❌ Wrong
import { AuthService } from '../../auth/application/auth-service';
```

### TypeScript errors after refactor

**Solution:** 
1. Clear node_modules: `rm -rf node_modules package-lock.json && npm ci`
2. Rebuild: `npm run build`

### Linting errors with "any" types

**Solution:** Replace with specific types:
```typescript
// ❌ Wrong
getProfile(): any

// ✅ Correct
getProfile(): Observable<UserProfile>
```
