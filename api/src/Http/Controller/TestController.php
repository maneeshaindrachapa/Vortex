<?php
declare(strict_types=1);

namespace Vortex\Api\Http\Controller;

use PDO;
use RuntimeException;
use Vortex\Api\Application\Service\TestDatabaseService;
use Vortex\Api\Application\Service\FixtureSeeder;

/**
 * Test Controller - Provides test/debug endpoints for E2E testing
 * 
 * SECURITY: These endpoints are ONLY available when APP_ENV=test
 * They allow database reset, seeding, and manipulation for test automation.
 * They are completely disabled in production.
 */
final class TestController
{
    private TestDatabaseService $databaseService;
    private FixtureSeeder $fixtureSeeder;

    public function __construct(private PDO $database)
    {
        $this->databaseService = new TestDatabaseService($database);
        $this->fixtureSeeder = new FixtureSeeder($database);
    }

    /**
     * Guard: Verify APP_ENV is set to 'test'
     * Throws if not in test environment
     */
    private function guardTestEnvironment(): void
    {
        $appEnv = getenv('APP_ENV');
        if ($appEnv !== 'test') {
            throw new RuntimeException(
                'Test endpoints are only available in test environment. ' .
                'Current APP_ENV: ' . ($appEnv ?: 'not set')
            );
        }
    }

    /**
     * Health Check Endpoint
     * Returns 200 OK if database is connected and test environment is active
     */
    public function health(): array
    {
        $this->guardTestEnvironment();

        return [
            'status' => 'ok',
            'database' => 'connected',
            'environment' => 'test',
            'timestamp' => date('Y-m-d H:i:s'),
        ];
    }

    /**
     * Reset Database Endpoint
     * Clears all tables and recreates schema
     */
    public function resetDatabase(): array
    {
        try {
            $this->guardTestEnvironment();
            return $this->databaseService->resetDatabase();
        } catch (\Exception $e) {
            return [
                'status' => 'error',
                'message' => $e->getMessage(),
            ];
        }
    }

    /**
     * Seed Database Endpoint
     * Loads fixture data into database
     */
    public function seedDatabase(): array
    {
        try {
            $this->guardTestEnvironment();
            $body = json_decode(file_get_contents('php://input'), true) ?? [];
            return $this->fixtureSeeder->seedFromFixture($body);
        } catch (\Exception $e) {
            return [
                'status' => 'error',
                'message' => $e->getMessage(),
            ];
        }
    }

    /**
     * Clear Votes Endpoint
     * Deletes all votes while preserving users and ballots
     */
    public function clearVotes(): array
    {
        try {
            $this->guardTestEnvironment();
            return $this->databaseService->clearVotes();
        } catch (\Exception $e) {
            return [
                'status' => 'error',
                'message' => $e->getMessage(),
            ];
        }
    }

    /**
     * Delete Ballots Endpoint
     * Deletes all ballots and associated votes
     */
    public function deleteBallots(): array
    {
        try {
            $this->guardTestEnvironment();
            return $this->databaseService->deleteBallots();
        } catch (\Exception $e) {
            return [
                'status' => 'error',
                'message' => $e->getMessage(),
            ];
        }
    }
}
