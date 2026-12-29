<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('reservation_charges', function (Blueprint $table) {
            $table->engine = 'InnoDB';
            $table->id();
            $table->foreignId('reservation_id')->constrained()->restrictOnDelete();
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->enum('charge_type', ['late', 'fuel', 'damage', 'cleaning', 'other']);
            $table->string('description', 500);
            $table->decimal('amount', 12, 2);
            $table->dateTime('charged_at', 0);
            $table->timestamps(0);

            $table->index(['reservation_id', 'charge_type']);
            $table->index('charged_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('reservation_charges');
    }
};
