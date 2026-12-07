<?php
declare(strict_types=1);

namespace Vortex\Api\Infrastructure\Persistence;

use PDO;
use Vortex\Api\Application\Port\BallotRepository as BallotRepositoryPort;

final class BallotRepository implements BallotRepositoryPort
{
    public function __construct(private readonly PDO $database)
    {
    }

    public function create(array $ballot): int
    {
        $statement = $this->database->prepare(
            'INSERT INTO votingballot
                (organizationID, votingBallotName, votingBallotDescription, startDate, startTime, endDate, endTime, image, noOfOptions, publicKey)
             VALUES
                (:organizationID, :name, :description, :startDate, :startTime, :endDate, :endTime, :image, :noOfOptions, :publicKey)'
        );
        $statement->execute([
            'organizationID' => $ballot['organizationID'],
            'name' => $ballot['votingBallotName'],
            'description' => $ballot['votingBallotDescription'],
            'startDate' => $ballot['startDate'],
            'startTime' => $ballot['startTime'],
            'endDate' => $ballot['endDate'],
            'endTime' => $ballot['endTime'],
            'image' => $ballot['image'],
            'noOfOptions' => $ballot['noOfOptions'],
            'publicKey' => $ballot['publicKey'],
        ]);

        return (int) $this->database->lastInsertId();
    }

    public function findByOrganizationAndName(int $organizationId, string $name): ?array
    {
        $statement = $this->database->prepare(
            'SELECT * FROM votingballot WHERE organizationID = :organizationID AND votingBallotName = :name'
        );
        $statement->execute([
            'organizationID' => $organizationId,
            'name' => $name,
        ]);
        $ballot = $statement->fetch();

        return $ballot === false ? null : $ballot;
    }

    public function findById(int $ballotId): ?array
    {
        $statement = $this->database->prepare('SELECT * FROM votingballot WHERE votingBallotID = :ballotID');
        $statement->execute(['ballotID' => $ballotId]);
        $ballot = $statement->fetch();

        return $ballot === false ? null : $ballot;
    }

    public function listByOrganization(int $organizationId): array
    {
        $statement = $this->database->prepare(
            'SELECT * FROM votingballot WHERE organizationID = :organizationID
             ORDER BY votingBallotID DESC'
        );
        $statement->execute(['organizationID' => $organizationId]);

        return $statement->fetchAll();
    }

    public function listForVoter(string $username, int $organizationId): array
    {
        $statement = $this->database->prepare(
            'SELECT votingballot.*
             FROM votingballot
             INNER JOIN voters ON voters.votingBallotID = votingballot.votingBallotID
             WHERE voters.username = :username AND votingballot.organizationID = :organizationID
             ORDER BY votingballot.votingBallotID DESC'
        );
        $statement->execute(['username' => $username, 'organizationID' => $organizationId]);

        return $statement->fetchAll();
    }

    public function deleteVotersForBallot(int $ballotId): void
    {
        $statement = $this->database->prepare('DELETE FROM voters WHERE votingBallotID = :ballotID');
        $statement->execute(['ballotID' => $ballotId]);
    }

    public function deleteOptionsForBallot(int $ballotId): void
    {
        $statement = $this->database->prepare('DELETE FROM votingoption WHERE votingBallotID = :ballotID');
        $statement->execute(['ballotID' => $ballotId]);
    }

    public function delete(int $ballotId): bool
    {
        $statement = $this->database->prepare('DELETE FROM votingballot WHERE votingBallotID = :ballotID');
        $statement->execute(['ballotID' => $ballotId]);

        return $statement->rowCount() > 0;
    }

    public function createOption(int $ballotId, string $name): void
    {
        $statement = $this->database->prepare(
            'INSERT INTO votingoption (votingBallotID, votingoptionName)
             VALUES (:ballotID, :name)'
        );
        $statement->execute(['ballotID' => $ballotId, 'name' => $name]);
    }

    public function listOptions(int $ballotId): array
    {
        $statement = $this->database->prepare(
            'SELECT votingoptionID, votingBallotID, votingoptionName
             FROM votingoption WHERE votingBallotID = :ballotID
             ORDER BY votingoptionID'
        );
        $statement->execute(['ballotID' => $ballotId]);

        return $statement->fetchAll();
    }

    public function optionBelongsToBallot(int $optionId, int $ballotId): bool
    {
        $statement = $this->database->prepare(
            'SELECT COUNT(*) FROM votingoption
             WHERE votingoptionID = :optionID AND votingBallotID = :ballotID'
        );
        $statement->execute(['optionID' => $optionId, 'ballotID' => $ballotId]);

        return (int) $statement->fetchColumn() === 1;
    }

    public function voterAssignment(string $username, int $ballotId): ?array
    {
        $statement = $this->database->prepare(
            'SELECT * FROM voters WHERE username = :username AND votingBallotID = :ballotID'
        );
        $statement->execute(['username' => $username, 'ballotID' => $ballotId]);
        $assignment = $statement->fetch();

        return $assignment === false ? null : $assignment;
    }

