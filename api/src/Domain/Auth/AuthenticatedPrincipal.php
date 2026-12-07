<?php
declare(strict_types=1);

namespace Vortex\Api\Domain\Auth;

final readonly class AuthenticatedPrincipal
{
    public function __construct(
        public string $username,
        public int $type,
        public ?int $organizationId,
        public bool $accepted
    ) {
    }
}
