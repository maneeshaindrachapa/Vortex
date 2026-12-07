<?php
declare(strict_types=1);

namespace Vortex\Api\Tests\Contract;

use PHPUnit\Framework\TestCase;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;

final class EndpointInventoryTest extends TestCase
{
    public function testEveryFirstPartyEndpointHasAContractEntry(): void
    {
        $contracts = $this->loadContracts();
        $apiRoot = dirname(__DIR__, 2);
        $actual = [];

        $files = new RecursiveIteratorIterator(
            new RecursiveDirectoryIterator($apiRoot, RecursiveDirectoryIterator::SKIP_DOTS)
        );

        foreach ($files as $file) {
            if (!$file->isFile() || $file->getExtension() !== 'php') {
                continue;
            }

            $relativePath = str_replace(DIRECTORY_SEPARATOR, '/', substr($file->getPathname(), strlen($apiRoot) + 1));
            if (
                str_starts_with($relativePath, 'PHPMailer/')
                || str_starts_with($relativePath, 'tests/')
                || str_starts_with($relativePath, 'src/')
                || str_starts_with($relativePath, 'vendor/')
                || in_array($relativePath, ['Crud.php', 'DbConfig.php', 'Validations.php', 'bootstrap.php'], true)
            ) {
                continue;
            }

            $actual[] = $relativePath;
        }

        $expected = array_keys($contracts);
        sort($expected);
        sort($actual);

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
