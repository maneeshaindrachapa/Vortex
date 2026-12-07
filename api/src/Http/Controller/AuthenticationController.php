<?php
declare(strict_types=1);

namespace Vortex\Api\Http\Controller;

use stdClass;
use Vortex\Api\Application\Service\AuthenticationService;
use Vortex\Api\Domain\Auth\AuthenticatedPrincipal;
use Vortex\Api\Http\ClientInputException;
use Vortex\Api\Http\JsonRequest;
use Vortex\Api\Http\JsonResponse;
use Vortex\Api\Http\RequestAuthenticator;

final class AuthenticationController
{
    public function __construct(
        private readonly AuthenticationService $authentication,
        private readonly RequestAuthenticator $authenticator
    ) {
    }

    public function login(): void
    {
        $request = JsonRequest::fromGlobals();
        JsonRequest::requireFields($request, ['username', 'password']);
        if (!is_string($request['username']) || !is_string($request['password'])) {
            throw new ClientInputException('Username and password must be strings.');
        }

        $result = $this->authentication->login($request['username'], $request['password']);
        if (is_array($result) || $result === '-1') {
            JsonResponse::sendValue($result);
        } else {
            JsonResponse::sendText($result);
        }
    }

    public function signup(): void
    {
        $request = JsonRequest::fromGlobals();
        JsonRequest::requireFields(
            $request,
            ['username', 'firstname', 'lastname', 'password', 'email', 'organizationID']
        );

        JsonResponse::sendText($this->authentication->registerUser($request));
    }

    public function registerCompany(): void
    {
        $request = JsonRequest::fromGlobals();
        JsonRequest::requireFields(
            $request,
            [
                'username',
                'firstname',
                'lastname',
                'password',
                'email',
                'organizationRegNo',
                'organizationName',
                'organizationAddress',
            ]
        );

        $result = $this->authentication->registerCompany($request);
        if ($result === '7') {
            JsonResponse::sendValue($result);
        } else {
            JsonResponse::sendText($result);
        }
    }

    public function getUserDetails(): void
    {
        $request = JsonRequest::fromGlobals();
        JsonRequest::requireFields($request, ['username']);
        $principal = $this->authenticator->requirePrincipal();

        JsonResponse::sendValue($this->authentication->getUserDetails($principal));
    }

    public function editProfile(): void
    {
        $request = JsonRequest::fromGlobals();
        JsonRequest::requireFields(
            $request,
            ['username', 'userDetails.firstname', 'userDetails.lastname', 'userDetails.email']
        );
        $principal = $this->authenticator->requirePrincipal();
        $details = $request['userDetails'];
        if (!$details instanceof stdClass) {
            throw new ClientInputException('User details must be an object.');
        }

        JsonResponse::sendValue(
            $this->authentication->updateProfile($principal, get_object_vars($details))
        );
    }
}
