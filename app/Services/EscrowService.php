<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\EscrowTransaction;
use App\Models\Shipment;
use App\Models\ShipmentException;
use App\Models\User;
use App\Models\UserBankAccount;
use App\Models\WalletMutation;
use App\Models\WalletTopup;
use App\Models\WalletWithdrawal;
use App\Support\QrisGenerator;
use DomainException;
use Illuminate\Support\Facades\DB;

class EscrowService
{
    public const USD_TO_IDR_RATE = 16200.0;
    public const PLATFORM_FEE_PERCENT = 2.0;
    public const QRIS_NMID = 'ID1026008819201';
    public const QRIS_MERCHANT_NAME = 'MERIDIAN ESCROW & CARGO';

    /**
     * Compute deterministic 2% Meridian third-party fee and 98% net Shipper payout.
     *
     * @return array{gross_usd: float, fee_rate: float, fee_usd: float, net_payout_usd: float}
     */
    public static function calculateBreakdown(float $grossUsd, ?float $feeRate = null): array
    {
        $gross = round(max(0.0, $grossUsd), 2);
        $rate = round($feeRate ?? (float) config('cargotrace.platform_fee_percent', self::PLATFORM_FEE_PERCENT), 2);
        $fee = round($gross * ($rate / 100.0), 2);
        $net = round(max(0.0, $gross - $fee), 2);

        return [
            'gross_usd' => $gross,
            'fee_rate' => $rate,
            'fee_usd' => $fee,
            'net_payout_usd' => $net,
        ];
    }

    /**
     * Official clearing banks supported for Indonesian BI-FAST/RTGS and International SWIFT payouts.
     *
     * @var array<string, array{name: string, rail: string}>
     */
    public const SUPPORTED_BANKS = [
        'BCA' => ['name' => 'Bank Central Asia (BCA)', 'rail' => 'BI-FAST'],
        'MANDIRI' => ['name' => 'Bank Mandiri', 'rail' => 'BI-FAST'],
        'BRI' => ['name' => 'Bank Rakyat Indonesia (BRI)', 'rail' => 'BI-FAST'],
        'BNI' => ['name' => 'Bank Negara Indonesia (BNI)', 'rail' => 'BI-FAST'],
        'BSI' => ['name' => 'Bank Syariah Indonesia (BSI)', 'rail' => 'BI-FAST'],
        'CIMB' => ['name' => 'CIMB Niaga', 'rail' => 'BI-FAST'],
        'PERMATA' => ['name' => 'Permata Bank', 'rail' => 'BI-FAST'],
        'DANAMON' => ['name' => 'Bank Danamon', 'rail' => 'BI-FAST'],
        'OCBC' => ['name' => 'OCBC Indonesia', 'rail' => 'BI-FAST'],
        'JAGO' => ['name' => 'Bank Jago', 'rail' => 'BI-FAST'],
        'SEABANK' => ['name' => 'SeaBank Indonesia', 'rail' => 'BI-FAST'],
        'CITIBANK' => ['name' => 'Citibank N.A. (Valas / SWIFT)', 'rail' => 'SWIFT'],
        'HSBC' => ['name' => 'HSBC International (Valas / SWIFT)', 'rail' => 'SWIFT'],
    ];

    public function __construct(
        protected NotificationService $notificationService
    ) {}

    /**
     * @return list<array{code: string, name: string, rail: string}>
     */
    public static function supportedBanksList(): array
    {
        $out = [];
        foreach (self::SUPPORTED_BANKS as $code => $meta) {
            $out[] = [
                'code' => $code,
                'name' => $meta['name'],
                'rail' => $meta['rail'],
            ];
        }

        return $out;
    }

    /**
     * Initialize an escrow contract record when a shipment is registered with contract value.
     */
    public function initializeForShipment(Shipment $shipment, float $amountUsd): ?EscrowTransaction
    {
        if ($amountUsd <= 0) {
            return null;
        }

        $calc = self::calculateBreakdown($amountUsd);

        return EscrowTransaction::firstOrCreate(
            ['shipment_id' => $shipment->id],
            [
                'shipper_id' => $shipment->customer_id,
                'buyer_id' => $shipment->buyer_id,
                'amount_usd' => $calc['gross_usd'],
                'platform_fee_rate' => $calc['fee_rate'],
                'platform_fee_usd' => $calc['fee_usd'],
                'net_payout_usd' => $calc['net_payout_usd'],
                'status' => 'PENDING_DEPOSIT',
                'notes' => "Menunggu setoran penuh 100% Buyer ke Rekening Jaminan Meridian (Biaya Layanan Pihak Ketiga {$calc['fee_rate']}% dipotong otomatis saat dana cair ke Shipper).",
            ]
        );
    }

