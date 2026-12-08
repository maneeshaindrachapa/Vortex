# Docker Setup Guide

This guide explains how to run the entire Vortex application stack using Docker Compose, including the Ionic frontend, PHP API backend, and MySQL database.

## Overview

The Docker setup provides:
- **Ionic App** - Angular-based mobile UI on port 4200
- **PHP API** - RESTful backend on port 8000 (via Nginx)
- **MySQL Database** - Database service on port 3306
- **MailHog** - Email testing service on port 8025

## Prerequisites

- Docker Desktop (or Docker + Docker Compose installed)
- 4GB+ available RAM
- Ports available: 4200, 8000, 3306, 8025

## Quick Start

### 1. Set up environment variables

```bash
cp .env.docker .env.local
```

Optionally edit `.env.local` to customize ports and credentials.

### 2. Build and start all services

```bash
docker-compose up -d
```

The `-d` flag runs services in the background. Omit it to see real-time logs.

### 3. Wait for services to be healthy

```bash
docker-compose ps
```

You should see all services with status "Up".

### 4. Access the application

- **Ionic App**: http://localhost:4200
- **API Docs**: http://localhost:8000/api/docs (if available)
- **MailHog**: http://localhost:8025
- **Database**: mysql://root:root@localhost:3306/vortex

## Service Details

### Ionic Development Server

The Ionic container runs in development mode with hot-reload enabled.

**Container name**: `vortex_ionic`
**Port**: 4200
**Command**: `npm start`

**Volume mounts**:
- `/app` - Full source code with hot-reload
- `/app/node_modules` - Shared node_modules (preserved separately)

**Environment**:
- `NODE_ENV=development` - Development mode
- `API_URL=http://localhost:8000` - Backend API URL

**Logs**:
```bash
docker-compose logs -f ionic
```

**Troubleshooting**:
- If port 4200 is in use: Edit `.env.local` and change `IONIC_PORT=4200` to a different port
- If node_modules issues: `docker-compose exec ionic npm ci`
- For clean rebuild: `docker-compose down && docker volume rm vortex_node_modules && docker-compose up`

### PHP API Backend

The PHP API container runs the RESTful backend with hot-reload code volumes.

**Container name**: `vortex_php`
**Port**: 8000 (via Nginx)
**Working directory**: `/app`

**Volume mounts**:
- `/app` - Full API source (hot-reload for PHP files)
- `/home/docker/.composer/cache` - Composer cache (persistent)

**Environment**:
- `DB_HOST=mysql` - Database hostname
- `DB_PORT=3306` - Database port
- `DB_NAME=vortex` - Database name
- `CORS_ALLOWED_ORIGINS=http://localhost:4200` - Allowed origins

**Logs**:
```bash
docker-compose logs -f php
```

**Run composer commands**:
```bash
docker-compose exec php composer install
docker-compose exec php composer update
```

**Run migrations** (if applicable):
```bash
docker-compose exec php php artisan migrate  # or your migration tool
```

### MySQL Database

The MySQL service provides persistent data storage with automatic schema initialization.

**Container name**: `vortex_mysql`
**Port**: 3306
**Database**: `vortex`
**Default credentials**: root / root

**Volume mounts**:
- `mysql_data` - Persistent database storage
- Schema init from `api/db/schema.sql`

**Connect directly**:
```bash
docker-compose exec mysql mysql -u root -proot vortex
```

**View logs**:
```bash
docker-compose logs -f mysql
```

**Backup database**:
```bash
docker-compose exec mysql mysqldump -u root -proot vortex > backup.sql
```

**Restore database**:
```bash
docker-compose exec -T mysql mysql -u root -proot vortex < backup.sql
```

### Nginx Web Server

Nginx serves the PHP API with optimized configuration.

**Container name**: `vortex_nginx`
**Port**: 8000
**Configuration**: `api/nginx.conf`

**View logs**:
```bash
docker-compose logs -f nginx
```

**Reload configuration** (without restart):
```bash
docker-compose exec nginx nginx -s reload
```

### MailHog

MailHog captures emails sent by the application for testing.

**Container name**: `vortex_mailhog`
**SMTP Port**: 1025 (for sending emails from app)
**UI Port**: 8025 (web interface)
**URL**: http://localhost:8025

All emails sent via SMTP will appear in the MailHog web interface. No real emails are sent.

## Common Commands

### View all services status
```bash
docker-compose ps
```

### View logs for a specific service
```bash
docker-compose logs -f [service-name]
# Example: docker-compose logs -f php
```

