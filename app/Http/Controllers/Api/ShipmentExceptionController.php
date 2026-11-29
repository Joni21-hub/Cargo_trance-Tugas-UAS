<?php

namespace App\Http\Controllers\Api;

use App\Http\Requests\ResolveShipmentExceptionRequest;
use App\Http\Requests\StoreShipmentExceptionRequest;
use App\Models\Shipment;
use App\Models\ShipmentException;
use App\Services\ExceptionManagementService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ShipmentExceptionController extends BaseApiController
{
    public function __construct(
        protected ExceptionManagementService $exceptionService
    ) {}

    /**
     * GET /api/v1/shipments/{id}/exceptions
     */
    public function index(Request $request, string $id): JsonResponse
    {
        $shipment = Shipment::where('id', $id)
            ->orWhere('tracking_number', $id)
            ->first();

        if (!$shipment) {
            return $this->sendError('Shipment not found', null, 404);
        }

        $authUser = $request->user();
        if ($authUser && $authUser->role === 'customer') {
            if ((int) $shipment->customer_id !== (int) $authUser->id && (int) $shipment->buyer_id !== (int) $authUser->id) {
                return $this->sendError('Forbidden: Anda tidak berhak mengakses daftar kendala pengiriman pihak lain.', null, 403);
            }
        }

        $exceptions = $shipment->exceptions()->with('trackingEvent')->get();

        return $this->sendResponse($exceptions, 'Shipment exceptions retrieved successfully');
    }

    /**
     * POST /api/v1/shipments/{id}/exceptions
     */
    public function store(StoreShipmentExceptionRequest $request, string $id): JsonResponse
    {
        $shipment = Shipment::where('id', $id)
            ->orWhere('tracking_number', $id)
            ->first();

        if (!$shipment) {
            return $this->sendError('Shipment not found', null, 404);
        }

        $userId = (int) (auth()->id() ?? 1);

        $exception = $this->exceptionService->recordException($shipment, $request->validated(), $userId);

        return $this->sendResponse([
            'exception' => $exception,
            'shipment' => $shipment->fresh(['escrow']),
        ], 'Exception recorded and ETA recalculated', 201);
    }

    /**
     * POST /api/v1/exceptions/{id}/investigate
     * Transition an OPEN exception into INVESTIGATING status.
     */
    public function investigate(Request $request, int $id): JsonResponse
    {
        $exception = ShipmentException::find($id);
        if (!$exception) {
            return $this->sendError('Exception not found', null, 404);
        }

        $userId = (int) (auth()->id() ?? 1);
        $updated = $this->exceptionService->investigateException(
            $exception,
            $request->input('notes'),
            $userId
        );

        return $this->sendResponse([
            'exception' => $updated,
            'shipment' => $updated->shipment->fresh(['escrow']),
        ], 'Exception status updated to INVESTIGATING');
    }

    /**
     * PATCH /api/v1/exceptions/{id}
     * Standard RESTful update endpoint (Slide 12) supporting status transition (OPEN/INVESTIGATING/RESOLVED),
     * severity/impact adjustments, and resolution notes.
     */
    public function update(Request $request, int $id): JsonResponse
    {
        $exception = ShipmentException::find($id);
        if (!$exception) {
            return $this->sendError('Exception not found', null, 404);
        }

        $validator = \Illuminate\Support\Facades\Validator::make($request->all(), [
            'status' => ['sometimes', 'in:OPEN,INVESTIGATING,RESOLVED'],
            'severity' => ['sometimes', 'in:LOW,MEDIUM,HIGH,CRITICAL'],
            'impact_hours' => ['sometimes', 'integer', 'min:0', 'max:720'],
            'description' => ['sometimes', 'string', 'max:500'],
            'resolution_notes' => ['nullable', 'string', 'max:500'],
        ]);

        if ($validator->fails()) {
            return $this->sendError('Validation failed', $validator->errors(), 422);
        }

        $data = $validator->validated();
        $userId = (int) (auth()->id() ?? 1);

        if (($data['status'] ?? null) === 'RESOLVED') {
            $notes = trim((string) ($data['resolution_notes'] ?? 'Kendala telah diverifikasi dan diselesaikan.'));
            $resolved = $this->exceptionService->resolveException($exception, $notes, $userId);

            return $this->sendResponse([
                'exception' => $resolved,
                'shipment' => $resolved->shipment->fresh(['escrow']),
            ], 'Exception resolved and ETA recalculated');
        }

        if (($data['status'] ?? null) === 'INVESTIGATING') {
            $updated = $this->exceptionService->investigateException(
                $exception,
                $data['resolution_notes'] ?? null,
                $userId
            );

            return $this->sendResponse([
                'exception' => $updated,
                'shipment' => $updated->shipment->fresh(['escrow']),
            ], 'Exception status updated to INVESTIGATING');
        }

        $exception->update($data);
        app(\App\Services\EtaCalculationService::class)->recalculate($exception->shipment);

        return $this->sendResponse([
            'exception' => $exception->fresh(),
            'shipment' => $exception->shipment->fresh(['escrow']),
        ], 'Exception updated successfully');
    }

    /**
     * POST /api/v1/exceptions/{id}/resolve
     */
    public function resolve(ResolveShipmentExceptionRequest $request, int $id): JsonResponse
    {
        $exception = ShipmentException::find($id);

        if (!$exception) {
            return $this->sendError('Exception not found', null, 404);
        }

        $userId = (int) (auth()->id() ?? 1);

        $resolved = $this->exceptionService->resolveException($exception, $request->validated('resolution_notes'), $userId);

        return $this->sendResponse([
            'exception' => $resolved,
            'shipment' => $resolved->shipment->fresh(['escrow']),
        ], 'Exception resolved and ETA recalculated');
    }
}
