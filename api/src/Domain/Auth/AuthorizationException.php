<?php
declare(strict_types=1);

namespace Vortex\Api\Domain\Auth;

use RuntimeException;

final class AuthorizationException extends RuntimeException
{
    public function __construct(public readonly int $statusCode)
    {
        parent::__construct($statusCode === 401 ? 'Authentication required.' : 'Forbidden.');
    }

    public static function unauthorized(): self
    {
        return new self(401);
    }

    public static function forbidden(): self
    {
        return new self(403);
    }
}
