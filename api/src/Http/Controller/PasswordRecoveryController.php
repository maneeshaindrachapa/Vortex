<?php
declare(strict_types=1);

namespace Vortex\Api\Http\Controller;

use Vortex\Api\Application\Service\PasswordRecoveryService;
use Vortex\Api\Http\ClientInputException;
use Vortex\Api\Http\JsonRequest;
use Vortex\Api\Http\JsonResponse;
use Vortex\Api\Http\RequestAuthenticator;

final class PasswordRecoveryController
{
    public function __construct(
        private readonly PasswordRecoveryService $passwords,
        private readonly RequestAuthenticator $authenticator
    ) {
    }

    public function changeAuthenticatedPassword(): void
    {
        $request = JsonRequest::fromGlobals();
        JsonRequest::requireFields(
            $request,
            ['username', 'passwordDetails.currentPassword', 'passwordDetails.newPassword']
        );
        $principal = $this->authenticator->requirePrincipal();
        $passwordDetails = $request['passwordDetails'];
        if (is_object($passwordDetails)) {
            $passwordDetails = get_object_vars($passwordDetails);
        }
        JsonRequest::requireFields(
            ['passwordDetails' => $passwordDetails],
            ['passwordDetails.currentPassword', 'passwordDetails.newPassword']
        );
        if (
            !is_array($passwordDetails)
            || !is_string($passwordDetails['currentPassword'] ?? null)
            || !is_string($passwordDetails['newPassword'] ?? null)
        ) {
            throw new ClientInputException('Password fields are invalid.');
        }

        $updated = $this->passwords->changeAuthenticatedPassword(
            $principal,
            $passwordDetails['currentPassword'],
            $passwordDetails['newPassword']
        );
        JsonResponse::sendValue($updated ? '1' : '0');
    }

    public function requestReset(): void
    {
        $request = JsonRequest::fromGlobals();
        JsonRequest::requireFields($request, ['email']);
        if (!is_string($request['email'])) {
            throw new ClientInputException('Email must be a string.');
        }

        $sent = $this->passwords->requestReset(trim($request['email']));
        JsonResponse::sendValue($sent ? '0' : '-1');
    }

    public function verifyCode(): void
    {
        $request = JsonRequest::fromGlobals();
        JsonRequest::requireFields($request, ['email', 'code']);
        $code = $request['code'];
        if (!is_string($request['email']) || (!is_string($code) && !is_int($code))) {
            throw new ClientInputException('Recovery code fields are invalid.');
        }

        JsonResponse::sendValue(
            $this->passwords->verifyCode(trim($request['email']), (string) $code)
        );
    }

    public function completeReset(): void
    {
        $request = JsonRequest::fromGlobals();
        JsonRequest::requireFields($request, ['email', 'code', 'password']);
        if (
            !is_string($request['email'])
            || (!is_string($request['code']) && !is_int($request['code']))
            || !is_string($request['password'])
        ) {
            throw new ClientInputException('Password recovery fields are invalid.');
        }

        $updated = $this->passwords->completeReset(
            trim($request['email']),
            (string) $request['code'],
            $request['password']
        );
        JsonResponse::sendValue($updated);
    }
}
