<?php
declare(strict_types=1);

namespace Vortex\Api\Bootstrap;

use PDO;
use Vortex\Api\Domain\Validation;
use Vortex\Api\Application\Auth\TokenService;
use Vortex\Api\Application\Port\BallotRepository as BallotRepositoryPort;
use Vortex\Api\Application\Port\MailTransport;
use Vortex\Api\Application\Port\OrganizationRepository as OrganizationRepositoryPort;
use Vortex\Api\Application\Port\PasswordRecoveryRepository as PasswordRecoveryRepositoryPort;
use Vortex\Api\Application\Port\UserRepository as UserRepositoryPort;
use Vortex\Api\Infrastructure\Database\ConnectionFactory;
use Vortex\Api\Infrastructure\Database\PdoTransactionManager;
use Vortex\Api\Infrastructure\Mail\PhpMailerTransport;
use Vortex\Api\Infrastructure\Persistence\BallotRepository;
use Vortex\Api\Infrastructure\Persistence\OrganizationRepository;
use Vortex\Api\Infrastructure\Persistence\PasswordRecoveryRepository;
use Vortex\Api\Infrastructure\Persistence\TokenRepository;
use Vortex\Api\Infrastructure\Persistence\UserRepository;
use Vortex\Api\Application\Service\AuthenticationService;
use Vortex\Api\Application\Service\BallotService;
use Vortex\Api\Application\Service\OrganizationService;
use Vortex\Api\Application\Service\PasswordRecoveryService;
use Vortex\Api\Application\Service\SecurityKeyMailService;
use Vortex\Api\Http\Controller\AuthenticationController;
use Vortex\Api\Http\Controller\BallotController;
use Vortex\Api\Http\Controller\OrganizationController;
use Vortex\Api\Http\Controller\PasswordRecoveryController;
use Vortex\Api\Http\Controller\SessionController;
use Vortex\Api\Http\Controller\TestController;
use Vortex\Api\Http\Kernel;
use Vortex\Api\Http\RequestAuthenticator;
use Vortex\Api\Http\Router;

final class ApiFactory
{
    private static ?PDO $database = null;
    private static ?TokenService $tokenService = null;
    private static ?UserRepositoryPort $userRepository = null;
    private static ?OrganizationRepositoryPort $organizationRepository = null;
    private static ?BallotRepositoryPort $ballotRepository = null;
    private static ?PasswordRecoveryRepositoryPort $passwordRecoveryRepository = null;
    private static ?MailTransport $mailTransport = null;

    public static function database(): PDO
    {
        return self::$database ??= ConnectionFactory::createFromEnvironment();
    }

    private static function transactionManager(): PdoTransactionManager
    {
        return new PdoTransactionManager(self::database());
    }

    public static function tokenService(): TokenService
    {
        return self::$tokenService ??= new TokenService(new TokenRepository(self::database()));
    }

    public static function requestAuthenticator(): RequestAuthenticator
    {
        return new RequestAuthenticator(self::tokenService());
    }

