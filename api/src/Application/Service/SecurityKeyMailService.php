<?php
declare(strict_types=1);

namespace Vortex\Api\Application\Service;

use Vortex\Api\Application\Port\BallotRepository;
use Vortex\Api\Application\Port\MailTransport;
use Vortex\Api\Application\Port\TransactionManager;
use Vortex\Api\Application\Port\UserRepository;
use Vortex\Api\Domain\Auth\AuthenticatedPrincipal;
use Vortex\Api\Domain\Auth\AuthorizationException;

final class SecurityKeyMailService
{
    public function __construct(
        private readonly TransactionManager $transactions,
        private readonly UserRepository $users,
        private readonly BallotRepository $ballots,
        private readonly MailTransport $mail
    ) {
    }

    public function sendKeys(AuthenticatedPrincipal $actor, int $ballotId): bool
    {
        $ballot = $this->ballots->findById($ballotId);
        if (
            $actor->type !== 1
            || $actor->organizationId === null
            || $ballot === null
            || (int) $ballot['organizationID'] !== $actor->organizationId
            || $this->ballots->voterAssignment($actor->username, $ballotId) === null
        ) {
            throw AuthorizationException::forbidden();
        }
        $user = $this->users->findByUsername($actor->username);
        if ($user === null || !is_string($user['email'] ?? null)) {
            throw AuthorizationException::forbidden();
        }
        $privateKey = (string) random_int(100000, 999999);
        return $this->transactions->run(function () use ($actor, $ballotId, $user, $ballot, $privateKey): bool {
            if (!$this->ballots->updatePrivateKeyHash($actor->username, $ballotId, md5($privateKey))) {
                return false;
            }
            $this->mail->send(
                $user['email'],
                'Vortex ballot security keys',
                sprintf(
                    "Ballot: %s\nPublic Security Key: %s\nPrivate Security Key: %s",
                    $ballot['votingBallotName'],
                    $ballot['publicKey'],
                    $privateKey
                )
            );

            return true;
        });
    }
}
