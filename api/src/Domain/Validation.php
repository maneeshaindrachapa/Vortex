<?php
declare(strict_types=1);

namespace Vortex\Api\Domain;

final class Validation
{
    public function check_empty(array $data, array $fields): ?string
    {
        $msg = null;
        foreach ($fields as $field) {
            $value = $data[$field] ?? null;
            if (!is_scalar($value) || trim((string) $value) === '') {
                $msg = "$field field empty <br>";
            }
        }

        return $msg;
    }

    public function is_email_valid(string $email): bool
    {
        return filter_var($email, FILTER_VALIDATE_EMAIL) !== false;
    }

    public function is_address_valid(string $address): bool
    {
        $string_exp = "/^[A-Za-z0-9 ,.'-]+$/";
        return strlen($address) > 0 && preg_match($string_exp, $address) === 1;
    }

    public function password_length(string $password): bool
    {
        return strlen($password) >= 8;
    }

    public function is_password_valid(string $password, string $rePassword): bool
    {
        return $password === $rePassword;
    }

    public function is_name_valid(string $name): bool
    {
        $string_exp = "/^[A-Za-z]+$/";
        return preg_match($string_exp, $name) === 1;
    }

    public function is_tel_valid(string $telephoneNo): bool
    {
        return preg_match('/^[0-9]{10}$/', $telephoneNo) === 1;
    }
}
