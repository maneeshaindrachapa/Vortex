<?php

declare(strict_types=1);

namespace Vortex\Api\Application\Service;

use PDO;
use RuntimeException;

class TestDatabaseService
{
    public function __construct(private PDO $database)
    {
    }

    public function resetDatabase(): array
    {
        try {
            $this->database->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

            // Disable foreign key checks
            $this->database->exec('SET FOREIGN_KEY_CHECKS=0');

            // List of tables to drop
            $tables = [
                'votes',
                'password_recovery',
                'api_tokens',
                'ballot_voters',
                'ballots',
                'users',
                'organizations',
            ];

            // Drop existing tables
            foreach ($tables as $table) {
                $this->database->exec("DROP TABLE IF EXISTS `{$table}`");
            }

            // Re-enable foreign key checks
            $this->database->exec('SET FOREIGN_KEY_CHECKS=1');

            // Load and execute schema
            $schemaPath = dirname(__DIR__, 3) . '/db/schema.sql';
            if (!file_exists($schemaPath)) {
                throw new RuntimeException("Schema file not found: {$schemaPath}");
            }

            $schema = file_get_contents($schemaPath);
            if ($schema === false) {
                throw new RuntimeException("Failed to read schema file");
            }

            // Execute schema statements
            $statements = array_filter(array_map('trim', explode(';', $schema)));
            foreach ($statements as $statement) {
                if (!empty($statement)) {
                    $this->database->exec($statement);
                }
            }

            return [
                'status' => 'success',
                'message' => 'Database reset complete',
                'tables_cleared' => count($tables),
            ];
        } catch (\Exception $e) {
            return [
                'status' => 'error',
                'message' => 'Database reset failed: ' . $e->getMessage(),
            ];
        }
    }

    public function clearVotes(): array
    {
        try {
            $stmt = $this->database->prepare('DELETE FROM votes WHERE 1=1');
            $stmt->execute();
            $count = $stmt->rowCount();

            return [
                'status' => 'success',
                'message' => 'Votes cleared',
                'votes_deleted' => $count,
            ];
        } catch (\Exception $e) {
            return [
                'status' => 'error',
                'message' => 'Failed to clear votes: ' . $e->getMessage(),
            ];
        }
    }

    public function deleteBallots(): array
    {
        try {
            // First delete votes (cascade)
            $this->database->prepare('DELETE FROM votes WHERE 1=1')->execute();

            // Then delete ballot_voters
            $this->database->prepare('DELETE FROM ballot_voters WHERE 1=1')->execute();

            // Finally delete ballots
            $stmt = $this->database->prepare('DELETE FROM ballots WHERE 1=1');
            $stmt->execute();
            $count = $stmt->rowCount();

            return [
                'status' => 'success',
                'message' => 'Ballots deleted',
                'ballots_deleted' => $count,
            ];
        } catch (\Exception $e) {
            return [
                'status' => 'error',
                'message' => 'Failed to delete ballots: ' . $e->getMessage(),
            ];
        }
    }
}
