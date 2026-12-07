<?php
declare(strict_types=1);

require_once __DIR__ . '/vendor/autoload.php';

if (\Vortex\Api\Http\Kernel::initializeLegacyRequest()) {
    exit;
}
