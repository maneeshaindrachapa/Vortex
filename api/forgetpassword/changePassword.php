<?php
require_once __DIR__ . '/../bootstrap.php';

$request = \Vortex\Api\Http\JsonRequest::fromGlobals();
\Vortex\Api\Http\JsonRequest::requireFields($request, ['email', 'code', 'password']);
if (
    !is_string($request['email'])
    || (!is_string($request['code']) && !is_int($request['code']))
    || !is_string($request['password'])
) {
    throw new \Vortex\Api\Http\ClientInputException('Password recovery fields are invalid.');
}

$updated = \Vortex\Api\ApiFactory::passwordRecoveryService()->completeReset(
    trim($request['email']),
    (string) $request['code'],
    $request['password']
);
\Vortex\Api\Http\JsonResponse::sendValue($updated);
