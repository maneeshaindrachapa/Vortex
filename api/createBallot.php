<?php
require_once __DIR__ . '/bootstrap.php';

$request = \Vortex\Api\Http\JsonRequest::fromGlobals();
\Vortex\Api\Http\JsonRequest::requireFields(
    $request,
    [
        'username',
        'ballotName',
        'ballotDescription',
        'startDate',
        'startTime',
        'holdingHours',
        'url',
        'noOfOptions',
        'ballotOptionsContainer',
    ]
);
$principal = \Vortex\Api\ApiFactory::requestAuthenticator()->requirePrincipal();
$options = $request['ballotOptionsContainer'];
if ($options instanceof stdClass) {
    $options = get_object_vars($options);
}
$request['ballotOptionsContainer'] = $options;
\Vortex\Api\Http\JsonResponse::sendValue(
    \Vortex\Api\ApiFactory::ballotService()->createBallot($principal, $request)
);
