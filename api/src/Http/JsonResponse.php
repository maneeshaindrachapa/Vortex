<?php
declare(strict_types=1);

namespace Vortex\Api\Http;

use JsonException;

final class JsonResponse
{
    public static function send(array $body, int $status = 200): void
    {
        self::sendValue($body, $status);
    }

    public static function sendValue(mixed $body, int $status = 200): void
    {
        header('Content-Type: application/json; charset=utf-8');
        http_response_code($status);

        try {
            echo json_encode($body, JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
        } catch (JsonException $exception) {
            throw new JsonException('Unable to encode JSON response.', previous: $exception);
        }
    }

    public static function sendText(string $body, int $status = 200): void
    {
        header('Content-Type: text/plain; charset=utf-8');
        http_response_code($status);
        echo $body;
    }
}
