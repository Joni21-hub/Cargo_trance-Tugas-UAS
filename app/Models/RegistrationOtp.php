<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class RegistrationOtp extends Model
{
    protected $fillable = [
        'verification_token',
        'name',
        'email',
        'phone',
        'normalized_phone',
        'company_name',
        'city',
        'country',
        'address',
        'identity_number',
        'latitude',
        'longitude',
        'location_source',
        'password_hash',
        'customer_type',
        'channel_mode',
        'email_otp_hash',
        'wa_otp_hash',
        'email_sent_status',
        'wa_sent_status',
        'email_error',
        'wa_error',
        'attempts',
        'resend_count',
        'last_sent_at',
        'expires_at',
        'verified_at',
        'terms_accepted',
        'terms_version',
        'ip_address',
    ];

    protected $hidden = [
        'password_hash',
        'email_otp_hash',
        'wa_otp_hash',
    ];

    protected function casts(): array
    {
        return [
            'latitude' => 'float',
            'longitude' => 'float',
            'attempts' => 'integer',
            'resend_count' => 'integer',
            'last_sent_at' => 'datetime',
            'expires_at' => 'datetime',
            'verified_at' => 'datetime',
            'terms_accepted' => 'boolean',
        ];
    }

    public function requiresWhatsApp(): bool
    {
        return $this->channel_mode === 'dual';
    }

    public function isExpired(): bool
    {
        return $this->expires_at !== null && $this->expires_at->isPast();
    }
}
