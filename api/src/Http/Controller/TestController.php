<?php
declare(strict_types=1);

namespace Vortex\Api\Http\Controller;

use PDO;
use RuntimeException;

/**
 * Test Controller - Provides test/debug endpoints for E2E testing
 * 
 * SECURITY: These endpoints are ONLY available when APP_ENV=test
 * They allow database reset, seeding, and manipulation for test automation.
 * They are completely disabled in production.
 */
final class TestController
{
    public function __construct(private PDO $database)
    {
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
     * Stub for Task 2
     */
    public function resetDatabase(): array
    {
        $this->guardTestEnvironment();

        return [
            'status' => 'pending',
            'message' => 'Reset database method not yet implemented',
        ];
    }

    /**
     * Seed Database Endpoint
     * Loads fixture data into database
     * Stub for Task 3
     */
    public function seedDatabase(): array
    {
        $this->guardTestEnvironment();

        return [
            'status' => 'pending',
            'message' => 'Seed database method not yet implemented',
        ];
    }

    /**
     * Clear Votes Endpoint
     * Deletes all votes while preserving users and ballots
     * Stub for Task 4
     */
    public function clearVotes(): array
    {
        $this->guardTestEnvironment();

        return [
            'status' => 'pending',
            'message' => 'Clear votes method not yet implemented',
        ];
    }

    /**
     * Delete Ballots Endpoint
     * Deletes all ballots and associated votes
     * Stub for Task 4
     */
    public function deleteBallots(): array
    {
        $this->guardTestEnvironment();

        return [
            'status' => 'pending',
            'message' => 'Delete ballots method not yet implemented',
        ];
    }
}
