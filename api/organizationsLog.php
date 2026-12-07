<?php
require_once __DIR__ . '/bootstrap.php';
\Vortex\Api\Http\JsonResponse::sendValue(
    \Vortex\Api\ApiFactory::organizationService()->listAcceptedOrganizations()
);
