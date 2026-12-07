<?php
declare(strict_types=1);

namespace Vortex\Api\Infrastructure\Persistence;

use PDO;
use Vortex\Api\Application\Port\PasswordRecoveryRepository as PasswordRecoveryRepositoryPort;

final class PasswordRecoveryRepository implements PasswordRecoveryRepositoryPort
{
    public function __construct(private readonly PDO $database)
    {
    }

    public function findByEmail(string $email): ?array
    {
        $statement = $this->database->prepare(
            'SELECT randomCode, expirationTime, expirationTime <= UTC_TIMESTAMP() AS expired
             FROM forgetpassword WHERE email = :email'
        );
        $statement->execute(['email' => $email]);
        $recovery = $statement->fetch();

        return $recovery === false ? null : $recovery;
    }

    public function findByEmailForUpdate(string $email): ?array
    {
        $statement = $this->database->prepare(
            'SELECT randomCode, expirationTime, expirationTime <= UTC_TIMESTAMP() AS expired
             FROM forgetpassword WHERE email = :email FOR UPDATE'
        );
        $statement->execute(['email' => $email]);
        $recovery = $statement->fetch();

        return $recovery === false ? null : $recovery;
    }

    public function storeCode(string $email, string $codeHash, int $expirationOffsetSeconds = 900): void
    {
        $statement = $this->database->prepare(
            'INSERT INTO forgetpassword (email, randomCode, addedTime, expirationTime)
             VALUES (:email, :codeHash, UTC_TIMESTAMP(), TIMESTAMPADD(SECOND, :offsetSeconds, UTC_TIMESTAMP()))
             ON DUPLICATE KEY UPDATE
                randomCode = VALUES(randomCode),
                addedTime = VALUES(addedTime),
                expirationTime = VALUES(expirationTime)'
        );
        $statement->execute([
            'email' => $email,
            'codeHash' => $codeHash,
            'offsetSeconds' => $expirationOffsetSeconds,
        ]);
    }

    public function delete(string $email): void
    {
        $statement = $this->database->prepare('DELETE FROM forgetpassword WHERE email = :email');
        $statement->execute(['email' => $email]);
    }
}
