<?php
declare(strict_types=1);

namespace Vortex\Api\Application\Port;

interface TransactionManager
{
    public function run(callable $operation): mixed;
}
