<?php
require_once __DIR__ . '/../bootstrap.php';

$request = \Vortex\Api\Http\JsonRequest::fromGlobals();
\Vortex\Api\Http\JsonRequest::requireFields($request, ['email', 'code']);
$code = $request['code'];
if (!is_string($request['email']) || (!is_string($code) && !is_int($code))) {
    throw new \Vortex\Api\Http\ClientInputException('Recovery code fields are invalid.');
}

$status = \Vortex\Api\ApiFactory::passwordRecoveryService()->verifyCode(
    trim($request['email']),
    (string) $code
);
\Vortex\Api\Http\JsonResponse::sendValue($status);
