<?php
declare(strict_types=1);

namespace Vortex\Api\Application\Port;

interface UserRepository
{
    public function create(array $user): void;

    public function findByUsername(string $username): ?array;

    public function findByEmail(string $email): ?array;

    public function updatePasswordHash(string $username, string $hash): void;

    public function emailUsedByAnotherUser(string $email, string $username): bool;

    public function updateProfile(string $username, array $details): void;

    public function setAccepted(string $username, bool $accepted): void;

    public function listPendingByOrganization(int $organizationId): array;

    public function countPendingByOrganization(int $organizationId): int;

    public function listUsernamesByOrganization(int $organizationId): array;

    public function acceptPendingByOrganization(int $organizationId): void;
}
