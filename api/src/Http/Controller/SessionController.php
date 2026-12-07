<?php
declare(strict_types=1);

namespace Vortex\Api\Http\Controller;

use Vortex\Api\Application\Auth\TokenService;
use Vortex\Api\Http\JsonRequest;
use Vortex\Api\Http\JsonResponse;
use Vortex\Api\Http\RequestAuthenticator;

final class SessionController
{
    public function __construct(
        private readonly RequestAuthenticator $authenticator,
        private readonly TokenService $tokens
    ) {
    }

    public function logout(): void
    {
        JsonRequest::fromGlobals();
        $this->authenticator->requirePrincipal();
        $this->tokens->revoke($this->authenticator->requireToken());
        JsonResponse::sendValue(true);
    }
}
