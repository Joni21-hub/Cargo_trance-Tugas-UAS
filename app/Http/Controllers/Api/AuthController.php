<?php

namespace App\Http\Controllers\Api;

use App\Models\AuditLog;
use App\Models\RegistrationOtp;
use App\Models\User;
use App\Notifications\MeridianRegistrationOtpNotification;
use App\Services\WhatsAppGatewayService;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

class AuthController extends BaseApiController
{
    public function __construct(
        protected WhatsAppGatewayService $waGateway
    ) {}
    /**
     * POST /api/v1/login
     * Authenticate user with email & password using Laravel session.
     */
    public function login(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        if ($validator->fails()) {
            return $this->sendError('Validation failed', $validator->errors(), 422);
        }

        $credentials = $validator->validated();
        $credentials['email'] = $this->resolveLoginEmail($credentials['email']);

        if (!Auth::guard('web')->attempt($credentials, true)) {
            return $this->sendError('Invalid email or password.', null, 401);
        }

        if ($request->hasSession()) {
            $request->session()->regenerate();
        }

        /** @var User $user */
        $user = Auth::guard('web')->user();
        $token = $user->createToken('meridian-api-token')->plainTextToken;

        return $this->sendResponse([
            'user' => $this->formatUser($user),
            'token' => $token,
            'token_type' => 'Bearer',
        ], 'Authenticated successfully');
    }

    /**
     * POST /api/v1/register
     * Public registration is strictly locked to 'customer' role with explicit customer_type ('shipper' or 'buyer').
     * Operators & Admins are provisioned only by Admin.
     */
    public function register(Request $request): JsonResponse
    {
        $passwordRules = ['required', 'string', 'min:6'];
        if ($request->filled('password_confirmation') || $request->has('password_confirmation')) {
            $passwordRules[] = 'confirmed';
        }

        $validator = Validator::make($request->all(), [
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:150', 'unique:users,email'],
            'password' => $passwordRules,
            'customer_type' => ['nullable', 'in:shipper,buyer'],
            'account_type' => ['nullable', 'in:shipper,buyer'],
            'phone' => ['nullable', 'string', 'max:40'],
            'company_name' => ['nullable', 'string', 'max:160'],
            'city' => ['nullable', 'string', 'max:100'],
            'country' => ['nullable', 'string', 'max:100'],
            'address' => ['nullable', 'string', 'max:500'],
            'identity_number' => ['nullable', 'string', 'max:80'],
            'latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'longitude' => ['nullable', 'numeric', 'between:-180,180'],
            'location_source' => ['nullable', 'string', 'max:40'],
            'terms_accepted' => ['nullable', 'boolean'],
        ], [
            'email.unique' => 'Email ini sudah terdaftar. Silakan gunakan email lain atau langsung masuk ke akun Anda.',
            'email.email' => 'Format email tidak valid.',
            'email.required' => 'Email aktif wajib diisi.',
            'name.required' => 'Nama lengkap penanggung jawab wajib diisi.',
            'password.required' => 'Kata sandi wajib diisi.',
            'password.min' => 'Kata sandi minimal 6 karakter.',
            'password.confirmed' => 'Konfirmasi kata sandi tidak cocok. Pastikan kedua kolom kata sandi sama persis.',
        ]);

        if ($validator->fails()) {
            return $this->sendError('Validation failed', $validator->errors(), 422);
        }

        $data = $validator->validated();
        $requestedRole = strtolower(trim((string) $request->input('role', '')));
        $customerType = $data['customer_type']
            ?? $data['account_type']
            ?? (in_array($requestedRole, ['shipper', 'buyer'], true) ? $requestedRole : 'shipper');

        $country = isset($data['country']) && trim((string) $data['country']) !== ''
            ? trim((string) $data['country'])
            : ($customerType === 'shipper' ? 'Indonesia' : null);

        $user = User::create([
            'name' => $data['name'],
            'email' => $data['email'],
            'phone' => $data['phone'] ?? null,
            'company_name' => $data['company_name'] ?? null,
            'city' => $data['city'] ?? null,
            'country' => $country,
            'latitude' => $data['latitude'] ?? null,
            'longitude' => $data['longitude'] ?? null,
            'location_source' => $data['location_source'] ?? null,
            'address' => $data['address'] ?? null,
            'identity_number' => $data['identity_number'] ?? null,
            'password' => Hash::make($data['password']),
            'role' => 'customer',
            'customer_type' => $customerType,
            'wallet_balance_usd' => 0,
            'is_verified' => false,
            'terms_accepted_at' => !empty($data['terms_accepted']) ? now() : null,
            'terms_version' => !empty($data['terms_accepted']) ? (string) config('cargotrace.terms_version', '2026-12-06-v1') : null,
            'terms_accepted_ip' => !empty($data['terms_accepted']) ? $request->ip() : null,
        ]);

        Auth::guard('web')->login($user, true);

        if ($request->hasSession()) {
            $request->session()->regenerate();
        }

        $token = $user->createToken('meridian-api-token')->plainTextToken;

        return $this->sendResponse([
            'user' => $this->formatUser($user),
            'token' => $token,
            'token_type' => 'Bearer',
        ], 'Account registered successfully', 201);
    }

