<?php

namespace App\Models;

use App\Notifications\MeridianResetPasswordNotification;
use Illuminate\Contracts\Translation\HasLocalePreference;
// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable implements HasLocalePreference
{
    public const LOGIN_ALIAS_MAP = [
        'shipper@cargotrace.com' => 'shipper.sumatra@cargotrace.com',
        'shipper@gmail.com' => 'shipper.sumatra@cargotrace.com',
        'customer@gmail.com' => 'shipper.sumatra@cargotrace.com',
        'customer@cargotrace.com' => 'shipper.sumatra@cargotrace.com',
        'koperasi@cargotrace.com' => 'shipper.sumatra@cargotrace.com',
        'buyer@gmail.com' => 'buyer@cargotrace.com',
        'operator@gmail.com' => 'operator@cargotrace.com',
        'admin@gmail.com' => 'admin@cargotrace.com',
    ];

    /**
     * @return list<string>
     */
    public static function aliasEmails(): array
    {
        return array_keys(self::LOGIN_ALIAS_MAP);
    }

    /**
     * Resolve alias demo user IDs to their canonical loginable account ID.
     */
    public static function resolveCanonicalUserId(?int $userId): ?int
    {
        if (!$userId) {
            return null;
        }

        $user = self::select('id', 'email')->find($userId);
        if (!$user) {
            return $userId;
        }

        $normalized = strtolower(trim((string) $user->email));
        $canonicalEmail = self::LOGIN_ALIAS_MAP[$normalized] ?? null;
        if (!$canonicalEmail) {
            return $userId;
        }

        $canonicalId = self::where('email', $canonicalEmail)->value('id');

        return $canonicalId ? (int) $canonicalId : $userId;
    }

    /**
     * Semua email/notifikasi ke pengguna dirender dalam Bahasa Indonesia.
     */
    public function preferredLocale(): string
    {
        return 'id';
    }

    /** @use HasFactory<\Database\Factories\UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'email',
        'phone',
        'company_name',
        'address',
        'city',
        'country',
        'latitude',
        'longitude',
        'location_source',
        'identity_number',
        'bio',
        'is_verified',
        'verified_at',
        'email_verified_at',
        'phone_verified_at',
        'terms_accepted_at',
        'terms_version',
        'terms_accepted_ip',
        'password',
        'role',
        'customer_type',
        'location_id',
        'wallet_balance_usd',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected $appends = [
        'member_code',
    ];

    public function getMemberCodeAttribute(): ?string
    {
        $id = $this->attributes['id'] ?? null;
        if (!$id) {
            return null;
        }

        $role = $this->attributes['role'] ?? 'customer';
        if ($role === 'admin') {
            $prefix = 'MRD-ADM-';
        } elseif ($role === 'operator') {
            $prefix = 'MRD-OPR-';
        } elseif ($role === 'surveyor') {
            $prefix = 'MRD-SRV-';
        } else {
            $cType = $this->attributes['customer_type'] ?? null;
            if (!in_array($cType, ['shipper', 'buyer'], true)) {
                $email = strtolower((string) ($this->attributes['email'] ?? ''));
                $cType = str_contains($email, 'buyer') ? 'buyer' : 'shipper';
            }
            $prefix = $cType === 'buyer' ? 'MRD-BYR-' : 'MRD-SHP-';
        }

        return $prefix . str_pad((string) $id, 4, '0', STR_PAD_LEFT);
    }

    /**
     * Find a canonical user by their unique Member ID (e.g. MRD-BYR-0005, BYR-0005, MRD-SHP-0017),
     * numeric ID, or exact email, optionally enforcing customer_type ('buyer' or 'shipper').
     */
    public static function findMemberByCode(?string $rawInput, ?string $expectedCustomerType = null): ?self
    {
        $clean = trim((string) $rawInput);
        if ($clean === '') {
            return null;
        }

        $user = null;
        $prefixMatched = null;

        if (str_contains($clean, '@')) {
            $lower = strtolower($clean);
            $mapped = self::LOGIN_ALIAS_MAP[$lower] ?? $lower;
            $user = self::with('branchLocation:id,code,name,island,type')
                ->whereRaw('LOWER(email) = ?', [$mapped])
                ->first();
        } elseif (preg_match('/^(?:MRD[-_\s]?)?(BYR|SHP|OPR|ADM|SRV)[-_\s]?0*(\d+)$/i', $clean, $m)) {
            $prefixMatched = strtoupper($m[1]);
            $canonicalId = self::resolveCanonicalUserId((int) $m[2]);
            $user = $canonicalId
                ? self::with('branchLocation:id,code,name,island,type')->find($canonicalId)
                : null;
        } elseif (preg_match('/^#?0*(\d+)$/', $clean, $m)) {
            $canonicalId = self::resolveCanonicalUserId((int) $m[1]);
            $user = $canonicalId
                ? self::with('branchLocation:id,code,name,island,type')->find($canonicalId)
                : null;
        }

        if (!$user) {
            return null;
        }

        if ($prefixMatched === 'BYR' && !$user->isBuyer()) {
            return null;
        }
        if ($prefixMatched === 'SHP' && !$user->isShipper()) {
            return null;
        }
        if ($prefixMatched === 'OPR' && !$user->isOperator()) {
            return null;
        }
        if ($prefixMatched === 'ADM' && !$user->isAdmin()) {
            return null;
        }
        if ($prefixMatched === 'SRV' && !$user->isSurveyor()) {
            return null;
        }

        if ($expectedCustomerType === 'buyer' && !$user->isBuyer()) {
            return null;
        }
        if ($expectedCustomerType === 'shipper' && !$user->isShipper()) {
            return null;
        }

        return $user;
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'phone_verified_at' => 'datetime',
            'verified_at' => 'datetime',
            'terms_accepted_at' => 'datetime',
            'is_verified' => 'boolean',
            'latitude' => 'float',
            'longitude' => 'float',
            'password' => 'hashed',
            'wallet_balance_usd' => 'float',
        ];
    }

    public function isAdmin(): bool
    {
        return $this->role === 'admin';
    }

    public function isOperator(): bool
    {
        return $this->role === 'operator';
    }

    public function isCustomer(): bool
    {
        return $this->role === 'customer';
    }

    public function effectiveCustomerType(): ?string
    {
        if (!$this->isCustomer()) {
            return null;
        }

        if (in_array($this->customer_type, ['shipper', 'buyer'], true)) {
            return $this->customer_type;
        }

        return str_contains(strtolower((string) $this->email), 'buyer') ? 'buyer' : 'shipper';
    }

    public function isShipper(): bool
    {
        return $this->isCustomer() && $this->effectiveCustomerType() === 'shipper';
    }

    public function isBuyer(): bool
    {
        return $this->isCustomer() && $this->effectiveCustomerType() === 'buyer';
    }

    public function effectiveRole(): string
    {
        return $this->isCustomer()
            ? ($this->effectiveCustomerType() ?? 'shipper')
            : (string) $this->role;
    }

    public function isSurveyor(): bool
    {
        return $this->role === 'surveyor';
    }

    public function shipments()
    {
        return $this->hasMany(Shipment::class, 'customer_id');
    }

    public function branchLocation()
    {
        return $this->belongsTo(Location::class, 'location_id');
    }

    /**
     * Send Indonesian password reset notification with web SPA reset URL.
     */
    public function sendPasswordResetNotification($token): void
    {
        $resetUrl = url('/reset-password?' . http_build_query([
            'token' => (string) $token,
            'email' => (string) $this->email,
        ]));

        $this->notify(new MeridianResetPasswordNotification((string) $token, $resetUrl));
    }

    public function appNotifications()
    {
        return $this->hasMany(AppNotification::class, 'user_id')->latest();
    }

    public function walletMutations()
    {
        return $this->hasMany(WalletMutation::class, 'user_id')->latest();
    }

    public function bankAccounts()
    {
        return $this->hasMany(UserBankAccount::class, 'user_id')
            ->orderByDesc('is_primary')
            ->orderByDesc('id');
    }

    public function walletTopups()
    {
        return $this->hasMany(WalletTopup::class, 'user_id')->latest();
    }

    public function walletWithdrawals()
    {
        return $this->hasMany(WalletWithdrawal::class, 'user_id')->latest();
    }

    public function exportProducts()
    {
        return $this->hasMany(ExportProduct::class, 'shipper_id');
    }

    public function pickupRequests()
    {
        return $this->hasMany(PickupRequest::class, 'shipper_id')->latest();
    }

    public function supportTickets()
    {
        return $this->hasMany(SupportTicket::class, 'user_id')->latest();
    }
}