    /**
     * Buyer deposits wallet funds into Escrow for a shipment.
     *
     * @throws DomainException
     */
    public function deposit(Shipment $shipment, User $buyer): EscrowTransaction
    {
        return DB::transaction(function () use ($shipment, $buyer) {
            /** @var EscrowTransaction|null $escrow */
            $escrow = EscrowTransaction::where('shipment_id', $shipment->id)->lockForUpdate()->first();

            if (!$escrow) {
                throw new DomainException('Pengiriman ini tidak memiliki kontrak Escrow aktif.');
            }

            if ($escrow->status !== 'PENDING_DEPOSIT') {
                throw new DomainException("Dana Escrow sudah berada pada status '{$escrow->status}'.");
            }

            $freshBuyer = User::where('id', $buyer->id)->lockForUpdate()->firstOrFail();
            if ($freshBuyer->wallet_balance_usd < $escrow->amount_usd) {
                throw new DomainException(
                    'Saldo dompet tidak mencukupi ($' . number_format($freshBuyer->wallet_balance_usd, 2) .
                    ' tersedia, dibutuhkan $' . number_format($escrow->amount_usd, 2) . '). Silakan lakukan Top Up via QRIS terlebih dahulu.'
                );
            }

            $freshBuyer->wallet_balance_usd = round($freshBuyer->wallet_balance_usd - $escrow->amount_usd, 2);
            $freshBuyer->save();

            WalletMutation::create([
                'user_id' => $freshBuyer->id,
                'shipment_id' => $shipment->id,
                'type' => 'ESCROW_DEPOSIT',
                'amount_usd' => -$escrow->amount_usd,
                'balance_after_usd' => $freshBuyer->wallet_balance_usd,
                'reference_code' => 'ESC-DEP-' . strtoupper(substr(uniqid(), -6)),
                'description' => "Setoran Rekening Jaminan untuk {$shipment->tracking_number}",
            ]);

            $calc = self::calculateBreakdown((float) $escrow->amount_usd, $escrow->platform_fee_rate > 0 ? (float) $escrow->platform_fee_rate : null);

            $escrow->update([
                'buyer_id' => $freshBuyer->id,
                'platform_fee_rate' => $calc['fee_rate'],
                'platform_fee_usd' => $calc['fee_usd'],
                'net_payout_usd' => $calc['net_payout_usd'],
                'status' => 'HELD_IN_ESCROW',
                'deposited_at' => now(),
                'notes' => 'Dana 100% ditahan aman di Rekening Jaminan Meridian. Saat barang diterima Buyer, Shipper menerima bersih 98% ($' . number_format($calc['net_payout_usd'], 2) . ') setelah potongan Biaya Layanan Meridian ' . $calc['fee_rate'] . '% ($' . number_format($calc['fee_usd'], 2) . ').',
            ]);

            AuditLog::create([
                'user_id' => $freshBuyer->id,
                'action' => 'ESCROW_DEPOSIT',
                'model_type' => EscrowTransaction::class,
                'model_id' => $escrow->id,
                'old_values' => ['status' => 'PENDING_DEPOSIT'],
                'new_values' => [
                    'status' => 'HELD_IN_ESCROW',
                    'amount_usd' => $calc['gross_usd'],
                    'platform_fee_usd' => $calc['fee_usd'],
                    'net_payout_usd' => $calc['net_payout_usd'],
                ],
                'ip_address' => request()->ip() ?? '127.0.0.1',
            ]);

            $this->notificationService->notify(
                $escrow->shipper_id,
                $shipment->id,
                'ESCROW_UPDATE',
                "Dana Escrow Ditahan ({$shipment->tracking_number})",
                'Buyer telah menyetor penuh $' . number_format($calc['gross_usd'], 2) . ' USD ke Rekening Jaminan Meridian. Estimasi pencairan bersih Anda (98%): $' . number_format($calc['net_payout_usd'], 2) . ' USD setelah biaya layanan pihak ketiga ' . $calc['fee_rate'] . '% ($' . number_format($calc['fee_usd'], 2) . ' USD).'
            );

            $shipment->ensureReleaseDocumentIssued();
            $this->notificationService->notify(
                $freshBuyer->id,
                $shipment->id,
                'RELEASE_DOCUMENT',
                "Surat Pengambilan Pelabuhan Siap Diunduh ({$shipment->release_document_number})",
                "Pembayaran Rekening Jaminan terverifikasi. Anda kini dapat mengunduh Surat Perintah Penyerahan Barang (D/O & e-B/L) resmi untuk {$shipment->tracking_number}."
            );

            return $escrow->fresh();
        });
    }

