<?php
require_once __DIR__ . '/bootstrap.php';

$request = \Vortex\Api\Http\JsonRequest::fromGlobals();
\Vortex\Api\Http\JsonRequest::requireFields(
    $request,
    ['username', 'userDetails.firstname', 'userDetails.lastname', 'userDetails.email']
);
$principal = \Vortex\Api\ApiFactory::requestAuthenticator()->requirePrincipal();
$details = $request['userDetails'];
if (!$details instanceof stdClass) {
    throw new \Vortex\Api\Http\ClientInputException('User details must be an object.');
}
\Vortex\Api\Http\JsonResponse::sendValue(
    \Vortex\Api\ApiFactory::authenticationService()->updateProfile($principal, get_object_vars($details))
);
