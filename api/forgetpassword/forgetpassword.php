<?php
require_once __DIR__ . '/../bootstrap.php';

$request = \Vortex\Api\Http\JsonRequest::fromGlobals();
\Vortex\Api\Http\JsonRequest::requireFields($request, ['email']);
if (!is_string($request['email'])) {
    throw new \Vortex\Api\Http\ClientInputException('Email must be a string.');
}

$sent = \Vortex\Api\ApiFactory::passwordRecoveryService()->requestReset(trim($request['email']));
\Vortex\Api\Http\JsonResponse::sendValue($sent ? '0' : '-1');
