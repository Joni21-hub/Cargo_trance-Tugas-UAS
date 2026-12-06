<?php

namespace App\Http\Controllers\Api;

use App\Models\AuditLog;
use App\Models\RegistrationOtp;
use App\Services\WhatsAppGatewayService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class AdminWhatsAppController extends BaseApiController
{
    public function __construct(
        protected WhatsAppGatewayService $wa
    ) {}

    /**
     * GET /api/v1/admin/wa/status
     * Return live WA Web QR / connection status + recent registration OTP audit logs.
     */
    public function status(): JsonResponse
    {
        $gateway = $this->wa->status();

        $recentOtps = RegistrationOtp::orderByDesc('id')
            ->limit(12)
            ->get()
            ->map(function (RegistrationOtp $row) {
                $status = $row->verified_at
                    ? 'VERIFIED'
                    : ($row->isExpired() ? 'EXPIRED' : 'PENDING');

                return [
                    'id' => $row->id,
                    'name' => $row->name,
                    'email_masked' => $this->wa->maskEmail($row->email),
                    'phone_masked' => $this->wa->maskPhone($row->normalized_phone ?: $row->phone),
                    'customer_type' => $row->customer_type,
                    'channel_mode' => $row->channel_mode,
                    'email_sent_status' => $row->email_sent_status,
                    'wa_sent_status' => $row->wa_sent_status,
                    'status' => $status,
                    'created_at' => optional($row->created_at)?->toIso8601String(),
                    'verified_at' => optional($row->verified_at)?->toIso8601String(),
                ];
            });

        return $this->sendResponse([
            'gateway' => $gateway,
            'recent_otps' => $recentOtps,
        ], 'Status gateway WhatsApp Web berhasil dimuat.');
    }

    /**
     * POST /api/v1/admin/wa/connect
     */
    public function connect(Request $request): JsonResponse
    {
        $result = $this->wa->connect((bool) $request->boolean('fresh', false));

        AuditLog::create([
            'user_id' => $request->user()?->id,
            'action' => 'ADMIN_WA_CONNECT',
            'model_type' => 'WhatsAppGateway',
            'model_id' => 1,
            'new_values' => [
                'reachable' => $result['reachable'] ?? false,
                'status' => $result['data']['status'] ?? 'unknown',
            ],
            'ip_address' => $request->ip(),
        ]);

        if (!($result['success'] ?? false)) {
            return $this->sendError($result['message'] ?? 'Gagal menginisialisasi WA Web.', $result['data'] ?? null, 503);
        }

        return $this->sendResponse($result['data'], $result['message']);
    }

    /**
     * POST /api/v1/admin/wa/disconnect
     */
    public function disconnect(Request $request): JsonResponse
    {
        $result = $this->wa->disconnect();

        AuditLog::create([
            'user_id' => $request->user()?->id,
            'action' => 'ADMIN_WA_DISCONNECT',
            'model_type' => 'WhatsAppGateway',
            'model_id' => 1,
            'new_values' => ['success' => $result['success'] ?? false],
            'ip_address' => $request->ip(),
        ]);

        return $this->sendResponse($result['data'] ?? [], $result['message'] ?? 'Sesi WA Web diputus.');
    }

    /**
     * POST /api/v1/admin/wa/test-send
     */
    public function testSend(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'phone' => ['required', 'string', 'min:8', 'max:35'],
            'message' => ['nullable', 'string', 'max:500'],
        ], [
            'phone.required' => 'Nomor WhatsApp tujuan uji wajib diisi.',
        ]);

        if ($validator->fails()) {
            return $this->sendError('Validasi nomor uji WA gagal.', $validator->errors(), 422);
        }

        $analyzed = $this->wa->analyzePhone($validator->validated()['phone'], 'Indonesia');
        if (!$analyzed['valid']) {
            return $this->sendError('Format nomor WhatsApp tidak valid. Gunakan format kode negara (+62812...).', null, 422);
        }

        $demoCode = (string) random_int(100000, 999999);
        $msg = trim((string) ($validator->validated()['message'] ?? ''));
        if ($msg === '') {
            $msg = "*MERIDIAN — Uji Koneksi WA Web*\nTes pengiriman OTP Admin berhasil.\nContoh Kode Uji: *{$demoCode}*";
        }

        $send = $this->wa->sendText($analyzed['normalized'], $msg);

        AuditLog::create([
            'user_id' => $request->user()?->id,
            'action' => 'ADMIN_WA_TEST_SEND',
            'model_type' => 'WhatsAppGateway',
            'model_id' => 1,
            'new_values' => [
                'phone_masked' => $this->wa->maskPhone($analyzed['normalized']),
                'ok' => $send['ok'],
                'simulated' => $send['simulated'],
                'error' => $send['error'],
            ],
            'ip_address' => $request->ip(),
        ]);

        if (!$send['ok']) {
            return $this->sendError($send['error'] ?: 'Gagal mengirim pesan uji WhatsApp.', null, 503);
        }

        return $this->sendResponse([
            'to' => $analyzed['display'],
            'message_id' => $send['message_id'],
            'simulated' => $send['simulated'],
        ], 'Pesan uji WhatsApp berhasil dikirim ke ' . $analyzed['display'] . '.');
    }
}
