<?php
declare(strict_types=1);

use Vortex\Api\Database\ConnectionFactory;

class DbConfig
{
    protected \PDO $connection;

    public function __construct()
    {
        $this->connection = ConnectionFactory::createFromEnvironment();
    }
}
