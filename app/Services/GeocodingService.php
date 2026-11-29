<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class GeocodingService
{
    /**
     * Local fallback coordinate presets for Indonesian & international logistics hubs
     * when external network is offline or rate-limited.
     *
     * @var array<string, array{lat: float, lng: float, name: string, country: string}>
     */
    protected const LOCAL_PRESETS = [
        'lhokseumawe' => ['lat' => 5.1801, 'lng' => 97.1507, 'name' => 'Lhokseumawe, Aceh', 'country' => 'Indonesia'],
        'takengon' => ['lat' => 4.6295, 'lng' => 96.8458, 'name' => 'Takengon, Gayo', 'country' => 'Indonesia'],
        'gayo' => ['lat' => 4.6295, 'lng' => 96.8458, 'name' => 'Dataran Tinggi Gayo', 'country' => 'Indonesia'],
        'aceh' => ['lat' => 5.5483, 'lng' => 95.3238, 'name' => 'Banda Aceh', 'country' => 'Indonesia'],
        'curup' => ['lat' => -3.4658, 'lng' => 102.5210, 'name' => 'Curup, Rejang Lebong', 'country' => 'Indonesia'],
        'bengkulu' => ['lat' => -3.7928, 'lng' => 102.2608, 'name' => 'Bengkulu', 'country' => 'Indonesia'],
        'medan' => ['lat' => 3.5952, 'lng' => 98.6722, 'name' => 'Medan, Sumatra Utara', 'country' => 'Indonesia'],
        'belawan' => ['lat' => 3.7844, 'lng' => 98.6836, 'name' => 'Pelabuhan Belawan', 'country' => 'Indonesia'],
        'lintong' => ['lat' => 2.2562, 'lng' => 98.8590, 'name' => 'Lintong Nihuta, Humbang Hasundutan', 'country' => 'Indonesia'],
        'bandung' => ['lat' => -6.9175, 'lng' => 107.6191, 'name' => 'Bandung, Jawa Barat', 'country' => 'Indonesia'],
        'jakarta' => ['lat' => -6.2088, 'lng' => 106.8456, 'name' => 'Jakarta', 'country' => 'Indonesia'],
        'semarang' => ['lat' => -6.9667, 'lng' => 110.4167, 'name' => 'Semarang, Jawa Tengah', 'country' => 'Indonesia'],
        'jepara' => ['lat' => -6.5888, 'lng' => 110.6684, 'name' => 'Jepara, Jawa Tengah', 'country' => 'Indonesia'],
        'surabaya' => ['lat' => -7.2575, 'lng' => 112.7521, 'name' => 'Surabaya, Jawa Timur', 'country' => 'Indonesia'],
        'kayong' => ['lat' => -1.2535, 'lng' => 109.9541, 'name' => 'Kayong Utara, Kalimantan Barat', 'country' => 'Indonesia'],
        'pontianak' => ['lat' => -0.0263, 'lng' => 109.3425, 'name' => 'Pontianak, Kalimantan Barat', 'country' => 'Indonesia'],
        'kapuas' => ['lat' => 0.8594, 'lng' => 112.9275, 'name' => 'Kapuas Hulu, Kalimantan Barat', 'country' => 'Indonesia'],
        'toraja' => ['lat' => -3.0815, 'lng' => 119.8606, 'name' => 'Tana Toraja, Sulawesi Selatan', 'country' => 'Indonesia'],
        'enrekang' => ['lat' => -3.5620, 'lng' => 119.7760, 'name' => 'Enrekang, Sulawesi Selatan', 'country' => 'Indonesia'],
        'mamasa' => ['lat' => -2.9367, 'lng' => 119.3831, 'name' => 'Mamasa, Sulawesi Barat', 'country' => 'Indonesia'],
        'makassar' => ['lat' => -5.1477, 'lng' => 119.4327, 'name' => 'Makassar, Sulawesi Selatan', 'country' => 'Indonesia'],
        'wamena' => ['lat' => -4.0982, 'lng' => 138.9478, 'name' => 'Wamena, Papua Pegunungan', 'country' => 'Indonesia'],
        'jayapura' => ['lat' => -2.5916, 'lng' => 140.6690, 'name' => 'Jayapura, Papua', 'country' => 'Indonesia'],
        'singapore' => ['lat' => 1.2903, 'lng' => 103.8520, 'name' => 'Singapore', 'country' => 'Singapore'],
        'rotterdam' => ['lat' => 51.9244, 'lng' => 4.4777, 'name' => 'Rotterdam', 'country' => 'Netherlands'],
        'hamburg' => ['lat' => 53.5511, 'lng' => 9.9937, 'name' => 'Hamburg', 'country' => 'Germany'],
        'tokyo' => ['lat' => 35.6762, 'lng' => 139.6503, 'name' => 'Tokyo', 'country' => 'Japan'],
        'los angeles' => ['lat' => 34.0522, 'lng' => -118.2437, 'name' => 'Los Angeles', 'country' => 'United States'],
        'new york' => ['lat' => 40.7128, 'lng' => -74.0060, 'name' => 'New York', 'country' => 'United States'],
    ];

    /**
     * Resolve city/address text into geographic coordinates using Open-Meteo Geocoding API
     * with 24-hour caching and deterministic local preset fallback.
     *
     * @return array{found: bool, source: string, query: string, name: string|null, country: string|null, latitude: float|null, longitude: float|null}
     */
    public function geocode(string $rawQuery): array
    {
        $trimmed = trim($rawQuery);
        if ($trimmed === '') {
            return [
                'found' => false,
                'source' => 'Empty Query',
                'query' => '',
                'name' => null,
                'country' => null,
                'latitude' => null,
                'longitude' => null,
            ];
        }

        // Fast-check known Indonesian logistics cities before hitting external network during bulk/test runs
        $lower = strtolower($trimmed);
        foreach (self::LOCAL_PRESETS as $key => $preset) {
            if ($lower === $key) {
                return [
                    'found' => true,
                    'source' => 'Meridian Verified Hub Gazetteer',
                    'query' => $trimmed,
                    'name' => $preset['name'],
                    'country' => $preset['country'],
                    'latitude' => $preset['lat'],
                    'longitude' => $preset['lng'],
                ];
            }
        }

        $cacheKey = 'meridian_geocode_' . md5($lower);

        return Cache::remember($cacheKey, 86400, function () use ($trimmed, $lower) {
            // Extract primary city name if comma-separated ("Lhokseumawe, Aceh" -> "Lhokseumawe")
            $primaryToken = trim(explode(',', $trimmed)[0]);

            try {
                $response = Http::timeout(5)->get('https://geocoding-api.open-meteo.com/v1/search', [
                    'name' => $primaryToken ?: $trimmed,
                    'count' => 1,
                    'language' => 'id',
                    'format' => 'json',
                ]);

                if ($response->successful()) {
                    $first = $response->json('results.0');
                    if (is_array($first) && isset($first['latitude'], $first['longitude'])) {
                        $labelParts = array_filter([
                            $first['name'] ?? null,
                            $first['admin1'] ?? null,
                        ]);

                        return [
                            'found' => true,
                            'source' => 'Open-Meteo Geocoding API',
                            'query' => $trimmed,
                            'name' => implode(', ', $labelParts) ?: $trimmed,
                            'country' => $first['country'] ?? null,
                            'latitude' => round((float) $first['latitude'], 5),
                            'longitude' => round((float) $first['longitude'], 5),
                        ];
                    }
                }
            } catch (\Throwable $e) {
                Log::warning('Geocoding API lookup failed: ' . $e->getMessage());
            }

            // Fallback substring match against local gazetteer when offline
            foreach (self::LOCAL_PRESETS as $key => $preset) {
                if (str_contains($lower, $key)) {
                    return [
                        'found' => true,
                        'source' => 'Fallback Local Geocoder',
                        'query' => $trimmed,
                        'name' => $preset['name'],
                        'country' => $preset['country'],
                        'latitude' => $preset['lat'],
                        'longitude' => $preset['lng'],
                    ];
                }
            }

            return [
                'found' => false,
                'source' => 'Unresolved',
                'query' => $trimmed,
                'name' => null,
                'country' => null,
                'latitude' => null,
                'longitude' => null,
            ];
        });
    }
}
