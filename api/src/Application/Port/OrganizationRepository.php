<?php
declare(strict_types=1);

namespace Vortex\Api\Application\Port;

interface OrganizationRepository
{
    public function create(array $organization): int;

    public function findByRegistrationNumber(string $registrationNumber): ?array;

    public function findById(int $organizationId): ?array;

    public function listAccepted(): array;

    public function listPending(): array;

    public function markAccepted(int $organizationId): void;
}
