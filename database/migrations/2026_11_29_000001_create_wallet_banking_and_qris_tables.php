<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('user_bank_accounts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('bank_code', 32);
            $table->string('bank_name', 100);
            $table->string('account_number', 40);
            $table->string('account_holder_name', 120);
            $table->string('branch_or_swift', 80)->nullable();
            $table->boolean('is_primary')->default(false);
            $table->timestamps();

            $table->index(['user_id', 'is_primary']);
            $table->unique(['user_id', 'bank_code', 'account_number'], 'uba_user_bank_acc_unique');
        });

        Schema::create('wallet_topups', function (Blueprint $table) {
            $table->id();
            $table->string('invoice_code', 40)->unique();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->decimal('amount_usd', 14, 2);
            $table->decimal('exchange_rate_idr', 14, 2)->default(16200.00);
            $table->unsignedSmallInteger('unique_code_idr')->default(0);
            $table->decimal('gross_amount_idr', 18, 2);
            $table->string('nmid', 32);
            $table->string('merchant_name', 80);
            $table->text('qris_payload');
            $table->string('status', 24)->default('PENDING'); // PENDING, PAID, EXPIRED, CANCELLED
            $table->string('payer_channel', 60)->nullable();
            $table->string('issuer_rrn', 32)->nullable();
            $table->timestamp('expires_at')->nullable();
            $table->timestamp('paid_at')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'status']);
        });

        Schema::create('wallet_withdrawals', function (Blueprint $table) {
            $table->id();
            $table->string('withdrawal_code', 40)->unique();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('bank_account_id')->nullable()->constrained('user_bank_accounts')->nullOnDelete();
            $table->string('bank_code', 32);
            $table->string('bank_name', 100);
            $table->string('account_number', 40);
            $table->string('account_holder_name', 120);
            $table->string('branch_or_swift', 80)->nullable();
            $table->decimal('amount_usd', 14, 2);
            $table->decimal('exchange_rate_idr', 14, 2)->default(16200.00);
            $table->decimal('admin_fee_usd', 14, 2)->default(0.00);
            $table->decimal('net_amount_idr', 18, 2);
            $table->string('payout_rail', 24)->default('BI-FAST'); // BI-FAST, RTGS, SWIFT
            $table->string('settlement_ref', 48);
            $table->string('status', 24)->default('COMPLETED'); // PROCESSING, COMPLETED, REJECTED
            $table->string('notes', 255)->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('wallet_withdrawals');
        Schema::dropIfExists('wallet_topups');
        Schema::dropIfExists('user_bank_accounts');
    }
};
