<?php
declare(strict_types=1);

namespace Vortex\Api\Tests\Contract;

use RuntimeException;
use Vortex\Api\Infrastructure\Persistence\OrganizationRepository;
use Vortex\Api\Infrastructure\Persistence\UserRepository;
use Vortex\Api\Tests\Support\DatabaseTestCase;

final class EndpointAuthorizationTest extends DatabaseTestCase
{
    private mixed $server = null;
    private int $port;
    private string $logFile = '';
    private string|false $originalApiBasePath = false;

    protected function setUp(): void
    {
        parent::setUp();

        putenv('CORS_ALLOWED_ORIGINS=https://client.example.test');
        $listener = stream_socket_server('tcp://127.0.0.1:0', $errorCode, $errorMessage);
        if ($listener === false) {
            throw new RuntimeException(sprintf('Unable to allocate an endpoint test port: %s', $errorMessage));
        }

        $address = stream_socket_get_name($listener, false);
        fclose($listener);
        if ($address === false) {
            throw new RuntimeException('Unable to determine the endpoint test port.');
        }

        $this->port = (int) substr($address, strrpos($address, ':') + 1);
        $this->logFile = sprintf(
            '%s/.endpoint-authorization-server-%d-%s.log',
            __DIR__,
            getmypid(),
            bin2hex(random_bytes(6))
        );
        $this->originalApiBasePath = getenv('API_BASE_PATH');
        putenv('API_BASE_PATH=/vortex/api');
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
            throw new RuntimeException('Unable to start the endpoint authorization test server.');
        }

        $this->waitForServer();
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
        if ($this->originalApiBasePath === false) {
            putenv('API_BASE_PATH');
        } else {
            putenv('API_BASE_PATH=' . $this->originalApiBasePath);
        }
        putenv('CORS_ALLOWED_ORIGINS');

