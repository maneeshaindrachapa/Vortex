<?php
declare(strict_types=1);

namespace Vortex\Api\Tests\Integration;

use Vortex\Api\Domain\Validation;
use Vortex\Api\Infrastructure\Database\PdoTransactionManager;
use Vortex\Api\Infrastructure\Persistence\TokenRepository;
use Vortex\Api\Application\Auth\TokenService;
use Vortex\Api\Infrastructure\Persistence\OrganizationRepository;
use Vortex\Api\Infrastructure\Persistence\UserRepository;
use Vortex\Api\Application\Service\AuthenticationService;
use Vortex\Api\Tests\Support\DatabaseTestCase;

final class AuthenticationEndpointTest extends DatabaseTestCase
{
    private UserRepository $users;
    private OrganizationRepository $organizations;
    private TokenService $tokens;
    private AuthenticationService $authentication;
    private int $organizationId;

    protected function setUp(): void
    {
        parent::setUp();

        $this->users = new UserRepository($this->database);
        $this->organizations = new OrganizationRepository($this->database);
        $this->organizationId = $this->organizations->create([
            'organizationRegNo' => 'ORG-AUTH',
            'organizationName' => 'Authentication Organization',
            'organizationAddress' => '1 Main Street',
            'organizationAccepted' => 1,
        ]);
        $this->tokens = new TokenService(new TokenRepository($this->database));
        $this->authentication = new AuthenticationService(
            new PdoTransactionManager($this->database),
            $this->users,
            $this->organizations,
            $this->tokens,
            new Validation()
        );
    }

    public function testLoginReturnsAccessTokenWithoutPasswordValue(): void
    {
        $this->users->create($this->user('employee-1', password_hash('correct-password', PASSWORD_DEFAULT)));

        $response = $this->authentication->login('employee-1', 'correct-password');

        self::assertIsArray($response);
        self::assertSame('employee-1', $response['username']);
        self::assertArrayHasKey('accessToken', $response);
        self::assertArrayNotHasKey('password', $response);
        self::assertArrayNotHasKey('passwordHash', $response);
        self::assertSame(1, $this->database->query('SELECT COUNT(*) FROM api_token')->fetchColumn());
    }

    public function testSuccessfulLegacyMd5LoginRehashesPassword(): void
    {
        $this->users->create($this->user('legacy-user', md5('legacy-password')));

        $response = $this->authentication->login('legacy-user', 'legacy-password');
        $storedHash = $this->users->findByUsername('legacy-user')['password'];

        self::assertIsArray($response);
        self::assertTrue(password_verify('legacy-password', $storedHash));
        self::assertNotSame(md5('legacy-password'), $storedHash);
    }

    public function testLoginRejectsInvalidAndPendingAccountsWithoutIssuingTokens(): void
    {
        $this->users->create($this->user('pending-user', password_hash('correct-password', PASSWORD_DEFAULT), 0));

        self::assertSame('-2', $this->authentication->login('missing-user', 'wrong-password'));
        self::assertSame('-1', $this->authentication->login('pending-user', 'correct-password'));
        self::assertSame(0, (int) $this->database->query('SELECT COUNT(*) FROM api_token')->fetchColumn());
    }

    public function testRegistrationHashesPasswordAndRejectsDuplicateEmail(): void
    {
        $organizationId = $this->organizations->create([
            'organizationRegNo' => 'ORG-EMPLOYEE',
            'organizationName' => 'Employee Organization',
            'organizationAddress' => '1 Main Street',
            'organizationAccepted' => 1,
        ]);
        $request = [
            'username' => 'new-user',
            'firstname' => 'Mila',
            'lastname' => 'User',
            'password' => 'long-password',
            'email' => 'new-user@example.test',
            'organizationID' => $organizationId,
        ];

        self::assertSame('4', $this->authentication->registerUser($request));
        self::assertTrue(password_verify('long-password', $this->users->findByUsername('new-user')['password']));

        $request['username'] = 'another-user';
        self::assertSame('6', $this->authentication->registerUser($request));
        self::assertNull($this->users->findByUsername('another-user'));
    }

    public function testRegistrationPreservesWhitespaceInPasswords(): void
    {
        $request = [
            'username' => 'whitespace-user',
            'firstname' => 'Mila',
            'lastname' => 'User',
            'password' => '  long-password  ',
            'email' => 'whitespace-user@example.test',
            'organizationID' => $this->organizationId,
        ];

        self::assertSame('4', $this->authentication->registerUser($request));
        $storedHash = $this->users->findByUsername('whitespace-user')['password'];

        self::assertTrue(password_verify('  long-password  ', $storedHash));
        self::assertFalse(password_verify('long-password', $storedHash));
    }

