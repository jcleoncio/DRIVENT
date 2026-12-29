<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('reservations', function (Blueprint $table) {
            $table->engine = 'InnoDB';
            $table->id();
            $table->foreignId('customer_id')->constrained('users')->restrictOnDelete();
            $table->foreignId('vehicle_id')->constrained()->restrictOnDelete();
            $table->enum('status', [
                'pending',
                'awaiting_down_payment',
                'confirmed',
                'active',
                'completed',
                'rejected',
                'cancelled',
                'expired',
                'no_show',
            ])->default('pending');
            $table->dateTime('pickup_at', 0);
            $table->dateTime('expected_return_at', 0);
            $table->unsignedSmallInteger('rented_periods');
            $table->unsignedTinyInteger('customer_age_at_booking');
            $table->decimal('rental_fee', 12, 2);
            $table->decimal('daily_rate_snapshot', 12, 2);
            $table->decimal('down_payment_percent_snapshot', 5, 2);
            $table->decimal('down_payment_amount_snapshot', 12, 2);
            $table->decimal('security_deposit_snapshot', 12, 2);
            $table->unsignedTinyInteger('minimum_age_snapshot');
            $table->unsignedSmallInteger('down_payment_due_hours_snapshot');
            $table->unsignedSmallInteger('cancellation_refund_hours_snapshot');
            $table->unsignedSmallInteger('no_show_after_hours_snapshot');
            $table->unsignedSmallInteger('pickup_grace_minutes_snapshot');
            $table->decimal('hourly_late_fee_snapshot', 12, 2);
            $table->unsignedSmallInteger('extra_day_threshold_hours_snapshot');
            $table->unsignedSmallInteger('vehicle_gap_hours_snapshot');
            $table->dateTime('down_payment_due_at', 0)->nullable();
            $table->dateTime('approved_at', 0)->nullable();
            $table->foreignId('approved_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->dateTime('rejected_at', 0)->nullable();
            $table->dateTime('cancelled_at', 0)->nullable();
            $table->dateTime('expired_at', 0)->nullable();
            $table->dateTime('completed_at', 0)->nullable();
            $table->foreignId('acted_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->string('cancellation_reason', 500)->nullable();
            $table->timestamps(0);

            $table->index(['customer_id', 'status', 'created_at']);
            $table->index(
                ['vehicle_id', 'status', 'pickup_at', 'expected_return_at'],
                'reservations_vehicle_status_period_idx',
            );
            $table->index(['status', 'down_payment_due_at']);
            $table->index(['status', 'pickup_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('reservations');
    }
};
