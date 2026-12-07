<?php
declare(strict_types=1);

namespace Vortex\Api\Http\Controller;

use Vortex\Api\Application\Service\OrganizationService;
use Vortex\Api\Http\ClientInputException;
use Vortex\Api\Http\JsonRequest;
use Vortex\Api\Http\JsonResponse;
use Vortex\Api\Http\RequestAuthenticator;

final class OrganizationController
{
    public function __construct(
        private readonly OrganizationService $organizations,
        private readonly RequestAuthenticator $authenticator
    ) {
    }

    public function listAccepted(): void
    {
        JsonResponse::sendValue($this->organizations->listAcceptedOrganizations());
    }

    public function getPendingUserCount(): void
    {
        $request = JsonRequest::fromGlobals();
        JsonRequest::requireFields($request, ['username']);
        $principal = $this->authenticator->requirePrincipal();

        JsonResponse::sendValue($this->organizations->getPendingUserCount($principal));
    }

    public function getPendingUsers(): void
    {
        $request = JsonRequest::fromGlobals();
        JsonRequest::requireFields($request, ['username']);
        $principal = $this->authenticator->requirePrincipal();

        JsonResponse::sendValue($this->organizations->getPendingUsers($principal));
    }

    public function acceptUser(): void
    {
        $request = JsonRequest::fromGlobals();
        JsonRequest::requireFields($request, ['username']);
        $principal = $this->authenticator->requirePrincipal();

        JsonResponse::sendValue(
            $this->organizations->acceptUser($principal, (string) $request['username'])
        );
    }

    public function getPendingOrganizations(): void
    {
        $principal = $this->authenticator->requirePrincipal();
        JsonResponse::sendValue($this->organizations->getPendingOrganizations($principal));
    }

    public function acceptOrganization(): void
    {
        $request = JsonRequest::fromGlobals();
        JsonRequest::requireFields($request, ['oraganizationID']);
        $principal = $this->authenticator->requirePrincipal();
        $organizationId = filter_var($request['oraganizationID'], FILTER_VALIDATE_INT);
        if ($organizationId === false) {
            throw new ClientInputException('Organization ID must be an integer.');
        }

        JsonResponse::sendValue($this->organizations->acceptOrganization($principal, $organizationId));
    }
}
