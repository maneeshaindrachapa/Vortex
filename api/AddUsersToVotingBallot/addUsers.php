<?php
require_once __DIR__ . '/../bootstrap.php';

$request = \Vortex\Api\Http\JsonRequest::fromGlobals();
\Vortex\Api\Http\JsonRequest::requireFields($request, ['username', 'ballotID']);
$principal = \Vortex\Api\ApiFactory::requestAuthenticator()->requirePrincipal();
$ballotId = filter_var($request['ballotID'], FILTER_VALIDATE_INT);
if (!is_string($request['username']) || $ballotId === false) {
    throw new \Vortex\Api\Http\ClientInputException('Voter assignment fields are invalid.');
}
\Vortex\Api\Http\JsonResponse::sendValue(
    \Vortex\Api\ApiFactory::ballotService()->assignVoter($principal, $ballotId, $request['username']) ? '0' : '1'
);
