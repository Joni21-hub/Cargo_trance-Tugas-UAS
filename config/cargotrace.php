<?php

return [
    'group_id' => 'Group A - Maritime Logistics',
    'route_focus' => 'Southeast Asia (Tanjung Priok / Singapore) -> Europe (Rotterdam / Hamburg)',
    'delay_threshold_hours' => env('CARGOTRACE_DELAY_THRESHOLD', 12),
    'platform_fee_percent' => (float) env('CARGOTRACE_PLATFORM_FEE_PERCENT', 2.0),
    'enable_demo_tools' => env('CARGOTRACE_ENABLE_DEMO_TOOLS', true),
    'wa_gateway_driver' => env('WA_GATEWAY_DRIVER', 'node'),
    'wa_gateway_url' => rtrim((string) env('WA_GATEWAY_URL', 'http://127.0.0.1:3001'), '/'),
    'wa_gateway_secret' => (string) env('WA_GATEWAY_SECRET', ''),
    'otp_expiry_minutes' => (int) env('MERIDIAN_OTP_EXPIRE_MINUTES', 10),
    'otp_resend_cooldown_seconds' => (int) env('MERIDIAN_OTP_COOLDOWN_SECONDS', 60),
    'terms_version' => '2026-12-06-v1',
    'primary_exception_types' => [
        'CUSTOMS_HOLD',
        'WEATHER_DELAY',
        'PORT_CONGESTION',
        'DAMAGED',
        'MISROUTED',
        'DOCUMENTATION_ISSUE',
    ],
];
