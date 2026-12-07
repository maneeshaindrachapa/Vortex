<?php
require_once __DIR__ . '/bootstrap.php';

$request = \Vortex\Api\Http\JsonRequest::fromGlobals();
\Vortex\Api\Http\JsonRequest::requireFields(
    $request,
    ['votingballotID', 'publicSecurityKey', 'privateSecurityKey', 'username']
);
$principal = \Vortex\Api\ApiFactory::requestAuthenticator()->requirePrincipal();
$ballotId = filter_var($request['votingballotID'], FILTER_VALIDATE_INT);
if (
    $ballotId === false
    || !is_string($request['publicSecurityKey'])
    || !is_string($request['privateSecurityKey'])
) {
    throw new \Vortex\Api\Http\ClientInputException('Security key fields are invalid.');
}
\Vortex\Api\Http\JsonResponse::sendValue(
    \Vortex\Api\ApiFactory::ballotService()->checkSecurity(
        $principal,
        $ballotId,
        $request['publicSecurityKey'],
        $request['privateSecurityKey']
    )
);
