<?php
declare(strict_types=1);

namespace Vortex\Api\Application\Port;

interface MailTransport
{
    public function send(string $to, string $subject, string $body): void;
}
