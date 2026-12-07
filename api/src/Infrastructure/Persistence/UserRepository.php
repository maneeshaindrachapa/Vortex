<?php
declare(strict_types=1);

namespace Vortex\Api\Infrastructure\Persistence;

use PDO;
use Vortex\Api\Application\Port\UserRepository as UserRepositoryPort;

final class UserRepository implements UserRepositoryPort
{
    public function __construct(private readonly PDO $database)
    {
    }

    public function create(array $user): void
    {
        $statement = $this->database->prepare(
            'INSERT INTO user (username, firstname, lastname, password, email, type, organizationID, accepted)
             VALUES (:username, :firstname, :lastname, :password, :email, :type, :organizationID, :accepted)'
        );
        $statement->execute([
            'username' => $user['username'],
            'firstname' => $user['firstname'],
            'lastname' => $user['lastname'],
            'password' => $user['password'],
            'email' => $user['email'],
            'type' => $user['type'],
            'organizationID' => $user['organizationID'],
            'accepted' => $user['accepted'],
        ]);
    }

    public function findByUsername(string $username): ?array
    {
        $statement = $this->database->prepare('SELECT * FROM user WHERE username = :username');
        $statement->execute(['username' => $username]);
        $user = $statement->fetch();

        return $user === false ? null : $user;
    }

    public function findByEmail(string $email): ?array
    {
        $statement = $this->database->prepare('SELECT * FROM user WHERE email = :email');
        $statement->execute(['email' => $email]);
        $user = $statement->fetch();

        return $user === false ? null : $user;
    }

    public function updatePasswordHash(string $username, string $hash): void
    {
        $statement = $this->database->prepare('UPDATE user SET password = :password WHERE username = :username');
        $statement->execute(['password' => $hash, 'username' => $username]);
    }

    public function emailUsedByAnotherUser(string $email, string $username): bool
    {
        $statement = $this->database->prepare(
            'SELECT COUNT(*) FROM user WHERE email = :email AND username <> :username'
        );
        $statement->execute(['email' => $email, 'username' => $username]);

        return (int) $statement->fetchColumn() > 0;
    }

    public function updateProfile(string $username, array $details): void
    {
        $statement = $this->database->prepare(
            'UPDATE user SET firstname = :firstname, lastname = :lastname, email = :email
             WHERE username = :username'
        );
        $statement->execute([
            'firstname' => $details['firstname'],
            'lastname' => $details['lastname'],
            'email' => $details['email'],
            'username' => $username,
        ]);
    }

    public function setAccepted(string $username, bool $accepted): void
    {
        $statement = $this->database->prepare('UPDATE user SET accepted = :accepted WHERE username = :username');
        $statement->execute(['accepted' => (int) $accepted, 'username' => $username]);
    }

    public function listPendingByOrganization(int $organizationId): array
    {
        $statement = $this->database->prepare(
            'SELECT username, firstname, lastname, email, organizationID
             FROM user WHERE organizationID = :organizationID AND accepted = 0
             ORDER BY username'
        );
        $statement->execute(['organizationID' => $organizationId]);

        return $statement->fetchAll();
    }

    public function countPendingByOrganization(int $organizationId): int
    {
        $statement = $this->database->prepare(
            'SELECT COUNT(*) FROM user WHERE organizationID = :organizationID AND accepted = 0'
        );
        $statement->execute(['organizationID' => $organizationId]);

        return (int) $statement->fetchColumn();
    }

    public function listUsernamesByOrganization(int $organizationId): array
    {
        $statement = $this->database->prepare('SELECT username FROM user WHERE organizationID = :organizationID');
        $statement->execute(['organizationID' => $organizationId]);

        return array_column($statement->fetchAll(), 'username');
    }

    public function acceptPendingByOrganization(int $organizationId): void
    {
        $statement = $this->database->prepare(
            'UPDATE user SET accepted = 1 WHERE organizationID = :organizationID AND accepted = 0'
        );
        $statement->execute(['organizationID' => $organizationId]);
    }
}