    /**
     * Freeze escrow payout if an active severe exception is logged.
     */
    public function freezeOnException(Shipment $shipment, ShipmentException $exception): void
    {
        $escrow = EscrowTransaction::where('shipment_id', $shipment->id)->first();
        if (!$escrow || $escrow->status !== 'HELD_IN_ESCROW') {
            return;
        }

        if (in_array($exception->exception_type, ['CUSTOMS_HOLD', 'DAMAGED', 'MISROUTED'], true) || $exception->severity === 'HIGH' || $exception->severity === 'CRITICAL') {
            $escrow->update([
                'status' => 'FROZEN_ON_EXCEPTION',
                'notes' => "Pencairan ditahan otomatis karena kendala {$exception->exception_type}.",
            ]);

            $this->notificationService->notifyParties(
                $shipment,
                'ESCROW_UPDATE',
                "Escrow Dibekukan ({$shipment->tracking_number})",
                "Pencairan Escrow dibekukan sementara karena {$exception->exception_type} hingga kendala diselesaikan."
            );
        }
    }

    /**
     * Unfreeze escrow back to HELD_IN_ESCROW once all exceptions are resolved.
     */
    public function unfreezeIfClear(Shipment $shipment): void
    {
        $escrow = EscrowTransaction::where('shipment_id', $shipment->id)->first();
        if (!$escrow || $escrow->status !== 'FROZEN_ON_EXCEPTION') {
            return;
        }

        if ($shipment->activeExceptions()->count() === 0) {
            $escrow->update([
                'status' => 'HELD_IN_ESCROW',
                'notes' => 'Seluruh kendala telah terselesaikan. Escrow kembali aktif menunggu konfirmasi tiba Buyer.',
            ]);
        }
    }

    /**
     * Release escrow funds to Shipper's wallet upon confirmed DELIVERED receipt.
     *
     * @throws DomainException
     */
    public function releaseToShipper(Shipment $shipment, ?int $actorId = null): ?EscrowTransaction
    {
        return DB::transaction(function () use ($shipment, $actorId) {
            /** @var EscrowTransaction|null $escrow */
            $escrow = EscrowTransaction::where('shipment_id', $shipment->id)->lockForUpdate()->first();
            if (!$escrow) {
                return null;
            }

            if ($escrow->status === 'RELEASED') {
                return $escrow;
            }

            if ($shipment->status !== 'DELIVERED') {
                throw new DomainException('Dana Escrow hanya dapat dicairkan setelah status pengiriman DELIVERED.');
            }

            if ($shipment->activeExceptions()->count() > 0) {
                throw new DomainException('Dana Escrow masih dibekukan karena masih ada kendala (exception) yang belum selesai.');
            }

            if ($escrow->status === 'PENDING_DEPOSIT') {
                return $escrow;
            }

            if (!in_array($escrow->status, ['HELD_IN_ESCROW', 'FROZEN_ON_EXCEPTION'], true)) {
                throw new DomainException("Dana Escrow berstatus '{$escrow->status}' dan tidak dapat dicairkan.");
            }

            $calc = self::calculateBreakdown((float) $escrow->amount_usd, $escrow->platform_fee_rate > 0 ? (float) $escrow->platform_fee_rate : null);
            $gross = $calc['gross_usd'];
            $rate = $calc['fee_rate'];
            $fee = $calc['fee_usd'];
            $net = $calc['net_payout_usd'];

            $shipper = User::where('id', $escrow->shipper_id)->lockForUpdate()->firstOrFail();
            $shipper->wallet_balance_usd = round($shipper->wallet_balance_usd + $net, 2);
            $shipper->save();

            WalletMutation::create([
                'user_id' => $shipper->id,
                'shipment_id' => $shipment->id,
                'type' => 'ESCROW_RELEASE',
                'amount_usd' => $net,
                'balance_after_usd' => $shipper->wallet_balance_usd,
                'reference_code' => 'ESC-REL-' . strtoupper(substr(uniqid(), -6)),
                'description' => "Pencairan Bersih 98% Rekening Jaminan {$shipment->tracking_number} (Kontrak $" . number_format($gross, 2) . " - Biaya Layanan Meridian {$rate}% $" . number_format($fee, 2) . ')',
            ]);

            $admin = User::where('role', 'admin')->orderBy('id')->lockForUpdate()->first();
            if ($admin && $fee > 0) {
                $admin->wallet_balance_usd = round($admin->wallet_balance_usd + $fee, 2);
                $admin->save();

                WalletMutation::create([
                    'user_id' => $admin->id,
                    'shipment_id' => $shipment->id,
                    'type' => 'PLATFORM_FEE',
                    'amount_usd' => $fee,
                    'balance_after_usd' => $admin->wallet_balance_usd,
                    'reference_code' => 'MRD-FEE-' . strtoupper(substr(uniqid(), -6)),
                    'description' => "Pendapatan Komisi Pihak Ketiga {$rate}% dari pengiriman {$shipment->tracking_number} (Kontrak $" . number_format($gross, 2) . ')',
                ]);
            }

            $oldStatus = $escrow->status;
            $escrow->update([
                'platform_fee_rate' => $rate,
                'platform_fee_usd' => $fee,
                'net_payout_usd' => $net,
                'status' => 'RELEASED',
                'released_at' => now(),
                'notes' => 'Dana dicairkan: $' . number_format($net, 2) . ' USD (98%) ke saldo dompet Shipper & $' . number_format($fee, 2) . " USD ({$rate}%) tercatat sebagai Biaya Layanan Pihak Ketiga Meridian.",
            ]);

            AuditLog::create([
                'user_id' => $actorId ?? $escrow->buyer_id,
                'action' => 'ESCROW_RELEASED',
                'model_type' => EscrowTransaction::class,
                'model_id' => $escrow->id,
                'old_values' => ['status' => $oldStatus],
                'new_values' => [
                    'status' => 'RELEASED',
                    'gross_amount_usd' => $gross,
                    'platform_fee_rate' => $rate,
                    'platform_fee_usd' => $fee,
                    'net_payout_usd' => $net,
                ],
                'ip_address' => request()->ip() ?? '127.0.0.1',
            ]);

            $this->notificationService->notify(
                $shipper->id,
                $shipment->id,
                'ESCROW_UPDATE',
                "Dana Escrow Cair 98% ({$shipment->tracking_number})",
                '$' . number_format($net, 2) . ' USD telah masuk ke saldo dompet Anda (Kontrak $' . number_format($gross, 2) . ' − Biaya Layanan Meridian ' . $rate . '% $' . number_format($fee, 2) . ') dan siap ditarik ke rekening bank.'
            );

            if ($admin && $fee > 0) {
                $this->notificationService->notify(
                    $admin->id,
                    $shipment->id,
                    'ESCROW_UPDATE',
                    "Komisi Layanan 2% Masuk ({$shipment->tracking_number})",
                    'Kas Meridian menerima komisi layanan pihak ketiga sebesar +$' . number_format($fee, 2) . ' USD (' . $rate . '% dari kontrak $' . number_format($gross, 2) . ').'
                );
            }

            return $escrow->fresh();
        });
    }

