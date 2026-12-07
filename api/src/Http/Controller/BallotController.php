<?php
declare(strict_types=1);

namespace Vortex\Api\Http\Controller;

use stdClass;
use Vortex\Api\Application\Service\BallotService;
use Vortex\Api\Application\Service\SecurityKeyMailService;
use Vortex\Api\Http\ClientInputException;
use Vortex\Api\Http\JsonRequest;
use Vortex\Api\Http\JsonResponse;
use Vortex\Api\Http\RequestAuthenticator;

final class BallotController
{
    public function __construct(
        private readonly BallotService $ballots,
        private readonly SecurityKeyMailService $securityKeyMail,
        private readonly RequestAuthenticator $authenticator
    ) {
    }

    public function getManagerBallots(): void
    {
        $request = JsonRequest::fromGlobals();
        JsonRequest::requireFields($request, ['username']);
        $principal = $this->authenticator->requirePrincipal();

        JsonResponse::sendValue($this->ballots->listManagerBallots($principal));
    }

    public function getEmployeeBallots(): void
    {
        $request = JsonRequest::fromGlobals();
        JsonRequest::requireFields($request, ['username']);
        $principal = $this->authenticator->requirePrincipal();

        JsonResponse::sendValue($this->ballots->listEmployeeBallots($principal));
    }

    public function checkSecurity(): void
    {
        $request = JsonRequest::fromGlobals();
        JsonRequest::requireFields(
            $request,
            ['votingballotID', 'publicSecurityKey', 'privateSecurityKey', 'username']
        );
        $principal = $this->authenticator->requirePrincipal();
        $ballotId = filter_var($request['votingballotID'], FILTER_VALIDATE_INT);
        if (
            $ballotId === false
            || !is_string($request['publicSecurityKey'])
            || !is_string($request['privateSecurityKey'])
        ) {
            throw new ClientInputException('Security key fields are invalid.');
        }

        JsonResponse::sendValue(
            $this->ballots->checkSecurity(
                $principal,
                $ballotId,
                $request['publicSecurityKey'],
                $request['privateSecurityKey']
            )
        );
    }

    public function sendSecurityKeys(): void
    {
        $request = JsonRequest::fromGlobals();
        JsonRequest::requireFields($request, ['username', 'votingballotID']);
        $principal = $this->authenticator->requirePrincipal();
        $ballotId = filter_var($request['votingballotID'], FILTER_VALIDATE_INT);
        if ($ballotId === false) {
            throw new ClientInputException('Ballot ID must be an integer.');
        }

        JsonResponse::sendValue($this->securityKeyMail->sendKeys($principal, $ballotId));
    }

    public function removeBallot(): void
    {
        $request = JsonRequest::fromGlobals();
        JsonRequest::requireFields($request, ['votingballotID']);
        $principal = $this->authenticator->requirePrincipal();
        $ballotId = filter_var($request['votingballotID'], FILTER_VALIDATE_INT);
        if ($ballotId === false) {
            throw new ClientInputException('Ballot ID must be an integer.');
        }

        JsonResponse::sendValue($this->ballots->removeBallot($principal, $ballotId));
    }

    public function createBallot(): void
    {
        $request = JsonRequest::fromGlobals();
        JsonRequest::requireFields(
            $request,
            [
                'username',
                'ballotName',
                'ballotDescription',
                'startDate',
                'startTime',
                'holdingHours',
                'url',
                'noOfOptions',
                'ballotOptionsContainer',
            ]
        );
        $principal = $this->authenticator->requirePrincipal();
        $options = $request['ballotOptionsContainer'];
        if ($options instanceof stdClass) {
            $options = get_object_vars($options);
        }
        $request['ballotOptionsContainer'] = $options;

        JsonResponse::sendValue($this->ballots->createBallot($principal, $request));
    }

    public function addVoter(): void
    {
        $request = JsonRequest::fromGlobals();
        JsonRequest::requireFields($request, ['username', 'ballotID']);
        $principal = $this->authenticator->requirePrincipal();
        $ballotId = filter_var($request['ballotID'], FILTER_VALIDATE_INT);
        if (!is_string($request['username']) || $ballotId === false) {
            throw new ClientInputException('Voter assignment fields are invalid.');
        }

        $assigned = $this->ballots->assignVoter($principal, $ballotId, $request['username']);
        JsonResponse::sendValue($assigned ? '0' : '1');
    }

