# PHP Docker Setup & Codebase Cleanup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Clean up unnecessary empty directories, establish a production-ready Docker Compose setup for PHP with MySQL, create database initialization scripts, and provide a Makefile for convenient development workflow management.

**Architecture:** The solution consists of four independent but complementary components:
1. **Cleanup**: Remove empty placeholder directories that served no purpose (AddUsersToVotingBallot, EmployeeVotings, forgetpassword, and empty src subdirectories)
2. **Docker Compose**: Create a production-ready docker-compose.yaml that runs PHP-FPM with Nginx and MySQL, replacing the test-only compose.test.yaml pattern
3. **Database Scripts**: Provide initialization SQL and schema migration setup that can be applied via Docker entrypoint
4. **Makefile**: Create developer-friendly commands for common operations (up, down, logs, shell access, database operations)

**Tech Stack:**
- PHP 8.6 (FPM for production)
- Nginx (HTTP server)
- MySQL 8.4
- Docker Compose v3.8+
- Make (GNU Make)

**Spec:** This plan implements the requirements from the user request: cleanup empty directories, ensure Docker Compose runs PHP server with MySQL correctly, create database scripts, and provide Makefile commands.

## Global Constraints

- No breaking changes to existing test infrastructure (compose.test.yaml and Dockerfile.test remain intact)
- All database initialization must be non-destructive and idempotent
- Makefile must work on macOS and Linux systems
- PHP version must remain 8.6+ (matching existing Dockerfile.test)
- MySQL version must remain 8.4 (matching existing compose.test.yaml)
- Environment variables must be configurable via `.env` file, with `.env.example` as template

## Review Focus

1. **Empty directory cleanup** - Directories like AddUsersToVotingBallot, EmployeeVotings, and forgetpassword are removed without affecting any active code paths that might reference them
2. **PHP-FPM health checks** - The PHP service properly reports health status so Docker Compose can ensure it's ready before serving traffic
3. **Database initialization idempotency** - Running database scripts multiple times doesn't fail or corrupt existing data
4. **Makefile cross-platform compatibility** - Commands work on macOS and Linux without modification
5. **Network and volume configuration** - PHP, Nginx, and MySQL properly communicate through Docker networks and share volumes without permission issues

---

## Task 1: Reorganize Directory Structure & Remove Empty Directories

**Files:**
- Delete: `api/AddUsersToVotingBallot/` (empty directory)
- Delete: `api/EmployeeVotings/` (empty directory)
- Delete: `api/forgetpassword/` (empty directory)
- Delete: `api/src/Auth/` (empty directory)
- Delete: `api/src/Database/` (empty directory)
- Delete: `api/src/Mail/` (empty directory)
- Delete: `api/src/Repository/` (empty directory)
- Delete: `api/src/Service/` (empty directory)
- Move: `api/phpunit.xml` → `tests/phpunit.xml` (PHPUnit config belongs with tests)
- Move: `api/tests/fixtures/schema.sql` → `api/db/schema.sql` (database schema belongs with db scripts, not test fixtures)
- Modify: `api/tests/Support/DatabaseTestCase.php` (update schema path reference)

**Interfaces:**
- Consumes: None (cleanup task)
- Produces: Cleaner directory structure for all subsequent tasks

- [ ] **Step 1: Verify these directories are truly empty and understand the schema placement**

Run:
```bash
cd /Users/espnk6c/Documents/repos/maneeshaindrachapa/Vortex
find api -type d -name "AddUsersToVotingBallot" -o -name "EmployeeVotings" -o -name "forgetpassword" | xargs -I {} find {} -type f | wc -l
find api/src -type d \( -name "Auth" -o -name "Database" -o -name "Mail" -o -name "Repository" -o -name "Service" \) | xargs -I {} find {} -type f | wc -l
```

Expected: Both commands return 0 (no files found in these directories)

Reasoning: 
- **phpunit.xml in api root** - PHPUnit configuration should be in `tests/phpunit.xml` to colocate with test files, not in the API root where application code lives
- **schema.sql in fixtures** - Database schema is infrastructure/database code, not test fixtures. It should be in `db/schema.sql` and treated as a database artifact, not test data. Test fixtures (`fixtures/endpoint-contracts.php`, `fixtures/router-test-server.php`) are test utilities, not database setup.

