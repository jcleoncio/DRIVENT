<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('rental_event_photos', function (Blueprint $table) {
            $table->engine = 'InnoDB';
            $table->id();
            $table->foreignId('rental_event_id')->constrained()->cascadeOnDelete();
            $table->string('disk', 32);
            $table->string('path', 500);
            $table->string('caption', 255)->nullable();
            $table->timestamps(0);

            $table->index('rental_event_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('rental_event_photos');
    }
};
