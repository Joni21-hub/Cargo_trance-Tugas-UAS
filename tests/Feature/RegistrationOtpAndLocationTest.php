<?php

namespace Tests\Feature;

use App\Models\RegistrationOtp;
use App\Models\User;
use App\Notifications\MeridianRegistrationOtpNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Notifications\AnonymousNotifiable;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class RegistrationOtpAndLocationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
        Config::set('cargotrace.wa_gateway_driver', 'node');
        Config::set('cargotrace.wa_gateway_url', 'http://127.0.0.1:3001');
    }

    public function test_indonesian_phone_registration_enforces_terms_and_dual_gmail_wa_otp(): void
    {
        Notification::fake();

        $capturedWaOtp = null;
        Http::fake([
            '127.0.0.1:3001/send-otp' => function ($request) use (&$capturedWaOtp) {
                $body = $request->data();
                if (preg_match('/\*(\d{6})\*/', (string) ($body['message'] ?? ''), $m)) {
                    $capturedWaOtp = $m[1];
                }
                return Http::response([
                    'success' => true,
                    'message_id' => 'wa-msg-001',
                    'to' => $body['phone'] ?? '',
                ], 200);
            },
        ]);

        // 1. Reject when terms_accepted is missing/false
        $this->postJson('/api/v1/register/initiate', [
            'customer_type' => 'shipper',
            'name' => 'Koperasi Aceh Jaya',
            'email' => 'acehjaya@example.com',
            'phone' => '081234567890',
            'city' => 'Lhokseumawe',
            'country' => 'Indonesia',
            'password' => 'secret123',
            'password_confirmation' => 'secret123',
            'terms_accepted' => false,
        ])->assertStatus(422)
          ->assertJsonValidationErrors(['terms_accepted']);

        // 2. Initiate with terms accepted & Indonesian 08xx phone -> dual OTP required
        $init = $this->postJson('/api/v1/register/initiate', [
            'customer_type' => 'shipper',
            'name' => 'Koperasi Aceh Jaya',
            'email' => 'acehjaya@example.com',
            'phone' => '081234567890',
            'company_name' => 'Koperasi Gayo Mandiri',
            'city' => 'Lhokseumawe',
            'country' => 'Indonesia',
            'latitude' => 5.1801,
            'longitude' => 97.1507,
            'location_source' => 'browser_gps',
            'password' => 'secret123',
            'password_confirmation' => 'secret123',
            'terms_accepted' => true,
        ]);

        $init->assertStatus(200)
            ->assertJsonPath('data.channel_mode', 'dual')
            ->assertJsonPath('data.is_indonesia', true);

        $token = $init->json('data.verification_token');
        $this->assertNotEmpty($token);
        $this->assertNotNull($capturedWaOtp);
        $this->assertDatabaseMissing('users', ['email' => 'acehjaya@example.com']);

        $capturedEmailOtp = null;
        Notification::assertSentOnDemand(
            MeridianRegistrationOtpNotification::class,
            function (MeridianRegistrationOtpNotification $notif, array $channels, AnonymousNotifiable $notifiable) use (&$capturedEmailOtp) {
                $capturedEmailOtp = $notif->otpCode;
                return ($notifiable->routes['mail'] ?? null) === 'acehjaya@example.com';
            }
        );
        $this->assertNotNull($capturedEmailOtp);

        // 3. Missing WA OTP rejected
        $this->postJson('/api/v1/register/verify-otp', [
            'verification_token' => $token,
            'email_otp' => $capturedEmailOtp,
        ])->assertStatus(422);

        // 4. Wrong WA OTP rejected & tracked
        $this->postJson('/api/v1/register/verify-otp', [
            'verification_token' => $token,
            'email_otp' => $capturedEmailOtp,
            'wa_otp' => '000000' === $capturedWaOtp ? '111111' : '000000',
        ])->assertStatus(422)
          ->assertJsonPath('errors.attempts_remaining', 4);

        // 5. Both correct -> user registered & logged in cleanly
        $verify = $this->postJson('/api/v1/register/verify-otp', [
            'verification_token' => $token,
            'email_otp' => $capturedEmailOtp,
            'wa_otp' => $capturedWaOtp,
        ]);

        $verify->assertStatus(201)
            ->assertJsonPath('data.user.email', 'acehjaya@example.com')
            ->assertJsonPath('data.user.customer_type', 'shipper')
            ->assertJsonPath('data.channel_mode', 'dual');

        $user = User::where('email', 'acehjaya@example.com')->firstOrFail();
        $this->assertNotNull($user->email_verified_at);
        $this->assertNotNull($user->phone_verified_at);
        $this->assertNotNull($user->terms_accepted_at);
        $this->assertEquals(config('cargotrace.terms_version'), $user->terms_version);
        $this->assertEquals('browser_gps', $user->location_source);
        $this->assertEquals('6281234567890', ltrim((string) $user->phone, '+'));

        // Reusing completed token fails
        $this->postJson('/api/v1/register/verify-otp', [
            'verification_token' => $token,
            'email_otp' => $capturedEmailOtp,
            'wa_otp' => $capturedWaOtp,
        ])->assertStatus(422);
    }

    public function test_foreign_phone_uses_gmail_only_and_skips_whatsapp(): void
    {
        Notification::fake();
        Http::fake();

        $init = $this->postJson('/api/v1/register/initiate', [
            'customer_type' => 'buyer',
            'name' => 'Pacific Roasters LLC',
            'email' => 'buyer.usa@example.com',
            'phone' => '+1 415 555 0192',
            'company_name' => 'Pacific Roasters LLC',
            'city' => 'San Francisco',
            'country' => 'United States',
            'password' => 'secret123',
            'password_confirmation' => 'secret123',
            'terms_accepted' => true,
        ]);

        $init->assertStatus(200)
            ->assertJsonPath('data.channel_mode', 'email_only')
            ->assertJsonPath('data.is_indonesia', false);

        Http::assertNothingSent();

        $emailOtp = null;
        Notification::assertSentOnDemand(
            MeridianRegistrationOtpNotification::class,
            function (MeridianRegistrationOtpNotification $notif) use (&$emailOtp) {
                $emailOtp = $notif->otpCode;
                return true;
            }
        );

        $verify = $this->postJson('/api/v1/register/verify-otp', [
            'verification_token' => $init->json('data.verification_token'),
            'email_otp' => $emailOtp,
            'wa_otp' => null,
        ]);

        $verify->assertStatus(201)
            ->assertJsonPath('data.user.customer_type', 'buyer')
            ->assertJsonPath('data.channel_mode', 'email_only');

        $user = User::where('email', 'buyer.usa@example.com')->firstOrFail();
        $this->assertNotNull($user->email_verified_at);
        $this->assertNull($user->phone_verified_at);
        $this->assertNotNull($user->terms_accepted_at);
    }

    public function test_indonesian_registration_returns_503_when_wa_gateway_is_disconnected(): void
    {
        Notification::fake();
        Http::fake([
            '127.0.0.1:3001/send-otp' => Http::response([
                'success' => false,
                'message' => 'WhatsApp Web belum terhubung.',
            ], 503),
        ]);

        $res = $this->postJson('/api/v1/register/initiate', [
            'customer_type' => 'shipper',
            'name' => 'Test Offline WA',
            'email' => 'offlinewa@example.com',
            'phone' => '+6281299988877',
            'country' => 'Indonesia',
            'password' => 'secret123',
            'password_confirmation' => 'secret123',
            'terms_accepted' => true,
        ]);

        $res->assertStatus(503)
            ->assertJsonPath('errors.wa_gateway_offline', true);

        $this->assertEquals(0, RegistrationOtp::where('email', 'offlinewa@example.com')->count());
    }

    public function test_reverse_geocode_and_ip_detect_endpoints_work_cleanly(): void
    {
        Cache::flush();
        Http::fake([
            'nominatim.openstreetmap.org/*' => Http::response([
                'address' => [
                    'city' => 'Lhokseumawe',
                    'state' => 'Aceh',
                    'country' => 'Indonesia',
                ],
            ], 200),
        ]);

        $this->getJson('/api/v1/location/reverse?lat=5.1801&lng=97.1507')
            ->assertStatus(200)
            ->assertJsonPath('data.found', true)
            ->assertJsonPath('data.city', 'Lhokseumawe')
            ->assertJsonPath('data.country', 'Indonesia');

        $this->getJson('/api/v1/location/reverse?lat=999&lng=97')
            ->assertStatus(422);

        $this->getJson('/api/v1/location/detect')
            ->assertStatus(200)
            ->assertJsonPath('data.needs_browser_gps', true);
    }

    public function test_admin_wa_gateway_endpoints_enforce_rbac_and_proxy_worker(): void
    {
        $customer = User::where('role', 'customer')->firstOrFail();
        $operator = User::where('role', 'operator')->firstOrFail();
        $admin = User::where('role', 'admin')->firstOrFail();

        $this->getJson('/api/v1/admin/wa/status')->assertStatus(401);
        $this->actingAs($customer)->getJson('/api/v1/admin/wa/status')->assertStatus(403);
        $this->actingAs($operator)->getJson('/api/v1/admin/wa/status')->assertStatus(403);

        Http::fake([
            '127.0.0.1:3001/status' => Http::response([
                'success' => true,
                'status' => 'qr',
                'connected' => false,
                'qr_data_url' => 'data:image/png;base64,iVBORw0KGgo=',
                'messages_sent' => 3,
            ], 200),
            '127.0.0.1:3001/connect' => Http::response(['success' => true], 200),
            '127.0.0.1:3001/send-otp' => Http::response(['success' => true, 'message_id' => 'test-123'], 200),
            '127.0.0.1:3001/disconnect' => Http::response(['success' => true], 200),
        ]);

        $this->actingAs($admin)->getJson('/api/v1/admin/wa/status')
            ->assertStatus(200)
            ->assertJsonPath('data.gateway.status', 'qr')
            ->assertJsonPath('data.gateway.qr_data_url', 'data:image/png;base64,iVBORw0KGgo=');

        $this->actingAs($admin)->postJson('/api/v1/admin/wa/connect', ['fresh' => true])
            ->assertStatus(200);

        $this->actingAs($admin)->postJson('/api/v1/admin/wa/test-send', ['phone' => '+6281234567890'])
            ->assertStatus(200)
            ->assertJsonPath('data.message_id', 'test-123');

        $this->actingAs($admin)->postJson('/api/v1/admin/wa/disconnect')
            ->assertStatus(200);
    }
}