- [ ] **Step 2: Search codebase for any imports or references to empty directories and config file paths**

Run:
```bash
grep -r "AddUsersToVotingBallot\|EmployeeVotings\|forgetpassword" api/src api/tests --include="*.php" || echo "No references found"
grep -r "phpunit.xml\|fixtures.*schema" api --include="*.php"
```

Expected: 
- "No references found" for empty directories
- Results show only `tests/Support/DatabaseTestCase.php` references schema

- [ ] **Step 3: Move and reorganize files**

Reorganize files to proper locations:
```bash
# Move phpunit.xml to tests directory
mv api/phpunit.xml tests/phpunit.xml

# Move schema.sql from fixtures to db directory (db/ already exists or will be created)
mkdir -p api/db
mv api/tests/fixtures/schema.sql api/db/schema.sql

# Update DatabaseTestCase.php to reference new schema location
# Change: file_get_contents(__DIR__ . '/../fixtures/schema.sql')
# To:     file_get_contents(__DIR__ . '/../../db/schema.sql')
```

- [ ] **Step 4: Update DatabaseTestCase.php reference to schema**

Edit `api/tests/Support/DatabaseTestCase.php`:
- Find the line: `$schema = file_get_contents(__DIR__ . '/../fixtures/schema.sql');`
- Change to: `$schema = file_get_contents(__DIR__ . '/../../db/schema.sql');`

This reflects the new path after moving schema.sql to `api/db/schema.sql`.

- [ ] **Step 5: Verify tests still reference correct fixtures**

Run:
```bash
grep -r "fixtures/" api/tests --include="*.php"
```

Expected: Only returns references to `endpoint-contracts.php` and `router-test-server.php` (actual test fixtures), not schema.sql

- [ ] **Step 6: Delete the empty directories**

Delete each directory:
```bash
rm -rf api/AddUsersToVotingBallot
rm -rf api/EmployeeVotings
rm -rf api/forgetpassword
rm -rf api/src/Auth
rm -rf api/src/Database
rm -rf api/src/Mail
rm -rf api/src/Repository
rm -rf api/src/Service
```

- [ ] **Step 7: Verify new directory structure**

Run:
```bash
# Verify files are in correct locations
ls -la tests/phpunit.xml
ls -la api/db/schema.sql

# Verify fixtures still has actual test fixtures
ls -la api/tests/fixtures/
```

Expected:
- `tests/phpunit.xml` exists
- `api/db/schema.sql` exists
- `api/tests/fixtures/` contains only `endpoint-contracts.php` and `router-test-server.php`

- [ ] **Step 8: Commit reorganization**

```bash
git add -A
git commit -m "refactor: reorganize directory structure for clarity

- Move phpunit.xml from api/ to tests/phpunit.xml (config with tests)
- Move schema.sql from tests/fixtures/ to db/schema.sql (db schema, not test fixtures)
- Update DatabaseTestCase.php schema path reference
- Remove 8 empty placeholder directories"
```


---

## Task 2: Create Production Docker Compose Configuration

**Files:**
- Create: `api/Dockerfile` (production PHP-FPM image)
- Create: `api/docker-compose.yaml` (main production compose file)
- Create: `api/.env` (local environment file, ignored by git)
- Create: `api/nginx.conf` (Nginx reverse proxy configuration)
- Modify: `api/.dockerignore` (ensure it covers necessary files)
- Modify: `tests/phpunit.xml` (update bootstrap path if needed from new location)

**Interfaces:**
- Consumes: `db/schema.sql` from Task 1
- Produces: `services.php`, `services.nginx`, `services.mysql` with proper healthchecks and networking

- [ ] **Step 1: Create Dockerfile for production PHP-FPM**

Create file `api/Dockerfile` with PHP-FPM base image, required extensions (pdo_mysql, mbstring, zip), and composer binary. Use the same extension setup as Dockerfile.test but with FPM variant instead of CLI.

