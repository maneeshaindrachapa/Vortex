<?php
declare(strict_types=1);

namespace Vortex\Api\Tests\Integration;

use Vortex\Api\Domain\Auth\AuthorizationException;
use Vortex\Api\Infrastructure\Database\PdoTransactionManager;
use Vortex\Api\Infrastructure\Persistence\TokenRepository;
use Vortex\Api\Application\Auth\TokenService;
use Vortex\Api\Bootstrap\ApiFactory;
use Vortex\Api\Infrastructure\Persistence\OrganizationRepository;
use Vortex\Api\Infrastructure\Persistence\UserRepository;
use Vortex\Api\Application\Service\OrganizationService;
use Vortex\Api\Tests\Support\DatabaseTestCase;

final class OrganizationEndpointTest extends DatabaseTestCase
{
    private UserRepository $users;
    private OrganizationRepository $organizations;
    private TokenService $tokens;
    private OrganizationService $service;
    private int $organizationId;

    protected function setUp(): void
    {
        parent::setUp();

        $this->users = new UserRepository($this->database);
        $this->organizations = new OrganizationRepository($this->database);
        $this->tokens = new TokenService(new TokenRepository($this->database));
        $this->service = new OrganizationService(
            new PdoTransactionManager($this->database),
            $this->users,
            $this->organizations,
            $this->tokens
        );
        $this->organizationId = $this->organizations->create([
            'organizationRegNo' => 'ORG-MANAGER',
            'organizationName' => 'Manager Organization',
            'organizationAddress' => '1 Main Street',
            'organizationAccepted' => 1,
        ]);
        $this->users->create($this->user('manager-1', 2, $this->organizationId, 1));
        $this->users->create($this->user('pending-employee', 1, $this->organizationId, 0));
        $this->organizations->create([
            'organizationRegNo' => 'ORG-OTHER',
            'organizationName' => 'Other Organization',
            'organizationAddress' => '2 Main Street',
            'organizationAccepted' => 1,
        ]);
        $this->users->create($this->user('other-employee', 1, 2, 0));
    }

    public function testManagerCanAcceptOnlyPendingEmployeesInTheirOrganization(): void
    {
        $manager = $this->tokens->authenticate($this->tokens->issue('manager-1'));

        self::assertTrue($this->service->acceptUser($manager, 'pending-employee'));

        $this->expectException(AuthorizationException::class);
        $this->service->acceptUser($manager, 'other-employee');
    }

    public function testEmployeeCannotAcceptOrganization(): void
    {
        $this->users->create($this->user('employee-1', 1, $this->organizationId, 1));
        $employee = $this->tokens->authenticate($this->tokens->issue('employee-1'));

        $this->expectException(AuthorizationException::class);
        $this->service->acceptOrganization($employee, $this->organizationId);
    }

    public function testAdministratorApprovalAcceptsOrganizationAndItsUsers(): void
    {
        $pendingOrganizationId = $this->organizations->create([
            'organizationRegNo' => 'ORG-PENDING',
            'organizationName' => 'Pending Organization',
            'organizationAddress' => '3 Main Street',
            'organizationAccepted' => 0,
        ]);
        $this->users->create($this->user('pending-manager', 2, $pendingOrganizationId, 0));
        $this->users->create($this->user('administrator', 3, null, 1));
        $admin = $this->tokens->authenticate($this->tokens->issue('administrator'));

        self::assertTrue($this->service->acceptOrganization($admin, $pendingOrganizationId));
        self::assertSame('1', (string) $this->organizations->findByRegistrationNumber('ORG-PENDING')['organizationAccepted']);
        self::assertSame('1', (string) $this->users->findByUsername('pending-manager')['accepted']);
    }

    public function testPendingUserListsAreLimitedToTheManagersOrganization(): void
    {
        $manager = $this->tokens->authenticate($this->tokens->issue('manager-1'));

        $pending = $this->service->getPendingUsers($manager);

        self::assertSame(['pending-employee'], array_column($pending, 'username'));
        self::assertSame(1, $this->service->getPendingUserCount($manager));
    }

    public function testApprovedOrganizationListingIsAvailableThroughOrganizationService(): void
    {
        $this->organizations->create([
            'organizationRegNo' => 'ORG-PENDING-LIST',
            'organizationName' => 'Pending Listed Organization',
            'organizationAddress' => '3 Main Street',
            'organizationAccepted' => 0,
        ]);

        $acceptedOrganizations = ApiFactory::organizationService()->listAcceptedOrganizations();

        self::assertSame(
            ['Manager Organization', 'Other Organization'],
            array_column($acceptedOrganizations, 'organizationName')
        );
    }

    private function user(string $username, int $type, ?int $organizationId, int $accepted): array
    {
        return [
            'username' => $username,
            'firstname' => 'Mila',
            'lastname' => 'User',
            'password' => password_hash('test-password', PASSWORD_DEFAULT),
            'email' => $username . '@example.test',
            'type' => $type,
            'organizationID' => $organizationId,
            'accepted' => $accepted,
        ];
    }
}
