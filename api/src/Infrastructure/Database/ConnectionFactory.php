<?php
declare(strict_types=1);

namespace Vortex\Api\Infrastructure\Database;

use InvalidArgumentException;
use PDO;

final class ConnectionFactory
{
    public static function createFromEnvironment(): PDO
    {
        $host = self::requiredString('DB_HOST');
        $port = self::requiredString('DB_PORT');
        $database = self::requiredString('DB_NAME');
        $username = self::requiredString('DB_USER');
        $password = getenv('DB_PASSWORD');

        if ($password === false) {
            throw new InvalidArgumentException('DB_PASSWORD must be configured.');
        }
        if (!ctype_digit($port) || (int) $port < 1 || (int) $port > 65535) {
            throw new InvalidArgumentException('DB_PORT must be a valid TCP port.');
        }

        return new PDO(
            sprintf('mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4', $host, $port, $database),
            $username,
            $password,
            [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
            ]
        );
    }

    private static function requiredString(string $name): string
    {
        $value = getenv($name);
        if (!is_string($value) || $value === '') {
            throw new InvalidArgumentException(sprintf('%s must be configured.', $name));
        }

        return $value;
    }
}
