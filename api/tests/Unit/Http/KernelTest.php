<?php
declare(strict_types=1);

namespace Vortex\Api\Tests\Unit\Http;

use PHPUnit\Framework\TestCase;
use Vortex\Api\Bootstrap\ApiFactory;
use Vortex\Api\Domain\Auth\AuthorizationException;
use Vortex\Api\Http\ClientInputException;
use Vortex\Api\Http\Kernel;
use Vortex\Api\Http\Router;

final class KernelTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        http_response_code(200);
        header_remove();
    }

    public function testOptionsMethodIsHandledAsCorsPreflight(): void
    {
        $previousRequestMethod = $_SERVER['REQUEST_METHOD'] ?? null;
        $_SERVER['REQUEST_METHOD'] = 'POST';

        try {
            ob_start();
            (new Kernel(new Router([])))->handle('OPTIONS', '/unregistered.php');
            $body = ob_get_clean();

            self::assertSame('', $body);
            self::assertSame(204, http_response_code());
        } finally {
            if ($previousRequestMethod === null) {
                unset($_SERVER['REQUEST_METHOD']);
            } else {
                $_SERVER['REQUEST_METHOD'] = $previousRequestMethod;
            }
            http_response_code(200);
        }
    }

    public function testApiFactoryCanCreatePreflightKernelWithoutDatabaseConfiguration(): void
    {
        $previousHost = getenv('DB_HOST');
        putenv('DB_HOST');

        try {
            ApiFactory::kernel()->handle('OPTIONS', '/unregistered.php');

            self::assertSame(204, http_response_code());
        } finally {
            if ($previousHost === false) {
                putenv('DB_HOST');
            } else {
                putenv('DB_HOST=' . $previousHost);
            }
            http_response_code(200);
        }
    }

    public function testClientInputExceptionsMapToLegacyBadRequestResponse(): void
    {
        $router = new Router([
            'invalid.php' => ['POST' => static function (): never {
                throw new ClientInputException('invalid');
            }],
        ]);

        ob_start();
        (new Kernel($router))->handle('POST', '/invalid.php');
        $body = ob_get_clean();

        self::assertSame('{"error":"Invalid request body"}', $body);
        self::assertSame(400, http_response_code());
        http_response_code(200);
    }

    public function testAuthorizationExceptionsMapToLegacyForbiddenResponse(): void
    {
        $router = new Router([
            'forbidden.php' => ['GET' => static function (): never {
                throw AuthorizationException::forbidden();
            }],
        ]);

        ob_start();
        (new Kernel($router))->handle('GET', '/forbidden.php');
        $body = ob_get_clean();

        self::assertSame('{"error":"Forbidden"}', $body);
        self::assertSame(403, http_response_code());
        http_response_code(200);
    }
}
