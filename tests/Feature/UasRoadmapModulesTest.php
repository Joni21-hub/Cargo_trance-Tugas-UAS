<?php

namespace Tests\Feature;

use App\Models\Carrier;
use App\Models\Location;
use App\Models\Shipment;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class UasRoadmapModulesTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    public function test_public_registration_cannot_escalate_to_operator_or_admin(): void
    {
        $res = $this->postJson('/api/v1/register', [
            'name' => 'Test User',
            'email' => 'try.operator@example.com',
            'password' => 'secret123',
            'role' => 'operator',
        ]);

        $res->assertStatus(201);
        $this->assertDatabaseHas('users', [
            'email' => 'try.operator@example.com',
            'role' => 'customer',
        ]);
    }

    public function test_customer_cannot_view_other_customers_shipments_on_server(): void
    {
        $otherCustomer = User::where('email', 'shipper.kalimantan@cargotrace.com')->firstOrFail();
        $shipment = Shipment::where('tracking_number', 'CTG-20261101-0001')->firstOrFail();

        // Direct show returns 403 Forbidden
        $this->actingAs($otherCustomer)
            ->getJson("/api/v1/shipments/{$shipment->tracking_number}")
            ->assertStatus(403);

        // Index ignores tampered customer_id filter and returns 0 shipments for koperasi
        $list = $this->actingAs($otherCustomer)
            ->getJson("/api/v1/shipments?customer_id={$shipment->customer_id}")
            ->assertStatus(200);

        $this->assertEquals(0, $list->json('data.total'));

        // Public sanitized endpoint works for tracking lookup without exposing customer/escrow
        $pub = $this->getJson("/api/v1/public/track/{$shipment->tracking_number}")
            ->assertStatus(200);
        $this->assertArrayNotHasKey('customer', $pub->json('data'));
        $this->assertArrayNotHasKey('escrow', $pub->json('data'));
    }

    public function test_admin_can_provision_operator_with_branch_and_edit_master_records(): void
    {
        $admin = User::where('role', 'admin')->firstOrFail();
        $singapore = Location::where('code', 'SGSIN')->firstOrFail();
        $rotterdam = Location::where('code', 'NLRTM')->firstOrFail();

        $createRes = $this->actingAs($admin)->postJson('/api/v1/admin/users', [
            'name' => 'Operator Cabang Singapura',
            'email' => 'op.sg@meridian.id',
            'password' => 'password123',
            'role' => 'operator',
            'location_id' => $singapore->id,
        ])->assertStatus(201);

        $userId = $createRes->json('data.id');
        $this->assertDatabaseHas('users', [
            'id' => $userId,
            'role' => 'operator',
            'location_id' => $singapore->id,
        ]);

        // Admin edits operator branch & name
        $this->actingAs($admin)->patchJson("/api/v1/admin/users/{$userId}", [
            'name' => 'Operator Cabang Rotterdam',
            'location_id' => $rotterdam->id,
        ])->assertStatus(200);

        $this->assertDatabaseHas('users', [
            'id' => $userId,
            'name' => 'Operator Cabang Rotterdam',
            'location_id' => $rotterdam->id,
        ]);

        // Admin edits carrier & location
        $carrier = Carrier::firstOrFail();
        $this->actingAs($admin)->patchJson("/api/v1/admin/carriers/{$carrier->id}", [
            'name' => 'Maersk Line Global Updated',
        ])->assertStatus(200);
        $this->assertDatabaseHas('carriers', ['id' => $carrier->id, 'name' => 'Maersk Line Global Updated']);

        $this->actingAs($admin)->patchJson("/api/v1/admin/locations/{$singapore->id}", [
            'name' => 'Port of Singapore PSA Hub',
        ])->assertStatus(200);
        $this->assertDatabaseHas('locations', ['id' => $singapore->id, 'name' => 'Port of Singapore PSA Hub']);
    }

    public function test_full_escrow_wallet_exception_investigation_and_notifications_flow(): void
    {
        $operator = User::where('role', 'operator')->firstOrFail();
        $shipper = User::where('email', 'shipper.sumatra@cargotrace.com')->firstOrFail();
        $buyer = User::where('email', 'buyer@cargotrace.com')->firstOrFail();
        $carrier = Carrier::firstOrFail();
        $origin = Location::where('code', 'IDTPR')->firstOrFail();
        $dest = Location::where('code', 'NLRTM')->firstOrFail();

        // 1. Operator creates shipment with $25,000 Escrow contract
        $createRes = $this->actingAs($operator)->postJson('/api/v1/shipments', [
            'tracking_number' => 'MRD-ESCROW-001',
            'container_number' => 'CSQU3054383',
            'customer_id' => $shipper->id,
            'buyer_id' => $buyer->id,
            'carrier_id' => $carrier->id,
            'origin_location_id' => $origin->id,
            'destination_location_id' => $dest->id,
            'cargo_description' => 'Specialty Arabica 500 Bags',
            'weight_kg' => 18500,
            'contract_amount_usd' => 25000,
            'expected_departure' => Carbon::now()->addDay()->toDateTimeString(),
            'expected_arrival' => Carbon::now()->addDays(15)->toDateTimeString(),
        ])->assertStatus(201);

        $shipmentId = $createRes->json('data.id');
        $this->assertDatabaseHas('escrow_transactions', [
            'shipment_id' => $shipmentId,
            'status' => 'PENDING_DEPOSIT',
            'amount_usd' => 25000,
        ]);

        // Notifications created for Shipper & Buyer
        $this->actingAs($shipper)->getJson('/api/v1/notifications')
            ->assertStatus(200)
            ->assertJsonPath('data.unread_count', 1);

        // 2. Buyer tops up & deposits into Escrow
        $this->actingAs($buyer)->postJson('/api/v1/wallet/topup', ['amount_usd' => 30000])->assertStatus(201);
        $this->actingAs($buyer)->postJson("/api/v1/shipments/{$shipmentId}/escrow/deposit")
            ->assertStatus(200)
            ->assertJsonPath('data.escrow.status', 'HELD_IN_ESCROW');

        // 3. Shipper confirms cargo
        $this->actingAs($shipper)->postJson("/api/v1/shipments/{$shipmentId}/confirm-shipper")
            ->assertStatus(200);

        // 4. Operator logs DAMAGED exception -> freezes Escrow -> investigates -> resolves
        $excRes = $this->actingAs($operator)->postJson("/api/v1/shipments/{$shipmentId}/exceptions", [
            'exception_type' => 'DAMAGED',
            'severity' => 'HIGH',
            'impact_hours' => 18,
            'description' => 'Outer pallet moisture detected.',
        ])->assertStatus(201);

        $exceptionId = $excRes->json('data.exception.id');
        $this->assertDatabaseHas('escrow_transactions', [
            'shipment_id' => $shipmentId,
            'status' => 'FROZEN_ON_EXCEPTION',
        ]);

        $this->actingAs($operator)->postJson("/api/v1/exceptions/{$exceptionId}/investigate", [
            'notes' => 'Surveyor inspecting inner GrainPro bags.',
        ])->assertStatus(200);
        $this->assertDatabaseHas('shipment_exceptions', [
            'id' => $exceptionId,
            'status' => 'INVESTIGATING',
        ]);

        $this->actingAs($operator)->postJson("/api/v1/exceptions/{$exceptionId}/resolve", [
            'resolution_notes' => 'Inner coffee bags verified dry and intact.',
        ])->assertStatus(200);
        $this->assertDatabaseHas('escrow_transactions', [
            'shipment_id' => $shipmentId,
            'status' => 'HELD_IN_ESCROW',
        ]);

        // 5. Buyer confirms receipt -> DELIVERED: 98% ($24,500) to Shipper wallet & 2% ($500) to Meridian Admin treasury!
        $admin = User::where('role', 'admin')->orderBy('id')->firstOrFail();
        $adminInitialBal = (float) $admin->wallet_balance_usd;

        $this->actingAs($buyer)->postJson("/api/v1/shipments/{$shipmentId}/confirm-buyer")
            ->assertStatus(200);

        $this->assertDatabaseHas('escrow_transactions', [
            'shipment_id' => $shipmentId,
            'status' => 'RELEASED',
            'amount_usd' => 25000,
            'platform_fee_rate' => 2.00,
            'platform_fee_usd' => 500.00,
            'net_payout_usd' => 24500.00,
        ]);
        $this->assertEquals(24500.0, (float) $shipper->fresh()->wallet_balance_usd);
        $this->assertEquals($adminInitialBal + 500.0, (float) $admin->fresh()->wallet_balance_usd);
        $this->assertDatabaseHas('wallet_mutations', [
            'user_id' => $admin->id,
            'shipment_id' => $shipmentId,
            'type' => 'PLATFORM_FEE',
            'amount_usd' => 500.00,
        ]);

        $this->actingAs($admin)->getJson('/api/v1/admin/overview')
            ->assertStatus(200)
            ->assertJsonPath('data.metrics.platform_fee_rate', 2);

        // 6. Shipper withdraws $10,000 from virtual wallet -> $14,500 remaining
        $this->actingAs($shipper)->postJson('/api/v1/wallet/withdraw', [
            'amount_usd' => 10000,
            'bank_destination' => 'Bank Mandiri #108-00-1928',
        ])->assertStatus(201);

        $this->assertEquals(14500.0, (float) $shipper->fresh()->wallet_balance_usd);
    }

    public function test_demo_time_travel_triggers_delay_detection(): void
    {
        $operator = User::where('role', 'operator')->firstOrFail();
        $shipment = Shipment::where('tracking_number', 'CTG-20261101-0001')->firstOrFail();

        // Advance time by 320 hours (past 12-day expected arrival + 12h delay threshold)
        $this->actingAs($operator)->postJson('/api/v1/demo/time-travel', [
            'shipment_id' => $shipment->id,
            'hours' => 320,
        ])->assertStatus(200)
          ->assertJsonPath('data.shipment.is_delayed', true);

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'DEMO_TIME_TRAVEL',
            'model_id' => $shipment->id,
        ]);
    }

    public function test_alias_buyer_is_hidden_from_bootstrap_and_normalized_on_shipment_creation(): void
    {
        $operator = User::where('role', 'operator')->firstOrFail();
        $shipper = User::where('email', 'shipper.sumatra@cargotrace.com')->firstOrFail();
        $canonicalBuyer = User::where('email', 'buyer@cargotrace.com')->firstOrFail();

        // 0. Ensure default seed creates zero duplicate @gmail.com / legacy alias DB rows
        $this->assertNull(User::where('email', 'buyer@gmail.com')->first());
        $this->assertNull(User::where('email', 'shipper@gmail.com')->first());
        $this->assertNull(User::where('email', 'shipper@cargotrace.com')->first());
        $this->assertNull(User::where('email', 'customer@cargotrace.com')->first());

        // Simulate legacy unmigrated alias row if present from older snapshot
        $aliasBuyer = User::create([
            'name' => 'Legacy Alias Buyer',
            'email' => 'buyer@gmail.com',
            'password' => 'password',
            'role' => 'customer',
            'customer_type' => 'buyer',
        ]);

        // 1. Bootstrap customers list must exclude un-loggable alias accounts
        $bootstrap = $this->actingAs($operator)->getJson('/api/v1/bootstrap')->assertStatus(200);
        $emails = collect($bootstrap->json('data.customers'))->pluck('email')->all();
        $this->assertContains('buyer@cargotrace.com', $emails);
        $this->assertNotContains('buyer@gmail.com', $emails);
        $this->assertNotContains('shipper@gmail.com', $emails);
        $this->assertNotContains('customer@cargotrace.com', $emails);

        // 2. Creating a shipment with alias buyer_id automatically normalizes to canonical buyer
        $origin = Location::where('code', 'IDBLW')->firstOrFail();
        $dest = Location::where('code', 'USJFK')->firstOrFail();
        $carrier = Carrier::where('transport_mode', 'SEA')->firstOrFail();

        $createRes = $this->actingAs($operator)->postJson('/api/v1/shipments', [
            'customer_id' => $shipper->id,
            'buyer_id' => $aliasBuyer->id,
            'carrier_id' => $carrier->id,
            'origin_location_id' => $origin->id,
            'destination_location_id' => $dest->id,
            'cargo_description' => 'Kaleng Ekspor (500 Koli)',
            'weight_kg' => 18500,
            'expected_departure' => now()->addDay()->toDateString(),
            'expected_arrival' => now()->addDays(18)->toDateString(),
            'contract_amount_usd' => 100000,
        ])->assertStatus(201);

        $createRes->assertJsonPath('data.buyer_id', $canonicalBuyer->id)
            ->assertJsonPath('data.escrow.buyer_id', $canonicalBuyer->id)
            ->assertJsonPath('data.escrow.status', 'PENDING_DEPOSIT');

        // 3. Logging in with buyer@gmail.com sees the shipment & pending escrow immediately
        $this->postJson('/api/v1/login', [
            'email' => 'buyer@gmail.com',
            'password' => 'password',
        ])->assertStatus(200)
          ->assertJsonPath('data.user.id', $canonicalBuyer->id);

        $listRes = $this->getJson('/api/v1/shipments')->assertStatus(200);
        $trackingNumbers = collect($listRes->json('data.data'))->pluck('tracking_number')->all();
        $this->assertContains($createRes->json('data.tracking_number'), $trackingNumbers);

        // 4. Shipper/Buyer owner can run demo time-travel on own shipment, while unrelated customer gets 403
        $createdId = $createRes->json('data.id');
        $this->actingAs($shipper)->postJson('/api/v1/demo/time-travel', [
            'shipment_id' => $createdId,
            'hours' => 72,
        ])->assertStatus(200)
          ->assertJsonPath('data.shipment.status', 'IN_TRANSIT')
          ->assertJsonPath('data.shipment.simulated_days_elapsed', 3);

        // Rewind back 1 day (Kemarin = -24 hours)
        $this->actingAs($shipper)->postJson('/api/v1/demo/time-travel', [
            'shipment_id' => $createdId,
            'hours' => -24,
        ])->assertStatus(200)
          ->assertJsonPath('data.shipment.simulated_days_elapsed', 2);

        $otherBuyer = User::where('email', 'buyer.tokyo@cargotrace.com')->firstOrFail();
        $this->actingAs($otherBuyer)->postJson('/api/v1/demo/time-travel', [
            'shipment_id' => $createdId,
            'hours' => 24,
        ])->assertStatus(403);

        // 5. Alias email login (shipper@gmail.com & shipper@cargotrace.com) authenticates canonical Sumatra shipper cleanly
        $this->postJson('/api/v1/logout')->assertStatus(200);
        $this->postJson('/api/v1/login', [
            'email' => 'shipper@gmail.com',
            'password' => 'password',
        ])->assertStatus(200)
          ->assertJsonPath('data.user.id', $shipper->id)
          ->assertJsonPath('data.user.member_code', $shipper->member_code);
    }

    public function test_unique_buyer_id_lookup_and_official_port_release_document_download(): void
    {
        $shipper = User::where('email', 'shipper.sumatra@cargotrace.com')->firstOrFail();
        $buyer = User::where('email', 'buyer@cargotrace.com')->firstOrFail();
        $otherBuyer = User::where('email', 'buyer.tokyo@cargotrace.com')->firstOrFail();
        $operator = User::where('role', 'operator')->firstOrFail();
        $origin = Location::where('code', 'IDTPR')->firstOrFail();
        $dest = Location::where('code', 'USLAX')->firstOrFail();
        $carrier = Carrier::where('transport_mode', 'SEA')->firstOrFail();

        $buyerCode = $buyer->member_code;
        $shipperCode = $shipper->member_code;
        $this->assertStringStartsWith('MRD-BYR-', (string) $buyerCode);
        $this->assertStringStartsWith('MRD-SHP-', (string) $shipperCode);

        // 1. Regular customer bootstrap does NOT expose global customers list
        $shipperBoot = $this->actingAs($shipper)->getJson('/api/v1/bootstrap')->assertStatus(200);
        $this->assertSame([], $shipperBoot->json('data.customers'));
        $this->assertSame($shipperCode, $shipperBoot->json('data.user.member_code'));

        // 2. Shipper looks up Buyer by official MRD-BYR-XXXX code
        $this->actingAs($shipper)
            ->getJson("/api/v1/users/lookup-member?code={$buyerCode}&type=buyer")
            ->assertStatus(200)
            ->assertJsonPath('data.id', $buyer->id)
            ->assertJsonPath('data.member_code', $buyerCode);

        // Looking up a Shipper ID when expecting type=buyer fails with 404
        $this->actingAs($shipper)
            ->getJson("/api/v1/users/lookup-member?code={$shipperCode}&type=buyer")
            ->assertStatus(404);

        // 3. Shipper creates Pickup Request using buyer_code (no dropdown buyer_id needed)
        $pkpRes = $this->actingAs($shipper)->postJson('/api/v1/pickup-requests', [
            'buyer_code' => $buyerCode,
            'branch_location_id' => $origin->id,
            'destination_location_id' => $dest->id,
            'pickup_city' => 'Jakarta Utara',
            'pickup_address' => 'Kawasan Berikat Nusantara Blok C4',
            'target_days' => 18,
            'agreed_escrow_usd' => 15000,
            'commodity_summary' => 'Furnitur Jati Ekspor (200 Koli)',
        ])->assertStatus(201);
        $pkpRes->assertJsonPath('data.buyer_id', $buyer->id);

        // 4. Operator creates official Shipment using customer_code & buyer_code
        $shipRes = $this->actingAs($operator)->postJson('/api/v1/shipments', [
            'pickup_request_id' => $pkpRes->json('data.id'),
            'customer_code' => $shipperCode,
            'buyer_code' => $buyerCode,
            'carrier_id' => $carrier->id,
            'origin_location_id' => $origin->id,
            'destination_location_id' => $dest->id,
            'container_number' => 'CSQU3054383',
            'seal_number' => 'SEAL-TPR-7788',
            'cargo_description' => 'Furnitur Jati Ekspor (200 Koli)',
            'weight_kg' => 12400,
            'volume_cbm' => 44.5,
            'contract_amount_usd' => 15000,
            'expected_departure' => now()->addDay()->toDateString(),
            'expected_arrival' => now()->addDays(18)->toDateString(),
        ])->assertStatus(201);

        $shipmentId = $shipRes->json('data.id');
        $trackingNumber = $shipRes->json('data.tracking_number');

        // 5. Before Escrow is deposited, Buyer cannot download the Port Release Document yet (403 locked)
        $this->actingAs($buyer)
            ->get("/shipments/{$shipmentId}/release-document")
            ->assertStatus(403);

        // 6. Buyer tops up & pays Escrow -> Port Release Document unlocks & auto-issues official number!
        $this->actingAs($buyer)->postJson('/api/v1/wallet/topup', ['amount_usd' => 20000])->assertStatus(201);
        $this->actingAs($buyer)->postJson("/api/v1/shipments/{$shipmentId}/escrow/deposit")->assertStatus(200);

        $freshShipment = Shipment::findOrFail($shipmentId);
        $this->assertNotEmpty($freshShipment->release_document_number);

        // 7. Buyer opens & downloads Official Port Release Document (A4 Delivery Order & Telex Release)
        $docView = $this->actingAs($buyer)->get("/shipments/{$shipmentId}/release-document");
        $docView->assertStatus(200);
        $docView->assertSee('SURAT PERINTAH PENYERAHAN', false);
        $docView->assertSee($buyerCode, false);
        $docView->assertSee('SEAL-TPR-7788', false);
        $docView->assertSee($trackingNumber, false);

        $docDownload = $this->actingAs($buyer)->get("/shipments/{$shipmentId}/release-document?download=1");
        $docDownload->assertStatus(200);
        $this->assertStringContainsString(
            'attachment; filename="Surat-Pengambilan-Pelabuhan-',
            (string) $docDownload->headers->get('Content-Disposition')
        );

        // 8. Unrelated third-party Buyer is strictly forbidden (403)
        $this->actingAs($otherBuyer)
            ->get("/shipments/{$shipmentId}/release-document")
            ->assertStatus(403);
    }
}
