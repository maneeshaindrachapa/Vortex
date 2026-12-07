<?php
declare(strict_types=1);

namespace Vortex\Api\Application\Auth;

use DateTimeImmutable;
use DateTimeZone;
use Vortex\Api\Application\Port\TokenRepository as TokenRepositoryPort;
use Vortex\Api\Domain\Auth\AuthenticatedPrincipal;
use Vortex\Api\Domain\Auth\AuthorizationException;

final class TokenService
{
    public function __construct(private readonly TokenRepositoryPort $tokens)
    {
    }

    public function issue(string $username): string
    {
        $rawToken = rtrim(strtr(base64_encode(random_bytes(32)), '+/', '-_'), '=');
        $expiresAt = (new DateTimeImmutable('now', new DateTimeZone('UTC')))->modify('+12 hours');
        $this->tokens->create(hash('sha256', $rawToken), $username, $expiresAt);

        return $rawToken;
    }

    public function authenticate(string $rawToken): AuthenticatedPrincipal
    {
        if (preg_match('/^[A-Za-z0-9_-]{43}$/', $rawToken) !== 1) {
            throw AuthorizationException::unauthorized();
        }

        $principal = $this->tokens->findActivePrincipalByHash(hash('sha256', $rawToken));
        if ($principal === null || !$principal->accepted) {
            throw AuthorizationException::unauthorized();
        }

        return $principal;
    }

    public function revoke(string $rawToken): void
    {
        if (preg_match('/^[A-Za-z0-9_-]{43}$/', $rawToken) !== 1) {
            throw AuthorizationException::unauthorized();
        }

        $this->tokens->revoke(hash('sha256', $rawToken));
    }

    public function revokeForUser(string $username): void
    {
        $this->tokens->revokeForUser($username);
    }
}