    public function getUsers(): void
    {
        $request = JsonRequest::fromGlobals();
        JsonRequest::requireFields($request, ['organizationID', 'ballotID']);
        $principal = $this->authenticator->requirePrincipal();
        $organizationId = filter_var($request['organizationID'], FILTER_VALIDATE_INT);
        $ballotId = filter_var($request['ballotID'], FILTER_VALIDATE_INT);
        if ($organizationId === false || $ballotId === false) {
            throw new ClientInputException('Organization and ballot IDs must be integers.');
        }

        JsonResponse::sendValue($this->ballots->listUsers($principal, $organizationId, $ballotId));
    }

    public function getVoters(): void
    {
        $request = JsonRequest::fromGlobals();
        JsonRequest::requireFields($request, ['organizationID', 'ballotID']);
        $principal = $this->authenticator->requirePrincipal();
        $organizationId = filter_var($request['organizationID'], FILTER_VALIDATE_INT);
        $ballotId = filter_var($request['ballotID'], FILTER_VALIDATE_INT);
        if ($organizationId === false || $ballotId === false) {
            throw new ClientInputException('Organization and ballot IDs must be integers.');
        }

        JsonResponse::sendValue($this->ballots->listVoters($principal, $organizationId, $ballotId));
    }

    public function removeVoter(): void
    {
        $request = JsonRequest::fromGlobals();
        JsonRequest::requireFields($request, ['organizationID', 'ballotID', 'username']);
        $principal = $this->authenticator->requirePrincipal();
        $organizationId = filter_var($request['organizationID'], FILTER_VALIDATE_INT);
        $ballotId = filter_var($request['ballotID'], FILTER_VALIDATE_INT);
        if ($organizationId === false || $ballotId === false || !is_string($request['username'])) {
            throw new ClientInputException('Voter removal fields are invalid.');
        }

        JsonResponse::sendValue(
            $this->ballots->removeVoter($principal, $ballotId, $request['username'])
        );
    }

    public function submitVote(): void
    {
        $request = JsonRequest::fromGlobals();
        JsonRequest::requireFields($request, ['username', 'votingballotID', 'votingoptionID']);
        $principal = $this->authenticator->requirePrincipal();
        $ballotId = filter_var($request['votingballotID'], FILTER_VALIDATE_INT);
        $optionId = filter_var($request['votingoptionID'], FILTER_VALIDATE_INT);
        if ($ballotId === false || $optionId === false) {
            throw new ClientInputException('Ballot and option IDs must be integers.');
        }

        JsonResponse::sendValue($this->ballots->submitVote($principal, $ballotId, $optionId));
    }

    public function getResults(): void
    {
        $request = JsonRequest::fromGlobals();
        JsonRequest::requireFields($request, ['votingballotID', 'votingoptionIDs']);
        $principal = $this->authenticator->requirePrincipal();
        $ballotId = filter_var($request['votingballotID'], FILTER_VALIDATE_INT);
        $requestedOptions = $request['votingoptionIDs'];
        if ($ballotId === false || !is_array($requestedOptions)) {
            throw new ClientInputException('Ballot result fields are invalid.');
        }

        $optionIds = [];
        foreach ($requestedOptions as $option) {
            $optionId = $option instanceof stdClass
                ? filter_var($option->votingoptionID ?? null, FILTER_VALIDATE_INT)
                : false;
            if ($optionId === false) {
                throw new ClientInputException('Voting option IDs must be integers.');
            }
            $optionIds[] = $optionId;
        }

        JsonResponse::sendValue($this->ballots->resultsForBallot($principal, $ballotId, $optionIds));
    }

    public function getVotingOptions(): void
    {
        $request = JsonRequest::fromGlobals();
        JsonRequest::requireFields($request, ['votingballotID']);
        $principal = $this->authenticator->requirePrincipal();
        $ballotId = filter_var($request['votingballotID'], FILTER_VALIDATE_INT);
        if ($ballotId === false) {
            throw new ClientInputException('Ballot ID must be an integer.');
        }

        JsonResponse::sendValue($this->ballots->optionsForBallot($principal, $ballotId));
    }
}
