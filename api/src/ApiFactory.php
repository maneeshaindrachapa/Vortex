<?php
declare(strict_types=1);

namespace Vortex\Api;

use PDO;
use Vortex\Api\Domain\Validation;
use Vortex\Api\Auth\RequestAuthenticator;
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
