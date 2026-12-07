<?php
declare(strict_types=1);

namespace Vortex\Api\Tests\Unit\Http;

use PHPUnit\Framework\TestCase;
use Vortex\Api\Http\ClientInputException;
use Vortex\Api\Http\JsonRequest;

final class JsonRequestTest extends TestCase
{
    public function testDecodesJsonObject(): void
    {
        $this->assertRequestBoundaryIsAvailable();

        $request = JsonRequest::fromJson('{"username":"mila","userDetails":{"email":"mila@example.test"}}');

        self::assertSame('mila', $request['username']);
        self::assertSame('mila@example.test', $request['userDetails']->email);
    }

    public function testRejectsMalformedEmptyAndNonObjectJson(): void
    {
        $this->assertRequestBoundaryIsAvailable();

        foreach (['{', '', '[]', '"value"', '42', 'null'] as $json) {
            try {
                JsonRequest::fromJson($json);
            } catch (ClientInputException) {
                continue;
            }

            self::fail('Request bodies must contain a valid JSON object.');
        }
    }

    public function testRejectsMissingRequiredFields(): void
    {
        $this->assertRequestBoundaryIsAvailable();

        $this->expectException(ClientInputException::class);

        JsonRequest::requireFields(['username' => 'mila'], ['username', 'password']);
    }

    public function testAcceptsPresentRequiredFields(): void
    {
        $this->assertRequestBoundaryIsAvailable();

        $result = JsonRequest::requireFields(
            ['username' => 'mila', 'password' => 'secret'],
            ['username', 'password']
        );

        self::assertNull($result);
    }

    public function testRejectsMissingNestedRequiredFields(): void
    {
        $this->assertRequestBoundaryIsAvailable();

        $this->expectException(ClientInputException::class);

        JsonRequest::requireFields(
            ['userDetails' => (object) ['firstname' => 'Mila']],
            ['userDetails.firstname', 'userDetails.email']
        );
    }

    public function testAcceptsPresentNestedRequiredFields(): void
    {
        $this->assertRequestBoundaryIsAvailable();

        try {
            $result = JsonRequest::requireFields(
                ['userDetails' => (object) ['firstname' => 'Mila', 'email' => 'mila@example.test']],
                ['userDetails.firstname', 'userDetails.email']
            );
        } catch (ClientInputException) {
            self::fail('Present nested request fields should be accepted.');
        }

        self::assertNull($result);
    }

    private function assertRequestBoundaryIsAvailable(): void
    {
        self::assertTrue(class_exists(JsonRequest::class), 'The shared JSON request boundary has not been implemented.');
        self::assertTrue(class_exists(ClientInputException::class), 'The typed client-input exception has not been implemented.');
    }
}
