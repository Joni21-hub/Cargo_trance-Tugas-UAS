<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\User;
use App\Notifications\MeridianResetPasswordNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class AuthAndBootstrapApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    public function test_user_can_login_fetch_profile_and_logout(): void
    {
        $login = $this->postJson('/api/v1/login', [
            'email' => 'operator@cargotrace.com',
            'password' => 'password',
        ]);

        $login->assertStatus(200)
            ->assertJson([
                'success' => true,
                'data' => [
                    'user' => [
                        'email' => 'operator@cargotrace.com',
                        'role' => 'operator',
                    ],
                ],
            ]);

        $profile = $this->getJson('/api/v1/user');
        $profile->assertStatus(200)
            ->assertJson([
                'success' => true,
                'data' => [
                    'email' => 'operator@cargotrace.com',
                    'role' => 'operator',
                ],
            ]);

        $logout = $this->postJson('/api/v1/logout');
        $logout->assertStatus(200)->assertJson(['success' => true]);
    }

    public function test_invalid_login_returns_401(): void
    {
        $this->postJson('/api/v1/login', [
            'email' => 'operator@cargotrace.com',
            'password' => 'wrong-password',
        ])->assertStatus(401);
    }

    public function test_customer_can_register_and_bootstrap_returns_master_data(): void
    {
        $register = $this->postJson('/api/v1/register', [
            'name' => 'PT Nusantara Ekspor',
            'email' => 'baru@nusantara.id',
            'password' => 'secret123',
        ]);

        $register->assertStatus(201)
            ->assertJson([
                'success' => true,
                'data' => [
                    'user' => [
                        'email' => 'baru@nusantara.id',
                        'role' => 'customer',
                        'customer_type' => 'shipper',
                    ],
                ],
            ]);

        $bootstrap = $this->getJson('/api/v1/bootstrap');
        $bootstrap->assertStatus(200)
            ->assertJsonPath('data.user.customer_type', 'shipper')
            ->assertJsonStructure([
                'success',
                'data' => [
                    'user',
                    'locations',
                    'carriers',
                    'customers',
                    'stats' => [
                        'total_shipments',
                        'pending_confirmation',
                        'in_transit',
                        'delivered',
                        'delayed',
                        'open_exceptions',
                    ],
                ],
            ]);
    }

    public function test_public_registration_explicitly_supports_shipper_and_buyer_and_blocks_invalid_types(): void
    {
        // Register explicitly as Buyer
        $buyerRes = $this->postJson('/api/v1/register', [
            'name' => 'Tokyo Coffee Import',
            'email' => 'tokyo.import@example.com',
            'password' => 'secret123',
            'customer_type' => 'buyer',
            'country' => 'Jepang',
        ]);

        $buyerRes->assertStatus(201)
            ->assertJsonPath('data.user.role', 'customer')
            ->assertJsonPath('data.user.customer_type', 'buyer')
            ->assertJsonPath('data.user.country', 'Jepang');

        $this->assertDatabaseHas('users', [
            'email' => 'tokyo.import@example.com',
            'role' => 'customer',
            'customer_type' => 'buyer',
        ]);

        // Register explicitly as Shipper
        $shipperRes = $this->postJson('/api/v1/register', [
            'name' => 'Petani Kopi Curup',
            'email' => 'curup.export@example.com',
            'password' => 'secret123',
            'customer_type' => 'shipper',
        ]);

        $shipperRes->assertStatus(201)
            ->assertJsonPath('data.user.role', 'customer')
            ->assertJsonPath('data.user.customer_type', 'shipper')
            ->assertJsonPath('data.user.country', 'Indonesia');

        // Reject invalid customer_type (e.g. privilege escalation via customer_type)
        $this->postJson('/api/v1/register', [
            'name' => 'Attacker',
            'email' => 'bad.type@example.com',
            'password' => 'secret123',
            'customer_type' => 'admin',
        ])->assertStatus(422)
          ->assertJsonValidationErrors(['customer_type']);

        // Register with password_confirmation matching
        $confirmPassRes = $this->postJson('/api/v1/register', [
            'name' => 'Mitra Verifikasi Ekspor',
            'email' => 'mitra.confirmed@example.com',
            'password' => 'secret123',
            'password_confirmation' => 'secret123',
            'customer_type' => 'shipper',
        ]);
        $confirmPassRes->assertStatus(201);

        // Reject registration when password_confirmation does not match
        $mismatchRes = $this->postJson('/api/v1/register', [
            'name' => 'Mismatch Tester',
            'email' => 'mismatch@example.com',
            'password' => 'secret123',
            'password_confirmation' => 'different321',
            'customer_type' => 'shipper',
        ]);
        $mismatchRes->assertStatus(422)
            ->assertJsonValidationErrors(['password']);

        // Reject registration when email is duplicate
        $duplicateEmailRes = $this->postJson('/api/v1/register', [
            'name' => 'Duplicate Email Tester',
            'email' => 'curup.export@example.com',
            'password' => 'secret123',
            'password_confirmation' => 'secret123',
            'customer_type' => 'shipper',
        ]);
        $duplicateEmailRes->assertStatus(422)
            ->assertJsonValidationErrors(['email']);
    }

    public function test_audit_logs_require_operator_or_admin_role(): void
    {
        $customer = User::where('role', 'customer')->firstOrFail();
        $operator = User::where('role', 'operator')->firstOrFail();

        $this->getJson('/api/v1/audit-logs')->assertStatus(401);
        $this->actingAs($customer)->getJson('/api/v1/audit-logs')->assertStatus(403);
        $this->actingAs($operator)->getJson('/api/v1/audit-logs')->assertStatus(200);
    }

    public function test_admin_exclusive_management_endpoints_enforce_rbac_and_persist(): void
    {
        $admin = User::where('role', 'admin')->firstOrFail();
        $operator = User::where('role', 'operator')->firstOrFail();

        // Operator cannot access Admin-exclusive endpoints
        $this->actingAs($operator)->getJson('/api/v1/admin/overview')->assertStatus(403);
        $this->actingAs($operator)->getJson('/api/v1/admin/users')->assertStatus(403);

        // Admin gets overview & creates carrier + location
        $this->actingAs($admin)->getJson('/api/v1/admin/overview')
            ->assertStatus(200)
            ->assertJsonStructure(['success', 'data' => ['metrics', 'by_status', 'by_carrier']]);

        $this->actingAs($admin)->postJson('/api/v1/admin/carriers', [
            'code' => 'ZIMU',
            'name' => 'ZIM Integrated Shipping',
            'transport_mode' => 'SEA',
            'contact_email' => 'ops@zim.com',
        ])->assertStatus(201);

        $this->actingAs($admin)->postJson('/api/v1/admin/locations', [
            'code' => 'IDSUB',
            'name' => 'Port of Tanjung Perak (Surabaya)',
            'type' => 'PORT',
            'country' => 'Indonesia',
            'latitude' => -7.2047,
            'longitude' => 112.7294,
        ])->assertStatus(201);

        $this->assertDatabaseHas('carriers', ['code' => 'ZIMU']);
        $this->assertDatabaseHas('locations', ['code' => 'IDSUB']);
    }

    public function test_forgot_and_reset_password_workflow_and_security(): void
    {
        Notification::fake();

        $shipper = User::where('email', 'shipper.sumatra@cargotrace.com')->firstOrFail();

        // 1. Missing/invalid email fails validation
        $this->postJson('/api/v1/forgot-password', ['email' => 'not-an-email'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['email']);

        // 2. Non-existent email returns indistinguishable 200 without dispatching notification or exposing token
        $unknownRes = $this->postJson('/api/v1/forgot-password', [
            'email' => 'tidak.ada@example.com',
        ]);
        $unknownRes->assertStatus(200)
            ->assertJson(['success' => true])
            ->assertJsonMissingPath('data.dev_token');
        Notification::assertNothingSent();

        // 3. Valid registered account receives reset notification & stores token hash (supports alias mapping too)
        $forgotRes = $this->postJson('/api/v1/forgot-password', [
            'email' => 'shipper@gmail.com',
        ]);
        $forgotRes->assertStatus(200)
            ->assertJson(['success' => true])
            ->assertJsonMissingPath('data.dev_token');

        $capturedToken = null;
        Notification::assertSentTo(
            $shipper,
            MeridianResetPasswordNotification::class,
            function (MeridianResetPasswordNotification $notification) use (&$capturedToken, $shipper) {
                $capturedToken = $notification->token;
                return str_contains($notification->resetUrl, '/reset-password?')
                    && str_contains($notification->resetUrl, urlencode($shipper->email));
            }
        );
        $this->assertNotEmpty($capturedToken);

        $this->assertDatabaseHas('password_reset_tokens', [
            'email' => $shipper->email,
        ]);
        $this->assertDatabaseHas('audit_logs', [
            'user_id' => $shipper->id,
            'action' => 'PASSWORD_RESET_REQUESTED',
        ]);

        // 4. Cooldown throttle prevents rapid spam requests
        $this->postJson('/api/v1/forgot-password', [
            'email' => $shipper->email,
        ])->assertStatus(429);

        // 5. Reject password mismatch or wrong token
        $this->postJson('/api/v1/reset-password', [
            'email' => $shipper->email,
            'token' => $capturedToken,
            'password' => 'newpass123',
            'password_confirmation' => 'different123',
        ])->assertStatus(422)->assertJsonValidationErrors(['password']);

        $this->postJson('/api/v1/reset-password', [
            'email' => $shipper->email,
            'token' => 'wrong-token-value',
            'password' => 'newpass123',
            'password_confirmation' => 'newpass123',
        ])->assertStatus(422)->assertJsonValidationErrors(['token']);

        // 6. Valid token updates password, invalidates token, logs PASSWORD_RESET, and allows login with new password
        $this->postJson('/api/v1/reset-password', [
            'email' => $shipper->email,
            'token' => $capturedToken,
            'password' => 'NewShipper#2026',
            'password_confirmation' => 'NewShipper#2026',
        ])->assertStatus(200)->assertJson([
            'success' => true,
            'data' => ['reset' => true],
        ]);

        $this->assertDatabaseMissing('password_reset_tokens', [
            'email' => $shipper->email,
        ]);
        $this->assertDatabaseHas('audit_logs', [
            'user_id' => $shipper->id,
            'action' => 'PASSWORD_RESET',
        ]);

        // Reusing the same token must fail
        $this->postJson('/api/v1/reset-password', [
            'email' => $shipper->email,
            'token' => $capturedToken,
            'password' => 'AnotherPass#2026',
            'password_confirmation' => 'AnotherPass#2026',
        ])->assertStatus(422)->assertJsonValidationErrors(['token']);

        // Old password rejected, new password succeeds
        $this->postJson('/api/v1/login', [
            'email' => $shipper->email,
            'password' => 'password',
        ])->assertStatus(401);

        $this->postJson('/api/v1/login', [
            'email' => $shipper->email,
            'password' => 'NewShipper#2026',
        ])->assertStatus(200)->assertJsonPath('data.user.email', $shipper->email);

        $this->assertSame(1, AuditLog::where('user_id', $shipper->id)->where('action', 'PASSWORD_RESET')->count());
    }

    public function test_forgot_password_gmail_smtp_misconfiguration_and_send_failure_are_handled(): void
    {
        $buyer = User::where('email', 'buyer@cargotrace.com')->firstOrFail();

        // Email dikirim dalam Bahasa Indonesia
        $this->assertSame('id', $buyer->preferredLocale());
        $this->assertSame('Salam hormat,', __('Regards,', [], 'id'));

        // 1. SMTP Gmail dipilih tetapi kredensial kosong -> 503 jelas, tanpa membuat token
        config([
            'mail.default' => 'smtp',
            'mail.mailers.smtp.host' => 'smtp.gmail.com',
            'mail.mailers.smtp.username' => '',
        ]);
        $this->postJson('/api/v1/forgot-password', ['email' => $buyer->email])
            ->assertStatus(503)
            ->assertJson(['success' => false]);
        $this->assertDatabaseMissing('password_reset_tokens', ['email' => $buyer->email]);

        // 2. Server SMTP tidak dapat dihubungi -> 503, token dibatalkan & cooldown dibersihkan
        config([
            'mail.mailers.smtp.host' => '127.0.0.1',
            'mail.mailers.smtp.port' => 1,
            'mail.mailers.smtp.username' => 'meridian.sender@gmail.com',
            'mail.mailers.smtp.password' => 'invalid-app-password',
            'mail.mailers.smtp.timeout' => 3,
        ]);
        $this->postJson('/api/v1/forgot-password', ['email' => $buyer->email])
            ->assertStatus(503)
            ->assertJson(['success' => false]);
        $this->assertDatabaseMissing('password_reset_tokens', ['email' => $buyer->email]);
        $this->assertDatabaseMissing('audit_logs', [
            'user_id' => $buyer->id,
            'action' => 'PASSWORD_RESET_REQUESTED',
        ]);

        // 3. Setelah server email pulih, pengguna langsung dapat mencoba lagi (tidak terkena cooldown 429)
        config(['mail.default' => 'array']);
        Notification::fake();
        $this->postJson('/api/v1/forgot-password', ['email' => $buyer->email])->assertStatus(200);
        Notification::assertSentTo($buyer, MeridianResetPasswordNotification::class);
    }
}
