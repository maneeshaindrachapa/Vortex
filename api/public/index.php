<?php
declare(strict_types=1);

use Vortex\Api\Bootstrap\ApiFactory;

require dirname(__DIR__) . '/vendor/autoload.php';

$requestUri = $_SERVER['REQUEST_URI'] ?? '/';
$requestPath = parse_url($requestUri, PHP_URL_PATH);
$basePath = getenv('API_BASE_PATH');
$basePath = is_string($basePath) ? $basePath : '';

if (
    $basePath !== ''
    && is_string($requestPath)
    && ($requestPath === $basePath || str_starts_with($requestPath, $basePath . '/'))
) {
    $requestUri = substr($requestUri, strlen($basePath));
    if ($requestUri === '' || $requestUri[0] === '?') {
        $requestUri = '/' . $requestUri;
    }
}

ApiFactory::kernel()->handle($_SERVER['REQUEST_METHOD'] ?? 'GET', $requestUri);
