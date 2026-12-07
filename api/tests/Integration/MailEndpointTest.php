<?php
declare(strict_types=1);

namespace Vortex\Api\Tests\Integration;

use RuntimeException;
use Vortex\Api\Domain\Auth\AuthenticatedPrincipal;
use Vortex\Api\Domain\Auth\AuthorizationException;
use Vortex\Api\Infrastructure\Database\PdoTransactionManager;
use Vortex\Api\Application\Auth\TokenService;
use Vortex\Api\Application\Service\SecurityKeyMailService;
use Vortex\Api\Application\Port\MailTransport;
use Vortex\Api\Infrastructure\Persistence\TokenRepository;
use Vortex\Api\Infrastructure\Persistence\BallotRepository;
use Vortex\Api\Infrastructure\Persistence\OrganizationRepository;
use Vortex\Api\Infrastructure\Persistence\UserRepository;
use Vortex\Api\Tests\Support\DatabaseTestCase;

final class MailEndpointTest extends DatabaseTestCase
{
    private UserRepository $users;
    private BallotRepository $ballots;
    private int $organizationId;
    private int $ballotId;
    private AuthenticatedPrincipal $employee;
    private object $mail;
    private SecurityKeyMailService $service;
    private mixed $server = null;
    private string $logFile = '';
    private int $port;
    private array $previousSmtpSettings = [];
    private string|false $previousApiBasePath = false;

    protected function setUp(): void
    {
        parent::setUp();

        $this->users = new UserRepository($this->database);
        $this->ballots = new BallotRepository($this->database);
        $organizations = new OrganizationRepository($this->database);
        $this->organizationId = $organizations->create([
            'organizationRegNo' => 'ORG-MAIL-1',
            'organizationName' => 'Mail Test Organization',
            'organizationAddress' => '1 Main Street',
            'organizationAccepted' => 1,
        ]);
        $this->users->create([
            'username' => 'mail-employee',
            'firstname' => 'Mila',
            'lastname' => 'User',
            'password' => password_hash('test-password', PASSWORD_DEFAULT),
            'email' => 'employee@example.test',
            'type' => 1,
            'organizationID' => $this->organizationId,
            'accepted' => 1,
        ]);
        $this->employee = new AuthenticatedPrincipal('mail-employee', 1, $this->organizationId, true);
        $this->ballotId = $this->ballots->create([
            'organizationID' => $this->organizationId,
            'votingBallotName' => 'Mail Test Ballot',
            'votingBallotDescription' => 'Mail test',
            'startDate' => '2035-01-01',
            'startTime' => '09:00:00',
            'endDate' => '2035-01-01',
            'endTime' => '10:00:00',
            'image' => '',
            'noOfOptions' => 1,
            'publicKey' => '123456',
        ]);
        $assignment = $this->database->prepare('INSERT INTO voters (username, votingBallotID) VALUES (?, ?)');
        $assignment->execute(['mail-employee', $this->ballotId]);
        $this->mail = new class implements MailTransport {
            public array $messages = [];

            public function send(string $to, string $subject, string $body): void
            {
                $this->messages[] = compact('to', 'subject', 'body');
            }
        };
        $this->service = new SecurityKeyMailService(
            new PdoTransactionManager($this->database),
            $this->users,
            $this->ballots,
            $this->mail
        );
    }

    protected function tearDown(): void
    {
        if (is_resource($this->server)) {
            $status = proc_get_status($this->server);
            if ($status['running']) {
                proc_terminate($this->server);
            }
            proc_close($this->server);
        }
        if ($this->logFile !== '' && is_file($this->logFile)) {
            unlink($this->logFile);
        }
        foreach ($this->previousSmtpSettings as $key => $value) {
            if ($value === false) {
                putenv($key);
            } else {
                putenv($key . '=' . $value);
            }
        }
        if ($this->previousApiBasePath === false) {
            putenv('API_BASE_PATH');
        } else {
            putenv('API_BASE_PATH=' . $this->previousApiBasePath);
        }

        parent::tearDown();
    }

    public function testSecurityKeysAreMailedOnlyToTheAssignedEmployeeAndOnlyTheirHashIsStored(): void
    {
        self::assertTrue($this->service->sendKeys($this->employee, $this->ballotId));
        self::assertCount(1, $this->mail->messages);
        self::assertSame('employee@example.test', $this->mail->messages[0]['to']);
        self::assertStringContainsString('123456', $this->mail->messages[0]['body']);
        self::assertMatchesRegularExpression('/Private Security Key: \d{6}/', $this->mail->messages[0]['body']);

        $storedHash = $this->database->query(
            "SELECT privateKey FROM voters WHERE username = 'mail-employee' AND votingBallotID = {$this->ballotId}"
        )->fetchColumn();
        self::assertNotFalse($storedHash);
        self::assertSame(32, strlen($storedHash));
        self::assertStringNotContainsString($storedHash, $this->mail->messages[0]['body']);
    }

    public function testEmployeeCannotSendSecurityMailForAnAssignmentFromAnotherOrganization(): void
    {
        $otherOrganizationId = (new OrganizationRepository($this->database))->create([
            'organizationRegNo' => 'ORG-MAIL-2',
            'organizationName' => 'Other Mail Organization',
            'organizationAddress' => '2 Main Street',
            'organizationAccepted' => 1,
        ]);
        $otherEmployee = new AuthenticatedPrincipal('other-employee', 1, $otherOrganizationId, true);
        $this->users->create([
            'username' => 'other-employee',
            'firstname' => 'Ari',
            'lastname' => 'User',
            'password' => password_hash('test-password', PASSWORD_DEFAULT),
            'email' => 'other@example.test',
            'type' => 1,
            'organizationID' => $otherOrganizationId,
            'accepted' => 1,
        ]);
        $assignment = $this->database->prepare('INSERT INTO voters (username, votingBallotID) VALUES (?, ?)');
        $assignment->execute(['other-employee', $this->ballotId]);

        $this->expectException(AuthorizationException::class);
        $this->service->sendKeys($otherEmployee, $this->ballotId);
    }

