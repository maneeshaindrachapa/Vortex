#!/bin/bash
set -e

echo "Waiting for MySQL to be ready..."
until mysql -h"$DB_HOST" -u"$DB_USER" -p"$DB_PASSWORD" -e "SELECT 1" 2>/dev/null; do
  sleep 1
done

echo "Running database migrations..."
for migration in /app/db/migrations/*.sql; do
  if [ -f "$migration" ]; then
    echo "Running migration: $(basename "$migration")"
    mysql -h"$DB_HOST" -u"$DB_USER" -p"$DB_PASSWORD" "$DB_NAME" < "$migration"
  fi
done

echo "Database initialization complete"