    public function listUsers(int $organizationId): array
    {
        $statement = $this->database->prepare(
            'SELECT username, firstname, lastname, organizationID
             FROM user
             WHERE organizationID = :organizationID AND type = 1 AND accepted = 1
             ORDER BY username'
        );
        $statement->execute(['organizationID' => $organizationId]);

        return $statement->fetchAll();
    }

    public function listVoters(int $organizationId, int $ballotId): array
    {
        $statement = $this->database->prepare(
            'SELECT user.username, user.firstname, user.lastname, user.organizationID, voters.votingBallotID
             FROM user
             LEFT JOIN voters
               ON voters.username = user.username AND voters.votingBallotID = :ballotID
             WHERE user.organizationID = :organizationID AND user.type = 1 AND user.accepted = 1
             ORDER BY user.username'
        );
        $statement->execute(['ballotID' => $ballotId, 'organizationID' => $organizationId]);

        return $statement->fetchAll();
    }

    public function assignVoter(string $username, int $ballotId): bool
    {
        $statement = $this->database->prepare(
            'INSERT IGNORE INTO voters (username, votingBallotID) VALUES (:username, :ballotID)'
        );
        $statement->execute(['username' => $username, 'ballotID' => $ballotId]);

        return $statement->rowCount() === 1;
    }

    public function removeVoter(string $username, int $ballotId): bool
    {
        $statement = $this->database->prepare(
            'DELETE FROM voters WHERE username = :username AND votingBallotID = :ballotID'
        );
        $statement->execute(['username' => $username, 'ballotID' => $ballotId]);

        return $statement->rowCount() > 0;
    }

    public function ballotIsOpen(int $ballotId): bool
    {
        $statement = $this->database->prepare(
            'SELECT COUNT(*)
             FROM votingballot
             WHERE votingBallotID = :ballotID
               AND UTC_TIMESTAMP() > TIMESTAMP(startDate, startTime)
               AND UTC_TIMESTAMP() < TIMESTAMP(endDate, endTime)'
        );
        $statement->execute(['ballotID' => $ballotId]);

        return (int) $statement->fetchColumn() === 1;
    }

    public function submitVote(string $username, int $ballotId, int $optionId): bool
    {
        $statement = $this->database->prepare(
            'UPDATE voters
             INNER JOIN votingballot ON votingballot.votingBallotID = voters.votingBallotID
             SET voters.votingoptionID = :optionID
             WHERE voters.username = :username
               AND voters.votingBallotID = :ballotID
               AND UTC_TIMESTAMP() > TIMESTAMP(votingballot.startDate, votingballot.startTime)
               AND UTC_TIMESTAMP() < TIMESTAMP(votingballot.endDate, votingballot.endTime)
               AND EXISTS (
                   SELECT 1 FROM votingoption
                   WHERE votingoption.votingoptionID = :optionCheck
                     AND votingoption.votingBallotID = :ballotCheck
               )'
        );
        $statement->execute([
            'optionID' => $optionId,
            'username' => $username,
            'ballotID' => $ballotId,
            'optionCheck' => $optionId,
            'ballotCheck' => $ballotId,
        ]);

        return $statement->rowCount() > 0;
    }

    public function hasVoteForOption(string $username, int $ballotId, int $optionId): bool
    {
        $statement = $this->database->prepare(
            'SELECT COUNT(*) FROM voters
             WHERE username = :username AND votingBallotID = :ballotID AND votingoptionID = :optionID'
        );
        $statement->execute(['username' => $username, 'ballotID' => $ballotId, 'optionID' => $optionId]);

        return (int) $statement->fetchColumn() === 1;
    }

    public function countVotes(int $ballotId, int $optionId): int
    {
        $statement = $this->database->prepare(
            'SELECT COUNT(*) FROM voters
             WHERE votingBallotID = :ballotID AND votingoptionID = :optionID'
        );
        $statement->execute(['ballotID' => $ballotId, 'optionID' => $optionId]);

        return (int) $statement->fetchColumn();
    }

    public function securityKeysMatch(
        int $ballotId,
        string $publicKey,
        string $username,
        string $privateKeyHash
    ): bool {
        $statement = $this->database->prepare(
            'SELECT COUNT(*)
             FROM votingballot
             INNER JOIN voters ON voters.votingBallotID = votingballot.votingBallotID
             WHERE votingballot.votingBallotID = :ballotID
               AND votingballot.publicKey = :publicKey
               AND voters.username = :username
               AND voters.privateKey = :privateKeyHash'
        );
        $statement->execute([
            'ballotID' => $ballotId,
            'publicKey' => $publicKey,
            'username' => $username,
            'privateKeyHash' => $privateKeyHash,
        ]);

        return (int) $statement->fetchColumn() === 1;
    }

    public function updatePrivateKeyHash(string $username, int $ballotId, string $privateKeyHash): bool
    {
        $statement = $this->database->prepare(
            'UPDATE voters SET privateKey = :privateKeyHash
             WHERE username = :username AND votingBallotID = :ballotID'
        );
        $statement->execute([
            'privateKeyHash' => $privateKeyHash,
            'username' => $username,
            'ballotID' => $ballotId,
        ]);

        return $statement->rowCount() > 0 || $this->voterAssignment($username, $ballotId) !== null;
    }
}
