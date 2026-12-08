<?php

declare(strict_types=1);

namespace Vortex\Api\Application\Service;

use PDO;
use RuntimeException;

class FixtureSeeder
{
    public function __construct(private PDO $database)
    {
    }

    public function seedFromFixture(array $fixtureData): array
    {
        try {
            $usersCreated = 0;
            $ballotsCreated = 0;

            // Insert users
            if (isset($fixtureData['users']) && is_array($fixtureData['users'])) {
                $usersCreated = $this->seedUsers($fixtureData['users']);
            }

            // Insert ballots
            if (isset($fixtureData['ballots']) && is_array($fixtureData['ballots'])) {
                $ballotsCreated = $this->seedBallots($fixtureData['ballots']);
            }

            return [
                'status' => 'success',
                'message' => 'Fixture data seeded',
                'users_created' => $usersCreated,
                'ballots_created' => $ballotsCreated,
            ];
        } catch (\Exception $e) {
            return [
                'status' => 'error',
                'message' => 'Fixture seeding failed: ' . $e->getMessage(),
            ];
        }
    }

    private function seedUsers(array $users): int
    {
        $count = 0;
        $stmt = $this->database->prepare(
            'INSERT INTO users (id, username, password, role, department, active, created_at) 
             VALUES (:id, :username, :password, :role, :department, :active, :created_at)'
        );

        foreach ($users as $user) {
            $stmt->execute([
                ':id' => $user['id'] ?? null,
                ':username' => $user['username'] ?? '',
                ':password' => $user['password'] ?? password_hash('password', PASSWORD_BCRYPT),
                ':role' => $user['role'] ?? 'employee',
                ':department' => $user['department'] ?? 'General',
                ':active' => $user['active'] ?? 1,
                ':created_at' => $user['created_at'] ?? date('Y-m-d H:i:s'),
            ]);
            $count++;
        }

        return $count;
    }

    private function seedBallots(array $ballots): int
    {
        $count = 0;
        $stmt = $this->database->prepare(
            'INSERT INTO ballots (id, title, state, created_at, updated_at) 
             VALUES (:id, :title, :state, :created_at, :updated_at)'
        );

        foreach ($ballots as $ballot) {
            $stmt->execute([
                ':id' => $ballot['id'] ?? null,
                ':title' => $ballot['title'] ?? 'Test Ballot',
                ':state' => $ballot['state'] ?? 'active',
                ':created_at' => $ballot['created_at'] ?? date('Y-m-d H:i:s'),
                ':updated_at' => $ballot['updated_at'] ?? date('Y-m-d H:i:s'),
            ]);
            $count++;
        }

        return $count;
    }
}
