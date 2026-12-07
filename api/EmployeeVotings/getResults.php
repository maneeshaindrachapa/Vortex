<?php
require_once __DIR__ . '/../bootstrap.php';

$request = \Vortex\Api\Http\JsonRequest::fromGlobals();
\Vortex\Api\Http\JsonRequest::requireFields($request, ['votingballotID', 'votingoptionIDs']);
$principal = \Vortex\Api\ApiFactory::requestAuthenticator()->requirePrincipal();
$ballotId = filter_var($request['votingballotID'], FILTER_VALIDATE_INT);
$requestedOptions = $request['votingoptionIDs'];
if ($ballotId === false || !is_array($requestedOptions)) {
    throw new \Vortex\Api\Http\ClientInputException('Ballot result fields are invalid.');
}
$optionIds = [];
foreach ($requestedOptions as $option) {
    $optionId = $option instanceof stdClass
        ? filter_var($option->votingoptionID ?? null, FILTER_VALIDATE_INT)
        : false;
    if ($optionId === false) {
        throw new \Vortex\Api\Http\ClientInputException('Voting option IDs must be integers.');
    }
    $optionIds[] = $optionId;
}
\Vortex\Api\Http\JsonResponse::sendValue(
    \Vortex\Api\ApiFactory::ballotService()->resultsForBallot($principal, $ballotId, $optionIds)
);