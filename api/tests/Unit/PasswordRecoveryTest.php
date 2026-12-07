<?php
declare(strict_types=1);

namespace Vortex\Api\Tests\Unit;

use RuntimeException;
use Vortex\Api\Domain\Auth\AuthenticatedPrincipal;
use Vortex\Api\Infrastructure\Database\PdoTransactionManager;
use Vortex\Api\Application\Service\PasswordRecoveryService;
use Vortex\Api\Application\Port\MailTransport;
use Vortex\Api\Infrastructure\Persistence\PasswordRecoveryRepository;
use Vortex\Api\Infrastructure\Persistence\UserRepository;
use Vortex\Api\Tests\Support\DatabaseTestCase;

final class PasswordRecoveryTest extends DatabaseTestCase
{
    private UserRepository $users;
    private PasswordRecoveryRepository $recoveries;
    private PasswordRecoveryService $service;
    private object $mail;

    protected function setUp(): void
    {
        parent::setUp();

        $this->users = new UserRepository($this->database);
        $this->recoveries = new PasswordRecoveryRepository($this->database);
        $this->mail = new class implements MailTransport {
            public array $messages = [];

            public function send(string $to, string $subject, string $body): void
            {
                $this->messages[] = compact('to', 'subject', 'body');
            }
        };
        $this->service = new PasswordRecoveryService(
            new PdoTransactionManager($this->database),
            $this->users,
            $this->recoveries,
            $this->mail
        );
        $this->users->create([
            'username' => 'recovery-user',
            'firstname' => 'Mila',
            'lastname' => 'User',
            'password' => password_hash('old-password', PASSWORD_DEFAULT),
            'email' => 'recovery@example.test',
            'type' => 1,
            'organizationID' => null,
            'accepted' => 1,
        ]);
    }

    public function testRecoveryCodeIsHashedAndCanBeUsedOnlyOnceToResetPassword(): void
    {
        self::assertTrue($this->service->requestReset('recovery@example.test'));
        self::assertCount(1, $this->mail->messages);
        self::assertSame('recovery@example.test', $this->mail->messages[0]['to']);
        self::assertSame('0', $this->service->verifyCode('recovery@example.test', $this->codeFromMessage()));

        $storedCode = $this->database->query('SELECT randomCode FROM forgetpassword')->fetchColumn();
        self::assertNotSame($this->codeFromMessage(), $storedCode);
        self::assertTrue($this->service->completeReset(
            'recovery@example.test',
            $this->codeFromMessage(),
            'new-password'
        ));

        $user = $this->users->findByUsername('recovery-user');
        self::assertNotFalse(password_verify('new-password', $user['password']));
        self::assertSame(0, (int) $this->database->query('SELECT COUNT(*) FROM forgetpassword')->fetchColumn());
        self::assertFalse($this->service->completeReset(
            'recovery@example.test',
            $this->codeFromMessage(),
            'another-password'
        ));
    }

    public function testMissingInvalidAndExpiredRecoveryCodesAreRejected(): void
    {
        self::assertSame('2', $this->service->verifyCode('missing@example.test', '123456'));
        self::assertTrue($this->service->requestReset('recovery@example.test'));
        self::assertSame('2', $this->service->verifyCode('recovery@example.test', '000000'));
        self::assertFalse($this->service->completeReset(
            'recovery@example.test',
            '000000',
            'another-password'
        ));

        $this->recoveries->storeCode('recovery@example.test', hash('sha256', '123456'), -20);
        self::assertSame('1', $this->service->verifyCode('recovery@example.test', '123456'));
        self::assertFalse($this->service->completeReset(
            'recovery@example.test',
            '123456',
            'another-password'
        ));
        self::assertNotFalse(password_verify(
            'old-password',
            $this->users->findByUsername('recovery-user')['password']
        ));
    }

    public function testUnknownEmailDoesNotSendMailOrRevealWhetherAnAccountExists(): void
    {
        self::assertTrue($this->service->requestReset('unknown@example.test'));
        self::assertSame([], $this->mail->messages);
    }

    public function testAuthenticatedPasswordChangeChecksCurrentPasswordAndStoresPasswordHash(): void
    {
        $actor = new AuthenticatedPrincipal('recovery-user', 1, null, true);

        self::assertFalse($this->service->changeAuthenticatedPassword(
            $actor,
            'wrong-current-password',
            'updated-password'
        ));
        self::assertTrue($this->service->changeAuthenticatedPassword(
            $actor,
            'old-password',
            'updated-password'
        ));

        $user = $this->users->findByUsername('recovery-user');
        self::assertNotFalse(password_verify('updated-password', $user['password']));
    }

    public function testMailFailureRollsBackThePendingRecoveryCode(): void
    {
        $failingMail = new class implements MailTransport {
            public function send(string $to, string $subject, string $body): void
            {
                throw new RuntimeException('Mail delivery failed.');
            }
        };
        $service = new PasswordRecoveryService(
            new PdoTransactionManager($this->database),
            $this->users,
            $this->recoveries,
            $failingMail
        );

        try {
            $service->requestReset('recovery@example.test');
            self::fail('A failed mail delivery must be reported.');
        } catch (RuntimeException $exception) {
            self::assertSame('Mail delivery failed.', $exception->getMessage());
        }

        self::assertSame(0, (int) $this->database->query('SELECT COUNT(*) FROM forgetpassword')->fetchColumn());
    }

    private function codeFromMessage(): string
    {
        self::assertMatchesRegularExpression('/\b\d{6}\b/', $this->mail->messages[0]['body']);
        preg_match('/\b(\d{6})\b/', $this->mail->messages[0]['body'], $matches);

        return $matches[1];
    }
}
