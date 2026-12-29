<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('vehicles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('category_id')->constrained('vehicle_categories')->restrictOnDelete();
            $table->string('name', 150);
            $table->string('plate_number', 32)->unique();
            $table->string('vin', 32)->nullable()->unique();
            $table->string('make', 100);
            $table->string('model', 100);
            $table->unsignedSmallInteger('year');
            $table->string('color', 50)->nullable();
            $table->unsignedTinyInteger('seats');
            $table->enum('transmission', ['automatic', 'manual']);
            $table->unsignedBigInteger('current_mileage');
            $table->enum('status', ['available', 'maintenance', 'retired'])->default('available');
            $table->decimal('daily_rate', 12, 2);
            $table->decimal('security_deposit', 12, 2);
            $table->timestamps();
            $table->softDeletes();

            $table->index(['status', 'category_id']);
            $table->index('deleted_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('vehicles');
    }
};
