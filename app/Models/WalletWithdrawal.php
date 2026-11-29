<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class WalletWithdrawal extends Model
{
    use HasFactory;

    protected $fillable = [
        'withdrawal_code',
        'user_id',
        'bank_account_id',
        'bank_code',
        'bank_name',
        'account_number',
        'account_holder_name',
        'branch_or_swift',
        'amount_usd',
        'exchange_rate_idr',
        'admin_fee_usd',
        'net_amount_idr',
        'payout_rail',
        'settlement_ref',
        'status',
        'notes',
        'completed_at',
    ];

    protected $casts = [
        'amount_usd' => 'float',
        'exchange_rate_idr' => 'float',
        'admin_fee_usd' => 'float',
        'net_amount_idr' => 'float',
        'completed_at' => 'datetime',
    ];

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function bankAccount()
    {
        return $this->belongsTo(UserBankAccount::class, 'bank_account_id');
    }
}