    public function testCompanyRegistrationPreservesWhitespaceInPasswords(): void
    {
        $request = [
            'username' => 'whitespace-manager',
            'firstname' => 'Mila',
            'lastname' => 'Manager',
            'password' => '  long-password  ',
            'email' => 'whitespace-manager@example.test',
            'organizationRegNo' => 'ORG-WHITESPACE',
            'organizationName' => 'Whitespace Organization',
            'organizationAddress' => '2 New Street',
        ];

        self::assertSame('7', $this->authentication->registerCompany($request));
        $storedHash = $this->users->findByUsername('whitespace-manager')['password'];

        self::assertTrue(password_verify('  long-password  ', $storedHash));
        self::assertFalse(password_verify('long-password', $storedHash));
    }

    public function testCompanyRegistrationUsesConnectionLocalOrganizationId(): void
    {
        $this->organizations->create([
            'organizationRegNo' => 'ORG-EXISTING',
            'organizationName' => 'Existing Organization',
            'organizationAddress' => '1 Existing Street',
            'organizationAccepted' => 1,
        ]);
        $request = [
            'username' => 'manager-1',
            'firstname' => 'Mila',
            'lastname' => 'Manager',
            'password' => 'long-password',
            'email' => 'manager@example.test',
            'organizationRegNo' => 'ORG-NEW',
            'organizationName' => 'New Organization',
            'organizationAddress' => '2 New Street',
        ];

        self::assertSame('7', $this->authentication->registerCompany($request));
        $manager = $this->users->findByUsername('manager-1');
        $organization = $this->organizations->findByRegistrationNumber('ORG-NEW');

        self::assertSame((int) $organization['organizationID'], (int) $manager['organizationID']);
        self::assertTrue(password_verify('long-password', $manager['password']));
    }

    public function testInvalidCompanyRegistrationReturnsValidationStatusWithoutCreatingRecords(): void
    {
        $request = [
            'username' => 'invalid-manager',
            'firstname' => 'Mila',
            'lastname' => 'Manager',
            'password' => 'long-password',
            'email' => 'invalid-manager@example.test',
            'organizationRegNo' => 'ORG-INVALID',
            'organizationName' => '',
            'organizationAddress' => '2 New Street',
        ];
        $organizationCount = (int) $this->database->query('SELECT COUNT(*) FROM organization')->fetchColumn();
        $userCount = (int) $this->database->query('SELECT COUNT(*) FROM user')->fetchColumn();

        self::assertSame('8', $this->authentication->registerCompany($request));

        $request['organizationName'] = 'New Organization';
        $request['password'] = 'short';
        self::assertSame('8', $this->authentication->registerCompany($request));

        self::assertSame($organizationCount, (int) $this->database->query('SELECT COUNT(*) FROM organization')->fetchColumn());
        self::assertSame($userCount, (int) $this->database->query('SELECT COUNT(*) FROM user')->fetchColumn());
        self::assertNull($this->users->findByUsername('invalid-manager'));
        self::assertNull($this->organizations->findByRegistrationNumber('ORG-INVALID'));
    }

    public function testProfileUpdateRejectsEmailOwnedByAnotherUserWithoutMutation(): void
    {
        $this->users->create($this->user('employee-1', password_hash('first-password', PASSWORD_DEFAULT)));
        $this->users->create($this->user('employee-2', password_hash('second-password', PASSWORD_DEFAULT), 1, 'other@example.test'));
        $principal = $this->tokens->authenticate($this->tokens->issue('employee-1'));

        $status = $this->authentication->updateProfile($principal, [
            'firstname' => 'New',
            'lastname' => 'Name',
            'email' => 'other@example.test',
        ]);

        self::assertSame('3', $status);
        self::assertSame('Mila', $this->users->findByUsername('employee-1')['firstname']);
    }

    private function user(string $username, string $password, int $accepted = 1, string $email = 'employee@example.test'): array
    {
        return [
            'username' => $username,
            'firstname' => 'Mila',
            'lastname' => 'User',
            'password' => $password,
            'email' => $email,
            'type' => 1,
            'organizationID' => $this->organizationId,
            'accepted' => $accepted,
        ];
    }
}