    /**
     * Buyer opens a dispute on an active held escrow.
     *
     * @throws DomainException
     */
    public function dispute(Shipment $shipment, User $buyer, string $reason): EscrowTransaction
    {
        return DB::transaction(function () use ($shipment, $buyer, $reason) {
            $escrow = EscrowTransaction::where('shipment_id', $shipment->id)->lockForUpdate()->first();
            if (!$escrow) {
                throw new DomainException('Pengiriman ini tidak memiliki transaksi Escrow.');
            }

            if (!in_array($escrow->status, ['HELD_IN_ESCROW', 'FROZEN_ON_EXCEPTION'], true)) {
                throw new DomainException("Sengketa tidak dapat diajukan saat status Escrow '{$escrow->status}'.");
            }

            $oldStatus = $escrow->status;
            $escrow->update([
                'status' => 'DISPUTED',
                'notes' => 'Sengketa diajukan Buyer: ' . $reason,
            ]);

            AuditLog::create([
                'user_id' => $buyer->id,
                'action' => 'ESCROW_DISPUTED',
                'model_type' => EscrowTransaction::class,
                'model_id' => $escrow->id,
                'old_values' => ['status' => $oldStatus],
                'new_values' => ['status' => 'DISPUTED', 'reason' => $reason],
                'ip_address' => request()->ip() ?? '127.0.0.1',
            ]);

            $this->notificationService->notify(
                $escrow->shipper_id,
                $shipment->id,
                'ESCROW_UPDATE',
                "Sengketa Escrow ({$shipment->tracking_number})",
                "Buyer mengajukan sengketa: {$reason}"
            );

            return $escrow->fresh();
        });
    }

    // =========================================================================
    // BANK ACCOUNT MANAGEMENT (REKENING TUJUAN PENCAIRAN)
    // =========================================================================

