<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ShipmentTrackingApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    public function test_public_shipments_api_returns_json_list(): void
    {
        // Unauthenticated guest is blocked from private shipment listing (401)
        $this->getJson('/api/v1/shipments')->assertStatus(401);

        // Authenticated operator retrieves full paginated shipment JSON list
        $operator = User::where('role', 'operator')->firstOrFail();
        $response = $this->actingAs($operator)->getJson('/api/v1/shipments');

        $response->assertStatus(200)
            ->assertJsonStructure([
                'success',
                'message',
                'data' => [
                    'data' => [
                        '*' => [
                            'id',
                            'tracking_number',
                            'status',
                            'cargo_description',
                            'carrier',
                            'origin_location',
                            'destination_location',
                        ]
                    ]
                ]
            ]);

        $this->assertTrue($response->json('success'));
    }

    public function test_public_single_shipment_api_returns_detailed_tracking_info(): void
    {
        // Sanitized public tracking endpoint works without login and hides private customer/escrow fields
        $publicRes = $this->getJson('/api/v1/public/track/CTG-20261101-0001');
        $publicRes->assertStatus(200)
            ->assertJson([
                'success' => true,
                'data' => [
                    'tracking_number' => 'CTG-20261101-0001',
                    'status' => 'IN_TRANSIT',
                ],
            ]);
        $this->assertArrayNotHasKey('escrow', $publicRes->json('data'));

        // Private shipment detail endpoint requires authentication
        $this->getJson('/api/v1/shipments/CTG-20261101-0001')->assertStatus(401);

        $operator = User::where('role', 'operator')->firstOrFail();
        $response = $this->actingAs($operator)->getJson('/api/v1/shipments/CTG-20261101-0001');
        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
                'data' => [
                    'tracking_number' => 'CTG-20261101-0001',
                    'status' => 'IN_TRANSIT',
                ],
            ]);
    }
}
