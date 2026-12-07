<?php
declare(strict_types=1);

namespace Vortex\Api\Http;

use Throwable;
use Vortex\Api\Domain\Auth\AuthorizationException;

final class Kernel
{
    public function __construct(private readonly Router $router)
    {
    }

    public function handle(string $method, string $path): void
    {
        self::sendCorsHeaders();
        if (strtoupper($method) === 'OPTIONS') {
            http_response_code(204);

            return;
        }

        try {
            $this->router->dispatch($method, $path);
        } catch (Throwable $exception) {
            self::respondToException($exception);
        }
    }

    public static function initializeLegacyRequest(): bool
    {
        self::sendCorsHeaders();
        set_exception_handler(static function (Throwable $exception): void {
            self::respondToException($exception);
        });

        if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
            http_response_code(204);

            return true;
        }

        return false;
    }

    private static function sendCorsHeaders(): void
    {
        $configuredOrigins = getenv('CORS_ALLOWED_ORIGINS');
        $allowedOrigins = is_string($configuredOrigins)
            ? array_values(array_filter(array_map('trim', explode(',', $configuredOrigins))))
            : [];
        $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
        if (is_string($origin) && $origin !== '' && in_array($origin, $allowedOrigins, true)) {
            header('Access-Control-Allow-Origin: ' . $origin);
            header('Vary: Origin');
        }
        header('Access-Control-Allow-Headers: Origin, X-Requested-With, Content-Type, Accept, Authorization');
        header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
    }

    private static function respondToException(Throwable $exception): void
    {
        if ($exception instanceof AuthorizationException) {
            $status = $exception->statusCode;
            JsonResponse::send(
                ['error' => $status === 401 ? 'Authentication required' : 'Forbidden'],
                $status
            );

            return;
        }

        if ($exception instanceof ClientInputException) {
            JsonResponse::send(['error' => 'Invalid request body'], 400);

            return;
        }

        error_log((string) $exception);
        JsonResponse::send(['error' => 'Internal server error'], 500);
    }
}
