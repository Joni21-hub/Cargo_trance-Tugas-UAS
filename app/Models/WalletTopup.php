<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class WalletTopup extends Model
{
    use HasFactory;

    protected $fillable = [
        'invoice_code',
        'user_id',
        'amount_usd',
        'exchange_rate_idr',
        'unique_code_idr',
        'gross_amount_idr',
        'nmid',
        'merchant_name',
        'qris_payload',
        'status',
        'payer_channel',
        'issuer_rrn',
        'expires_at',
        'paid_at',
    ];

    protected $casts = [
        'amount_usd' => 'float',
        'exchange_rate_idr' => 'float',
        'unique_code_idr' => 'integer',
        'gross_amount_idr' => 'float',
        'expires_at' => 'datetime',
        'paid_at' => 'datetime',
    ];

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
