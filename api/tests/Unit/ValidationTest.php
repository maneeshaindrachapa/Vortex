<?php
declare(strict_types=1);

namespace Vortex\Api\Tests\Unit;

use PHPUnit\Framework\TestCase;
use Validation;

require_once dirname(__DIR__, 2) . '/Validations.php';

final class ValidationTest extends TestCase
{
    private Validation $validation;

    protected function setUp(): void
    {
        $this->validation = new Validation();
    }

    public function testRequiredFieldsRejectMissingAndWhitespaceButAcceptZero(): void
    {
        self::assertNotNull($this->validation->check_empty([], ['username']));
        self::assertNotNull($this->validation->check_empty(['username' => '   '], ['username']));
        self::assertNull($this->validation->check_empty(['username' => '0'], ['username']));
    }

    public function testValidatesEmailAddresses(): void
    {
        self::assertTrue($this->validation->is_email_valid('mila@example.test'));
        self::assertFalse($this->validation->is_email_valid('not-an-email'));
    }

    public function testValidatesPasswordLengthAndConfirmation(): void
    {
        self::assertTrue($this->validation->password_length('long-pass'));
        self::assertFalse($this->validation->password_length('short'));
        self::assertTrue($this->validation->is_password_valid('long-pass', 'long-pass'));
        self::assertFalse($this->validation->is_password_valid('long-pass', 'different'));
    }

    public function testPreservesNameAddressAndTelephoneRules(): void
    {
        self::assertTrue($this->validation->is_name_valid('Mila'));
        self::assertFalse($this->validation->is_name_valid('Mila Jane'));
        self::assertTrue($this->validation->is_address_valid('1600 Main St.'));
        self::assertFalse($this->validation->is_address_valid('1600 Main St / Unit 2'));
        self::assertTrue($this->validation->is_tel_valid('0123456789'));
        self::assertFalse($this->validation->is_tel_valid('123-456-7890'));
    }
}