    /**
     * Register a verified bank account for withdrawals.
     *
     * @throws DomainException
     */
    public function addBankAccount(
        User $user,
        string $bankCode,
        string $accountNumber,
        string $accountHolderName,
        ?string $branchOrSwift = null,
        bool $makePrimary = false
    ): UserBankAccount {
        return DB::transaction(function () use ($user, $bankCode, $accountNumber, $accountHolderName, $branchOrSwift, $makePrimary) {
            $code = strtoupper(trim($bankCode));
            if (!isset(self::SUPPORTED_BANKS[$code])) {
                throw new DomainException('Bank yang dipilih tidak didukung.');
            }

            $cleanNumber = preg_replace('/[^A-Za-z0-9]/', '', trim($accountNumber)) ?: '';
            if (strlen($cleanNumber) < 6 || strlen($cleanNumber) > 30) {
                throw new DomainException('Nomor rekening harus terdiri dari 6 hingga 30 digit/karakter.');
            }

            $cleanHolder = strtoupper(trim(preg_replace('/\s+/', ' ', $accountHolderName) ?: ''));
            if (mb_strlen($cleanHolder) < 3) {
                throw new DomainException('Nama pemilik rekening wajib diisi sesuai buku tabungan.');
            }

            $exists = UserBankAccount::where('user_id', $user->id)
                ->where('bank_code', $code)
                ->where('account_number', $cleanNumber)
                ->exists();
            if ($exists) {
                throw new DomainException('Nomor rekening ini sudah terdaftar pada akun Anda.');
            }

            $existingCount = UserBankAccount::where('user_id', $user->id)->count();
            $isPrimary = $existingCount === 0 || $makePrimary;

            if ($isPrimary && $existingCount > 0) {
                UserBankAccount::where('user_id', $user->id)->update(['is_primary' => false]);
            }

            $bankAccount = UserBankAccount::create([
                'user_id' => $user->id,
                'bank_code' => $code,
                'bank_name' => self::SUPPORTED_BANKS[$code]['name'],
                'account_number' => $cleanNumber,
                'account_holder_name' => $cleanHolder,
                'branch_or_swift' => $branchOrSwift ? trim($branchOrSwift) : null,
                'is_primary' => $isPrimary,
            ]);

            AuditLog::create([
                'user_id' => $user->id,
                'action' => 'BANK_ACCOUNT_ADDED',
                'model_type' => UserBankAccount::class,
                'model_id' => $bankAccount->id,
                'old_values' => null,
                'new_values' => [
                    'bank_code' => $code,
                    'account_number' => $cleanNumber,
                    'account_holder_name' => $cleanHolder,
                ],
                'ip_address' => request()->ip() ?? '127.0.0.1',
            ]);

            return $bankAccount;
        });
    }

    /**
     * Mark a saved bank account as primary.
     */
    public function setPrimaryBankAccount(User $user, int $bankAccountId): UserBankAccount
    {
        return DB::transaction(function () use ($user, $bankAccountId) {
            $acc = UserBankAccount::where('user_id', $user->id)->where('id', $bankAccountId)->first();
            if (!$acc) {
                throw new DomainException('Rekening bank tidak ditemukan pada akun Anda.');
            }

            UserBankAccount::where('user_id', $user->id)->update(['is_primary' => false]);
            $acc->is_primary = true;
            $acc->save();

            return $acc->fresh();
        });
    }

    /**
     * Delete a saved bank account and promote another account to primary if needed.
     */
    public function deleteBankAccount(User $user, int $bankAccountId): void
    {
        DB::transaction(function () use ($user, $bankAccountId) {
            $acc = UserBankAccount::where('user_id', $user->id)->where('id', $bankAccountId)->first();
            if (!$acc) {
                throw new DomainException('Rekening bank tidak ditemukan pada akun Anda.');
            }

            $wasPrimary = $acc->is_primary;
            $acc->delete();

            if ($wasPrimary) {
                $next = UserBankAccount::where('user_id', $user->id)->latest('id')->first();
                if ($next) {
                    $next->update(['is_primary' => true]);
                }
            }
        });
    }

    // =========================================================================
    // QRIS DYNAMIC TOP-UP LIFECYCLE (CREATE INVOICE -> SCAN -> CONFIRM / CANCEL)
    // =========================================================================

    public function expireStaleQrisTopUps(int $userId): void
    {
        WalletTopup::where('user_id', $userId)
            ->where('status', 'PENDING')
            ->whereNotNull('expires_at')
            ->where('expires_at', '<=', now())
            ->update(['status' => 'EXPIRED']);
    }

