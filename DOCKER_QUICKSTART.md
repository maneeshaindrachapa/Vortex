# Docker Quick Start

This is a quick reference for getting Vortex running in Docker. For detailed documentation, see [`docs/DOCKER.md`](./docs/DOCKER.md).

## One-Time Setup

```bash
# Copy environment file
cp .env.docker .env.local

# Optional: Edit .env.local to customize ports/credentials
# nano .env.local
```

## Daily Development

### Start the full stack

```bash
# Option 1: Using docker-compose directly
docker-compose up -d

# Option 2: Using Make (if you have it)
make -f Makefile.docker start

# Watch logs (see real-time output)
docker-compose logs -f
```

### Access the services

- **Ionic App**: http://localhost:4200
- **PHP API**: http://localhost:8000
- **MailHog (email testing)**: http://localhost:8025
- **Database**: mysql://root:root@localhost:3306/vortex

### Edit code and see changes

Code changes auto-reload:
- **Ionic/Frontend**: Edit files in `ionic/src/` → automatically reloads on http://localhost:4200
- **PHP/Backend**: Edit files in `api/src/` → automatically reloads

### Run tests

```bash
# Option 1: Run tests in Docker
docker-compose -f docker-compose.yaml -f docker-compose.test.yaml up --abort-on-container-exit

# Option 2: Using Make
make -f Makefile.docker docker-test

# Option 3: Run specific test suites
docker-compose exec ionic npm run test:ci
docker-compose exec php composer test
```

### Stop working

```bash
# Option 1: Stop services (keep data/volumes)
docker-compose stop

# Option 2: Stop and remove services (keep data)
docker-compose down

# Option 3: Using Make
make -f Makefile.docker stop
```

## Common Commands

### View service status
```bash
docker-compose ps
```

### View logs for a specific service
```bash
docker-compose logs -f ionic   # Ionic app logs
docker-compose logs -f php     # PHP API logs
docker-compose logs -f mysql   # Database logs
```

### Run commands inside containers
```bash
docker-compose exec ionic npm install <package>
docker-compose exec php composer install
docker-compose exec mysql mysql -u root -proot vortex
```

### Clean up (destructive)
```bash
# Remove all containers, networks, and volumes
docker-compose down -v
```

## Troubleshooting

### Services won't start
1. Check Docker is running: `docker ps`
2. Check ports are free: `lsof -i :4200` (or other port)
3. Rebuild everything: `docker-compose build --no-cache && docker-compose up -d`

### Ionic app not loading
- Check port 4200: `curl http://localhost:4200`
- View logs: `docker-compose logs -f ionic`
- Try rebuild: `docker-compose build --no-cache ionic`

### API connection errors
- Verify nginx is healthy: `docker-compose ps | grep nginx`
- Check API logs: `docker-compose logs -f php`
- Test connection: `curl http://localhost:8000`

### Database connection issues
- Wait for MySQL to start (first run takes ~30-60 seconds)
- Check status: `docker-compose ps | grep mysql`
- View logs: `docker-compose logs -f mysql`

## Make Commands (Makefile.docker)

```bash
# View all available commands
make -f Makefile.docker help

# Common shortcuts
make -f Makefile.docker start              # Start all services
make -f Makefile.docker docker-logs        # Watch all logs
make -f Makefile.docker docker-test        # Run all tests
make -f Makefile.docker stop               # Stop services
make -f Makefile.docker restart            # Restart services
make -f Makefile.docker reset              # Full rebuild and start
make -f Makefile.docker docker-shell-ionic # Shell into Ionic container
make -f Makefile.docker docker-shell-php   # Shell into PHP container
make -f Makefile.docker docker-shell-db    # MySQL command line
```

## Environment Configuration

The `.env.local` file controls:

```env
IONIC_PORT=4200           # Ionic app port
API_URL=http://localhost:8000  # API URL for frontend
NGINX_PORT=8000           # API web server port
DB_HOST=mysql             # Database hostname
DB_PORT=3306              # Database port
DB_NAME=vortex            # Database name
DB_USER=root              # Database user
DB_PASSWORD=root          # Database password
MAILHOG_UI_PORT=8025      # Email testing web UI
```

For detailed environment options, see `.env.docker`.

## Production Build

To build production images:

```bash
docker-compose build
docker tag vortex_ionic:latest your-registry/vortex-ionic:v1.0.0
docker push your-registry/vortex-ionic:v1.0.0
```

## Next Steps

- [Full Docker documentation](./docs/DOCKER.md)
- [Testing guide](./TESTING.md)
- [Architecture guide](./docs/architecture.md)
