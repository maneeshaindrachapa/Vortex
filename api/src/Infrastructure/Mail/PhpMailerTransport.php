<?php
declare(strict_types=1);

namespace Vortex\Api\Infrastructure\Mail;

use Vortex\Api\Application\Port\MailTransport;
use PHPMailer\PHPMailer\PHPMailer;
use RuntimeException;

final class PhpMailerTransport implements MailTransport
{
    public function __construct(private readonly array $settings)
    {
    }

    public function send(string $to, string $subject, string $body): void
    {
        $host = $this->setting('SMTP_HOST');
        $username = $this->setting('SMTP_USER');
        $password = $this->setting('SMTP_PASSWORD');
        $fromAddress = $this->setting('SMTP_FROM_ADDRESS');
        $fromName = $this->setting('SMTP_FROM_NAME');
        $port = filter_var($this->settings['SMTP_PORT'] ?? null, FILTER_VALIDATE_INT);
        $encryption = strtolower($this->setting('SMTP_ENCRYPTION'));

        if (
            $port === false
            || $port < 1
            || $port > 65535
            || !in_array($encryption, ['ssl', 'tls'], true)
            || filter_var($fromAddress, FILTER_VALIDATE_EMAIL) === false
        ) {
            throw new RuntimeException('SMTP configuration is incomplete or invalid.');
        }

        $mailer = new PHPMailer(true);
        $mailer->isSMTP();
        $mailer->Host = $host;
        $mailer->SMTPAuth = true;
        $mailer->Username = $username;
        $mailer->Password = $password;
        $mailer->SMTPSecure = $encryption;
        $mailer->Port = $port;
        $mailer->Timeout = 15;
        $mailer->setFrom($fromAddress, $fromName);
        $mailer->addAddress($to);
        $mailer->Subject = $subject;
        $mailer->Body = $body;

        if (!$mailer->send()) {
            throw new RuntimeException('Mail delivery failed.');
        }
    }

    private function setting(string $key): string
    {
        $value = $this->settings[$key] ?? null;
        if (!is_string($value) || trim($value) === '') {
            throw new RuntimeException('SMTP configuration is incomplete or invalid.');
        }

        return $key === 'SMTP_PASSWORD' ? $value : trim($value);
    }
}