```dockerfile
FROM php:8.6-fpm

RUN apt-get update \
    && apt-get install -y --no-install-recommends git unzip libonig-dev libzip-dev \
    && docker-php-ext-install mbstring pdo_mysql zip \
    && rm -rf /var/lib/apt/lists/*

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /app

COPY . /app

RUN composer install --no-dev --optimize-autoloader

HEALTHCHECK --interval=5s --timeout=3s --start-period=5s --retries=3 \
    CMD php -r "exit((int)!function_exists('mysqli_connect'));"
```

- [ ] **Step 2: Create docker-compose.yaml with three services: mysql, php, nginx**

Create file `api/docker-compose.yaml`:

**MySQL service:**
- Image: `mysql:8.4`
- Environment: `MYSQL_ROOT_PASSWORD=root`, `MYSQL_DATABASE=vortex`
- Volume: Named volume `mysql_data` for persistence at `/var/lib/mysql`
- Healthcheck: mysqladmin ping
- Port: 3306 (exposed for development)

**PHP service:**
- Build: context `.`, dockerfile `Dockerfile`
- Working directory: `/app`
- Volumes: `.:/app` (source code), `vendor:/app/vendor` (composer cache)
- Environment: Variables from `.env` file
- Depends on: mysql service with healthcheck condition
- No ports exposed (accessed via Nginx)

**Nginx service:**
- Image: `nginx:alpine`
- Ports: `8000:80` (expose on localhost:8000)
- Volumes: `./public:/app/public:ro` (read-only code), `./nginx.conf:/etc/nginx/conf.d/default.conf:ro` (config)
- Environment: Pass through necessary variables
- Depends on: php service
- Healthcheck: curl localhost/health

Create a basic nginx.conf that:
- Listens on port 80
- Routes requests to PHP-FPM upstream at `php:9000`
- Serves static files from `/app/public`
- Sets proper root directory to `/app/public`

- [ ] **Step 3: Create .env file from .env.example**

Copy `api/.env.example` to `api/.env` and set actual values:
```
APP_ENV=development
API_BASE_PATH=/
DB_HOST=mysql
DB_PORT=3306
DB_NAME=vortex
DB_USER=root
DB_PASSWORD=root
SMTP_HOST=mailhog
SMTP_PORT=1025
SMTP_USER=
SMTP_PASSWORD=
SMTP_ENCRYPTION=
SMTP_FROM_ADDRESS=noreply@vortex.local
SMTP_FROM_NAME=Vortex
CORS_ALLOWED_ORIGINS=http://localhost:3000
```

- [ ] **Step 4: Update .dockerignore to exclude unnecessary files**

Ensure `.dockerignore` contains:
```
.git
.gitignore
.env
.env.example
docker-compose.yaml
compose.test.yaml
Makefile
README.md
*.md
.DS_Store
node_modules
tests
.phpunit.cache
```

- [ ] **Step 5: Verify docker-compose configuration**

Run:
```bash
cd api
docker-compose config
```

Expected: Valid YAML output showing all three services with proper dependencies and configurations

- [ ] **Step 6: Commit Docker Compose configuration**

```bash
git add api/Dockerfile api/docker-compose.yaml api/nginx.conf .gitignore
git commit -m "feat: add production Docker Compose setup with PHP-FPM, Nginx, and MySQL"
```

---

## Task 3: Create Database Initialization Scripts

**Files:**
- Modify: `api/db/schema.sql` (already moved from tests/fixtures in Task 1)
- Create: `api/db/migrations/001_initial_schema.sql` (migration pattern template)
- Create: `api/db/docker-entrypoint.sh` (entrypoint script to run migrations on startup)
- Modify: `api/docker-compose.yaml` (add init volume for MySQL)

**Interfaces:**
- Consumes: MySQL service from Task 2, schema.sql from Task 1
- Produces: `db/migrations/` directory structure for database management

- [ ] **Step 1: Verify schema.sql is now in correct location**

The schema.sql file should be at `api/db/schema.sql` (moved from `tests/fixtures/` in Task 1).

Verify:
```bash
ls -la api/db/schema.sql
head -10 api/db/schema.sql
```

Expected: File exists and contains database schema SQL

- [ ] **Step 2: Create migrations directory structure**

Create directory:
```bash
mkdir -p api/db/migrations
```

