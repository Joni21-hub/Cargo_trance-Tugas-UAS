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

    /**
     * GET /api/v1/location/reverse?lat=5.18&lng=97.15
     * Convert browser GPS coordinates into City/Region & Country.
     */
    public function reverse(Request $request): JsonResponse
    {
        $lat = $request->query('lat');
        $lng = $request->query('lng');

        if (!is_numeric($lat) || !is_numeric($lng)) {
            return $this->sendError('Koordinat lintang (lat) dan bujur (lng) yang valid wajib dikirim.', null, 422);
        }

        $latF = (float) $lat;
        $lngF = (float) $lng;
        if ($latF < -90 || $latF > 90 || $lngF < -180 || $lngF > 180) {
            return $this->sendError('Rentang koordinat geografis tidak valid.', null, 422);
        }

        $result = $this->geocodingService->reverseGeocode($latF, $lngF);

        if (!$result['found']) {
            return $this->sendError('Nama kota/negara pada koordinat tersebut belum teridentifikasi.', $result, 404);
        }

        return $this->sendResponse($result, 'Lokasi berhasil dideteksi.');
    }

    /**
     * GET /api/v1/location/detect
     * Approximate city/country lookup via client IP with graceful local fallback.
     */
    public function detect(Request $request): JsonResponse
    {
        $result = $this->geocodingService->detectFromIp($request->ip());

        return $this->sendResponse($result, $result['found'] ? 'Lokasi IP terdeteksi.' : 'Gunakan GPS peramban untuk deteksi akurat.');
    }
}
