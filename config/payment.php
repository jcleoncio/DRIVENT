<?php

return [
    'channels' => [
        'gcash' => [
            'enabled' => (bool) env('RENTAL_GCASH_ENABLED', false),
            'label' => 'GCash',
            'method' => 'e_wallet',
            'account_name' => env('RENTAL_GCASH_ACCOUNT_NAME'),
            'account_number' => env('RENTAL_GCASH_ACCOUNT_NUMBER'),
            'bank_name' => null,
            'qr_image_url' => env('RENTAL_GCASH_QR_IMAGE_URL'),
        ],
        'bank_transfer' => [
            'enabled' => (bool) env('RENTAL_BANK_TRANSFER_ENABLED', false),
            'label' => 'Bank transfer',
            'method' => 'bank_transfer',
            'account_name' => env('RENTAL_BANK_ACCOUNT_NAME'),
            'account_number' => env('RENTAL_BANK_ACCOUNT_NUMBER'),
            'bank_name' => env('RENTAL_BANK_NAME'),
            'qr_image_url' => env('RENTAL_BANK_QR_IMAGE_URL'),
        ],
    ],
];
