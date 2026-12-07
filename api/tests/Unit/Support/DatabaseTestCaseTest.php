<?php
declare(strict_types=1);

namespace Vortex\Api\Tests\Unit\Support;

use InvalidArgumentException;
use PHPUnit\Framework\TestCase;
use Vortex\Api\Tests\Support\DatabaseTestCase;

final class DatabaseTestCaseTest extends TestCase
{
    public function testRejectsProductionDatabaseBeforeConnection(): void
    {
        $this->assertDatabaseTestCaseIsAvailable();

        $this->expectException(InvalidArgumentException::class);

        DatabaseTestCase::initializeTestDatabase([
            'APP_ENV' => 'test',
            'DB_HOST' => 'unreachable',
            'DB_NAME' => 'vortex',
        ]);
    }

    public function testRequiresTestEnvironmentMarker(): void
    {
        $this->assertDatabaseTestCaseIsAvailable();

        foreach ([
            [
                'DB_HOST' => 'unreachable',
                'DB_NAME' => 'vortex_test',
            ],
            [
                'APP_ENV' => 'production',
                'DB_HOST' => 'unreachable',
                'DB_NAME' => 'vortex_test',
            ],
        ] as $config) {
            try {
                DatabaseTestCase::initializeTestDatabase($config);
            } catch (InvalidArgumentException) {
                continue;
            }

            self::fail('Database initialization must reject missing or non-test APP_ENV values.');
        }
    }

    public function testInitializesDisposableDatabaseAndSchema(): void
    {
        $this->assertDatabaseTestCaseIsAvailable();

        $config = [];
        foreach (['APP_ENV', 'DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER', 'DB_PASSWORD'] as $name) {
            $value = getenv($name);
            if ($value !== false) {
                $config[$name] = $value;
            }
        }

        $database = DatabaseTestCase::initializeTestDatabase($config);

        self::assertSame('vortex_test', $database->query('SELECT DATABASE()')->fetchColumn());
        self::assertSame(0, (int) $database->query('SELECT COUNT(*) FROM user')->fetchColumn());
    }

    private function assertDatabaseTestCaseIsAvailable(): void
    {
        self::assertTrue(
            class_exists(DatabaseTestCase::class),
            'The test database guard has not been implemented.'
        );
        self::assertTrue(
            method_exists(DatabaseTestCase::class, 'initializeTestDatabase'),
            'The test database initializer has not been implemented.'
        );
    }
}
