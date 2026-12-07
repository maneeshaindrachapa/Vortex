<?php
declare(strict_types=1);

namespace Vortex\Api\Application\Port;

interface BallotRepository
{
    public function create(array $ballot): int;

    public function findByOrganizationAndName(int $organizationId, string $name): ?array;

    public function findById(int $ballotId): ?array;

    public function listByOrganization(int $organizationId): array;

    public function listForVoter(string $username, int $organizationId): array;

    public function deleteVotersForBallot(int $ballotId): void;

    public function deleteOptionsForBallot(int $ballotId): void;

    public function delete(int $ballotId): bool;

    public function createOption(int $ballotId, string $name): void;

    public function listOptions(int $ballotId): array;

    public function optionBelongsToBallot(int $optionId, int $ballotId): bool;

    public function voterAssignment(string $username, int $ballotId): ?array;

    public function listUsers(int $organizationId): array;

    public function listVoters(int $organizationId, int $ballotId): array;

    public function assignVoter(string $username, int $ballotId): bool;

    public function removeVoter(string $username, int $ballotId): bool;

    public function ballotIsOpen(int $ballotId): bool;

    public function submitVote(string $username, int $ballotId, int $optionId): bool;

    public function hasVoteForOption(string $username, int $ballotId, int $optionId): bool;

    public function countVotes(int $ballotId, int $optionId): int;

    public function securityKeysMatch(int $ballotId, string $publicKey, string $username, string $privateKeyHash): bool;

    public function updatePrivateKeyHash(string $username, int $ballotId, string $privateKeyHash): bool;
}