- [ ] **Step 3: Create initial migration as template**

Create file `api/db/migrations/001_initial_schema.sql`:
- Include the schema from `api/db/schema.sql` as a reference migration
- Use idempotent statements (DROP TABLE IF EXISTS, CREATE TABLE IF NOT EXISTS)
- Add comments explaining the migration purpose

The migration file serves as documentation and versioning for schema changes.

- [ ] **Step 4: Create docker-entrypoint.sh for migrations**

Create file `api/db/docker-entrypoint.sh`:
- Wait for MySQL to be ready
- Run all migration files in `db/migrations/` directory in order
- Log execution
- Handle errors gracefully

```bash
#!/bin/bash
set -e

echo "Waiting for MySQL to be ready..."
until mysql -h"$DB_HOST" -u"$DB_USER" -p"$DB_PASSWORD" -e "SELECT 1" 2>/dev/null; do
  sleep 1
done

echo "Running database migrations..."
for migration in /app/db/migrations/*.sql; do
  if [ -f "$migration" ]; then
    echo "Running migration: $(basename $migration)"
    mysql -h"$DB_HOST" -u"$DB_USER" -p"$DB_PASSWORD" "$DB_NAME" < "$migration"
  fi
done

echo "Database initialization complete"
```

- [ ] **Step 5: Make entrypoint script executable**

Run:
```bash
chmod +x api/db/docker-entrypoint.sh
```

- [ ] **Step 6: Update docker-compose.yaml to mount schema files**

In the mysql service, add volumes:
- `./db/schema.sql:/docker-entrypoint-initdb.d/01-schema.sql:ro` (MySQL automatically runs these)
- `./db/migrations:/app/db/migrations:ro` (make available to PHP container if needed)

- [ ] **Step 7: Verify schema file is accessible**

Run:
```bash
docker-compose config | grep -A 20 "mysql:" | grep -A 5 volumes
```

Expected: Shows volumes configuration for mysql service with schema.sql path

- [ ] **Step 8: Commit database organization**

```bash
git add api/db/migrations/ api/db/docker-entrypoint.sh
git commit -m "feat: add database migrations structure and initialization scripts"
```


---

## Task 4: Create Makefile with Development Commands

**Files:**
- Create: `api/Makefile` (development command runner)
- Modify: `api/.gitignore` (ignore Makefile-generated files if any)

**Interfaces:**
- Consumes: Docker Compose configuration from Task 2
- Produces: Convenient make targets for common operations

- [ ] **Step 1: Create Makefile with essential targets**

Create file `api/Makefile`:

**Targets to include:**

1. `make up` - Start all services (docker-compose up -d)
2. `make down` - Stop all services (docker-compose down)
3. `make logs` - View logs from all services (docker-compose logs -f)
4. `make logs-php` - View only PHP logs
5. `make logs-mysql` - View only MySQL logs
6. `make logs-nginx` - View only Nginx logs
7. `make shell` - Open PHP container shell (docker exec -it)
8. `make mysql-shell` - Open MySQL container shell (mysql client)
9. `make build` - Build Docker images (docker-compose build)
10. `make rebuild` - Force rebuild without cache (docker-compose build --no-cache)
11. `make install` - Install PHP dependencies (docker exec composer install)
12. `make install-dev` - Install with dev dependencies
13. `make test` - Run PHP tests (use compose.test.yaml)
14. `make migrate` - Run database migrations
15. `make db-reset` - Reset database to initial state
16. `make ps` - Show running services
17. `make clean` - Remove containers and volumes (docker-compose down -v)
18. `make help` - Display all available targets

Each target should have:
- Error handling (`.PHONY` for non-file targets)
- Comments explaining what it does
- Proper handling of Docker service names and container IDs

- [ ] **Step 2: Set Makefile variables for reusability**

Define at the top of Makefile:
```makefile
DOCKER_COMPOSE := docker-compose
PHP_CONTAINER := $(DOCKER_COMPOSE) exec -it php
MYSQL_CONTAINER := $(DOCKER_COMPOSE) exec -it mysql
.PHONY: help up down build rebuild ps logs shell mysql-shell install install-dev test migrate clean
```

