<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('payment_submissions', function (Blueprint $table) {
            $table->engine = 'InnoDB';
            $table->id();
            $table->foreignId('reservation_id')->constrained()->restrictOnDelete();
            $table->foreignId('submitted_by')->constrained('users')->restrictOnDelete();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->foreignId('payment_id')->nullable()->unique()->constrained()->restrictOnDelete();
            $table->enum('method', ['bank_transfer', 'e_wallet']);
            $table->decimal('amount', 12, 2);
            $table->string('reference', 100);
            $table->string('disk', 32);
            $table->string('path', 500);
            $table->string('original_name', 255);
            $table->string('mime_type', 100);
            $table->unsignedBigInteger('size_bytes');
            $table->enum('status', ['pending', 'approved', 'rejected', 'withdrawn'])
                ->default('pending');
            $table->dateTime('submitted_at', 0);
            $table->dateTime('reviewed_at', 0)->nullable();
            $table->string('rejection_reason', 500)->nullable();
            $table->timestamps(0);

            $table->index(['reservation_id', 'status', 'submitted_at']);
            $table->index(['status', 'submitted_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payment_submissions');
    }
};
