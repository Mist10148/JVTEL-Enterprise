# Vercel Container Runtime image: FrankenPHP (Caddy + PHP 8.4) serves public/.
# Vercel builds this file on every deploy and sends all traffic to it.
FROM dunglas/frankenphp:1-php8.4-alpine

# curl, mbstring and openssl come with the base image; Supabase needs pdo_pgsql.
RUN install-php-extensions pdo_pgsql \
 && cp "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini"

# Vercel routes traffic to port 80 unless PORT is set in the project settings.
# Containers do not share files, so sessions must live in the database.
ENV PORT=80 \
    SESSION_DRIVER=database

WORKDIR /app
# The base image ships a welcome page at public/index.php, which would win over
# index.html at "/". Start from an empty folder so only this site's files are served.
RUN rm -rf /app/public
COPY src ./src
COPY public ./public
COPY Caddyfile /etc/caddy/Caddyfile

CMD ["frankenphp", "run", "--config", "/etc/caddy/Caddyfile"]
