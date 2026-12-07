<?php
declare(strict_types=1);

namespace Vortex\Api\Tests\Contract;

use PHPUnit\Framework\TestCase;
use Vortex\Api\Bootstrap\ApiFactory;

final class EndpointInventoryTest extends TestCase
{
    public function testRegisteredRoutesMatchEveryEndpointContractExactlyOnce(): void
    {
        $contracts = $this->loadContracts();
        $actual = [];
        foreach (ApiFactory::router()->routeDefinitions() as $path => $methods) {
            foreach ($methods as $method => $_handler) {
                $actual[] = $path . ' ' . $method;
            }
        }

        $expected = [];
        foreach ($contracts as $path => $contract) {
            $expected[] = $path . ' ' . $contract['method'];
        }
        sort($expected);
        sort($actual);

        self::assertCount(count(array_unique($actual)), $actual, 'A path/method pair is registered more than once.');
        self::assertSame($expected, $actual);
    }

    public function testContractsDescribeMethodInputsResponsesAndMalformedJsonBehavior(): void
    {
        foreach ($this->loadContracts() as $contract) {
            self::assertContains($contract['method'], ['GET', 'POST']);
            self::assertIsArray($contract['inputFields']);
            self::assertNotSame('', $contract['successShape']);
            if ($contract['method'] === 'POST') {
                self::assertSame(400, $contract['malformedJson']['status']);
                self::assertSame(['error' => 'Invalid request body'], $contract['malformedJson']['body']);
            } else {
                self::assertNull($contract['malformedJson']);
            }
        }
    }

    private function loadContracts(): array
    {
        $path = dirname(__DIR__) . '/fixtures/endpoint-contracts.php';
        self::assertFileExists($path, 'The endpoint contract fixture has not been created.');

        return require $path;
    }
}
