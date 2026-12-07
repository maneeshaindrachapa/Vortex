<?php
declare(strict_types=1);

require_once __DIR__ . '/DbConfig.php';

class Crud extends DbConfig
{
    public function getData(string $query, array $parameters = []): array
    {
        $statement = $this->connection->prepare($query);
        $statement->execute($parameters);

        return $statement->fetchAll();
    }

    public function execute(string $query, array $parameters = []): bool
    {
        $statement = $this->connection->prepare($query);
        $statement->execute($parameters);

        return true;
    }
}
