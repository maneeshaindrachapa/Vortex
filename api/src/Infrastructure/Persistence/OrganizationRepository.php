<?php
declare(strict_types=1);

namespace Vortex\Api\Infrastructure\Persistence;

use PDO;
use Vortex\Api\Application\Port\OrganizationRepository as OrganizationRepositoryPort;

final class OrganizationRepository implements OrganizationRepositoryPort
{
    public function __construct(private readonly PDO $database)
    {
    }

    public function create(array $organization): int
    {
        $statement = $this->database->prepare(
            'INSERT INTO organization (organizationRegNo, organizationName, organizationAddress, organizationAccepted)
             VALUES (:registrationNumber, :name, :address, :accepted)'
        );
        $statement->execute([
            'registrationNumber' => $organization['organizationRegNo'],
            'name' => $organization['organizationName'],
            'address' => $organization['organizationAddress'],
            'accepted' => $organization['organizationAccepted'],
        ]);

        return (int) $this->database->lastInsertId();
    }

    public function findByRegistrationNumber(string $registrationNumber): ?array
    {
        $statement = $this->database->prepare(
            'SELECT * FROM organization WHERE organizationRegNo = :registrationNumber'
        );
        $statement->execute(['registrationNumber' => $registrationNumber]);
        $organization = $statement->fetch();

        return $organization === false ? null : $organization;
    }

    public function findById(int $organizationId): ?array
    {
        $statement = $this->database->prepare('SELECT * FROM organization WHERE organizationID = :organizationID');
        $statement->execute(['organizationID' => $organizationId]);
        $organization = $statement->fetch();

        return $organization === false ? null : $organization;
    }

    public function listAccepted(): array
    {
        return $this->database->query(
            'SELECT * FROM organization WHERE organizationAccepted = 1 ORDER BY organizationID'
        )->fetchAll();
    }

    public function listPending(): array
    {
        return $this->database->query(
            'SELECT * FROM organization WHERE organizationAccepted = 0 ORDER BY organizationID'
        )->fetchAll();
    }

    public function markAccepted(int $organizationId): void
    {
        $statement = $this->database->prepare(
            'UPDATE organization SET organizationAccepted = 1 WHERE organizationID = :organizationID'
        );
        $statement->execute(['organizationID' => $organizationId]);
    }
}