    /**
     * Create a stateful Dynamic QRIS Top-Up Invoice (15-minute expiry, unique IDR code, EMVCo CRC-16).
     *
     * @throws DomainException
     */
    public function createQrisTopUp(User $user, float $amountUsd): WalletTopup
    {
        if ($amountUsd < 10) {
            throw new DomainException('Nominal Top Up QRIS minimal $10 USD.');
        }

        $this->expireStaleQrisTopUps($user->id);

        $roundedUsd = round($amountUsd, 2);
        $rate = self::USD_TO_IDR_RATE;
        $uniqueCode = random_int(101, 899);
        $grossIdr = round(($roundedUsd * $rate) + $uniqueCode, 0);
        $invoiceCode = 'QRIS-' . now()->format('Ymd') . '-' . strtoupper(substr(bin2hex(random_bytes(4)), 0, 6));

        $payload = QrisGenerator::buildDynamicQrisPayload(
            $invoiceCode,
            $grossIdr,
            self::QRIS_NMID,
            'MERIDIAN CARGO',
            'JAKARTA'
        );

        $topup = WalletTopup::create([
            'invoice_code' => $invoiceCode,
            'user_id' => $user->id,
            'amount_usd' => $roundedUsd,
            'exchange_rate_idr' => $rate,
            'unique_code_idr' => $uniqueCode,
            'gross_amount_idr' => $grossIdr,
            'nmid' => self::QRIS_NMID,
            'merchant_name' => self::QRIS_MERCHANT_NAME,
            'qris_payload' => $payload,
            'status' => 'PENDING',
            'expires_at' => now()->addMinutes(15),
        ]);

        AuditLog::create([
            'user_id' => $user->id,
            'action' => 'WALLET_QRIS_CREATED',
            'model_type' => WalletTopup::class,
            'model_id' => $topup->id,
            'old_values' => null,
            'new_values' => [
                'invoice_code' => $invoiceCode,
                'amount_usd' => $roundedUsd,
                'gross_amount_idr' => $grossIdr,
            ],
            'ip_address' => request()->ip() ?? '127.0.0.1',
        ]);

        return $topup;
    }

    /**
     * Confirm/settle a pending QRIS invoice and credit the user's USD wallet atomically.
     *
     * @return array{topup: WalletTopup, mutation: WalletMutation, balance_usd: float}
     *
     * @throws DomainException
     */
    public function confirmQrisTopUp(User $user, string $invoiceCode, string $payerChannel = 'QRIS M-Banking / E-Wallet'): array
    {
        $this->expireStaleQrisTopUps($user->id);

        return DB::transaction(function () use ($user, $invoiceCode, $payerChannel) {
            /** @var WalletTopup|null $topup */
            $topup = WalletTopup::where('invoice_code', $invoiceCode)
                ->where('user_id', $user->id)
                ->lockForUpdate()
                ->first();

            if (!$topup) {
                throw new DomainException('Tagihan QRIS tidak ditemukan.');
            }

            if ($topup->status === 'PAID') {
                throw new DomainException('Tagihan QRIS ini sudah dibayar sebelumnya.');
            }

            if ($topup->status === 'EXPIRED' || ($topup->expires_at && $topup->expires_at->isPast())) {
                throw new DomainException('Masa berlaku kode QRIS sudah habis. Silakan buat kode QRIS baru.');
            }

            if ($topup->status !== 'PENDING') {
                throw new DomainException("Tagihan QRIS tidak aktif (status: {$topup->status}).");
            }

            $channel = trim($payerChannel) ?: 'QRIS Nasional';
            $rrn = now()->format('ymd') . str_pad((string) random_int(100000, 999999), 6, '0', STR_PAD_LEFT);

            $freshUser = User::where('id', $user->id)->lockForUpdate()->firstOrFail();
            $freshUser->wallet_balance_usd = round($freshUser->wallet_balance_usd + $topup->amount_usd, 2);
            $freshUser->save();

            $topup->update([
                'status' => 'PAID',
                'payer_channel' => $channel,
                'issuer_rrn' => $rrn,
                'paid_at' => now(),
            ]);

            $formattedIdr = 'Rp ' . number_format($topup->gross_amount_idr, 0, ',', '.');
            $mutation = WalletMutation::create([
                'user_id' => $freshUser->id,
                'type' => 'TOPUP',
                'amount_usd' => $topup->amount_usd,
                'balance_after_usd' => $freshUser->wallet_balance_usd,
                'reference_code' => $topup->invoice_code,
                'description' => "Top Up QRIS ({$channel}) · {$formattedIdr} · RRN {$rrn}",
            ]);

            AuditLog::create([
                'user_id' => $freshUser->id,
                'action' => 'WALLET_TOPUP',
                'model_type' => WalletMutation::class,
                'model_id' => $mutation->id,
                'old_values' => ['status' => 'PENDING'],
                'new_values' => [
                    'invoice_code' => $topup->invoice_code,
                    'amount_usd' => $topup->amount_usd,
                    'gross_amount_idr' => $topup->gross_amount_idr,
                    'payer_channel' => $channel,
                    'issuer_rrn' => $rrn,
                    'balance_after_usd' => $freshUser->wallet_balance_usd,
                ],
                'ip_address' => request()->ip() ?? '127.0.0.1',
            ]);

            $this->notificationService->notify(
                $freshUser->id,
                null,
                'ESCROW_UPDATE',
                "Top Up QRIS Berhasil ({$topup->invoice_code})",
                'Pembayaran QRIS sebesar ' . $formattedIdr . ' melalui ' . $channel . ' berhasil diverifikasi. Saldo +$' . number_format($topup->amount_usd, 2) . ' USD telah masuk ke dompet Anda.'
            );

            return [
                'topup' => $topup->fresh(),
                'mutation' => $mutation,
                'balance_usd' => (float) $freshUser->wallet_balance_usd,
            ];
        });
    }

