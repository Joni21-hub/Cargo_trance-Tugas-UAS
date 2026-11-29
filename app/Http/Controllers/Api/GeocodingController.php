<?php

namespace App\Http\Controllers\Api;

use App\Services\GeocodingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class GeocodingController extends BaseApiController
{
    public function __construct(
        protected GeocodingService $geocodingService
    ) {}

    /**
     * GET /api/v1/geocode?q=Lhokseumawe
     * External API Integration #2 (Open-Meteo Geocoding API with caching & offline fallback).
     */
    public function show(Request $request): JsonResponse
    {
        $query = trim((string) ($request->query('q') ?? $request->query('city') ?? ''));

        if ($query === '') {
            return $this->sendError('Parameter pencarian kota/alamat (q) wajib diisi.', null, 422);
        }

        $result = $this->geocodingService->geocode($query);

        if (!$result['found']) {
            return $this->sendError("Koordinat untuk '{$query}' tidak ditemukan.", null, 404);
        }

        return $this->sendResponse($result, 'Koordinat lokasi berhasil ditemukan.');
    }
}
