<?php
declare(strict_types=1);

namespace Vortex\Api\Application\Port;

use DateTimeImmutable;
use Vortex\Api\Domain\Auth\AuthenticatedPrincipal;

interface TokenRepository
{
    public function create(string $hash, string $username, DateTimeImmutable $expiresAt): void;

    public function findActivePrincipalByHash(string $hash): ?AuthenticatedPrincipal;

    public function revoke(string $hash): void;

    public function revokeForUser(string $username): void;
}