        parent::tearDown();
    }

    public function testEveryEndpointDeclaresAnAuthorizationPolicy(): void
    {
        foreach ($this->loadContracts() as $contract) {
            self::assertContains(
                $contract['authorization'] ?? null,
                ['public', 'protected', 'recovery-code']
            );
        }
    }

    public function testPrivateAccountOrganizationAndVotingEndpointsRejectMissingBearerTokens(): void
    {
        $routes = [
            ['getUserDetails.php', 'POST', '{"username":"employee-1"}'],
            ['editProfile.php', 'POST', '{"username":"employee-1","userDetails":{"firstname":"Mila","lastname":"User","email":"mila@example.test"}}'],
            ['changePassword.php', 'POST', '{"username":"employee-1","passwordDetails":{"currentPassword":"old-password","newPassword":"new-password"}}'],
            ['sendMail.php', 'POST', '{"username":"employee-1","votingballotID":1}'],
            ['acceptUser.php', 'POST', '{"username":"employee-1"}'],
            ['acceptOrganization.php', 'POST', '{"oraganizationID":1}'],
            ['getUnacceptedUsers.php', 'POST', '{"username":"manager-1"}'],
            ['getUnacceptedOrganizations.php', 'GET', ''],
            ['getRequestNo.php', 'POST', '{"username":"manager-1"}'],
            ['createBallot.php', 'POST', '{"username":"manager-1","ballotName":"Test","ballotDescription":"Test","startDate":"2035-01-01","startTime":"09:00:00","holdingHours":1,"url":"","noOfOptions":1,"ballotOptionsContainer":{"0":"Yes"}}'],
            ['getVotingBallots.php', 'POST', '{"username":"manager-1"}'],
            ['removeBallot.php', 'POST', '{"votingballotID":1}'],
            ['checkSec.php', 'POST', '{"votingballotID":1,"publicSecurityKey":"key","privateSecurityKey":"key","username":"employee-1"}'],
            ['AddUsersToVotingBallot/addUsers.php', 'POST', '{"username":"employee-1","ballotID":1}'],
            ['AddUsersToVotingBallot/getUsers.php', 'POST', '{"organizationID":1,"ballotID":1}'],
            ['AddUsersToVotingBallot/getVoters.php', 'POST', '{"organizationID":1,"ballotID":1}'],
            ['AddUsersToVotingBallot/removeVoters.php', 'POST', '{"organizationID":1,"ballotID":1,"username":"employee-1"}'],
            ['EmployeeVotings/AddEmployeeVote.php', 'POST', '{"username":"employee-1","votingballotID":1,"votingoptionID":1}'],
            ['EmployeeVotings/getEmployeeVotingBallots.php', 'POST', '{"username":"employee-1"}'],
            ['EmployeeVotings/getResults.php', 'POST', '{"votingballotID":1,"votingoptionIDs":[]}'],
            ['EmployeeVotings/getVotingOptions.php', 'POST', '{"votingballotID":1}'],
            ['logout.php', 'POST', '{}'],
        ];

        foreach ($routes as [$path, $method, $body]) {
            $response = $this->request($path, $method, $body);
            self::assertSame(401, $response['status'], sprintf('%s must reject a missing token.', $path));
        }
    }

    public function testPublicLoginAndApprovedOrganizationListRemainUnauthenticated(): void
    {
        $organizationId = (new OrganizationRepository($this->database))->create([
            'organizationRegNo' => 'ORG-PENDING-LOGIN',
            'organizationName' => 'Pending Login Organization',
            'organizationAddress' => '1 Main Street',
            'organizationAccepted' => 0,
        ]);
        (new UserRepository($this->database))->create([
            'username' => 'pending-user',
            'firstname' => 'Mila',
            'lastname' => 'User',
            'password' => password_hash('correct-password', PASSWORD_DEFAULT),
            'email' => 'pending-user@example.test',
            'type' => 1,
            'organizationID' => $organizationId,
            'accepted' => 0,
        ]);

        $login = $this->request('login.php', 'POST', '{"username":"missing-user","password":"wrong-password"}');
        $pendingLogin = $this->request(
            'login.php',
            'POST',
            '{"username":"pending-user","password":"correct-password"}'
        );
        $organizations = $this->request('organizationsLog.php', 'GET');

        self::assertSame(200, $login['status']);
        self::assertSame('-2', $login['body']);
        self::assertSame('text/plain; charset=utf-8', $login['headers']['content-type'] ?? null);
        self::assertSame(200, $pendingLogin['status']);
        self::assertSame('"-1"', $pendingLogin['body']);
        self::assertSame('application/json; charset=utf-8', $pendingLogin['headers']['content-type'] ?? null);
        self::assertSame(200, $organizations['status']);
        self::assertSame([], json_decode($organizations['body'], true, 512, JSON_THROW_ON_ERROR));
    }

    public function testInvalidRegistrationsRemainPlainTextStatusResponses(): void
    {
        $invalidUser = $this->request(
            'signup.php',
            'POST',
            json_encode([
                'username' => 'new-user',
                'firstname' => 'Mila',
                'lastname' => 'User',
                'password' => 'long-password',
                'email' => 'invalid-email',
                'organizationID' => 1,
            ], JSON_THROW_ON_ERROR)
        );
        $invalidCompany = $this->request(
            'registerCompany.php',
            'POST',
            json_encode([
                'username' => 'new-company',
                'firstname' => 'Mila',
                'lastname' => 'Manager',
                'password' => 'long-password',
                'email' => 'invalid-email',
                'organizationRegNo' => 'ORG-INVALID',
                'organizationName' => 'Invalid Company',
                'organizationAddress' => '1 Main Street',
            ], JSON_THROW_ON_ERROR)
        );

        foreach ([$invalidUser, $invalidCompany] as $response) {
            self::assertSame(200, $response['status']);
            self::assertSame('3', $response['body']);
            self::assertSame('text/plain; charset=utf-8', $response['headers']['content-type'] ?? null);
        }
    }

    public function testOptionsPreflightIsUnauthenticatedAndRestrictsOrigins(): void
    {
        $allowed = $this->request('getUserDetails.php', 'OPTIONS', '', [
            'Origin: https://client.example.test',
        ]);
        $blocked = $this->request('getUserDetails.php', 'OPTIONS', '', [
            'Origin: https://untrusted.example.test',
        ]);

        self::assertSame(204, $allowed['status']);
        self::assertSame('https://client.example.test', $allowed['headers']['access-control-allow-origin'] ?? null);
        self::assertStringContainsString('Authorization', $allowed['headers']['access-control-allow-headers'] ?? '');
        self::assertSame(204, $blocked['status']);
        self::assertArrayNotHasKey('access-control-allow-origin', $blocked['headers']);
    }

    private function request(string $path, string $method, string $body = '', array $headers = []): array
    {
        $request = curl_init(sprintf('http://127.0.0.1:%d/%s', $this->port, $path));
        $responseHeaders = [];
        $requestHeaders = array_merge(['Content-Type: application/json'], $headers);
        curl_setopt_array($request, [
            CURLOPT_CUSTOMREQUEST => $method,
            CURLOPT_POSTFIELDS => $body === '' ? null : $body,
            CURLOPT_HTTPHEADER => $requestHeaders,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 5,
            CURLOPT_HEADERFUNCTION => static function ($handle, string $line) use (&$responseHeaders): int {
                $separator = strpos($line, ':');
                if ($separator !== false) {
                    $responseHeaders[strtolower(trim(substr($line, 0, $separator)))] = trim(substr($line, $separator + 1));
                }

                return strlen($line);
            },
        ]);

        $body = curl_exec($request);
        if ($body === false) {
            throw new RuntimeException(curl_error($request));
        }
        $status = curl_getinfo($request, CURLINFO_RESPONSE_CODE);

        return ['status' => $status, 'body' => $body, 'headers' => $responseHeaders];
    }

    private function loadContracts(): array
    {
        return require dirname(__DIR__) . '/fixtures/endpoint-contracts.php';
    }

    private function waitForServer(): void
    {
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

        throw new RuntimeException('The endpoint authorization test server did not start: ' . file_get_contents($this->logFile));
    }
}
