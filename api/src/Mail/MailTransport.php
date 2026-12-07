<?php
declare(strict_types=1);

namespace Vortex\Api\Mail;

interface MailTransport
{
    public function send(string $to, string $subject, string $body): void;
}
