<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (!Schema::hasColumn('users', 'phone_verified_at')) {
                $table->timestamp('phone_verified_at')->nullable()->after('email_verified_at');
            }
            if (!Schema::hasColumn('users', 'terms_accepted_at')) {
                $table->timestamp('terms_accepted_at')->nullable()->after('verified_at');
            }
            if (!Schema::hasColumn('users', 'terms_version')) {
                $table->string('terms_version', 40)->nullable()->after('terms_accepted_at');
            }
            if (!Schema::hasColumn('users', 'terms_accepted_ip')) {
                $table->string('terms_accepted_ip', 45)->nullable()->after('terms_version');
            }
            if (!Schema::hasColumn('users', 'latitude')) {
                $table->decimal('latitude', 10, 7)->nullable()->after('country');
            }
            if (!Schema::hasColumn('users', 'longitude')) {
                $table->decimal('longitude', 10, 7)->nullable()->after('latitude');
            }
            if (!Schema::hasColumn('users', 'location_source')) {
                $table->string('location_source', 40)->nullable()->after('longitude');
            }
        });

        Schema::create('registration_otps', function (Blueprint $table) {
            $table->id();
            $table->string('verification_token', 80)->unique();
            $table->string('name', 120);
            $table->string('email', 150)->index();
            $table->string('phone', 40)->nullable();
            $table->string('normalized_phone', 40)->nullable()->index();
            $table->string('company_name', 160)->nullable();
            $table->string('city', 100)->nullable();
            $table->string('country', 100)->nullable();
            $table->string('address', 500)->nullable();
            $table->string('identity_number', 80)->nullable();
            $table->decimal('latitude', 10, 7)->nullable();
            $table->decimal('longitude', 10, 7)->nullable();
            $table->string('location_source', 40)->nullable();
            $table->string('password_hash');
            $table->string('customer_type', 20)->default('shipper');
            $table->string('channel_mode', 20)->default('dual'); // dual | email_only
            $table->string('email_otp_hash')->nullable();
            $table->string('wa_otp_hash')->nullable();
            $table->string('email_sent_status', 30)->default('PENDING');
            $table->string('wa_sent_status', 30)->default('SKIPPED');
            $table->text('email_error')->nullable();
            $table->text('wa_error')->nullable();
            $table->unsignedTinyInteger('attempts')->default(0);
            $table->unsignedTinyInteger('resend_count')->default(0);
            $table->timestamp('last_sent_at')->nullable();
            $table->timestamp('expires_at')->nullable();
            $table->timestamp('verified_at')->nullable();
            $table->boolean('terms_accepted')->default(false);
            $table->string('terms_version', 40)->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('registration_otps');

        Schema::table('users', function (Blueprint $table) {
            $cols = array_filter([
                'phone_verified_at',
                'terms_accepted_at',
                'terms_version',
                'terms_accepted_ip',
                'latitude',
                'longitude',
                'location_source',
            ], fn ($col) => Schema::hasColumn('users', $col));

            if (!empty($cols)) {
                $table->dropColumn($cols);
            }
        });
    }
};
