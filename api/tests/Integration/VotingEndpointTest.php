<?php
declare(strict_types=1);

namespace Vortex\Api\Tests\Integration;

use DateTimeImmutable;
use DateTimeZone;
use Vortex\Api\Domain\Auth\AuthorizationException;
use Vortex\Api\Infrastructure\Database\PdoTransactionManager;
use Vortex\Api\Application\Auth\TokenService;
use Vortex\Api\Application\Service\BallotService;
use Vortex\Api\Infrastructure\Persistence\TokenRepository;
use Vortex\Api\Infrastructure\Persistence\BallotRepository;
use Vortex\Api\Infrastructure\Persistence\OrganizationRepository;
use Vortex\Api\Infrastructure\Persistence\UserRepository;
use Vortex\Api\Tests\Support\DatabaseTestCase;

final class VotingEndpointTest extends DatabaseTestCase
{
    private UserRepository $users;
    private OrganizationRepository $organizations;
    private BallotRepository $ballots;
    private TokenService $tokens;
    private BallotService $service;
    private int $organizationId;
    private int $otherOrganizationId;
    private int $openBallotId;
    private int $otherBallotId;
    private int $closedBallotId;
    private int $firstOptionId;
    private int $secondOptionId;
    private int $closedOptionId;

    protected function setUp(): void
    {
        parent::setUp();

        $this->users = new UserRepository($this->database);
        $this->organizations = new OrganizationRepository($this->database);
        $this->ballots = new BallotRepository($this->database);
        $this->tokens = new TokenService(new TokenRepository($this->database));
        $this->service = new BallotService(new PdoTransactionManager($this->database), $this->ballots, $this->users);
        $this->organizationId = $this->createOrganization('ORG-VOTE-1');
        $this->otherOrganizationId = $this->createOrganization('ORG-VOTE-2');
        $this->users->create($this->user('manager-1', 2, $this->organizationId));
        $this->users->create($this->user('employee-1', 1, $this->organizationId));
        $this->users->create($this->user('employee-2', 1, $this->organizationId));
        $this->users->create($this->user('other-employee', 1, $this->otherOrganizationId));

        $this->openBallotId = $this->createBallot($this->organizationId, 'Open Election', -1, 1);
        $this->otherBallotId = $this->createBallot($this->otherOrganizationId, 'Other Election', -1, 1);
        $this->closedBallotId = $this->createBallot($this->organizationId, 'Closed Manager Election', -2, -1);
        $this->firstOptionId = $this->createOption($this->openBallotId, 'Candidate One');
        $this->secondOptionId = $this->createOption($this->openBallotId, 'Candidate Two');
        $this->closedOptionId = $this->createOption($this->closedBallotId, 'Past Candidate');
        $this->assignDirectly('employee-1', $this->openBallotId);
        $this->assignDirectly('other-employee', $this->otherBallotId);
    }

    public function testManagerAssignmentIsOrganizationScopedAndIdempotent(): void
    {
        $manager = $this->principal('manager-1');

        self::assertTrue($this->service->assignVoter($manager, $this->openBallotId, 'employee-2'));
        self::assertFalse($this->service->assignVoter($manager, $this->openBallotId, 'employee-2'));

        try {
            $this->service->assignVoter($manager, $this->otherBallotId, 'other-employee');
            self::fail('A manager must not assign voters to another organization’s ballot.');
        } catch (AuthorizationException) {
            self::assertSame(
                0,
                (int) $this->database->query(
                    "SELECT COUNT(*) FROM voters WHERE username = 'employee-2' AND votingballotID = {$this->otherBallotId}"
                )->fetchColumn()
            );
        }
    }

