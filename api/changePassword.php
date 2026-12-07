<?php
require_once __DIR__ . '/bootstrap.php';

$request = \Vortex\Api\Http\JsonRequest::fromGlobals();
\Vortex\Api\Http\JsonRequest::requireFields(
    $request,
    ['username', 'passwordDetails.currentPassword', 'passwordDetails.newPassword']
);
$principal = \Vortex\Api\ApiFactory::requestAuthenticator()->requirePrincipal();
$passwordDetails = $request['passwordDetails'];
if ($passwordDetails instanceof stdClass) {
    $passwordDetails = get_object_vars($passwordDetails);
}
\Vortex\Api\Http\JsonRequest::requireFields(
    ['passwordDetails' => $passwordDetails],
    ['passwordDetails.currentPassword', 'passwordDetails.newPassword']
);
if (
    !is_array($passwordDetails)
    || !is_string($passwordDetails['currentPassword'] ?? null)
    || !is_string($passwordDetails['newPassword'] ?? null)
) {
    throw new \Vortex\Api\Http\ClientInputException('Password fields are invalid.');
}

$updated = \Vortex\Api\ApiFactory::passwordRecoveryService()->changeAuthenticatedPassword(
    $principal,
    $passwordDetails['currentPassword'],
    $passwordDetails['newPassword']
);
\Vortex\Api\Http\JsonResponse::sendValue($updated ? '1' : '0');
