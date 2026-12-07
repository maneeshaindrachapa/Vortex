<?php
declare(strict_types=1);

require dirname(__DIR__, 2) . '/vendor/autoload.php';

$router = new \Vortex\Api\Http\Router([
    'known.php' => [
        'GET' => static function (): void {
            \Vortex\Api\Http\JsonResponse::send(['ok' => true]);
        },
    ],
]);
$router->dispatch($_SERVER['REQUEST_METHOD'] ?? 'GET', 'known.php');
