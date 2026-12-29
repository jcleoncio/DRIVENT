<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('payments', function (Blueprint $table) {
            $table->engine = 'InnoDB';
            $table->id();
            $table->foreignId('reservation_id')->constrained()->restrictOnDelete();
            $table->foreignId('recorded_by')->constrained('users')->restrictOnDelete();
            $table->enum('kind', [
                'down_payment',
                'balance',
                'security_deposit',
                'deposit_refund',
                'refund',
                'charge_payment',
            ]);
            $table->enum('method', ['cash', 'bank_transfer', 'e_wallet', 'other']);
            $table->decimal('amount', 12, 2);
            $table->string('reference', 100)->nullable();
            $table->string('notes', 500)->nullable();
            $table->dateTime('paid_at', 0);
            $table->timestamps(0);

            $table->index(['reservation_id', 'kind', 'paid_at']);
            $table->index(['recorded_by', 'paid_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payments');
    }
};
