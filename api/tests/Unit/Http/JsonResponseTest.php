<?php
declare(strict_types=1);

namespace Vortex\Api\Tests\Unit\Http;

use PHPUnit\Framework\TestCase;
use Vortex\Api\Http\JsonResponse;

final class JsonResponseTest extends TestCase
{
    public function testSendsJsonBodyAndStatus(): void
    {
        self::assertTrue(class_exists(JsonResponse::class), 'The shared JSON response boundary has not been implemented.');

        ob_start();
        JsonResponse::send(['error' => 'Invalid request body'], 400);
        $body = ob_get_clean();

        self::assertSame('{"error":"Invalid request body"}', $body);
        self::assertSame(400, http_response_code());
        http_response_code(200);
    }

    public function testPreservesJsonScalarResponseBodies(): void
    {
        self::assertTrue(class_exists(JsonResponse::class), 'The shared JSON response boundary has not been implemented.');

        ob_start();
        JsonResponse::sendValue('-1');
        $body = ob_get_clean();

        self::assertSame('"-1"', $body);
        http_response_code(200);
    }

    public function testCanPreserveLegacyPlainTextResponses(): void
    {
        self::assertTrue(class_exists(JsonResponse::class), 'The shared JSON response boundary has not been implemented.');

        ob_start();
        JsonResponse::sendText('1');
        $body = ob_get_clean();

        self::assertSame('1', $body);
        http_response_code(200);
    }
}
