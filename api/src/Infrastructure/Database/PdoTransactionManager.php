<?php
declare(strict_types=1);

namespace Vortex\Api\Infrastructure\Database;

use PDO;
use Throwable;
use Vortex\Api\Application\Port\TransactionManager;

final class PdoTransactionManager implements TransactionManager
{
    public function __construct(private readonly PDO $database)
    {
    }

    public function run(callable $operation): mixed
    {
        $this->database->beginTransaction();
        try {
            $result = $operation();
            $this->database->commit();

            return $result;
        } catch (Throwable $exception) {
            if ($this->database->inTransaction()) {
                $this->database->rollBack();
            }

            throw $exception;
        }
    }
}