    public static function router(): Router
    {
        $authentication = static fn (): AuthenticationController => new AuthenticationController(
            self::authenticationService(),
            self::requestAuthenticator()
        );
        $organizations = static fn (): OrganizationController => new OrganizationController(
            self::organizationService(),
            self::requestAuthenticator()
        );
        $ballots = static fn (): BallotController => new BallotController(
            self::ballotService(),
            self::securityKeyMailService(),
            self::requestAuthenticator()
        );
        $passwordRecovery = static fn (): PasswordRecoveryController => new PasswordRecoveryController(
            self::passwordRecoveryService(),
            self::requestAuthenticator()
        );
        $session = static fn (): SessionController => new SessionController(
            self::requestAuthenticator(),
            self::tokenService()
        );
        $test = static fn (): TestController => new TestController(self::database());

        return new Router([
            'login.php' => ['POST' => static fn () => $authentication()->login()],
            'signup.php' => ['POST' => static fn () => $authentication()->signup()],
            'registerCompany.php' => ['POST' => static fn () => $authentication()->registerCompany()],
            'getUserDetails.php' => ['POST' => static fn () => $authentication()->getUserDetails()],
            'editProfile.php' => ['POST' => static fn () => $authentication()->editProfile()],
            'organizationsLog.php' => ['GET' => static fn () => $organizations()->listAccepted()],
            'getRequestNo.php' => ['POST' => static fn () => $organizations()->getPendingUserCount()],
            'getUnacceptedUsers.php' => ['POST' => static fn () => $organizations()->getPendingUsers()],
            'acceptUser.php' => ['POST' => static fn () => $organizations()->acceptUser()],
            'getUnacceptedOrganizations.php' => ['GET' => static fn () => $organizations()->getPendingOrganizations()],
            'acceptOrganization.php' => ['POST' => static fn () => $organizations()->acceptOrganization()],
            'getVotingBallots.php' => ['POST' => static fn () => $ballots()->getManagerBallots()],
            'EmployeeVotings/getEmployeeVotingBallots.php' => ['POST' => static fn () => $ballots()->getEmployeeBallots()],
            'checkSec.php' => ['POST' => static fn () => $ballots()->checkSecurity()],
            'sendMail.php' => ['POST' => static fn () => $ballots()->sendSecurityKeys()],
            'removeBallot.php' => ['POST' => static fn () => $ballots()->removeBallot()],
            'createBallot.php' => ['POST' => static fn () => $ballots()->createBallot()],
            'AddUsersToVotingBallot/addUsers.php' => ['POST' => static fn () => $ballots()->addVoter()],
            'AddUsersToVotingBallot/getUsers.php' => ['POST' => static fn () => $ballots()->getUsers()],
            'AddUsersToVotingBallot/getVoters.php' => ['POST' => static fn () => $ballots()->getVoters()],
            'AddUsersToVotingBallot/removeVoters.php' => ['POST' => static fn () => $ballots()->removeVoter()],
            'EmployeeVotings/AddEmployeeVote.php' => ['POST' => static fn () => $ballots()->submitVote()],
            'EmployeeVotings/getResults.php' => ['POST' => static fn () => $ballots()->getResults()],
            'EmployeeVotings/getVotingOptions.php' => ['POST' => static fn () => $ballots()->getVotingOptions()],
            'changePassword.php' => ['POST' => static fn () => $passwordRecovery()->changeAuthenticatedPassword()],
            'forgetpassword/forgetpassword.php' => ['POST' => static fn () => $passwordRecovery()->requestReset()],
            'forgetpassword/checkCode.php' => ['POST' => static fn () => $passwordRecovery()->verifyCode()],
            'forgetpassword/changePassword.php' => ['POST' => static fn () => $passwordRecovery()->completeReset()],
            'logout.php' => ['POST' => static fn () => $session()->logout()],
            'test/health.php' => ['GET' => static fn () => $test()->health()],
            'test/reset-db.php' => ['POST' => static fn () => $test()->resetDatabase()],
            'test/seed-db.php' => ['POST' => static fn () => $test()->seedDatabase()],
            'test/clear-votes.php' => ['POST' => static fn () => $test()->clearVotes()],
            'test/delete-ballots.php' => ['POST' => static fn () => $test()->deleteBallots()],
        ]);
    }

    public static function kernel(): Kernel
    {
        return new Kernel(self::router());
    }

    public static function authenticationService(): AuthenticationService
    {
        return new AuthenticationService(
            self::transactionManager(),
            self::userRepository(),
            self::organizationRepository(),
            self::tokenService(),
            new Validation()
        );
    }

    public static function organizationService(): OrganizationService
    {
        return new OrganizationService(
            self::transactionManager(),
            self::userRepository(),
            self::organizationRepository(),
            self::tokenService()
        );
    }

    public static function ballotService(): BallotService
    {
        return new BallotService(self::transactionManager(), self::ballotRepository(), self::userRepository());
    }

    public static function passwordRecoveryService(): PasswordRecoveryService
    {
        return new PasswordRecoveryService(
            self::transactionManager(),
            self::userRepository(),
            self::passwordRecoveryRepository(),
            self::mailTransport()
        );
    }

    public static function securityKeyMailService(): SecurityKeyMailService
    {
        return new SecurityKeyMailService(
            self::transactionManager(),
            self::userRepository(),
            self::ballotRepository(),
            self::mailTransport()
        );
    }

    public static function mailTransport(): MailTransport
    {
        if (self::$mailTransport === null) {
            $settings = [];
            foreach ([
                'SMTP_HOST',
                'SMTP_PORT',
                'SMTP_USER',
                'SMTP_PASSWORD',
                'SMTP_ENCRYPTION',
                'SMTP_FROM_ADDRESS',
                'SMTP_FROM_NAME',
            ] as $key) {
                $value = getenv($key);
                $settings[$key] = is_string($value) ? $value : '';
            }
            self::$mailTransport = new PhpMailerTransport($settings);
        }

        return self::$mailTransport;
    }

    public static function userRepository(): UserRepositoryPort
    {
        return self::$userRepository ??= new UserRepository(self::database());
    }

    public static function organizationRepository(): OrganizationRepositoryPort
    {
        return self::$organizationRepository ??= new OrganizationRepository(self::database());
    }

    public static function ballotRepository(): BallotRepositoryPort
    {
        return self::$ballotRepository ??= new BallotRepository(self::database());
    }

    public static function passwordRecoveryRepository(): PasswordRecoveryRepositoryPort
    {
        return self::$passwordRecoveryRepository ??= new PasswordRecoveryRepository(self::database());
    }
}
