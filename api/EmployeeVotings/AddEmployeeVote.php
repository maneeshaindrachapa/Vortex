<?php
require_once __DIR__ . '/../bootstrap.php';

$request = \Vortex\Api\Http\JsonRequest::fromGlobals();
\Vortex\Api\Http\JsonRequest::requireFields($request, ['username', 'votingballotID', 'votingoptionID']);
$principal = \Vortex\Api\ApiFactory::requestAuthenticator()->requirePrincipal();
$ballotId = filter_var($request['votingballotID'], FILTER_VALIDATE_INT);
$optionId = filter_var($request['votingoptionID'], FILTER_VALIDATE_INT);
if ($ballotId === false || $optionId === false) {
    throw new \Vortex\Api\Http\ClientInputException('Ballot and option IDs must be integers.');
}
\Vortex\Api\Http\JsonResponse::sendValue(
    \Vortex\Api\ApiFactory::ballotService()->submitVote($principal, $ballotId, $optionId)
);
