<?php
declare(strict_types=1);

namespace Vortex\Api\Tests\Contract;

use PHPUnit\Framework\TestCase;
use RuntimeException;

final class EndpointRequestTest extends TestCase
{
    private mixed $server = null;
    private int $port;
    private string $logFile = '';
    private string|false $originalApiBasePath = false;

    protected function setUp(): void
    {
        parent::setUp();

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
            '%s/.endpoint-request-server-%d-%s.log',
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
            throw new RuntimeException('Unable to start the endpoint test server.');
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

        parent::tearDown();
    }

    public function testEveryEndpointPathResolvesAtRootAndConfiguredMount(): void
    {
        foreach ($this->loadContracts() as $path => $contract) {
            $expectedStatus = $contract['method'] === 'POST' ? 400 : 405;
            foreach (['/' . $path, '/vortex/api/' . $path] as $mountPath) {
                $response = $this->request($mountPath . '?contract=1', 'POST', '{');

                self::assertSame(
                    $expectedStatus,
                    $response['status'],
                    sprintf('%s should resolve through the public entrypoint.', $mountPath)
                );
                self::assertSame(
                    'application/json; charset=utf-8',
                    $response['headers']['content-type'] ?? null,
                    sprintf('%s should return a JSON error response.', $mountPath)
                );
            }
        }
    }

    public function testPrivateSourceAndEnvironmentPathsAreNotPublic(): void
    {
        foreach (['/src/', '/vendor/', '/tests/', '/.env.example'] as $path) {
            $response = $this->request($path, 'GET', '');

            self::assertSame(404, $response['status'], sprintf('%s must not be web-accessible.', $path));
        }
    }

    public function testMalformedJsonReturnsClientErrorBeforeDatabaseAccess(): void
    {
        foreach ($this->loadContracts() as $path => $contract) {
            if ($contract['method'] === 'POST') {
                $this->assertEndpointResponse($path, '{');
            }
        }
    }

    public function testMissingRequiredFieldReturnsClientErrorBeforeDatabaseAccess(): void
    {
        foreach ($this->loadContracts() as $path => $contract) {
            if ($contract['method'] === 'POST' && $contract['inputFields'] !== []) {
                $this->assertEndpointResponse($path, '{}');
            }
        }
    }

    private function assertEndpointResponse(string $path, string $requestBody): void
    {
        $response = $this->request('/' . $path, 'POST', $requestBody);

        self::assertSame(400, $response['status'], sprintf('%s should reject invalid request bodies.', $path));
        self::assertSame(
            ['error' => 'Invalid request body'],
            json_decode($response['body'], true, 512, JSON_THROW_ON_ERROR)
        );
    }

    private function request(string $path, string $method, string $requestBody): array
    {
        $request = curl_init(sprintf('http://127.0.0.1:%d%s', $this->port, $path));
        $responseHeaders = [];
        curl_setopt_array($request, [
            CURLOPT_CUSTOMREQUEST => $method,
            CURLOPT_POSTFIELDS => $requestBody === '' ? null : $requestBody,
            CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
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

        return [
            'status' => curl_getinfo($request, CURLINFO_RESPONSE_CODE),
            'body' => $body,
            'headers' => $responseHeaders,
        ];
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

        throw new RuntimeException('The endpoint test server did not start: ' . file_get_contents($this->logFile));
    }
}
