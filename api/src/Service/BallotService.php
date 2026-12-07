<?php
declare(strict_types=1);

namespace Vortex\Api\Service;

use DateInterval;
use DateTimeImmutable;
use DateTimeZone;
use PDO;
use Throwable;
use Vortex\Api\Auth\AuthenticatedPrincipal;
use Vortex\Api\Auth\AuthorizationException;
use Vortex\Api\Repository\BallotRepository;
use Vortex\Api\Repository\UserRepository;

final class BallotService
{
    public function __construct(
        private readonly PDO $database,
        private readonly BallotRepository $ballots,
        private readonly UserRepository $users
    ) {
    }

    public function createBallot(AuthenticatedPrincipal $actor, array $request): bool
    {
        $organizationId = $this->requireManager($actor);
        $name = $this->string($request, 'ballotName');
        $description = $this->string($request, 'ballotDescription');
        $startDate = $this->string($request, 'startDate');
        $startTime = $this->string($request, 'startTime');
        $image = $this->string($request, 'url');
        $hours = filter_var($request['holdingHours'] ?? null, FILTER_VALIDATE_INT);
        $numberOfOptions = filter_var($request['noOfOptions'] ?? null, FILTER_VALIDATE_INT);
        $options = $request['ballotOptionsContainer'] ?? null;

        if (
            $name === ''
            || $description === ''
            || $hours === false
            || $hours < 1
            || $numberOfOptions === false
            || $numberOfOptions < 1
            || !is_array($options)
            || count($options) !== $numberOfOptions
        ) {
            return false;
        }

        $start = DateTimeImmutable::createFromFormat(
            '!Y-m-d H:i:s',
            $startDate . ' ' . $startTime,
            new DateTimeZone('UTC')
        );
        $dateErrors = DateTimeImmutable::getLastErrors();
        if (
            $start === false
            || ($dateErrors !== false && ($dateErrors['warning_count'] > 0 || $dateErrors['error_count'] > 0))
        ) {
            return false;
        }

        $optionNames = [];
        foreach (array_values($options) as $option) {
            if (!is_string($option) || trim($option) === '') {
                return false;
            }
            $optionNames[] = trim($option);
        }

        if ($this->ballots->findByOrganizationAndName($organizationId, $name) !== null) {
            return false;
        }

        $end = $start->add(new DateInterval('PT' . $hours . 'H'));
        $this->database->beginTransaction();
        try {
            $ballotId = $this->ballots->create([
                'organizationID' => $organizationId,
                'votingBallotName' => $name,
                'votingBallotDescription' => $description,
                'startDate' => $start->format('Y-m-d'),
                'startTime' => $start->format('H:i:s'),
                'endDate' => $end->format('Y-m-d'),
                'endTime' => $end->format('H:i:s'),
                'image' => $image,
                'noOfOptions' => $numberOfOptions,
                'publicKey' => (string) random_int(100000, 1000000),
            ]);
            foreach ($optionNames as $optionName) {
                $this->ballots->createOption($ballotId, $optionName);
            }
            $this->database->commit();
        } catch (Throwable $exception) {
            if ($this->database->inTransaction()) {
                $this->database->rollBack();
            }

            throw $exception;
        }

        return true;
    }

    public function listManagerBallots(AuthenticatedPrincipal $actor): array
    {
        $organizationId = $this->requireManager($actor);

        return $this->ballots->listByOrganization($organizationId);
    }

    public function listEmployeeBallots(AuthenticatedPrincipal $actor): array
    {
        $this->requireEmployee($actor);
        if ($actor->organizationId === null) {
            throw AuthorizationException::forbidden();
        }

        return $this->ballots->listForVoter($actor->username, $actor->organizationId);
    }

    public function removeBallot(AuthenticatedPrincipal $actor, int $ballotId): bool
    {
        $this->requireManager($actor);
        $this->requireOwnedBallot($actor, $ballotId);

        $this->database->beginTransaction();
        try {
            $this->ballots->deleteVotersForBallot($ballotId);
            $this->ballots->deleteOptionsForBallot($ballotId);
            $removed = $this->ballots->delete($ballotId);
            $this->database->commit();
        } catch (Throwable $exception) {
            if ($this->database->inTransaction()) {
                $this->database->rollBack();
            }

            throw $exception;
        }

        return $removed;
    }

    public function assignVoter(AuthenticatedPrincipal $actor, int $ballotId, string $username): bool
    {
        $this->requireManager($actor);
        $this->requireOwnedBallot($actor, $ballotId);
        $user = $this->users->findByUsername($username);
        if (
            $user === null
            || (int) $user['type'] !== 1
            || (int) $user['organizationID'] !== $actor->organizationId
            || !(bool) $user['accepted']
        ) {
            throw AuthorizationException::forbidden();
        }

        return $this->ballots->assignVoter($username, $ballotId);
    }

    public function removeVoter(AuthenticatedPrincipal $actor, int $ballotId, string $username): bool
    {
        $this->requireManager($actor);
        $this->requireOwnedBallot($actor, $ballotId);
        $user = $this->users->findByUsername($username);
        if ($user === null || (int) $user['organizationID'] !== $actor->organizationId) {
            throw AuthorizationException::forbidden();
        }

        return $this->ballots->removeVoter($username, $ballotId);
    }

