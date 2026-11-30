<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('export_products', function (Blueprint $table) {
            if (!Schema::hasColumn('export_products', 'images')) {
                $table->json('images')->nullable()->after('description');
            }
        });
    }

    public function down(): void
    {
        Schema::table('export_products', function (Blueprint $table) {
            if (Schema::hasColumn('export_products', 'images')) {
                $table->dropColumn('images');
            }
        });
    }
};
