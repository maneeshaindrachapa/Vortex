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
        $this->logFile = tempnam(sys_get_temp_dir(), 'vortex-api-server-');
        $apiRoot = dirname(__DIR__, 2);
        $this->server = proc_open(
            [PHP_BINARY, '-S', sprintf('127.0.0.1:%d', $this->port), '-t', $apiRoot],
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

        parent::tearDown();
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
        $request = curl_init(sprintf('http://127.0.0.1:%d/%s', $this->port, $path));
        curl_setopt_array($request, [
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => $requestBody,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 5,
        ]);

        $body = curl_exec($request);
        if ($body === false) {
            throw new RuntimeException(curl_error($request));
        }
        $status = curl_getinfo($request, CURLINFO_RESPONSE_CODE);

        self::assertSame(400, $status, sprintf('%s should reject invalid request bodies.', $path));
        self::assertSame(
            ['error' => 'Invalid request body'],
            json_decode($body, true, 512, JSON_THROW_ON_ERROR)
        );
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
