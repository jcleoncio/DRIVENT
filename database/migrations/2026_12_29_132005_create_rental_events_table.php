<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('rental_events', function (Blueprint $table) {
            $table->engine = 'InnoDB';
            $table->id();
            $table->foreignId('reservation_id')->constrained()->restrictOnDelete();
            $table->foreignId('recorded_by')->constrained('users')->restrictOnDelete();
            $table->enum('event_type', ['pickup', 'return']);
            $table->dateTime('occurred_at', 0);
            $table->unsignedBigInteger('odometer');
            $table->unsignedTinyInteger('fuel_level');
            $table->text('damage_notes')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps(0);

            $table->unique(['reservation_id', 'event_type']);
            $table->index('occurred_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('rental_events');
    }
};
