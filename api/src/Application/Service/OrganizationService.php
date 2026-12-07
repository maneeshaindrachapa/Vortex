<?php
declare(strict_types=1);

namespace Vortex\Api\Application\Service;

use Vortex\Api\Application\Port\OrganizationRepository;
use Vortex\Api\Application\Port\TransactionManager;
use Vortex\Api\Application\Port\UserRepository;
use Vortex\Api\Application\Auth\TokenService;
use Vortex\Api\Domain\Auth\AuthenticatedPrincipal;
use Vortex\Api\Domain\Auth\AuthorizationException;

final class OrganizationService
{
    public function __construct(
        private readonly TransactionManager $transactions,
        private readonly UserRepository $users,
        private readonly OrganizationRepository $organizations,
        private readonly TokenService $tokens
    ) {
    }

    public function getPendingUsers(AuthenticatedPrincipal $actor): array
    {
        $this->requireManager($actor);

        return $this->users->listPendingByOrganization($actor->organizationId);
    }

    public function getPendingUserCount(AuthenticatedPrincipal $actor): int
    {
        $this->requireManager($actor);

        return $this->users->countPendingByOrganization($actor->organizationId);
    }

    public function getPendingOrganizations(AuthenticatedPrincipal $actor): array
    {
        $this->requireAdministrator($actor);

        return $this->organizations->listPending();
    }

    public function listAcceptedOrganizations(): array
    {
        return $this->organizations->listAccepted();
    }

    public function acceptUser(AuthenticatedPrincipal $actor, string $targetUsername): bool
    {
        $this->requireManager($actor);
        $target = $this->users->findByUsername($targetUsername);
        if (
            $target === null
            || (int) $target['type'] !== 1
            || (int) $target['organizationID'] !== $actor->organizationId
            || (bool) $target['accepted']
        ) {
            throw AuthorizationException::forbidden();
        }

        $this->users->setAccepted($targetUsername, true);
        $this->tokens->revokeForUser($targetUsername);

        return true;
    }

    public function acceptOrganization(AuthenticatedPrincipal $actor, int $organizationId): bool
    {
        $this->requireAdministrator($actor);
        $organization = $this->organizations->findById($organizationId);
        if ($organization === null || (bool) $organization['organizationAccepted']) {
            throw AuthorizationException::forbidden();
        }

        $usernames = $this->users->listUsernamesByOrganization($organizationId);
        $this->transactions->run(function () use ($organizationId, $usernames): void {
            $this->organizations->markAccepted($organizationId);
            $this->users->acceptPendingByOrganization($organizationId);
            foreach ($usernames as $username) {
                $this->tokens->revokeForUser($username);
            }
        });

        return true;
    }

    private function requireManager(AuthenticatedPrincipal $actor): void
    {
        if ($actor->type !== 2 || $actor->organizationId === null) {
            throw AuthorizationException::forbidden();
        }
    }

    private function requireAdministrator(AuthenticatedPrincipal $actor): void
    {
        if ($actor->type !== 3) {
            throw AuthorizationException::forbidden();
        }
    }
}
