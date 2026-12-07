<?php
declare(strict_types=1);

namespace Vortex\Api\Application\Service;

use Vortex\Api\Application\Port\MailTransport;
use Vortex\Api\Application\Port\PasswordRecoveryRepository;
use Vortex\Api\Application\Port\TransactionManager;
use Vortex\Api\Application\Port\UserRepository;
use Vortex\Api\Domain\Auth\AuthenticatedPrincipal;

final class PasswordRecoveryService
{
    public function __construct(
        private readonly TransactionManager $transactions,
        private readonly UserRepository $users,
        private readonly PasswordRecoveryRepository $recoveries,
        private readonly MailTransport $mail
    ) {
    }

    public function requestReset(string $email): bool
    {
        $user = $this->users->findByEmail($email);
        if ($user === null) {
            return true;
        }

        $code = (string) random_int(100000, 999999);
        $this->transactions->run(function () use ($email, $code): void {
            $this->recoveries->storeCode($email, hash('sha256', $code));
            $this->mail->send(
                $email,
                'Vortex password reset',
                "Your password reset code is {$code}. It expires in 15 minutes."
            );
        });

        return true;
    }

    public function verifyCode(string $email, string $code): string
    {
        $recovery = $this->recoveries->findByEmail($email);
        if ($recovery === null || preg_match('/^\d{6}$/D', $code) !== 1) {
            return '2';
        }
        if ((bool) $recovery['expired']) {
            return '1';
        }

        return $this->matchesCode((string) $recovery['randomCode'], $code) ? '0' : '2';
    }

    public function completeReset(string $email, string $code, string $newPassword): bool
    {
        if (strlen($newPassword) < 8 || preg_match('/^\d{6}$/D', $code) !== 1) {
            return false;
        }

        return $this->transactions->run(function () use ($email, $code, $newPassword): bool {
            $recovery = $this->recoveries->findByEmailForUpdate($email);
            if (
                $recovery === null
                || (bool) $recovery['expired']
                || !$this->matchesCode((string) $recovery['randomCode'], $code)
            ) {
                return false;
            }

            $user = $this->users->findByEmail($email);
            if ($user === null) {
                return false;
            }

            $this->users->updatePasswordHash(
                (string) $user['username'],
                password_hash($newPassword, PASSWORD_DEFAULT)
            );
            $this->recoveries->delete($email);

            return true;
        });
    }

    public function changeAuthenticatedPassword(
        AuthenticatedPrincipal $actor,
        string $currentPassword,
        string $newPassword
    ): bool {
        if (strlen($newPassword) < 8) {
            return false;
        }

        $user = $this->users->findByUsername($actor->username);
        if ($user === null) {
            return false;
        }

        $storedPassword = (string) $user['password'];
        $validCurrentPassword = hash_equals(md5($currentPassword), $storedPassword)
            || password_verify($currentPassword, $storedPassword);
        if (!$validCurrentPassword) {
            return false;
        }

        $this->users->updatePasswordHash(
            $actor->username,
            password_hash($newPassword, PASSWORD_DEFAULT)
        );

        return true;
    }

    private function matchesCode(string $storedCode, string $code): bool
    {
        return hash_equals($storedCode, hash('sha256', $code))
            || hash_equals($storedCode, $code);
    }
}
