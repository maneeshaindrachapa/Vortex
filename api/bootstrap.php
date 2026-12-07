<?php
declare(strict_types=1);

require_once __DIR__ . '/vendor/autoload.php';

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

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

set_exception_handler(static function (Throwable $exception): void {
    if ($exception instanceof \Vortex\Api\Domain\Auth\AuthorizationException) {
        $status = $exception->statusCode;
        \Vortex\Api\Http\JsonResponse::send(
            ['error' => $status === 401 ? 'Authentication required' : 'Forbidden'],
            $status
        );

        return;
    }

    if ($exception instanceof \Vortex\Api\Http\ClientInputException) {
        \Vortex\Api\Http\JsonResponse::send(['error' => 'Invalid request body'], 400);

        return;
    }

    error_log((string) $exception);
    \Vortex\Api\Http\JsonResponse::send(['error' => 'Internal server error'], 500);
});