    /**
     * Cancel an unpaid pending QRIS invoice.
     */
    public function cancelQrisTopUp(User $user, string $invoiceCode): WalletTopup
    {
        return DB::transaction(function () use ($user, $invoiceCode) {
            $topup = WalletTopup::where('invoice_code', $invoiceCode)
                ->where('user_id', $user->id)
                ->lockForUpdate()
                ->first();

            if (!$topup) {
                throw new DomainException('Tagihan QRIS tidak ditemukan.');
            }

            if ($topup->status !== 'PENDING') {
                throw new DomainException("Tagihan QRIS berstatus '{$topup->status}' tidak dapat dibatalkan.");
            }

            $topup->update(['status' => 'CANCELLED']);

            return $topup->fresh();
        });
    }

    /**
     * Direct QRIS Top Up helper (backward-compatible for API clients/tests calling POST /wallet/topup).
     */
    public function topUpWallet(User $user, float $amountUsd, string $payerChannel = 'QRIS Nasional'): WalletMutation
    {
        if ($amountUsd <= 0) {
            throw new DomainException('Nominal Top Up harus lebih dari 0.');
        }

        $topup = $this->createQrisTopUp($user, max(10.0, $amountUsd));
        if ($amountUsd < 10.0) {
            $topup->update([
                'amount_usd' => round($amountUsd, 2),
                'gross_amount_idr' => round($amountUsd * self::USD_TO_IDR_RATE, 0),
            ]);
        }

        $settled = $this->confirmQrisTopUp($user, $topup->invoice_code, $payerChannel);

        return $settled['mutation'];
    }

    // =========================================================================
    // BANK ACCOUNT WITHDRAWAL (PENCAIRAN DANA KE REKENING TERDAFTAR)
    // =========================================================================

    /**
     * Withdraw funds to a registered UserBankAccount via BI-FAST / RTGS / SWIFT.
     *
     * @return array{withdrawal: WalletWithdrawal, mutation: WalletMutation, balance_usd: float}
     *
     * @throws DomainException
     */
    public function withdrawToBankAccount(
        User $user,
        float $amountUsd,
        int $bankAccountId,
        ?string $notes = null
    ): array {
        return DB::transaction(function () use ($user, $amountUsd, $bankAccountId, $notes) {
            if ($amountUsd < 10) {
                throw new DomainException('Nominal penarikan minimal $10 USD.');
            }

            $bankAccount = UserBankAccount::where('id', $bankAccountId)
                ->where('user_id', $user->id)
                ->first();

            if (!$bankAccount) {
                throw new DomainException('Rekening bank tujuan tidak ditemukan. Silakan pilih atau tambahkan rekening bank Anda terlebih dahulu.');
            }

            return $this->executeBankWithdrawal(
                $user,
                round($amountUsd, 2),
                $bankAccount->id,
                $bankAccount->bank_code,
                $bankAccount->bank_name,
                $bankAccount->account_number,
                $bankAccount->account_holder_name,
                $bankAccount->branch_or_swift,
                $notes
            );
        });
    }

    /**
     * Backward-compatible withdrawal using a raw destination label (used by legacy API tests).
     */
    public function withdrawWallet(User $user, float $amountUsd, string $bankDestination): WalletMutation
    {
        return DB::transaction(function () use ($user, $amountUsd, $bankDestination) {
            if ($amountUsd <= 0) {
                throw new DomainException('Nominal penarikan harus lebih dari 0.');
            }

            $parts = explode('#', trim($bankDestination), 2);
            $bankName = trim($parts[0]) ?: 'Bank Tujuan';
            $accNumber = isset($parts[1]) ? preg_replace('/[^A-Za-z0-9]/', '', $parts[1]) : '0000000000';

            $result = $this->executeBankWithdrawal(
                $user,
                round($amountUsd, 2),
                null,
                'BANK',
                $bankName,
                $accNumber ?: '0000000000',
                strtoupper($user->name ?: 'PEMILIK REKENING'),
                null,
                null
            );

            return $result['mutation'];
        });
    }

