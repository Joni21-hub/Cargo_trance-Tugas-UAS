<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('customer_type', 20)->nullable()->after('role'); // shipper | buyer (for role = customer)
            $table->index(['role', 'customer_type']);
        });

        // Backfill existing customer accounts cleanly based on email/name conventions
        DB::table('users')
            ->where('role', 'customer')
            ->whereNull('customer_type')
            ->orderBy('id')
            ->chunkById(100, function ($users) {
                foreach ($users as $user) {
                    $email = strtolower((string) ($user->email ?? ''));
                    $name = strtolower((string) ($user->name ?? ''));
                    $isBuyer = str_contains($email, 'buyer')
                        || str_contains($name, 'pembeli')
                        || str_contains($name, 'buyer');

                    DB::table('users')
                        ->where('id', $user->id)
                        ->update(['customer_type' => $isBuyer ? 'buyer' : 'shipper']);
                }
            });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropIndex(['role', 'customer_type']);
            $table->dropColumn('customer_type');
        });
    }
};
