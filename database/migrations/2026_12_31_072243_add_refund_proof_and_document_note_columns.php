<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('payments', function (Blueprint $table): void {
            $table->string('proof_disk', 32)->nullable()->after('notes');
            $table->string('proof_path', 500)->nullable()->after('proof_disk');
            $table->string('proof_original_name', 255)->nullable()->after('proof_path');
            $table->string('proof_mime_type', 100)->nullable()->after('proof_original_name');
        });

        Schema::table('reservation_documents', function (Blueprint $table): void {
            $table->string('verification_note', 500)->nullable()->after('rejection_reason');
        });
    }

    public function down(): void
    {
        Schema::table('payments', function (Blueprint $table): void {
            $table->dropColumn([
                'proof_disk',
                'proof_path',
                'proof_original_name',
                'proof_mime_type',
            ]);
        });

        Schema::table('reservation_documents', function (Blueprint $table): void {
            $table->dropColumn('verification_note');
        });
    }
};
