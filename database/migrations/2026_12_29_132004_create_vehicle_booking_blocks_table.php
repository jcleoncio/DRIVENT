<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('vehicle_booking_blocks', function (Blueprint $table) {
            $table->engine = 'InnoDB';
            $table->foreignId('reservation_id')->primary();
            $table->foreign('reservation_id')
                ->references('id')
                ->on('reservations')
                ->cascadeOnDelete();
            $table->foreignId('vehicle_id')->constrained()->cascadeOnDelete();
            $table->dateTime('blocked_start_at', 0);
            $table->dateTime('blocked_end_at', 0);
            $table->timestamps(0);

            $table->index(
                ['vehicle_id', 'blocked_start_at', 'blocked_end_at'],
                'booking_blocks_vehicle_time_idx',
            );
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('vehicle_booking_blocks');
    }
};