    public function testEligibleEmployeeCanReplaceTheirVoteWithoutCreatingAnotherVoterRow(): void
    {
        $employee = $this->principal('employee-1');

        self::assertTrue($this->service->submitVote($employee, $this->openBallotId, $this->firstOptionId));
        self::assertTrue($this->service->submitVote($employee, $this->openBallotId, $this->secondOptionId));

        $statement = $this->database->prepare(
            'SELECT votingoptionID FROM voters WHERE username = ? AND votingballotID = ?'
        );
        $statement->execute(['employee-1', $this->openBallotId]);
        self::assertSame($this->secondOptionId, (int) $statement->fetchColumn());
        self::assertSame(
            1,
            (int) $this->database->query(
                "SELECT COUNT(*) FROM voters WHERE username = 'employee-1' AND votingballotID = {$this->openBallotId}"
            )->fetchColumn()
        );
        self::assertSame(
            [0, 1],
            $this->service->resultsForBallot($employee, $this->openBallotId, [
                $this->firstOptionId,
                $this->secondOptionId,
            ])
        );
        self::assertSame(
            [$this->openBallotId],
            array_map(
                static fn (array $ballot): int => (int) $ballot['votingBallotID'],
                $this->service->listEmployeeBallots($employee)
            )
        );
    }

    public function testEmployeeCannotVoteForAnotherEmployeeOrAnUnassignedBallot(): void
    {
        $employee = $this->principal('employee-2');

        try {
            $this->service->submitVote($employee, $this->openBallotId, $this->firstOptionId);
            self::fail('An employee must not vote on a ballot they were not assigned.');
        } catch (AuthorizationException) {
            self::assertSame(
                0,
                (int) $this->database->query(
                    "SELECT COUNT(*) FROM voters WHERE username = 'employee-2' AND votingBallotID = {$this->openBallotId}"
                )->fetchColumn()
            );
        }
    }

    public function testEmployeeCannotUseAnAssignmentFromAnotherOrganization(): void
    {
        $this->assignDirectly('employee-1', $this->otherBallotId);
        $employee = $this->principal('employee-1');
        self::assertSame(
            [$this->openBallotId],
            array_map(
                static fn (array $ballot): int => (int) $ballot['votingBallotID'],
                $this->service->listEmployeeBallots($employee)
            )
        );

        $this->expectException(AuthorizationException::class);
        $this->service->submitVote($employee, $this->otherBallotId, $this->createOption($this->otherBallotId, 'Other Candidate'));
    }

    public function testManagerWithNoEligibleEmployeesGetsEmptyVoterLists(): void
    {
        $emptyOrganizationId = $this->createOrganization('ORG-VOTE-EMPTY');
        $this->users->create($this->user('empty-manager', 2, $emptyOrganizationId));
        $emptyBallotId = $this->createBallot($emptyOrganizationId, 'No Voters', -1, 1);
        $manager = $this->principal('empty-manager');

        self::assertSame([], $this->service->listUsers($manager, $emptyOrganizationId, $emptyBallotId));
        self::assertSame([], $this->service->listVoters($manager, $emptyOrganizationId, $emptyBallotId));
    }

    public function testFutureAndClosedBallotsRejectVotesWithoutChangingTheAssignment(): void
    {
        $employee = $this->principal('employee-1');
        $futureBallotId = $this->createBallot($this->organizationId, 'Future Election', 1, 2);
        $closedBallotId = $this->createBallot($this->organizationId, 'Closed Election', -2, -1);
        $futureOptionId = $this->createOption($futureBallotId, 'Future Candidate');
        $closedOptionId = $this->createOption($closedBallotId, 'Past Candidate');
        $this->assignDirectly('employee-1', $futureBallotId);
        $this->assignDirectly('employee-1', $closedBallotId);

        self::assertFalse($this->service->submitVote($employee, $futureBallotId, $futureOptionId));
        self::assertFalse($this->service->submitVote($employee, $closedBallotId, $closedOptionId));

        $statement = $this->database->prepare(
            'SELECT COUNT(*) FROM voters WHERE username = ? AND votingoptionID IS NOT NULL AND votingballotID IN (?, ?)'
        );
        $statement->execute(['employee-1', $futureBallotId, $closedBallotId]);
        self::assertSame(0, (int) $statement->fetchColumn());
    }

