<?php
declare(strict_types=1);

namespace Vortex\Api\Tests\Integration;

use Vortex\Api\Domain\Auth\AuthorizationException;
use Vortex\Api\Infrastructure\Database\PdoTransactionManager;
use Vortex\Api\Application\Auth\TokenService;
use Vortex\Api\Application\Service\BallotService;
use Vortex\Api\Infrastructure\Persistence\TokenRepository;
use Vortex\Api\Infrastructure\Persistence\BallotRepository;
use Vortex\Api\Infrastructure\Persistence\OrganizationRepository;
use Vortex\Api\Infrastructure\Persistence\UserRepository;
use Vortex\Api\Tests\Support\DatabaseTestCase;

final class BallotEndpointTest extends DatabaseTestCase
{
    private UserRepository $users;
    private OrganizationRepository $organizations;
    private BallotRepository $ballots;
    private TokenService $tokens;
    private BallotService $service;
    private int $organizationId;
    private int $otherOrganizationId;

    protected function setUp(): void
    {
        parent::setUp();

        $this->users = new UserRepository($this->database);
        $this->organizations = new OrganizationRepository($this->database);
        $this->ballots = new BallotRepository($this->database);
        $this->tokens = new TokenService(new TokenRepository($this->database));
        $this->service = new BallotService(new PdoTransactionManager($this->database), $this->ballots, $this->users);
        $this->organizationId = $this->createOrganization('ORG-BALLOT-1', 'Ballot Organization');
        $this->otherOrganizationId = $this->createOrganization('ORG-BALLOT-2', 'Other Ballot Organization');
        $this->users->create($this->user('manager-1', 2, $this->organizationId));
        $this->users->create($this->user('manager-2', 2, $this->otherOrganizationId));
    }

    public function testManagerCreatesBallotWithOptionsInsideTheirOrganization(): void
    {
        $manager = $this->principal('manager-1');
        $request = [
            'username' => 'manager-2',
            'ballotName' => 'Annual Election',
            'ballotDescription' => 'Choose a representative',
            'startDate' => '2035-01-01',
            'startTime' => '09:00:00',
            'holdingHours' => '2',
            'url' => 'https://example.test/ballot.png',
            'noOfOptions' => 2,
            'ballotOptionsContainer' => ['0' => 'Candidate One', '1' => 'Candidate Two'],
        ];

        self::assertTrue($this->service->createBallot($manager, $request));
        $ballot = $this->ballots->findByOrganizationAndName($this->organizationId, 'Annual Election');

        self::assertNotNull($ballot);
        self::assertSame($this->organizationId, (int) $ballot['organizationID']);
        self::assertSame('2035-01-01', $ballot['endDate']);
        self::assertSame('11:00:00', $ballot['endTime']);
        self::assertSame(
            ['Candidate One', 'Candidate Two'],
            array_column($this->database->query(
                'SELECT votingoptionName FROM votingoption WHERE votingBallotID = ' . (int) $ballot['votingBallotID']
            )->fetchAll(), 'votingoptionName')
        );
    }

    public function testManagerCannotDeleteAnotherOrganizationsBallot(): void
    {
        $otherBallotId = $this->ballots->create($this->ballot($this->otherOrganizationId, 'Private Election'));
        $manager = $this->principal('manager-1');

        try {
            $this->service->removeBallot($manager, $otherBallotId);
            self::fail("A manager must not delete another organization's ballot.");
        } catch (AuthorizationException) {
            self::assertSame(
                1,
                (int) $this->database->query(
                    'SELECT COUNT(*) FROM votingballot WHERE votingBallotID = ' . $otherBallotId
                )->fetchColumn()
            );
        }
    }

    public function testManagerBallotListContainsOnlyTheirOrganizationsBallots(): void
    {
        $this->ballots->create($this->ballot($this->organizationId, 'Local Election'));
        $this->ballots->create($this->ballot($this->otherOrganizationId, 'Other Election'));

        $listed = $this->service->listManagerBallots($this->principal('manager-1'));

        self::assertSame(['Local Election'], array_column($listed, 'votingBallotName'));
    }

    private function principal(string $username): \Vortex\Api\Domain\Auth\AuthenticatedPrincipal
    {
        return $this->tokens->authenticate($this->tokens->issue($username));
    }

    private function createOrganization(string $registrationNumber, string $name): int
    {
        return $this->organizations->create([
            'organizationRegNo' => $registrationNumber,
            'organizationName' => $name,
            'organizationAddress' => '1 Main Street',
            'organizationAccepted' => 1,
        ]);
    }

    private function user(string $username, int $type, int $organizationId): array
    {
        return [
            'username' => $username,
            'firstname' => 'Mila',
            'lastname' => 'User',
            'password' => password_hash('test-password', PASSWORD_DEFAULT),
            'email' => $username . '@example.test',
            'type' => $type,
            'organizationID' => $organizationId,
            'accepted' => 1,
        ];
    }

    private function ballot(int $organizationId, string $name): array
    {
        return [
            'organizationID' => $organizationId,
            'votingBallotName' => $name,
            'votingBallotDescription' => 'Test ballot',
            'startDate' => '2035-01-01',
            'startTime' => '09:00:00',
            'endDate' => '2035-01-01',
            'endTime' => '10:00:00',
            'image' => '',
            'noOfOptions' => 0,
            'publicKey' => '123456',
        ];
    }
}
