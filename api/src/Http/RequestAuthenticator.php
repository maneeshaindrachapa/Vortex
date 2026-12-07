<?php
declare(strict_types=1);

namespace Vortex\Api\Http;

use Vortex\Api\Application\Auth\TokenService;
use Vortex\Api\Domain\Auth\AuthenticatedPrincipal;
use Vortex\Api\Domain\Auth\AuthorizationException;

final class RequestAuthenticator
{
    public function __construct(private readonly TokenService $tokens)
    {
    }

    public function requirePrincipal(): AuthenticatedPrincipal
    {
        return $this->tokens->authenticate($this->requireToken());
    }

    public function requireToken(): string
    {
        $authorization = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
        if (!is_string($authorization) || preg_match('/^Bearer ([A-Za-z0-9_-]{43})$/i', $authorization, $matches) !== 1) {
            throw AuthorizationException::unauthorized();
        }

        return $matches[1];
    }
}
