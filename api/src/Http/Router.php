<?php
declare(strict_types=1);

namespace Vortex\Api\Http;

final class Router
{
    /**
     * @param array<string, array<string, callable>> $routes
     */
    public function __construct(private readonly array $routes)
    {
    }

    public function dispatch(string $method, string $path): void
    {
        $relativePath = $this->relativePath($path);
        $route = $relativePath === null ? null : ($this->routes[$relativePath] ?? null);
        if ($route === null) {
            JsonResponse::send(['error' => 'Not found'], 404);

            return;
        }

        $method = strtoupper($method);
        if (!isset($route[$method])) {
            header('Allow: ' . implode(', ', array_keys($route)));
            JsonResponse::send(['error' => 'Method not allowed'], 405);

            return;
        }

        $handler = $route[$method];
        $handler();
    }

    public function routeDefinitions(): array
    {
        return $this->routes;
    }

    private function relativePath(string $path): ?string
    {
        $path = explode('?', $path, 2)[0];
        $decodedPath = $path;
        for ($iteration = 0; $iteration < 3; $iteration++) {
            $decodedPath = rawurldecode($decodedPath);
            if (str_contains($decodedPath, "\0")) {
                return null;
            }

            $segments = explode('/', str_replace('\\', '/', $decodedPath));
            if (in_array('..', $segments, true) || in_array('.', $segments, true)) {
                return null;
            }
        }

        return trim($path, '/');
    }
}
