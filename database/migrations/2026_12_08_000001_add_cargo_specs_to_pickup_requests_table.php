<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('pickup_requests', function (Blueprint $table) {
            if (!Schema::hasColumn('pickup_requests', 'cargo_category')) {
                $table->string('cargo_category', 100)->nullable()->after('commodity_summary');
            }
            if (!Schema::hasColumn('pickup_requests', 'estimated_weight_kg')) {
                $table->decimal('estimated_weight_kg', 12, 2)->nullable()->after('cargo_category');
            }
            if (!Schema::hasColumn('pickup_requests', 'estimated_quantity')) {
                $table->unsignedInteger('estimated_quantity')->nullable()->after('estimated_weight_kg');
            }
        });
    }

    public function down(): void
    {
        Schema::table('pickup_requests', function (Blueprint $table) {
            $cols = array_values(array_filter(
                ['cargo_category', 'estimated_weight_kg', 'estimated_quantity'],
                fn (string $col) => Schema::hasColumn('pickup_requests', $col)
            ));
            if (!empty($cols)) {
                $table->dropColumn($cols);
            }
        });
    }
};
