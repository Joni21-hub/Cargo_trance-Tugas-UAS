<?php

namespace App\Http\Controllers\Api;

use App\Models\AuditLog;
use App\Models\Shipment;
use App\Services\EtaCalculationService;
use App\Services\NotificationService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class DemoTimeTravelController extends BaseApiController
{
    public function __construct(
        protected EtaCalculationService $etaService,
        protected NotificationService $notificationService
    ) {}

    /**
     * POST /api/v1/demo/time-travel
     * Simulate elapsed sailing hours for live UAS demo & deterministic delay testing.
     */
    public function advance(Request $request): JsonResponse
    {
        if (app()->isProduction() && !config('cargotrace.enable_demo_tools', false)) {
            return $this->sendError('Fitur simulasi waktu dinonaktifkan di lingkungan produksi.', null, 403);
        }

        $validator = Validator::make($request->all(), [
            'shipment_id' => ['required', 'exists:shipments,id'],
            'hours' => ['required', 'integer', 'min:-720', 'max:720', 'not_in:0'],
        ]);

        if ($validator->fails()) {
            return $this->sendError('Validasi gagal', $validator->errors(), 422);
        }

        $data = $validator->validated();
        $hours = (int) $data['hours'];

        /** @var Shipment $shipment */
        $shipment = Shipment::findOrFail($data['shipment_id']);

        $authUser = $request->user();
        if ($authUser && $authUser->role === 'customer') {
            if ((int) $shipment->customer_id !== (int) $authUser->id && (int) $shipment->buyer_id !== (int) $authUser->id) {
                return $this->sendError('Forbidden: Anda hanya dapat menjalankan simulasi waktu pada pengiriman milik Anda sendiri.', null, 403);
            }
        }

        if (in_array($shipment->status, ['DELIVERED', 'CANCELLED'], true)) {
            return $this->sendError('Simulasi waktu tidak berlaku untuk pengiriman yang sudah selesai/dibatalkan.', null, 422);
        }

        // Shift expected_departure & expected_arrival backward (+hours = besok) or forward (-hours = kemarin)
        $oldExpectedArrival = $shipment->expected_arrival?->toDateTimeString();
        $shipment->expected_departure = Carbon::parse($shipment->expected_departure)->subHours($hours);
        $shipment->expected_arrival = Carbon::parse($shipment->expected_arrival)->subHours($hours);

        $absDays = max(1, (int) round(abs($hours) / 24));
        if ($hours > 0) {
            $shipment->simulated_days_elapsed = (int) ($shipment->simulated_days_elapsed ?? 0) + $absDays;
            if (in_array($shipment->status, ['CREATED', 'CONFIRMED', 'BOOKED', 'PICKED_UP'], true)) {
                $shipment->status = 'IN_TRANSIT';
            }
        } else {
            $shipment->simulated_days_elapsed = max(0, (int) ($shipment->simulated_days_elapsed ?? 0) - $absDays);
            if ($shipment->simulated_days_elapsed === 0 && Carbon::parse($shipment->expected_departure)->isFuture()) {
                $hasDeparted = $shipment->trackingEvents()->whereIn('event_type', ['DEPARTURE', 'IN_TRANSIT_CHECKPOINT', 'ARRIVAL', 'OUT_FOR_DELIVERY'])->exists();
                if (!$hasDeparted && $shipment->status === 'IN_TRANSIT') {
                    $hasShipperConfirm = $shipment->trackingEvents()->where('event_type', 'CONFIRMED_BY_SHIPPER')->exists();
                    $shipment->status = $hasShipperConfirm ? 'CONFIRMED' : 'CREATED';
                }
            }
        }
        $shipment->save();

        // Check if shipment has now passed expected_arrival while still not DELIVERED
        $thresholdHours = (int) config('cargotrace.delay_threshold_hours', 12);
        $overdueHours = max(0, (int) Carbon::parse($shipment->expected_arrival)->diffInHours(now(), false));

        if ($overdueHours > 0) {
            $shipment->calculated_eta = now()->addHours(max(1, (int) $shipment->activeExceptions()->sum('impact_hours')));
            $shipment->delay_hours = $hours > 0 ? max((int) $shipment->delay_hours, $overdueHours) : $overdueHours;
            $shipment->is_delayed = $shipment->delay_hours >= $thresholdHours;
            $shipment->save();
        } else {
            $this->etaService->recalculate($shipment);
        }

        $shipment->refresh();

        AuditLog::create([
            'user_id' => $request->user()?->id,
            'action' => 'DEMO_TIME_TRAVEL',
            'model_type' => Shipment::class,
            'model_id' => $shipment->id,
            'old_values' => ['expected_arrival' => $oldExpectedArrival],
            'new_values' => [
                'simulated_hours_advanced' => $hours,
                'expected_arrival' => $shipment->expected_arrival?->toDateTimeString(),
                'is_delayed' => $shipment->is_delayed,
                'delay_hours' => $shipment->delay_hours,
            ],
            'ip_address' => $request->ip() ?? '127.0.0.1',
        ]);

        if ($hours > 0 && $shipment->is_delayed) {
            $this->notificationService->notifyParties(
                $shipment,
                'DELAY_WARNING',
                "Peringatan Terlambat ({$shipment->tracking_number})",
                "Waktu jadwal tiba telah terlewati (+{$shipment->delay_hours} jam, keparahan {$shipment->delay_severity})."
            );
        }

        $msg = $hours < 0
            ? 'Simulasi mundur ke kemarin (-' . abs($hours) . ' jam) berhasil dijalankan.'
            : "Simulasi maju ke besok (+{$hours} jam) berhasil dijalankan.";

        return $this->sendResponse([
            'shipment' => $shipment->load(['carrier', 'customer', 'buyer', 'originLocation', 'destinationLocation', 'currentLocation', 'escrow', 'trackingEvents.location']),
            'hours_advanced' => $hours,
        ], $msg);
    }
}
