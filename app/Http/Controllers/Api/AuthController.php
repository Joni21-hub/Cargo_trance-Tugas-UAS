<?php

namespace App\Http\Controllers\Api;

use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

class AuthController extends BaseApiController
{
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
            'address' => $data['address'] ?? null,
            'identity_number' => $data['identity_number'] ?? null,
            'password' => Hash::make($data['password']),
            'role' => 'customer',
            'customer_type' => $customerType,
            'wallet_balance_usd' => 0,
            'is_verified' => false,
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
            'identity_number' => $user->identity_number,
            'bio' => $user->bio,
            'is_verified' => (bool) $user->is_verified,
            'verified_at' => $user->verified_at,
            'location_id' => $user->location_id,
            'branch_location' => $user->branchLocation,
            'wallet_balance_usd' => (float) ($user->wallet_balance_usd ?? 0),
        ];
    }
}
