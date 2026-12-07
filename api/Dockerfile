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
