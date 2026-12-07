<?php
declare(strict_types=1);

namespace Vortex\Api\Tests\Integration;

use Throwable;
use Vortex\Api\Tests\Support\DatabaseTestCase;

require_once dirname(__DIR__, 2) . '/Crud.php';

final class CrudTest extends DatabaseTestCase
{
    public function testGetDataBindsValuesAndDoesNotBroadenMatches(): void
    {
        $username = "quote' OR '1'='1";
        $this->database->prepare(
            'INSERT INTO user (username, firstname, lastname, password, email, type, accepted)
             VALUES (?, ?, ?, ?, ?, ?, ?)'
        )->execute([$username, 'Test', 'User', 'hash', 'quote@example.test', 1, 1]);
        $this->database->prepare(
            'INSERT INTO user (username, firstname, lastname, password, email, type, accepted)
             VALUES (?, ?, ?, ?, ?, ?, ?)'
        )->execute(['ordinary-user', 'Other', 'User', 'hash', 'ordinary@example.test', 1, 1]);

        try {
            $crud = new \Crud();
            $matched = $crud->getData('SELECT username FROM user WHERE username = ?', [$username]);
            $injected = $crud->getData('SELECT username FROM user WHERE username = ?', ["' OR 1=1 --"]);
        } catch (Throwable $exception) {
            self::fail('Crud must execute placeholder queries with bound values: ' . $exception->getMessage());
        }

        self::assertSame([$username], array_column($matched, 'username'));
        self::assertSame([], $injected);
    }

    public function testExecuteBindsMutationValues(): void
    {
        $username = "insert' OR 1=1 --";

        try {
            $crud = new \Crud();
            $result = $crud->execute(
                'INSERT INTO user (username, firstname, lastname, password, email, type, accepted)
                 VALUES (?, ?, ?, ?, ?, ?, ?)',
                [$username, 'Test', 'User', 'hash', 'insert@example.test', 1, 1]
            );
        } catch (Throwable $exception) {
            self::fail('Crud must execute mutations with bound values: ' . $exception->getMessage());
        }

        self::assertTrue($result);
        $statement = $this->database->prepare('SELECT COUNT(*) FROM user WHERE username = ?');
        $statement->execute([$username]);
        self::assertSame(1, (int) $statement->fetchColumn());
    }

    public function testExecuteSupportsExistingTransactionStatements(): void
    {
        $crud = new \Crud();

        self::assertTrue($crud->execute('START TRANSACTION'));
        self::assertTrue($crud->execute('COMMIT'));
    }
}
