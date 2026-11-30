<?php

namespace App\Http\Controllers\Api;

use App\Models\EscrowTransaction;
use App\Models\Shipment;
use App\Models\UserBankAccount;
use App\Models\WalletMutation;
use App\Models\WalletTopup;
use App\Models\WalletWithdrawal;
use App\Services\EscrowService;
use App\Support\QrisGenerator;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class EscrowWalletController extends BaseApiController
{
    public function __construct(
        protected EscrowService $escrowService
    ) {}

    /**
     * GET /api/v1/wallet
     * Return authenticated user's wallet balance, saved bank accounts, QRIS top-ups, withdrawals, mutations, and escrows.
     */
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $this->escrowService->expireStaleQrisTopUps($user->id);

        $bankAccounts = UserBankAccount::where('user_id', $user->id)
            ->orderByDesc('is_primary')
            ->orderByDesc('id')
            ->get();

        $pendingTopups = WalletTopup::where('user_id', $user->id)
            ->where('status', 'PENDING')
            ->latest()
            ->limit(5)
            ->get()
            ->map(fn(WalletTopup $t) => $this->formatTopupPayload($t));

        $topups = WalletTopup::where('user_id', $user->id)
            ->latest()
            ->limit(20)
            ->get();

        $withdrawals = WalletWithdrawal::where('user_id', $user->id)
            ->latest()
            ->limit(20)
            ->get();

        $mutations = WalletMutation::with('shipment:id,tracking_number')
            ->where('user_id', $user->id)
            ->latest()
            ->limit(30)
            ->get();

        $escrowQuery = EscrowTransaction::with('shipment:id,tracking_number,status,cargo_description');
        if ($user->role === 'customer') {
            $escrowQuery->where(function ($q) use ($user) {
                $q->where('shipper_id', $user->id)->orWhere('buyer_id', $user->id);
            });
        }

        return $this->sendResponse([
            'balance_usd' => (float) $user->wallet_balance_usd,
            'platform_fee_percent' => (float) config('cargotrace.platform_fee_percent', EscrowService::PLATFORM_FEE_PERCENT),
            'exchange_rate_idr' => EscrowService::USD_TO_IDR_RATE,
            'supported_banks' => EscrowService::supportedBanksList(),
            'bank_accounts' => $bankAccounts,
            'pending_topups' => $pendingTopups,
            'topups' => $topups,
            'withdrawals' => $withdrawals,
            'mutations' => $mutations,
            'escrows' => $escrowQuery->latest()->limit(30)->get(),
        ], 'Data dompet, rekening bank, dan jaminan berhasil dimuat.');
    }

    // -------------------------------------------------------------------------
    // SAVED BANK ACCOUNTS (REKENING TUJUAN PENARIKAN)
    // -------------------------------------------------------------------------

    /**
     * GET /api/v1/wallet/bank-accounts
     */
    public function bankAccounts(Request $request): JsonResponse
    {
        $items = UserBankAccount::where('user_id', $request->user()->id)
            ->orderByDesc('is_primary')
            ->orderByDesc('id')
            ->get();

        return $this->sendResponse([
            'supported_banks' => EscrowService::supportedBanksList(),
            'bank_accounts' => $items,
        ], 'Daftar rekening bank berhasil dimuat.');
    }

    /**
     * POST /api/v1/wallet/bank-accounts
     */
    public function storeBankAccount(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'bank_code' => ['required', 'string', 'max:32'],
            'account_number' => ['required', 'string', 'min:6', 'max:40'],
            'account_holder_name' => ['required', 'string', 'min:3', 'max:120'],
            'branch_or_swift' => ['nullable', 'string', 'max:80'],
            'is_primary' => ['nullable', 'boolean'],
        ]);

        if ($validator->fails()) {
            return $this->sendError('Data rekening belum lengkap atau belum sesuai format.', $validator->errors(), 422);
        }

        $data = $validator->validated();

        try {
            $account = $this->escrowService->addBankAccount(
                $request->user(),
                $data['bank_code'],
                $data['account_number'],
                $data['account_holder_name'],
                $data['branch_or_swift'] ?? null,
                (bool) ($data['is_primary'] ?? false)
            );

            return $this->sendResponse($account, 'Rekening bank berhasil ditambahkan.', 201);
        } catch (DomainException $e) {
            return $this->sendError($e->getMessage(), null, 422);
        }
    }

    /**
     * PATCH /api/v1/wallet/bank-accounts/{id}/primary
     */
    public function setPrimaryBankAccount(Request $request, int $id): JsonResponse
    {
        try {
            $account = $this->escrowService->setPrimaryBankAccount($request->user(), $id);

            return $this->sendResponse($account, 'Rekening utama pencairan berhasil diperbarui.');
        } catch (DomainException $e) {
            return $this->sendError($e->getMessage(), null, 404);
        }
    }

    /**
     * DELETE /api/v1/wallet/bank-accounts/{id}
     */
    public function destroyBankAccount(Request $request, int $id): JsonResponse
    {
        try {
            $this->escrowService->deleteBankAccount($request->user(), $id);

            return $this->sendResponse(null, 'Rekening bank berhasil dihapus.');
        } catch (DomainException $e) {
            return $this->sendError($e->getMessage(), null, 404);
        }
    }

    // -------------------------------------------------------------------------
    // DYNAMIC QRIS TOP-UP ENDPOINTS
    // -------------------------------------------------------------------------

    /**
     * POST /api/v1/wallet/topup/qris
     * Create a stateful QRIS payment invoice with scannable QR SVG.
     */
    public function createQrisTopUp(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'amount_usd' => ['required', 'numeric', 'min:10', 'max:5000000'],
        ]);

        if ($validator->fails()) {
            return $this->sendError('Nominal Top Up QRIS minimal $10 USD.', $validator->errors(), 422);
        }

        try {
            $topup = $this->escrowService->createQrisTopUp(
                $request->user(),
                (float) $validator->validated()['amount_usd']
            );

            return $this->sendResponse(
                $this->formatTopupPayload($topup),
                'Kode pembayaran QRIS berhasil dibuat. Silakan pindai sebelum batas waktu berakhir.',
                201
            );
        } catch (DomainException $e) {
            return $this->sendError($e->getMessage(), null, 422);
        }
    }

    /**
     * GET /api/v1/wallet/topup/qris/{code}
     */
    public function showQrisTopUp(Request $request, string $code): JsonResponse
    {
        $this->escrowService->expireStaleQrisTopUps($request->user()->id);

        $topup = WalletTopup::where('invoice_code', $code)
            ->where('user_id', $request->user()->id)
            ->first();

        if (!$topup) {
            return $this->sendError('Tagihan QRIS tidak ditemukan.', null, 404);
        }

        return $this->sendResponse($this->formatTopupPayload($topup), 'Detail tagihan QRIS berhasil dimuat.');
    }

    /**
     * POST /api/v1/wallet/topup/qris/{code}/confirm
     */
    public function confirmQrisTopUp(Request $request, string $code): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'payer_channel' => ['nullable', 'string', 'max:60'],
        ]);

        if ($validator->fails()) {
            return $this->sendError('Validasi gagal', $validator->errors(), 422);
        }

        try {
            $result = $this->escrowService->confirmQrisTopUp(
                $request->user(),
                $code,
                (string) ($validator->validated()['payer_channel'] ?? 'QRIS M-Banking / E-Wallet')
            );

            return $this->sendResponse([
                'topup' => $this->formatTopupPayload($result['topup']),
                'mutation' => $result['mutation'],
                'balance_usd' => $result['balance_usd'],
            ], 'Pembayaran QRIS terverifikasi! Saldo berhasil ditambahkan ke dompet Anda.');
        } catch (DomainException $e) {
            return $this->sendError($e->getMessage(), null, 422);
        }
    }

    /**
     * POST /api/v1/wallet/topup/qris/{code}/cancel
     */
    public function cancelQrisTopUp(Request $request, string $code): JsonResponse
    {
        try {
            $topup = $this->escrowService->cancelQrisTopUp($request->user(), $code);

            return $this->sendResponse($this->formatTopupPayload($topup), 'Tagihan QRIS telah dibatalkan.');
        } catch (DomainException $e) {
            return $this->sendError($e->getMessage(), null, 422);
        }
    }

    /**
     * POST /api/v1/wallet/topup
     * Direct QRIS top-up endpoint maintained for API backward compatibility.
     */
    public function topUp(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'amount_usd' => ['required', 'numeric', 'min:10', 'max:5000000'],
            'payer_channel' => ['nullable', 'string', 'max:60'],
        ]);

        if ($validator->fails()) {
            return $this->sendError('Validasi gagal', $validator->errors(), 422);
        }

        $data = $validator->validated();

        try {
            $mutation = $this->escrowService->topUpWallet(
                $request->user(),
                (float) $data['amount_usd'],
                (string) ($data['payer_channel'] ?? 'QRIS Nasional')
            );

            return $this->sendResponse([
                'mutation' => $mutation,
                'balance_usd' => (float) $request->user()->fresh()->wallet_balance_usd,
            ], 'Top Up saldo via QRIS berhasil diverifikasi.', 201);
        } catch (DomainException $e) {
            return $this->sendError($e->getMessage(), null, 422);
        }
    }

    // -------------------------------------------------------------------------
    // BANK ACCOUNT WITHDRAWAL ENDPOINTS
    // -------------------------------------------------------------------------

    /**
     * POST /api/v1/wallet/withdraw
     * Withdraw wallet balance to a saved UserBankAccount (or legacy bank_destination string).
     */
    public function withdraw(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'amount_usd' => ['required', 'numeric', 'min:10', 'max:5000000'],
            'bank_account_id' => ['nullable', 'integer'],
            'bank_destination' => ['nullable', 'string', 'max:120'],
            'notes' => ['nullable', 'string', 'max:255'],
        ]);

        if ($validator->fails()) {
            return $this->sendError('Validasi penarikan dana gagal.', $validator->errors(), 422);
        }

        $data = $validator->validated();

        if (empty($data['bank_account_id']) && empty($data['bank_destination'])) {
            return $this->sendError('Silakan pilih rekening bank tujuan pencairan terlebih dahulu.', null, 422);
        }

        try {
            if (!empty($data['bank_account_id'])) {
                $result = $this->escrowService->withdrawToBankAccount(
                    $request->user(),
                    (float) $data['amount_usd'],
                    (int) $data['bank_account_id'],
                    $data['notes'] ?? null
                );

                return $this->sendResponse([
                    'withdrawal' => $result['withdrawal'],
                    'mutation' => $result['mutation'],
                    'balance_usd' => $result['balance_usd'],
                ], 'Penarikan dana ke rekening bank berhasil diproses.', 201);
            }

            $mutation = $this->escrowService->withdrawWallet(
                $request->user(),
                (float) $data['amount_usd'],
                (string) $data['bank_destination']
            );

            $latestWithdrawal = WalletWithdrawal::where('user_id', $request->user()->id)->latest('id')->first();

            return $this->sendResponse([
                'withdrawal' => $latestWithdrawal,
                'mutation' => $mutation,
                'balance_usd' => (float) $request->user()->fresh()->wallet_balance_usd,
            ], 'Penarikan dana ke rekening bank berhasil diproses.', 201);
        } catch (DomainException $e) {
            return $this->sendError($e->getMessage(), null, 422);
        }
    }

    /**
     * GET /api/v1/wallet/withdrawals/{code}
     */
    public function showWithdrawal(Request $request, string $code): JsonResponse
    {
        $withdrawal = WalletWithdrawal::where('withdrawal_code', $code)
            ->where('user_id', $request->user()->id)
            ->first();

        if (!$withdrawal) {
            return $this->sendError('Bukti penarikan dana tidak ditemukan.', null, 404);
        }

        return $this->sendResponse($withdrawal, 'Bukti penarikan dana berhasil dimuat.');
    }

    // -------------------------------------------------------------------------
    // ESCROW DEPOSIT & DISPUTE
    // -------------------------------------------------------------------------

    /**
     * POST /api/v1/shipments/{id}/escrow/deposit
     */
    public function deposit(Request $request, string $id): JsonResponse
    {
        $shipment = Shipment::where('id', $id)->orWhere('tracking_number', $id)->first();
        if (!$shipment) {
            return $this->sendError('Pengiriman tidak ditemukan.', null, 404);
        }

        $user = $request->user();
        if ($user->role === 'customer' && (int) $shipment->buyer_id !== (int) $user->id) {
            return $this->sendError('Forbidden: Hanya Buyer penerima pengiriman ini yang dapat menyetor dana Escrow.', null, 403);
        }

        try {
            $escrow = $this->escrowService->deposit($shipment, $user);

            return $this->sendResponse([
                'escrow' => $escrow,
                'balance_usd' => (float) $user->fresh()->wallet_balance_usd,
            ], 'Dana berhasil ditahan aman di Rekening Jaminan Meridian.');
        } catch (DomainException $e) {
            return $this->sendError($e->getMessage(), null, 422);
        }
    }

    /**
     * POST /api/v1/shipments/{id}/escrow/dispute
     */
    public function dispute(Request $request, string $id): JsonResponse
    {
        $shipment = Shipment::where('id', $id)->orWhere('tracking_number', $id)->first();
        if (!$shipment) {
            return $this->sendError('Pengiriman tidak ditemukan.', null, 404);
        }

        $user = $request->user();
        if ($user->role === 'customer' && (int) $shipment->buyer_id !== (int) $user->id) {
            return $this->sendError('Forbidden: Hanya Buyer pemilik pesanan yang dapat mengajukan sengketa.', null, 403);
        }

        $validator = Validator::make($request->all(), [
            'reason' => ['required', 'string', 'max:500'],
        ]);

        if ($validator->fails()) {
            return $this->sendError('Validasi gagal', $validator->errors(), 422);
        }

        try {
            $escrow = $this->escrowService->dispute($shipment, $user, $validator->validated()['reason']);

            return $this->sendResponse($escrow, 'Sengketa Escrow dicatat.');
        } catch (DomainException $e) {
            return $this->sendError($e->getMessage(), null, 422);
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function formatTopupPayload(WalletTopup $topup): array
    {
        $arr = $topup->toArray();
        if ($topup->status === 'PENDING') {
            $arr['qr_svg'] = QrisGenerator::renderSvg($topup->qris_payload);
            $arr['seconds_remaining'] = $topup->expires_at
                ? max(0, (int) now()->diffInSeconds($topup->expires_at, false))
                : 0;
        }

        return $arr;
    }
}
