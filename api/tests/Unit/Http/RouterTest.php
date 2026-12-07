<?php
declare(strict_types=1);

namespace Vortex\Api\Tests\Unit\Http;

use PHPUnit\Framework\TestCase;
use RuntimeException;
use Vortex\Api\Http\Router;

final class RouterTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        http_response_code(200);
        header_remove();
    }

    public function testRegisteredMethodAndPathInvokeOnlyTheirHandler(): void
    {
        $invoked = [];
        $router = new Router([
            'ballots.php' => [
                'GET' => static function () use (&$invoked): void {
                    $invoked[] = 'GET';
                },
                'POST' => static function () use (&$invoked): void {
                    $invoked[] = 'POST';
                },
            ],
        ]);

        $router->dispatch('POST', '/ballots.php');

        self::assertSame(['POST'], $invoked);
    }

    public function testUnknownPathReturnsNotFoundJsonAndStatus(): void
    {
        $router = new Router([
            'ballots.php' => ['GET' => static function (): void {
                self::fail('An unregistered path must not invoke a handler.');
            }],
        ]);

        ob_start();
        $router->dispatch('GET', '/missing.php');
        $body = ob_get_clean();

        self::assertSame('{"error":"Not found"}', $body);
        self::assertSame(404, http_response_code());
    }

    public function testKnownPathWithUnsupportedMethodReturnsMethodNotAllowedAndAllowHeader(): void
    {
        $response = $this->requestUnsupportedMethod();

        self::assertSame('{"error":"Method not allowed"}', $response['body']);
        self::assertSame(405, $response['status']);
        self::assertSame('GET', $response['headers']['allow'] ?? null);
    }

    public function testTraversalPathsDoNotDispatchRegisteredHandler(): void
    {
        $invoked = false;
        $router = new Router([
            'admin/users.php' => ['GET' => static function () use (&$invoked): void {
                $invoked = true;
            }],
        ]);

        foreach (['../admin/users.php', '%2e%2e/admin/users.php', '%2E%2E/admin/users.php'] as $path) {
            ob_start();
            $router->dispatch('GET', $path);
            $body = ob_get_clean();

            self::assertSame('{"error":"Not found"}', $body);
            self::assertSame(404, http_response_code());
            self::assertFalse($invoked);
            http_response_code(200);
        }
    }

    private function requestUnsupportedMethod(): array
    {
        $listener = stream_socket_server('tcp://127.0.0.1:0', $errorCode, $errorMessage);
        if ($listener === false) {
            throw new RuntimeException(sprintf('Unable to allocate a router test port: %s', $errorMessage));
        }
        $address = stream_socket_get_name($listener, false);
        fclose($listener);
        if ($address === false) {
            throw new RuntimeException('Unable to determine the router test port.');
        }

        $port = (int) substr($address, strrpos($address, ':') + 1);
        $serverScript = dirname(__DIR__, 2) . '/fixtures/router-test-server.php';
        $server = proc_open(
            [PHP_BINARY, '-S', sprintf('127.0.0.1:%d', $port), $serverScript],
            [
                0 => ['file', '/dev/null', 'r'],
                1 => ['file', '/dev/null', 'a'],
                2 => ['file', '/dev/null', 'a'],
            ],
            $pipes
        );
        if (!is_resource($server)) {
            throw new RuntimeException('Unable to start the router test server.');
        }

        try {
            $this->waitForServer($port);
            $context = stream_context_create([
                'http' => [
                    'method' => 'POST',
                    'ignore_errors' => true,
                    'timeout' => 5,
                ],
            ]);
            $body = file_get_contents(sprintf('http://127.0.0.1:%d/known.php', $port), false, $context);
            if ($body === false) {
                throw new RuntimeException('Unable to request the router test server.');
            }

            $headers = $http_response_header ?? [];
            $status = 0;
            $responseHeaders = [];
            foreach ($headers as $header) {
                if (preg_match('/^HTTP\/\S+ (\d+)/', $header, $matches) === 1) {
                    $status = (int) $matches[1];
                    continue;
                }
                $separator = strpos($header, ':');
                if ($separator !== false) {
                    $responseHeaders[strtolower(trim(substr($header, 0, $separator)))] =
                        trim(substr($header, $separator + 1));
                }
            }

            return ['body' => $body, 'status' => $status, 'headers' => $responseHeaders];
        } finally {
            $status = proc_get_status($server);
            if ($status['running']) {
                proc_terminate($server);
            }
            proc_close($server);
        }
    }

    private function waitForServer(int $port): void
    {
        for ($attempt = 0; $attempt < 50; $attempt++) {
            $connection = @stream_socket_client(
                sprintf('tcp://127.0.0.1:%d', $port),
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

        throw new RuntimeException('The router test server did not start.');
    }
}
