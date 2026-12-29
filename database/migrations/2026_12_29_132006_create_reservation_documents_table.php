<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('reservation_documents', function (Blueprint $table) {
            $table->engine = 'InnoDB';
            $table->id();
            $table->foreignId('reservation_id')->constrained()->restrictOnDelete();
            $table->foreignId('uploaded_by')->constrained('users')->restrictOnDelete();
            $table->enum('document_type', ['drivers_license', 'secondary_id', 'other']);
            $table->string('disk', 32);
            $table->string('path', 500);
            $table->string('original_name', 255);
            $table->string('mime_type', 100);
            $table->unsignedBigInteger('size_bytes');
            $table->enum('verification_status', ['pending', 'verified', 'rejected'])
                ->default('pending');
            $table->date('expires_at')->nullable();
            $table->foreignId('verified_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->dateTime('verified_at', 0)->nullable();
            $table->string('rejection_reason', 500)->nullable();
            $table->timestamps(0);

            $table->index(['reservation_id', 'document_type']);
            $table->index(['document_type', 'expires_at']);
            $table->index('verification_status');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('reservation_documents');
    }
};