    /**
     * POST /api/v1/register/initiate
     * Validate registration data + legal T&C consent, determine dual OTP (+62) vs Gmail-only (foreign),
     * store pending registration, and dispatch OTP(s).
     */
    public function initiateRegister(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:150', 'unique:users,email'],
            'password' => ['required', 'string', 'min:6', 'confirmed'],
            'customer_type' => ['required', 'in:shipper,buyer'],
            'phone' => ['required', 'string', 'min:8', 'max:40'],
            'company_name' => ['nullable', 'string', 'max:160'],
            'city' => ['nullable', 'string', 'max:100'],
            'country' => ['nullable', 'string', 'max:100'],
            'address' => ['nullable', 'string', 'max:500'],
            'identity_number' => ['nullable', 'string', 'max:80'],
            'latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'longitude' => ['nullable', 'numeric', 'between:-180,180'],
            'location_source' => ['nullable', 'string', 'max:40'],
            'terms_accepted' => ['accepted'],
        ], [
            'name.required' => 'Nama lengkap penanggung jawab wajib diisi.',
            'email.required' => 'Email aktif wajib diisi.',
            'email.email' => 'Format email tidak valid.',
            'email.unique' => 'Email ini sudah terdaftar. Silakan masuk atau gunakan email lain.',
            'password.required' => 'Kata sandi wajib diisi.',
            'password.min' => 'Kata sandi minimal 6 karakter.',
            'password.confirmed' => 'Konfirmasi kata sandi tidak cocok.',
            'customer_type.required' => 'Pilih peran terlebih dahulu (Pengirim atau Pembeli).',
            'phone.required' => 'Nomor telepon / WhatsApp aktif wajib diisi.',
            'terms_accepted.accepted' => 'Anda wajib membaca dan menyetujui Syarat & Ketentuan serta Kebijakan Privasi sesuai hukum yang berlaku.',
        ]);

        if ($validator->fails()) {
            return $this->sendError('Validasi data pendaftaran gagal.', $validator->errors(), 422);
        }

        $data = $validator->validated();
        $email = strtolower(trim($data['email']));

        $country = isset($data['country']) && trim((string) $data['country']) !== ''
            ? trim((string) $data['country'])
            : ($data['customer_type'] === 'shipper' ? 'Indonesia' : null);

        $phoneInfo = $this->waGateway->analyzePhone($data['phone'], $country);
        if (!$phoneInfo['valid']) {
            return $this->sendError(
                'Format nomor telepon tidak valid. Gunakan awalan kode negara, misalnya +62 812xxxx untuk Indonesia atau +1/+65/+31 untuk luar negeri.',
                ['phone' => ['Nomor telepon tidak valid.']],
                422
            );
        }

        if (config('mail.default') === 'smtp' && blank(config('mail.mailers.smtp.username'))) {
            return $this->sendError(
                'Layanan email OTP (Gmail SMTP) belum dikonfigurasi oleh Administrator.',
                null,
                503
            );
        }

        $rateKey = 'reg-init:' . sha1($email . '|' . ($request->ip() ?? 'unknown'));
        if (RateLimiter::tooManyAttempts($rateKey, 6)) {
            $wait = RateLimiter::availableIn($rateKey);
            return $this->sendError("Terlalu banyak permintaan pendaftaran. Coba lagi dalam {$wait} detik.", null, 429);
        }
        RateLimiter::hit($rateKey, 60);

        $channelMode = $phoneInfo['channel_mode']; // 'dual' (+62) | 'email_only' (foreign)
        $expireMinutes = max(3, (int) config('cargotrace.otp_expiry_minutes', 10));
        $cooldownSeconds = max(15, (int) config('cargotrace.otp_resend_cooldown_seconds', 60));

        $emailOtp = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        $waOtp = $channelMode === 'dual' ? str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT) : null;

        // Clean any older unverified OTP rows for the same email to keep pending state tidy
        RegistrationOtp::where('email', $email)->whereNull('verified_at')->delete();

        $pending = RegistrationOtp::create([
            'verification_token' => Str::random(64),
            'name' => trim($data['name']),
            'email' => $email,
            'phone' => $phoneInfo['display'],
            'normalized_phone' => $phoneInfo['normalized'],
            'company_name' => $data['company_name'] ?? null,
            'city' => $data['city'] ?? null,
            'country' => $country,
            'address' => $data['address'] ?? null,
            'identity_number' => $data['identity_number'] ?? null,
            'latitude' => isset($data['latitude']) ? (float) $data['latitude'] : null,
            'longitude' => isset($data['longitude']) ? (float) $data['longitude'] : null,
            'location_source' => $data['location_source'] ?? null,
            'password_hash' => Hash::make($data['password']),
            'customer_type' => $data['customer_type'],
            'channel_mode' => $channelMode,
            'email_otp_hash' => Hash::make($emailOtp),
            'wa_otp_hash' => $waOtp ? Hash::make($waOtp) : null,
            'email_sent_status' => 'PENDING',
            'wa_sent_status' => $channelMode === 'dual' ? 'PENDING' : 'SKIPPED_FOREIGN',
            'attempts' => 0,
            'resend_count' => 0,
            'last_sent_at' => now(),
            'expires_at' => now()->addMinutes($expireMinutes),
            'terms_accepted' => true,
            'terms_version' => (string) config('cargotrace.terms_version', '2026-12-06-v1'),
            'ip_address' => $request->ip(),
        ]);

        // 1. Dispatch Gmail OTP
        try {
            Notification::route('mail', $email)->notify(
                new MeridianRegistrationOtpNotification($emailOtp, $pending->name, $pending->customer_type, $expireMinutes)
            );
            $pending->email_sent_status = in_array(config('mail.default'), ['log', 'array'], true) ? 'LOGGED' : 'SENT';
        } catch (\Throwable $e) {
            $pending->delete();
            Log::error('Registration email OTP failed: ' . $e->getMessage());
            return $this->sendError(
                'Gagal mengirim kode OTP ke Gmail Anda. Pastikan alamat email benar atau hubungi Bantuan Admin.',
                null,
                503
            );
        }

        // 2. Dispatch WhatsApp OTP (mandatory only for Indonesian +62 numbers)
        if ($channelMode === 'dual' && $waOtp !== null) {
            $waResult = $this->waGateway->sendOtp($phoneInfo['normalized'], $waOtp, $pending->name, $pending->customer_type);
            if (!$waResult['ok']) {
                $pending->delete();
                return $this->sendError(
                    $waResult['error'] ?: 'Gateway WhatsApp Web belum terhubung oleh Admin. Nomor Indonesia (+62) wajib menerima OTP WhatsApp.',
                    ['wa_gateway_offline' => true],
                    503
                );
            }
            $pending->wa_sent_status = $waResult['simulated'] ? 'SIMULATED' : 'SENT';
        }

        $pending->save();

        AuditLog::create([
            'user_id' => null,
            'action' => 'REGISTER_OTP_SENT',
            'model_type' => 'RegistrationOtp',
            'model_id' => $pending->id,
            'new_values' => [
                'email_masked' => $this->waGateway->maskEmail($email),
                'phone_masked' => $this->waGateway->maskPhone($phoneInfo['normalized']),
                'channel_mode' => $channelMode,
                'customer_type' => $pending->customer_type,
            ],
            'ip_address' => $request->ip(),
        ]);

        $respPayload = [
            'verification_token' => $pending->verification_token,
            'channel_mode' => $channelMode,
            'is_indonesia' => $phoneInfo['is_indonesia'],
            'email_masked' => $this->waGateway->maskEmail($email),
            'phone_masked' => $this->waGateway->maskPhone($phoneInfo['normalized']),
            'expires_in_seconds' => $expireMinutes * 60,
            'cooldown_seconds' => $cooldownSeconds,
        ];

        if (app()->isLocal() && in_array(config('mail.default'), ['log', 'array'], true)) {
            $respPayload['dev_email_otp'] = $emailOtp;
        }
        if (app()->isLocal() && $channelMode === 'dual' && $this->waGateway->driver() === 'log') {
            $respPayload['dev_wa_otp'] = $waOtp;
        }

        $msg = $channelMode === 'dual'
            ? 'Kode OTP verifikasi telah dikirim ke Gmail dan WhatsApp Anda.'
            : 'Nomor luar negeri terdeteksi: kode OTP dikirim ke Gmail Anda saja.';

        return $this->sendResponse($respPayload, $msg, 200);
    }

    /**
     * POST /api/v1/register/verify-otp
     * Verify Gmail OTP (+ WA OTP if dual/+62) and finalize account creation in users table.
     */
    public function verifyRegisterOtp(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'verification_token' => ['required', 'string'],
            'email_otp' => ['required', 'digits:6'],
            'wa_otp' => ['nullable', 'digits:6'],
        ], [
            'verification_token.required' => 'Sesi verifikasi tidak ditemukan. Silakan ulangi pendaftaran.',
            'email_otp.required' => 'Kode OTP Gmail wajib diisi.',
            'email_otp.digits' => 'Kode OTP Gmail harus 6 digit angka.',
            'wa_otp.digits' => 'Kode OTP WhatsApp harus 6 digit angka.',
        ]);

        if ($validator->fails()) {
            return $this->sendError('Format kode OTP tidak valid.', $validator->errors(), 422);
        }

        $data = $validator->validated();
        $pending = RegistrationOtp::where('verification_token', trim($data['verification_token']))->first();

        if (!$pending || $pending->verified_at !== null) {
            return $this->sendError('Sesi verifikasi pendaftaran tidak valid atau sudah selesai digunakan.', null, 422);
        }

        if ($pending->isExpired()) {
            return $this->sendError('Kode OTP sudah kedaluwarsa. Silakan klik "Kirim Ulang OTP" atau daftar ulang.', null, 422);
        }

        if ($pending->attempts >= 5) {
            return $this->sendError('Percobaan salah melebihi batas (5 kali). Silakan kirim ulang kode OTP baru.', null, 429);
        }

        if ($pending->requiresWhatsApp() && empty($data['wa_otp'])) {
            return $this->sendError('Nomor Indonesia (+62) wajib memasukkan Kode OTP WhatsApp beserta Kode OTP Gmail.', [
                'wa_otp' => ['Kode OTP WhatsApp wajib diisi.'],
            ], 422);
        }

        $emailOk = $pending->email_otp_hash && Hash::check($data['email_otp'], $pending->email_otp_hash);
        $waOk = !$pending->requiresWhatsApp()
            || ($pending->wa_otp_hash && Hash::check((string) ($data['wa_otp'] ?? ''), $pending->wa_otp_hash));

        if (!$emailOk || !$waOk) {
            $pending->increment('attempts');
            $remaining = max(0, 5 - $pending->attempts);

            if (!$emailOk && !$waOk) {
                $msg = "Kode OTP Gmail dan WhatsApp salah. Sisa percobaan: {$remaining}.";
            } elseif (!$emailOk) {
                $msg = "Kode OTP Gmail tidak sesuai. Sisa percobaan: {$remaining}.";
            } else {
                $msg = "Kode OTP WhatsApp tidak sesuai. Sisa percobaan: {$remaining}.";
            }

            return $this->sendError($msg, ['attempts_remaining' => $remaining], 422);
        }

        if (User::whereRaw('LOWER(email) = ?', [strtolower($pending->email)])->exists()) {
            return $this->sendError('Alamat email tersebut sudah terdaftar sebelumnya.', null, 422);
        }

        /** @var User $user */
        $user = DB::transaction(function () use ($pending, $request) {
            $locked = RegistrationOtp::where('id', $pending->id)->lockForUpdate()->firstOrFail();
            if ($locked->verified_at !== null) {
                abort(422, 'Pendaftaran ini sudah diselesaikan.');
            }

            $created = new User();
            $created->name = $locked->name;
            $created->email = $locked->email;
            $created->phone = $locked->phone;
            $created->company_name = $locked->company_name;
            $created->city = $locked->city;
            $created->country = $locked->country;
            $created->latitude = $locked->latitude;
            $created->longitude = $locked->longitude;
            $created->location_source = $locked->location_source;
            $created->address = $locked->address;
            $created->identity_number = $locked->identity_number;
            $created->role = 'customer';
            $created->customer_type = $locked->customer_type;
            $created->wallet_balance_usd = 0;
            $created->is_verified = false;
            $created->email_verified_at = now();
            $created->phone_verified_at = $locked->requiresWhatsApp() ? now() : null;
            $created->terms_accepted_at = now();
            $created->terms_version = $locked->terms_version;
            $created->terms_accepted_ip = $request->ip() ?: $locked->ip_address;
            // Assign pre-hashed password directly to avoid double-hashing with 'hashed' cast
            $created->setRawAttributes(array_merge($created->getAttributes(), [
                'password' => $locked->password_hash,
            ]));
            $created->save();

            $locked->forceFill([
                'verified_at' => now(),
                'email_otp_hash' => null,
                'wa_otp_hash' => null,
            ])->save();

            AuditLog::create([
                'user_id' => $created->id,
                'action' => 'USER_REGISTERED_OTP',
                'model_type' => 'User',
                'model_id' => $created->id,
                'new_values' => [
                    'customer_type' => $created->customer_type,
                    'channel_mode' => $locked->channel_mode,
                    'terms_version' => $created->terms_version,
                    'location_source' => $created->location_source,
                ],
                'ip_address' => $request->ip(),
            ]);

            return $created;
        });

        Auth::guard('web')->login($user, true);

        if ($request->hasSession()) {
            $request->session()->regenerate();
        }

        $token = $user->createToken('meridian-api-token')->plainTextToken;

        return $this->sendResponse([
            'user' => $this->formatUser($user),
            'token' => $token,
            'token_type' => 'Bearer',
            'channel_mode' => $pending->channel_mode,
        ], 'Verifikasi berhasil! Akun Meridian Anda telah aktif.', 201);
    }

    /**
     * POST /api/v1/register/resend-otp
     * Re-generate and re-send OTP(s) after cooldown elapsed.
     */
    public function resendRegisterOtp(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'verification_token' => ['required', 'string'],
        ]);

        if ($validator->fails()) {
            return $this->sendError('Token verifikasi wajib disertakan.', $validator->errors(), 422);
        }

        $pending = RegistrationOtp::where('verification_token', trim($validator->validated()['verification_token']))->first();
        if (!$pending || $pending->verified_at !== null) {
            return $this->sendError('Sesi verifikasi tidak ditemukan atau sudah selesai.', null, 422);
        }

        $cooldownSeconds = max(15, (int) config('cargotrace.otp_resend_cooldown_seconds', 60));
        if ($pending->last_sent_at) {
            $elapsed = (int) $pending->last_sent_at->diffInSeconds(now());
            if ($elapsed < $cooldownSeconds) {
                $wait = $cooldownSeconds - $elapsed;
                return $this->sendError("Silakan tunggu {$wait} detik sebelum mengirim ulang kode OTP.", ['retry_after' => $wait], 429);
            }
        }

        $expireMinutes = max(3, (int) config('cargotrace.otp_expiry_minutes', 10));
        $emailOtp = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        $waOtp = $pending->requiresWhatsApp() ? str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT) : null;

        try {
            Notification::route('mail', $pending->email)->notify(
                new MeridianRegistrationOtpNotification($emailOtp, $pending->name, $pending->customer_type, $expireMinutes)
            );
            $pending->email_sent_status = in_array(config('mail.default'), ['log', 'array'], true) ? 'LOGGED' : 'SENT';
        } catch (\Throwable $e) {
            return $this->sendError('Gagal mengirim ulang OTP ke Gmail: ' . $e->getMessage(), null, 503);
        }

        if ($pending->requiresWhatsApp() && $waOtp !== null) {
            $waResult = $this->waGateway->sendOtp((string) $pending->normalized_phone, $waOtp, $pending->name, $pending->customer_type);
            if (!$waResult['ok']) {
                return $this->sendError($waResult['error'] ?: 'Gagal mengirim ulang OTP WhatsApp.', null, 503);
            }
            $pending->wa_sent_status = $waResult['simulated'] ? 'SIMULATED' : 'SENT';
        }

        $pending->forceFill([
            'email_otp_hash' => Hash::make($emailOtp),
            'wa_otp_hash' => $waOtp ? Hash::make($waOtp) : null,
            'attempts' => 0,
            'resend_count' => $pending->resend_count + 1,
            'last_sent_at' => now(),
            'expires_at' => now()->addMinutes($expireMinutes),
        ])->save();

        $payload = [
            'verification_token' => $pending->verification_token,
            'channel_mode' => $pending->channel_mode,
            'cooldown_seconds' => $cooldownSeconds,
            'expires_in_seconds' => $expireMinutes * 60,
        ];
        if (app()->isLocal() && in_array(config('mail.default'), ['log', 'array'], true)) {
            $payload['dev_email_otp'] = $emailOtp;
        }
        if (app()->isLocal() && $pending->requiresWhatsApp() && $this->waGateway->driver() === 'log') {
            $payload['dev_wa_otp'] = $waOtp;
        }

        return $this->sendResponse($payload, 'Kode OTP baru telah dikirim ulang.');
    }

    /**
     * POST /api/v1/forgot-password
     * Generate a short-lived password reset token and dispatch email notification.
     */
    public function forgotPassword(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'email' => ['required', 'email'],
        ], [
            'email.required' => 'Alamat email wajib diisi.',
            'email.email' => 'Format alamat email tidak valid.',
        ]);

        if ($validator->fails()) {
            return $this->sendError('Validasi permintaan lupa sandi gagal.', $validator->errors(), 422);
        }

        // Tolak lebih awal bila SMTP (Gmail) dipilih tetapi kredensial belum diisi di .env
        if (config('mail.default') === 'smtp' && blank(config('mail.mailers.smtp.username'))) {
            Log::warning('Forgot password: SMTP mailer aktif tetapi MAIL_USERNAME/MAIL_PASSWORD belum dikonfigurasi.');

            return $this->sendError(
                'Layanan email pemulihan belum dikonfigurasi oleh Administrator. Silakan hubungi Bantuan Admin.',
                null,
                503
            );
        }

        $email = $this->resolveLoginEmail($validator->validated()['email']);
        $throttleKey = 'forgot-pw:' . sha1($email . '|' . ($request->ip() ?? 'unknown'));
        $throttleSeconds = (int) config('auth.passwords.users.throttle', 60);

        $user = User::whereRaw('LOWER(email) = ?', [$email])->first();
        $broker = Password::broker();

        // Enforce consistent cooldown across both found and non-found accounts
        if (($user && $broker->getRepository()->recentlyCreatedToken($user)) || RateLimiter::tooManyAttempts($throttleKey, 1)) {
            return $this->sendError(
                "Permintaan atur ulang kata sandi sudah dikirim baru-baru ini. Silakan tunggu {$throttleSeconds} detik sebelum mencoba lagi.",
                null,
                429
            );
        }

        RateLimiter::hit($throttleKey, $throttleSeconds);

        $payload = ['sent' => true];

        if ($user) {
            $token = $broker->createToken($user);

            try {
                $user->sendPasswordResetNotification($token);
            } catch (\Throwable $e) {
                // Batalkan token & cooldown agar pengguna dapat mencoba lagi setelah server email diperbaiki
                $broker->getRepository()->delete($user);
                RateLimiter::clear($throttleKey);
                Log::error('Forgot password: gagal mengirim email pemulihan.', [
                    'user_id' => $user->id,
                    'mailer' => config('mail.default'),
                    'error' => $e->getMessage(),
                ]);

                return $this->sendError(
                    'Email pemulihan gagal dikirim karena gangguan server email. Silakan coba beberapa saat lagi atau hubungi Bantuan Admin.',
                    null,
                    503
                );
            }

            AuditLog::create([
                'user_id' => $user->id,
                'action' => 'PASSWORD_RESET_REQUESTED',
                'model_type' => 'User',
                'model_id' => $user->id,
                'new_values' => ['email' => $user->email],
                'ip_address' => $request->ip(),
            ]);

            if (app()->isLocal() && in_array(config('mail.default'), ['log', 'array'], true)) {
                $payload['dev_token'] = $token;
                $payload['dev_reset_url'] = url('/reset-password?' . http_build_query([
                    'token' => $token,
                    'email' => $user->email,
                ]));
            }
        }

        return $this->sendResponse(
            $payload,
            'Jika email tersebut terdaftar di sistem Meridian, tautan dan token pemulihan kata sandi telah dikirim.'
        );
    }

    /**
     * POST /api/v1/reset-password
     * Validate reset token and update user password cleanly.
     */
    public function resetPassword(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'token' => ['required', 'string'],
            'email' => ['required', 'email'],
            'password' => ['required', 'string', 'min:6', 'confirmed'],
        ], [
            'token.required' => 'Token pemulihan wajib diisi.',
            'email.required' => 'Alamat email wajib diisi.',
            'email.email' => 'Format alamat email tidak valid.',
            'password.required' => 'Kata sandi baru wajib diisi.',
            'password.min' => 'Kata sandi baru minimal 6 karakter.',
            'password.confirmed' => 'Konfirmasi kata sandi baru tidak cocok.',
        ]);

        if ($validator->fails()) {
            return $this->sendError('Validasi pengaturan ulang kata sandi gagal.', $validator->errors(), 422);
        }

        $data = $validator->validated();
        $email = $this->resolveLoginEmail($data['email']);
        $matchedUser = User::whereRaw('LOWER(email) = ?', [$email])->first();

        $status = Password::broker()->reset(
            [
                'email' => $matchedUser?->email ?? $email,
                'token' => trim($data['token']),
                'password' => $data['password'],
                'password_confirmation' => $request->input('password_confirmation'),
            ],
            function (User $user, string $password) use ($request) {
                $user->forceFill([
                    'password' => Hash::make($password),
                    'remember_token' => Str::random(60),
                ])->save();

                event(new PasswordReset($user));

                AuditLog::create([
                    'user_id' => $user->id,
                    'action' => 'PASSWORD_RESET',
                    'model_type' => 'User',
                    'model_id' => $user->id,
                    'new_values' => ['email' => $user->email],
                    'ip_address' => $request->ip(),
                ]);
            }
        );

        if ($status === Password::PASSWORD_RESET) {
            return $this->sendResponse(
                ['reset' => true, 'email' => $email],
                'Kata sandi Anda berhasil diperbarui. Silakan masuk dengan kata sandi baru.'
            );
        }

        if ($status === Password::INVALID_USER) {
            return $this->sendError(
                'Akun dengan alamat email tersebut tidak ditemukan.',
                ['email' => ['Akun dengan alamat email tersebut tidak ditemukan.']],
                422
            );
        }

        return $this->sendError(
            'Token pemulihan kata sandi tidak valid atau sudah kedaluwarsa. Silakan ajukan permintaan baru.',
            ['token' => ['Token pemulihan kata sandi tidak valid atau sudah kedaluwarsa.']],
            422
        );
    }

    /**
     * Normalize email and map demo aliases consistently across login and recovery flows.
     */
    protected function resolveLoginEmail(string $email): string
    {
        $normalized = strtolower(trim($email));

        return User::LOGIN_ALIAS_MAP[$normalized] ?? $normalized;
    }

    /**
     * POST /api/v1/logout
     */
    public function logout(Request $request): JsonResponse
    {
        $sanctumUser = Auth::guard('sanctum')->user();
        if ($sanctumUser && method_exists($sanctumUser, 'currentAccessToken')) {
            $accessToken = $sanctumUser->currentAccessToken();
            if ($accessToken && method_exists($accessToken, 'delete')) {
                $accessToken->delete();
            }
        }

        Auth::guard('web')->logout();

        if ($request->hasSession()) {
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        return $this->sendResponse(null, 'Signed out successfully');
    }

    /**
     * GET /api/v1/user
     */
    public function user(Request $request): JsonResponse
    {
        /** @var User|null $user */
        $user = $request->user() ?? Auth::guard('sanctum')->user();

        if (!$user) {
            return $this->sendError('Unauthenticated', null, 401);
        }

        return $this->sendResponse($this->formatUser($user), 'User profile retrieved');
    }

    protected function formatUser(User $user): array
    {
        $user->loadMissing('branchLocation:id,code,name,island,type');

        return [
            'id' => $user->id,
            'member_code' => $user->member_code,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role,
            'customer_type' => $user->effectiveCustomerType(),
            'phone' => $user->phone,
            'company_name' => $user->company_name,
            'address' => $user->address,
            'city' => $user->city,
            'country' => $user->country,
            'latitude' => $user->latitude,
            'longitude' => $user->longitude,
            'location_source' => $user->location_source,
            'identity_number' => $user->identity_number,
            'bio' => $user->bio,
            'is_verified' => (bool) $user->is_verified,
            'verified_at' => $user->verified_at,
            'email_verified_at' => $user->email_verified_at,
            'phone_verified_at' => $user->phone_verified_at,
            'terms_accepted_at' => $user->terms_accepted_at,
            'terms_version' => $user->terms_version,
            'location_id' => $user->location_id,
            'branch_location' => $user->branchLocation,
            'wallet_balance_usd' => (float) ($user->wallet_balance_usd ?? 0),
        ];
    }
}
