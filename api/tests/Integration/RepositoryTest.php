<?php
declare(strict_types=1);

namespace Vortex\Api\Tests\Integration;

use PDO;
use Vortex\Api\Infrastructure\Database\ConnectionFactory;
use Vortex\Api\Infrastructure\Persistence\BallotRepository;
use Vortex\Api\Infrastructure\Persistence\OrganizationRepository;
use Vortex\Api\Infrastructure\Persistence\UserRepository;
use Vortex\Api\Tests\Support\DatabaseTestCase;

final class RepositoryTest extends DatabaseTestCase
{
    public function testConnectionFactoryUsesEnvironmentConfiguration(): void
    {
        $connection = ConnectionFactory::createFromEnvironment();

        self::assertInstanceOf(PDO::class, $connection);
        self::assertSame('vortex_test', $connection->query('SELECT DATABASE()')->fetchColumn());
    }

    public function testUserRepositoryStoresAndSearchesSqlMetacharactersLiterally(): void
    {
        $repository = new UserRepository($this->database);
        $username = "mila' OR '1'='1";
        $repository->create($this->user($username));
        $repository->create($this->user('ordinary-user'));

        self::assertSame($username, $repository->findByUsername($username)['username']);
        self::assertNull($repository->findByUsername("' OR 1=1 --"));
    }

    public function testOrganizationRepositoryStoresAndSearchesSqlMetacharactersLiterally(): void
    {
        $repository = new OrganizationRepository($this->database);
        $registrationNumber = "ORG' OR '1'='1";
        $repository->create([
            'organizationRegNo' => $registrationNumber,
            'organizationName' => "People's Association",
            'organizationAddress' => '10 Main Street',
            'organizationAccepted' => 0,
        ]);
        $repository->create([
            'organizationRegNo' => 'ORG-2',
            'organizationName' => 'Other Association',
            'organizationAddress' => '20 Main Street',
            'organizationAccepted' => 0,
        ]);

        self::assertSame(
            "People's Association",
            $repository->findByRegistrationNumber($registrationNumber)['organizationName']
        );
        self::assertNull($repository->findByRegistrationNumber("' OR 1=1 --"));
    }

    public function testBallotRepositoryStoresAndSearchesSqlMetacharactersLiterally(): void
    {
        $organizations = new OrganizationRepository($this->database);
        $organizationId = $organizations->create([
            'organizationRegNo' => 'BALLOT-ORG',
            'organizationName' => 'Ballot Organization',
            'organizationAddress' => '1 Main Street',
            'organizationAccepted' => 1,
        ]);
        $repository = new BallotRepository($this->database);
        $name = "Election' OR '1'='1";
        $repository->create($this->ballot($organizationId, $name));
        $repository->create($this->ballot($organizationId, 'Ordinary election'));

        self::assertSame($name, $repository->findByOrganizationAndName($organizationId, $name)['votingBallotName']);
        self::assertNull($repository->findByOrganizationAndName($organizationId, "' OR 1=1 --"));
    }

    private function user(string $username): array
    {
        return [
            'username' => $username,
            'firstname' => 'Mila',
            'lastname' => 'User',
            'password' => 'test-hash',
            'email' => $username . '@example.test',
            'type' => 1,
            'organizationID' => null,
            'accepted' => 1,
        ];
    }

    private function ballot(int $organizationId, string $name): array
    {
        return [
            'organizationID' => $organizationId,
            'votingBallotName' => $name,
            'votingBallotDescription' => 'Repository integration test',
            'startDate' => '2030-01-01',
            'startTime' => '09:00:00',
            'endDate' => '2030-01-01',
            'endTime' => '17:00:00',
            'image' => '',
            'noOfOptions' => 0,
            'publicKey' => 'test-key',
        ];
    }
}
