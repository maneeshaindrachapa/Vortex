<?php
require_once __DIR__ . '/bootstrap.php';

$request = \Vortex\Api\Http\JsonRequest::fromGlobals();
\Vortex\Api\Http\JsonRequest::requireFields($request, ['username', 'password']);
if (!is_string($request['username']) || !is_string($request['password'])) {
    throw new \Vortex\Api\Http\ClientInputException('Username and password must be strings.');
}

$result = \Vortex\Api\ApiFactory::authenticationService()->login($request['username'], $request['password']);
if (is_array($result) || $result === '-1') {
    \Vortex\Api\Http\JsonResponse::sendValue($result);
} else {
    \Vortex\Api\Http\JsonResponse::sendText($result);
}
