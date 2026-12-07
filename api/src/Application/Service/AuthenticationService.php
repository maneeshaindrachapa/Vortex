<?php
declare(strict_types=1);

namespace Vortex\Api\Application\Service;

use Vortex\Api\Application\Port\OrganizationRepository;
use Vortex\Api\Application\Port\TransactionManager;
use Vortex\Api\Application\Port\UserRepository;
use Vortex\Api\Domain\Auth\AuthenticatedPrincipal;
use Vortex\Api\Domain\Auth\AuthorizationException;
use Vortex\Api\Domain\Validation;
use Vortex\Api\Application\Auth\TokenService;

final class AuthenticationService
{
    public function __construct(
        private readonly TransactionManager $transactions,
        private readonly UserRepository $users,
        private readonly OrganizationRepository $organizations,
        private readonly TokenService $tokens,
        private readonly Validation $validation
    ) {
    }

    public function login(string $username, string $password): array|string
    {
        $user = $this->users->findByUsername($username);
        if ($user === null) {
            return '-2';
        }

        $storedPassword = (string) $user['password'];
        $legacyPassword = hash_equals(md5($password), $storedPassword);
        if (!$legacyPassword && !password_verify($password, $storedPassword)) {
            return '-2';
        }
        if (!(bool) $user['accepted']) {
            return '-1';
        }

        if ($legacyPassword || password_needs_rehash($storedPassword, PASSWORD_DEFAULT)) {
            $this->users->updatePasswordHash($username, password_hash($password, PASSWORD_DEFAULT));
        }

        return [
            'username' => $user['username'],
            'firstname' => $user['firstname'],
            'lastname' => $user['lastname'],
            'email' => $user['email'],
            'type' => (int) $user['type'],
            'organizationID' => $user['organizationID'] === null ? null : (int) $user['organizationID'],
            'accepted' => (int) $user['accepted'],
            'accessToken' => $this->tokens->issue($username),
        ];
    }

    public function registerUser(array $request): string
    {
        $username = $this->inputString($request, 'username');
        $firstname = $this->inputString($request, 'firstname');
        $lastname = $this->inputString($request, 'lastname');
        $password = $this->inputPassword($request);
        $email = $this->inputString($request, 'email');
        $organizationId = filter_var($request['organizationID'] ?? null, FILTER_VALIDATE_INT);

        if (!$this->validation->is_name_valid($firstname)) {
            return '1';
        }
        if (!$this->validation->is_name_valid($lastname)) {
            return '2';
        }
        if (!$this->validation->is_email_valid($email)) {
            return '3';
        }
        if ($username === '' || $password === '' || !$this->validation->password_length($password) || $organizationId === false) {
            return '7';
        }
        if ($this->users->findByUsername($username) !== null) {
            return '5';
        }
        if ($this->users->findByEmail($email) !== null) {
            return '6';
        }

        $organization = $this->organizations->findById((int) $organizationId);
        if ($organization === null || !(bool) $organization['organizationAccepted']) {
            return '7';
        }

        $this->users->create([
            'username' => $username,
            'firstname' => $firstname,
            'lastname' => $lastname,
            'password' => password_hash($password, PASSWORD_DEFAULT),
            'email' => $email,
            'type' => 1,
            'organizationID' => (int) $organizationId,
            'accepted' => 0,
        ]);

        return '4';
    }

    public function registerCompany(array $request): string
    {
        $username = $this->inputString($request, 'username');
        $firstname = $this->inputString($request, 'firstname');
        $lastname = $this->inputString($request, 'lastname');
        $password = $this->inputPassword($request);
        $email = $this->inputString($request, 'email');
        $registrationNumber = $this->inputString($request, 'organizationRegNo');
        $organizationName = $this->inputString($request, 'organizationName');
        $organizationAddress = $this->inputString($request, 'organizationAddress');

        if (!$this->validation->is_name_valid($firstname)) {
            return '1';
        }
        if (!$this->validation->is_name_valid($lastname)) {
            return '2';
        }
        if (!$this->validation->is_email_valid($email)) {
            return '3';
        }
        if ($username === '' || $password === '' || !$this->validation->password_length($password)) {
            return '8';
        }
        if ($this->users->findByUsername($username) !== null) {
            return '4';
        }
        if ($this->users->findByEmail($email) !== null) {
            return '5';
        }
        if ($registrationNumber === '' || $organizationName === '' || $organizationAddress === '') {
            return '8';
        }
        if ($this->organizations->findByRegistrationNumber($registrationNumber) !== null) {
            return '6';
        }

        $this->transactions->run(function () use (
            $registrationNumber,
            $organizationName,
            $organizationAddress,
            $username,
            $firstname,
            $lastname,
            $password,
            $email
        ): void {
            $organizationId = $this->organizations->create([
                'organizationRegNo' => $registrationNumber,
                'organizationName' => $organizationName,
                'organizationAddress' => $organizationAddress,
                'organizationAccepted' => 0,
            ]);
            $this->users->create([
                'username' => $username,
                'firstname' => $firstname,
                'lastname' => $lastname,
                'password' => password_hash($password, PASSWORD_DEFAULT),
                'email' => $email,
                'type' => 2,
                'organizationID' => $organizationId,
                'accepted' => 0,
            ]);
        });

        return '7';
    }

    public function getUserDetails(AuthenticatedPrincipal $actor): array
    {
        $user = $this->users->findByUsername($actor->username);
        if ($user === null) {
            throw AuthorizationException::forbidden();
        }

        return [
            'username' => $user['username'],
            'firstname' => $user['firstname'],
            'lastname' => $user['lastname'],
            'email' => $user['email'],
        ];
    }

    public function updateProfile(AuthenticatedPrincipal $actor, array $details): string
    {
        $firstname = $this->inputString($details, 'firstname');
        $lastname = $this->inputString($details, 'lastname');
        $email = $this->inputString($details, 'email');

        if (!$this->validation->is_name_valid($firstname)) {
            return '1';
        }
        if (!$this->validation->is_name_valid($lastname)) {
            return '2';
        }
        if (!$this->validation->is_email_valid($email)) {
            return '3';
        }
        if ($this->users->emailUsedByAnotherUser($email, $actor->username)) {
            return '3';
        }

        $this->users->updateProfile($actor->username, [
            'firstname' => $firstname,
            'lastname' => $lastname,
            'email' => $email,
        ]);

        return '0';
    }

    private function inputString(array $request, string $field): string
    {
        $value = $request[$field] ?? null;

        return is_string($value) ? trim($value) : '';
    }

    private function inputPassword(array $request): string
    {
        $value = $request['password'] ?? null;

        return is_string($value) ? $value : '';
    }
}
