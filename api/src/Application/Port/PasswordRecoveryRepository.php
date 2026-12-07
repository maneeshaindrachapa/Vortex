<?php
declare(strict_types=1);

namespace Vortex\Api\Application\Port;

interface PasswordRecoveryRepository
{
    public function findByEmail(string $email): ?array;

    public function findByEmailForUpdate(string $email): ?array;

    public function storeCode(string $email, string $codeHash, int $expirationOffsetSeconds = 900): void;

    public function delete(string $email): void;
}
