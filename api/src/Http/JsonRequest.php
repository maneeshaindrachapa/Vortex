<?php
declare(strict_types=1);

namespace Vortex\Api\Http;

use JsonException;
use stdClass;

final class JsonRequest
{
    public static function fromGlobals(): array
    {
        $body = file_get_contents('php://input');
        if ($body === false) {
            throw new ClientInputException('Unable to read request body.');
        }

        return self::fromJson($body);
    }

    public static function fromJson(string $json): array
    {
        try {
            $request = json_decode($json, false, 512, JSON_THROW_ON_ERROR);
        } catch (JsonException $exception) {
            throw new ClientInputException('Invalid request body.', previous: $exception);
        }

        if (!$request instanceof stdClass) {
            throw new ClientInputException('Request body must be a JSON object.');
        }

        return get_object_vars($request);
    }

    public static function requireFields(array $request, array $fields): void
    {
        foreach ($fields as $field) {
            if (!is_string($field) || !self::hasField($request, $field)) {
                throw new ClientInputException('Request body is missing required fields.');
            }
        }
    }

    private static function hasField(array|object $request, string $path): bool
    {
        $value = $request;
        foreach (explode('.', $path) as $segment) {
            if (is_array($value) && array_key_exists($segment, $value)) {
                $value = $value[$segment];
            } elseif (is_object($value) && property_exists($value, $segment)) {
                $value = $value->{$segment};
            } else {
                return false;
            }
        }

        return true;
    }
}
