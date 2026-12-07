<?php

namespace App\Http\Controllers\Api;

use App\Models\AuditLog;
use App\Models\PickupRequest;
use App\Models\User;
use App\Services\NotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class PickupRequestController extends BaseApiController
{
    public function __construct(
        protected NotificationService $notificationService
    ) {}

    /**
     * GET /api/v1/pickup-requests
     * Shipper sees own calls; Operator & Admin see incoming branch/all inspection calls.
     */
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $query = PickupRequest::with([
            'shipper:id,name,email,role,customer_type,phone,company_name,address,city,country,is_verified',
            'buyer:id,name,email,role,customer_type,phone,company_name,city,country,is_verified',
            'branchLocation:id,code,name,island,type,latitude,longitude',
            'destinationLocation:id,code,name,island,type,country,latitude,longitude',
            'assignedOperator:id,name,email,role,phone',
            'shipment:id,tracking_number,status',
        ]);

        if ($user->role === 'customer') {
            $query->where(function ($q) use ($user) {
                $q->where('shipper_id', $user->id)->orWhere('buyer_id', $user->id);
            });
        } elseif ($request->filled('branch_location_id')) {
            $query->where('branch_location_id', (int) $request->query('branch_location_id'));
        }

        if ($request->filled('status')) {
            $query->where('status', $request->query('status'));
        }

        $items = $query->latest()->limit(60)->get();

        return $this->sendResponse($items, 'Daftar panggilan penjemputan & cek fisik berhasil dimuat');
    }

    /**
     * POST /api/v1/pickup-requests
     * Shipper clicks "Buat Pengiriman" to call Branch Operator to physically inspect goods at Shipper's location.
     * Note: Shipper does NOT enter official weight/seal/container manifest — only Operator records official shipment!
     */
    public function store(Request $request): JsonResponse
    {
        $user = $request->user();

        if ($user && $user->isBuyer()) {
            return $this->sendError('Fitur panggil penjemputan Operator hanya untuk akun Pengirim (Shipper).', null, 403);
        }

        $validator = Validator::make($request->all(), [
            'buyer_id' => ['nullable', 'exists:users,id'],
            'buyer_code' => ['nullable', 'string', 'max:120'],
            'branch_location_id' => ['required', 'exists:locations,id'],
            'destination_location_id' => ['nullable', 'exists:locations,id'],
            'pickup_city' => ['required', 'string', 'max:120'],
            'pickup_address' => ['required', 'string', 'max:500'],
            'pickup_latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'pickup_longitude' => ['nullable', 'numeric', 'between:-180,180'],
            'target_days' => ['nullable', 'integer', 'min:1', 'max:120'],
            'preferred_mode' => ['nullable', 'in:SEA,AIR'],
            'agreed_escrow_usd' => ['nullable', 'numeric', 'min:0', 'max:100000000'],
            'commodity_summary' => ['required', 'string', 'max:255'],
            'cargo_category' => ['nullable', 'string', 'max:100'],
            'estimated_weight_kg' => ['nullable', 'numeric', 'min:0.1', 'max:100000000'],
            'estimated_quantity' => ['nullable', 'integer', 'min:1', 'max:10000000'],
            'scheduled_note' => ['nullable', 'string', 'max:600'],
        ]);

        if ($validator->fails()) {
            return $this->sendError('Validasi panggilan operator gagal', $validator->errors(), 422);
        }

        $data = $validator->validated();

        $resolvedBuyerId = null;
        if (!empty($data['buyer_code'])) {
            $matchedBuyer = User::findMemberByCode((string) $data['buyer_code'], 'buyer');
            if (!$matchedBuyer) {
                return $this->sendError(
                    "ID Buyer '{$data['buyer_code']}' tidak ditemukan. Pastikan kode ID Buyer benar (contoh: MRD-BYR-0005).",
                    ['buyer_code' => ['ID Buyer tidak ditemukan di sistem.']],
                    422
                );
            }
            $resolvedBuyerId = $matchedBuyer->id;
        } elseif (!empty($data['buyer_id'])) {
            $resolvedBuyerId = User::resolveCanonicalUserId((int) $data['buyer_id']);
        }

        // Smart routing rule: keep mode consistent with selected hub types (AIRPORT vs PORT) or target_days <= 7
        $targetDays = isset($data['target_days']) ? (int) $data['target_days'] : null;
        $branchLoc = \App\Models\Location::find($data['branch_location_id']);
        $destLoc = !empty($data['destination_location_id']) ? \App\Models\Location::find($data['destination_location_id']) : null;
        $mode = $data['preferred_mode'] ?? (($targetDays !== null && $targetDays <= 7) ? 'AIR' : 'SEA');
        if ($branchLoc && $branchLoc->type === 'AIRPORT' && (!$destLoc || $destLoc->type === 'AIRPORT')) {
            $mode = 'AIR';
        } elseif ($branchLoc && $branchLoc->type === 'PORT' && (!$destLoc || $destLoc->type === 'PORT')) {
            $mode = 'SEA';
        } elseif ($targetDays !== null && $targetDays <= 7 && empty($data['preferred_mode'])) {
            $mode = 'AIR';
        }

        // Resolve well-known Indonesian city coordinates if not explicitly supplied
        [$lat, $lng] = $this->resolvePickupCoords(
            $data['pickup_city'],
            $data['pickup_latitude'] ?? null,
            $data['pickup_longitude'] ?? null
        );

        $estWeight = isset($data['estimated_weight_kg']) ? (float) $data['estimated_weight_kg'] : null;
        $estQty = isset($data['estimated_quantity']) ? (int) $data['estimated_quantity'] : null;

        $pickup = PickupRequest::create([
            'request_code' => 'PKP-' . date('Ymd') . '-' . strtoupper(substr(uniqid(), -4)),
            'shipper_id' => $user->id,
            'buyer_id' => $resolvedBuyerId,
            'branch_location_id' => $data['branch_location_id'],
            'destination_location_id' => $data['destination_location_id'] ?? null,
            'pickup_city' => $data['pickup_city'],
            'pickup_address' => $data['pickup_address'],
            'pickup_latitude' => $lat,
            'pickup_longitude' => $lng,
            'target_days' => $targetDays,
            'preferred_mode' => $mode,
            'agreed_escrow_usd' => (float) ($data['agreed_escrow_usd'] ?? 0),
            'commodity_summary' => $data['commodity_summary'],
            'cargo_category' => $data['cargo_category'] ?? null,
            'estimated_weight_kg' => $estWeight,
            'estimated_quantity' => $estQty,
            'scheduled_note' => $data['scheduled_note'] ?? null,
            'status' => 'PENDING_INSPECTION',
        ]);

        // Notify operators at the chosen branch (or all operators if branch has none)
        $branchOperators = User::where('role', 'operator')
            ->where('location_id', $pickup->branch_location_id)
            ->get();

        if ($branchOperators->isEmpty()) {
            $branchOperators = User::where('role', 'operator')->get();
        }

        $modeLabel = $mode === 'AIR' ? 'Pesawat Kargo (Cepat)' : 'Kapal Laut (Reguler)';
        $specParts = [$pickup->commodity_summary];
        if ($estWeight) {
            $specParts[] = number_format($estWeight, 0, ',', '.') . ' kg';
        }
        if ($estQty) {
            $specParts[] = $estQty . ' Koli';
        }
        $specSummary = implode(' · ', $specParts);

        foreach ($branchOperators as $op) {
            $this->notificationService->notify(
                $op->id,
                null,
                'PICKUP_CALL',
                "Panggilan Cek Fisik Baru ({$pickup->request_code})",
                "{$user->name} meminta pengecekan & penjemputan di {$pickup->pickup_city} ({$specSummary}, Jalur {$modeLabel})."
            );
        }

        AuditLog::create([
            'user_id' => $user->id,
            'action' => 'SHIPPER_CALL_OPERATOR',
            'model_type' => PickupRequest::class,
            'model_id' => $pickup->id,
            'old_values' => null,
            'new_values' => [
                'request_code' => $pickup->request_code,
                'pickup_city' => $pickup->pickup_city,
                'preferred_mode' => $pickup->preferred_mode,
                'commodity_summary' => $pickup->commodity_summary,
                'estimated_weight_kg' => $pickup->estimated_weight_kg,
                'estimated_quantity' => $pickup->estimated_quantity,
            ],
            'ip_address' => $request->ip() ?? '127.0.0.1',
        ]);

        return $this->sendResponse(
            $pickup->load(['shipper', 'buyer', 'branchLocation', 'destinationLocation']),
            'Panggilan berhasil dikirim ke Operator Cabang. Petugas akan datang dengan armada darat kami untuk mengecek fisik barang.',
            201
        );
    }

    /**
     * PATCH /api/v1/pickup-requests/{id}/dispatch
     * Operator dispatches internal land truck to Shipper's location for physical inspection.
     */
    public function dispatchTruck(Request $request, int $id): JsonResponse
    {
        $pickup = PickupRequest::find($id);
        if (!$pickup) {
            return $this->sendError('Permintaan penjemputan tidak ditemukan', null, 404);
        }

        $operator = $request->user();
        $pickup->update([
            'status' => 'OPERATOR_DISPATCHED',
            'assigned_operator_id' => $operator->id,
        ]);

        $this->notificationService->notify(
            $pickup->shipper_id,
            null,
            'OPERATOR_DISPATCHED',
            "Mobil Operator Menuju Lokasi Anda ({$pickup->request_code})",
            "Petugas {$operator->name} sedang menuju {$pickup->pickup_city} menggunakan armada truk cabang untuk memeriksa fisik barang."
        );

        AuditLog::create([
            'user_id' => $operator->id,
            'action' => 'OPERATOR_DISPATCH_TRUCK',
            'model_type' => PickupRequest::class,
            'model_id' => $pickup->id,
            'old_values' => ['status' => 'PENDING_INSPECTION'],
            'new_values' => ['status' => 'OPERATOR_DISPATCHED', 'assigned_operator_id' => $operator->id],
            'ip_address' => $request->ip() ?? '127.0.0.1',
        ]);

        return $this->sendResponse(
            $pickup->fresh(['shipper', 'buyer', 'branchLocation', 'destinationLocation', 'assignedOperator']),
            'Armada truk cabang berhasil diberangkatkan menuju lokasi Pengirim.'
        );
    }

    /**
     * PATCH /api/v1/pickup-requests/{id}/cancel
     */
    public function cancel(Request $request, int $id): JsonResponse
    {
        $pickup = PickupRequest::find($id);
        if (!$pickup) {
            return $this->sendError('Permintaan penjemputan tidak ditemukan', null, 404);
        }

        $user = $request->user();
        if ($user->role === 'customer' && (int) $pickup->shipper_id !== (int) $user->id) {
            return $this->sendError('Tidak berhak membatalkan permintaan milik pihak lain.', null, 403);
        }

        $pickup->update(['status' => 'CANCELLED']);

        return $this->sendResponse($pickup, 'Panggilan penjemputan dibatalkan.');
    }

    protected function resolvePickupCoords(string $city, ?float $lat, ?float $lng): array
    {
        if ($lat !== null && $lng !== null) {
            return [$lat, $lng];
        }

        $geo = app(\App\Services\GeocodingService::class)->geocode($city);
        if ($geo['found'] && $geo['latitude'] !== null && $geo['longitude'] !== null) {
            return [(float) $geo['latitude'], (float) $geo['longitude']];
        }

        return [null, null];
    }
}
