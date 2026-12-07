<?php
declare(strict_types=1);

namespace Vortex\Api\Service;

use PDO;
use Throwable;
use Vortex\Api\Auth\AuthenticatedPrincipal;
use Vortex\Api\Auth\AuthorizationException;
use Vortex\Api\Mail\MailTransport;
use Vortex\Api\Repository\BallotRepository;
use Vortex\Api\Repository\UserRepository;

final class SecurityKeyMailService
{
    public function __construct(
        private readonly PDO $database,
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
        $this->database->beginTransaction();
        try {
            if (!$this->ballots->updatePrivateKeyHash($actor->username, $ballotId, md5($privateKey))) {
                $this->database->rollBack();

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
            $this->database->commit();
        } catch (Throwable $exception) {
            if ($this->database->inTransaction()) {
                $this->database->rollBack();
            }

            throw $exception;
        }

        return true;
    }
}
