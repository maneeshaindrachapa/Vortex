<?php
require_once __DIR__ . '/bootstrap.php';
$principal = \Vortex\Api\ApiFactory::requestAuthenticator()->requirePrincipal();
\Vortex\Api\Http\JsonResponse::sendValue(
    \Vortex\Api\ApiFactory::organizationService()->getPendingOrganizations($principal)
);
