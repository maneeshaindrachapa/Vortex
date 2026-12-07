<?php
require_once __DIR__ . '/../bootstrap.php';

$request = \Vortex\Api\Http\JsonRequest::fromGlobals();
\Vortex\Api\Http\JsonRequest::requireFields($request, ['organizationID', 'ballotID', 'username']);
$principal = \Vortex\Api\ApiFactory::requestAuthenticator()->requirePrincipal();
$organizationId = filter_var($request['organizationID'], FILTER_VALIDATE_INT);
$ballotId = filter_var($request['ballotID'], FILTER_VALIDATE_INT);
if ($organizationId === false || $ballotId === false || !is_string($request['username'])) {
    throw new \Vortex\Api\Http\ClientInputException('Voter removal fields are invalid.');
}
\Vortex\Api\Http\JsonResponse::sendValue(
    \Vortex\Api\ApiFactory::ballotService()->removeVoter($principal, $ballotId, $request['username'])
);
