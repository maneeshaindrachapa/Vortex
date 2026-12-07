<?php
declare(strict_types=1);

namespace Vortex\Api;

use PDO;
use Validation;
use Vortex\Api\Auth\RequestAuthenticator;
use Vortex\Api\Auth\TokenRepository;
use Vortex\Api\Auth\TokenService;
use Vortex\Api\Database\ConnectionFactory;
use Vortex\Api\Mail\MailTransport;
use Vortex\Api\Mail\PhpMailerTransport;
use Vortex\Api\Repository\OrganizationRepository;
use Vortex\Api\Repository\BallotRepository;
use Vortex\Api\Repository\PasswordRecoveryRepository;
use Vortex\Api\Repository\UserRepository;
use Vortex\Api\Service\AuthenticationService;
use Vortex\Api\Service\BallotService;
use Vortex\Api\Service\OrganizationService;
use Vortex\Api\Service\PasswordRecoveryService;
use Vortex\Api\Service\SecurityKeyMailService;

require_once __DIR__ . '/../Validations.php';

final class ApiFactory
{
    private static ?PDO $database = null;
    private static ?TokenService $tokenService = null;
    private static ?UserRepository $userRepository = null;
    private static ?OrganizationRepository $organizationRepository = null;
    private static ?BallotRepository $ballotRepository = null;
    private static ?PasswordRecoveryRepository $passwordRecoveryRepository = null;
    private static ?MailTransport $mailTransport = null;

    public static function database(): PDO
    {
        return self::$database ??= ConnectionFactory::createFromEnvironment();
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
            self::database(),
            self::userRepository(),
            self::organizationRepository(),
            self::tokenService(),
            new Validation()
        );
    }

    public static function organizationService(): OrganizationService
    {
        return new OrganizationService(
            self::database(),
            self::userRepository(),
            self::organizationRepository(),
            self::tokenService()
        );
    }

    public static function ballotService(): BallotService
    {
        return new BallotService(self::database(), self::ballotRepository(), self::userRepository());
    }

    public static function passwordRecoveryService(): PasswordRecoveryService
    {
        return new PasswordRecoveryService(
            self::database(),
            self::userRepository(),
            self::passwordRecoveryRepository(),
            self::mailTransport()
        );
    }

    public static function securityKeyMailService(): SecurityKeyMailService
    {
        return new SecurityKeyMailService(
            self::database(),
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

    public static function userRepository(): UserRepository
    {
        return self::$userRepository ??= new UserRepository(self::database());
    }

    public static function organizationRepository(): OrganizationRepository
    {
        return self::$organizationRepository ??= new OrganizationRepository(self::database());
    }

    public static function ballotRepository(): BallotRepository
    {
        return self::$ballotRepository ??= new BallotRepository(self::database());
    }

    public static function passwordRecoveryRepository(): PasswordRecoveryRepository
    {
        return self::$passwordRecoveryRepository ??= new PasswordRecoveryRepository(self::database());
    }
}
