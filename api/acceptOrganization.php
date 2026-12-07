<?php
require_once __DIR__ . '/bootstrap.php';

$request = \Vortex\Api\Http\JsonRequest::fromGlobals();
\Vortex\Api\Http\JsonRequest::requireFields($request, ['oraganizationID']);
$principal = \Vortex\Api\ApiFactory::requestAuthenticator()->requirePrincipal();
$organizationId = filter_var($request['oraganizationID'], FILTER_VALIDATE_INT);
if ($organizationId === false) {
    throw new \Vortex\Api\Http\ClientInputException('Organization ID must be an integer.');
}
\Vortex\Api\Http\JsonResponse::sendValue(
    \Vortex\Api\ApiFactory::organizationService()->acceptOrganization($principal, $organizationId)
);