<?php
declare(strict_types=1);

namespace Vortex\Api\Tests\Integration;

use Vortex\Api\Domain\Auth\AuthorizationException;
use Vortex\Api\Application\Auth\TokenService;
use Vortex\Api\Infrastructure\Persistence\TokenRepository;
use Vortex\Api\Infrastructure\Persistence\OrganizationRepository;
use Vortex\Api\Infrastructure\Persistence\UserRepository;
use Vortex\Api\Tests\Support\DatabaseTestCase;

final class TokenServiceTest extends DatabaseTestCase
{
    private TokenService $tokens;
    private int $organizationId;

    protected function setUp(): void
    {
        parent::setUp();

        $this->organizationId = (new OrganizationRepository($this->database))->create([
            'organizationRegNo' => 'ORG-TOKEN',
            'organizationName' => 'Token Organization',
            'organizationAddress' => '1 Main Street',
            'organizationAccepted' => 1,
        ]);
        (new UserRepository($this->database))->create([
            'username' => 'employee-1',
            'firstname' => 'Mila',
            'lastname' => 'User',
            'password' => password_hash('correct-password', PASSWORD_DEFAULT),
            'email' => 'employee@example.test',
            'type' => 1,
            'organizationID' => $this->organizationId,
            'accepted' => 1,
        ]);
        $this->tokens = new TokenService(new TokenRepository($this->database));
    }

    public function testIssueStoresOnlyHashAndReturnsUrlSafeToken(): void
    {
        $token = $this->tokens->issue('employee-1');

        self::assertMatchesRegularExpression('/^[A-Za-z0-9_-]{43}$/', $token);
        $statement = $this->database->query('SELECT tokenHash, username, expiresAt FROM api_token');
        $stored = $statement->fetch();
        self::assertSame(hash('sha256', $token), $stored['tokenHash']);
        self::assertSame('employee-1', $stored['username']);
        self::assertNotSame($token, $stored['tokenHash']);
        self::assertGreaterThan(
            time(),
            (new \DateTimeImmutable($stored['expiresAt'], new \DateTimeZone('UTC')))->getTimestamp()
        );
    }

    public function testAuthenticationUsesCurrentAccountRoleAndOrganization(): void
    {
        $token = $this->tokens->issue('employee-1');
        $otherOrganizationId = (new OrganizationRepository($this->database))->create([
            'organizationRegNo' => 'ORG-TOKEN-2',
            'organizationName' => 'Second Token Organization',
            'organizationAddress' => '2 Main Street',
            'organizationAccepted' => 1,
        ]);
        $statement = $this->database->prepare('UPDATE user SET type = 2, organizationID = ? WHERE username = ?');
        $statement->execute([$otherOrganizationId, 'employee-1']);

        $principal = $this->tokens->authenticate($token);

        self::assertSame('employee-1', $principal->username);
        self::assertSame(2, $principal->type);
        self::assertSame($otherOrganizationId, $principal->organizationId);
        self::assertTrue($principal->accepted);
    }

    public function testAuthenticationRejectsAccountAfterAcceptanceIsRevoked(): void
    {
        $token = $this->tokens->issue('employee-1');
        $this->database->exec('UPDATE user SET accepted = 0 WHERE username = "employee-1"');

        $this->expectException(AuthorizationException::class);
        $this->tokens->authenticate($token);
    }

    public function testAuthenticationRejectsTokenAfterOrganizationIsRejected(): void
    {
        $token = $this->tokens->issue('employee-1');
        $statement = $this->database->prepare(
            'UPDATE organization SET organizationAccepted = 0 WHERE organizationID = ?'
        );
        $statement->execute([$this->organizationId]);

        $this->expectException(AuthorizationException::class);
        $this->tokens->authenticate($token);
    }

    public function testAuthenticationRejectsExpiredAndRevokedTokens(): void
    {
        $expired = $this->tokens->issue('employee-1');
        $revoked = $this->tokens->issue('employee-1');
        $statement = $this->database->prepare(
            'UPDATE api_token SET expiresAt = UTC_TIMESTAMP() - INTERVAL 1 SECOND WHERE tokenHash = ?'
        );
        $statement->execute([hash('sha256', $expired)]);
        $this->tokens->revoke($revoked);

        foreach ([$expired, $revoked] as $token) {
            try {
                $this->tokens->authenticate($token);
                self::fail('Expired and revoked tokens must not authenticate.');
            } catch (AuthorizationException) {
                self::assertTrue(true);
            }
        }
    }
}