### View all logs
```bash
docker-compose logs -f
```

### Execute command in a container
```bash
docker-compose exec [service-name] [command]
# Examples:
docker-compose exec ionic npm run build
docker-compose exec php composer install
docker-compose exec mysql mysql -u root -proot vortex
```

### Restart a service
```bash
docker-compose restart [service-name]
# Example: docker-compose restart php
```

### Stop all services
```bash
docker-compose stop
```

### Start stopped services
```bash
docker-compose start
```

### Stop and remove all services (keep volumes)
```bash
docker-compose down
```

### Remove all services and volumes (destructive)
```bash
docker-compose down -v
```

### Rebuild an image
```bash
docker-compose build --no-cache [service-name]
# Example: docker-compose build --no-cache php
```

### Rebuild and restart a service
```bash
docker-compose up -d --build [service-name]
# Example: docker-compose up -d --build ionic
```

## Development Workflow

### Local Development with Docker

1. **Start services**:
   ```bash
   docker-compose up -d
   ```

2. **Watch logs** (in separate terminal):
   ```bash
   docker-compose logs -f ionic
   ```

3. **Edit code locally**:
   - Ionic files: Changes in `ionic/src/**` auto-reload
   - PHP files: Changes in `api/src/**` auto-reload
   - Composer deps: Need `docker-compose exec php composer install`

4. **Run tests** (see TESTING.md for more):
   ```bash
   docker-compose exec ionic npm test
   docker-compose exec php composer test
   ```

5. **Stop when done**:
   ```bash
   docker-compose stop
   ```

### Building for Production

Build the production images:
```bash
docker-compose -f docker-compose.yaml build --no-cache
```

Tag and push to registry:
```bash
docker tag vortex_ionic:latest your-registry.com/vortex-ionic:v1.0.0
docker push your-registry.com/vortex-ionic:v1.0.0
```

## Networking

All services are connected via the `vortex` network. This allows:
- Ionic to reach API at `http://nginx:80` (or `http://localhost:8000` from host)
- PHP to reach MySQL at `mysql:3306`
- All services to reach MailHog at `mailhog:1025` (SMTP)

**From host machine**: Use localhost or 127.0.0.1
**From container**: Use service name (e.g., `mysql`, `nginx`, `mailhog`)

## Troubleshooting

### Services won't start
1. Check Docker is running: `docker ps`
2. Check port conflicts: `lsof -i :4200` (or other ports)
3. View full logs: `docker-compose logs`
4. Rebuild images: `docker-compose build --no-cache && docker-compose up -d`

### Database connection errors
1. Verify MySQL is healthy: `docker-compose ps` (should show healthy status)
2. Wait for initialization: MySQL healthcheck retries 20 times with 3s intervals = ~60s startup
3. Check credentials in `.env.local`
4. Manually connect: `docker-compose exec mysql mysql -u root -proot vortex`

### Ionic app not loading
1. Check container is running: `docker-compose ps | grep ionic`
2. Check logs: `docker-compose logs ionic`
3. Verify port 4200 is accessible: `curl http://localhost:4200`
4. Clear node_modules and reinstall: `docker-compose exec ionic rm -rf node_modules && npm ci`

### API returning CORS errors
1. Verify `CORS_ALLOWED_ORIGINS` in `.env.local` matches Ionic port
2. Default is `http://localhost:4200` - update if using different port
3. Restart PHP: `docker-compose restart php`

### High disk usage
Docker volumes can consume disk space over time:
```bash
# Clean up unused volumes
docker volume prune

# Full cleanup (destructive)
docker-compose down -v
```

### Database is corrupted
Reset the database:
```bash
docker-compose down -v
docker-compose up -d mysql
docker-compose logs -f mysql  # Wait for "ready for connections"
```

## Production Deployment

For production deployments, consider:
1. Using environment-specific compose files (`docker-compose.prod.yaml`)
2. Setting `APP_ENV=production` and `NODE_ENV=production`
3. Using managed database services instead of container
4. Setting up proper secrets management (not .env files)
5. Using container orchestration (Kubernetes, Docker Swarm)
6. Setting up proper logging, monitoring, and backups

## References

- [Docker Compose Documentation](https://docs.docker.com/compose/)
- [Ionic Development Server](https://ionicframework.com/docs/cli)
- [PHP in Docker](https://hub.docker.com/_/php)
- [MySQL in Docker](https://hub.docker.com/_/mysql)
- [Nginx in Docker](https://hub.docker.com/_/nginx)
- [MailHog Documentation](https://github.com/mailhog/MailHog)
