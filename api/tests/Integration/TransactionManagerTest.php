<?php
declare(strict_types=1);

namespace Vortex\Api\Tests\Integration;

use RuntimeException;
use Vortex\Api\Infrastructure\Database\PdoTransactionManager;
use Vortex\Api\Tests\Support\DatabaseTestCase;

final class TransactionManagerTest extends DatabaseTestCase
{
    public function testRunCommitsAndReturnsCallbackValue(): void
    {
        $manager = new PdoTransactionManager($this->database);

        $result = $manager->run(function (): string {
            $statement = $this->database->prepare(
                'INSERT INTO user (username, firstname, lastname, password, email, type, organizationID, accepted)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
            );
            $statement->execute(['transaction-commit', 'Mila', 'User', 'hash', 'commit@example.test', 1, null, 1]);

            return 'committed';
        });

        self::assertSame('committed', $result);
        self::assertSame(
            1,
            (int) $this->database->query(
                "SELECT COUNT(*) FROM user WHERE username = 'transaction-commit'"
            )->fetchColumn()
        );
    }

    public function testRunRollsBackAndRethrowsCallbackException(): void
    {
        $manager = new PdoTransactionManager($this->database);
        $exception = new RuntimeException('Transaction callback failed.');

        try {
            $manager->run(function () use ($exception): void {
                $statement = $this->database->prepare(
                    'INSERT INTO user (username, firstname, lastname, password, email, type, organizationID, accepted)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
                );
                $statement->execute(['transaction-rollback', 'Mila', 'User', 'hash', 'rollback@example.test', 1, null, 1]);

                throw $exception;
            });
            self::fail('The callback exception must be rethrown.');
        } catch (RuntimeException $caught) {
            self::assertSame($exception, $caught);
        }

        self::assertSame(
            0,
            (int) $this->database->query(
                "SELECT COUNT(*) FROM user WHERE username = 'transaction-rollback'"
            )->fetchColumn()
        );
    }
}
