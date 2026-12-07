<?php
require_once __DIR__ . '/bootstrap.php';

$request = \Vortex\Api\Http\JsonRequest::fromGlobals();
$authenticator = \Vortex\Api\ApiFactory::requestAuthenticator();
$authenticator->requirePrincipal();
\Vortex\Api\ApiFactory::tokenService()->revoke($authenticator->requireToken());
\Vortex\Api\Http\JsonResponse::sendValue(true);