    public function testOptionsResultsAndSecurityKeysAreLimitedToEligibleEmployees(): void
    {
        $employee = $this->principal('employee-1');
        $privateKey = 'private-test-key';
        $statement = $this->database->prepare(
            'UPDATE voters SET privateKey = MD5(?) WHERE username = ? AND votingballotID = ?'
        );
        $statement->execute([$privateKey, 'employee-1', $this->openBallotId]);

        self::assertSame(
            ['Candidate One', 'Candidate Two'],
            array_column($this->service->optionsForBallot($employee, $this->openBallotId), 'votingoptionName')
        );
        self::assertSame(
            [0, 0],
            $this->service->resultsForBallot($employee, $this->openBallotId, [
                $this->firstOptionId,
                $this->secondOptionId,
            ])
        );
        self::assertTrue($this->service->checkSecurity(
            $employee,
            $this->openBallotId,
            '123456',
            $privateKey
        ));
        self::assertFalse($this->service->checkSecurity(
            $employee,
            $this->openBallotId,
            'wrong-public-key',
            $privateKey
        ));
        self::assertFalse($this->service->checkSecurity(
            $employee,
            $this->openBallotId,
            '123456',
            'wrong-private-key'
        ));

        $otherEmployee = $this->principal('employee-2');
        $this->expectException(AuthorizationException::class);
        $this->service->optionsForBallot($otherEmployee, $this->openBallotId);
    }

    public function testManagerListsAndViewsOnlyTheirOwnOrganizationData(): void
    {
        $manager = $this->principal('manager-1');

        $voters = $this->service->listVoters($manager, $this->organizationId, $this->openBallotId);
        self::assertSame(['employee-1', 'employee-2'], array_column($voters, 'username'));
        self::assertSame($this->openBallotId, (int) $voters[0]['votingBallotID']);
        self::assertNull($voters[1]['votingBallotID']);
        self::assertSame(
            [0],
            $this->service->resultsForBallot($manager, $this->closedBallotId, [$this->closedOptionId])
        );

        try {
            $this->service->optionsForBallot($manager, $this->openBallotId);
            self::fail('A manager must not inspect options while voting is open.');
        } catch (AuthorizationException) {
            self::assertSame(
                1,
                (int) $this->database->query(
                    'SELECT COUNT(*) FROM votingballot WHERE votingBallotID = ' . $this->openBallotId
                )->fetchColumn()
            );
        }
        try {
            $this->service->resultsForBallot($manager, $this->openBallotId, [$this->firstOptionId]);
            self::fail('A manager must not inspect results while voting is open.');
        } catch (AuthorizationException) {
            self::assertSame(
                0,
                $this->ballots->countVotes($this->openBallotId, $this->firstOptionId)
            );
        }

        $this->expectException(AuthorizationException::class);
        $this->service->listVoters($manager, $this->otherOrganizationId, $this->otherBallotId);
    }

    private function principal(string $username): \Vortex\Api\Domain\Auth\AuthenticatedPrincipal
    {
        return $this->tokens->authenticate($this->tokens->issue($username));
    }

    private function createOrganization(string $registrationNumber): int
    {
        return $this->organizations->create([
            'organizationRegNo' => $registrationNumber,
            'organizationName' => $registrationNumber,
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

    private function createBallot(int $organizationId, string $name, int $startOffsetHours, int $endOffsetHours): int
    {
        $now = new DateTimeImmutable('now', new DateTimeZone('UTC'));
        $start = $now->modify(sprintf('%+d hours', $startOffsetHours));
        $end = $now->modify(sprintf('%+d hours', $endOffsetHours));

        return $this->ballots->create([
            'organizationID' => $organizationId,
            'votingBallotName' => $name,
            'votingBallotDescription' => 'Test ballot',
            'startDate' => $start->format('Y-m-d'),
            'startTime' => $start->format('H:i:s'),
            'endDate' => $end->format('Y-m-d'),
            'endTime' => $end->format('H:i:s'),
            'image' => '',
            'noOfOptions' => 1,
            'publicKey' => '123456',
        ]);
    }

    private function createOption(int $ballotId, string $name): int
    {
        $statement = $this->database->prepare(
            'INSERT INTO votingoption (votingBallotID, votingoptionName) VALUES (?, ?)'
        );
        $statement->execute([$ballotId, $name]);

        return (int) $this->database->lastInsertId();
    }

    private function assignDirectly(string $username, int $ballotId): void
    {
        $statement = $this->database->prepare('INSERT INTO voters (username, votingBallotID) VALUES (?, ?)');
        $statement->execute([$username, $ballotId]);
    }
}
