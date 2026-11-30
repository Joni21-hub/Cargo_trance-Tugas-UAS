<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\WalletTopup;
use App\Support\QrisGenerator;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class WalletQrisAndBankWithdrawalTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    public function test_user_can_manage_saved_bank_accounts_with_ownership_isolation(): void
    {
        $shipper = User::where('email', 'shipper.sumatra@cargotrace.com')->firstOrFail();
        $buyer = User::where('email', 'buyer@cargotrace.com')->firstOrFail();

        // 1. First added account becomes primary automatically
        $first = $this->actingAs($shipper)->postJson('/api/v1/wallet/bank-accounts', [
            'bank_code' => 'BCA',
            'account_number' => '8810-2938-12',
            'account_holder_name' => 'pt kopi nusantara',
            'branch_or_swift' => 'KCU Medan',
        ])->assertStatus(201);

        $firstId = $first->json('data.id');
        $this->assertTrue($first->json('data.is_primary'));
        $this->assertSame('8810293812', $first->json('data.account_number'));
        $this->assertSame('PT KOPI NUSANTARA', $first->json('data.account_holder_name'));

        // Duplicate account rejected
        $this->actingAs($shipper)->postJson('/api/v1/wallet/bank-accounts', [
            'bank_code' => 'BCA',
            'account_number' => '8810293812',
            'account_holder_name' => 'PT Kopi Nusantara',
        ])->assertStatus(422);

        // 2. Add second account without making primary, then switch primary
        $second = $this->actingAs($shipper)->postJson('/api/v1/wallet/bank-accounts', [
            'bank_code' => 'MANDIRI',
            'account_number' => '108008821990',
            'account_holder_name' => 'Joni Utama',
            'is_primary' => false,
        ])->assertStatus(201);

        $secondId = $second->json('data.id');
        $this->assertFalse($second->json('data.is_primary'));

        $this->actingAs($shipper)
            ->patchJson("/api/v1/wallet/bank-accounts/{$secondId}/primary")
            ->assertStatus(200)
            ->assertJsonPath('data.is_primary', true);

        $this->assertDatabaseHas('user_bank_accounts', ['id' => $firstId, 'is_primary' => false]);
        $this->assertDatabaseHas('user_bank_accounts', ['id' => $secondId, 'is_primary' => true]);

        // 3. Another user cannot delete or modify Shipper's bank account
        $this->actingAs($buyer)
            ->deleteJson("/api/v1/wallet/bank-accounts/{$secondId}")
            ->assertStatus(404);

        // 4. Deleting primary promotes remaining account back to primary
        $this->actingAs($shipper)
            ->deleteJson("/api/v1/wallet/bank-accounts/{$secondId}")
            ->assertStatus(200);

        $this->assertDatabaseHas('user_bank_accounts', ['id' => $firstId, 'is_primary' => true]);
    }

    public function test_qris_topup_invoice_creation_confirmation_cancellation_and_expiry(): void
    {
        $buyer = User::where('email', 'buyer@cargotrace.com')->firstOrFail();
        $initialBalance = (float) $buyer->wallet_balance_usd;

        // 1. Create QRIS invoice ($250 USD) -> balance NOT credited yet
        $createRes = $this->actingAs($buyer)->postJson('/api/v1/wallet/topup/qris', [
            'amount_usd' => 250,
        ])->assertStatus(201);

        $invoiceCode = $createRes->json('data.invoice_code');
        $payload = $createRes->json('data.qris_payload');
        $qrSvg = $createRes->json('data.qr_svg');
        $uniqueCode = (int) $createRes->json('data.unique_code_idr');

        $this->assertSame('PENDING', $createRes->json('data.status'));
        $this->assertGreaterThanOrEqual(101, $uniqueCode);
        $this->assertLessThanOrEqual(899, $uniqueCode);
        $this->assertEquals((250 * 16200) + $uniqueCode, (float) $createRes->json('data.gross_amount_idr'));
        $this->assertStringStartsWith('000201010212', $payload);
        $this->assertSame(substr($payload, -4), QrisGenerator::crc16CcittFalse(substr($payload, 0, -4)));
        $this->assertStringContainsString('<svg', $qrSvg);
        $this->assertEquals($initialBalance, (float) $buyer->fresh()->wallet_balance_usd);

        // 2. Confirm QRIS payment -> credits wallet & issues RRN
        $confirmRes = $this->actingAs($buyer)->postJson("/api/v1/wallet/topup/qris/{$invoiceCode}/confirm", [
            'payer_channel' => 'BCA Mobile / myBCA',
        ])->assertStatus(200);

        $this->assertSame('PAID', $confirmRes->json('data.topup.status'));
        $this->assertNotEmpty($confirmRes->json('data.topup.issuer_rrn'));
        $this->assertEquals($initialBalance + 250.0, (float) $buyer->fresh()->wallet_balance_usd);

        // Double confirmation is blocked
        $this->actingAs($buyer)
            ->postJson("/api/v1/wallet/topup/qris/{$invoiceCode}/confirm")
            ->assertStatus(422);

        // 3. Cancel flow on a new pending QRIS invoice
        $cancelCreate = $this->actingAs($buyer)->postJson('/api/v1/wallet/topup/qris', [
            'amount_usd' => 100,
        ])->assertStatus(201);
        $cancelCode = $cancelCreate->json('data.invoice_code');

        $this->actingAs($buyer)
            ->postJson("/api/v1/wallet/topup/qris/{$cancelCode}/cancel")
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'CANCELLED');

        $this->actingAs($buyer)
            ->postJson("/api/v1/wallet/topup/qris/{$cancelCode}/confirm")
            ->assertStatus(422);

        // 4. Expired QRIS invoice cannot be confirmed
        $expCreate = $this->actingAs($buyer)->postJson('/api/v1/wallet/topup/qris', [
            'amount_usd' => 75,
        ])->assertStatus(201);
        $expCode = $expCreate->json('data.invoice_code');

        WalletTopup::where('invoice_code', $expCode)->update(['expires_at' => now()->subMinute()]);

        $this->actingAs($buyer)
            ->postJson("/api/v1/wallet/topup/qris/{$expCode}/confirm")
            ->assertStatus(422);
        $this->assertDatabaseHas('wallet_topups', ['invoice_code' => $expCode, 'status' => 'EXPIRED']);
    }

    public function test_withdrawal_via_registered_bank_account_computes_rails_and_preserves_receipt(): void
    {
        $shipper = User::where('email', 'shipper.sumatra@cargotrace.com')->firstOrFail();
        $buyer = User::where('email', 'buyer@cargotrace.com')->firstOrFail();

        $shipper->update(['wallet_balance_usd' => 30000.00]);

        // Register Shipper's Mandiri account & Buyer's BCA account
        $mandiriRes = $this->actingAs($shipper)->postJson('/api/v1/wallet/bank-accounts', [
            'bank_code' => 'MANDIRI',
            'account_number' => '1080099112233',
            'account_holder_name' => 'Joni Utama',
            'branch_or_swift' => 'KCP Medan Belawan',
        ])->assertStatus(201);
        $mandiriId = $mandiriRes->json('data.id');

        $buyerBankRes = $this->actingAs($buyer)->postJson('/api/v1/wallet/bank-accounts', [
            'bank_code' => 'BCA',
            'account_number' => '7710022334',
            'account_holder_name' => 'Global Buyer',
        ])->assertStatus(201);
        $buyerBankId = $buyerBankRes->json('data.id');

        // Cannot withdraw to another user's bank account
        $this->actingAs($shipper)->postJson('/api/v1/wallet/withdraw', [
            'amount_usd' => 500,
            'bank_account_id' => $buyerBankId,
        ])->assertStatus(422);

        // Cannot withdraw more than available balance
        $this->actingAs($shipper)->postJson('/api/v1/wallet/withdraw', [
            'amount_usd' => 50000,
            'bank_account_id' => $mandiriId,
        ])->assertStatus(422);

        // 1. BI-FAST withdrawal ($1,000 = Rp 16.200.000 < Rp 250.000.000)
        $wdBiFast = $this->actingAs($shipper)->postJson('/api/v1/wallet/withdraw', [
            'amount_usd' => 1000,
            'bank_account_id' => $mandiriId,
            'notes' => 'Pencairan tahap 1',
        ])->assertStatus(201);

        $wdCode = $wdBiFast->json('data.withdrawal.withdrawal_code');
        $this->assertSame('BI-FAST', $wdBiFast->json('data.withdrawal.payout_rail'));
        $this->assertEquals(16200000.0, (float) $wdBiFast->json('data.withdrawal.net_amount_idr'));
        $this->assertEquals(29000.0, (float) $shipper->fresh()->wallet_balance_usd);

        // 2. RTGS withdrawal ($20,000 = Rp 324.000.000 >= Rp 250.000.000)
        $wdRtgs = $this->actingAs($shipper)->postJson('/api/v1/wallet/withdraw', [
            'amount_usd' => 20000,
            'bank_account_id' => $mandiriId,
        ])->assertStatus(201);
        $this->assertSame('RTGS', $wdRtgs->json('data.withdrawal.payout_rail'));
        $this->assertEquals(9000.0, (float) $shipper->fresh()->wallet_balance_usd);

        // 3. Deleting the saved bank account preserves the historical withdrawal receipt snapshot
        $this->actingAs($shipper)->deleteJson("/api/v1/wallet/bank-accounts/{$mandiriId}")->assertStatus(200);

        $this->actingAs($shipper)->getJson("/api/v1/wallet/withdrawals/{$wdCode}")
            ->assertStatus(200)
            ->assertJsonPath('data.account_number', '1080099112233')
            ->assertJsonPath('data.account_holder_name', 'JONI UTAMA');
    }
}
