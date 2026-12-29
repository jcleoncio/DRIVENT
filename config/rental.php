<?php

return [
    'admin' => [
        'name' => env('ADMIN_NAME'),
        'email' => env('ADMIN_EMAIL'),
        'password' => env('ADMIN_PASSWORD'),
    ],
    'minimum_age' => 21,
    'down_payment_percent' => '30.00',
    'down_payment_due_hours' => 24,
    'cancellation_refund_hours' => 48,
    'no_show_after_hours' => 3,
    'pickup_grace_minutes' => 60,
    'hourly_late_fee' => '200.00',
    'extra_day_threshold_hours' => 4,
    'vehicle_gap_hours' => 3,
];