    public function testEmployeeCannotSendSecurityMailWithoutAnAssignment(): void
    {
        $this->users->create([
            'username' => 'unassigned-employee',
            'firstname' => 'Ari',
            'lastname' => 'User',
            'password' => password_hash('test-password', PASSWORD_DEFAULT),
            'email' => 'unassigned@example.test',
            'type' => 1,
            'organizationID' => $this->organizationId,
            'accepted' => 1,
        ]);
        $unassignedEmployee = new AuthenticatedPrincipal('unassigned-employee', 1, $this->organizationId, true);

        $this->expectException(AuthorizationException::class);
        $this->service->sendKeys($unassignedEmployee, $this->ballotId);
    }

    public function testMailFailureDoesNotLeaveAUsableKeyOnTheVoterAssignment(): void
    {
        $failingMail = new class implements MailTransport {
            public function send(string $to, string $subject, string $body): void
            {
                throw new RuntimeException('Mail delivery failed.');
            }
        };
        $service = new SecurityKeyMailService(
            new PdoTransactionManager($this->database),
            $this->users,
            $this->ballots,
            $failingMail
        );

        try {
            $service->sendKeys($this->employee, $this->ballotId);
            self::fail('A failed mail delivery must be reported.');
        } catch (RuntimeException $exception) {
            self::assertSame('Mail delivery failed.', $exception->getMessage());
        }

        self::assertNull($this->database->query(
            "SELECT privateKey FROM voters WHERE username = 'mail-employee' AND votingBallotID = {$this->ballotId}"
        )->fetchColumn());
    }

    public function testSecurityMailEndpointReturnsASafeErrorWhenSmtpIsNotConfigured(): void
    {
        $this->startServerWithoutSmtpHost();
        $token = (new TokenService(new TokenRepository($this->database)))->issue('mail-employee');
        $request = curl_init(sprintf('http://127.0.0.1:%d/sendMail.php', $this->port));
        curl_setopt_array($request, [
            CURLOPT_CUSTOMREQUEST => 'POST',
            CURLOPT_POSTFIELDS => json_encode([
                'username' => 'someone-else',
                'votingballotID' => $this->ballotId,
            ], JSON_THROW_ON_ERROR),
            CURLOPT_HTTPHEADER => [
                'Content-Type: application/json',
                'Authorization: Bearer ' . $token,
            ],
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 5,
        ]);
        $responseBody = curl_exec($request);
        if ($responseBody === false) {
            throw new RuntimeException(curl_error($request));
        }
        $status = curl_getinfo($request, CURLINFO_RESPONSE_CODE);
        $log = file_get_contents($this->logFile);

        self::assertSame(500, $status);
        self::assertSame('{"error":"Internal server error"}', $responseBody);
        self::assertIsString($log);
        self::assertStringNotContainsString('smtp-test-secret', $responseBody . $log);
        self::assertNull($this->database->query(
            "SELECT privateKey FROM voters WHERE username = 'mail-employee' AND votingBallotID = {$this->ballotId}"
        )->fetchColumn());
    }

    private function startServerWithoutSmtpHost(): void
    {
        $this->previousApiBasePath = getenv('API_BASE_PATH');
        putenv('API_BASE_PATH=');
        foreach ([
            'SMTP_HOST',
            'SMTP_PORT',
            'SMTP_USER',
            'SMTP_PASSWORD',
            'SMTP_ENCRYPTION',
            'SMTP_FROM_ADDRESS',
            'SMTP_FROM_NAME',
        ] as $name) {
            $this->previousSmtpSettings[$name] = getenv($name);
            putenv($name . '=' . ($name === 'SMTP_PASSWORD' ? 'smtp-test-secret' : ''));
        }

        $listener = stream_socket_server('tcp://127.0.0.1:0', $errorCode, $errorMessage);
        if ($listener === false) {
            throw new RuntimeException(sprintf('Unable to allocate a mail endpoint test port: %s', $errorMessage));
        }
        $address = stream_socket_get_name($listener, false);
        fclose($listener);
        if ($address === false) {
            throw new RuntimeException('Unable to determine the mail endpoint test port.');
        }
        $this->port = (int) substr($address, strrpos($address, ':') + 1);
        $this->logFile = sprintf(
            '%s/.mail-endpoint-server-%d-%s.log',
            __DIR__,
            getmypid(),
            bin2hex(random_bytes(6))
        );
        $publicRoot = dirname(__DIR__, 2) . '/public';
        $routerScript = $publicRoot . '/index.php';
        $this->server = proc_open(
            [PHP_BINARY, '-S', sprintf('127.0.0.1:%d', $this->port), '-t', $publicRoot, $routerScript],
            [
                0 => ['file', '/dev/null', 'r'],
                1 => ['file', $this->logFile, 'a'],
                2 => ['file', $this->logFile, 'a'],
            ],
            $pipes
        );
        if (!is_resource($this->server)) {
            throw new RuntimeException('Unable to start the mail endpoint test server.');
        }

        for ($attempt = 0; $attempt < 50; $attempt++) {
            $connection = @stream_socket_client(
                sprintf('tcp://127.0.0.1:%d', $this->port),
                $errorCode,
                $errorMessage,
                0.1
            );
            if ($connection !== false) {
                fclose($connection);

                return;
            }
            usleep(100_000);
        }

        throw new RuntimeException('The mail endpoint test server did not start: ' . file_get_contents($this->logFile));
    }
}
