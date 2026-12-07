<?php
require_once __DIR__ . '/bootstrap.php';

$request = \Vortex\Api\Http\JsonRequest::fromGlobals();
\Vortex\Api\Http\JsonRequest::requireFields($request, ['username', 'votingballotID']);
$principal = \Vortex\Api\ApiFactory::requestAuthenticator()->requirePrincipal();
$ballotId = filter_var($request['votingballotID'], FILTER_VALIDATE_INT);
if ($ballotId === false) {
    throw new \Vortex\Api\Http\ClientInputException('Ballot ID must be an integer.');
}

\Vortex\Api\Http\JsonResponse::sendValue(
    \Vortex\Api\ApiFactory::securityKeyMailService()->sendKeys($principal, $ballotId)
);
