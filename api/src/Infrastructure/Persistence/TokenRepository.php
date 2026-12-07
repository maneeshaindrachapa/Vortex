<?php
declare(strict_types=1);

namespace Vortex\Api\Infrastructure\Persistence;

use DateTimeImmutable;
use DateTimeZone;
use PDO;
use Vortex\Api\Domain\Auth\AuthenticatedPrincipal;

final class TokenRepository implements \Vortex\Api\Application\Port\TokenRepository
{
    public function __construct(private readonly PDO $database)
    {
    }

    public function create(string $hash, string $username, DateTimeImmutable $expiresAt): void
    {
        $statement = $this->database->prepare(
            'INSERT INTO api_token (tokenHash, username, createdAt, expiresAt)
             VALUES (:tokenHash, :username, UTC_TIMESTAMP(), :expiresAt)'
        );
        $statement->execute([
            'tokenHash' => $hash,
            'username' => $username,
            'expiresAt' => $expiresAt->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s'),
        ]);
    }

    public function findActivePrincipalByHash(string $hash): ?AuthenticatedPrincipal
    {
        $statement = $this->database->prepare(
            'SELECT user.username, user.type, user.organizationID,
                    CASE
                        WHEN user.accepted = 1
                         AND (user.organizationID IS NULL OR organization.organizationAccepted = 1)
                        THEN 1 ELSE 0
                    END AS accepted
             FROM api_token
             INNER JOIN user ON user.username = api_token.username
             LEFT JOIN organization ON organization.organizationID = user.organizationID
             WHERE api_token.tokenHash = :tokenHash
               AND api_token.revokedAt IS NULL
               AND api_token.expiresAt > UTC_TIMESTAMP()'
        );
        $statement->execute(['tokenHash' => $hash]);
        $principal = $statement->fetch();
        if ($principal === false) {
            return null;
        }

        return new AuthenticatedPrincipal(
            $principal['username'],
            (int) $principal['type'],
            $principal['organizationID'] === null ? null : (int) $principal['organizationID'],
            (bool) $principal['accepted']
        );
    }

    public function revoke(string $hash): void
    {
        $statement = $this->database->prepare(
            'UPDATE api_token SET revokedAt = UTC_TIMESTAMP()
             WHERE tokenHash = :tokenHash AND revokedAt IS NULL'
        );
        $statement->execute(['tokenHash' => $hash]);
    }

    public function revokeForUser(string $username): void
    {
        $statement = $this->database->prepare(
            'UPDATE api_token SET revokedAt = UTC_TIMESTAMP()
             WHERE username = :username AND revokedAt IS NULL'
        );
        $statement->execute(['username' => $username]);
    }
}
