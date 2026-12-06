<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class WhatsAppGatewayService
{
    public function driver(): string
    {
        return strtolower((string) config('cargotrace.wa_gateway_driver', 'node'));
    }

    public function baseUrl(): string
    {
        return rtrim((string) config('cargotrace.wa_gateway_url', 'http://127.0.0.1:3001'), '/');
    }

    /**
     * Normalize a phone input and determine whether it is an Indonesian number (+62/08)
     * or a foreign number (non-+62 international prefix).
     *
     * @return array{valid: bool, raw: string, normalized: string, display: string, is_indonesia: bool, channel_mode: string}
     */
    public function analyzePhone(?string $rawPhone, ?string $country = null): array
    {
        $raw = trim((string) $rawPhone);
        if ($raw === '') {
            return [
                'valid' => false,
                'raw' => '',
                'normalized' => '',
                'display' => '',
                'is_indonesia' => true,
                'channel_mode' => 'dual',
            ];
        }

        $hasPlus = str_starts_with($raw, '+');
        $digits = preg_replace('/\D+/', '', $raw) ?? '';
        $hasDoubleZero = !$hasPlus && str_starts_with($digits, '00');
        if ($hasDoubleZero) {
            $digits = substr($digits, 2);
            $hasPlus = true;
        }

        if (strlen($digits) < 8 || strlen($digits) > 16) {
            return [
                'valid' => false,
                'raw' => $raw,
                'normalized' => $digits,
                'display' => $raw,
                'is_indonesia' => true,
                'channel_mode' => 'dual',
            ];
        }

        $isIndonesia = false;
        $normalized = $digits;

        if ($hasPlus) {
            if (str_starts_with($digits, '62')) {
                $rest = ltrim(substr($digits, 2), '0');
                $normalized = '62' . $rest;
                $isIndonesia = true;
            } else {
                $isIndonesia = false;
            }
        } elseif (str_starts_with($digits, '62') && strlen($digits) >= 10) {
            $rest = ltrim(substr($digits, 2), '0');
            $normalized = '62' . $rest;
            $isIndonesia = true;
        } elseif (str_starts_with($digits, '08') || (str_starts_with($digits, '0') && $this->isIndonesianCountry($country))) {
            $normalized = '62' . ltrim(substr($digits, 1), '0');
            $isIndonesia = true;
        } elseif (str_starts_with($digits, '8') && $this->isIndonesianCountry($country)) {
            $normalized = '62' . $digits;
            $isIndonesia = true;
        } else {
            $isIndonesia = $this->isIndonesianCountry($country) && str_starts_with($digits, '0');
        }

        return [
            'valid' => true,
            'raw' => $raw,
            'normalized' => $normalized,
            'display' => '+' . $normalized,
            'is_indonesia' => $isIndonesia,
            'channel_mode' => $isIndonesia ? 'dual' : 'email_only',
        ];
    }

    public function maskPhone(?string $normalized): ?string
    {
        $digits = preg_replace('/\D+/', '', (string) $normalized) ?? '';
        $len = strlen($digits);
        if ($len < 6) {
            return $digits ?: null;
        }

        return '+' . substr($digits, 0, 4) . str_repeat('*', max(2, $len - 7)) . substr($digits, -3);
    }

    public function maskEmail(string $email): string
    {
        $parts = explode('@', trim($email), 2);
        if (count($parts) !== 2) {
            return $email;
        }
        [$local, $domain] = $parts;
        $visible = mb_substr($local, 0, min(2, mb_strlen($local)));

        return $visible . str_repeat('*', max(3, mb_strlen($local) - 2)) . '@' . $domain;
    }

    /**
     * Fetch live WA Web Gateway status & QR code for Admin Dashboard.
     */
    public function status(): array
    {
        if ($this->driver() === 'log') {
            return [
                'driver' => 'log',
                'reachable' => true,
                'connected' => true,
                'status' => 'connected',
                'status_label' => 'Mode Simulasi (Log Driver)',
                'phone_number' => '6280000000000',
                'push_name' => 'Meridian Sandbox OTP',
                'qr_data_url' => null,
                'last_error' => null,
                'messages_sent' => 0,
            ];
        }

        try {
            $res = Http::withHeaders($this->headers())
                ->timeout(4)
                ->get($this->baseUrl() . '/status');

            if ($res->successful()) {
                $json = $res->json();
                return [
                    'driver' => 'node',
                    'reachable' => true,
                    'connected' => (bool) ($json['connected'] ?? false),
                    'status' => (string) ($json['status'] ?? 'disconnected'),
                    'status_label' => $this->translateStatus((string) ($json['status'] ?? 'disconnected')),
                    'phone_number' => $json['phone_number'] ?? null,
                    'push_name' => $json['push_name'] ?? null,
                    'qr_data_url' => $json['qr_data_url'] ?? null,
                    'last_error' => $json['last_error'] ?? null,
                    'messages_sent' => (int) ($json['messages_sent'] ?? 0),
                    'updated_at' => $json['updated_at'] ?? null,
                ];
            }

            return [
                'driver' => 'node',
                'reachable' => false,
                'connected' => false,
                'status' => 'error',
                'status_label' => 'Gateway WA Merespons Error (' . $res->status() . ')',
                'qr_data_url' => null,
                'last_error' => $res->body(),
            ];
        } catch (\Throwable $e) {
            return [
                'driver' => 'node',
                'reachable' => false,
                'connected' => false,
                'status' => 'offline',
                'status_label' => 'Service Node WA Web Belum Berjalan',
                'qr_data_url' => null,
                'last_error' => $e->getMessage(),
            ];
        }
    }

    public function connect(bool $fresh = false): array
    {
        if ($this->driver() === 'log') {
            return $this->status();
        }

        try {
            $res = Http::withHeaders($this->headers())
                ->timeout(8)
                ->post($this->baseUrl() . '/connect', ['fresh' => $fresh]);

            if (!$res->successful()) {
                return [
                    'success' => false,
                    'reachable' => true,
                    'message' => 'Gagal memulai sesi WA Web: ' . ($res->json('message') ?? $res->body()),
                    'data' => $this->status(),
                ];
            }

            return [
                'success' => true,
                'reachable' => true,
                'message' => 'Sesi WA Web diinisialisasi. Scan QR Code pada halaman ini.',
                'data' => $this->status(),
            ];
        } catch (\Throwable $e) {
            return [
                'success' => false,
                'reachable' => false,
                'message' => 'Service WA Web Node.js tidak terjangkau di ' . $this->baseUrl() . '. Jalankan "npm --prefix wa-gateway start" terlebih dahulu.',
                'data' => $this->status(),
            ];
        }
    }

    public function disconnect(): array
    {
        if ($this->driver() === 'log') {
            return ['success' => true, 'message' => 'Mode simulasi diputus.', 'data' => $this->status()];
        }

        try {
            $res = Http::withHeaders($this->headers())
                ->timeout(8)
                ->post($this->baseUrl() . '/disconnect');

            return [
                'success' => $res->successful(),
                'message' => $res->json('message') ?? 'Sesi WhatsApp Web berhasil diputus.',
                'data' => $this->status(),
            ];
        } catch (\Throwable $e) {
            return [
                'success' => false,
                'message' => 'Gagal memutus sesi WA Web: ' . $e->getMessage(),
                'data' => $this->status(),
            ];
        }
    }

    /**
     * Send an OTP / text notification to a normalized WhatsApp number.
     *
     * @return array{ok: bool, simulated: bool, message_id: string|null, error: string|null}
     */
    public function sendOtp(string $normalizedPhone, string $otpCode, string $recipientName, string $customerType): array
    {
        $roleLabel = $customerType === 'buyer' ? 'Pembeli (Buyer)' : 'Pengirim (Shipper)';
        $text = "*MERIDIAN — Verifikasi Akun*\n"
            . "Halo {$recipientName},\n\n"
            . "Kode OTP pendaftaran Anda sebagai *{$roleLabel}*:\n"
            . "*{$otpCode}*\n\n"
            . "Berlaku selama " . (int) config('cargotrace.otp_expiry_minutes', 10) . " menit. Jangan berikan kode ini kepada siapa pun.";

        return $this->sendText($normalizedPhone, $text);
    }

    /**
     * @return array{ok: bool, simulated: bool, message_id: string|null, error: string|null}
     */
    public function sendText(string $normalizedPhone, string $message): array
    {
        if ($this->driver() === 'log') {
            Log::info('[WA OTP LOG]', ['phone' => $normalizedPhone, 'message' => $message]);
            return [
                'ok' => true,
                'simulated' => true,
                'message_id' => 'sim-' . bin2hex(random_bytes(4)),
                'error' => null,
            ];
        }

        try {
            $res = Http::withHeaders($this->headers())
                ->timeout(10)
                ->post($this->baseUrl() . '/send-otp', [
                    'phone' => $normalizedPhone,
                    'message' => $message,
                ]);

            if ($res->successful() && $res->json('success')) {
                return [
                    'ok' => true,
                    'simulated' => false,
                    'message_id' => $res->json('message_id'),
                    'error' => null,
                ];
            }

            $err = (string) ($res->json('message') ?? $res->body() ?? 'Gagal mengirim pesan WhatsApp.');
            return [
                'ok' => false,
                'simulated' => false,
                'message_id' => null,
                'error' => $err,
            ];
        } catch (\Throwable $e) {
            Log::warning('WA Gateway request failed: ' . $e->getMessage());
            return [
                'ok' => false,
                'simulated' => false,
                'message_id' => null,
                'error' => 'Gateway WA Web belum aktif atau tidak terhubung (' . $e->getMessage() . ').',
            ];
        }
    }

    protected function headers(): array
    {
        $secret = (string) config('cargotrace.wa_gateway_secret', '');
        return $secret !== '' ? ['X-Gateway-Secret' => $secret] : [];
    }

    protected function isIndonesianCountry(?string $country): bool
    {
        $c = strtolower(trim((string) $country));
        return $c === '' || str_contains($c, 'indonesia') || $c === 'id';
    }

    protected function translateStatus(string $status): string
    {
        return match ($status) {
            'connected' => 'Terhubung & Siap Mengirim OTP',
            'qr' => 'Menunggu Scan QR Code di WhatsApp HP',
            'connecting' => 'Menghubungkan ke Server WhatsApp...',
            'logged_out' => 'Sesi Keluar — Perlu Scan Ulang QR',
            'error' => 'Terjadi Gangguan Koneksi',
            default => 'Belum Terhubung',
        };
    }
}
