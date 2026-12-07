<?php
require_once __DIR__ . '/../bootstrap.php';

$request = \Vortex\Api\Http\JsonRequest::fromGlobals();
\Vortex\Api\Http\JsonRequest::requireFields($request, ['organizationID', 'ballotID']);
$principal = \Vortex\Api\ApiFactory::requestAuthenticator()->requirePrincipal();
$organizationId = filter_var($request['organizationID'], FILTER_VALIDATE_INT);
$ballotId = filter_var($request['ballotID'], FILTER_VALIDATE_INT);
if ($organizationId === false || $ballotId === false) {
    throw new \Vortex\Api\Http\ClientInputException('Organization and ballot IDs must be integers.');
}
\Vortex\Api\Http\JsonResponse::sendValue(
    \Vortex\Api\ApiFactory::ballotService()->listVoters($principal, $organizationId, $ballotId)
);
