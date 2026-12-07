<?php
require_once __DIR__ . '/bootstrap.php';

$request = \Vortex\Api\Http\JsonRequest::fromGlobals();
\Vortex\Api\Http\JsonRequest::requireFields(
    $request,
    ['username', 'firstname', 'lastname', 'password', 'email', 'organizationID']
);
$result = \Vortex\Api\ApiFactory::authenticationService()->registerUser($request);
\Vortex\Api\Http\JsonResponse::sendText($result);
