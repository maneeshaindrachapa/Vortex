<?php
require_once __DIR__ . '/bootstrap.php';

$request = \Vortex\Api\Http\JsonRequest::fromGlobals();
\Vortex\Api\Http\JsonRequest::requireFields(
    $request,
    [
        'username',
        'firstname',
        'lastname',
        'password',
        'email',
        'organizationRegNo',
        'organizationName',
        'organizationAddress',
    ]
);
$result = \Vortex\Api\ApiFactory::authenticationService()->registerCompany($request);
if ($result === '7') {
    \Vortex\Api\Http\JsonResponse::sendValue($result);
} else {
    \Vortex\Api\Http\JsonResponse::sendText($result);
}
