<?php
require_once __DIR__ . '/bootstrap.php';

$request = \Vortex\Api\Http\JsonRequest::fromGlobals();
\Vortex\Api\Http\JsonRequest::requireFields($request, ['username']);
$principal = \Vortex\Api\ApiFactory::requestAuthenticator()->requirePrincipal();
\Vortex\Api\Http\JsonResponse::sendValue(
    \Vortex\Api\ApiFactory::organizationService()->acceptUser($principal, (string) $request['username'])
);