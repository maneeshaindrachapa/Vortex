.PHONY: help up down build rebuild ps logs logs-php logs-mysql logs-nginx shell mysql-shell install install-dev test migrate db-reset clean

DOCKER_COMPOSE := docker-compose
PHP_CONTAINER := $(DOCKER_COMPOSE) exec -it php
MYSQL_CONTAINER := $(DOCKER_COMPOSE) exec -it mysql
COMPOSER := $(PHP_CONTAINER) composer

help: ## Display all available make targets
	@echo "Vortex API - Docker Compose Development Commands"
	@echo ""
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-20s\033[0m %s\n", $$1, $$2}'

up: ## Start all services (PHP-FPM, Nginx, MySQL)
	$(DOCKER_COMPOSE) up -d
	@echo "✓ Services started"
	@echo "  - API: http://localhost:8000"
	@echo "  - MySQL: localhost:3306"

down: ## Stop all services
	$(DOCKER_COMPOSE) down
	@echo "✓ Services stopped"

build: ## Build Docker images
	$(DOCKER_COMPOSE) build
	@echo "✓ Images built"

rebuild: ## Force rebuild Docker images without cache
	$(DOCKER_COMPOSE) build --no-cache
	@echo "✓ Images rebuilt"

ps: ## Show running containers
	$(DOCKER_COMPOSE) ps

logs: ## View logs from all services (follow mode)
	$(DOCKER_COMPOSE) logs -f

logs-php: ## View PHP-FPM logs
	$(DOCKER_COMPOSE) logs -f php

logs-mysql: ## View MySQL logs
	$(DOCKER_COMPOSE) logs -f mysql

logs-nginx: ## View Nginx logs
	$(DOCKER_COMPOSE) logs -f nginx

shell: ## Open PHP container shell (bash)
	$(PHP_CONTAINER) bash

mysql-shell: ## Open MySQL command line
	$(MYSQL_CONTAINER) mysql -u$(shell grep DB_USER ../.env 2>/dev/null | cut -d= -f2 || echo root) -p$(shell grep DB_PASSWORD ../.env 2>/dev/null | cut -d= -f2 || echo root) $(shell grep DB_NAME ../.env 2>/dev/null | cut -d= -f2 || echo vortex)

install: ## Install PHP dependencies (production)
	$(COMPOSER) install --no-dev --optimize-autoloader
	@echo "✓ Dependencies installed"

install-dev: ## Install PHP dependencies (with dev tools)
	$(COMPOSER) install
	@echo "✓ Dependencies installed (including dev)"

test: ## Run PHPUnit tests with Docker Compose
	$(DOCKER_COMPOSE) -f compose.test.yaml run --rm tests vendor/bin/phpunit --testdox
	@echo "✓ Tests complete"

test-watch: ## Run tests in watch mode (requires entr: brew install entr)
	find ../src ../tests -name "*.php" | entr -c make test

migrate: ## Run database migrations
	$(PHP_CONTAINER) php /app/db/docker-entrypoint.sh
	@echo "✓ Migrations complete"

db-reset: ## Reset database to initial schema (WARNING: destructive)
	@echo "Resetting database..."
	$(DOCKER_COMPOSE) down -v
	$(DOCKER_COMPOSE) up -d mysql
	@sleep 10
	$(DOCKER_COMPOSE) exec -T mysql mysql -u$(shell grep DB_USER ../.env 2>/dev/null | cut -d= -f2 || echo root) -p$(shell grep DB_PASSWORD ../.env 2>/dev/null | cut -d= -f2 || echo root) $(shell grep DB_NAME ../.env 2>/dev/null | cut -d= -f2 || echo vortex) < db/schema.sql
	@echo "✓ Database reset to initial schema"

clean: ## Remove containers and volumes (destructive)
	$(DOCKER_COMPOSE) down -v
	@echo "✓ All containers and volumes removed"

lint: ## Run PHP linter (if configured)
	$(PHP_CONTAINER) vendor/bin/phpstan analyse src --level=max || true
	@echo "✓ Linting complete"

format: ## Format code with PHP formatter (if configured)
	$(PHP_CONTAINER) vendor/bin/php-cs-fixer fix src || true
	@echo "✓ Code formatted"