    public function listUsers(
        AuthenticatedPrincipal $actor,
        int $organizationId,
        int $ballotId
    ): array {
        $this->requireManager($actor);
        if ($organizationId !== $actor->organizationId) {
            throw AuthorizationException::forbidden();
        }
        $this->requireOwnedBallot($actor, $ballotId);

        return $this->ballots->listUsers($organizationId);
    }

    public function listVoters(
        AuthenticatedPrincipal $actor,
        int $organizationId,
        int $ballotId
    ): array {
        $this->requireManager($actor);
        if ($organizationId !== $actor->organizationId) {
            throw AuthorizationException::forbidden();
        }
        $this->requireOwnedBallot($actor, $ballotId);

        return $this->ballots->listVoters($organizationId, $ballotId);
    }

    public function submitVote(
        AuthenticatedPrincipal $actor,
        int $ballotId,
        int $optionId
    ): bool {
        $this->requireEmployee($actor);
        $ballot = $this->ballots->findById($ballotId);
        if (
            $ballot === null
            || $actor->organizationId === null
            || (int) $ballot['organizationID'] !== $actor->organizationId
        ) {
            throw AuthorizationException::forbidden();
        }
        if ($this->ballots->voterAssignment($actor->username, $ballotId) === null) {
            throw AuthorizationException::forbidden();
        }
        if (!$this->ballots->optionBelongsToBallot($optionId, $ballotId) || !$this->ballots->ballotIsOpen($ballotId)) {
            return false;
        }

        if ($this->ballots->submitVote($actor->username, $ballotId, $optionId)) {
            return true;
        }

        return $this->ballots->ballotIsOpen($ballotId)
            && $this->ballots->hasVoteForOption($actor->username, $ballotId, $optionId);
    }

    public function optionsForBallot(AuthenticatedPrincipal $actor, int $ballotId): array
    {
        $this->requireBallotReadAccess($actor, $ballotId);

        return $this->ballots->listOptions($ballotId);
    }

    public function resultsForBallot(
        AuthenticatedPrincipal $actor,
        int $ballotId,
        array $optionIds
    ): array {
        $this->requireBallotReadAccess($actor, $ballotId);
        $results = [];
        foreach ($optionIds as $optionId) {
            if (!is_int($optionId) || !$this->ballots->optionBelongsToBallot($optionId, $ballotId)) {
                throw AuthorizationException::forbidden();
            }
            $results[] = $this->ballots->countVotes($ballotId, $optionId);
        }

        return $results;
    }

    public function checkSecurity(
        AuthenticatedPrincipal $actor,
        int $ballotId,
        string $publicKey,
        string $privateKey
    ): bool {
        $this->requireEmployee($actor);
        $ballot = $this->ballots->findById($ballotId);
        if (
            $ballot === null
            || $actor->organizationId === null
            || (int) $ballot['organizationID'] !== $actor->organizationId
            || $this->ballots->voterAssignment($actor->username, $ballotId) === null
        ) {
            throw AuthorizationException::forbidden();
        }

        return $this->ballots->securityKeysMatch(
            $ballotId,
            $publicKey,
            $actor->username,
            md5($privateKey)
        );
    }

    private function requireBallotReadAccess(AuthenticatedPrincipal $actor, int $ballotId): void
    {
        $ballot = $this->ballots->findById($ballotId);
        if ($ballot === null) {
            throw AuthorizationException::forbidden();
        }
        if ($actor->type === 1) {
            if (
                $actor->organizationId === null
                || (int) $ballot['organizationID'] !== $actor->organizationId
                || $this->ballots->voterAssignment($actor->username, $ballotId) === null
            ) {
                throw AuthorizationException::forbidden();
            }

            return;
        }
        if (
            $actor->type === 2
            && $actor->organizationId !== null
            && (int) $ballot['organizationID'] === $actor->organizationId
            && !$this->ballots->ballotIsOpen($ballotId)
        ) {
            return;
        }

        throw AuthorizationException::forbidden();
    }

    private function requireOwnedBallot(AuthenticatedPrincipal $actor, int $ballotId): array
    {
        $ballot = $this->ballots->findById($ballotId);
        if ($ballot === null || (int) $ballot['organizationID'] !== $actor->organizationId) {
            throw AuthorizationException::forbidden();
        }

        return $ballot;
    }

    private function requireManager(AuthenticatedPrincipal $actor): int
    {
        if ($actor->type !== 2 || $actor->organizationId === null) {
            throw AuthorizationException::forbidden();
        }

        return $actor->organizationId;
    }

    private function requireEmployee(AuthenticatedPrincipal $actor): void
    {
        if ($actor->type !== 1) {
            throw AuthorizationException::forbidden();
        }
    }

    private function string(array $request, string $key): string
    {
        $value = $request[$key] ?? null;

        return is_string($value) ? trim($value) : '';
    }
}
