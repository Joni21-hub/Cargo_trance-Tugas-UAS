<?php

namespace Tests\Feature;

use App\Models\Carrier;
use App\Models\Location;
use App\Models\Shipment;
use App\Models\User;
use App\Notifications\ShipmentAlertMailNotification;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class UasFullRoadmapCompletionTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    public function test_phase1_negative_authorization_on_confirmations_exceptions_and_json_404(): void
    {
        $shipment = Shipment::where('tracking_number', 'CTG-20261101-0001')->firstOrFail();
        $unrelatedCustomer = User::where('email', 'shipper.kalimantan@cargotrace.com')->firstOrFail();

        // 1. Unauthenticated guests get 401 JSON on confirm-shipper, confirm-buyer, and exceptions list
        $this->postJson("/api/v1/shipments/{$shipment->id}/confirm-shipper")
            ->assertStatus(401)
            ->assertJsonPath('success', false);

        $this->postJson("/api/v1/shipments/{$shipment->id}/confirm-buyer")
            ->assertStatus(401)
            ->assertJsonPath('success', false);

        $this->getJson("/api/v1/shipments/{$shipment->id}/exceptions")
            ->assertStatus(401)
            ->assertJsonPath('success', false);

        // 2. Unrelated customer gets 403 Forbidden on confirm-shipper, confirm-buyer, and exceptions
        $this->actingAs($unrelatedCustomer)
            ->postJson("/api/v1/shipments/{$shipment->id}/confirm-shipper")
            ->assertStatus(403);

        $this->actingAs($unrelatedCustomer)
            ->postJson("/api/v1/shipments/{$shipment->id}/confirm-buyer")
            ->assertStatus(403);

        $this->actingAs($unrelatedCustomer)
            ->getJson("/api/v1/shipments/{$shipment->id}/exceptions")
            ->assertStatus(403);

        // 3. Unknown API route returns consistent JSON 404 without stack trace leak
        $notFound = $this->getJson('/api/v1/route-that-does-not-exist');
        $notFound->assertStatus(404)
            ->assertJsonPath('success', false);
        $this->assertArrayNotHasKey('trace', $notFound->json());
    }

    public function test_phase2_chronological_tracking_event_order_and_terminal_delivered_guard(): void
    {
        $operator = User::where('role', 'operator')->firstOrFail();
        $shipper = User::where('email', 'shipper.sumatra@cargotrace.com')->firstOrFail();
        $carrier = Carrier::firstOrFail();
        $origin = Location::where('code', 'IDTPR')->firstOrFail();
        $transit = Location::where('code', 'SGSIN')->firstOrFail();
        $dest = Location::where('code', 'NLRTM')->firstOrFail();

        $createRes = $this->actingAs($operator)->postJson('/api/v1/shipments', [
            'customer_id' => $shipper->id,
            'carrier_id' => $carrier->id,
            'origin_location_id' => $origin->id,
            'destination_location_id' => $dest->id,
            'cargo_description' => 'Chronological Test Cargo',
            'weight_kg' => 5000,
            'expected_departure' => Carbon::now()->addDay()->toDateTimeString(),
            'expected_arrival' => Carbon::now()->addDays(14)->toDateTimeString(),
        ])->assertStatus(201);

        $shipmentId = $createRes->json('data.id');
        $this->actingAs($shipper)->postJson("/api/v1/shipments/{$shipmentId}/confirm-shipper")->assertStatus(200);

        $t1 = Carbon::now()->addHours(2)->toDateTimeString();
        $tEarlier = Carbon::now()->subHours(5)->toDateTimeString();
        $t2 = Carbon::now()->addDays(3)->toDateTimeString();

        // Valid forward checkpoint succeeds
        $this->actingAs($operator)->postJson("/api/v1/shipments/{$shipmentId}/tracking", [
            'location_id' => $transit->id,
            'event_type' => 'DEPARTURE',
            'event_time' => $t1,
            'remarks' => 'Departed origin',
        ])->assertStatus(201);

        // Out-of-order earlier event_time is rejected with 422
        $this->actingAs($operator)->postJson("/api/v1/shipments/{$shipmentId}/tracking", [
            'location_id' => $transit->id,
            'event_type' => 'IN_TRANSIT_CHECKPOINT',
            'event_time' => $tEarlier,
            'remarks' => 'Backdated checkpoint should fail',
        ])->assertStatus(422)
          ->assertJsonPath('success', false);

        // Deliver shipment
        $this->actingAs($operator)->postJson("/api/v1/shipments/{$shipmentId}/tracking", [
            'location_id' => $dest->id,
            'event_type' => 'DELIVERED',
            'event_time' => $t2,
            'remarks' => 'Arrived and delivered',
        ])->assertStatus(201);

        // Adding another event after DELIVERED terminal state is rejected with 422
        $this->actingAs($operator)->postJson("/api/v1/shipments/{$shipmentId}/tracking", [
            'location_id' => $dest->id,
            'event_type' => 'ARRIVAL',
            'event_time' => Carbon::now()->addDays(4)->toDateTimeString(),
        ])->assertStatus(422);
    }

    public function test_phase2_sanctum_bearer_token_and_slide12_standard_endpoints(): void
    {
        // 1. Login via /api/login (unversioned Slide 12 compatibility) and capture Sanctum Bearer token
        $loginRes = $this->postJson('/api/login', [
            'email' => 'admin@cargotrace.com',
            'password' => 'password',
        ])->assertStatus(200);

        $token = $loginRes->json('data.token');
        $this->assertNotEmpty($token);
        $this->assertEquals('Bearer', $loginRes->json('data.token_type'));

        // Clear web session guard to prove pure Stateless Bearer Token authentication works!
        Auth::guard('web')->logout();
        $this->app['auth']->forgetGuards();

        $headers = ['Authorization' => 'Bearer ' . $token];

        $this->withHeaders($headers)
            ->getJson('/api/user')
            ->assertStatus(200)
            ->assertJsonPath('data.email', 'admin@cargotrace.com');

        // 2. Slide 12 Top-level POST /api/v1/carriers & POST /api/v1/locations
        $this->withHeaders($headers)->postJson('/api/v1/carriers', [
            'code' => 'ZIMU',
            'name' => 'ZIM Integrated Shipping Services',
            'transport_mode' => 'SEA',
            'contact_email' => 'ops@zim.com',
        ])->assertStatus(201);

        $this->withHeaders($headers)->postJson('/api/v1/locations', [
            'code' => 'KRPUS',
            'name' => 'Port of Busan',
            'type' => 'PORT',
            'island' => 'Internasional',
            'country' => 'South Korea',
            'latitude' => 35.1028,
            'longitude' => 129.0403,
        ])->assertStatus(201);

        // 3. Slide 12 PATCH /api/v1/exceptions/{id} + Rate metrics + Transactional Mail Notification
        Notification::fake();

        $shipment = Shipment::where('tracking_number', 'CTG-20261101-0001')->firstOrFail();
        $excCreate = $this->withHeaders($headers)->postJson("/api/v1/shipments/{$shipment->id}/exceptions", [
            'exception_type' => 'CUSTOMS_HOLD',
            'severity' => 'HIGH',
            'impact_hours' => 24,
            'description' => 'Customs Hold inspection check',
        ])->assertStatus(201);

        Notification::assertSentTo(
            User::findOrFail($shipment->customer_id),
            ShipmentAlertMailNotification::class
        );

        $excId = $excCreate->json('data.exception.id');

        $this->withHeaders($headers)->patchJson("/api/v1/exceptions/{$excId}", [
            'status' => 'INVESTIGATING',
            'resolution_notes' => 'Broker submitting customs clearance form.',
        ])->assertStatus(200)
          ->assertJsonPath('data.exception.status', 'INVESTIGATING');

        $this->withHeaders($headers)->patchJson("/api/v1/exceptions/{$excId}", [
            'status' => 'RESOLVED',
            'resolution_notes' => 'Customs cleared.',
        ])->assertStatus(200)
          ->assertJsonPath('data.exception.status', 'RESOLVED');

        // 4. Verify delay_rate and exception_rate exist in Admin overview
        $overview = $this->withHeaders($headers)->getJson('/api/v1/admin/overview')->assertStatus(200);
        $this->assertArrayHasKey('delay_rate', $overview->json('data.metrics'));
        $this->assertArrayHasKey('exception_rate', $overview->json('data.metrics'));
    }

    public function test_phase2_external_geocoding_api_with_http_fake_and_fallback(): void
    {
        Http::fake([
            'https://geocoding-api.open-meteo.com/v1/search*' => Http::response([
                'results' => [
                    [
                        'name' => 'Balikpapan',
                        'admin1' => 'Kalimantan Timur',
                        'country' => 'Indonesia',
                        'latitude' => -1.2675,
                        'longitude' => 116.8289,
                    ],
                ],
            ], 200),
        ]);

        $res = $this->getJson('/api/v1/geocode?q=Balikpapan');
        $res->assertStatus(200)
            ->assertJsonPath('data.found', true)
            ->assertJsonPath('data.source', 'Open-Meteo Geocoding API')
            ->assertJsonPath('data.latitude', -1.2675)
            ->assertJsonPath('data.longitude', 116.8289);
    }

    public function test_phase6_date_range_filter_and_delay_explanation_contract(): void
    {
        $admin = User::where('email', 'admin@cargotrace.com')->firstOrFail();

        // Date range filter should exclude future shipments when filtering past window
        $pastWindow = $this->actingAs($admin)->getJson('/api/v1/shipments?date_from=2020-01-01&date_to=2020-12-31');
        $pastWindow->assertStatus(200);
        $this->assertCount(0, $pastWindow->json('data.data'));

        // Public & private shipment endpoints expose deterministic delay_explanation payload (Slide 08)
        $delayed = Shipment::where('is_delayed', true)->firstOrFail();

        $privRes = $this->actingAs($admin)->getJson("/api/v1/shipments/{$delayed->id}")->assertStatus(200);
        $privRes->assertJsonStructure([
            'data' => [
                'delay_severity',
                'delay_explanation' => [
                    'formula',
                    'expected_arrival',
                    'calculated_eta',
                    'delay_hours',
                    'threshold_hours',
                    'is_delayed',
                    'severity',
                    'active_exception_impact_hours',
                    'active_exceptions',
                    'reason',
                ],
            ],
        ]);

        $pubRes = $this->getJson("/api/v1/public/track/{$delayed->tracking_number}")->assertStatus(200);
        $pubRes->assertJsonPath('data.delay_explanation.is_delayed', true)
            ->assertJsonPath('data.delay_explanation.threshold_hours', 12);
    }
}
