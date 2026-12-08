FROM php:8.6-fpm

RUN apt-get update \
    && apt-get install -y --no-install-recommends git unzip libonig-dev libzip-dev nginx curl sqlite3 libsqlite3-dev ca-certificates \
    && update-ca-certificates \
    && docker-php-ext-install mbstring pdo pdo_mysql pdo_sqlite zip \
    && rm -rf /var/lib/apt/lists/*

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /app

# Copy Nginx configuration
COPY nginx.conf /etc/nginx/sites-available/default
RUN rm /etc/nginx/sites-enabled/default || true && \
    ln -s /etc/nginx/sites-available/default /etc/nginx/sites-enabled/default

# Copy application files
COPY . .

# Try to install composer deps, skip if it fails
RUN composer install --no-dev --no-interaction --no-scripts --prefer-dist 2>/dev/null || echo "Composer install skipped"

# Create startup script
RUN echo '#!/bin/bash\n\
php-fpm -D\n\
nginx -g "daemon off;"\n\
' > /start.sh && chmod +x /start.sh

EXPOSE 80

HEALTHCHECK --interval=5s --timeout=3s --start-period=10s --retries=10 \
    CMD curl -f http://localhost/health || exit 1

ENTRYPOINT ["/start.sh"]