    /**
     * Shared atomic withdrawal execution inside an active DB transaction.
     *
     * @return array{withdrawal: WalletWithdrawal, mutation: WalletMutation, balance_usd: float}
     */
    private function executeBankWithdrawal(
        User $user,
        float $amountUsd,
        ?int $bankAccountId,
        string $bankCode,
        string $bankName,
        string $accountNumber,
        string $accountHolderName,
        ?string $branchOrSwift,
        ?string $notes
    ): array {
        $fresh = User::where('id', $user->id)->lockForUpdate()->firstOrFail();
        if ($fresh->wallet_balance_usd < $amountUsd) {
            throw new DomainException('Saldo dompet tidak mencukupi untuk penarikan sebesar $' . number_format($amountUsd, 2) . ' USD.');
        }

        $fresh->wallet_balance_usd = round($fresh->wallet_balance_usd - $amountUsd, 2);
        $fresh->save();

        $rate = self::USD_TO_IDR_RATE;
        $netIdr = round($amountUsd * $rate, 0);
        $baseRail = self::SUPPORTED_BANKS[$bankCode]['rail'] ?? 'BI-FAST';
        $payoutRail = ($baseRail === 'BI-FAST' && $netIdr >= 250000000) ? 'RTGS' : $baseRail;

        $withdrawalCode = 'WD-' . now()->format('Ymd') . '-' . strtoupper(substr(bin2hex(random_bytes(4)), 0, 6));
        $settlementRef = str_replace('-', '', $payoutRail) . '-' . now()->format('YmdHis') . random_int(100, 999);

        $withdrawal = WalletWithdrawal::create([
            'withdrawal_code' => $withdrawalCode,
            'user_id' => $fresh->id,
            'bank_account_id' => $bankAccountId,
            'bank_code' => $bankCode,
            'bank_name' => $bankName,
            'account_number' => $accountNumber,
            'account_holder_name' => $accountHolderName,
            'branch_or_swift' => $branchOrSwift,
            'amount_usd' => $amountUsd,
            'exchange_rate_idr' => $rate,
            'admin_fee_usd' => 0.00,
            'net_amount_idr' => $netIdr,
            'payout_rail' => $payoutRail,
            'settlement_ref' => $settlementRef,
            'status' => 'COMPLETED',
            'notes' => $notes ? trim($notes) : null,
            'completed_at' => now(),
        ]);

        $formattedIdr = 'Rp ' . number_format($netIdr, 0, ',', '.');
        $mutation = WalletMutation::create([
            'user_id' => $fresh->id,
            'type' => 'WITHDRAWAL',
            'amount_usd' => -$amountUsd,
            'balance_after_usd' => $fresh->wallet_balance_usd,
            'reference_code' => $withdrawalCode,
            'description' => "Pencairan {$payoutRail} ke {$bankName} ({$accountNumber} a.n. {$accountHolderName}) · {$formattedIdr}",
        ]);

        AuditLog::create([
            'user_id' => $fresh->id,
            'action' => 'WALLET_WITHDRAWAL',
            'model_type' => WalletMutation::class,
            'model_id' => $mutation->id,
            'old_values' => null,
            'new_values' => [
                'withdrawal_code' => $withdrawalCode,
                'amount_usd' => $amountUsd,
                'net_amount_idr' => $netIdr,
                'bank_name' => $bankName,
                'account_number' => $accountNumber,
                'account_holder_name' => $accountHolderName,
                'payout_rail' => $payoutRail,
                'settlement_ref' => $settlementRef,
            ],
            'ip_address' => request()->ip() ?? '127.0.0.1',
        ]);

        $this->notificationService->notify(
            $fresh->id,
            null,
            'ESCROW_UPDATE',
            "Pencairan Dana Berhasil ({$withdrawalCode})",
            'Penarikan $' . number_format($amountUsd, 2) . " USD ({$formattedIdr}) telah ditransfer melalui {$payoutRail} ke {$bankName} {$accountNumber} a.n. {$accountHolderName}."
        );

        return [
            'withdrawal' => $withdrawal,
            'mutation' => $mutation,
            'balance_usd' => (float) $fresh->wallet_balance_usd,
        ];
    }
}
