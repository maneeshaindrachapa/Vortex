<?php
declare(strict_types=1);

namespace Vortex\Api\Tests\Support;

use InvalidArgumentException;
use PDO;
use PHPUnit\Framework\TestCase;
use RuntimeException;

abstract class DatabaseTestCase extends TestCase
{
    protected PDO $database;

    public static function assertSafeConnectionConfig(array $config): void
    {
        if (($config['APP_ENV'] ?? null) !== 'test') {
            throw new InvalidArgumentException('Database tests require APP_ENV=test.');
        }

        $databaseName = $config['DB_NAME'] ?? null;
        if (!is_string($databaseName) || !str_ends_with($databaseName, '_test')) {
            throw new InvalidArgumentException('Database tests require a database name ending in _test.');
        }
    }

    public static function initializeTestDatabase(array $config): PDO
    {
        self::assertSafeConnectionConfig($config);

        $host = self::requiredString($config, 'DB_HOST');
        $port = self::requiredString($config, 'DB_PORT');
        $databaseName = self::requiredString($config, 'DB_NAME');
        $username = self::requiredString($config, 'DB_USER');
        $password = self::requiredString($config, 'DB_PASSWORD');

        if (!ctype_digit($port) || (int) $port < 1 || (int) $port > 65535) {
            throw new InvalidArgumentException('DB_PORT must be a valid TCP port.');
        }

        $database = new PDO(
            sprintf('mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4', $host, $port, $databaseName),
            $username,
            $password,
            [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
            ]
        );

        $schema = file_get_contents(__DIR__ . '/../fixtures/schema.sql');
        if ($schema === false) {
            throw new RuntimeException('Unable to read the test database schema.');
        }

        foreach (explode(';', $schema) as $statement) {
            $statement = trim($statement);
            if ($statement !== '') {
                $database->exec($statement);
            }
        }

        return $database;
    }

    protected function setUp(): void
    {
        parent::setUp();

        $config = [];
        foreach (['APP_ENV', 'DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER', 'DB_PASSWORD'] as $name) {
            $value = getenv($name);
            if ($value !== false) {
                $config[$name] = $value;
            }
        }

        $this->database = self::initializeTestDatabase($config);
    }

    private static function requiredString(array $config, string $key): string
    {
        $value = $config[$key] ?? null;
        if (!is_string($value) || ($key !== 'DB_PASSWORD' && $value === '')) {
            throw new InvalidArgumentException(sprintf('%s must be configured for database tests.', $key));
        }

        return $value;
    }
}
