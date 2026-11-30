<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('escrow_transactions', function (Blueprint $table) {
            if (!Schema::hasColumn('escrow_transactions', 'platform_fee_rate')) {
                $table->decimal('platform_fee_rate', 5, 2)->default(2.00)->after('amount_usd');
            }
            if (!Schema::hasColumn('escrow_transactions', 'platform_fee_usd')) {
                $table->decimal('platform_fee_usd', 12, 2)->default(0.00)->after('platform_fee_rate');
            }
            if (!Schema::hasColumn('escrow_transactions', 'net_payout_usd')) {
                $table->decimal('net_payout_usd', 12, 2)->default(0.00)->after('platform_fee_usd');
            }
        });
    }

    public function down(): void
    {
        Schema::table('escrow_transactions', function (Blueprint $table) {
            $drop = [];
            foreach (['platform_fee_rate', 'platform_fee_usd', 'net_payout_usd'] as $col) {
                if (Schema::hasColumn('escrow_transactions', $col)) {
                    $drop[] = $col;
                }
            }
            if ($drop !== []) {
                $table->dropColumn($drop);
            }
        });
    }
};