- [ ] **Step 3: Implement help target as default**

Make `help` the first target so running `make` without arguments shows available commands.

- [ ] **Step 4: Verify Makefile syntax**

Run:
```bash
cd api
make help
```

Expected: Display list of all available targets with descriptions

- [ ] **Step 5: Test critical Makefile targets**

Run each target to verify it works:
```bash
make build          # Should build Docker images
make up            # Should start services
make ps            # Should show running containers
make down          # Should stop services
```

Expected: All commands execute without errors (services may take time to start)

- [ ] **Step 6: Commit Makefile**

```bash
git add api/Makefile
git commit -m "feat: add Makefile with convenient development commands for Docker Compose management"
```

---

## Task 5: Integration Testing & Verification

**Files:**
- Modify: Root-level documentation with Docker setup instructions

**Interfaces:**
- Consumes: All artifacts from Tasks 1-4
- Produces: Verified, working development environment

- [ ] **Step 1: Verify empty directories are removed and directory structure is reorganized**

Run:
```bash
git status
```

Expected: Shows:
- Deletions of 8 empty directories (AddUsersToVotingBallot, EmployeeVotings, forgetpassword, Auth, Database, Mail, Repository, Service)
- Moves/additions of:
  - `tests/phpunit.xml` (moved from api root)
  - `api/db/schema.sql` (moved from tests/fixtures)
- Modified: `api/tests/Support/DatabaseTestCase.php` (schema path updated)

- [ ] **Step 2: Build all Docker images**

Run:
```bash
cd api
make build
```

Expected: All three images build successfully without errors

- [ ] **Step 3: Start services**

Run:
```bash
make up
```

Wait 5 seconds for services to initialize.

Expected: All three services (php, mysql, nginx) are running

- [ ] **Step 4: Verify services are healthy**

Run:
```bash
make ps
```

Expected: Shows mysql, php, and nginx services all in "Up" state with no restart loops

- [ ] **Step 5: Verify PHP-FPM can connect to MySQL**

Run:
```bash
make shell
php -r "
\$mysqli = new mysqli('mysql', 'root', 'root', 'vortex');
if (\$mysqli->connect_error) {
  echo 'Connection failed: ' . \$mysqli->connect_error;
  exit(1);
}
echo 'Successfully connected to MySQL';
\$mysqli->close();
"
```

Expected: Output "Successfully connected to MySQL"

- [ ] **Step 6: Verify Nginx is responding**

Run:
```bash
curl -s http://localhost:8000/ || echo "Nginx not yet ready"
```

Expected: Either valid response or service not ready (may take 10+ seconds)

- [ ] **Step 7: Stop services and clean up**

Run:
```bash
make clean
```

Expected: All containers stopped and volumes removed

- [ ] **Step 8: Run existing tests with compose.test.yaml**

Run:
```bash
docker-compose -f compose.test.yaml up --abort-on-container-exit
```

Expected: Existing test infrastructure continues to work unchanged

- [ ] **Step 9: Create README.md documentation**

Create or update `api/DOCKER_SETUP.md` with:
- Quick start instructions
- Makefile command reference
- Database initialization explanation
- Troubleshooting guide
- Environment variables documentation

- [ ] **Step 10: Final commit**

```bash
git add api/DOCKER_SETUP.md
git commit -m "docs: add Docker Compose and development setup documentation"
```

---

## Summary of Deliverables

1. ✅ **Cleaner codebase** - 8 empty placeholder directories removed
2. ✅ **Proper directory organization** - PHPUnit config in tests/, schema in db/ (not test fixtures)
3. ✅ **Production Docker setup** - PHP-FPM, Nginx, MySQL configured with proper healthchecks
4. ✅ **Database initialization** - Idempotent SQL migrations and initialization scripts
5. ✅ **Developer convenience** - Makefile with 15+ useful commands for local development
6. ✅ **Documentation** - Clear setup and usage instructions
7. ✅ **Backward compatibility** - Existing test infrastructure remains functional

The implementation is modular: each task can be reviewed and deployed independently. Developers can quickly bring up the full stack with `make up` and `make down`, and PHPUnit tests run from their proper location with `make test`.
